import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, isAdminConfigured } from "@/lib/firebase/admin";
import { sendGroupNotification } from "@/lib/notifications-server";
import { getTodayIST, isCutoffPassedIST } from "@/lib/tiffin-logic";
import type { Group } from "@/types";

export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured." },
      { status: 500 }
    );
  }

  const authHeader = req.headers.get("authorization");
  const querySecret = req.nextUrl.searchParams.get("secret");
  const provided =
    authHeader && authHeader.startsWith("Bearer ")
      ? authHeader.slice("Bearer ".length).trim()
      : querySecret;

  if (!provided || provided !== secret) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isAdminConfigured()) {
    return NextResponse.json(
      { error: "Firebase Admin credentials are not configured." },
      { status: 500 }
    );
  }

  const db = getAdminDb();
  const todayStr = getTodayIST();
  const groupsSnap = await db.collection("groups").get();

  let groupsChecked = 0;
  let remindersSent = 0;

  for (const groupDoc of groupsSnap.docs) {
    const group = { id: groupDoc.id, ...(groupDoc.data() as Omit<Group, "id">) };
    groupsChecked += 1;

    // Skip if today's cutoff has already passed in IST
    if (isCutoffPassedIST(todayStr, group.cutoffTime)) {
      continue;
    }

    const entriesSnap = await groupDoc.ref
      .collection("entries")
      .where("date", "==", todayStr)
      .get();

    const respondedUids = new Set<string>();
    for (const entryDoc of entriesSnap.docs) {
      const status = entryDoc.get("status") as string | undefined;
      if (status === "bringing" || status === "not_bringing") {
        respondedUids.add(entryDoc.get("uid") as string);
      }
    }

    const nonResponders = (group.memberUids ?? []).filter(
      (uid) => !respondedUids.has(uid)
    );

    if (nonResponders.length === 0) continue;

    await sendGroupNotification({
      groupId: group.id,
      groupName: group.name,
      type: "morning_reminder",
      message: `Good morning! Bringing tiffin today? Cutoff is ${group.cutoffTime} IST 🍱`,
      actorUid: group.adminUid,
      date: todayStr,
      recipientUids: nonResponders,
      link: "/",
    });

    remindersSent += nonResponders.length;
  }

  return NextResponse.json({
    ok: true,
    date: todayStr,
    groupsChecked,
    remindersSent,
  });
}
