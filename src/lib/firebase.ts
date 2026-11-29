import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfigData from '../../firebase-applet-config.json';

const firebaseConfig = {
  apiKey: firebaseConfigData.apiKey,
  authDomain: firebaseConfigData.authDomain,
  projectId: firebaseConfigData.projectId,
  storageBucket: firebaseConfigData.storageBucket,
  messagingSenderId: firebaseConfigData.messagingSenderId,
  appId: firebaseConfigData.appId,
  measurementId: firebaseConfigData.measurementId
};

// Initialize Firebase App
export const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

// Initialize Auth
export const auth = getAuth(app);
// Default Google Auth Provider with basic non-sensitive scopes for standard login
export const googleProvider = new GoogleAuthProvider();
googleProvider.addScope('email');
googleProvider.addScope('profile');
googleProvider.addScope('openid');

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/contacts',
  'https://www.googleapis.com/auth/calendar.events',
];

// Dedicated workspace provider with all requested Workspace scopes
export const workspaceProvider = new GoogleAuthProvider();
workspaceProvider.addScope('email');
workspaceProvider.addScope('profile');
workspaceProvider.addScope('openid');
WORKSPACE_SCOPES.forEach(scope => {
  workspaceProvider.addScope(scope);
});
workspaceProvider.setCustomParameters({
  prompt: 'select_account consent',
  access_type: 'offline',
});

// In-memory access token caching (per Workspace skill security requirements)
let cachedAccessToken: string | null = null;
let isSigningIn = false;

type TokenListener = (token: string | null) => void;
const tokenListeners = new Set<TokenListener>();

export const onTokenChange = (listener: TokenListener) => {
  tokenListeners.add(listener);
  return () => {
    tokenListeners.delete(listener);
  };
};

export const getAccessToken = (): string | null => {
  return cachedAccessToken;
};

export const setAccessToken = (token: string | null) => {
  cachedAccessToken = token;
  tokenListeners.forEach(fn => {
    try {
      fn(token);
    } catch (e) {
      console.error('Error in token listener:', e);
    }
  });
};

/**
 * Sign in with Google.
 * Uses workspaceProvider to request Google Workspace scopes (Tasks, Docs, Contacts, Meet)
 * so that live workspace data syncs smoothly with the authenticated Google account.
 */
export const googleSignIn = async (useWorkspaceScopes = true): Promise<{ user: User; accessToken: string } | null> => {
  try {
    isSigningIn = true;
    const provider = useWorkspaceScopes ? workspaceProvider : googleProvider;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (!credential?.accessToken) {
      throw new Error('Failed to get access token from Google Auth');
    }
    setAccessToken(credential.accessToken);
    return { user: result.user, accessToken: credential.accessToken };
  } catch (error: any) {
    const errorStr = (
      String(error?.code || '') + ' ' + 
      String(error?.message || '') + ' ' + 
      String(error || '')
    ).toLowerCase();

    const isUserDismissed = 
      errorStr.includes('popup-closed-by-user') ||
      errorStr.includes('cancelled-popup-request') ||
      errorStr.includes('popup_closed_by_user') ||
      errorStr.includes('popup-blocked') ||
      errorStr.includes('popup_blocked');

    if (isUserDismissed) {
      // User dismissed or closed the popup before completing sign in; cleanly return null
      return null;
    }

    console.error('Sign in error:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
};

/**
 * Specifically authorize and sync Google Workspace with the currently logged-in account
 */
export const syncWorkspace = async (): Promise<{ user: User; accessToken: string } | null> => {
  return googleSignIn(true);
};

export const logoutGoogle = async () => {
  await signOut(auth);
  setAccessToken(null);
};

// Clear token on sign out
onAuthStateChanged(auth, (user) => {
  if (!user && !isSigningIn) {
    setAccessToken(null);
  }
});

// Initialize Firestore with specific databaseId if provided
const customDbId = (firebaseConfigData as any)?.firestoreDatabaseId;
export const db = customDbId && customDbId !== '(default)'
  ? getFirestore(app, customDbId)
  : getFirestore(app);

// Test connection on boot as instructed by Firebase guidelines
export async function testFirestoreConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.warn('Firebase Firestore is currently running in offline-fallback mode.');
    }
  }
}

testFirestoreConnection();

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

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData?.map(provider => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

export { signInWithPopup, signOut, onAuthStateChanged };
export type { User };
