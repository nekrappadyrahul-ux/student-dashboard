"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Check,
  Copy,
  LogOut,
  Plus,
  Share2,
  Ticket,
} from "lucide-react";
import { SizzlingPanLoader } from "@/components/animations/KitchenAnimations";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import type { Group } from "@/types";

function OnboardingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading, signOutUser } = useAuth();
  const { setActiveGroupId } = useGroup();
  const { showToast } = useToast();

  const initialInvite = searchParams.get("invite") || "";
  const [tab, setTab] = useState<"create" | "join">(
    initialInvite ? "join" : "create"
  );

  // Create form state
  const [groupName, setGroupName] = useState("");
  const [savingPerTiffin, setSavingPerTiffin] = useState("70");
  const [cutoffTime, setCutoffTime] = useState("10:00");
  const [creating, setCreating] = useState(false);
  const [createdGroup, setCreatedGroup] = useState<Group | null>(null);
  const [copied, setCopied] = useState(false);

  // Join form state
  const [inviteCode, setInviteCode] = useState(initialInvite.toUpperCase());
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.replace("/login");
    }
  }, [loading, user, router]);

  useEffect(() => {
    try {
      const pending = sessionStorage.getItem("tiffintrack_pending_invite");
      if (pending && !inviteCode) {
        setInviteCode(pending.toUpperCase());
        setTab("join");
      }
    } catch {
      // Ignore
    }
  }, [inviteCode]);

  if (loading || !user) {
    return <SizzlingPanLoader />;
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!groupName.trim()) {
      showToast("Enter a group name!", "error");
      return;
    }
    setCreating(true);
    try {
      const res = await apiFetch<{ group: Group }>("/api/groups", {
        method: "POST",
        body: {
          name: groupName.trim(),
          savingPerTiffin: Number.parseFloat(savingPerTiffin) || 70,
          cutoffTime,
        },
      });
      setActiveGroupId(res.group.id);
      setCreatedGroup(res.group);
      showToast("Tiffin group created! 🎉", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not create group.",
        "error"
      );
    } finally {
      setCreating(false);
    }
  };

  const extractInviteCode = (raw: string): string => {
    const trimmed = raw.trim();
    const match = trimmed.match(/\/join\/([A-Za-z0-9]{6})/i);
    if (match?.[1]) return match[1].toUpperCase();
    return trimmed.replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 6);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = extractInviteCode(inviteCode);
    if (cleaned.length !== 6) {
      showToast("Enter a 6-character invite code or valid invite link.", "error");
      return;
    }
    setJoining(true);
    try {
      const res = await apiFetch<{ group: Group; alreadyMember?: boolean }>(
        "/api/groups/join",
        {
          method: "POST",
          body: { inviteCode: cleaned },
        }
      );
      try {
        sessionStorage.removeItem("tiffintrack_pending_invite");
      } catch {
        // Ignore
      }
      setActiveGroupId(res.group.id);
      showToast(
        res.alreadyMember
          ? `Welcome back to ${res.group.name}!`
          : `Joined ${res.group.name}! 🍱`,
        "success"
      );
      router.replace("/");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Invalid invite code.",
        "error"
      );
    } finally {
      setJoining(false);
    }
  };

  const inviteUrl = createdGroup
    ? `${typeof window !== "undefined" ? window.location.origin : ""}/join/${
        createdGroup.inviteCode
      }`
    : "";

  const copyInvite = async () => {
    if (!inviteUrl) return;
    await navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    showToast("Invite link copied!", "success");
    setTimeout(() => setCopied(false), 2000);
  };

  const shareWhatsApp = () => {
    if (!createdGroup) return;
    const msg = `Join our TiffinTrack group "${createdGroup.name}" 🍱\nCode: ${createdGroup.inviteCode}\nLink: ${inviteUrl}`;
    window.open(
      `https://wa.me/?text=${encodeURIComponent(msg)}`,
      "_blank",
      "noopener,noreferrer"
    );
  };

  return (
    <main className="min-h-dvh bg-cream-50 px-5 py-8 dark:bg-[#14100d]">
      <div className="mx-auto max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl">🍱</span>
            <h1 className="font-display text-xl font-extrabold text-stone-900 dark:text-cream-50">
              Let&apos;s set up your table
            </h1>
          </div>
          <button
            type="button"
            onClick={signOutUser}
            aria-label="Sign out"
            className="rounded-2xl border border-amber-900/10 p-2 text-stone-500 hover:bg-white dark:border-amber-200/10 dark:text-stone-400"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>

        {createdGroup ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            className="kitchen-card space-y-5 p-6 text-center"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-3xl bg-coriander-100 text-3xl dark:bg-coriander-600/20">
              🎉
            </div>
            <div>
              <h2 className="font-display text-2xl font-extrabold">
                {createdGroup.name} is ready!
              </h2>
              <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                Share this code with your lunch squad so they can join
              </p>
            </div>

            <div className="rounded-3xl bg-amber-50 p-4 dark:bg-stone-900">
              <p className="text-[11px] font-bold uppercase tracking-widest text-stone-400">
                Invite Code
              </p>
              <p className="mt-1 font-display text-4xl font-extrabold tracking-[0.2em] text-saffron-600 dark:text-amber-400">
                {createdGroup.inviteCode}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={copyInvite}
                className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl border border-amber-900/15 bg-white px-4 text-xs font-bold text-stone-700 transition active:scale-95 dark:border-amber-200/15 dark:bg-stone-900 dark:text-stone-200"
              >
                {copied ? (
                  <Check className="h-4 w-4 text-emerald-600" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                Copy Link
              </button>
              <button
                type="button"
                onClick={shareWhatsApp}
                className="flex min-h-[50px] items-center justify-center gap-2 rounded-2xl bg-[#25D366] px-4 text-xs font-bold text-white shadow-sm transition active:scale-95"
              >
                <Share2 className="h-4 w-4" />
                WhatsApp
              </button>
            </div>

            <button
              type="button"
              onClick={() => router.replace("/")}
              className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 font-display text-base font-bold text-white shadow-glow transition active:scale-[0.97]"
            >
              Open Group Status Board
              <ArrowRight className="h-5 w-5" />
            </button>
          </motion.div>
        ) : (
          <>
            {/* Segmented Tabs */}
            <div className="grid grid-cols-2 gap-2 rounded-3xl bg-amber-100/70 p-1.5 dark:bg-stone-900">
              {(
                [
                  { id: "create", label: "Create Group", icon: Plus },
                  { id: "join", label: "Join with Code", icon: Ticket },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`flex min-h-[48px] items-center justify-center gap-2 rounded-2xl text-sm font-bold transition ${
                      active
                        ? "bg-white text-stone-900 shadow-sm dark:bg-stone-800 dark:text-cream-50"
                        : "text-stone-500 dark:text-stone-400"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    {item.label}
                  </button>
                );
              })}
            </div>

            {tab === "create" ? (
              <form
                onSubmit={handleCreate}
                className="kitchen-card space-y-4 p-6"
              >
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-600 dark:text-stone-300">
                    Group Name
                  </label>
                  <input
                    type="text"
                    value={groupName}
                    onChange={(e) => setGroupName(e.target.value)}
                    placeholder="e.g. Koramangala Lunch Squad"
                    required
                    minLength={2}
                    maxLength={48}
                    className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-3.5 text-sm outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-stone-600 dark:text-stone-300">
                      Saving / Tiffin (₹)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={5000}
                      value={savingPerTiffin}
                      onChange={(e) => setSavingPerTiffin(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-3.5 text-sm font-bold outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-bold text-stone-600 dark:text-stone-300">
                      Daily Cutoff (IST)
                    </label>
                    <input
                      type="time"
                      value={cutoffTime}
                      onChange={(e) => setCutoffTime(e.target.value)}
                      required
                      className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-3.5 text-sm font-bold outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={creating}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 font-display text-base font-bold text-white shadow-glow transition active:scale-[0.97] disabled:opacity-60"
                >
                  {creating ? "Creating..." : "Create Tiffin Group"}
                </button>
              </form>
            ) : (
              <form
                onSubmit={handleJoin}
                className="kitchen-card space-y-4 p-6"
              >
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-stone-600 dark:text-stone-300">
                    Invite Code or Shareable Link
                  </label>
                  <input
                    type="text"
                    value={inviteCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val.includes("/join/")) {
                        setInviteCode(extractInviteCode(val));
                      } else {
                        setInviteCode(val.toUpperCase().slice(0, 6));
                      }
                    }}
                    placeholder="DABBA7 or paste invite link"
                    required
                    className="w-full rounded-2xl border border-amber-900/15 bg-cream-50 px-4 py-4 text-center font-display text-2xl font-extrabold uppercase tracking-[0.25em] outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
                  />
                </div>

                <button
                  type="submit"
                  disabled={joining || extractInviteCode(inviteCode).length !== 6}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-coriander-600 to-emerald-500 font-display text-base font-bold text-white shadow-lg transition active:scale-[0.97] disabled:opacity-60"
                >
                  {joining ? "Joining..." : "Join Group"}
                </button>
              </form>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<SizzlingPanLoader />}>
      <OnboardingContent />
    </Suspense>
  );
}
