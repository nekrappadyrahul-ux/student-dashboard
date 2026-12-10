import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { sendGroupNotification } from "@/lib/notifications-server";
import { formatDisplayDate, getTodayIST, getTomorrowIST } from "@/lib/tiffin-logic";
import { nudgeSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = nudgeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid nudge request." },
        { status: 400 }
      );
    }

    const { groupId, targetUid, date } = parsed.data;
    if (targetUid === decoded.uid) {
      return NextResponse.json(
        { error: "You cannot nudge yourself." },
        { status: 400 }
      );
    }

    const group = await requireGroupMember(groupId, decoded.uid);
    if (!group.memberUids.includes(targetUid)) {
      return NextResponse.json(
        { error: "Target user is not in this group." },
        { status: 404 }
      );
    }

    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(groupId);
    const nudgeId = `${date}_${targetUid}`;
    const nudgeRef = groupRef.collection("nudges").doc(nudgeId);

    // Rate limit: 1 nudge per person per day
    const existingNudge = await nudgeRef.get();
    if (existingNudge.exists) {
      return NextResponse.json(
        { error: "Already nudged today! Only one nudge per person per day." },
        { status: 429 }
      );
    }

    const actorSnap = await groupRef.collection("members").doc(decoded.uid).get();
    const actorName =
      (actorSnap.get("displayName") as string | undefined) || "A friend";

    const todayStr = getTodayIST();
    const tomorrowStr = getTomorrowIST();
    const dayLabel =
      date === todayStr
        ? "today"
        : date === tomorrowStr
          ? "tomorrow"
          : `on ${formatDisplayDate(date)}`;

    await nudgeRef.set({
      targetUid,
      nudgerUid: decoded.uid,
      date,
      createdAt: new Date().toISOString(),
    });

    await sendGroupNotification({
      groupId,
      groupName: group.name,
      type: "nudge",
      message: `${actorName} nudged you! Bringing tiffin ${dayLabel}? 🍱`,
      actorUid: decoded.uid,
      targetUid,
      date,
      recipientUids: [targetUid],
      link: "/",
    });

    return NextResponse.json({ nudged: true, nudgeId });
  } catch (err) {
    return handleApiError(err);
  }
}
