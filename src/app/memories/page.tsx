"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Camera,
  Heart,
  LayoutGrid,
  List,
  Pause,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { CameraUploadSheet } from "@/components/camera/CameraUploadSheet";
import { ProtectedGuard } from "@/components/layout/ProtectedGuard";
import { PhotoViewerModal } from "@/components/memories/PhotoViewerModal";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { Avatar } from "@/components/ui/Avatar";
import { soundFX } from "@/lib/sound";
import { formatDisplayDate, getMonthKey, getTodayIST } from "@/lib/tiffin-logic";
import type { TiffinPhoto } from "@/types";

function MemoriesContent() {
  const { user } = useAuth();
  const { members, photos } = useGroup();
  const prefersReduced = useReducedMotion();

  const todayStr = getTodayIST();
  const currentMonthKey = getMonthKey(todayStr);

  const [categoryFilter, setCategoryFilter] = useState<
    "all" | "tiffin" | "outing" | "favourites"
  >("all");
  const [memberFilter, setMemberFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"masonry" | "timeline">("masonry");
  const [polaroid, setPolaroid] = useState<boolean>(true);

  const [viewerPhotos, setViewerPhotos] = useState<TiffinPhoto[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);

  // Slideshow state
  const [slideshowOpen, setSlideshowOpen] = useState(false);
  const [slideshowIdx, setSlideshowIdx] = useState(0);
  const [slideshowPlaying, setSlideshowPlaying] = useState(true);
  const [musicOn, setMusicOn] = useState(false); // Music off by default per spec

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.uid, m])),
    [members]
  );

  // Filtered photos
  const filteredPhotos = useMemo(() => {
    return photos.filter((p) => {
      if (memberFilter !== "all" && p.uid !== memberFilter) return false;
      if (categoryFilter === "tiffin" && p.type === "outing") return false;
      if (categoryFilter === "outing" && p.type !== "outing") return false;
      if (
        categoryFilter === "favourites" &&
        !(p.favouritedBy ?? []).includes(user?.uid ?? "")
      ) {
        return false;
      }
      return true;
    });
  }, [photos, memberFilter, categoryFilter, user?.uid]);

  // "On this day" photos (same day-of-month in an earlier month or year)
  const onThisDayPhotos = useMemo(() => {
    const todayDay = todayStr.slice(8, 10);
    const todayMonthDay = todayStr.slice(5, 10);
    return photos.filter(
      (p) =>
        p.date < todayStr &&
        (p.date.slice(5, 10) === todayMonthDay ||
          (p.date.slice(8, 10) === todayDay &&
            getMonthKey(p.date) !== currentMonthKey))
    );
  }, [photos, todayStr, currentMonthKey]);

  // Monthly album (current month, or most recent month with photos)
  const monthlyAlbumPhotos = useMemo(() => {
    const thisMonth = photos.filter(
      (p) => getMonthKey(p.date) === currentMonthKey && p.mediaType !== "video"
    );
    if (thisMonth.length > 0) return thisMonth;
    return photos.filter((p) => p.mediaType !== "video").slice(0, 12);
  }, [photos, currentMonthKey]);

  // Timeline grouping by YYYY-MM
  const timelineGroups = useMemo(() => {
    const map = new Map<string, TiffinPhoto[]>();
    for (const p of filteredPhotos) {
      const mk = getMonthKey(p.date);
      const list = map.get(mk) ?? [];
      list.push(p);
      map.set(mk, list);
    }
    return Array.from(map.entries()).sort((a, b) => b[0].localeCompare(a[0]));
  }, [filteredPhotos]);

  // Slideshow ambient music control (off by default)
  useEffect(() => {
    if (slideshowOpen && slideshowPlaying && musicOn) {
      soundFX.startSlideshowMusic();
    } else {
      soundFX.stopSlideshowMusic();
    }
    return () => {
      soundFX.stopSlideshowMusic();
    };
  }, [slideshowOpen, slideshowPlaying, musicOn]);
  useEffect(() => {
    if (!slideshowOpen || !slideshowPlaying || monthlyAlbumPhotos.length <= 1) {
      return;
    }
    const id = setInterval(() => {
      setSlideshowIdx((i) => (i + 1) % monthlyAlbumPhotos.length);
    }, 3500);
    return () => clearInterval(id);
  }, [slideshowOpen, slideshowPlaying, monthlyAlbumPhotos.length]);

  const formatMonthTitle = (mk: string) => {
    const [y, m] = mk.split("-").map(Number);
    const dt = new Date(Date.UTC(y, (m || 1) - 1, 1));
    return dt.toLocaleDateString("en-IN", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    });
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Memories</h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {photos.length} shared food &amp; outing moments
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCameraOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 px-4 py-2.5 text-xs font-bold text-white shadow-glow transition active:scale-95"
        >
          <Camera className="h-4 w-4" />
          Add Photo
        </button>
      </div>

      {/* Auto-generated Monthly Album Card */}
      {monthlyAlbumPhotos.length > 0 && (
        <div className="kitchen-card relative overflow-hidden p-4">
          <div className="flex items-center gap-4">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl shadow-md">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={
                  monthlyAlbumPhotos[0].thumbUrl || monthlyAlbumPhotos[0].url
                }
                alt="Monthly album cover"
                className="h-full w-full object-cover"
              />
            </div>
            <div className="min-w-0 flex-1">
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-saffron-700 dark:bg-amber-950 dark:text-amber-300">
                <Sparkles className="h-3 w-3" />
                Monthly Album
              </span>
              <h2 className="mt-1 truncate font-display text-base font-extrabold">
                {formatMonthTitle(getMonthKey(monthlyAlbumPhotos[0].date))}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400">
                {monthlyAlbumPhotos.length} highlights
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setSlideshowIdx(0);
                setSlideshowPlaying(true);
                setSlideshowOpen(true);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-2xl bg-stone-900 px-3.5 py-2.5 text-xs font-bold text-white shadow-sm transition active:scale-95 dark:bg-cream-50 dark:text-stone-900"
            >
              <Play className="h-3.5 w-3.5 fill-current" />
              Play
            </button>
          </div>
        </div>
      )}

      {/* "On This Day" Card */}
      {onThisDayPhotos.length > 0 && (
        <div className="kitchen-card space-y-2.5 bg-gradient-to-r from-amber-50 to-orange-50 p-4 dark:from-[#261b12] dark:to-[#1f1712]">
          <p className="font-display text-xs font-extrabold uppercase tracking-wider text-saffron-600 dark:text-amber-400">
            ✨ On This Day
          </p>
          <div className="flex gap-2.5 overflow-x-auto pb-1">
            {onThisDayPhotos.slice(0, 6).map((p, idx) => (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  setViewerPhotos(onThisDayPhotos);
                  setViewerIndex(idx);
                }}
                className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl shadow-sm"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={p.thumbUrl || p.url}
                  alt={p.caption || "Throwback memory"}
                  className="h-full w-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 bg-black/60 px-1.5 py-0.5 text-[9px] font-bold text-white">
                  {formatDisplayDate(p.date)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Filter & View Controls */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              { id: "all", label: "All" },
              { id: "tiffin", label: "🍱 Tiffin" },
              { id: "outing", label: "🍽️ Outings" },
              { id: "favourites", label: "❤️ Favourites" },
            ] as const
          ).map((chip) => (
            <button
              key={chip.id}
              type="button"
              onClick={() => setCategoryFilter(chip.id)}
              className={`shrink-0 rounded-2xl px-3.5 py-2 text-xs font-bold transition ${
                categoryFilter === chip.id
                  ? "bg-saffron-500 text-white shadow-sm"
                  : "bg-white text-stone-600 dark:bg-stone-900 dark:text-stone-300"
              }`}
            >
              {chip.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <select
            value={memberFilter}
            onChange={(e) => setMemberFilter(e.target.value)}
            aria-label="Filter memories by member"
            className="rounded-2xl border border-amber-900/10 bg-white px-3 py-2 text-xs font-bold outline-none dark:border-amber-200/10 dark:bg-stone-900"
          >
            <option value="all">Everyone</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPolaroid((p) => !p)}
              className={`rounded-xl px-2.5 py-1.5 text-[11px] font-bold ${
                polaroid
                  ? "bg-amber-100 text-saffron-700 dark:bg-amber-950 dark:text-amber-300"
                  : "bg-white text-stone-500 dark:bg-stone-900"
              }`}
            >
              Polaroid
            </button>
            <button
              type="button"
              onClick={() =>
                setViewMode((v) => (v === "masonry" ? "timeline" : "masonry"))
              }
              aria-label="Toggle masonry or timeline view"
              className="flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-bold text-stone-700 shadow-sm dark:bg-stone-900 dark:text-stone-200"
            >
              {viewMode === "masonry" ? (
                <>
                  <List className="h-3.5 w-3.5" /> Timeline
                </>
              ) : (
                <>
                  <LayoutGrid className="h-3.5 w-3.5" /> Grid
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Empty State or Photo Grid / Timeline */}
      {filteredPhotos.length === 0 ? (
        <div className="kitchen-card flex flex-col items-center p-10 text-center">
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-amber-100 text-4xl dark:bg-stone-800">
            📸
          </div>
          <h2 className="mt-4 font-display text-lg font-extrabold">
            No memories yet, snap your first tiffin!
          </h2>
          <p className="mt-1 max-w-xs text-xs text-stone-500 dark:text-stone-400">
            Upload photos of your lunch dabba or group outings to build your
            shared kitchen album.
          </p>
          <button
            type="button"
            onClick={() => setCameraOpen(true)}
            className="mt-5 inline-flex items-center gap-2 rounded-2xl bg-saffron-500 px-5 py-3 text-xs font-bold text-white shadow-glow"
          >
            <Camera className="h-4 w-4" />
            Snap First Photo
          </button>
        </div>
      ) : viewMode === "masonry" ? (
        <div className="columns-2 gap-3 space-y-3 sm:columns-3">
          {filteredPhotos.map((p, idx) => {
            const owner = memberMap.get(p.uid);
            const favCount = (p.favouritedBy ?? []).length;
            return (
              <motion.button
                key={p.id}
                type="button"
                initial={prefersReduced ? false : { opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: Math.min(idx * 0.03, 0.3) }}
                onClick={() => {
                  setViewerPhotos(filteredPhotos);
                  setViewerIndex(idx);
                }}
                className={`group block w-full break-inside-avoid overflow-hidden text-left transition active:scale-[0.98] ${
                  polaroid
                    ? "rounded-3xl border border-amber-900/10 bg-white p-2 pb-3 shadow-soft dark:border-amber-200/10 dark:bg-[#221b16]"
                    : "relative rounded-3xl shadow-soft"
                }`}
              >
                <div className="relative overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800">
                  {p.mediaType === "video" ? (
                    <video
                      src={p.url}
                      poster={p.thumbUrl}
                      muted
                      playsInline
                      className="w-full object-cover"
                    />
                  ) : (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={p.thumbUrl || p.url}
                      alt={p.caption || "Tiffin memory"}
                      loading="lazy"
                      className="w-full object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}
                  <span className="absolute left-2 top-2 rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-bold text-white backdrop-blur-sm">
                    {p.type === "outing"
                      ? "🍽️ Outing"
                      : p.type === "selfie"
                        ? "🤳 Selfie"
                        : "🍱 Tiffin"}
                  </span>
                  {favCount > 0 && (
                    <span className="absolute right-2 top-2 inline-flex items-center gap-0.5 rounded-full bg-rose-600/90 px-2 py-0.5 text-[10px] font-bold text-white">
                      <Heart className="h-2.5 w-2.5 fill-white" />
                      {favCount}
                    </span>
                  )}
                </div>

                {polaroid && (
                  <div className="mt-2 flex items-center justify-between gap-2 px-1">
                    <div className="flex min-w-0 items-center gap-1.5">
                      <Avatar
                        src={owner?.photoURL}
                        name={owner?.displayName || "Friend"}
                        size="xs"
                      />
                      <span className="truncate text-[11px] font-bold">
                        {owner?.displayName?.split(" ")[0] || "Friend"}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10px] text-stone-400">
                      {formatDisplayDate(p.date)}
                    </span>
                  </div>
                )}
              </motion.button>
            );
          })}
        </div>
      ) : (
        <div className="space-y-6">
          {timelineGroups.map(([mk, items]) => (
            <section key={mk} className="space-y-3">
              <h2 className="font-display text-base font-extrabold text-stone-800 dark:text-cream-100">
                {formatMonthTitle(mk)} ({items.length})
              </h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {items.map((p) => {
                  const globalIdx = filteredPhotos.findIndex(
                    (x) => x.id === p.id
                  );
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setViewerPhotos(filteredPhotos);
                        setViewerIndex(globalIdx);
                      }}
                      className="relative aspect-square overflow-hidden rounded-3xl bg-stone-200 shadow-soft dark:bg-stone-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.thumbUrl || p.url}
                        alt={p.caption || "Memory"}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/75 to-transparent px-2.5 py-2 text-left text-[11px] font-bold text-white">
                        {formatDisplayDate(p.date)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}

      {/* Play Memories Slideshow Modal (Ken Burns + crossfade, music off by default) */}
      <AnimatePresence>
        {slideshowOpen && monthlyAlbumPhotos[slideshowIdx] && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[95] flex flex-col justify-between bg-stone-950 text-white"
          >
            <div className="pt-safe flex items-center justify-between px-4 py-3">
              <div>
                <p className="font-display text-sm font-bold">
                  Monthly Memories Slideshow
                </p>
                <p className="text-[11px] text-stone-400">
                  {slideshowIdx + 1} / {monthlyAlbumPhotos.length}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setMusicOn((m) => !m)}
                  aria-label="Toggle slideshow music"
                  className="rounded-full bg-white/10 p-2"
                >
                  {musicOn ? (
                    <Volume2 className="h-4 w-4 text-amber-400" />
                  ) : (
                    <VolumeX className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideshowPlaying((p) => !p)}
                  aria-label={slideshowPlaying ? "Pause" : "Play"}
                  className="rounded-full bg-white/10 p-2"
                >
                  {slideshowPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSlideshowOpen(false)}
                  aria-label="Close slideshow"
                  className="rounded-full bg-white/15 p-2"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-4">
              <AnimatePresence mode="wait">
                <motion.div
                  key={monthlyAlbumPhotos[slideshowIdx].id}
                  initial={{ opacity: 0, scale: 1.0 }}
                  animate={
                    prefersReduced
                      ? { opacity: 1 }
                      : { opacity: 1, scale: 1.07 }
                  }
                  exit={{ opacity: 0 }}
                  transition={{ duration: 3.2, ease: "easeInOut" }}
                  className="max-h-[70dvh] overflow-hidden rounded-3xl shadow-2xl"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={monthlyAlbumPhotos[slideshowIdx].url}
                    alt={monthlyAlbumPhotos[slideshowIdx].caption || "Memory"}
                    className="max-h-[70dvh] w-auto max-w-full object-contain"
                  />
                </motion.div>
              </AnimatePresence>
            </div>

            <div className="pb-safe px-6 py-4 text-center">
              <p className="text-sm font-bold">
                {monthlyAlbumPhotos[slideshowIdx].caption ||
                  formatDisplayDate(monthlyAlbumPhotos[slideshowIdx].date)}
              </p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <PhotoViewerModal
        photos={viewerPhotos.length > 0 ? viewerPhotos : filteredPhotos}
        initialIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
      />

      <CameraUploadSheet
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        date={todayStr}
      />
    </div>
  );
}

export default function MemoriesPage() {
  return (
    <ProtectedGuard>
      <MemoriesContent />
    </ProtectedGuard>
  );
}
