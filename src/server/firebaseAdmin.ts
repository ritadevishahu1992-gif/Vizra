/**
 * VIZRA FIREBASE ADMIN SDK INTEGRATION (SERVER-SIDE FIRESTORE ONLY)
 *
 * Authentication is handled exclusively by Supabase Auth (src/server/supabaseAdmin.ts).
 * This module retains Firestore Admin initialization for data workflows that still
 * use Cloud Firestore.
 */

import { getApps, getApp, initializeApp, cert, type App } from 'firebase-admin/app';
import { getFirestore, type Firestore } from 'firebase-admin/firestore';
import { getStorage, type Storage } from 'firebase-admin/storage';
import fs from 'fs';
import path from 'path';
import { getFirebaseProjectId, isRealEnvValue } from './config/envConfig';

interface FirebaseAppletConfig {
  projectId?: string;
  firestoreDatabaseId?: string;
  storageBucket?: string;
}

interface ParsedServiceAccountCredentials {
  projectId?: string;
  clientEmail: string;
  privateKey: string;
  source: 'FIREBASE_SERVICE_ACCOUNT_JSON' | 'FIREBASE_CLIENT_EMAIL_PRIVATE_KEY';
}

function loadFirebaseAppletConfig(): FirebaseAppletConfig {
  try {
    const configPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf8')) as FirebaseAppletConfig;
    }
  } catch {
    // Fallback to envConfig projectId
  }
  return {};
}

export function getFirebaseStorageBucketName(): string {
  const fromEnv = process.env.FIREBASE_STORAGE_BUCKET?.trim();
  if (fromEnv && isRealEnvValue(fromEnv)) return fromEnv;
  const appletConfig = loadFirebaseAppletConfig();
  if (appletConfig.storageBucket?.trim()) return appletConfig.storageBucket.trim();
  const projectId = getFirebaseProjectId().projectId;
  return `${projectId}.firebasestorage.app`;
}

export function getFirebaseDatabaseId(): string {
  const fromEnv = process.env.FIREBASE_FIRESTORE_DATABASE_ID?.trim();
  if (fromEnv && isRealEnvValue(fromEnv)) return fromEnv;
  const appletConfig = loadFirebaseAppletConfig();
  return appletConfig.firestoreDatabaseId?.trim() || '(default)';
}

export function parseConfiguredFirebaseServiceAccount(): ParsedServiceAccountCredentials | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson && isRealEnvValue(rawJson)) {
    const candidates = [rawJson];
    if (!rawJson.startsWith('{')) {
      try {
        candidates.push(Buffer.from(rawJson, 'base64').toString('utf8'));
      } catch {
        // Ignore invalid base64
      }
    }
    for (const candidate of candidates) {
      try {
        const parsed = JSON.parse(candidate) as {
          project_id?: string;
          client_email?: string;
          private_key?: string;
        };
        if (
          typeof parsed.client_email === 'string' &&
          parsed.client_email.includes('@') &&
          typeof parsed.private_key === 'string' &&
          parsed.private_key.includes('BEGIN')
        ) {
          return {
            projectId: typeof parsed.project_id === 'string' ? parsed.project_id.trim() : undefined,
            clientEmail: parsed.client_email.trim(),
            privateKey: parsed.private_key.replace(/\\n/g, '\n'),
            source: 'FIREBASE_SERVICE_ACCOUNT_JSON',
          };
        }
      } catch {
        // Try next candidate
      }
    }
  }

  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim() || '';
  const privateKeyRaw = process.env.FIREBASE_PRIVATE_KEY?.trim() || '';
  if (
    isRealEnvValue(clientEmail) &&
    isRealEnvValue(privateKeyRaw) &&
    clientEmail.includes('@') &&
    privateKeyRaw.includes('BEGIN')
  ) {
    return {
      projectId: isRealEnvValue(process.env.FIREBASE_PROJECT_ID)
        ? process.env.FIREBASE_PROJECT_ID!.trim()
        : undefined,
      clientEmail,
      privateKey: privateKeyRaw.replace(/\\n/g, '\n'),
      source: 'FIREBASE_CLIENT_EMAIL_PRIVATE_KEY',
    };
  }

  return null;
}

let cachedAdminApp: App | null = null;
let cachedCredentialMode: 'service_account_env' | 'application_default_credentials' =
  'application_default_credentials';

export function getFirebaseAdminStatus(): {
  initialized: boolean;
  credentialMode: 'service_account_env' | 'application_default_credentials';
  projectId: string;
} {
  const configured = parseConfiguredFirebaseServiceAccount();
  const appletConfig = loadFirebaseAppletConfig();
  const projectId =
    configured?.projectId || appletConfig.projectId || getFirebaseProjectId().projectId;
  return {
    initialized: cachedAdminApp !== null || getApps().length > 0,
    credentialMode: configured ? 'service_account_env' : cachedCredentialMode,
    projectId,
  };
}

export function getFirebaseAdminApp(): App {
  if (cachedAdminApp) return cachedAdminApp;
  const existingApps = getApps();
  if (existingApps.length > 0) {
    cachedAdminApp = getApp();
    return cachedAdminApp;
  }

  const appletConfig = loadFirebaseAppletConfig();
  const configuredCreds = parseConfiguredFirebaseServiceAccount();
  const projectId =
    configuredCreds?.projectId || appletConfig.projectId || getFirebaseProjectId().projectId;
  const storageBucket = getFirebaseStorageBucketName();

  if (configuredCreds) {
    cachedCredentialMode = 'service_account_env';
    cachedAdminApp = initializeApp({
      credential: cert({
        projectId,
        clientEmail: configuredCreds.clientEmail,
        privateKey: configuredCreds.privateKey,
      }),
      projectId,
      storageBucket,
    });
    return cachedAdminApp;
  }

  cachedCredentialMode = 'application_default_credentials';
  cachedAdminApp = initializeApp({ projectId, storageBucket });
  return cachedAdminApp;
}

export function getFirebaseAdminFirestore(): Firestore {
  const app = getFirebaseAdminApp();
  const dbId = getFirebaseDatabaseId();
  if (dbId && dbId !== '(default)') {
    return getFirestore(app, dbId);
  }
  return getFirestore(app);
}

export function getFirebaseAdminStorage(): Storage {
  const app = getFirebaseAdminApp();
  return getStorage(app);
}
