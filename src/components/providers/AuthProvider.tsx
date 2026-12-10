"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInAnonymously,
  type User,
} from "firebase/auth";
import {
  getFirebaseAuth,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import type { UserProfile } from "@/types";
import { useToast } from "./ToastProvider";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  firebaseReady: boolean;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

async function syncUserProfile(user: User): Promise<UserProfile | null> {
  const { getFirebaseDb } = await import("@/lib/firebase/db-client");
  const db = getFirebaseDb();
  if (!db) return null;

  const { doc, getDoc, setDoc } = await import("firebase/firestore");
  const ref = doc(db, "users", user.uid);
  const snap = await getDoc(ref);
  const nowIso = new Date().toISOString();

  if (!snap.exists()) {
    const created: UserProfile = {
      uid: user.uid,
      name: user.displayName || user.email?.split("@")[0] || "Tiffin Friend",
      email: user.email || "",
      photoURL: user.photoURL || "",
      fcmTokens: [],
      createdAt: nowIso,
    };
    await setDoc(ref, created);
    return created;
  }

  const data = snap.data() as UserProfile;
  const nextName = user.displayName || data.name || "Tiffin Friend";
  const nextPhoto = user.photoURL || data.photoURL || "";
  if (nextName !== data.name || nextPhoto !== data.photoURL) {
    await setDoc(ref, { name: nextName, photoURL: nextPhoto }, { merge: true });
  }
  return { ...data, uid: user.uid, name: nextName, photoURL: nextPhoto };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const { showToast } = useToast();

  useEffect(() => {
    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
      if (!nextUser) {
        try {
          await signInAnonymously(auth);
          return;
        } catch (err) {
          const message =
            err instanceof Error ? err.message : "Could not start the app session.";
          showToast(message, "error");
        }
      }

      setUser(nextUser);
      if (nextUser) {
        try {
          const synced = await syncUserProfile(nextUser);
          setProfile(synced);
        } catch {
          setProfile({
            uid: nextUser.uid,
            name: nextUser.displayName || "Friend",
            email: nextUser.email || "",
            photoURL: nextUser.photoURL || "",
            fcmTokens: [],
            createdAt: new Date().toISOString(),
          });
        }
      } else {
        setProfile(null);
      }
      setLoading(false);
    });

    return () => unsub();
  }, [showToast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        firebaseReady: isFirebaseConfigured,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
