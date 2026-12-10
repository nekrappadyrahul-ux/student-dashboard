import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { sendGroupNotification } from "@/lib/notifications-server";
import { commentPhotoSchema } from "@/lib/validation";
import type { TiffinPhoto } from "@/types";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = commentPhotoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid comment." },
        { status: 400 }
      );
    }

    const { groupId, text } = parsed.data;
    const group = await requireGroupMember(groupId, decoded.uid);
    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(groupId);
    const photoRef = groupRef.collection("photos").doc(params.id);
    const photoSnap = await photoRef.get();

    if (!photoSnap.exists) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    const photoData = photoSnap.data() as Omit<TiffinPhoto, "id">;
    const actorSnap = await groupRef.collection("members").doc(decoded.uid).get();
    const displayName =
      (actorSnap.get("displayName") as string | undefined) || "Friend";
    const photoURL = (actorSnap.get("photoURL") as string | undefined) || "";

    const commentRef = photoRef.collection("comments").doc();
    const commentDoc = {
      uid: decoded.uid,
      displayName,
      photoURL,
      text,
      createdAt: new Date().toISOString(),
    };
    await commentRef.set(commentDoc);

    if (photoData.uid !== decoded.uid) {
      await sendGroupNotification({
        groupId,
        groupName: group.name,
        type: "photo_comment",
        message: `${displayName} commented on your photo: "${text.slice(0, 60)}"`,
        actorUid: decoded.uid,
        targetUid: photoData.uid,
        photoId: params.id,
        recipientUids: [photoData.uid],
        link: "/memories",
      });
    }

    return NextResponse.json(
      { comment: { id: commentRef.id, ...commentDoc } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
