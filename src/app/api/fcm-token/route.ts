import { FieldValue } from "firebase-admin/firestore";
import { NextRequest, NextResponse } from "next/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { handleApiError, verifyRequestAuth } from "@/lib/firebase/auth-verify";
import { fcmTokenSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const decoded = await verifyRequestAuth(req);
    const body = await req.json();
    const parsed = fcmTokenSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid token." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    await db
      .collection("users")
      .doc(decoded.uid)
      .set(
        {
          fcmTokens: FieldValue.arrayUnion(parsed.data.token),
        },
        { merge: true }
      );

    return NextResponse.json({ saved: true });
  } catch (err) {
    return handleApiError(err);
  }
}
