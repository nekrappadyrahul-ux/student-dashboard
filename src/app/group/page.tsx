"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Crown,
  LogOut,
  PlusCircle,
  RefreshCw,
  Save,
  Share2,
  Shield,
  Trash2,
  UserMinus,
} from "lucide-react";
import { ProtectedGuard } from "@/components/layout/ProtectedGuard";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { apiFetch } from "@/lib/api-client";
import { formatDisplayDate, formatINR, getTodayIST } from "@/lib/tiffin-logic";
import type { TiffinStatus } from "@/types";

function GroupSettingsContent() {
  const router = useRouter();
  const { user, signOutUser } = useAuth();
  const { groups, activeGroup, setActiveGroupId, members, entries, photos } =
    useGroup();
  const { showToast } = useToast();

  const isAdmin = Boolean(
    activeGroup && user && activeGroup.adminUid === user.uid
  );

  const [name, setName] = useState(activeGroup?.name || "");
  const [savingPerTiffin, setSavingPerTiffin] = useState(
    String(activeGroup?.savingPerTiffin ?? 70)
  );
  const [cutoffTime, setCutoffTime] = useState(
    activeGroup?.cutoffTime || "10:00"
  );
  const [savingSettings, setSavingSettings] = useState(false);
  const [copied, setCopied] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [deletingPhotoId, setDeletingPhotoId] = useState<string | null>(null);

  // Admin manual status editor
  const [overrideDate, setOverrideDate] = useState(getTodayIST());
  const [overrideUid, setOverrideUid] = useState("");
  const [overrideStatus, setOverrideStatus] =
    useState<TiffinStatus>("bringing");

  useEffect(() => {
    if (activeGroup) {
      setName(activeGroup.name);
      setSavingPerTiffin(String(activeGroup.savingPerTiffin));
      setCutoffTime(activeGroup.cutoffTime);
    }
  }, [activeGroup]);

  useEffect(() => {
    if (members.length > 0 && !overrideUid) {
      setOverrideUid(members[0].uid);
    }
  }, [members, overrideUid]);

  if (!activeGroup || !user) return null;

  const inviteUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/join/${activeGroup.inviteCode}`
      : "";

  const handleCopyInvite = async () => {
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    showToast("Invite link copied!", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const msg = `Join "${activeGroup.name}" on TiffinTrack 🍱\nCode: ${activeGroup.inviteCode}\nLink: ${inviteUrl}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await apiFetch(`/api/groups/${activeGroup.id}`, {
        method: "PATCH",
        body: {
          name: name.trim(),
          savingPerTiffin: Number.parseFloat(savingPerTiffin) || 70,
          cutoffTime,
        },
      });
      showToast(
        "Group settings updated! Past savings history remains preserved.",
        "success"
      );
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not save settings.",
        "error"
      );
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRegenerateCode = async () => {
    try {
      await apiFetch(`/api/groups/${activeGroup.id}`, {
        method: "PATCH",
        body: { regenerateCode: true },
      });
      showToast("Invite code regenerated!", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to regenerate code.",
        "error"
      );
    }
  };

  const handleRemoveMember = async (targetUid: string, displayName: string) => {
    try {
      await apiFetch(`/api/groups/${activeGroup.id}/members/${targetUid}`, {
        method: "DELETE",
      });
      showToast(`${displayName} removed from group.`, "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not remove member.",
        "error"
      );
    }
  };

  const handleLeaveGroup = async () => {
    setLeaving(true);
    try {
      await apiFetch(`/api/groups/${activeGroup.id}/leave`, {
        method: "POST",
      });
      showToast(`Left ${activeGroup.name}.`, "info");
      router.replace("/onboarding");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not leave group.",
        "error"
      );
    } finally {
      setLeaving(false);
    }
  };

  const handleAdminOverride = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!overrideUid) return;
    const existingNote =
      entries.find((x) => x.date === overrideDate && x.uid === overrideUid)
        ?.note ?? "";
    try {
      await apiFetch("/api/entries", {
        method: "POST",
        body: {
          groupId: activeGroup.id,
          date: overrideDate,
          status: overrideStatus,
          targetUid: overrideUid,
          note: existingNote,
        },
      });
      showToast("Member day status updated!", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update status.",
        "error"
      );
    }
  };

  const handleDeletePhotoAdmin = async (photoId: string) => {
    setDeletingPhotoId(photoId);
    try {
      await apiFetch(
        `/api/photos/${photoId}?groupId=${encodeURIComponent(activeGroup.id)}`,
        { method: "DELETE" }
      );
      showToast("Photo deleted by admin.", "info");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not delete photo.",
        "error"
      );
    } finally {
      setDeletingPhotoId(null);
    }
  };

  return (
    <div className="space-y-5">
      {groups.length > 1 && (
        <section className="kitchen-card space-y-2 p-4">
          <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
            Switch Active Group
          </p>
          <div className="flex flex-wrap gap-2">
            {groups.map((g) => {
              const isCurrent = g.id === activeGroup.id;
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => setActiveGroupId(g.id)}
                  className={`rounded-2xl px-3.5 py-2 text-xs font-bold transition active:scale-95 ${
                    isCurrent
                      ? "bg-saffron-500 text-white shadow-sm"
                      : "bg-cream-50 text-stone-600 dark:bg-stone-900 dark:text-stone-300"
                  }`}
                >
                  {g.name}
                </button>
              );
            })}
          </div>
        </section>
      )}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold">
            Group &amp; Settings
          </h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {members.length} member{members.length === 1 ? "" : "s"} in{" "}
            {activeGroup.name}
          </p>
        </div>

        <button
          type="button"
          onClick={() => router.push("/onboarding")}
          className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-100 px-3.5 py-2 text-xs font-bold text-saffron-700 dark:bg-amber-950 dark:text-amber-300"
        >
          <PlusCircle className="h-4 w-4" />
          New / Join
        </button>
      </div>

      {/* Invite Card */}
      <section className="kitchen-card space-y-4 p-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Invite Code
            </p>
            <p className="mt-0.5 font-display text-3xl font-extrabold tracking-[0.2em] text-saffron-600 dark:text-amber-400">
              {activeGroup.inviteCode}
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={handleRegenerateCode}
              className="inline-flex items-center gap-1 rounded-2xl border border-amber-900/15 px-3 py-2 text-xs font-bold text-stone-600 transition active:scale-95 dark:border-amber-200/15 dark:text-stone-300"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Regenerate
            </button>
          )}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopyInvite}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl border border-amber-900/15 bg-cream-50 text-xs font-bold dark:border-amber-200/15 dark:bg-stone-900"
          >
            {copied ? (
              <Check className="h-4 w-4 text-emerald-600" />
            ) : (
              <Copy className="h-4 w-4" />
            )}
            Copy Invite Link
          </button>
          <button
            type="button"
            onClick={handleShareWhatsApp}
            className="flex min-h-[48px] items-center justify-center gap-2 rounded-2xl bg-[#25D366] text-xs font-bold text-white shadow-sm"
          >
            <Share2 className="h-4 w-4" />
            Share on WhatsApp
          </button>
        </div>
      </section>

      {/* Admin Settings */}
      {isAdmin && (
        <section className="kitchen-card space-y-4 p-5">
          <div className="flex items-center gap-2">
            <Shield className="h-4 w-4 text-saffron-600" />
            <h2 className="font-display text-base font-extrabold">
              Admin Controls
            </h2>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-3">
            <div>
              <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
                Group Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                minLength={2}
                maxLength={48}
                className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-3 text-sm outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
                  Saving / Tiffin (₹)
                </label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={savingPerTiffin}
                  onChange={(e) => setSavingPerTiffin(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-3 text-sm font-bold outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold text-stone-600 dark:text-stone-300">
                  Cutoff Time (IST)
                </label>
                <input
                  type="time"
                  value={cutoffTime}
                  onChange={(e) => setCutoffTime(e.target.value)}
                  required
                  className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-3 text-sm font-bold outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
                />
              </div>
            </div>

            <p className="text-[11px] text-stone-500 dark:text-stone-400">
              Changing the per-tiffin saving applies to new ticks only; past
              daily records keep their original saved amount.
            </p>

            <button
              type="submit"
              disabled={savingSettings}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 text-sm font-bold text-white shadow-glow transition active:scale-[0.98]"
            >
              <Save className="h-4 w-4" />
              {savingSettings ? "Saving..." : "Save Group Settings"}
            </button>
          </form>

          {/* Admin Status Override */}
          <form
            onSubmit={handleAdminOverride}
            className="space-y-3 border-t border-amber-900/10 pt-4 dark:border-amber-200/10"
          >
            <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
              Edit Any Member&apos;s Status (Any Day)
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              <select
                value={overrideUid}
                onChange={(e) => setOverrideUid(e.target.value)}
                aria-label="Select member"
                className="rounded-2xl border border-amber-900/15 bg-cream-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-amber-200/15 dark:bg-stone-900"
              >
                {members.map((m) => (
                  <option key={m.uid} value={m.uid}>
                    {m.displayName}
                  </option>
                ))}
              </select>
              <input
                type="date"
                value={overrideDate}
                onChange={(e) => setOverrideDate(e.target.value)}
                className="rounded-2xl border border-amber-900/15 bg-cream-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-amber-200/15 dark:bg-stone-900"
              />
              <select
                value={overrideStatus}
                onChange={(e) =>
                  setOverrideStatus(e.target.value as TiffinStatus)
                }
                aria-label="Select status"
                className="rounded-2xl border border-amber-900/15 bg-cream-50 px-3 py-2.5 text-xs font-bold outline-none dark:border-amber-200/15 dark:bg-stone-900"
              >
                <option value="bringing">Bringing</option>
                <option value="not_bringing">Not bringing</option>
                <option value="undecided">Undecided</option>
              </select>
            </div>
            <button
              type="submit"
              className="rounded-2xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white dark:bg-cream-50 dark:text-stone-900"
            >
              Apply Status Override
            </button>
          </form>

          {/* Admin Photo Moderation */}
          {photos.length > 0 && (
            <div className="space-y-2.5 border-t border-amber-900/10 pt-4 dark:border-amber-200/10">
              <p className="text-xs font-bold text-stone-600 dark:text-stone-300">
                Photo Moderation (Remove Inappropriate Photos)
              </p>
              <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                {photos.slice(0, 8).map((p) => (
                  <div
                    key={p.id}
                    className="relative aspect-square overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={p.thumbUrl || p.url}
                      alt={p.caption || `Memory from ${formatDisplayDate(p.date)}`}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      disabled={deletingPhotoId === p.id}
                      onClick={() => void handleDeletePhotoAdmin(p.id)}
                      aria-label={`Delete photo from ${formatDisplayDate(p.date)}`}
                      className="absolute right-1 top-1 rounded-full bg-red-600/90 p-1.5 text-white shadow transition hover:bg-red-700 disabled:opacity-50"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      )}

      {/* Members List */}
      <section className="kitchen-card space-y-3 p-5">
        <h2 className="font-display text-base font-extrabold">Members</h2>
        <div className="space-y-2">
          {members.map((m) => {
            const memberIsAdmin = m.uid === activeGroup.adminUid;
            return (
              <div
                key={m.uid}
                className="flex items-center justify-between gap-3 rounded-2xl bg-cream-50 px-3.5 py-2.5 dark:bg-stone-900"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar src={m.photoURL} name={m.displayName} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <p className="truncate text-sm font-bold">
                        {m.displayName}
                      </p>
                      {memberIsAdmin && (
                        <span className="inline-flex items-center gap-0.5 rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-saffron-700 dark:bg-amber-950 dark:text-amber-300">
                          <Crown className="h-3 w-3" /> Admin
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Saved {formatINR(m.totalSaved || 0)} · Best streak{" "}
                      {m.bestStreak || 0}d
                    </p>
                  </div>
                </div>

                {isAdmin && !memberIsAdmin && (
                  <button
                    type="button"
                    onClick={() => handleRemoveMember(m.uid, m.displayName)}
                    aria-label={`Remove ${m.displayName}`}
                    className="rounded-xl p-2 text-red-500 transition hover:bg-red-50 dark:hover:bg-red-950/50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* Account Actions */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <button
          type="button"
          disabled={leaving}
          onClick={handleLeaveGroup}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-red-300 bg-red-50/70 text-sm font-bold text-red-700 transition active:scale-95 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
        >
          <UserMinus className="h-4 w-4" />
          {leaving ? "Leaving..." : "Leave Group"}
        </button>

        <button
          type="button"
          onClick={signOutUser}
          className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-stone-300 bg-white text-sm font-bold text-stone-700 transition active:scale-95 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-200"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}

export default function GroupPage() {
  return (
    <ProtectedGuard>
      <GroupSettingsContent />
    </ProtectedGuard>
  );
}
