import type {
  GroupInsights,
  GroupMember,
  MemberSavingsBreakdown,
  Outing,
  TiffinEntry,
  TiffinPhoto,
} from "@/types";

export const IST_TIMEZONE = "Asia/Kolkata";

const MONTH_NAMES_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAY_NAMES_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * Returns the current wall-clock components in Asia/Kolkata (IST).
 */
export function getISTDateParts(now: Date = new Date()): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  dateStr: string;
} {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: IST_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });

  const parts = formatter.formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes): number => {
    const val = parts.find((p) => p.type === type)?.value ?? "0";
    return Number.parseInt(val, 10);
  };

  const year = get("year");
  const month = get("month");
  const day = get("day");
  const rawHour = get("hour");
  const hour = rawHour === 24 ? 0 : rawHour;
  const minute = get("minute");
  const second = get("second");

  const dateStr = `${String(year).padStart(4, "0")}-${String(month).padStart(
    2,
    "0"
  )}-${String(day).padStart(2, "0")}`;

  return { year, month, day, hour, minute, second, dateStr };
}

/**
 * Returns today's YYYY-MM-DD string in Asia/Kolkata.
 */
export function getTodayIST(now: Date = new Date()): string {
  return getISTDateParts(now).dateStr;
}

/**
 * Adds `days` calendar days to a YYYY-MM-DD date string safely in UTC.
 */
export function addDaysToDateString(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return dt.toISOString().slice(0, 10);
}

/**
 * Returns tomorrow's YYYY-MM-DD string in Asia/Kolkata.
 */
export function getTomorrowIST(now: Date = new Date()): string {
  return addDaysToDateString(getTodayIST(now), 1);
}

/**
 * Formats YYYY-MM-DD as "DD MMM YYYY" (e.g. "08 Dec 2026").
 */
export function formatDisplayDate(dateStr: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
    return dateStr;
  }
  const [year, month, day] = dateStr.split("-").map(Number);
  const monthName = MONTH_NAMES_SHORT[month - 1] ?? "";
  return `${String(day).padStart(2, "0")} ${monthName} ${year}`;
}

/**
 * Formats an ISO timestamp into "DD MMM YYYY, hh:mm AM/PM" in IST.
 */
export function formatDisplayDateTimeIST(iso: string): string {
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return iso;
  const parts = getISTDateParts(dt);
  const displayDate = formatDisplayDate(parts.dateStr);
  const ampm = parts.hour >= 12 ? "PM" : "AM";
  const h12 = parts.hour % 12 === 0 ? 12 : parts.hour % 12;
  return `${displayDate}, ${String(h12).padStart(2, "0")}:${String(
    parts.minute
  ).padStart(2, "0")} ${ampm}`;
}

/**
 * Formats "HH:mm" (24h) as "h:mm AM/PM".
 */
