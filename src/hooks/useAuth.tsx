import { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithCredential, GoogleAuthProvider, signOut, type User } from 'firebase/auth';
import { auth, googleProvider, GOOGLE_WEB_CLIENT_ID } from '../lib/firebase';
import { isNativePlatform } from '../lib/platform';

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function signInNative(): Promise<void> {
  const { GoogleSignIn } = await import('@capawesome/capacitor-google-sign-in');
  await GoogleSignIn.initialize({
    clientId: GOOGLE_WEB_CLIENT_ID,
  });
  const result = await GoogleSignIn.signIn();
  const credential = GoogleAuthProvider.credential(result.idToken);
  await signInWithCredential(auth, credential);
}

async function signOutNative(): Promise<void> {
  try {
    const { GoogleSignIn } = await import('@capawesome/capacitor-google-sign-in');
    await GoogleSignIn.signOut();
  } catch { /* plugin signOut may throw if never initialized */ }
  await signOut(auth);
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      setUser(firebaseUser);
      setLoading(false);
    });
    return unsubscribe;
  }, []);

  const handleSignIn = useCallback(async () => {
    if (isNativePlatform()) {
      await signInNative();
    } else {
      await signInWithPopup(auth, googleProvider);
    }
  }, []);

  const handleLogout = useCallback(async () => {
    if (isNativePlatform()) {
      await signOutNative();
    } else {
      await signOut(auth);
    }
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, signInWithGoogle: handleSignIn, logout: handleLogout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
