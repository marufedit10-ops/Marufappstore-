import { initializeApp, getApps, type FirebaseApp } from 'firebase/app';
import { getAuth, type Auth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer, type Firestore } from 'firebase/firestore';
import { initializeAppCheck, ReCaptchaV3Provider, type AppCheck } from 'firebase/app-check';
import appletConfig from '../../firebase-applet-config.json';

/**
 * Connected exclusively to the provisioned isolated project: marufappstore.
 * Uses firebase-applet-config.json and passes firestoreDatabaseId explicitly.
 * Firebase Storage is intentionally excluded (external authorized download links only).
 */
const firebaseConfig = {
  apiKey: appletConfig.apiKey,
  authDomain: appletConfig.authDomain,
  projectId: appletConfig.projectId,
  appId: appletConfig.appId,
  messagingSenderId: appletConfig.messagingSenderId,
};

export const firestoreDatabaseId = appletConfig.firestoreDatabaseId;
export const firebaseProjectId = appletConfig.projectId;
export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey &&
    firebaseConfig.authDomain &&
    firebaseConfig.projectId &&
    firebaseConfig.appId &&
    firestoreDatabaseId,
);

const appInstance: FirebaseApp =
  getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);

export const firebaseApp = appInstance;
export const firebaseAuth: Auth = getAuth(appInstance);
export const firebaseDb: Firestore = getFirestore(appInstance, firestoreDatabaseId);

// Optional Firebase App Check initialization (non-breaking when site key is not configured yet).
const recaptchaSiteKey =
  (import.meta.env?.VITE_RECAPTCHA_SITE_KEY as string | undefined)?.trim() || '';

let appCheckInstance: AppCheck | null = null;
const isLoopbackHost =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '[::1]');

if (typeof window !== 'undefined' && recaptchaSiteKey && !isLoopbackHost) {
  try {
    appCheckInstance = initializeAppCheck(appInstance, {
      provider: new ReCaptchaV3Provider(recaptchaSiteKey),
      isTokenAutoRefreshEnabled: true,
    });
  } catch {
    // Do not break app load if App Check fails before Console registration is finished.
    appCheckInstance = null;
  }
}

export const isAppCheckInitialized = Boolean(appCheckInstance);
export const isAppCheckConfigured = Boolean(recaptchaSiteKey);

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
  diagnostic?: string;
  authInfo: {
    userId?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerIds?: string[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
  diagnostic?: string,
): never {
  const currentUser = firebaseAuth.currentUser;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid ?? null,
      emailVerified: currentUser?.emailVerified ?? null,
      isAnonymous: currentUser?.isAnonymous ?? null,
      tenantId: currentUser?.tenantId ?? null,
      providerIds:
        currentUser?.providerData?.map((provider) => provider.providerId) || [],
    },
    operationType,
    path,
    ...(diagnostic ? { diagnostic } : {}),
  };
  console.error('Firestore Error:', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

let connectionChecked = false;
const CONNECTION_CHECK_KEY = 'maruf_fb_conn_checked_v1';

export async function testFirestoreConnection(): Promise<void> {
  if (connectionChecked) return;
  connectionChecked = true;
  if (typeof window !== 'undefined') {
    try {
      if (window.sessionStorage.getItem(CONNECTION_CHECK_KEY) === '1') {
        return;
      }
    } catch {
      // ignore storage errors
    }
  }
  try {
    await getDocFromServer(doc(firebaseDb, 'test', 'connection'));
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(CONNECTION_CHECK_KEY, '1');
      } catch {
        // ignore
      }
    }
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration for project:', firebaseProjectId);
      return;
    }
    // Permission-denied on the non-public test doc confirms the server is reachable.
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.setItem(CONNECTION_CHECK_KEY, '1');
      } catch {
        // ignore
      }
    }
  }
}
