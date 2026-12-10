"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";
import type { LottieProps } from "lottie-react";
import {
  AnimatePresence,
  motion,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import { Flame, Sparkles, UtensilsCrossed, X } from "lucide-react";
import { steamSparkleLottie } from "@/lib/lottie/steam-animation";

const LottiePlayer = dynamic<LottieProps>(
  () => import("lottie-react").then((mod) => mod.Lottie),
  { ssr: false }
);

/**
 * Animated count-up currency / integer display using Framer Motion spring physics.
 */
export function AnimatedCounter({
  value,
  prefix = "",
  suffix = "",
  className = "",
}: {
  value: number;
  prefix?: string;
  suffix?: string;
  className?: string;
}) {
  const prefersReduced = useReducedMotion();
  const spring = useSpring(value, { stiffness: 120, damping: 20 });
  const rounded = useTransform(spring, (latest) =>
    Math.round(latest).toLocaleString("en-IN")
  );
  const [display, setDisplay] = useState(() =>
    Math.round(value).toLocaleString("en-IN")
  );

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(Math.round(value).toLocaleString("en-IN"));
      return;
    }
    spring.set(value);
    const unsub = rounded.on("change", (v) => setDisplay(v));
    return () => unsub();
  }, [value, spring, rounded, prefersReduced]);

  return (
    <span className={className}>
      {prefix}
      {display}
      {suffix}
    </span>
  );
}

/**
 * Sizzling pan + steaming tiffin loader for initial app & auth checks.
 */
export function SizzlingPanLoader({
  label = "Warming up your tiffin...",
}: {
  label?: string;
}) {
  const prefersReduced = useReducedMotion();

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-cream-50 px-6 text-center dark:bg-[#14100d]">
      <div className="relative flex h-36 w-40 items-center justify-center">
        {/* Lazy-loaded Lottie steam sparkles */}
        {!prefersReduced && (
          <div className="pointer-events-none absolute -top-6 h-24 w-24 opacity-80">
            <LottiePlayer src={steamSparkleLottie} autoplay loop className="h-24 w-24" />
          </div>
        )}

        {/* Rising steam paths */}
        {!prefersReduced && (
          <div className="absolute -top-2 flex gap-3">
            {[0, 0.35, 0.7].map((delay, i) => (
              <motion.span
                key={i}
                className="h-7 w-1.5 rounded-full bg-gradient-to-t from-saffron-400/70 to-transparent"
                animate={{
                  y: [0, -18, -28],
                  opacity: [0.2, 0.85, 0],
                  scaleX: [1, 1.3, 0.8],
                }}
                transition={{
                  duration: 1.5,
                  repeat: Infinity,
                  delay,
                  ease: "easeOut",
                }}
              />
            ))}
          </div>
        )}

        {/* Sizzling pan + steel tiffin */}
        <motion.svg
          viewBox="0 0 160 120"
          className="h-32 w-36 drop-shadow-md"
          animate={prefersReduced ? {} : { y: [0, -3, 0] }}
          transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
        >
          {/* Stove flame */}
          <motion.ellipse
            cx="72"
            cy="104"
            rx="28"
            ry="6"
            fill="#F97316"
            opacity="0.4"
            animate={prefersReduced ? {} : { scaleX: [0.9, 1.12, 0.9] }}
            transition={{ duration: 0.6, repeat: Infinity }}
          />
          {/* Pan handle */}
          <rect x="112" y="76" width="38" height="8" rx="4" fill="#57534E" />
          {/* Pan body */}
          <path
            d="M28 74 H116 C116 90 102 98 72 98 C42 98 28 90 28 74 Z"
            fill="#292524"
          />
          {/* Steel tiffin container inside */}
          <rect x="46" y="40" width="52" height="34" rx="8" fill="#E7E5E4" />
          <rect x="46" y="54" width="52" height="4" fill="#A8A29E" />
          {/* Lid */}
          <rect x="43" y="32" width="58" height="10" rx="5" fill="#D6D3D1" />
          <path
            d="M64 32 C64 24 80 24 80 32"
            fill="none"
            stroke="#78716C"
            strokeWidth="3"
          />
        </motion.svg>
      </div>
      <p className="mt-3 font-display text-base font-semibold text-stone-700 dark:text-amber-100">
        {label}
      </p>
      <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
        Freshly tracking home-cooked lunches
      </p>
    </div>
  );
}

/**
 * Landing hero illustration: steaming multi-tier steel tiffin, piggy bank + dropping coins,
 * and parallax floating Indian food icons.
 */
