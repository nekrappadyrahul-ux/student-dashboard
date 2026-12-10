import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { handleApiError, verifyRequestAuth } from "@/lib/firebase/auth-verify";
import { generateInviteCode } from "@/lib/tiffin-logic";
import { createGroupSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = createGroupSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid input." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const nowIso = new Date().toISOString();

    // Ensure unique 6-character invite code
    let inviteCode = generateInviteCode();
    for (let attempt = 0; attempt < 5; attempt++) {
      const existing = await db
        .collection("groups")
        .where("inviteCode", "==", inviteCode)
        .limit(1)
        .get();
      if (existing.empty) break;
      inviteCode = generateInviteCode();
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

    const groupRef = db.collection("groups").doc();
    const groupDoc = {
      name: parsed.data.name,
      inviteCode,
      adminUid: decoded.uid,
      memberUids: [decoded.uid],
      savingPerTiffin: parsed.data.savingPerTiffin,
      cutoffTime: parsed.data.cutoffTime,
      createdAt: nowIso,
    };

    const batch = db.batch();
    batch.set(groupRef, groupDoc);
    batch.set(groupRef.collection("members").doc(decoded.uid), {
      uid: decoded.uid,
      displayName,
      photoURL,
      role: "admin",
      joinedAt: nowIso,
      currentStreak: 0,
      bestStreak: 0,
      totalSaved: 0,
    });
    await batch.commit();

    return NextResponse.json(
      { group: { id: groupRef.id, ...groupDoc } },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
