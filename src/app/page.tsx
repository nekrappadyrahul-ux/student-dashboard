"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  BellRing,
  Calendar as CalendarIcon,
  Camera,
  Check,
  Clock,
  Flame,
  Lock,
  PiggyBank,
  RefreshCw,
  Share2,
  Sparkles,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import {
  AnimatedCounter,
  MilestoneCelebration,
  OutingSavedOverlay,
  fireTiffinConfetti,
} from "@/components/animations/KitchenAnimations";
import { CameraUploadSheet } from "@/components/camera/CameraUploadSheet";
import { ProtectedGuard } from "@/components/layout/ProtectedGuard";
import { PhotoViewerModal } from "@/components/memories/PhotoViewerModal";
import { OutingSheet } from "@/components/outings/OutingSheet";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { apiFetch } from "@/lib/api-client";
import { soundFX, triggerHaptic } from "@/lib/sound";
import {
  calculateMemberStatsFromEntries,
  formatDisplayDate,
  formatINR,
  formatTime12h,
  getTodayIST,
  getTomorrowIST,
  isCutoffPassedIST,
  isStreakMilestone,
} from "@/lib/tiffin-logic";
import type { TiffinEntry, TiffinPhoto, TiffinStatus } from "@/types";

function HomeContent() {
  const { user } = useAuth();
  const {
    activeGroup,
    members,
    entries,
    photos,
    nudges,
    loadingDetails,
  } = useGroup();
  const { showToast } = useToast();
  const prefersReduced = useReducedMotion();

  const [todayStr, setTodayStr] = useState(() => getTodayIST());
  const [tomorrowStr, setTomorrowStr] = useState(() => getTomorrowIST());
  const [selectedDate, setSelectedDate] = useState(() => getTodayIST());
  const [note, setNote] = useState("");
  const [savingTick, setSavingTick] = useState(false);
  const [nudgingUid, setNudgingUid] = useState<string | null>(null);
  const [shakeNotBringing, setShakeNotBringing] = useState(false);
  const [coinBurstVisible, setCoinBurstVisible] = useState(false);
  const [milestoneStreak, setMilestoneStreak] = useState<number | null>(null);

  const [cameraOpen, setCameraOpen] = useState(false);
  const [replacePhotoId, setReplacePhotoId] = useState<string | undefined>(
    undefined
  );
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [viewerPhotos, setViewerPhotos] = useState<TiffinPhoto[]>([]);
  const [outingOpen, setOutingOpen] = useState(false);
  const [savedOutingPlace, setSavedOutingPlace] = useState<string | null>(null);

  const prevStreakRef = useRef<number>(0);

  // Midnight rollover check in Asia/Kolkata every 30s
  useEffect(() => {
    const id = setInterval(() => {
      const nextToday = getTodayIST();
      if (nextToday !== todayStr) {
        setTodayStr(nextToday);
        setTomorrowStr(getTomorrowIST());
        setSelectedDate((prev) => (prev === todayStr ? nextToday : prev));
      }
    }, 30_000);
    return () => clearInterval(id);
  }, [todayStr]);

  const isAdmin = Boolean(activeGroup && user && activeGroup.adminUid === user.uid);
  const cutoffPassed = activeGroup
    ? isCutoffPassedIST(selectedDate, activeGroup.cutoffTime)
    : false;
  const isLockedForUser = cutoffPassed && !isAdmin;

  // Entries for selectedDate
  const dayEntriesMap = useMemo(() => {
    const map = new Map<string, TiffinEntry>();
    for (const e of entries) {
      if (e.date === selectedDate) {
        map.set(e.uid, e);
      }
    }
    return map;
  }, [entries, selectedDate]);

  const myEntry = user ? dayEntriesMap.get(user.uid) : undefined;
  const myStatus: TiffinStatus = myEntry?.status ?? "undecided";

  useEffect(() => {
    setNote(myEntry?.note ?? "");
  }, [myEntry?.note, selectedDate]);

  // My live stats
  const myStats = useMemo(() => {
    if (!user) {
      return {
        currentStreak: 0,
        bestStreak: 0,
        totalSaved: 0,
        todaySaved: 0,
        weekSaved: 0,
        monthSaved: 0,
        bringingDaysCount: 0,
      };
    }
    const mine = entries.filter((e) => e.uid === user.uid);
    return calculateMemberStatsFromEntries(mine, todayStr);
  }, [entries, user, todayStr]);

  useEffect(() => {
    prevStreakRef.current = myStats.currentStreak;
  }, [myStats.currentStreak]);

  // Photos on selected date grouped by uid
  const dayPhotosByUid = useMemo(() => {
    const map = new Map<string, TiffinPhoto[]>();
    for (const p of photos) {
      if (p.date === selectedDate && p.type !== "outing") {
        const list = map.get(p.uid) ?? [];
        list.push(p);
        map.set(p.uid, list);
      }
    }
    return map;
  }, [photos, selectedDate]);

  const myDayPhotos = user ? dayPhotosByUid.get(user.uid) ?? [] : [];

  // Counts for summary chips
  const summaryCounts = useMemo(() => {
    let bringing = 0;
    let notBringing = 0;
    let undecided = 0;

    for (const m of members) {
      const st = dayEntriesMap.get(m.uid)?.status ?? "undecided";
      if (st === "bringing") bringing += 1;
      else if (st === "not_bringing") notBringing += 1;
      else undecided += 1;
    }
    return { bringing, notBringing, undecided };
  }, [members, dayEntriesMap]);

  // Sort members: Bringing -> Not bringing -> Not responded
  const sortedMembers = useMemo(() => {
    const order: Record<TiffinStatus, number> = {
      bringing: 0,
      not_bringing: 1,
      undecided: 2,
    };
    return [...members].sort((a, b) => {
      const sa = dayEntriesMap.get(a.uid)?.status ?? "undecided";
      const sb = dayEntriesMap.get(b.uid)?.status ?? "undecided";
      if (order[sa] !== order[sb]) return order[sa] - order[sb];
      return a.displayName.localeCompare(b.displayName);
    });
  }, [members, dayEntriesMap]);

  const nudgedSet = useMemo(() => {
    const s = new Set<string>();
    for (const n of nudges) {
      if (n.date === selectedDate) {
        s.add(n.targetUid);
      }
    }
    return s;
  }, [nudges, selectedDate]);

  const handleTick = async (nextStatus: TiffinStatus) => {
    if (!activeGroup || !user) return;
    if (isLockedForUser) {
      showToast(
        `Cutoff (${formatTime12h(activeGroup.cutoffTime)} IST) has passed!`,
        "error"
      );
      return;
    }

    setSavingTick(true);
    try {
      const res = await apiFetch<{
        entry: TiffinEntry;
        stats: { currentStreak: number; bestStreak: number; totalSaved: number };
      }>("/api/entries", {
        method: "POST",
        body: {
          groupId: activeGroup.id,
          date: selectedDate,
          status: nextStatus,
          note: note.trim(),
        },
      });

      if (nextStatus === "bringing") {
        triggerHaptic([16, 28, 16]);
        soundFX.playCoinClink();
        fireTiffinConfetti("tick");
        setCoinBurstVisible(true);
        setTimeout(() => setCoinBurstVisible(false), 1600);

        if (
          res.stats.currentStreak > prevStreakRef.current &&
          isStreakMilestone(res.stats.currentStreak)
        ) {
          soundFX.playMilestone();
          setMilestoneStreak(res.stats.currentStreak);
        }
        showToast(
          `Awesome! Saved ${formatINR(res.entry.amountSaved)} 🍱`,
          "success"
        );
      } else if (nextStatus === "not_bringing") {
        triggerHaptic(12);
        soundFX.playPop();
        setShakeNotBringing(true);
        setTimeout(() => setShakeNotBringing(false), 450);
        showToast("Updated: Not bringing tiffin.", "info");
      } else {
        soundFX.playPop();
        showToast("Marked as undecided.", "info");
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save your status.",
        "error"
      );
    } finally {
      setSavingTick(false);
    }
  };

  const handleNudge = async (targetUid: string, displayName: string) => {
    if (!activeGroup) return;
    setNudgingUid(targetUid);
    try {
      await apiFetch("/api/nudge", {
        method: "POST",
        body: {
          groupId: activeGroup.id,
          targetUid,
          date: selectedDate,
        },
      });
      soundFX.playPop();
      triggerHaptic(15);
      showToast(`Nudged ${displayName.split(" ")[0]}! 🔔`, "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not nudge right now.",
        "error"
      );
    } finally {
      setNudgingUid(null);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!activeGroup) return;
    try {
      await apiFetch(
        `/api/photos/${photoId}?groupId=${encodeURIComponent(activeGroup.id)}`,
        { method: "DELETE" }
      );
      showToast("Photo removed.", "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not remove photo.",
        "error"
      );
    }
  };

  const shareInviteWhatsApp = () => {
    if (!activeGroup) return;
    const url = `${window.location.origin}/join/${activeGroup.inviteCode}`;
    const msg = `Join "${activeGroup.name}" on TiffinTrack 🍱\nCode: ${activeGroup.inviteCode}\n${url}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <div className="space-y-5">
      {/* Day Segmented Switch + Future Date Picker */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex rounded-2xl bg-amber-100/80 p-1 dark:bg-stone-900">
          {[
            { label: "Today", value: todayStr },
            { label: "Tomorrow", value: tomorrowStr },
          ].map((opt) => {
            const active = selectedDate === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => setSelectedDate(opt.value)}
                className={`relative rounded-xl px-4 py-2 text-xs font-bold transition ${
                  active
                    ? "text-white"
                    : "text-stone-600 dark:text-stone-400"
                }`}
              >
                {active && (
                  <motion.span
                    layoutId="home-day-pill"
                    transition={{ type: "spring", stiffness: 360, damping: 28 }}
                    className="absolute inset-0 rounded-xl bg-gradient-to-r from-saffron-500 to-turmeric-500 shadow-sm"
                  />
                )}
                <span className="relative z-10">{opt.label}</span>
              </button>
            );
          })}
        </div>

        <label className="flex cursor-pointer items-center gap-1.5 rounded-2xl border border-amber-900/10 bg-white/90 px-3 py-2 text-xs font-bold text-stone-700 shadow-sm dark:border-amber-200/10 dark:bg-stone-900 dark:text-stone-200">
          <CalendarIcon className="h-3.5 w-3.5 text-saffron-500" />
          <span>{formatDisplayDate(selectedDate)}</span>
          <input
            type="date"
            min={todayStr}
            value={selectedDate}
            onChange={(e) => {
              if (e.target.value) setSelectedDate(e.target.value);
            }}
            aria-label="Pick a future date"
            className="sr-only"
          />
        </label>
      </div>

      {/* My Savings + Streak Hero Strip */}
      <div className="kitchen-card relative overflow-hidden bg-gradient-to-br from-saffron-500 via-orange-500 to-turmeric-500 p-5 text-white shadow-glow">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-100">
              My Total Savings
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <AnimatedCounter
                value={myStats.totalSaved}
                prefix="₹"
                className="font-display text-4xl font-extrabold tracking-tight"
              />
              {myStats.todaySaved > 0 && (
                <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
                  +{formatINR(myStats.todaySaved)} today
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            <div className="inline-flex items-center gap-1.5 rounded-2xl bg-black/20 px-3 py-1.5 backdrop-blur-sm">
              <Flame className="h-4 w-4 text-amber-200" />
              <span className="font-display text-sm font-extrabold">
                {myStats.currentStreak}d streak
              </span>
            </div>
            <span className="text-[11px] font-medium text-amber-100">
              Best: {myStats.bestStreak}d · Week: {formatINR(myStats.weekSaved)}
            </span>
          </div>
        </div>

        {/* Animated coin drop feedback when user ticks Bringing */}
        <AnimatePresence>
          {coinBurstVisible && (
            <motion.div
              initial={{ opacity: 0, y: -24, scale: 0.8 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12 }}
              className="mt-3 flex items-center gap-2 rounded-2xl bg-white/20 px-3 py-2 text-xs font-bold backdrop-blur-sm"
            >
              <PiggyBank className="h-4 w-4 text-amber-200" />
              <span>
                Tiffin lid popped! +{formatINR(activeGroup?.savingPerTiffin ?? 70)} dropped into your piggy bank 🪙
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Daily Tick Control (Huge thumb-friendly card) */}
      <motion.section
        aria-label="Daily Tiffin Check-in"
        animate={
          shakeNotBringing && !prefersReduced
            ? { x: [0, -8, 8, -5, 5, 0] }
            : { x: 0 }
        }
        transition={{ duration: 0.4 }}
        className="kitchen-card space-y-4 p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-extrabold">
              Are you bringing tiffin{" "}
              {selectedDate === todayStr
                ? "today"
                : selectedDate === tomorrowStr
                  ? "tomorrow"
                  : `on ${formatDisplayDate(selectedDate)}`}
              ?
            </h2>
            <p className="mt-0.5 flex items-center gap-1 text-xs text-stone-500 dark:text-stone-400">
              {isLockedForUser ? (
                <>
                  <Lock className="h-3.5 w-3.5 text-chilli-500" />
                  <span>
                    Locked after {formatTime12h(activeGroup?.cutoffTime || "10:00")} IST
                  </span>
                </>
              ) : (
                <>
                  <Clock className="h-3.5 w-3.5 text-saffron-500" />
                  <span>
                    Editable until {formatTime12h(activeGroup?.cutoffTime || "10:00")} IST
                    {cutoffPassed && isAdmin ? " (Admin override)" : ""}
                  </span>
                </>
              )}
            </p>
          </div>
          {myStatus === "bringing" && (
            <span className="rounded-full bg-coriander-100 px-3 py-1 text-xs font-bold text-coriander-700 dark:bg-coriander-600/20 dark:text-emerald-300">
              🍱 Bringing
            </span>
          )}
        </div>

        {/* Note input */}
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          disabled={isLockedForUser || savingTick}
          maxLength={120}
          placeholder="Optional note (e.g. Paneer sabzi + roti)"
          className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-3 text-sm outline-none focus:border-saffron-500 disabled:opacity-60 dark:border-amber-200/15 dark:bg-stone-900"
        />

        {/* Huge >= 56px thumb buttons */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            disabled={isLockedForUser || savingTick}
            onClick={() => void handleTick("bringing")}
            className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl px-2 py-2.5 text-xs font-bold transition active:scale-[0.96] disabled:opacity-50 ${
              myStatus === "bringing"
                ? "bg-gradient-to-br from-coriander-500 to-emerald-600 text-white shadow-lg ring-2 ring-emerald-300"
                : "border border-emerald-500/25 bg-coriander-50 text-coriander-700 hover:bg-coriander-100 dark:bg-emerald-950/40 dark:text-emerald-300"
            }`}
          >
            <Check className="mb-0.5 h-5 w-5" />
            <span>Bringing</span>
            <span className="text-[10px] opacity-85">
              +{formatINR(activeGroup?.savingPerTiffin ?? 70)}
            </span>
          </button>

          <button
            type="button"
            disabled={isLockedForUser || savingTick}
            onClick={() => void handleTick("not_bringing")}
            className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl px-2 py-2.5 text-xs font-bold transition active:scale-[0.96] disabled:opacity-50 ${
              myStatus === "not_bringing"
                ? "bg-gradient-to-br from-chilli-500 to-rose-600 text-white shadow-lg ring-2 ring-rose-300"
                : "border border-rose-500/25 bg-chilli-50 text-chilli-700 hover:bg-chilli-100 dark:bg-rose-950/40 dark:text-rose-300"
            }`}
          >
            <X className="mb-0.5 h-5 w-5" />
            <span>Not bringing</span>
          </button>

          <button
            type="button"
            disabled={isLockedForUser || savingTick}
            onClick={() => void handleTick("undecided")}
            className={`flex min-h-[58px] flex-col items-center justify-center rounded-2xl px-2 py-2.5 text-xs font-bold transition active:scale-[0.96] disabled:opacity-50 ${
              myStatus === "undecided"
                ? "bg-stone-800 text-white shadow-md dark:bg-stone-200 dark:text-stone-900"
                : "border border-stone-300/60 bg-stone-100 text-stone-600 hover:bg-stone-200 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
            }`}
          >
            <Sparkles className="mb-0.5 h-5 w-5" />
            <span>Not decided</span>
          </button>
        </div>

        {/* Daily Photo Prompt Card when Bringing */}
        {myStatus === "bringing" && (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-3xl border border-amber-300/40 bg-amber-50/80 p-4 dark:border-amber-700/30 dark:bg-stone-900/80"
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-display text-sm font-bold text-stone-900 dark:text-cream-50">
                  Add today&apos;s tiffin photo 📸
                </p>
                <p className="text-[11px] text-stone-500 dark:text-stone-400">
                  {myDayPhotos.length}/3 uploaded for {formatDisplayDate(selectedDate)}
                </p>
              </div>
              {myDayPhotos.length < 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setReplacePhotoId(undefined);
                    setCameraOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-2xl bg-saffron-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition active:scale-95"
                >
                  <Camera className="h-4 w-4" />
                  Snap / Upload
                </button>
              )}
            </div>

            {myDayPhotos.length > 0 && (
              <div className="mt-3 grid grid-cols-3 gap-2">
                {myDayPhotos.map((p, idx) => (
                  <div
                    key={p.id}
                    className="group relative aspect-square overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setViewerPhotos(myDayPhotos);
                        setViewerIndex(idx);
                      }}
                      className="h-full w-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.thumbUrl || p.url}
                        alt={p.caption || "My tiffin"}
                        className="h-full w-full object-cover"
                      />
                    </button>
                    <div className="absolute right-1 top-1 flex gap-1">
                      <button
                        type="button"
                        aria-label="Replace photo"
                        onClick={() => {
                          setReplacePhotoId(p.id);
                          setCameraOpen(true);
                        }}
                        className="rounded-full bg-black/60 p-1.5 text-white backdrop-blur-sm"
                      >
                        <RefreshCw className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Delete photo"
                        onClick={() => void handleDeletePhoto(p.id)}
                        className="rounded-full bg-red-600/80 p-1.5 text-white backdrop-blur-sm"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}
      </motion.section>

      {/* Group Status Board (swipe Today <-> Tomorrow) */}
      <motion.section
        aria-label="Group Status Board"
        drag={prefersReduced ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragEnd={(_, info) => {
          if (info.offset.x < -80 && selectedDate === todayStr) {
            setSelectedDate(tomorrowStr);
          } else if (info.offset.x > 80 && selectedDate === tomorrowStr) {
            setSelectedDate(todayStr);
          }
        }}
        className="space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold">
            Group Status Board
          </h2>
          {/* Animated Summary Chips */}
          <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold">
            <span className="rounded-full bg-coriander-100 px-2.5 py-1 text-coriander-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {summaryCounts.bringing} bringing
            </span>
            <span className="rounded-full bg-chilli-100 px-2.5 py-1 text-chilli-700 dark:bg-rose-950/60 dark:text-rose-300">
              {summaryCounts.notBringing} not
            </span>
            <span className="rounded-full bg-stone-200/80 px-2.5 py-1 text-stone-700 dark:bg-stone-800 dark:text-stone-300">
              {summaryCounts.undecided} haven&apos;t replied
            </span>
          </div>
        </div>

        {loadingDetails ? (
          <div className="space-y-2.5">
            {[1, 2, 3].map((k) => (
              <div key={k} className="skeleton-shimmer h-20 rounded-3xl" />
            ))}
          </div>
        ) : members.length === 0 ? (
          <div className="kitchen-card p-6 text-center text-sm text-stone-500">
            No members found yet.
          </div>
        ) : (
          <div className="space-y-2.5">
            {sortedMembers.map((member, idx) => {
              const entry = dayEntriesMap.get(member.uid);
              const status: TiffinStatus = entry?.status ?? "undecided";
              const memberPhotos = dayPhotosByUid.get(member.uid) ?? [];
              const isSelf = member.uid === user?.uid;
              const alreadyNudged = nudgedSet.has(member.uid);

              return (
                <motion.div
                  key={member.uid}
                  layout
                  initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    delay: idx * 0.03,
                    type: "spring",
                    stiffness: 340,
                    damping: 26,
                  }}
                  className="kitchen-card flex items-center justify-between gap-3 p-3.5"
                >
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="relative">
                      <Avatar
                        src={member.photoURL}
                        name={member.displayName}
                        size="md"
                      />
                      {status === "undecided" && !prefersReduced && (
                        <span className="absolute -inset-0.5 animate-ping rounded-full border-2 border-stone-400/50" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate font-display text-sm font-bold">
                          {member.displayName}
                          {isSelf ? " (You)" : ""}
                        </p>
                        {member.currentStreak >= 3 && (
                          <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-saffron-700 dark:bg-amber-950 dark:text-amber-300">
                            🔥{member.currentStreak}
                          </span>
                        )}
                      </div>

                      {entry?.note ? (
                        <p className="truncate text-xs text-stone-500 dark:text-stone-400">
                          “{entry.note}”
                        </p>
                      ) : (
                        <p className="text-[11px] text-stone-400 dark:text-stone-500">
                          Saved {formatINR(member.totalSaved || 0)}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Member Photo Thumbnail */}
                  {memberPhotos.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setViewerPhotos(memberPhotos);
                        setViewerIndex(0);
                      }}
                      aria-label={`View ${member.displayName}'s tiffin photo`}
                      className="relative h-12 w-12 shrink-0 overflow-hidden rounded-2xl border border-amber-900/10 shadow-sm transition active:scale-95"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={memberPhotos[0].thumbUrl || memberPhotos[0].url}
                        alt={memberPhotos[0].caption || "Tiffin"}
                        className="h-full w-full object-cover"
                      />
                      {memberPhotos.length > 1 && (
                        <span className="absolute bottom-0.5 right-0.5 rounded-md bg-black/70 px-1 text-[9px] font-bold text-white">
                          +{memberPhotos.length - 1}
                        </span>
                      )}
                    </button>
                  )}

                  {/* Status Badge or Nudge Button */}
                  <div className="flex shrink-0 items-center gap-2">
                    <motion.div
                      key={`${member.uid}-${status}`}
                      initial={prefersReduced ? false : { scale: 0.85, rotateX: -25 }}
                      animate={{ scale: 1, rotateX: 0 }}
                      transition={{ type: "spring", stiffness: 420, damping: 20 }}
                    >
                      {status === "bringing" ? (
                        <span className="inline-block rounded-2xl bg-coriander-100 px-3 py-1.5 text-xs font-bold text-coriander-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                          Bringing
                        </span>
                      ) : status === "not_bringing" ? (
                        <span className="inline-block rounded-2xl bg-chilli-100 px-3 py-1.5 text-xs font-bold text-chilli-700 dark:bg-rose-950/60 dark:text-rose-300">
                          Not bringing
                        </span>
                      ) : (
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-block rounded-2xl bg-stone-200/80 px-2.5 py-1.5 text-[11px] font-bold text-stone-600 dark:bg-stone-800 dark:text-stone-300 ${
                              !prefersReduced ? "animate-pulse" : ""
                            }`}
                          >
                            <span className="sm:hidden">No reply</span>
                            <span className="hidden sm:inline">Not responded</span>
                          </span>
                          {!isSelf && (
                            <button
                              type="button"
                              disabled={alreadyNudged || nudgingUid === member.uid}
                              onClick={() =>
                                void handleNudge(member.uid, member.displayName)
                              }
                              className={`inline-flex items-center gap-1 rounded-2xl px-3 py-2 text-xs font-bold transition active:scale-95 ${
                                alreadyNudged
                                  ? "bg-stone-100 text-stone-400 dark:bg-stone-800"
                                  : "bg-saffron-100 text-saffron-700 hover:bg-saffron-200 dark:bg-saffron-950/70 dark:text-amber-300"
                              }`}
                            >
                              <BellRing className="h-3.5 w-3.5" />
                              {alreadyNudged
                                ? "Nudged"
                                : nudgingUid === member.uid
                                  ? "..."
                                  : "Nudge"}
                            </button>
                          )}
                        </div>
                      )}
                    </motion.div>
                  </div>
                </motion.div>
              );
            })}

            {/* One-member group helper CTA */}
            {members.length === 1 && (
              <div className="kitchen-card flex items-center justify-between gap-3 border-dashed p-4">
                <div>
                  <p className="font-display text-sm font-bold">
                    Invite your lunch friends!
                  </p>
                  <p className="text-xs text-stone-500 dark:text-stone-400">
                    Share code <strong>{activeGroup?.inviteCode}</strong> so everyone can tick together.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={shareInviteWhatsApp}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-[#25D366] px-3.5 py-2.5 text-xs font-bold text-white shadow-sm active:scale-95"
                >
                  <Share2 className="h-4 w-4" />
                  Invite
                </button>
              </div>
            )}
          </div>
        )}
      </motion.section>

      {/* Floating "+ Went outside" button */}
      <button
        type="button"
        onClick={() => setOutingOpen(true)}
        className="fixed bottom-24 right-4 z-30 flex items-center gap-2 rounded-full bg-gradient-to-r from-chilli-600 to-saffron-500 px-4 py-3.5 font-display text-xs font-bold text-white shadow-xl transition hover:scale-105 active:scale-95 lg:bottom-8 lg:right-8"
      >
        <UtensilsCrossed className="h-4 w-4" />
        + Went outside
      </button>

      {/* Modals & Sheets */}
      <CameraUploadSheet
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        date={selectedDate}
        replacePhotoId={replacePhotoId}
      />

      <PhotoViewerModal
        photos={viewerPhotos}
        initialIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
      />

      <OutingSheet
        open={outingOpen}
        onClose={() => setOutingOpen(false)}
        defaultDate={selectedDate}
        onSaved={(place) => setSavedOutingPlace(place)}
      />

      <OutingSavedOverlay
        place={savedOutingPlace}
        onDone={() => setSavedOutingPlace(null)}
      />

      <MilestoneCelebration
        streak={milestoneStreak}
        onClose={() => setMilestoneStreak(null)}
      />
    </div>
  );
}

export default function HomePage() {
  return (
    <ProtectedGuard>
      <HomeContent />
    </ProtectedGuard>
  );
}