export function HeroTiffinScene() {
  const prefersReduced = useReducedMotion();

  return (
    <div className="relative mx-auto flex h-72 w-full max-w-sm items-center justify-center overflow-hidden rounded-4xl bg-gradient-to-br from-amber-100/80 via-orange-50 to-rose-100/70 p-4 shadow-soft dark:from-[#2b1f16] dark:via-[#221912] dark:to-[#2b1718]">
      {/* Floating food icons (roti, dal, rice, spoon) */}
      {[
        { emoji: "🫓", x: "left-5 top-6", delay: 0 },
        { emoji: "🍛", x: "right-6 top-8", delay: 0.4 },
        { emoji: "🍚", x: "left-7 bottom-7", delay: 0.8 },
        { emoji: "🥄", x: "right-7 bottom-8", delay: 1.1 },
      ].map((item, idx) => (
        <motion.div
          key={idx}
          className={`absolute ${item.x} flex h-11 w-11 items-center justify-center rounded-2xl bg-white/80 text-xl shadow-sm backdrop-blur-sm dark:bg-stone-800/80`}
          animate={
            prefersReduced
              ? {}
              : { y: [0, -8, 0], rotate: [0, idx % 2 === 0 ? 6 : -6, 0] }
          }
          transition={{
            duration: 3 + idx * 0.4,
            repeat: Infinity,
            delay: item.delay,
            ease: "easeInOut",
          }}
        >
          {item.emoji}
        </motion.div>
      ))}

      {/* Center composition: Tiffin Box + Piggy Bank with dropping coins */}
      <div className="relative z-10 flex items-end gap-5">
        {/* Steaming 3-tier Steel Tiffin Dabba */}
        <div className="relative flex flex-col items-center">
          {!prefersReduced && (
            <div className="mb-1 flex gap-2">
              {[0, 0.4, 0.8].map((delay, i) => (
                <motion.span
                  key={i}
                  className="h-6 w-1.5 rounded-full bg-gradient-to-t from-saffron-500/60 to-transparent"
                  animate={{ y: [0, -16], opacity: [0.3, 0.9, 0] }}
                  transition={{
                    duration: 1.8,
                    repeat: Infinity,
                    delay,
                    ease: "easeOut",
                  }}
                />
              ))}
            </div>
          )}
          <motion.svg
            viewBox="0 0 110 130"
            className="h-36 w-28 drop-shadow-lg"
            animate={prefersReduced ? {} : { y: [0, -5, 0] }}
            transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
          >
            {/* Side steel handle frame */}
            <path
              d="M22 30 V112 C22 118 88 118 88 112 V30"
              fill="none"
              stroke="#78716C"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M40 24 C40 12 70 12 70 24"
              fill="none"
              stroke="#57534E"
              strokeWidth="4"
            />
            {/* Tier 3 (Bottom) */}
            <rect x="27" y="86" width="56" height="24" rx="6" fill="#D6D3D1" />
            {/* Tier 2 (Middle) */}
            <rect x="27" y="60" width="56" height="24" rx="6" fill="#E7E5E4" />
            {/* Tier 1 (Top) */}
            <rect x="27" y="34" width="56" height="24" rx="6" fill="#F5F5F4" />
            {/* Saffron band */}
            <rect x="27" y="42" width="56" height="5" fill="#F97316" />
            {/* Top Lid */}
            <rect x="24" y="24" width="62" height="12" rx="6" fill="#A8A29E" />
          </motion.svg>
        </div>

        {/* Terracotta Piggy Bank + Falling ₹ Coins */}
        <div className="relative flex flex-col items-center">
          {!prefersReduced && (
            <motion.div
              className="mb-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-amber-600 bg-amber-400 text-xs font-bold text-amber-950 shadow-sm"
              animate={{
                y: [-28, 12],
                opacity: [0, 1, 1, 0],
                scale: [0.85, 1, 0.8],
              }}
              transition={{
                duration: 1.7,
                repeat: Infinity,
                ease: "easeIn",
              }}
            >
              ₹
            </motion.div>
          )}
          <motion.svg
            viewBox="0 0 110 95"
            className="h-24 w-28 drop-shadow-md"
            animate={prefersReduced ? {} : { scale: [1, 1.04, 1] }}
            transition={{
              duration: 1.7,
              repeat: Infinity,
              delay: 1.1,
              ease: "easeOut",
            }}
          >
            {/* Ears */}
            <ellipse cx="36" cy="24" rx="9" ry="12" fill="#EA580C" />
            {/* Body */}
            <ellipse cx="58" cy="52" rx="38" ry="28" fill="#F97316" />
            {/* Snout */}
            <ellipse cx="20" cy="52" rx="10" ry="13" fill="#FB923C" />
            <circle cx="17" cy="49" r="2" fill="#7C2D12" />
            <circle cx="17" cy="55" r="2" fill="#7C2D12" />
            {/* Eye */}
            <circle cx="36" cy="43" r="3.5" fill="#1C1917" />
            {/* Coin slot */}
            <rect x="48" y="27" width="18" height="4" rx="2" fill="#7C2D12" />
            {/* Legs */}
            <rect x="36" y="74" width="10" height="14" rx="4" fill="#C2410C" />
            <rect x="68" y="74" width="10" height="14" rx="4" fill="#C2410C" />
            {/* ₹ badge */}
            <text
              x="58"
              y="58"
              textAnchor="middle"
              fill="#FFFBEB"
              fontWeight="bold"
              fontSize="18"
            >
              ₹70
            </text>
          </motion.svg>
        </div>
      </div>
    </div>
  );
}

