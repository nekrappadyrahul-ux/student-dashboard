import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { sendGroupNotification } from "@/lib/notifications-server";
import { createOutingSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = createOutingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid outing details." },
        { status: 400 }
      );
    }

    const {
      groupId,
      outingId,
      date,
      place,
      attendeeUids,
      whatWeAte,
      totalSpent,
      splitPerPerson,
      mood,
      notes,
      photoIds,
    } = parsed.data;

    const group = await requireGroupMember(groupId, decoded.uid);
    const validAttendees = attendeeUids.filter((id) =>
      group.memberUids.includes(id)
    );
    if (validAttendees.length === 0) {
      return NextResponse.json(
        { error: "Select at least one valid group member." },
        { status: 400 }
      );
    }

    const computedSplit =
      splitPerPerson !== undefined
        ? splitPerPerson
        : Math.round(totalSpent / validAttendees.length);

    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(groupId);
    const outingRef = outingId
      ? groupRef.collection("outings").doc(outingId)
      : groupRef.collection("outings").doc();
    const nowIso = new Date().toISOString();

    const outingDoc = {
      date,
      place,
      attendeeUids: validAttendees,
      whatWeAte,
      totalSpent,
      splitPerPerson: computedSplit,
      mood,
      notes,
      photoIds,
      createdBy: decoded.uid,
      createdAt: nowIso,
    };

    await outingRef.set(outingDoc);

    const actorSnap = await groupRef.collection("members").doc(decoded.uid).get();
    const actorName =
      (actorSnap.get("displayName") as string | undefined) || "A friend";
    const recipients = validAttendees.filter((id) => id !== decoded.uid);

    if (recipients.length > 0) {
      await sendGroupNotification({
        groupId,
        groupName: group.name,
        type: "outing_tagged",
        message: `${actorName} added an outing: ${place} ${mood || "🍽️"}`,
        actorUid: decoded.uid,
        date,
        outingId: outingRef.id,
        recipientUids: recipients,
        link: "/calendar",
      });
    }

    return NextResponse.json(
      { outing: { id: outingRef.id, ...outingDoc } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
