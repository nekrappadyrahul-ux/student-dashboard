"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { collection, onSnapshot, orderBy, query } from "firebase/firestore";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Heart,
  MessageCircle,
  Send,
  Share2,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { apiFetch } from "@/lib/api-client";
import { getFirebaseDb } from "@/lib/firebase/db-client";
import { soundFX, triggerHaptic } from "@/lib/sound";
import { formatDisplayDate } from "@/lib/tiffin-logic";
import type { PhotoComment, ReactionEmoji, TiffinPhoto } from "@/types";

const REACTIONS: ReactionEmoji[] = ["❤️", "😋", "🔥", "😂"];

interface PhotoViewerModalProps {
  photos: TiffinPhoto[];
  initialIndex: number | null;
  onClose: () => void;
}

export function PhotoViewerModal({
  photos,
  initialIndex,
  onClose,
}: PhotoViewerModalProps) {
  const { user } = useAuth();
  const { activeGroup, members } = useGroup();
  const { showToast } = useToast();

  const [index, setIndex] = useState<number>(0);
  const [zoomScale, setZoomScale] = useState(1);
  const [heartBurst, setHeartBurst] = useState(false);
  const [comments, setComments] = useState<PhotoComment[]>([]);
  const [commentText, setCommentText] = useState("");
  const [submittingComment, setSubmittingComment] = useState(false);
  const lastTapRef = useRef<number>(0);
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchBaseScaleRef = useRef<number>(1);
  const zoomed = zoomScale > 1.05;

  useEffect(() => {
    if (initialIndex !== null) {
      setIndex(Math.min(Math.max(0, initialIndex), Math.max(0, photos.length - 1)));
      setZoomScale(1);
    }
  }, [initialIndex, photos.length]);

  const photo = initialIndex !== null ? photos[index] : undefined;

  useEffect(() => {
    const db = getFirebaseDb();
    if (!photo || !activeGroup || !db) {
      setComments([]);
      return;
    }

    const q = query(
      collection(
        db,
        "groups",
        activeGroup.id,
        "photos",
        photo.id,
        "comments"
      ),
      orderBy("createdAt", "asc")
    );
    const unsub = onSnapshot(q, (snap) => {
      setComments(
        snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PhotoComment, "id">),
        }))
      );
    });
    return () => unsub();
  }, [photo, activeGroup]);

  useEffect(() => {
    if (initialIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") setIndex((i) => Math.max(0, i - 1));
      if (e.key === "ArrowRight")
        setIndex((i) => Math.min(photos.length - 1, i + 1));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [initialIndex, onClose, photos.length]);

  if (initialIndex === null || !photo || !activeGroup || !user) return null;

  const owner = members.find((m) => m.uid === photo.uid);
  const isFavourited = (photo.favouritedBy ?? []).includes(user.uid);
  const canDelete =
    photo.uid === user.uid || activeGroup.adminUid === user.uid;

  const handleReact = async (
    action: "react" | "favourite",
    emoji?: ReactionEmoji
  ) => {
    try {
      soundFX.playPop();
      triggerHaptic(12);
      await apiFetch(`/api/photos/${photo.id}/react`, {
        method: "POST",
        body: { groupId: activeGroup.id, action, emoji },
      });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Reaction failed.",
        "error"
      );
    }
  };

  const handleDoubleTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      setHeartBurst(true);
      setTimeout(() => setHeartBurst(false), 750);
      if (!isFavourited) {
        void handleReact("favourite");
      }
    }
    lastTapRef.current = now;
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim() || submittingComment) return;
    setSubmittingComment(true);
    try {
      await apiFetch(`/api/photos/${photo.id}/comment`, {
        method: "POST",
        body: { groupId: activeGroup.id, text: commentText.trim() },
      });
      setCommentText("");
      soundFX.playPop();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not post comment.",
        "error"
      );
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDelete = async () => {
    try {
      await apiFetch(
        `/api/photos/${photo.id}?groupId=${encodeURIComponent(activeGroup.id)}`,
        { method: "DELETE" }
      );
      showToast("Photo deleted.", "info");
      if (photos.length <= 1) {
        onClose();
      } else {
        setIndex((i) => Math.max(0, i - 1));
      }
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete photo.",
        "error"
      );
    }
  };

  const handleDownload = async () => {
    try {
      const res = await fetch(photo.url);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = objUrl;
      a.download = `tiffintrack_${photo.date}_${photo.id}.${
        photo.mediaType === "video" ? "mp4" : "jpg"
      }`;
      a.click();
      URL.revokeObjectURL(objUrl);
    } catch {
      window.open(photo.url, "_blank", "noopener,noreferrer");
    }
  };

  const handleShareWhatsApp = async () => {
    const shareText = `${owner?.displayName ?? "Friend"}'s tiffin memory (${formatDisplayDate(
      photo.date
    )})${photo.caption ? `: "${photo.caption}"` : ""} 🍱`;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "TiffinTrack Memory",
          text: shareText,
          url: photo.url,
        });
        return;
      } catch (err) {
        if ((err as { name?: string })?.name === "AbortError") {
          return;
        }
      }
    }
    const waUrl = `https://wa.me/?text=${encodeURIComponent(
      `${shareText}\n${photo.url}`
    )}`;
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[95] flex flex-col bg-stone-950/95 text-white backdrop-blur-lg"
      >
        {/* Top Bar */}
        <div className="pt-safe flex items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Avatar
              src={owner?.photoURL}
              name={owner?.displayName || "Friend"}
              size="sm"
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">
                {owner?.displayName || "Deleted Friend"}
              </p>
              <p className="text-[11px] text-stone-400">
                {formatDisplayDate(photo.date)} ·{" "}
                {photo.type === "outing"
                  ? "Outing"
                  : photo.type === "selfie"
                    ? "Selfie"
                    : "Tiffin"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {photo.mediaType !== "video" && (
              <button
                type="button"
                onClick={() => setZoomScale((s) => (s > 1.05 ? 1 : 1.75))}
                aria-label={zoomed ? "Zoom out" : "Zoom in"}
                className="rounded-full bg-white/10 p-2 hover:bg-white/20"
              >
                {zoomed ? (
                  <ZoomOut className="h-4 w-4" />
                ) : (
                  <ZoomIn className="h-4 w-4" />
                )}
              </button>
            )}
            <button
              type="button"
              onClick={handleDownload}
              aria-label="Download photo"
              className="rounded-full bg-white/10 p-2 hover:bg-white/20"
            >
              <Download className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              aria-label="Share to WhatsApp"
              className="rounded-full bg-white/10 p-2 hover:bg-white/20"
            >
              <Share2 className="h-4 w-4" />
            </button>
            {canDelete && (
              <button
                type="button"
                onClick={handleDelete}
                aria-label="Delete photo"
                className="rounded-full bg-red-500/20 p-2 text-red-300 hover:bg-red-500/40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close viewer"
              className="rounded-full bg-white/15 p-2 hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Media Viewport with swipe, pinch-to-zoom & double-tap */}
        <div
          className="relative flex flex-1 items-center justify-center overflow-hidden px-3"
          onClick={handleDoubleTap}
          onTouchStart={(e) => {
            if (e.touches.length === 2 && photo.mediaType !== "video") {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              pinchStartDistRef.current = Math.hypot(dx, dy);
              pinchBaseScaleRef.current = zoomScale;
            }
          }}
          onTouchMove={(e) => {
            if (
              e.touches.length === 2 &&
              pinchStartDistRef.current &&
              photo.mediaType !== "video"
            ) {
              const dx = e.touches[0].clientX - e.touches[1].clientX;
              const dy = e.touches[0].clientY - e.touches[1].clientY;
              const dist = Math.hypot(dx, dy);
              const nextScale = Math.min(
                3,
                Math.max(1, pinchBaseScaleRef.current * (dist / pinchStartDistRef.current))
              );
              setZoomScale(nextScale);
            }
          }}
          onTouchEnd={() => {
            pinchStartDistRef.current = null;
          }}
        >
          {index > 0 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomScale(1);
                setIndex((i) => i - 1);
              }}
              aria-label="Previous photo"
              className="absolute left-3 z-20 rounded-full bg-black/50 p-2 text-white backdrop-blur-md hover:bg-black/75"
            >
              <ChevronLeft className="h-6 w-6" />
            </button>
          )}

          <motion.div
            key={photo.id}
            drag={zoomed ? false : "x"}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.3}
            onDragEnd={(_, info) => {
              if (info.offset.x < -70 && index < photos.length - 1) {
                setZoomScale(1);
                setIndex((i) => i + 1);
              } else if (info.offset.x > 70 && index > 0) {
                setZoomScale(1);
                setIndex((i) => i - 1);
              }
            }}
            animate={{ scale: zoomScale }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className="flex max-h-[54dvh] w-full max-w-2xl items-center justify-center"
          >
            {photo.mediaType === "video" ? (
              <video
                src={photo.url}
                controls
                playsInline
                className="max-h-[54dvh] w-full rounded-3xl object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photo.url}
                alt={`${owner?.displayName ?? "Friend"}'s ${photo.type} photo on ${formatDisplayDate(
                  photo.date
                )}${photo.caption ? `: ${photo.caption}` : ""}`}
                className="max-h-[54dvh] w-auto max-w-full rounded-3xl object-contain shadow-2xl"
              />
            )}
          </motion.div>

          {index < photos.length - 1 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setZoomScale(1);
                setIndex((i) => i + 1);
              }}
              aria-label="Next photo"
              className="absolute right-3 z-20 rounded-full bg-black/50 p-2 text-white backdrop-blur-md hover:bg-black/75"
            >
              <ChevronRight className="h-6 w-6" />
            </button>
          )}

          <AnimatePresence>
            {heartBurst && (
              <motion.div
                initial={{ scale: 0.3, opacity: 0 }}
                animate={{ scale: 1.5, opacity: 1 }}
                exit={{ scale: 2, opacity: 0 }}
                className="pointer-events-none absolute z-30 text-rose-500 drop-shadow-lg"
              >
                <Heart className="h-20 w-20 fill-rose-500" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Bottom Caption, Reactions & Comments */}
        <div className="pb-safe mx-auto w-full max-w-2xl space-y-3 border-t border-white/10 bg-stone-950/90 px-4 py-3">
          {photo.caption && (
            <p className="text-sm text-stone-200">
              {photo.emoji ? `${photo.emoji} ` : ""}
              {photo.caption}
            </p>
          )}

          {/* Reactions row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              {REACTIONS.map((em) => {
                const reactors = photo.reactions?.[em] ?? [];
                const active = reactors.includes(user.uid);
                return (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void handleReact("react", em)}
                    className={`inline-flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                      active
                        ? "bg-saffron-500 text-white"
                        : "bg-white/10 text-stone-200 hover:bg-white/20"
                    }`}
                  >
                    <span>{em}</span>
                    {reactors.length > 0 && <span>{reactors.length}</span>}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => void handleReact("favourite")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition active:scale-95 ${
                isFavourited
                  ? "bg-rose-600 text-white"
                  : "bg-white/10 text-stone-200 hover:bg-white/20"
              }`}
            >
              <Heart
                className={`h-3.5 w-3.5 ${isFavourited ? "fill-white" : ""}`}
              />
              {isFavourited ? "Favourited" : "Favourite"}
            </button>
          </div>

          {/* Comments list */}
          {comments.length > 0 && (
            <div className="max-h-24 space-y-1.5 overflow-y-auto pr-1">
              {comments.map((c) => (
                <div key={c.id} className="flex items-start gap-2 text-xs">
                  <span className="font-bold text-amber-300">
                    {c.displayName || "Friend"}:
                  </span>
                  <span className="text-stone-200">{c.text}</span>
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleCommentSubmit} className="flex gap-2">
            <div className="relative flex-1">
              <MessageCircle className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                maxLength={240}
                placeholder="Write a comment..."
                className="w-full rounded-2xl bg-white/10 py-2.5 pl-9 pr-3 text-xs text-white placeholder-stone-400 outline-none focus:ring-2 focus:ring-saffron-500"
              />
            </div>
            <button
              type="submit"
              disabled={!commentText.trim() || submittingComment}
              aria-label="Send comment"
              className="flex h-10 w-10 items-center justify-center rounded-2xl bg-saffron-500 text-white transition active:scale-95 disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
