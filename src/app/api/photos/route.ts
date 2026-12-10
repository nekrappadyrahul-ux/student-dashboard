import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { sendGroupNotification } from "@/lib/notifications-server";
import { formatDisplayDate, getTodayIST } from "@/lib/tiffin-logic";
import { createPhotoSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = createPhotoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid photo data." },
        { status: 400 }
      );
    }

    const {
      groupId,
      photoId,
      date,
      type,
      storagePath,
      thumbPath,
      thumbUrl,
      url,
      mediaType,
      caption,
      emoji,
      outingId,
    } = parsed.data;

    const group = await requireGroupMember(groupId, decoded.uid);
    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(groupId);

    // Enforce max 3 daily tiffin photos per person per day (outings allow up to 6 via outing schema)
    if (type !== "outing") {
      const existingPhotosSnap = await groupRef
        .collection("photos")
        .where("uid", "==", decoded.uid)
        .where("date", "==", date)
        .get();
      const nonOutingCount = existingPhotosSnap.docs.filter(
        (d) => d.get("type") !== "outing"
      ).length;
      if (nonOutingCount >= 3) {
        return NextResponse.json(
          { error: "Maximum 3 tiffin photos allowed per person per day." },
          { status: 400 }
        );
      }
    }

    const nowIso = new Date().toISOString();
    const photoDoc = {
      uid: decoded.uid,
      date,
      type,
      storagePath,
      ...(thumbPath ? { thumbPath } : {}),
      thumbUrl,
      url,
      mediaType,
      caption,
      ...(emoji ? { emoji } : {}),
      ...(outingId ? { outingId } : {}),
      favouritedBy: [],
      reactions: {},
      createdAt: nowIso,
    };

    const batch = db.batch();
    batch.set(groupRef.collection("photos").doc(photoId), photoDoc);

    if (outingId) {
      batch.set(
        groupRef.collection("outings").doc(outingId),
        { photoIds: FieldValue.arrayUnion(photoId) },
        { merge: true }
      );
    } else {
      const entryId = `${date}_${decoded.uid}`;
      batch.set(
        groupRef.collection("entries").doc(entryId),
        {
          uid: decoded.uid,
          date,
          photoIds: FieldValue.arrayUnion(photoId),
          updatedAt: nowIso,
        },
        { merge: true }
      );
    }

    await batch.commit();

    const memberSnap = await groupRef.collection("members").doc(decoded.uid).get();
    const memberName =
      (memberSnap.get("displayName") as string | undefined) || "A friend";
    const todayStr = getTodayIST();
    const when = date === todayStr ? "today" : `for ${formatDisplayDate(date)}`;

    const recipients = group.memberUids.filter((id) => id !== decoded.uid);
    await sendGroupNotification({
      groupId,
      groupName: group.name,
      type: "photo_added",
      message: `${memberName} posted a ${
        type === "outing" ? "outing" : "tiffin"
      } photo ${when} 📸`,
      actorUid: decoded.uid,
      date,
      photoId,
      outingId,
      recipientUids: recipients,
      link: "/memories",
    });

    return NextResponse.json(
      { photo: { id: photoId, ...photoDoc } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
