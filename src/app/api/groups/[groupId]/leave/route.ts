import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";

export async function POST(
  req: NextRequest,
  { params }: { params: { groupId: string } }
) {
  try {
    const decoded = await verifyRequestAuth(req);
    const group = await requireGroupMember(params.groupId, decoded.uid);
    const db = getAdminDb();
    const groupRef = db.collection("groups").doc(group.id);

    const remainingUids = group.memberUids.filter((id) => id !== decoded.uid);

    if (remainingUids.length === 0) {
      // Last member leaving: recursively delete group & subcollections cleanly
      await db.recursiveDelete(groupRef);
      return NextResponse.json({ left: true, groupDeleted: true });
    }

    const updates: Record<string, unknown> = {
      memberUids: FieldValue.arrayRemove(decoded.uid),
    };

    const batch = db.batch();
    // If admin is leaving while other members remain, transfer admin role to the first remaining member
    if (group.adminUid === decoded.uid) {
      const nextAdminUid = remainingUids[0];
      updates.adminUid = nextAdminUid;
      batch.update(groupRef.collection("members").doc(nextAdminUid), {
        role: "admin",
      });
    }

    batch.update(groupRef, updates);
    batch.delete(groupRef.collection("members").doc(decoded.uid));
    await batch.commit();

    return NextResponse.json({ left: true, groupDeleted: false });
  } catch (err) {
    return handleApiError(err);
  }
}
