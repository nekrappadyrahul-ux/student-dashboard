"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  getRedirectResult,
  onAuthStateChanged,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  getFirebaseAuth,
  getGoogleProvider,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import type { UserProfile } from "@/types";
import { useToast } from "./ToastProvider";

interface AuthContextValue {
  user: User | null;
  profile: UserProfile | null;
  loading: boolean;
  firebaseReady: boolean;
  signInWithGoogle: () => Promise<void>;
  signOutUser: () => Promise<void>;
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

    // Complete redirect login if returning from OAuth redirect
    void getRedirectResult(auth).catch((err) => {
      if (err instanceof Error && err.message) {
        showToast(err.message, "error");
      }
    });

    const unsub = onAuthStateChanged(auth, async (nextUser) => {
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

  const signInWithGoogle = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) {
      showToast(
        "Firebase is not configured yet. Please fill .env.local using .env.example.",
        "error"
      );
      return;
    }
    const provider = getGoogleProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (
        code === "auth/popup-blocked" ||
        code === "auth/operation-not-supported-in-this-environment"
      ) {
        await signInWithRedirect(auth, provider);
      } else if (code !== "auth/popup-closed-by-user") {
        const msg =
          err instanceof Error ? err.message : "Failed to sign in with Google.";
        showToast(msg, "error");
      }
    }
  }, [showToast]);

  const signOutUser = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    try {
      await signOut(auth);
      showToast("Signed out cleanly. See you tomorrow!", "info");
    } catch {
      showToast("Could not sign out. Please try again.", "error");
    }
  }, [showToast]);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        firebaseReady: isFirebaseConfigured,
        signInWithGoogle,
        signOutUser,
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
