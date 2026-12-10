import { NextRequest, NextResponse } from "next/server";
import type { DecodedIdToken } from "firebase-admin/auth";
import { getAdminAuth, getAdminDb, isAdminConfigured } from "./admin";
import type { Group } from "@/types";

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export async function verifyRequestAuth(
  req: NextRequest
): Promise<DecodedIdToken> {
  if (!isAdminConfigured()) {
    throw new ApiError(
      500,
      "Server Firebase Admin credentials are not configured in .env.local."
    );
  }
  const authHeader = req.headers.get("authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw new ApiError(401, "Missing or invalid Authorization header.");
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new ApiError(401, "Empty Firebase ID token.");
  }

  try {
    return await getAdminAuth().verifyIdToken(token);
  } catch {
    throw new ApiError(401, "Invalid or expired Firebase ID token.");
  }
}

export async function requireGroupMember(
  groupId: string,
  uid: string
): Promise<Group> {
  const db = getAdminDb();
  const snap = await db.collection("groups").doc(groupId).get();
  if (!snap.exists) {
    throw new ApiError(404, "Group not found.");
  }
  const data = snap.data() as Omit<Group, "id">;
  if (!Array.isArray(data.memberUids) || !data.memberUids.includes(uid)) {
    throw new ApiError(403, "You do not belong to this group.");
  }
  return { id: snap.id, ...data };
}

export async function requireGroupAdmin(
  groupId: string,
  uid: string
): Promise<Group> {
  const group = await requireGroupMember(groupId, uid);
  if (group.adminUid !== uid) {
    throw new ApiError(403, "Only the group admin can perform this action.");
  }
  return group;
}

export function handleApiError(err: unknown): NextResponse {
  if (err instanceof ApiError) {
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
  const message =
    err instanceof Error ? err.message : "An unexpected server error occurred.";
  return NextResponse.json({ error: message }, { status: 500 });
}
