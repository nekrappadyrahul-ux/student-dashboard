"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bell,
  CalendarDays,
  Check,
  ChevronDown,
  Home,
  Images,
  LogOut,
  Moon,
  PlusCircle,
  Sun,
  Users,
  Volume2,
  VolumeX,
  WifiOff,
  UploadCloud,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useTheme } from "@/components/providers/ThemeProvider";
import { Avatar } from "@/components/ui/Avatar";
import { soundFX } from "@/lib/sound";

const NAV_TABS = [
  { href: "/", label: "Home", icon: Home },
  { href: "/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/memories", label: "Memories", icon: Images },
  { href: "/dashboard", label: "Dashboard", icon: BarChart3 },
  { href: "/group", label: "Group", icon: Users },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, profile, signOutUser } = useAuth();
  const {
    groups,
    activeGroup,
    setActiveGroupId,
    unreadCount,
    isOnline,
    queuedUploadsCount,
    syncOfflineUploads,
    lastUploadedMemory,
    newMemoriesBadgeCount,
    clearMemoriesBadge,
  } = useGroup();
  const { theme, toggleTheme } = useTheme();

  const [switcherOpen, setSwitcherOpen] = useState(false);
  const [soundOn, setSoundOn] = useState(() => soundFX.isEnabled());
  const [flyingMemory, setFlyingMemory] = useState<{
    thumbUrl: string;
    ts: number;
  } | null>(null);

  useEffect(() => {
    if (pathname === "/memories") {
      clearMemoriesBadge();
    }
  }, [pathname, clearMemoriesBadge]);

  useEffect(() => {
    if (!lastUploadedMemory) return;
    setFlyingMemory(lastUploadedMemory);
    const id = setTimeout(() => setFlyingMemory(null), 900);
    return () => clearTimeout(id);
  }, [lastUploadedMemory]);

  const toggleSound = () => {
    const next = !soundOn;
    soundFX.setEnabled(next);
    setSoundOn(next);
    if (next) soundFX.playPop();
  };

  return (
    <div className="flex min-h-dvh flex-col bg-cream-50 text-stone-900 dark:bg-[#14100d] dark:text-cream-50 lg:flex-row">
      {/* Desktop Sidebar (1024px+) */}
      <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-dvh lg:w-64 lg:shrink-0 lg:flex-col lg:justify-between lg:border-r lg:border-amber-900/10 lg:bg-white/70 lg:p-5 lg:backdrop-blur-xl dark:lg:border-amber-200/10 dark:lg:bg-[#1a1410]/85">
        <div>
          <Link href="/" className="flex items-center gap-3 px-2 py-1">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-saffron-500 to-turmeric-500 text-xl shadow-glow">
              🍱
            </div>
            <div>
              <span className="font-display text-lg font-extrabold tracking-tight text-stone-900 dark:text-cream-50">
                TiffinTrack
              </span>
              <p className="text-[11px] font-medium text-saffron-600 dark:text-amber-400">
                Ghar Ka Khana Club
              </p>
            </div>
          </Link>

          <nav className="mt-7 space-y-1.5" aria-label="Main Navigation">
            {NAV_TABS.map((tab) => {
              const active = pathname === tab.href;
              const Icon = tab.icon;
              return (
                <Link
                  key={tab.href}
                  href={tab.href}
                  className={`relative flex items-center gap-3 rounded-2xl px-3.5 py-3 text-sm font-semibold transition ${
                    active
                      ? "text-white"
                      : "text-stone-600 hover:bg-amber-900/5 dark:text-stone-300 dark:hover:bg-white/5"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      className="absolute inset-0 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 shadow-glow"
                    />
                  )}
                  <Icon className="relative z-10 h-5 w-5" />
                  <span className="relative z-10">{tab.label}</span>
                  {tab.href === "/memories" && newMemoriesBadgeCount > 0 && (
                    <span className="relative z-10 ml-auto rounded-full bg-chilli-600 px-2 py-0.5 text-[10px] font-bold text-white">
                      {newMemoriesBadgeCount}
                    </span>
                  )}
                </Link>
              );
            })}

            <Link
              href="/alerts"
              className={`relative flex items-center justify-between rounded-2xl px-3.5 py-3 text-sm font-semibold transition ${
                pathname === "/alerts"
                  ? "text-white"
                  : "text-stone-600 hover:bg-amber-900/5 dark:text-stone-300 dark:hover:bg-white/5"
              }`}
            >
              {pathname === "/alerts" && (
                <motion.span
                  layoutId="desktop-nav-pill"
                  transition={{ type: "spring", stiffness: 360, damping: 28 }}
                  className="absolute inset-0 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 shadow-glow"
                />
              )}
              <span className="relative z-10 flex items-center gap-3">
                <Bell className="h-5 w-5" />
                Alerts
              </span>
              {unreadCount > 0 && (
                <span className="relative z-10 rounded-full bg-chilli-600 px-2 py-0.5 text-[11px] font-bold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          </nav>
        </div>

        {/* User footer */}
        <div className="space-y-3 border-t border-amber-900/10 pt-4 dark:border-amber-200/10">
          {user && (
            <div className="flex items-center gap-3 rounded-2xl bg-amber-50/70 p-2.5 dark:bg-white/5">
              <Avatar
                src={profile?.photoURL || user.photoURL}
                name={profile?.name || user.displayName || "Friend"}
                size="sm"
              />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold">
                  {profile?.name || user.displayName || "Friend"}
                </p>
                <p className="truncate text-[11px] text-stone-500 dark:text-stone-400">
                  {user.email}
                </p>
              </div>
              <button
                type="button"
                onClick={signOutUser}
                aria-label="Sign out"
                title="Sign out"
                className="rounded-xl p-1.5 text-stone-500 transition hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/50"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Sticky Glass-Blur Top Bar */}
        <header className="glass-bar pt-safe sticky top-0 z-40 border-b border-amber-900/10 px-4 py-3 dark:border-amber-200/10 lg:px-8">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-2">
            {/* Left: Group Switcher */}
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => setSwitcherOpen((v) => !v)}
                aria-expanded={switcherOpen}
                aria-label="Switch tiffin group"
                className="flex max-w-[210px] items-center gap-2 rounded-2xl border border-amber-900/10 bg-white/80 px-3 py-2 text-left shadow-sm transition active:scale-[0.97] dark:border-amber-200/10 dark:bg-stone-900/80 sm:max-w-xs"
              >
                <span className="text-lg lg:hidden">🍱</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-display text-sm font-bold leading-tight">
                    {activeGroup?.name || "TiffinTrack"}
                  </p>
                  {activeGroup && (
                    <p className="truncate text-[10px] font-medium text-stone-500 dark:text-stone-400">
                      ₹{activeGroup.savingPerTiffin}/tiffin · Cutoff{" "}
                      {activeGroup.cutoffTime}
                    </p>
                  )}
                </div>
                <ChevronDown className="h-4 w-4 shrink-0 text-stone-400" />
              </button>

              <AnimatePresence>
                {switcherOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setSwitcherOpen(false)}
                    />
                    <motion.div
                      initial={{ opacity: 0, y: -8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      className="absolute left-0 z-50 mt-2 w-64 rounded-3xl border border-amber-900/10 bg-white p-2 shadow-xl dark:border-amber-200/10 dark:bg-[#231c17]"
                    >
                      <p className="px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-stone-400">
                        Your Groups
                      </p>
                      <div className="space-y-1">
                        {groups.map((g) => {
                          const isSelected = g.id === activeGroup?.id;
                          return (
                            <button
                              key={g.id}
                              type="button"
                              onClick={() => {
                                setActiveGroupId(g.id);
                                setSwitcherOpen(false);
                              }}
                              className={`flex w-full items-center justify-between rounded-2xl px-3 py-2.5 text-left text-sm font-semibold transition ${
                                isSelected
                                  ? "bg-saffron-50 text-saffron-700 dark:bg-saffron-950/60 dark:text-amber-300"
                                  : "hover:bg-stone-100 dark:hover:bg-white/5"
                              }`}
                            >
                              <span className="truncate">{g.name}</span>
                              {isSelected && <Check className="h-4 w-4" />}
                            </button>
                          );
                        })}
                      </div>
                      <div className="mt-2 border-t border-amber-900/10 pt-2 dark:border-amber-200/10">
                        <button
                          type="button"
                          onClick={() => {
                            setSwitcherOpen(false);
                            router.push("/onboarding");
                          }}
                          className="flex w-full items-center gap-2 rounded-2xl px-3 py-2 text-sm font-semibold text-saffron-600 transition hover:bg-saffron-50 dark:text-amber-400 dark:hover:bg-white/5"
                        >
                          <PlusCircle className="h-4 w-4" />
                          Create or join another group
                        </button>
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Right controls */}
            <div className="flex items-center gap-1.5">
              {!isOnline && (
                <span
                  title="Offline mode: showing cached data"
                  className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:bg-amber-950 dark:text-amber-300"
                >
                  <WifiOff className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Offline</span>
                </span>
              )}

              {queuedUploadsCount > 0 && isOnline && (
                <button
                  type="button"
                  onClick={() => void syncOfflineUploads()}
                  className="inline-flex items-center gap-1 rounded-full bg-saffron-100 px-2.5 py-1 text-[11px] font-bold text-saffron-800 dark:bg-saffron-950 dark:text-saffron-200"
                >
                  <UploadCloud className="h-3.5 w-3.5 animate-pulse" />
                  Sync ({queuedUploadsCount})
                </button>
              )}

              <button
                type="button"
                onClick={toggleSound}
                aria-label={soundOn ? "Mute sound effects" : "Enable sound effects"}
                title={soundOn ? "Sound effects on" : "Sound effects muted"}
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-900/10 bg-white/80 text-stone-600 transition active:scale-95 dark:border-amber-200/10 dark:bg-stone-900/80 dark:text-stone-300"
              >
                {soundOn ? (
                  <Volume2 className="h-4 w-4 text-saffron-600" />
                ) : (
                  <VolumeX className="h-4 w-4" />
                )}
              </button>

              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle dark mode"
                className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-900/10 bg-white/80 text-stone-600 transition active:scale-95 dark:border-amber-200/10 dark:bg-stone-900/80 dark:text-stone-300"
              >
                {theme === "dark" ? (
                  <Sun className="h-4 w-4 text-amber-400" />
                ) : (
                  <Moon className="h-4 w-4" />
                )}
              </button>

              <Link
                href="/alerts"
                aria-label={`Alerts${unreadCount > 0 ? `, ${unreadCount} unread` : ""}`}
                className="relative flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-900/10 bg-white/80 text-stone-700 transition active:scale-95 dark:border-amber-200/10 dark:bg-stone-900/80 dark:text-stone-200"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-chilli-600 px-1 text-[10px] font-bold text-white shadow">
                    {unreadCount > 9 ? "9+" : unreadCount}
                  </span>
                )}
              </Link>
            </div>
          </div>
        </header>

        {/* Page Body */}
        <main className="mx-auto w-full max-w-4xl flex-1 px-4 pb-28 pt-4 lg:px-8 lg:pb-10 lg:pt-6">
          {children}
        </main>
      </div>

      {/* Floating Bottom Navigation (Mobile & Tablet < 1024px) */}
      <nav
        aria-label="Bottom Navigation"
        className="pb-safe fixed inset-x-0 bottom-0 z-50 px-3 pb-3 lg:hidden"
      >
        <div className="glass-bar mx-auto flex max-w-md items-center justify-around rounded-[26px] border border-amber-900/10 p-1.5 shadow-xl dark:border-amber-200/10">
          {NAV_TABS.map((tab) => {
            const active = pathname === tab.href;
            const Icon = tab.icon;
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className="relative flex flex-1 flex-col items-center justify-center gap-0.5 rounded-2xl py-2 text-[11px] font-semibold transition active:scale-95"
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: "spring", stiffness: 380, damping: 28 }}
                    className="absolute inset-0 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 shadow-glow"
                  />
                )}
                <motion.div
                  key={
                    tab.href === "/memories"
                      ? `mem-${newMemoriesBadgeCount}`
                      : tab.href
                  }
                  animate={
                    tab.href === "/memories" && flyingMemory
                      ? { scale: [1, 1.35, 0.92, 1.1, 1], y: [0, -6, 0] }
                      : active
                        ? { y: -1, scale: 1.08 }
                        : { y: 0, scale: 1 }
                  }
                  transition={{ duration: 0.55 }}
                  className={`relative z-10 ${
                    active ? "text-white" : "text-stone-500 dark:text-stone-400"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {tab.href === "/memories" && newMemoriesBadgeCount > 0 && (
                    <span className="absolute -right-2 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-chilli-600 px-1 text-[9px] font-bold text-white shadow">
                      {newMemoriesBadgeCount > 9 ? "9+" : newMemoriesBadgeCount}
                    </span>
                  )}
                </motion.div>
                <span
                  className={`relative z-10 ${
                    active
                      ? "font-bold text-white"
                      : "text-stone-500 dark:text-stone-400"
                  }`}
                >
                  {tab.label}
                </span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Captured photo flying into Memories tab */}
      <AnimatePresence>
        {flyingMemory && (
          <motion.div
            key={flyingMemory.ts}
            initial={{
              opacity: 1,
              scale: 1.4,
              x: 0,
              y: -260,
            }}
            animate={{
              opacity: [1, 1, 0.2],
              scale: [1.4, 0.7, 0.25],
              x: 0,
              y: 0,
            }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.78, ease: [0.22, 1, 0.36, 1] }}
            className="pointer-events-none fixed bottom-10 left-1/2 z-[90] h-14 w-14 -translate-x-1/2 overflow-hidden rounded-2xl border-2 border-white shadow-2xl"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={flyingMemory.thumbUrl}
              alt="Memory captured"
              className="h-full w-full object-cover"
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
