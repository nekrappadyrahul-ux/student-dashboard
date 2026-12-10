import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb, getAdminStorage } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import type { TiffinPhoto } from "@/types";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const decoded = await verifyRequestAuth(req);
    const groupId = req.nextUrl.searchParams.get("groupId");
    if (!groupId) {
      return NextResponse.json(
        { error: "Missing groupId query parameter." },
        { status: 400 }
      );
    }

    const group = await requireGroupMember(groupId, decoded.uid);
    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(groupId);
    const photoRef = groupRef.collection("photos").doc(params.id);
    const photoSnap = await photoRef.get();

    if (!photoSnap.exists) {
      return NextResponse.json({ error: "Photo not found." }, { status: 404 });
    }

    const photoData = photoSnap.data() as Omit<TiffinPhoto, "id">;
    const isAdmin = group.adminUid === decoded.uid;
    if (photoData.uid !== decoded.uid && !isAdmin) {
      return NextResponse.json(
        { error: "You can only delete your own photos." },
        { status: 403 }
      );
    }

    // Best-effort Storage cleanup
    try {
      const bucket = getAdminStorage().bucket();
      if (photoData.storagePath) {
        await bucket.file(photoData.storagePath).delete({ ignoreNotFound: true });
      }
      if (photoData.thumbPath) {
        await bucket.file(photoData.thumbPath).delete({ ignoreNotFound: true });
      }
    } catch {
      // Ignore storage cleanup error if file was external/seeded or already gone
    }

    const batch = db.batch();
    batch.delete(photoRef);

    if (photoData.outingId) {
      batch.update(groupRef.collection("outings").doc(photoData.outingId), {
        photoIds: FieldValue.arrayRemove(params.id),
      });
    } else {
      const entryRef = groupRef
        .collection("entries")
        .doc(`${photoData.date}_${photoData.uid}`);
      const entrySnap = await entryRef.get();
      if (entrySnap.exists) {
        batch.update(entryRef, {
          photoIds: FieldValue.arrayRemove(params.id),
        });
      }
    }

    await batch.commit();

    return NextResponse.json({ deletedId: params.id });
  } catch (err) {
    return handleApiError(err);
  }
}
