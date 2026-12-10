import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import {
  handleApiError,
  requireGroupAdmin,
  verifyRequestAuth,
} from "@/lib/firebase/auth-verify";
import { generateInviteCode } from "@/lib/tiffin-logic";
import { updateGroupSchema } from "@/lib/validation";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { groupId: string } }
) {
  try {
    const decoded = await verifyRequestAuth(req);
    const group = await requireGroupAdmin(params.groupId, decoded.uid);
    const body = await req.json();
    const parsed = updateGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid settings." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const updates: Record<string, unknown> = {};
    if (parsed.data.name !== undefined) updates.name = parsed.data.name;
    if (parsed.data.savingPerTiffin !== undefined) {
      updates.savingPerTiffin = parsed.data.savingPerTiffin;
    }
    if (parsed.data.cutoffTime !== undefined) {
      updates.cutoffTime = parsed.data.cutoffTime;
    }
    if (parsed.data.regenerateCode) {
      let code = generateInviteCode();
      for (let i = 0; i < 5; i++) {
        const existing = await db
          .collection("groups")
          .where("inviteCode", "==", code)
          .limit(1)
          .get();
        if (existing.empty) break;
        code = generateInviteCode();
      }
      updates.inviteCode = code;
    }

    if (Object.keys(updates).length > 0) {
      await db.collection("groups").doc(group.id).update(updates);
    }

    return NextResponse.json({
      group: { ...group, ...updates },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
