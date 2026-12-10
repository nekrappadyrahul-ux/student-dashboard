import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  addDaysToDateString,
  calculateGroupInsights,
  calculateGroupMemberBreakdowns,
  calculateMemberStatsFromEntries,
  calculateOutingStats,
  formatDisplayDate,
  formatDisplayDateTimeIST,
  formatINR,
  formatTime12h,
  generateInviteCode,
  getISTDateParts,
  getMinutesUntilCutoffIST,
  getTodayIST,
  getTomorrowIST,
  getWeekRangeIST,
  isCutoffPassedIST,
  isStreakMilestone,
} from "../tiffin-logic";
import type { GroupMember, Outing, TiffinEntry, TiffinPhoto } from "@/types";

describe("IST Date & Formatting Utilities", () => {
  it("converts UTC timestamp to Asia/Kolkata wall clock correctly across midnight", () => {
    // 2026-12-08T18:35:00.000Z is 2026-12-09 00:05:00 IST (+05:30)
    const utcDate = new Date("2026-12-08T18:35:00.000Z");
    const parts = getISTDateParts(utcDate);
    assert.equal(parts.dateStr, "2026-12-09");
    assert.equal(parts.hour, 0);
    assert.equal(parts.minute, 5);
    assert.equal(getTodayIST(utcDate), "2026-12-09");
    assert.equal(getTomorrowIST(utcDate), "2026-12-10");
  });

  it("formats YYYY-MM-DD as DD MMM YYYY", () => {
    assert.equal(formatDisplayDate("2026-12-08"), "08 Dec 2026");
    assert.equal(formatDisplayDate("2026-01-05"), "05 Jan 2026");
  });

  it("formats INR amounts cleanly", () => {
    assert.equal(formatINR(70), "₹70");
    assert.equal(formatINR(1400), "₹1,400");
    assert.equal(formatINR(105000), "₹1,05,000");
  });

  it("enforces cutoff time accurately in IST", () => {
    const beforeCutoff = new Date("2026-12-08T04:29:00.000Z"); // 09:59 IST
    const atCutoff = new Date("2026-12-08T04:30:00.000Z"); // 10:00 IST

    assert.equal(isCutoffPassedIST("2026-12-08", "10:00", beforeCutoff), false);
    assert.equal(isCutoffPassedIST("2026-12-08", "10:00", atCutoff), true);
    assert.equal(isCutoffPassedIST("2026-12-07", "10:00", beforeCutoff), true);
    assert.equal(isCutoffPassedIST("2026-12-09", "10:00", atCutoff), false);
    assert.equal(getMinutesUntilCutoffIST("10:00", beforeCutoff), 1);
    assert.equal(getMinutesUntilCutoffIST("10:00", atCutoff), 0);
  });

  it("formats 12h time, IST datetime, week ranges, and 6-char invite codes", () => {
    assert.equal(formatTime12h("10:00"), "10:00 AM");
    assert.equal(formatTime12h("00:05"), "12:05 AM");
    assert.equal(formatTime12h("13:30"), "1:30 PM");
    assert.equal(
      formatDisplayDateTimeIST("2026-12-08T04:30:00.000Z"),
      "08 Dec 2026, 10:00 AM"
    );
    // Sunday 2026-12-13 should fall in week Mon 2026-12-07 .. Sun 2026-12-13
    assert.deepEqual(getWeekRangeIST("2026-12-13"), {
      start: "2026-12-07",
      end: "2026-12-13",
    });
    const code = generateInviteCode();
    assert.match(code, /^[A-Z0-9]{6}$/);
  });
});

describe("Savings & Streak Calculations", () => {
  const makeEntry = (
    date: string,
    status: TiffinEntry["status"],
    amountSaved = 70,
    uid = "u1"
  ): TiffinEntry => ({
    id: `${date}_${uid}`,
    uid,
    date,
    status,
    note: "",
    amountSaved: status === "bringing" ? amountSaved : 0,
    photoIds: [],
    updatedAt: `${date}T04:00:00.000Z`,
  });

  it("preserves historical amountSaved when group rate changes", () => {
    const entries: TiffinEntry[] = [
      makeEntry("2026-12-01", "bringing", 70),
      makeEntry("2026-12-02", "bringing", 70),
      makeEntry("2026-12-03", "bringing", 100),
      makeEntry("2026-12-04", "not_bringing", 0),
      makeEntry("2026-12-05", "bringing", 100),
    ];

    const stats = calculateMemberStatsFromEntries(entries, "2026-12-05");
    assert.equal(stats.totalSaved, 340);
    assert.equal(stats.currentStreak, 1);
    assert.equal(stats.bestStreak, 3);
    assert.equal(stats.bringingDaysCount, 4);
  });

  it("keeps yesterday's active streak alive if today is undecided, and extends when today is ticked", () => {
    const entries: TiffinEntry[] = [
      makeEntry("2026-12-05", "bringing", 70),
      makeEntry("2026-12-06", "bringing", 70),
      makeEntry("2026-12-07", "bringing", 70),
    ];

    const beforeTodayTick = calculateMemberStatsFromEntries(entries, "2026-12-08");
    assert.equal(beforeTodayTick.currentStreak, 3);
    assert.equal(beforeTodayTick.todaySaved, 0);

    entries.push(makeEntry("2026-12-08", "bringing", 70));
    const afterTodayTick = calculateMemberStatsFromEntries(entries, "2026-12-08");
    assert.equal(afterTodayTick.currentStreak, 4);
    assert.equal(afterTodayTick.bestStreak, 4);
    assert.equal(afterTodayTick.todaySaved, 70);
  });

  it("does not count future pre-ticked days toward realized savings or current streak", () => {
    const entries: TiffinEntry[] = [
      makeEntry("2026-12-08", "bringing", 70),
      makeEntry("2026-12-09", "bringing", 70),
    ];

    const stats = calculateMemberStatsFromEntries(entries, "2026-12-08");
    assert.equal(stats.totalSaved, 70);
    assert.equal(stats.currentStreak, 1);
  });

  it("computes week and month savings accurately", () => {
    const entries: TiffinEntry[] = [
      makeEntry("2026-11-30", "bringing", 70),
      makeEntry("2026-12-02", "bringing", 70),
      makeEntry("2026-12-07", "bringing", 80),
      makeEntry("2026-12-08", "bringing", 80),
    ];

    const stats = calculateMemberStatsFromEntries(entries, "2026-12-08");
    assert.equal(stats.todaySaved, 80);
    assert.equal(stats.weekSaved, 160);
    assert.equal(stats.monthSaved, 230);
    assert.equal(stats.totalSaved, 300);
  });

  it("identifies streak milestones", () => {
    assert.equal(isStreakMilestone(3), true);
    assert.equal(isStreakMilestone(7), true);
    assert.equal(isStreakMilestone(14), true);
    assert.equal(isStreakMilestone(30), true);
    assert.equal(isStreakMilestone(60), true);
    assert.equal(isStreakMilestone(5), false);
  });
});

