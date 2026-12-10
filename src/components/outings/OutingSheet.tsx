"use client";

import React, { useEffect, useState } from "react";
import { Camera, Check, MapPin, UtensilsCrossed } from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { CameraUploadSheet } from "@/components/camera/CameraUploadSheet";
import { apiFetch } from "@/lib/api-client";
import { createPhotoId } from "@/lib/image-utils";
import { soundFX, triggerHaptic } from "@/lib/sound";
import { getTodayIST } from "@/lib/tiffin-logic";
import type { Outing, TiffinPhoto } from "@/types";

const OUTING_MOODS = ["😋", "🍕", "🍔", "🍛", "🎉", "☕", "🥳"];

interface OutingSheetProps {
  open: boolean;
  onClose: () => void;
  defaultDate?: string;
  initialOuting?: Outing | null;
  onSaved?: (place: string) => void;
}

export function OutingSheet({
  open,
  onClose,
  defaultDate,
  initialOuting,
  onSaved,
}: OutingSheetProps) {
  const { user } = useAuth();
  const { activeGroup, members } = useGroup();
  const { showToast } = useToast();

  const [date, setDate] = useState(defaultDate || getTodayIST());
  const [place, setPlace] = useState("");
  const [whatWeAte, setWhatWeAte] = useState("");
  const [totalSpent, setTotalSpent] = useState("");
  const [customSplit, setCustomSplit] = useState("");
  const [mood, setMood] = useState("🍕");
  const [notes, setNotes] = useState("");
  const [attendeeUids, setAttendeeUids] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [draftOutingId, setDraftOutingId] = useState<string>(() =>
    createPhotoId()
  );
  const [photoSheetOpen, setPhotoSheetOpen] = useState(false);
  const [attachedPhotos, setAttachedPhotos] = useState<TiffinPhoto[]>([]);

  useEffect(() => {
    if (open) {
      if (initialOuting) {
        setDate(initialOuting.date);
        setPlace(initialOuting.place);
        setWhatWeAte(initialOuting.whatWeAte || "");
        setTotalSpent(String(initialOuting.totalSpent ?? ""));
        setCustomSplit(
          initialOuting.splitPerPerson ? String(initialOuting.splitPerPerson) : ""
        );
        setMood(initialOuting.mood || "🍕");
        setNotes(initialOuting.notes || "");
        setAttendeeUids(initialOuting.attendeeUids);
        setDraftOutingId(initialOuting.id);
        setAttachedPhotos([]);
      } else {
        setDate(defaultDate || getTodayIST());
        setPlace("");
        setWhatWeAte("");
        setTotalSpent("");
        setCustomSplit("");
        setMood("🍕");
        setNotes("");
        setAttendeeUids(members.map((m) => m.uid));
        setDraftOutingId(createPhotoId());
        setAttachedPhotos([]);
      }
    }
  }, [open, defaultDate, initialOuting, members]);

  const toggleFriend = (uid: string) => {
    setAttendeeUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const parsedSpent = Number.parseFloat(totalSpent) || 0;
  const autoSplit =
    attendeeUids.length > 0 ? Math.round(parsedSpent / attendeeUids.length) : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeGroup || !user) return;
    if (!place.trim()) {
      showToast("Please enter where you went!", "error");
      return;
    }
    if (attendeeUids.length === 0) {
      showToast("Select at least one friend who came.", "error");
      return;
    }

    setSubmitting(true);
    try {
      if (initialOuting) {
        const mergedPhotoIds = Array.from(
          new Set([
            ...(initialOuting.photoIds ?? []),
            ...attachedPhotos.map((p) => p.id),
          ])
        );
        await apiFetch<{ outing: Outing }>(`/api/outings/${initialOuting.id}`, {
          method: "PATCH",
          body: {
            groupId: activeGroup.id,
            place: place.trim(),
            attendeeUids,
            whatWeAte: whatWeAte.trim(),
            totalSpent: parsedSpent,
            splitPerPerson: customSplit
              ? Number.parseFloat(customSplit)
              : autoSplit,
            mood,
            notes: notes.trim(),
            photoIds: mergedPhotoIds,
          },
        });
      } else {
        await apiFetch<{ outing: Outing }>("/api/outings", {
          method: "POST",
          body: {
            groupId: activeGroup.id,
            outingId: draftOutingId,
            date,
            place: place.trim(),
            attendeeUids,
            whatWeAte: whatWeAte.trim(),
            totalSpent: parsedSpent,
            splitPerPerson: customSplit
              ? Number.parseFloat(customSplit)
              : autoSplit,
            mood,
            notes: notes.trim(),
            photoIds: attachedPhotos.map((p) => p.id),
          },
        });
      }
      soundFX.playMilestone();
      triggerHaptic([15, 30, 15]);
      onSaved?.(place.trim());
      onClose();
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not log outing.",
        "error"
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title={initialOuting ? "Edit Outing 🍽️" : "We Went Outside! 🍽️"}
        subtitle={
          initialOuting
            ? "Update place, bill split, or attendees"
            : "Log an outing, split bill, and tag friends"
        }
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
                Date
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="w-full rounded-2xl border border-amber-900/15 bg-white px-3 py-2.5 text-sm outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
                Mood
              </label>
              <div className="flex items-center gap-1 overflow-x-auto py-1">
                {OUTING_MOODS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMood(m)}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg transition ${
                      mood === m
                        ? "bg-saffron-500/20 ring-2 ring-saffron-500"
                        : "bg-stone-100 dark:bg-stone-800"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
              Place Name *
            </label>
            <div className="relative">
              <MapPin className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-chilli-500" />
              <input
                type="text"
                value={place}
                onChange={(e) => setPlace(e.target.value)}
                placeholder="e.g. Pizza Hut, Sagar Ratna, Office Canteen"
                required
                maxLength={80}
                className="w-full rounded-2xl border border-amber-900/15 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-stone-600 dark:text-stone-300">
              Who came? ({attendeeUids.length} selected)
            </label>
            <div className="flex flex-wrap gap-2">
              {members.map((m) => {
                const selected = attendeeUids.includes(m.uid);
                return (
                  <button
                    key={m.uid}
                    type="button"
                    onClick={() => toggleFriend(m.uid)}
                    className={`flex items-center gap-2 rounded-full border px-2.5 py-1.5 text-xs font-semibold transition active:scale-95 ${
                      selected
                        ? "border-saffron-500 bg-saffron-50 text-saffron-800 dark:bg-saffron-950/70 dark:text-amber-200"
                        : "border-stone-200 bg-white text-stone-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-400"
                    }`}
                  >
                    <Avatar src={m.photoURL} name={m.displayName} size="xs" />
                    <span>{m.displayName.split(" ")[0]}</span>
                    {selected && <Check className="h-3.5 w-3.5" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
              What did you eat?
            </label>
            <input
              type="text"
              value={whatWeAte}
              onChange={(e) => setWhatWeAte(e.target.value)}
              placeholder="e.g. Farmhouse pizza, garlic bread & masala chai"
              maxLength={180}
              className="w-full rounded-2xl border border-amber-900/15 bg-white px-4 py-3 text-sm outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
                Total Spent (₹)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={totalSpent}
                onChange={(e) => setTotalSpent(e.target.value)}
                placeholder="840"
                className="w-full rounded-2xl border border-amber-900/15 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
                Split / Person (₹)
              </label>
              <input
                type="number"
                min={0}
                step="1"
                value={customSplit}
                onChange={(e) => setCustomSplit(e.target.value)}
                placeholder={String(autoSplit)}
                className="w-full rounded-2xl border border-amber-900/15 bg-white px-4 py-3 text-sm font-bold outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
              Notes
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={300}
              placeholder="Any funny moments or rating?"
              className="w-full rounded-2xl border border-amber-900/15 bg-white px-4 py-2.5 text-sm outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
            />
          </div>

          <div className="flex items-center justify-between rounded-2xl border border-dashed border-amber-900/20 bg-amber-50/50 px-4 py-3 dark:border-amber-200/20 dark:bg-white/5">
            <div className="text-xs">
              <p className="font-bold text-stone-800 dark:text-cream-50">
                Outing Photos ({attachedPhotos.length})
              </p>
              <p className="text-stone-500 dark:text-stone-400">
                Optional memories from the table
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPhotoSheetOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white px-3 py-2 text-xs font-bold text-saffron-600 shadow-sm transition active:scale-95 dark:bg-stone-800 dark:text-amber-300"
            >
              <Camera className="h-4 w-4" />
              Add Photo
            </button>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-chilli-600 to-saffron-500 font-display text-base font-bold text-white shadow-glow transition active:scale-[0.97] disabled:opacity-60"
          >
            <UtensilsCrossed className="h-5 w-5" />
            {submitting
              ? "Saving Outing..."
              : initialOuting
                ? "Update Outing"
                : "Save Outing"}
          </button>
        </form>
      </BottomSheet>

      <CameraUploadSheet
        open={photoSheetOpen}
        onClose={() => setPhotoSheetOpen(false)}
        date={date}
        defaultType="outing"
        outingId={draftOutingId}
        onUploaded={(p) => setAttachedPhotos((prev) => [...prev, p])}
      />
    </>
  );
}
