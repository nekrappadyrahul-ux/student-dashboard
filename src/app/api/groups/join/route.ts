import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { handleApiError, verifyRequestAuth } from "@/lib/firebase/auth-verify";
import { sendGroupNotification } from "@/lib/notifications-server";
import { joinGroupSchema } from "@/lib/validation";
import type { Group } from "@/types";

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = joinGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid invite code." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const snap = await db
      .collection("groups")
      .where("inviteCode", "==", parsed.data.inviteCode)
      .limit(1)
      .get();

    if (snap.empty) {
      return NextResponse.json(
        { error: "No group found with that invite code." },
        { status: 404 }
      );
    }

    const groupDoc = snap.docs[0];
    const groupData = groupDoc.data() as Omit<Group, "id">;

    if (groupData.memberUids.includes(decoded.uid)) {
      return NextResponse.json({
        group: { id: groupDoc.id, ...groupData },
        alreadyMember: true,
      });
    }

    const userSnap = await db.collection("users").doc(decoded.uid).get();
    const userData = userSnap.data();
    const displayName =
      (userData?.name as string | undefined) ||
      decoded.name ||
      decoded.email?.split("@")[0] ||
      "Friend";
    const photoURL =
      (userData?.photoURL as string | undefined) || decoded.picture || "";

    const nowIso = new Date().toISOString();
    const batch = db.batch();
    batch.update(groupDoc.ref, {
      memberUids: FieldValue.arrayUnion(decoded.uid),
    });
    batch.set(groupDoc.ref.collection("members").doc(decoded.uid), {
      uid: decoded.uid,
      displayName,
      photoURL,
      role: "member",
      joinedAt: nowIso,
      currentStreak: 0,
      bestStreak: 0,
      totalSaved: 0,
    });
    await batch.commit();

    await sendGroupNotification({
      groupId: groupDoc.id,
      groupName: groupData.name,
      type: "member_joined",
      message: `${displayName} joined ${groupData.name} 🎉`,
      actorUid: decoded.uid,
      recipientUids: groupData.memberUids,
      link: "/group",
    });

    return NextResponse.json({
      group: {
        id: groupDoc.id,
        ...groupData,
        memberUids: [...groupData.memberUids, decoded.uid],
      },
      alreadyMember: false,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