describe("Outing Spend & Group Insights", () => {
  const members: GroupMember[] = [
    {
      uid: "u1",
      displayName: "Amit",
      photoURL: "",
      role: "admin",
      joinedAt: "2026-11-01",
      currentStreak: 0,
      bestStreak: 0,
      totalSaved: 0,
    },
    {
      uid: "u2",
      displayName: "Priya",
      photoURL: "",
      role: "member",
      joinedAt: "2026-11-01",
      currentStreak: 0,
      bestStreak: 0,
      totalSaved: 0,
    },
  ];

  it("calculates outing spend and tiffin vs outside ratio", () => {
    const entries: TiffinEntry[] = [
      {
        id: "2026-12-01_u1",
        uid: "u1",
        date: "2026-12-01",
        status: "bringing",
        note: "",
        amountSaved: 70,
        photoIds: [],
        updatedAt: "",
      },
      {
        id: "2026-12-02_u1",
        uid: "u1",
        date: "2026-12-02",
        status: "bringing",
        note: "",
        amountSaved: 70,
        photoIds: [],
        updatedAt: "",
      },
      {
        id: "2026-12-02_u2",
        uid: "u2",
        date: "2026-12-02",
        status: "bringing",
        note: "",
        amountSaved: 70,
        photoIds: [],
        updatedAt: "",
      },
    ];

    const outings: Outing[] = [
      {
        id: "o1",
        date: "2026-12-04",
        place: "Pizza Hut",
        attendeeUids: ["u1", "u2"],
        whatWeAte: "Pizza",
        totalSpent: 790,
        splitPerPerson: 395,
        mood: "😋",
        notes: "",
        photoIds: [],
        createdBy: "u1",
        createdAt: "",
      },
      {
        id: "o0",
        date: "2026-11-15",
        place: "Dosa Plaza",
        attendeeUids: ["u1", "u2"],
        whatWeAte: "Dosa",
        totalSpent: 400,
        splitPerPerson: 200,
        mood: "🔥",
        notes: "",
        photoIds: [],
        createdBy: "u2",
        createdAt: "",
      },
    ];

    const stats = calculateOutingStats(outings, entries, "2026-12", "2026-12-08");
    assert.equal(stats.outingsThisMonthCount, 1);
    assert.equal(stats.spentOutsideMonth, 790);
    assert.equal(stats.spentOutsideAllTime, 1190);
    assert.equal(stats.savedByTiffinMonth, 210);
    assert.equal(stats.tiffinVsOutsideRatio, 21);
  });

  it("computes group member breakdowns and insights", () => {
    const entries: TiffinEntry[] = [
      {
        id: "2026-12-07_u1",
        uid: "u1",
        date: "2026-12-07",
        status: "bringing",
        note: "",
        amountSaved: 70,
        photoIds: [],
        updatedAt: "",
      },
      {
        id: "2026-12-07_u2",
        uid: "u2",
        date: "2026-12-07",
        status: "bringing",
        note: "",
        amountSaved: 70,
        photoIds: [],
        updatedAt: "",
      },
      {
        id: "2026-12-08_u2",
        uid: "u2",
        date: "2026-12-08",
        status: "bringing",
        note: "",
        amountSaved: 70,
        photoIds: [],
        updatedAt: "",
      },
    ];

    const photos: TiffinPhoto[] = [
      {
        id: "p1",
        uid: "u1",
        date: "2026-12-07",
        type: "food",
        storagePath: "x",
        thumbUrl: "x",
        url: "x",
        caption: "",
        favouritedBy: [],
        reactions: {},
        createdAt: "",
      },
    ];

    const breakdowns = calculateGroupMemberBreakdowns(
      members,
      entries,
      "2026-12-08"
    );
    assert.equal(breakdowns.find((b) => b.uid === "u2")?.allTimeSaved, 140);
    assert.equal(breakdowns.find((b) => b.uid === "u1")?.allTimeSaved, 70);

    const insights = calculateGroupInsights(members, entries, photos, "2026-12-08");
    assert.equal(insights.mostConsistentMemberUid, "u2");
    assert.equal(insights.mostConsistentCount, 2);
    assert.equal(insights.bestDayOfWeek, "Monday");
    assert.equal(insights.bestDayCount, 2);
    assert.equal(insights.mostPhotosMemberUid, "u1");
    assert.equal(insights.mostPhotosCount, 1);
    assert.equal(addDaysToDateString("2026-12-31", 1), "2027-01-01");
  });
});
