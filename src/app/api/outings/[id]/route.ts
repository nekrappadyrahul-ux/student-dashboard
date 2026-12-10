import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupMember,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { updateOutingSchema } from "@/lib/validation";
import type { Outing } from "@/types";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = updateOutingSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid outing update." },
        { status: 400 }
      );
    }

    const { groupId, ...fields } = parsed.data;
    const group = await requireGroupMember(groupId, decoded.uid);
    const db = getAdminDb();
    const outingRef = db
      .collection("groups")
      .doc(groupId)
      .collection("outings")
      .doc(params.id);

    const snap = await outingRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Outing not found." }, { status: 404 });
    }

    const existing = snap.data() as Omit<Outing, "id">;
    if (existing.createdBy !== decoded.uid && group.adminUid !== decoded.uid) {
      return NextResponse.json(
        { error: "Only the outing creator or group admin can edit this outing." },
        { status: 403 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (fields.place !== undefined) updates.place = fields.place;
    if (fields.attendeeUids !== undefined) {
      updates.attendeeUids = fields.attendeeUids.filter((id) =>
        group.memberUids.includes(id)
      );
    }
    if (fields.whatWeAte !== undefined) updates.whatWeAte = fields.whatWeAte;
    if (fields.totalSpent !== undefined) updates.totalSpent = fields.totalSpent;
    if (fields.splitPerPerson !== undefined) {
      updates.splitPerPerson = fields.splitPerPerson;
    }
    if (fields.mood !== undefined) updates.mood = fields.mood;
    if (fields.notes !== undefined) updates.notes = fields.notes;
    if (fields.photoIds !== undefined) updates.photoIds = fields.photoIds;

    if (Object.keys(updates).length > 0) {
      await outingRef.update(updates);
    }

    return NextResponse.json({
      outing: { id: snap.id, ...existing, ...updates },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
