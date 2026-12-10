import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupAdmin,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";

export async function DELETE(
  req: NextRequest,
  { params }: { params: { groupId: string; uid: string } }
) {
  try {
    const decoded = await verifyRequestAuth(req);
    const group = await requireGroupAdmin(params.groupId, decoded.uid);

    if (params.uid === group.adminUid) {
      return NextResponse.json(
        { error: "Admin cannot remove themselves. Use Leave Group instead." },
        { status: 400 }
      );
    }

    if (!group.memberUids.includes(params.uid)) {
      return NextResponse.json(
        { error: "User is not a member of this group." },
        { status: 404 }
      );
    }

    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(group.id);
    const batch = db.batch();
    batch.update(groupRef, {
      memberUids: FieldValue.arrayRemove(params.uid),
    });
    batch.delete(groupRef.collection("members").doc(params.uid));
    await batch.commit();

    return NextResponse.json({ removedUid: params.uid });
  } catch (err) {
    return handleApiError(err);
  }
}
