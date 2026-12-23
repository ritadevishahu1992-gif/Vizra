/**
 * VIZRA — OMNIA 1.0 CLOUD FIRESTORE & FIREBASE STORAGE PERSISTENCE LAYER
 *
 * Source of truth:
 * - Cloud Firestore (`ai-studio-vizraaicreatives-526756ea-8369-4e64-bb74-541d358e399a`):
 *   Brand Brain profiles, saved plans, execution state, immutable output version metadata,
 *   and append-only quota audit logs.
 * - Firebase Storage (`nice-dolphin-n7c1c.firebasestorage.app`):
 *   Immutable generated artifact files written with `ifGenerationMatch: 0` precondition.
 *
 * Security:
 * - Called exclusively after server-side Supabase JWT verification (`ownerUid` from verified token).
 * - Every document path and Storage object key is scoped to `ownerUid`.
 * - Every single-document read verifies `data.ownerUid === ownerUid`.
 * - Zero local disk fallback: if Firestore or Storage fails/unavailable, throws HTTP 503.
 */

import crypto from 'crypto';
import {
  getFirebaseAdminFirestore,
  getFirebaseAdminStorage,
  getFirebaseStorageBucketName,
} from '../firebaseAdmin';
import {
  OMNIA_FORMAT_CONTENT_TYPES,
  OMNIA_FORMAT_EXTENSIONS,
  type BrandProfile,
  type OmniaExecution,
  type OmniaExecutionSummary,
  type OmniaOutputFormat,
  type OmniaPlan,
  type OutputVersionMeta,
  type QuotaAuditLogEvent,
} from '../../shared/omniaAgentTypes';

export class OmniaStoreError extends Error {
  status: number;
  code: string;
  retryable: boolean;

  constructor(opts: { message: string; status: number; code: string; retryable?: boolean }) {
    super(opts.message);
    this.name = 'OmniaStoreError';
    this.status = opts.status;
    this.code = opts.code;
    this.retryable = Boolean(opts.retryable);
  }
}

export interface OmniaPersistenceAdapter {
  // Brand Brain
  listBrandProfiles(ownerUid: string): Promise<BrandProfile[]>;
  getBrandProfile(ownerUid: string, profileId: string): Promise<BrandProfile | null>;
  saveBrandProfile(ownerUid: string, profile: BrandProfile): Promise<BrandProfile>;
  deleteBrandProfile(ownerUid: string, profileId: string): Promise<boolean>;

  // Saved Plans
  listPlans(ownerUid: string, limit?: number): Promise<OmniaPlan[]>;
  getPlan(ownerUid: string, planId: string): Promise<OmniaPlan | null>;
  savePlan(ownerUid: string, plan: OmniaPlan): Promise<OmniaPlan>;

  // Executions
  listExecutions(ownerUid: string, limit?: number): Promise<OmniaExecutionSummary[]>;
  getExecution(ownerUid: string, executionId: string): Promise<OmniaExecution | null>;
  saveExecution(ownerUid: string, execution: OmniaExecution): Promise<OmniaExecution>;

  // Immutable Output Version Metadata
  listVersions(ownerUid: string, executionId: string): Promise<OutputVersionMeta[]>;
  getVersion(ownerUid: string, executionId: string, versionId: string): Promise<OutputVersionMeta | null>;
  createVersionMeta(ownerUid: string, meta: OutputVersionMeta): Promise<OutputVersionMeta>;

  // Immutable Artifact Storage
  writeArtifactObject(params: {
    ownerUid: string;
    executionId: string;
    stepId: string;
    versionId: string;
    versionNumber: number;
    format: OmniaOutputFormat;
    content: Buffer;
  }): Promise<{ storagePath: string; contentType: string; byteSize: number; sha256: string }>;
  readArtifactObject(ownerUid: string, storagePath: string): Promise<{ content: Buffer; contentType: string }>;

  // Append-only Quota Audit History
  appendQuotaAuditLog(ownerUid: string, event: QuotaAuditLogEvent): Promise<void>;
}

let testAdapterOverride: OmniaPersistenceAdapter | null = null;

