"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { SizzlingPanLoader } from "@/components/animations/KitchenAnimations";
import { AppShell } from "@/components/layout/AppShell";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";

export function ProtectedGuard({
  children,
  requireGroup = true,
}: {
  children: React.ReactNode;
  requireGroup?: boolean;
}) {
  const router = useRouter();
  const { user, loading } = useAuth();
  const { groups, loadingGroups } = useGroup();

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.replace("/login");
      return;
    }
    if (requireGroup && !loadingGroups && groups.length === 0) {
      router.replace("/onboarding");
    }
  }, [loading, user, requireGroup, loadingGroups, groups.length, router]);

  if (loading || (user && requireGroup && loadingGroups)) {
    return <SizzlingPanLoader />;
  }

  if (!user) {
    return <SizzlingPanLoader label="Redirecting to sign in..." />;
  }

  if (requireGroup && groups.length === 0) {
    return <SizzlingPanLoader label="Setting up your tiffin group..." />;
  }

  return requireGroup ? <AppShell>{children}</AppShell> : <>{children}</>;
}
