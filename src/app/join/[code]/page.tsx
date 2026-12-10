"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { SizzlingPanLoader } from "@/components/animations/KitchenAnimations";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { apiFetch } from "@/lib/api-client";
import type { Group } from "@/types";

export default function JoinByCodePage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const { user, loading } = useAuth();
  const { setActiveGroupId } = useGroup();
  const { showToast } = useToast();
  const [error, setError] = useState<string | null>(null);

  const code = (params.code || "").toUpperCase();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      try {
        sessionStorage.setItem("tiffintrack_pending_invite", code);
      } catch {
        // Ignore
      }
      router.replace("/login");
      return;
    }

    let cancelled = false;
    void apiFetch<{ group: Group }>("/api/groups/join", {
      method: "POST",
      body: { inviteCode: code },
    })
      .then((res) => {
        if (cancelled) return;
        setActiveGroupId(res.group.id);
        showToast(`Joined ${res.group.name}! 🍱`, "success");
        router.replace("/");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Could not join with this code."
        );
      });

    return () => {
      cancelled = true;
    };
  }, [loading, user, code, router, setActiveGroupId, showToast]);

  if (error) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center bg-cream-50 px-6 text-center dark:bg-[#14100d]">
        <div className="kitchen-card max-w-sm space-y-4 p-6">
          <p className="text-3xl">😕</p>
          <h1 className="font-display text-xl font-bold">
            Invite link issue
          </h1>
          <p className="text-sm text-stone-500 dark:text-stone-400">{error}</p>
          <button
            type="button"
            onClick={() => router.replace("/onboarding")}
            className="w-full rounded-2xl bg-saffron-500 py-3 text-sm font-bold text-white"
          >
            Enter Invite Code Manually
          </button>
        </div>
      </div>
    );
  }

  return <SizzlingPanLoader label={`Joining group ${code}...`} />;
}