/**
 * Strictly for automated unit tests — never used in production unless explicitly injected.
 */
export function setOmniaPersistenceTestAdapter(adapter: OmniaPersistenceAdapter | null): void {
  testAdapterOverride = adapter;
}

function wrapFirestoreError(err: unknown, context: string): OmniaStoreError {
  if (err instanceof OmniaStoreError) return err;
  const raw = err instanceof Error ? err.message : String(err || 'Firestore error');
  console.error(`[OmniaPersistence] ${context}:`, raw.slice(0, 300));
  if (/PERMISSION_DENIED|UNAUTHENTICATED|Could not load the default credentials/i.test(raw)) {
    return new OmniaStoreError({
      message:
        'Firestore persistence is unavailable or lacks server credentials (FIREBASE_SERVICE_ACCOUNT_JSON).',
      status: 503,
      code: 'DATA_STORE_UNAVAILABLE',
      retryable: false,
    });
  }
  return new OmniaStoreError({
    message: 'Persistent database is temporarily unavailable.',
    status: 503,
    code: 'DATA_STORE_UNAVAILABLE',
    retryable: true,
  });
}

function wrapStorageError(err: unknown, context: string): OmniaStoreError {
  if (err instanceof OmniaStoreError) return err;
  const raw = err instanceof Error ? err.message : String(err || 'Storage error');
  console.error(`[OmniaStorage] ${context}:`, raw.slice(0, 300));
  return new OmniaStoreError({
    message: 'Artifact storage (Firebase Storage) is temporarily unavailable.',
    status: 503,
    code: 'STORAGE_UNAVAILABLE',
    retryable: true,
  });
}

function buildImmutableStoragePath(params: {
  ownerUid: string;
  executionId: string;
  stepId: string;
  versionNumber: number;
  versionId: string;
  format: OmniaOutputFormat;
}): string {
  const ext = OMNIA_FORMAT_EXTENSIONS[params.format] || 'txt';
  return `omnia/${params.ownerUid}/${params.executionId}/${params.stepId}/v${params.versionNumber}_${params.versionId}.${ext}`;
}

function assertOwnedStoragePath(ownerUid: string, storagePath: string): void {
  const expectedPrefix = `omnia/${ownerUid}/`;
  if (!storagePath || !storagePath.startsWith(expectedPrefix) || storagePath.includes('..')) {
    throw new OmniaStoreError({
      message: 'Forbidden artifact path access.',
      status: 403,
      code: 'FORBIDDEN',
      retryable: false,
    });
  }
}

