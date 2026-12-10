import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { sendGroupNotification } from "@/lib/notifications-server";
import { reactPhotoSchema } from "@/lib/validation";
import type { TiffinPhoto } from "@/types";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = reactPhotoSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid reaction." },
        { status: 400 }
      );
    }

    const { groupId, action, emoji } = parsed.data;
    const group = await requireGroupMember(groupId, decoded.uid);
    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(groupId);
    const photoRef = groupRef.collection("photos").doc(params.id);
    const photoSnap = await photoRef.get();

    if (!photoSnap.exists) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    const photoData = photoSnap.data() as Omit<TiffinPhoto, "id">;
    let added = false;

    if (action === "favourite") {
      const alreadyFav = (photoData.favouritedBy ?? []).includes(decoded.uid);
      added = !alreadyFav;
      await photoRef.update({
        favouritedBy: alreadyFav
          ? FieldValue.arrayRemove(decoded.uid)
          : FieldValue.arrayUnion(decoded.uid),
      });
    } else {
      if (!emoji) {
        return NextResponse.json(
          { error: "Emoji is required for reaction." },
          { status: 400 }
        );
      }
      const existingReactors = photoData.reactions?.[emoji] ?? [];
      const alreadyReacted = existingReactors.includes(decoded.uid);
      added = !alreadyReacted;
      await photoRef.update({
        [`reactions.${emoji}`]: alreadyReacted
          ? FieldValue.arrayRemove(decoded.uid)
          : FieldValue.arrayUnion(decoded.uid),
      });
    }

    if (added && photoData.uid !== decoded.uid) {
      const actorSnap = await groupRef.collection("members").doc(decoded.uid).get();
      const actorName =
        (actorSnap.get("displayName") as string | undefined) || "A friend";
      const label = action === "favourite" ? "❤️" : emoji;
      await sendGroupNotification({
        groupId,
        groupName: group.name,
        type: "photo_reaction",
        message: `${actorName} reacted ${label} to your photo`,
        actorUid: decoded.uid,
        targetUid: photoData.uid,
        photoId: params.id,
        recipientUids: [photoData.uid],
        link: "/memories",
      });
    }

    return NextResponse.json({ ok: true, added });
  } catch (err) {
    return handleApiError(err);
  }
}
