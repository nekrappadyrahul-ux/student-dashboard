"use client";

import React from "react";
import { arrayUnion, doc, updateDoc, writeBatch } from "firebase/firestore";
import {
  Bell,
  BellOff,
  BellRing,
  Camera,
  CheckCheck,
  Heart,
  MessageCircle,
  Users,
  UtensilsCrossed,
} from "lucide-react";
import { ProtectedGuard } from "@/components/layout/ProtectedGuard";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { Avatar } from "@/components/ui/Avatar";
import { getFirebaseDb } from "@/lib/firebase/db-client";
import { formatDisplayDateTimeIST } from "@/lib/tiffin-logic";
import type { NotificationType } from "@/types";

function notifIcon(type: NotificationType) {
  switch (type) {
    case "nudge":
    case "morning_reminder":
      return <BellRing className="h-4 w-4 text-saffron-600" />;
    case "photo_added":
      return <Camera className="h-4 w-4 text-turmeric-600" />;
    case "photo_reaction":
      return <Heart className="h-4 w-4 text-rose-500" />;
    case "photo_comment":
      return <MessageCircle className="h-4 w-4 text-blue-500" />;
    case "outing_tagged":
      return <UtensilsCrossed className="h-4 w-4 text-chilli-600" />;
    case "member_joined":
      return <Users className="h-4 w-4 text-coriander-600" />;
    default:
      return <Bell className="h-4 w-4 text-coriander-600" />;
  }
}

function AlertsContent() {
  const { user } = useAuth();
  const {
    activeGroup,
    members,
    notifications,
    unreadCount,
    pushPermission,
    requestPushPermission,
  } = useGroup();

  const memberMap = new Map(members.map((m) => [m.uid, m]));

  const markRead = async (notifId: string) => {
    const db = getFirebaseDb();
    if (!db || !activeGroup || !user) return;
    await updateDoc(
      doc(db, "groups", activeGroup.id, "notifications", notifId),
      {
        readBy: arrayUnion(user.uid),
      }
    ).catch(() => undefined);
  };

  const markAllRead = async () => {
    const db = getFirebaseDb();
    if (!db || !activeGroup || !user) return;
    const unread = notifications.filter(
      (n) => !(n.readBy ?? []).includes(user.uid)
    );
    if (unread.length === 0) return;

    const batch = writeBatch(db);
    for (const n of unread.slice(0, 100)) {
      batch.update(doc(db, "groups", activeGroup.id, "notifications", n.id), {
        readBy: arrayUnion(user.uid),
      });
    }
    await batch.commit().catch(() => undefined);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-display text-2xl font-extrabold">Alerts</h1>
          <p className="text-xs text-stone-500 dark:text-stone-400">
            {unreadCount > 0
              ? `${unreadCount} unread update${unreadCount > 1 ? "s" : ""}`
              : "You're all caught up"}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 rounded-2xl bg-amber-100 px-3.5 py-2 text-xs font-bold text-saffron-700 dark:bg-amber-950 dark:text-amber-300"
          >
            <CheckCheck className="h-4 w-4" />
            Mark all read
          </button>
        )}
      </div>

      {/* Push Notification Opt-in / Permission Status */}
      {pushPermission !== "granted" && (
        <div className="kitchen-card flex items-center justify-between gap-3 p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-amber-100 text-saffron-600 dark:bg-amber-950">
              {pushPermission === "denied" ||
              pushPermission === "unsupported" ? (
                <BellOff className="h-5 w-5" />
              ) : (
                <BellRing className="h-5 w-5" />
              )}
            </div>
            <div>
              <p className="text-sm font-bold">
                {pushPermission === "denied"
                  ? "Push notifications blocked"
                  : pushPermission === "unsupported"
                    ? "Push unsupported in this browser"
                    : "Enable Push Notifications"}
              </p>
              <p className="text-[11px] text-stone-500 dark:text-stone-400">
                {pushPermission === "denied"
                  ? "Enable notifications in your browser settings anytime. In-app alerts still work here!"
                  : "Get nudges, morning reminders, and tiffin ticks live."}
              </p>
            </div>
          </div>

          {pushPermission === "default" && (
            <button
              type="button"
              onClick={requestPushPermission}
              className="shrink-0 rounded-2xl bg-saffron-500 px-3.5 py-2 text-xs font-bold text-white shadow-sm"
            >
              Enable
            </button>
          )}
        </div>
      )}

      {/* Notifications List */}
      {notifications.length === 0 ? (
        <div className="kitchen-card p-10 text-center">
          <p className="text-3xl">🔔</p>
          <p className="mt-2 font-display text-base font-bold">
            No alerts yet
          </p>
          <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
            When friends tick tiffin, post photos, or nudge you, updates appear
            here in realtime.
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {notifications.map((n) => {
            const isRead = user ? (n.readBy ?? []).includes(user.uid) : true;
            const actor = memberMap.get(n.actorUid);
            return (
              <button
                key={n.id}
                type="button"
                onClick={() => void markRead(n.id)}
                className={`kitchen-card flex w-full items-start gap-3 p-4 text-left transition ${
                  !isRead
                    ? "border-saffron-400/50 bg-amber-50/70 dark:border-saffron-500/40 dark:bg-saffron-950/25"
                    : "opacity-85"
                }`}
              >
                <Avatar
                  src={actor?.photoURL}
                  name={actor?.displayName || "TiffinTrack"}
                  size="sm"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    {notifIcon(n.type)}
                    <p className="text-sm font-semibold leading-snug">
                      {n.message}
                    </p>
                  </div>
                  <p className="mt-1 text-[11px] text-stone-400">
                    {formatDisplayDateTimeIST(n.createdAt)}
                  </p>
                </div>
                {!isRead && (
                  <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-saffron-500" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function AlertsPage() {
  return (
    <ProtectedGuard>
      <AlertsContent />
    </ProtectedGuard>
  );
}