/**
 * Fires celebratory saffron/turmeric/emerald confetti burst.
 */
export function fireTiffinConfetti(intensity: "tick" | "milestone" = "tick") {
  if (typeof window === "undefined") return;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

  const colors = ["#F97316", "#F59E0B", "#10B981", "#E11D48", "#FDE047"];
  void import("canvas-confetti").then(({ default: confetti }) => {
    if (intensity === "tick") {
      void confetti({
        particleCount: 48,
        spread: 65,
        origin: { y: 0.72 },
        colors,
      });
    } else {
      void confetti({
        particleCount: 90,
        angle: 60,
        spread: 70,
        origin: { x: 0.1, y: 0.7 },
        colors,
      });
      void confetti({
        particleCount: 90,
        angle: 120,
        spread: 70,
        origin: { x: 0.9, y: 0.7 },
        colors,
      });
    }
  });
}

/**
 * Full-screen streak milestone celebration (3, 7, 14, 30+ days).
 */
export function MilestoneCelebration({
  streak,
  onClose,
}: {
  streak: number | null;
  onClose: () => void;
}) {
  useEffect(() => {
    if (streak && streak > 0) {
      fireTiffinConfetti("milestone");
    }
  }, [streak]);

  return (
    <AnimatePresence>
      {streak !== null && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-stone-950/75 px-6 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.75, y: 24 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.85, opacity: 0 }}
            transition={{ type: "spring", stiffness: 320, damping: 22 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-sm rounded-4xl border border-amber-300/30 bg-gradient-to-b from-amber-50 to-orange-100 p-7 text-center shadow-2xl dark:from-[#291e14] dark:to-[#1e1510]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close celebration"
              className="absolute right-4 top-4 rounded-full p-2 text-stone-500 hover:bg-black/5 dark:text-stone-300"
            >
              <X className="h-5 w-5" />
            </button>
            <motion.div
              animate={{ scale: [1, 1.15, 1], rotate: [0, -6, 6, 0] }}
              transition={{ duration: 1.2, repeat: Infinity }}
              className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-gradient-to-br from-saffron-500 to-chilli-600 text-white shadow-glow"
            >
              <Flame className="h-10 w-10" />
            </motion.div>
            <div className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 px-3 py-1 text-xs font-bold uppercase tracking-wider text-saffron-700 dark:text-amber-300">
              <Sparkles className="h-3.5 w-3.5" />
              Badge Unlocked
            </div>
            <h2 className="mt-2 font-display text-3xl font-extrabold text-stone-900 dark:text-cream-50">
              {streak}-Day Streak!
            </h2>
            <p className="mt-2 text-sm text-stone-600 dark:text-stone-300">
              {streak >= 30
                ? "Legendary Kitchen Master! A whole month of ghar ka khana."
                : streak >= 14
                  ? "Fortnight Dabba Champ! Your wallet and stomach thank you."
                  : streak >= 7
                    ? "Full Week Tiffin Pro! Unstoppable home-cooked consistency."
                    : "3-Day Tiffin Starter! You're building a delicious habit."}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="mt-6 w-full rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 py-3.5 font-display text-sm font-bold text-white shadow-glow transition active:scale-[0.97]"
            >
              Keep Going! 🍱
            </button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/**
 * Plate-and-fork overlay banner when an outing is saved.
 */
export function OutingSavedOverlay({
  place,
  onDone,
}: {
  place: string | null;
  onDone: () => void;
}) {
  useEffect(() => {
    if (!place) return;
    fireTiffinConfetti("tick");
    const timer = setTimeout(onDone, 2200);
    return () => clearTimeout(timer);
  }, [place, onDone]);

  return (
    <AnimatePresence>
      {place && (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.9 }}
          className="pointer-events-none fixed inset-0 z-[85] flex items-center justify-center px-6"
        >
          <div className="flex flex-col items-center rounded-4xl border border-amber-200 bg-white/95 px-8 py-6 text-center shadow-2xl backdrop-blur-xl dark:border-amber-800 dark:bg-stone-900/95">
            <motion.div
              animate={{ rotate: [0, -14, 14, 0], scale: [0.9, 1.15, 1] }}
              transition={{ duration: 0.7 }}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-gradient-to-br from-chilli-500 to-saffron-500 text-white shadow-lg"
            >
              <UtensilsCrossed className="h-8 w-8" />
            </motion.div>
            <p className="mt-3 font-display text-lg font-bold text-stone-900 dark:text-cream-50">
              Outing Logged!
            </p>
            <p className="text-sm text-stone-500 dark:text-stone-300">
              {place} added to your memories
            </p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
