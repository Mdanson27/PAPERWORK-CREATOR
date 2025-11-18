// src/contexts/AuthContext.jsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import { auth, db } from '../lib/firebase';
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as fbSignOut,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  onSnapshot,
} from 'firebase/firestore';

const AuthContext = createContext(undefined);

/** Ensure a minimal user profile exists and bump activity timestamps */
async function ensureUserDoc(uid, email) {
  if (!uid) return;
  const ref = doc(db, 'users', uid);
  const snap = await getDoc(ref);

  if (!snap.exists()) {
    await setDoc(ref, {
      email: email ?? null,
      role: 'user',              // flip to 'admin' manually in Console for admins
      plan: 'basic',             // default plan
      status: 'active',          // 'active' | 'deactivated'
      createdAt: serverTimestamp(),
      lastActiveAt: serverTimestamp(),
    });
  } else {
    // keep email synced and bump lastActiveAt on (re)login
    await updateDoc(ref, {
      email: email ?? snap.data()?.email ?? null,
      lastActiveAt: serverTimestamp(),
    });
  }
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Live profile (role / plan / status)
  const [profile, setProfile] = useState(null);
  const [profileLoading, setProfileLoading] = useState(true);

  // Auth state listener + user profile upsert + live profile subscription
  useEffect(() => {
    let unsubProfile = null;

    const unsubAuth = onAuthStateChanged(auth, async (u) => {
      setUser(u || null);

      // tear down any prior profile listener
      if (typeof unsubProfile === 'function') {
        unsubProfile();
        unsubProfile = null;
      }

      try {
        if (u?.uid) {
          await ensureUserDoc(u.uid, u.email);

          // subscribe to live user profile for plan/status/role
          const ref = doc(db, 'users', u.uid);
          setProfileLoading(true);
          unsubProfile = onSnapshot(
            ref,
            (snap) => {
              setProfile(snap.exists() ? { id: snap.id, ...snap.data() } : null);
              setProfileLoading(false);
            },
            () => {
              // on snapshot error, keep app usable
              setProfile(null);
              setProfileLoading(false);
            }
          );
        } else {
          setProfile(null);
          setProfileLoading(false);
        }
      } catch {
        // never block auth UI on profile writes
        setProfile(null);
        setProfileLoading(false);
      }

      setLoading(false);
    });

    return () => {
      unsubAuth();
      if (typeof unsubProfile === 'function') unsubProfile();
    };
  }, []);

  // Heartbeat: update lastActiveAt periodically & on tab focus
  useEffect(() => {
    if (!user?.uid) return;
    let intervalId;

    const ping = async () => {
      try {
        await updateDoc(doc(db, 'users', user.uid), {
          lastActiveAt: serverTimestamp(),
        });
      } catch {
        // ignore heartbeat errors
      }
    };

    const onVis = () => {
      if (document.visibilityState === 'visible') ping();
    };
    document.addEventListener('visibilitychange', onVis);
    intervalId = setInterval(ping, 5 * 60 * 1000); // every 5 minutes

    return () => {
      document.removeEventListener('visibilitychange', onVis);
      clearInterval(intervalId);
    };
  }, [user?.uid]);

  // Public API
  const signIn = async (email, password) => {
    await signInWithEmailAndPassword(auth, email, password);
    // onAuthStateChanged will handle profile upsert + subscribe
  };

  const signUp = async (email, password) => {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    try { await ensureUserDoc(cred.user?.uid, cred.user?.email); } catch {}
  };

  const signOut = async () => {
    await fbSignOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        profile,          // { role, plan, status, ... }
        profileLoading,
        isAdmin: profile?.role === 'admin',
        signIn,
        signUp,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