const firebaseAdapter: OmniaPersistenceAdapter = {
  async listBrandProfiles(ownerUid: string): Promise<BrandProfile[]> {
    try {
      const db = getFirebaseAdminFirestore();
      const snap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('brand_profiles')
        .orderBy('updatedAt', 'desc')
        .limit(50)
        .get();
      return snap.docs
        .map((d) => d.data() as BrandProfile)
        .filter((p) => p && p.ownerUid === ownerUid);
    } catch (err) {
      throw wrapFirestoreError(err, 'listBrandProfiles');
    }
  },

  async getBrandProfile(ownerUid: string, profileId: string): Promise<BrandProfile | null> {
    try {
      const db = getFirebaseAdminFirestore();
      const docSnap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('brand_profiles')
        .doc(profileId)
        .get();
      if (!docSnap.exists) return null;
      const data = docSnap.data() as BrandProfile;
      if (data.ownerUid !== ownerUid) return null;
      return data;
    } catch (err) {
      throw wrapFirestoreError(err, 'getBrandProfile');
    }
  },

  async saveBrandProfile(ownerUid: string, profile: BrandProfile): Promise<BrandProfile> {
    try {
      const db = getFirebaseAdminFirestore();
      const safe: BrandProfile = { ...profile, ownerUid };
      await db
        .collection('users')
        .doc(ownerUid)
        .collection('brand_profiles')
        .doc(safe.id)
        .set(safe, { merge: false });
      return safe;
    } catch (err) {
      throw wrapFirestoreError(err, 'saveBrandProfile');
    }
  },

  async deleteBrandProfile(ownerUid: string, profileId: string): Promise<boolean> {
    try {
      const db = getFirebaseAdminFirestore();
      const ref = db.collection('users').doc(ownerUid).collection('brand_profiles').doc(profileId);
      const existing = await ref.get();
      if (!existing.exists) return false;
      if ((existing.data() as BrandProfile)?.ownerUid !== ownerUid) return false;
      await ref.delete();
      return true;
    } catch (err) {
      throw wrapFirestoreError(err, 'deleteBrandProfile');
    }
  },

  async listPlans(ownerUid: string, maxLimit = 20): Promise<OmniaPlan[]> {
    try {
      const db = getFirebaseAdminFirestore();
      const snap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_plans')
        .orderBy('updatedAt', 'desc')
        .limit(Math.min(Math.max(1, maxLimit), 50))
        .get();
      return snap.docs
        .map((d) => d.data() as OmniaPlan)
        .filter((p) => p && p.ownerUid === ownerUid);
    } catch (err) {
      throw wrapFirestoreError(err, 'listPlans');
    }
  },

  async getPlan(ownerUid: string, planId: string): Promise<OmniaPlan | null> {
    try {
      const db = getFirebaseAdminFirestore();
      const docSnap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_plans')
        .doc(planId)
        .get();
      if (!docSnap.exists) return null;
      const data = docSnap.data() as OmniaPlan;
      if (data.ownerUid !== ownerUid) return null;
      return data;
    } catch (err) {
      throw wrapFirestoreError(err, 'getPlan');
    }
  },

  async savePlan(ownerUid: string, plan: OmniaPlan): Promise<OmniaPlan> {
    try {
      const db = getFirebaseAdminFirestore();
      const safe: OmniaPlan = { ...plan, ownerUid };
      await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_plans')
        .doc(safe.planId)
        .set(safe, { merge: false });
      return safe;
    } catch (err) {
      throw wrapFirestoreError(err, 'savePlan');
    }
  },

  async listExecutions(ownerUid: string, maxLimit = 20): Promise<OmniaExecutionSummary[]> {
    try {
      const db = getFirebaseAdminFirestore();
      const snap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_executions')
        .orderBy('updatedAt', 'desc')
        .limit(Math.min(Math.max(1, maxLimit), 50))
        .get();
      return snap.docs
        .map((d) => d.data() as OmniaExecution)
        .filter((e) => e && e.ownerUid === ownerUid)
        .map((e) => {
          const enabledSteps = (e.planSnapshot?.steps || []).filter((s) => s.enabled);
          const completedSteps = enabledSteps.filter(
            (s) => e.stepStates?.[s.stepId]?.status === 'completed'
          ).length;
          return {
            executionId: e.executionId,
            planId: e.planId,
            goal: e.goal,
            intent: e.intent,
            status: e.status,
            totalSteps: enabledSteps.length,
            completedSteps,
            consumedUnits: e.consumedUnits || 0,
            ...(e.brandProfileContext?.name ? { brandName: e.brandProfileContext.name } : {}),
            createdAt: e.createdAt,
            updatedAt: e.updatedAt,
          };
        });
    } catch (err) {
      throw wrapFirestoreError(err, 'listExecutions');
    }
  },

  async getExecution(ownerUid: string, executionId: string): Promise<OmniaExecution | null> {
    try {
      const db = getFirebaseAdminFirestore();
      const docSnap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_executions')
        .doc(executionId)
        .get();
      if (!docSnap.exists) return null;
      const data = docSnap.data() as OmniaExecution;
      if (data.ownerUid !== ownerUid) return null;
      return data;
    } catch (err) {
      throw wrapFirestoreError(err, 'getExecution');
    }
  },

  async saveExecution(ownerUid: string, execution: OmniaExecution): Promise<OmniaExecution> {
    try {
      const db = getFirebaseAdminFirestore();
      const safe: OmniaExecution = { ...execution, ownerUid };
      await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_executions')
        .doc(safe.executionId)
        .set(safe, { merge: false });
      return safe;
    } catch (err) {
      throw wrapFirestoreError(err, 'saveExecution');
    }
  },

  async listVersions(ownerUid: string, executionId: string): Promise<OutputVersionMeta[]> {
    try {
      const db = getFirebaseAdminFirestore();
      const snap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_executions')
        .doc(executionId)
        .collection('versions')
        .orderBy('createdAt', 'asc')
        .limit(200)
        .get();
      return snap.docs
        .map((d) => d.data() as OutputVersionMeta)
        .filter((v) => v && v.ownerUid === ownerUid);
    } catch (err) {
      throw wrapFirestoreError(err, 'listVersions');
    }
  },

  async getVersion(
    ownerUid: string,
    executionId: string,
    versionId: string
  ): Promise<OutputVersionMeta | null> {
    try {
      const db = getFirebaseAdminFirestore();
      const docSnap = await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_executions')
        .doc(executionId)
        .collection('versions')
        .doc(versionId)
        .get();
      if (!docSnap.exists) return null;
      const data = docSnap.data() as OutputVersionMeta;
      if (data.ownerUid !== ownerUid) return null;
      return data;
    } catch (err) {
      throw wrapFirestoreError(err, 'getVersion');
    }
  },

  async createVersionMeta(ownerUid: string, meta: OutputVersionMeta): Promise<OutputVersionMeta> {
    try {
      const db = getFirebaseAdminFirestore();
      const safe: OutputVersionMeta = { ...meta, ownerUid };
      // create() guarantees immutable write-once semantics (fails if versionId already exists)
      await db
        .collection('users')
        .doc(ownerUid)
        .collection('omnia_executions')
        .doc(safe.executionId)
        .collection('versions')
        .doc(safe.versionId)
        .create(safe);
      return safe;
    } catch (err) {
      throw wrapFirestoreError(err, 'createVersionMeta');
    }
  },

  async writeArtifactObject(params) {
    try {
      const bucket = getFirebaseAdminStorage().bucket(getFirebaseStorageBucketName());
      const storagePath = buildImmutableStoragePath(params);
      const contentType = OMNIA_FORMAT_CONTENT_TYPES[params.format] || 'application/octet-stream';
      const sha256 = crypto.createHash('sha256').update(params.content).digest('hex');
      const file = bucket.file(storagePath);

      // ifGenerationMatch: 0 enforces strict immutability (never overwrite an existing object)
      await file.save(params.content, {
        contentType,
        resumable: false,
        preconditionOpts: { ifGenerationMatch: 0 },
        metadata: {
          cacheControl: 'private, immutable, max-age=31536000',
          metadata: {
            ownerUid: params.ownerUid,
            executionId: params.executionId,
            stepId: params.stepId,
            versionId: params.versionId,
            versionNumber: String(params.versionNumber),
            sha256,
          },
        },
      });

      return {
        storagePath,
        contentType,
        byteSize: params.content.byteLength,
        sha256,
      };
    } catch (err) {
      throw wrapStorageError(err, 'writeArtifactObject');
    }
  },

  async readArtifactObject(ownerUid: string, storagePath: string) {
    assertOwnedStoragePath(ownerUid, storagePath);
    try {
      const bucket = getFirebaseAdminStorage().bucket(getFirebaseStorageBucketName());
      const file = bucket.file(storagePath);
      const [meta] = await file.getMetadata();
      const [content] = await file.download();
      return {
        content,
        contentType: typeof meta?.contentType === 'string' ? meta.contentType : 'application/octet-stream',
      };
    } catch (err) {
      throw wrapStorageError(err, 'readArtifactObject');
    }
  },

  async appendQuotaAuditLog(ownerUid: string, event: QuotaAuditLogEvent): Promise<void> {
    try {
      const db = getFirebaseAdminFirestore();
      const safe: QuotaAuditLogEvent = { ...event, ownerUid };
      await db
        .collection('users')
        .doc(ownerUid)
        .collection('quota_audit_logs')
        .doc(safe.eventId)
        .create(safe);
    } catch (err) {
      throw wrapFirestoreError(err, 'appendQuotaAuditLog');
    }
  },
};

export function getOmniaPersistence(): OmniaPersistenceAdapter {
  return testAdapterOverride || firebaseAdapter;
}
