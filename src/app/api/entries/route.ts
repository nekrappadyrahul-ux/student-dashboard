import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { sendGroupNotification } from "@/lib/notifications-server";
import {
  calculateMemberStatsFromEntries,
  formatDisplayDate,
  getTodayIST,
  getTomorrowIST,
  isCutoffPassedIST,
} from "@/lib/tiffin-logic";
import { setEntrySchema } from "@/lib/validation";
import type { TiffinEntry } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = setEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid entry payload." },
        { status: 400 }
      );
    }

    const { groupId, date, status, note, targetUid } = parsed.data;
    const group = await requireGroupMember(groupId, decoded.uid);
    const isAdmin = group.adminUid === decoded.uid;
    const effectiveUid = targetUid ?? decoded.uid;

    if (effectiveUid !== decoded.uid && !isAdmin) {
      return NextResponse.json(
        { error: "Only the group admin can edit another member's status." },
        { status: 403 }
      );
    }

    if (!group.memberUids.includes(effectiveUid)) {
      return NextResponse.json(
        { error: "Target user is not a member of this group." },
        { status: 404 }
      );
    }

    // Enforce cutoff time in IST for non-admins
    if (!isAdmin && isCutoffPassedIST(date, group.cutoffTime)) {
      return NextResponse.json(
        {
          error: `Cutoff time (${group.cutoffTime} IST) has passed for ${formatDisplayDate(
            date
          )}. Only the group admin can edit it now.`,
        },
        { status: 403 }
      );
    }

    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(groupId);
    const entryId = `${date}_${effectiveUid}`;
    const entryRef = groupRef.collection("entries").doc(entryId);
    const nowIso = new Date().toISOString();

    const existingSnap = await entryRef.get();
    const existingData = existingSnap.exists
      ? (existingSnap.data() as Partial<TiffinEntry>)
      : null;

    // Preserve existing amountSaved if already "bringing" so historical edits/notes don't rewrite history;
    // otherwise snapshot current group savingPerTiffin on creation/transition to "bringing".
    let amountSaved = 0;
    if (status === "bringing") {
      if (
        existingData?.status === "bringing" &&
        typeof existingData.amountSaved === "number" &&
        existingData.amountSaved > 0
      ) {
        amountSaved = existingData.amountSaved;
      } else {
        amountSaved = group.savingPerTiffin;
      }
    }

    const entryPayload: Omit<TiffinEntry, "id"> = {
      uid: effectiveUid,
      date,
      status,
      note: note ?? "",
      amountSaved,
      photoIds: Array.isArray(existingData?.photoIds)
        ? existingData.photoIds
        : [],
      updatedAt: nowIso,
      updatedBy: decoded.uid,
    };

    await entryRef.set(entryPayload, { merge: true });

    // Recompute member's streak and totalSaved accurately from their entries
    const memberEntriesSnap = await groupRef
      .collection("entries")
      .where("uid", "==", effectiveUid)
      .get();

    const memberEntries: TiffinEntry[] = memberEntriesSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<TiffinEntry, "id">),
    }));

    const todayStr = getTodayIST();
    const stats = calculateMemberStatsFromEntries(memberEntries, todayStr);

    await groupRef.collection("members").doc(effectiveUid).set(
      {
        currentStreak: stats.currentStreak,
        bestStreak: stats.bestStreak,
        totalSaved: stats.totalSaved,
      },
      { merge: true }
    );

    // Notify other group members when status changes (or is newly set)
    const statusChanged = existingData?.status !== status;
    if (statusChanged && status !== "undecided") {
      const memberSnap = await groupRef
        .collection("members")
        .doc(effectiveUid)
        .get();
      const memberName =
        (memberSnap.get("displayName") as string | undefined) || "A friend";
      const tomorrowStr = getTomorrowIST();
      const dayLabel =
        date === todayStr
          ? "today"
          : date === tomorrowStr
            ? "tomorrow"
            : `on ${formatDisplayDate(date)}`;

      const message =
        status === "bringing"
          ? `${memberName} is bringing tiffin ${dayLabel} 🍱`
          : `${memberName} is not bringing tiffin ${dayLabel}`;

      const recipients = group.memberUids.filter((id) => id !== decoded.uid);
      await sendGroupNotification({
        groupId,
        groupName: group.name,
        type: "status_change",
        message,
        actorUid: decoded.uid,
        targetUid: effectiveUid,
        date,
        recipientUids: recipients,
        link: "/",
      });
    }

    return NextResponse.json({
      entry: { id: entryId, ...entryPayload },
      stats,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
