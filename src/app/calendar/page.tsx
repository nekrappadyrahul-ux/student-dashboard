"use client";

import React, { useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  Filter,
  Pencil,
  UtensilsCrossed,
} from "lucide-react";
import { OutingSavedOverlay } from "@/components/animations/KitchenAnimations";
import { CameraUploadSheet } from "@/components/camera/CameraUploadSheet";
import { ProtectedGuard } from "@/components/layout/ProtectedGuard";
import { PhotoViewerModal } from "@/components/memories/PhotoViewerModal";
import { OutingSheet } from "@/components/outings/OutingSheet";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { Avatar } from "@/components/ui/Avatar";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { apiFetch } from "@/lib/api-client";
import {
  formatDisplayDate,
  formatINR,
  getISTDateParts,
  getTodayIST,
} from "@/lib/tiffin-logic";
import type { Outing, TiffinEntry, TiffinPhoto, TiffinStatus } from "@/types";

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const MONTH_LABELS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function CalendarContent() {
  const { user } = useAuth();
  const { activeGroup, members, entries, photos, outings } = useGroup();
  const { showToast } = useToast();
  const prefersReduced = useReducedMotion();

  const istParts = getISTDateParts();
  const todayStr = getTodayIST();

  const [viewYear, setViewYear] = useState(istParts.year);
  const [viewMonth, setViewMonth] = useState(istParts.month); // 1..12
  const [filterUid, setFilterUid] = useState<string>("all");

  const [selectedDay, setSelectedDay] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [outingOpen, setOutingOpen] = useState(false);
  const [editingOuting, setEditingOuting] = useState<Outing | null>(null);
  const [savedOutingPlace, setSavedOutingPlace] = useState<string | null>(null);

  const [viewerPhotos, setViewerPhotos] = useState<TiffinPhoto[]>([]);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [adminUpdatingUid, setAdminUpdatingUid] = useState<string | null>(null);

  const isAdmin = Boolean(
    activeGroup && user && activeGroup.adminUid === user.uid
  );

  const goMonth = (delta: number) => {
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    setViewMonth(m);
    setViewYear(y);
  };

  // Build calendar grid (Monday-first)
  const calendarCells = useMemo(() => {
    const firstUtc = new Date(Date.UTC(viewYear, viewMonth - 1, 1));
    const firstDay = firstUtc.getUTCDay(); // 0 Sun .. 6 Sat
    const leadingBlanks = firstDay === 0 ? 6 : firstDay - 1;
    const daysInMonth = new Date(Date.UTC(viewYear, viewMonth, 0)).getUTCDate();

    const cells: Array<{ dateStr: string | null; dayNum: number | null }> = [];
    for (let i = 0; i < leadingBlanks; i++) {
      cells.push({ dateStr: null, dayNum: null });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${String(viewYear).padStart(4, "0")}-${String(
        viewMonth
      ).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
      cells.push({ dateStr, dayNum: d });
    }
    return cells;
  }, [viewYear, viewMonth]);

  const monthPrefix = `${String(viewYear).padStart(4, "0")}-${String(
    viewMonth
  ).padStart(2, "0")}`;

  // Group entries, photos, outings by date
  const entriesByDate = useMemo(() => {
    const map = new Map<string, TiffinEntry[]>();
    for (const e of entries) {
      if (!e.date.startsWith(monthPrefix)) continue;
      if (filterUid !== "all" && e.uid !== filterUid) continue;
      const list = map.get(e.date) ?? [];
      list.push(e);
      map.set(e.date, list);
    }
    return map;
  }, [entries, monthPrefix, filterUid]);

  const photosByDate = useMemo(() => {
    const map = new Map<string, TiffinPhoto[]>();
    for (const p of photos) {
      if (!p.date.startsWith(monthPrefix)) continue;
      if (filterUid !== "all" && p.uid !== filterUid) continue;
      const list = map.get(p.date) ?? [];
      list.push(p);
      map.set(p.date, list);
    }
    return map;
  }, [photos, monthPrefix, filterUid]);

  const outingsByDate = useMemo(() => {
    const map = new Map<string, typeof outings>();
    for (const o of outings) {
      if (!o.date.startsWith(monthPrefix)) continue;
      if (filterUid !== "all" && !o.attendeeUids.includes(filterUid)) continue;
      const list = map.get(o.date) ?? [];
      list.push(o);
      map.set(o.date, list);
    }
    return map;
  }, [outings, monthPrefix, filterUid]);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.uid, m])),
    [members]
  );

  // Selected day sheet data
  const selectedDayEntries = useMemo(() => {
    if (!selectedDay) return new Map<string, TiffinEntry>();
    const m = new Map<string, TiffinEntry>();
    for (const e of entries) {
      if (e.date === selectedDay) m.set(e.uid, e);
    }
    return m;
  }, [entries, selectedDay]);

  const selectedDayPhotos = useMemo(
    () => (selectedDay ? photos.filter((p) => p.date === selectedDay) : []),
    [photos, selectedDay]
  );

  const selectedDayOutings = useMemo(
    () => (selectedDay ? outings.filter((o) => o.date === selectedDay) : []),
    [outings, selectedDay]
  );

  const selectedDaySavedTotal = useMemo(() => {
    let total = 0;
    selectedDayEntries.forEach((e) => {
      if (e.status === "bringing") total += e.amountSaved || 0;
    });
    return total;
  }, [selectedDayEntries]);

  const handleAdminEditStatus = async (
    targetUid: string,
    status: TiffinStatus
  ) => {
    if (!activeGroup || !selectedDay) return;
    setAdminUpdatingUid(targetUid);
    try {
      await apiFetch("/api/entries", {
        method: "POST",
        body: {
          groupId: activeGroup.id,
          date: selectedDay,
          status,
          targetUid,
          note: selectedDayEntries.get(targetUid)?.note ?? "",
        },
      });
      showToast("Member status updated by admin.", "success");
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Could not update status.",
        "error"
      );
    } finally {
      setAdminUpdatingUid(null);
    }
  };

  return (
    <div className="space-y-4">
      {/* Header + Member Filter */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => goMonth(-1)}
            aria-label="Previous month"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-900/10 bg-white shadow-sm active:scale-95 dark:border-amber-200/10 dark:bg-stone-900"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <h1 className="min-w-[155px] text-center font-display text-lg font-extrabold">
            {MONTH_LABELS[viewMonth - 1]} {viewYear}
          </h1>
          <button
            type="button"
            onClick={() => goMonth(1)}
            aria-label="Next month"
            className="flex h-10 w-10 items-center justify-center rounded-2xl border border-amber-900/10 bg-white shadow-sm active:scale-95 dark:border-amber-200/10 dark:bg-stone-900"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>

        <label className="flex items-center gap-1.5 rounded-2xl border border-amber-900/10 bg-white px-3 py-2 text-xs font-bold shadow-sm dark:border-amber-200/10 dark:bg-stone-900">
          <Filter className="h-3.5 w-3.5 text-saffron-500" />
          <select
            value={filterUid}
            onChange={(e) => setFilterUid(e.target.value)}
            aria-label="Filter calendar by member"
            className="bg-transparent outline-none"
          >
            <option value="all">All Friends</option>
            {members.map((m) => (
              <option key={m.uid} value={m.uid}>
                {m.displayName}
              </option>
            ))}
          </select>
        </label>
      </div>

      {/* Swipeable Month Calendar Card */}
      <motion.div
        key={monthPrefix}
        initial={prefersReduced ? false : { opacity: 0.6, x: 12 }}
        animate={{ opacity: 1, x: 0 }}
        drag={prefersReduced ? false : "x"}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.18}
        onDragEnd={(_, info) => {
          if (info.offset.x < -75) goMonth(1);
          else if (info.offset.x > 75) goMonth(-1);
        }}
        className="kitchen-card p-3 sm:p-4"
      >
        <div className="mb-2 grid grid-cols-7 text-center text-[11px] font-bold uppercase text-stone-400">
          {WEEKDAYS.map((w) => (
            <div key={w} className="py-1">
              {w}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {calendarCells.map((cell, idx) => {
            if (!cell.dateStr || !cell.dayNum) {
              return <div key={`blank-${idx}`} className="h-16 sm:h-20" />;
            }

            const dayEntries = (entriesByDate.get(cell.dateStr) ?? []).filter(
              (e) => e.status === "bringing"
            );
            const dayPhotos = photosByDate.get(cell.dateStr) ?? [];
            const dayOutings = outingsByDate.get(cell.dateStr) ?? [];
            const isToday = cell.dateStr === todayStr;

            return (
              <button
                key={cell.dateStr}
                type="button"
                onClick={() => setSelectedDay(cell.dateStr)}
                className={`relative flex h-16 flex-col items-center justify-between rounded-2xl border p-1.5 text-left transition active:scale-95 sm:h-20 ${
                  isToday
                    ? "border-saffron-500 bg-saffron-50/80 ring-1 ring-saffron-400 dark:bg-saffron-950/40"
                    : "border-amber-900/10 bg-cream-50/60 hover:bg-amber-50 dark:border-amber-200/10 dark:bg-stone-900/60"
                }`}
              >
                <div className="flex w-full items-center justify-between">
                  <span
                    className={`text-xs font-bold ${
                      isToday
                        ? "text-saffron-700 dark:text-amber-300"
                        : "text-stone-700 dark:text-stone-200"
                    }`}
                  >
                    {cell.dayNum}
                  </span>
                  <div className="flex items-center gap-0.5">
                    {dayPhotos.length > 0 && (
                      <span
                        title="Photos added"
                        className="h-2 w-2 rounded-full bg-turmeric-500"
                      />
                    )}
                    {dayOutings.length > 0 && (
                      <UtensilsCrossed className="h-3 w-3 text-chilli-600" />
                    )}
                  </div>
                </div>

                {/* Bringer avatar dots */}
                <div className="flex w-full flex-wrap items-center justify-center -space-x-1">
                  {dayEntries.slice(0, 3).map((e) => {
                    const m = memberMap.get(e.uid);
                    return (
                      <span
                        key={e.uid}
                        title={m?.displayName}
                        className="inline-block h-4 w-4 rounded-full bg-coriander-500 ring-2 ring-white dark:ring-stone-900"
                      />
                    );
                  })}
                  {dayEntries.length > 3 && (
                    <span className="pl-1.5 text-[9px] font-bold text-coriander-700 dark:text-emerald-300">
                      +{dayEntries.length - 3}
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-center gap-4 text-[11px] text-stone-500 dark:text-stone-400">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-coriander-500" />
            Brought tiffin
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-turmeric-500" />
            Photo memory
          </span>
          <span className="inline-flex items-center gap-1.5">
            <UtensilsCrossed className="h-3 w-3 text-chilli-600" />
            Went outside
          </span>
        </div>
      </motion.div>

      {/* Floating "+ Went outside" button */}
      <button
        type="button"
        onClick={() => {
          setEditingOuting(null);
          setOutingOpen(true);
        }}
        className="fixed bottom-24 right-4 z-30 flex items-center gap-2 rounded-full bg-gradient-to-r from-chilli-600 to-saffron-500 px-4 py-3.5 font-display text-xs font-bold text-white shadow-xl transition hover:scale-105 active:scale-95 lg:bottom-8 lg:right-8"
      >
        <UtensilsCrossed className="h-4 w-4" />
        + Went outside
      </button>

      {/* Day Detail Bottom Sheet */}
      <BottomSheet
        open={Boolean(selectedDay)}
        onClose={() => setSelectedDay(null)}
        title={selectedDay ? formatDisplayDate(selectedDay) : ""}
        subtitle={`Saved ${formatINR(selectedDaySavedTotal)} by group${
          selectedDayOutings.length > 0
            ? ` · Spent ${formatINR(
                selectedDayOutings.reduce((acc, o) => acc + o.totalSpent, 0)
              )} outside`
            : ""
        }`}
      >
        {selectedDay && (
          <div className="space-y-4">
            {/* Outings for the day */}
            {selectedDayOutings.map((o) => (
              <div
                key={o.id}
                className="rounded-3xl border border-rose-200 bg-rose-50/70 p-4 dark:border-rose-900/40 dark:bg-rose-950/30"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-xl">{o.mood || "🍽️"}</span>
                    <div>
                      <p className="font-display text-sm font-extrabold">
                        Outing: {o.place}
                      </p>
                      <p className="text-xs text-stone-500 dark:text-stone-400">
                        {o.whatWeAte || "Group meal"}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="text-right">
                      <p className="font-display text-sm font-extrabold text-chilli-600">
                        {formatINR(o.totalSpent)}
                      </p>
                      <p className="text-[10px] text-stone-500">
                        {formatINR(o.splitPerPerson)}/person
                      </p>
                    </div>
                    {(o.createdBy === user?.uid || isAdmin) && (
                      <button
                        type="button"
                        onClick={() => {
                          setEditingOuting(o);
                          setOutingOpen(true);
                        }}
                        aria-label={`Edit outing ${o.place}`}
                        className="rounded-xl bg-white/80 p-1.5 text-stone-600 shadow-sm transition hover:bg-white dark:bg-stone-800 dark:text-stone-300"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
                {o.notes && (
                  <p className="mt-2 text-xs italic text-stone-600 dark:text-stone-300">
                    “{o.notes}”
                  </p>
                )}
              </div>
            ))}

            {/* Photos for the day */}
            <div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                  Photos ({selectedDayPhotos.length})
                </p>
                <button
                  type="button"
                  onClick={() => setCameraOpen(true)}
                  className="inline-flex items-center gap-1 rounded-xl bg-saffron-100 px-2.5 py-1 text-xs font-bold text-saffron-700 dark:bg-saffron-950 dark:text-amber-300"
                >
                  <Camera className="h-3.5 w-3.5" />
                  Add Photo
                </button>
              </div>
              {selectedDayPhotos.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {selectedDayPhotos.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setViewerPhotos(selectedDayPhotos);
                        setViewerIndex(idx);
                      }}
                      className="aspect-square overflow-hidden rounded-2xl bg-stone-200 dark:bg-stone-800"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={p.thumbUrl || p.url}
                        alt={p.caption || "Day memory"}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Member statuses */}
            <div className="space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Member Statuses
              </p>
              {members.map((m) => {
                const entry = selectedDayEntries.get(m.uid);
                const status = entry?.status ?? "undecided";
                return (
                  <div
                    key={m.uid}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-900/10 bg-white p-3 dark:border-amber-200/10 dark:bg-stone-900"
                  >
                    <div className="flex items-center gap-2.5">
                      <Avatar src={m.photoURL} name={m.displayName} size="sm" />
                      <div>
                        <p className="text-xs font-bold">{m.displayName}</p>
                        {entry?.note && (
                          <p className="text-[11px] text-stone-500">
                            “{entry.note}”
                          </p>
                        )}
                      </div>
                    </div>

                    {isAdmin ? (
                      <div className="flex items-center gap-1">
                        {(
                          [
                            { id: "bringing", label: "Yes" },
                            { id: "not_bringing", label: "No" },
                            { id: "undecided", label: "?" },
                          ] as const
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={adminUpdatingUid === m.uid}
                            onClick={() =>
                              void handleAdminEditStatus(m.uid, opt.id)
                            }
                            className={`rounded-xl px-2.5 py-1 text-[11px] font-bold transition ${
                              status === opt.id
                                ? opt.id === "bringing"
                                  ? "bg-coriander-600 text-white"
                                  : opt.id === "not_bringing"
                                    ? "bg-chilli-600 text-white"
                                    : "bg-stone-700 text-white"
                                : "bg-stone-100 text-stone-500 dark:bg-stone-800"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span
                        className={`rounded-xl px-2.5 py-1 text-[11px] font-bold ${
                          status === "bringing"
                            ? "bg-coriander-100 text-coriander-700"
                            : status === "not_bringing"
                              ? "bg-chilli-100 text-chilli-700"
                              : "bg-stone-100 text-stone-500"
                        }`}
                      >
                        {status === "bringing"
                          ? `Bringing (${formatINR(entry?.amountSaved ?? 0)})`
                          : status === "not_bringing"
                            ? "Not bringing"
                            : "No reply"}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </BottomSheet>

      <CameraUploadSheet
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        date={selectedDay || todayStr}
      />

      <PhotoViewerModal
        photos={viewerPhotos}
        initialIndex={viewerIndex}
        onClose={() => setViewerIndex(null)}
      />

      <OutingSheet
        open={outingOpen}
        onClose={() => {
          setOutingOpen(false);
          setEditingOuting(null);
        }}
        defaultDate={selectedDay || todayStr}
        initialOuting={editingOuting}
        onSaved={(place) => setSavedOutingPlace(place)}
      />

      <OutingSavedOverlay
        place={savedOutingPlace}
        onDone={() => setSavedOutingPlace(null)}
      />
    </div>
  );
}

export default function CalendarPage() {
  return (
    <ProtectedGuard>
      <CalendarContent />
    </ProtectedGuard>
  );
}
