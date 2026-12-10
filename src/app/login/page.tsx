"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { BellRing, Camera, IndianRupee, Sparkles, Users } from "lucide-react";
import { HeroTiffinScene } from "@/components/animations/KitchenAnimations";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading, firebaseReady, signInWithGoogle } = useAuth();
  const { groups, loadingGroups } = useGroup();
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    if (loading || !user || loadingGroups) return;
    let pendingInvite: string | null = null;
    try {
      pendingInvite = sessionStorage.getItem("tiffintrack_pending_invite");
    } catch {
      // Ignore
    }
    if (pendingInvite) {
      router.replace(`/onboarding?invite=${encodeURIComponent(pendingInvite)}`);
    } else if (groups.length === 0) {
      router.replace("/onboarding");
    } else {
      router.replace("/");
    }
  }, [loading, user, loadingGroups, groups.length, router]);

  if (user && loadingGroups) {
    return (
      <main className="flex min-h-dvh items-center justify-center bg-cream-50 dark:bg-[#14100d]">
        <p className="font-display text-sm font-bold text-stone-600 dark:text-amber-100">
          Opening your tiffin table...
        </p>
      </main>
    );
  }

  const handleGoogleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <main className="relative flex min-h-dvh flex-col justify-between overflow-hidden bg-gradient-to-b from-cream-50 via-cream-100 to-amber-100/60 px-5 py-8 dark:from-[#14100d] dark:via-[#1b140f] dark:to-[#241811]">
      {/* Top Brand */}
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto flex w-full max-w-md items-center justify-between"
      >
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-saffron-500 to-turmeric-500 text-xl shadow-glow">
            🍱
          </div>
          <span className="font-display text-xl font-extrabold tracking-tight text-stone-900 dark:text-cream-50">
            TiffinTrack
          </span>
        </div>
        <span className="inline-flex items-center gap-1 rounded-full bg-saffron-500/15 px-3 py-1 text-xs font-bold text-saffron-700 dark:text-amber-300">
          <Sparkles className="h-3.5 w-3.5" />
          IST Lunch Club
        </span>
      </motion.div>

      {/* Center Hero */}
      <div className="mx-auto my-6 w-full max-w-md space-y-6">
        <motion.div
          initial={false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.35 }}
        >
          <HeroTiffinScene />
        </motion.div>

        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          className="text-center"
        >
          <h1 className="font-display text-3xl font-extrabold leading-tight text-stone-900 dark:text-cream-50 sm:text-4xl">
            Know who&apos;s bringing{" "}
            <span className="bg-gradient-to-r from-saffron-600 to-chilli-600 bg-clip-text text-transparent">
              ghar ka khana
            </span>{" "}
            tomorrow.
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-stone-600 dark:text-stone-300">
            One tap every day. Live friend board, ₹70 saved per tiffin, nudge
            reminders, outing splits &amp; food memories.
          </p>
        </motion.div>

        {/* Feature Highlights */}
        <motion.div
          initial={false}
          animate={{ opacity: 1, y: 0 }}
          className="grid grid-cols-2 gap-2.5"
        >
          {[
            { icon: Users, label: "Live Group Board", color: "text-emerald-600" },
            { icon: IndianRupee, label: "₹70 Saved / Tiffin", color: "text-saffron-600" },
            { icon: BellRing, label: "1-Tap Friend Nudge", color: "text-chilli-600" },
            { icon: Camera, label: "Tiffin & Outing Photos", color: "text-turmeric-600" },
          ].map((feat, i) => {
            const Icon = feat.icon;
            return (
              <div
                key={i}
                className="flex items-center gap-2 rounded-2xl border border-amber-900/10 bg-white/80 px-3 py-2.5 text-xs font-semibold text-stone-700 shadow-sm dark:border-amber-200/10 dark:bg-stone-900/75 dark:text-stone-200"
              >
                <Icon className={`h-4 w-4 shrink-0 ${feat.color}`} />
                <span className="truncate">{feat.label}</span>
              </div>
            );
          })}
        </motion.div>
      </div>

      {/* CTA Button */}
      <motion.div
        initial={false}
        animate={{ opacity: 1, y: 0 }}
        className="mx-auto w-full max-w-md space-y-3"
      >
        {!firebaseReady && (
          <div className="rounded-2xl border border-amber-400/50 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900 dark:bg-amber-950/60 dark:text-amber-200">
            Firebase keys are not set in <code>.env.local</code> yet. Add your
            keys from <code>.env.example</code> to enable Google Sign-In.
          </div>
        )}

        <button
          type="button"
          onClick={handleGoogleSignIn}
          disabled={signingIn}
          className="flex min-h-[60px] w-full items-center justify-center gap-3 rounded-3xl bg-stone-900 px-6 py-4 font-display text-base font-bold text-white shadow-xl transition hover:bg-stone-800 active:scale-[0.97] disabled:opacity-60 dark:bg-cream-50 dark:text-stone-900 dark:hover:bg-white"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4 6.7 2.4 2.4 6.7 2.4 12S6.7 21.6 12 21.6c6.9 0 9.6-4.8 9.6-7.3 0-.5-.1-.9-.1-1.3H12z"
            />
            <path
              fill="#34A853"
              d="M3.5 7.4l3.2 2.3C7.6 7.9 9.6 6.4 12 6.4c1.9 0 3.1.8 3.9 1.5l2.7-2.6C16.9 3.3 14.7 2.4 12 2.4c-3.7 0-6.9 2.1-8.5 5z"
            />
            <path
              fill="#FBBC05"
              d="M12 21.6c2.6 0 4.8-.9 6.4-2.3l-3-2.5c-.8.6-1.9 1-3.4 1-2.6 0-4.8-1.7-5.6-4.1l-3.2 2.4c1.6 3.2 4.9 5.5 8.8 5.5z"
            />
            <path
              fill="#4285F4"
              d="M21.6 12.2c0-.7-.1-1.3-.2-2H12v3.9h5.5c-.3 1.4-1 2.5-2.1 3.3l3 2.5c1.8-1.6 3.2-4.1 3.2-7.7z"
            />
          </svg>
          {loading
            ? "Checking session..."
            : signingIn
              ? "Connecting to Google..."
              : "Continue with Google"}
        </button>

        <p className="text-center text-[11px] text-stone-500 dark:text-stone-400">
          Private to your tiffin group · Built for India (IST &amp; ₹)
        </p>
      </motion.div>
    </main>
  );
}
