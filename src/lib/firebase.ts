import { initializeApp, getApps, getApp, type FirebaseOptions } from 'firebase/app';
import {
  initializeFirestore,
  doc,
  getDocFromServer,
  Firestore,
} from 'firebase/firestore';
import { getDatabase, Database } from 'firebase/database';
import firebaseConfig from '../../firebase-applet-config.json';

const resolvedAuthDomain =
  typeof firebaseConfig.authDomain === 'string' && firebaseConfig.authDomain.trim()
    ? firebaseConfig.authDomain.trim()
    : `${firebaseConfig.projectId}.firebaseapp.com`;

const firebaseOptions: FirebaseOptions = {
  apiKey: firebaseConfig.apiKey,
  authDomain: resolvedAuthDomain,
  projectId: firebaseConfig.projectId,
  storageBucket: firebaseConfig.storageBucket,
  messagingSenderId: firebaseConfig.messagingSenderId,
  appId: firebaseConfig.appId,
  ...(firebaseConfig.measurementId ? { measurementId: firebaseConfig.measurementId } : {}),
};

// Initialize the Firebase application for Firestore and Realtime Database services
// (Authentication is handled exclusively by Supabase Auth in src/lib/supabase.ts)
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseOptions);

// Initialize Firestore specifying database ID and long-polling to avoid iframe/proxy stream timeouts
export const db: Firestore = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
  },
  firebaseConfig.firestoreDatabaseId
);

// Resolve Firebase Realtime Database URL (supports explicit VITE_FIREBASE_DATABASE_URL override)
const envDatabaseUrl =
  typeof import.meta !== 'undefined' &&
  typeof (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_FIREBASE_DATABASE_URL ===
    'string'
    ? (import.meta as { env?: Record<string, string | undefined> }).env!.VITE_FIREBASE_DATABASE_URL!.trim()
    : '';

export const realtimeDatabaseUrl: string =
  envDatabaseUrl ||
  (firebaseConfig as { databaseURL?: string }).databaseURL ||
  `https://${firebaseConfig.projectId}-default-rtdb.firebaseio.com`;

let rtdbInstance: Database | null = null;
try {
  rtdbInstance = getDatabase(app, realtimeDatabaseUrl);
} catch (err) {
  console.warn('[Firebase RTDB] Initialization warning:', err);
  rtdbInstance = null;
}

export const rtdb: Database | null = rtdbInstance;

// Operation Types for error diagnosis
export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

/**
 * Standardized Firestore error handler conforming to FirestoreErrorInfo
 */
export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      providerInfo: [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/**
 * Tests connection to Firestore from server on boot
 */
export async function testFirestoreConnection(): Promise<boolean> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase client is offline. Checking network or config.');
    }
    return false;
  }
}

// Perform boot test connection asynchronously
testFirestoreConnection().catch(() => {
  // Silent catch on boot
});
