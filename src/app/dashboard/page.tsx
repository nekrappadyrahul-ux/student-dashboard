"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Award,
  Camera,
  Flame,
  IndianRupee,
  TrendingUp,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { AnimatedCounter } from "@/components/animations/KitchenAnimations";
import { ProtectedGuard } from "@/components/layout/ProtectedGuard";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { Avatar } from "@/components/ui/Avatar";
import {
  addDaysToDateString,
  calculateGroupInsights,
  calculateGroupMemberBreakdowns,
  calculateOutingStats,
  formatDisplayDate,
  formatINR,
  getMonthKey,
  getTodayIST,
} from "@/lib/tiffin-logic";

function DashboardContent() {
  const { user } = useAuth();
  const { members, entries, outings, photos } = useGroup();
  const [chartsMounted, setChartsMounted] = useState(false);

  useEffect(() => {
    setChartsMounted(true);
  }, []);

  const todayStr = getTodayIST();
  const currentMonthKey = getMonthKey(todayStr);

  const breakdowns = useMemo(
    () => calculateGroupMemberBreakdowns(members, entries, todayStr),
    [members, entries, todayStr]
  );

  const myBreakdown = useMemo(
    () =>
      breakdowns.find((b) => b.uid === user?.uid) ?? {
        uid: user?.uid ?? "",
        todaySaved: 0,
        weekSaved: 0,
        monthSaved: 0,
        allTimeSaved: 0,
        currentStreak: 0,
        bestStreak: 0,
        bringingDaysCount: 0,
      },
    [breakdowns, user?.uid]
  );

  const groupTotalSaved = useMemo(
    () => breakdowns.reduce((acc, b) => acc + b.allTimeSaved, 0),
    [breakdowns]
  );

  const todayParticipationPct = useMemo(() => {
    if (members.length === 0) return 0;
    const bringingToday = entries.filter(
      (e) => e.date === todayStr && e.status === "bringing"
    ).length;
    return Math.round((bringingToday / members.length) * 100);
  }, [members.length, entries, todayStr]);

  const outingStats = useMemo(
    () => calculateOutingStats(outings, entries, currentMonthKey, todayStr),
    [outings, entries, currentMonthKey, todayStr]
  );

  const insights = useMemo(
    () => calculateGroupInsights(members, entries, photos, todayStr),
    [members, entries, photos, todayStr]
  );

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.uid, m])),
    [members]
  );

  // Leaderboard sorted by allTimeSaved then currentStreak
  const leaderboard = useMemo(() => {
    return [...breakdowns]
      .sort((a, b) => {
        if (b.allTimeSaved !== a.allTimeSaved) {
          return b.allTimeSaved - a.allTimeSaved;
        }
        return b.currentStreak - a.currentStreak;
      })
      .map((b) => ({
        ...b,
        member: memberMap.get(b.uid),
      }));
  }, [breakdowns, memberMap]);

  // Weekly group tiffins chart (last 7 days)
  const weeklyChartData = useMemo(() => {
    const arr: Array<{ day: string; tiffins: number; saved: number }> = [];
    for (let i = -6; i <= 0; i++) {
      const dt = addDaysToDateString(todayStr, i);
      const dayEntries = entries.filter(
        (e) => e.date === dt && e.status === "bringing"
      );
      arr.push({
        day: formatDisplayDate(dt).slice(0, 6),
        tiffins: dayEntries.length,
        saved: dayEntries.reduce((sum, e) => sum + (e.amountSaved || 0), 0),
      });
    }
    return arr;
  }, [entries, todayStr]);

  // Monthly cumulative savings trend (last 6 months)
  const monthlySavingsData = useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const e of entries) {
      if (e.status !== "bringing" || e.date > todayStr) continue;
      const mk = getMonthKey(e.date);
      byMonth.set(mk, (byMonth.get(mk) ?? 0) + (e.amountSaved || 0));
    }
    return Array.from(byMonth.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .slice(-6)
      .map(([mk, saved]) => ({
        month: mk,
        saved,
      }));
  }, [entries, todayStr]);

  // Per-member contribution chart
  const memberContributionData = useMemo(() => {
    return leaderboard.map((row) => ({
      name: row.member?.displayName.split(" ")[0] || "Friend",
      saved: row.allTimeSaved,
    }));
  }, [leaderboard]);

  // Tiffin vs Outside comparison data
  const tiffinVsOutsideData = useMemo(
    () => [
      {
        label: "This Month",
        SavedByTiffin: outingStats.savedByTiffinMonth,
        SpentOutside: outingStats.spentOutsideMonth,
      },
    ],
    [outingStats]
  );

  const consistentFriend = insights.mostConsistentMemberUid
    ? memberMap.get(insights.mostConsistentMemberUid)
    : undefined;
  const topPhotographer = insights.mostPhotosMemberUid
    ? memberMap.get(insights.mostPhotosMemberUid)
    : undefined;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display text-2xl font-extrabold">Dashboard</h1>
        <p className="text-xs text-stone-500 dark:text-stone-400">
          Savings, streaks, outings &amp; kitchen insights
        </p>
      </div>

      {/* Bento Grid Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <div className="kitchen-card col-span-2 bg-gradient-to-br from-saffron-500 to-turmeric-500 p-4 text-white shadow-glow sm:col-span-1">
          <div className="flex items-center justify-between text-xs font-bold uppercase opacity-90">
            <span>My Savings</span>
            <IndianRupee className="h-4 w-4" />
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold">
            <AnimatedCounter value={myBreakdown.allTimeSaved} prefix="₹" />
          </p>
          <p className="mt-1 text-[11px] text-amber-100">
            Month: {formatINR(myBreakdown.monthSaved)} · Week:{" "}
            {formatINR(myBreakdown.weekSaved)}
          </p>
        </div>

        <div className="kitchen-card p-4">
          <div className="flex items-center justify-between text-xs font-bold text-stone-400">
            <span>My Streak</span>
            <Flame className="h-4 w-4 text-saffron-500" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">
            {myBreakdown.currentStreak} days
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Best: {myBreakdown.bestStreak} days
          </p>
        </div>

        <div className="kitchen-card p-4">
          <div className="flex items-center justify-between text-xs font-bold text-stone-400">
            <span>Group Saved</span>
            <TrendingUp className="h-4 w-4 text-coriander-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold text-coriander-600 dark:text-emerald-400">
            <AnimatedCounter value={groupTotalSaved} prefix="₹" />
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            All members combined
          </p>
        </div>

        <div className="kitchen-card p-4">
          <div className="flex items-center justify-between text-xs font-bold text-stone-400">
            <span>Today&apos;s Tiffins</span>
            <Users className="h-4 w-4 text-turmeric-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">
            {todayParticipationPct}%
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Group participation
          </p>
        </div>

        <div className="kitchen-card p-4">
          <div className="flex items-center justify-between text-xs font-bold text-stone-400">
            <span>Outings</span>
            <UtensilsCrossed className="h-4 w-4 text-chilli-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold">
            {outingStats.outingsThisMonthCount}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            This month
          </p>
        </div>

        <div className="kitchen-card p-4">
          <div className="flex items-center justify-between text-xs font-bold text-stone-400">
            <span>Spent Outside</span>
            <IndianRupee className="h-4 w-4 text-chilli-600" />
          </div>
          <p className="mt-2 font-display text-2xl font-extrabold text-chilli-600 dark:text-rose-400">
            {formatINR(outingStats.spentOutsideMonth)}
          </p>
          <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
            Tiffin ratio: {outingStats.tiffinVsOutsideRatio}%
          </p>
        </div>
      </div>

      {/* Insights Row */}
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="kitchen-card flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-saffron-600 dark:bg-amber-950">
            <Award className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-stone-400">
              Most Consistent
            </p>
            <p className="truncate font-display text-sm font-extrabold">
              {consistentFriend?.displayName || "—"}
            </p>
            <p className="text-[11px] text-stone-500">
              {insights.mostConsistentCount} tiffins brought
            </p>
          </div>
        </div>

        <div className="kitchen-card flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-coriander-100 text-coriander-600 dark:bg-emerald-950">
            <Flame className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-stone-400">
              Best Day of Week
            </p>
            <p className="truncate font-display text-sm font-extrabold">
              {insights.bestDayOfWeek || "—"}
            </p>
            <p className="text-[11px] text-stone-500">
              {insights.bestDayCount} total tiffins
            </p>
          </div>
        </div>

        <div className="kitchen-card flex items-center gap-3 p-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-rose-100 text-chilli-600 dark:bg-rose-950">
            <Camera className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase text-stone-400">
              Most Photos Posted
            </p>
            <p className="truncate font-display text-sm font-extrabold">
              {topPhotographer?.displayName || "—"}
            </p>
            <p className="text-[11px] text-stone-500">
              {insights.mostPhotosCount} memories
            </p>
          </div>
        </div>
      </div>

      {/* Leaderboard */}
      <section className="kitchen-card space-y-3 p-5">
        <h2 className="font-display text-base font-extrabold">
          Savings &amp; Streak Leaderboard 🏆
        </h2>
        <div className="space-y-2">
          {leaderboard.map((row, idx) => (
            <div
              key={row.uid}
              className="flex items-center justify-between gap-3 rounded-2xl bg-cream-50 px-3.5 py-2.5 dark:bg-stone-900"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span className="w-5 text-center font-display text-sm font-extrabold text-saffron-600">
                  #{idx + 1}
                </span>
                <Avatar
                  src={row.member?.photoURL}
                  name={row.member?.displayName || "Friend"}
                  size="sm"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    {row.member?.displayName || "Friend"}
                  </p>
                  <p className="text-[11px] text-stone-500">
                    🔥 {row.currentStreak}d current · {row.bestStreak}d best
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="font-display text-sm font-extrabold text-coriander-600 dark:text-emerald-400">
                  {formatINR(row.allTimeSaved)}
                </p>
                <p className="text-[10px] text-stone-400">
                  {row.bringingDaysCount} days
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Charts Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="kitchen-card p-5">
          <h3 className="mb-3 font-display text-sm font-extrabold">
            Weekly Group Tiffins (Last 7 Days)
          </h3>
          <div className="h-56 w-full">
            {chartsMounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={weeklyChartData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="tiffins" fill="#F97316" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="kitchen-card p-5">
          <h3 className="mb-3 font-display text-sm font-extrabold">
            Monthly Savings Trend (₹)
          </h3>
          <div className="h-56 w-full">
            {chartsMounted && monthlySavingsData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlySavingsData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Line
                    type="monotone"
                    dataKey="saved"
                    stroke="#10B981"
                    strokeWidth={3}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-stone-400">
                Tick tiffin days to see your monthly savings curve
              </div>
            )}
          </div>
        </div>

        <div className="kitchen-card p-5">
          <h3 className="mb-3 font-display text-sm font-extrabold">
            Per-Member Contribution (₹)
          </h3>
          <div className="h-56 w-full">
            {chartsMounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={memberContributionData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="saved" fill="#F59E0B" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="kitchen-card p-5">
          <h3 className="mb-3 font-display text-sm font-extrabold">
            Saved by Tiffin vs Spent Outside (This Month)
          </h3>
          <div className="h-56 w-full">
            {chartsMounted && (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tiffinVsOutsideData}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.18} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar
                    dataKey="SavedByTiffin"
                    name="Saved by Tiffin"
                    fill="#10B981"
                    radius={[8, 8, 0, 0]}
                  />
                  <Bar
                    dataKey="SpentOutside"
                    name="Spent Outside"
                    fill="#E11D48"
                    radius={[8, 8, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  return (
    <ProtectedGuard>
      <DashboardContent />
    </ProtectedGuard>
  );
}
