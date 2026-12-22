import {
  onAuthStateChanged,
  signInAnonymously,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from 'firebase/auth';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { auth, googleProvider, isFirebaseConfigured } from '../lib/firebase';
import { setUserStatus, upsertUserPresence } from '../services/chatService';
import type { ChatUser } from '../types/chat';
import { pickAvatarColor } from '../utils/avatar';

interface AuthContextValue {
  user: ChatUser | null;
  loading: boolean;
  isDemoMode: boolean;
  signInAsGuest: (displayName: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const DEMO_AUTH_KEY = 'oneroom_demo_auth_v1';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<ChatUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      try {
        const saved = localStorage.getItem(DEMO_AUTH_KEY);
        if (saved) {
          const parsed = JSON.parse(saved) as ChatUser;
          const activeUser: ChatUser = {
            ...parsed,
            status: 'online',
            lastSeen: Date.now(),
            isTyping: false,
          };
          setUser(activeUser);
          void upsertUserPresence(activeUser);
        }
      } catch {
        // ignore storage errors
      }
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }

      const name = fbUser.displayName?.trim() || `Guest-${fbUser.uid.slice(0, 5)}`;
      const chatUser: ChatUser = {
        uid: fbUser.uid,
        displayName: name,
        photoURL: fbUser.photoURL ?? null,
        avatarColor: pickAvatarColor(fbUser.uid),
        status: 'online',
        lastSeen: Date.now(),
        isTyping: false,
        typingUpdatedAt: Date.now(),
      };
      setUser(chatUser);
      await upsertUserPresence(chatUser).catch(() => {});
      setLoading(false);
    });

    return unsub;
  }, []);

  // Presence lifecycle: mark away when tab hidden, online when visible, offline on unload
  useEffect(() => {
    if (!user) return;

    const handleVisibility = () => {
      const nextStatus = document.visibilityState === 'hidden' ? 'away' : 'online';
      void setUserStatus(user.uid, nextStatus).catch(() => {});
    };

    const handleUnload = () => {
      void setUserStatus(user.uid, 'offline').catch(() => {});
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleUnload);

    const heartbeat = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void setUserStatus(user.uid, 'online').catch(() => {});
      }
    }, 45_000);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleUnload);
      window.clearInterval(heartbeat);
    };
  }, [user?.uid]);

  async function signInAsGuest(displayName: string) {
    const cleanName = displayName.trim().slice(0, 40) || 'Global Traveler';

    if (!isFirebaseConfigured || !auth) {
      const uid = `guest-${Math.random().toString(36).slice(2, 10)}`;
      const demoUser: ChatUser = {
        uid,
        displayName: cleanName,
        photoURL: null,
        avatarColor: pickAvatarColor(uid),
        status: 'online',
        lastSeen: Date.now(),
        isTyping: false,
        typingUpdatedAt: Date.now(),
      };
      localStorage.setItem(DEMO_AUTH_KEY, JSON.stringify(demoUser));
      setUser(demoUser);
      await upsertUserPresence(demoUser);
      return;
    }

    const cred = await signInAnonymously(auth);
    await updateProfile(cred.user, { displayName: cleanName });
    const chatUser: ChatUser = {
      uid: cred.user.uid,
      displayName: cleanName,
      photoURL: null,
      avatarColor: pickAvatarColor(cred.user.uid),
      status: 'online',
      lastSeen: Date.now(),
      isTyping: false,
      typingUpdatedAt: Date.now(),
    };
    setUser(chatUser);
    await upsertUserPresence(chatUser);
  }

  async function signInWithGoogle() {
    if (!isFirebaseConfigured || !auth) {
      await signInAsGuest('Google Demo User');
      return;
    }
    await signInWithPopup(auth, googleProvider);
  }

  async function signOut() {
    if (user) {
      await setUserStatus(user.uid, 'offline').catch(() => {});
    }
    if (!isFirebaseConfigured || !auth) {
      localStorage.removeItem(DEMO_AUTH_KEY);
      setUser(null);
      return;
    }
    await firebaseSignOut(auth);
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isDemoMode: !isFirebaseConfigured,
        signInAsGuest,
        signInWithGoogle,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