export function formatTime12h(time24: string): string {
  const [hStr, mStr] = time24.split(":");
  const h = Number.parseInt(hStr ?? "10", 10);
  const m = Number.parseInt(mStr ?? "0", 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return time24;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

/**
 * Formats INR currency with ₹ symbol (e.g. ₹1,400).
 */
export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  return `₹${rounded.toLocaleString("en-IN")}`;
}

/**
 * Determines whether the cutoff time has passed for a given YYYY-MM-DD date in IST.
 * - Past dates (< todayIST) are locked.
 * - Future dates (> todayIST) are open.
 * - Today is locked once current IST HH:mm >= cutoffTime (strictly past or equal).
 */
export function isCutoffPassedIST(
  targetDate: string,
  cutoffTime: string,
  now: Date = new Date()
): boolean {
  const parts = getISTDateParts(now);
  if (targetDate < parts.dateStr) return true;
  if (targetDate > parts.dateStr) return false;

  const [cutH, cutM] = cutoffTime.split(":").map(Number);
  if (Number.isNaN(cutH) || Number.isNaN(cutM)) return false;

  const currentMinutes = parts.hour * 60 + parts.minute;
  const cutoffMinutes = cutH * 60 + cutM;
  return currentMinutes >= cutoffMinutes;
}

/**
 * Returns remaining minutes until cutoff today in IST (0 if already passed).
 */
export function getMinutesUntilCutoffIST(
  cutoffTime: string,
  now: Date = new Date()
): number {
  const parts = getISTDateParts(now);
  const [cutH, cutM] = cutoffTime.split(":").map(Number);
  if (Number.isNaN(cutH) || Number.isNaN(cutM)) return 0;
  const currentMinutes = parts.hour * 60 + parts.minute;
  const cutoffMinutes = cutH * 60 + cutM;
  return Math.max(0, cutoffMinutes - currentMinutes);
}

/**
 * Returns the Monday-start week range [startDate, endDate] (YYYY-MM-DD) for a given dateStr.
 */
export function getWeekRangeIST(dateStr: string): {
  start: string;
  end: string;
} {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayOfWeek = dt.getUTCDay(); // 0 Sun .. 6 Sat
  const diffToMonday = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
  const start = addDaysToDateString(dateStr, diffToMonday);
  const end = addDaysToDateString(start, 6);
  return { start, end };
}

/**
 * Returns YYYY-MM prefix for a given YYYY-MM-DD.
 */
export function getMonthKey(dateStr: string): string {
  return dateStr.slice(0, 7);
}

/**
 * Computes currentStreak, bestStreak, and totalSaved for a single member from their entries.
 * Only entries up to `todayStr` count toward streaks & realized savings (future pre-ticks
 * don't inflate current streak before the day happens, though they are stored in Firestore).
 * Note: If today is not yet marked "bringing" (e.g. undecided before cutoff), the active
 * streak ending yesterday is preserved as currentStreak! If today IS "bringing", today extends it.
 */
export function calculateMemberStatsFromEntries(
  entries: TiffinEntry[],
  todayStr: string
): {
  currentStreak: number;
  bestStreak: number;
  totalSaved: number;
  todaySaved: number;
  weekSaved: number;
  monthSaved: number;
  bringingDaysCount: number;
} {
  const bringingDates = new Set<string>();
  let totalSaved = 0;
  let todaySaved = 0;
  let weekSaved = 0;
  let monthSaved = 0;

  const { start: weekStart, end: weekEnd } = getWeekRangeIST(todayStr);
  const currentMonth = getMonthKey(todayStr);

  for (const entry of entries) {
    if (entry.status !== "bringing") continue;
    // Only realize savings up to today in IST
    if (entry.date > todayStr) continue;

    const amount = Number.isFinite(entry.amountSaved) ? entry.amountSaved : 0;
    bringingDates.add(entry.date);
    totalSaved += amount;

    if (entry.date === todayStr) {
      todaySaved += amount;
    }
    if (entry.date >= weekStart && entry.date <= weekEnd) {
      weekSaved += amount;
    }
    if (getMonthKey(entry.date) === currentMonth) {
      monthSaved += amount;
    }
  }

  const sortedDates = Array.from(bringingDates).sort();

  // Compute best streak across all chronological bringing dates
  let bestStreak = 0;
  let running = 0;
  let prevDate: string | null = null;

  for (const dt of sortedDates) {
    if (prevDate && addDaysToDateString(prevDate, 1) === dt) {
      running += 1;
    } else {
      running = 1;
    }
    if (running > bestStreak) bestStreak = running;
    prevDate = dt;
  }

  // Compute current streak anchored at todayStr (or yesterday if today not yet ticked)
  let currentStreak = 0;
  const yesterdayStr = addDaysToDateString(todayStr, -1);
  let cursor: string | null = bringingDates.has(todayStr)
    ? todayStr
    : bringingDates.has(yesterdayStr)
      ? yesterdayStr
      : null;

  while (cursor && bringingDates.has(cursor)) {
    currentStreak += 1;
    cursor = addDaysToDateString(cursor, -1);
  }

  return {
    currentStreak,
    bestStreak,
    totalSaved,
    todaySaved,
    weekSaved,
    monthSaved,
    bringingDaysCount: sortedDates.length,
  };
}

/**
 * Computes savings breakdowns for all members in a group.
 */
export function calculateGroupMemberBreakdowns(
  members: GroupMember[],
  entries: TiffinEntry[],
  todayStr: string
): MemberSavingsBreakdown[] {
  const byUid = new Map<string, TiffinEntry[]>();
  for (const entry of entries) {
    const arr = byUid.get(entry.uid) ?? [];
    arr.push(entry);
    byUid.set(entry.uid, arr);
  }

  return members.map((m) => {
    const stats = calculateMemberStatsFromEntries(
      byUid.get(m.uid) ?? [],
      todayStr
    );
    return {
      uid: m.uid,
      todaySaved: stats.todaySaved,
      weekSaved: stats.weekSaved,
      monthSaved: stats.monthSaved,
      allTimeSaved: stats.totalSaved,
      currentStreak: stats.currentStreak,
      bestStreak: stats.bestStreak,
      bringingDaysCount: stats.bringingDaysCount,
    };
  });
}

/**
 * Computes outing spending totals and tiffin-vs-outside ratio for a month (YYYY-MM) or all-time.
 */
export function calculateOutingStats(
  outings: Outing[],
  entries: TiffinEntry[],
  monthKey: string,
  todayStr: string
): {
  outingsThisMonthCount: number;
  spentOutsideMonth: number;
  spentOutsideAllTime: number;
  savedByTiffinMonth: number;
  tiffinVsOutsideRatio: number; // percentage of days/value saved vs total food economy
} {
  let outingsThisMonthCount = 0;
  let spentOutsideMonth = 0;
  let spentOutsideAllTime = 0;

  for (const outing of outings) {
    const spent = Number.isFinite(outing.totalSpent) ? outing.totalSpent : 0;
    spentOutsideAllTime += spent;
    if (getMonthKey(outing.date) === monthKey) {
      outingsThisMonthCount += 1;
      spentOutsideMonth += spent;
    }
  }

  let savedByTiffinMonth = 0;
  for (const entry of entries) {
    if (
      entry.status === "bringing" &&
      entry.date <= todayStr &&
      getMonthKey(entry.date) === monthKey
    ) {
      savedByTiffinMonth += Number.isFinite(entry.amountSaved)
        ? entry.amountSaved
        : 0;
    }
  }

  const totalPool = savedByTiffinMonth + spentOutsideMonth;
  const tiffinVsOutsideRatio =
    totalPool > 0 ? Math.round((savedByTiffinMonth / totalPool) * 100) : 100;

  return {
    outingsThisMonthCount,
    spentOutsideMonth,
    spentOutsideAllTime,
    savedByTiffinMonth,
    tiffinVsOutsideRatio,
  };
}

/**
 * Computes dashboard insights from entries and photos.
 */
export function calculateGroupInsights(
  members: GroupMember[],
  entries: TiffinEntry[],
  photos: TiffinPhoto[],
  todayStr: string
): GroupInsights {
  const memberSet = new Set(members.map((m) => m.uid));
  const bringCountByUid = new Map<string, number>();
  const weekdayCounts = new Map<number, number>();

  for (const entry of entries) {
    if (entry.status !== "bringing" || entry.date > todayStr) continue;
    if (memberSet.has(entry.uid)) {
      bringCountByUid.set(
        entry.uid,
        (bringCountByUid.get(entry.uid) ?? 0) + 1
      );
    }
    const [y, m, d] = entry.date.split("-").map(Number);
    const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
    weekdayCounts.set(weekday, (weekdayCounts.get(weekday) ?? 0) + 1);
  }

  let mostConsistentMemberUid: string | null = null;
  let mostConsistentCount = 0;
  Array.from(bringCountByUid.entries()).forEach(([uid, count]) => {
    if (count > mostConsistentCount) {
      mostConsistentCount = count;
      mostConsistentMemberUid = uid;
    }
  });

  let bestDayOfWeek: string | null = null;
  let bestDayCount = 0;
  Array.from(weekdayCounts.entries()).forEach(([dayIdx, count]) => {
    if (count > bestDayCount) {
      bestDayCount = count;
      bestDayOfWeek = WEEKDAY_NAMES_LONG[dayIdx] ?? null;
    }
  });

  const photoCountByUid = new Map<string, number>();
  for (const p of photos) {
    if (memberSet.has(p.uid)) {
      photoCountByUid.set(p.uid, (photoCountByUid.get(p.uid) ?? 0) + 1);
    }
  }

  let mostPhotosMemberUid: string | null = null;
  let mostPhotosCount = 0;
  Array.from(photoCountByUid.entries()).forEach(([uid, count]) => {
    if (count > mostPhotosCount) {
      mostPhotosCount = count;
      mostPhotosMemberUid = uid;
    }
  });

  return {
    mostConsistentMemberUid,
    mostConsistentCount,
    bestDayOfWeek,
    bestDayCount,
    mostPhotosMemberUid,
    mostPhotosCount,
  };
}

/**
 * Generates an unambiguous 6-character uppercase alphanumeric invite code.
 */
export function generateInviteCode(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let code = "";
  for (let i = 0; i < 6; i++) {
    code += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return code;
}

/**
 * Checks if a streak count is a milestone (3, 7, 14, 30, or multiples of 30).
 */
export function isStreakMilestone(streak: number): boolean {
  if (streak === 3 || streak === 7 || streak === 14 || streak === 30) {
    return true;
  }
  return streak > 30 && streak % 30 === 0;
}
