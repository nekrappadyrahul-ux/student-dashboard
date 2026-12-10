import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, getAdminMessaging } from "./firebase/admin";
import type { NotificationType } from "@/types";

interface SendGroupNotificationInput {
  groupId: string;
  groupName: string;
  type: NotificationType;
  message: string;
  actorUid: string;
  recipientUids: string[];
  targetUid?: string;
  date?: string;
  photoId?: string;
  outingId?: string;
  link?: string;
}

/**
 * Creates an in-app notification document under groups/{groupId}/notifications
 * and dispatches FCM web push messages to all recipient users' registered tokens.
 */
export async function sendGroupNotification({
  groupId,
  groupName,
  type,
  message,
  actorUid,
  recipientUids,
  targetUid,
  date,
  photoId,
  outingId,
  link = "/",
}: SendGroupNotificationInput): Promise<void> {
  const db = getAdminDb();
  const nowIso = new Date().toISOString();

  // Always write the in-app notification so members see it even if push is denied
  const notifRef = db
    .collection("groups")
    .doc(groupId)
    .collection("notifications")
    .doc();

  await notifRef.set({
    type,
    message,
    actorUid,
    ...(targetUid ? { targetUid } : {}),
    ...(date ? { date } : {}),
    ...(photoId ? { photoId } : {}),
    ...(outingId ? { outingId } : {}),
    createdAt: nowIso,
    readBy: [actorUid],
  });

  if (recipientUids.length === 0) return;

  // Fetch recipient tokens in batches of 10 (Firestore `in` query limit is 30, safe at 10)
  const uniqueRecipients = Array.from(new Set(recipientUids));
  const tokenToUid = new Map<string, string>();

  for (let i = 0; i < uniqueRecipients.length; i += 10) {
    const chunk = uniqueRecipients.slice(i, i + 10);
    const snap = await db
      .collection("users")
      .where("__name__", "in", chunk)
      .get();

    for (const doc of snap.docs) {
      const tokens = doc.get("fcmTokens");
      if (Array.isArray(tokens)) {
        for (const t of tokens) {
          if (typeof t === "string" && t.length > 0) {
            tokenToUid.set(t, doc.id);
          }
        }
      }
    }
  }

  const allTokens = Array.from(tokenToUid.keys());
  if (allTokens.length === 0) return;

  try {
    const messaging = getAdminMessaging();
    const response = await messaging.sendEachForMulticast({
      tokens: allTokens,
      notification: {
        title: `TiffinTrack · ${groupName}`,
        body: message,
      },
      data: {
        groupId,
        type,
        link,
      },
      webpush: {
        fcmOptions: {
          link,
        },
        notification: {
          icon: "/icons/icon-192x192.png",
          badge: "/icons/icon-192x192.png",
        },
      },
    });

    // Clean up invalid/expired tokens
    const cleanupPromises: Promise<unknown>[] = [];
    response.responses.forEach((res, idx) => {
      if (!res.success && res.error) {
        const code = res.error.code;
        if (
          code === "messaging/registration-token-not-registered" ||
          code === "messaging/invalid-registration-token"
        ) {
          const badToken = allTokens[idx];
          const ownerUid = tokenToUid.get(badToken);
          if (ownerUid) {
            cleanupPromises.push(
              db
                .collection("users")
                .doc(ownerUid)
                .update({
                  fcmTokens: FieldValue.arrayRemove(badToken),
                })
                .catch(() => undefined)
            );
          }
        }
      }
    });
    if (cleanupPromises.length > 0) {
      await Promise.all(cleanupPromises);
    }
  } catch {
    // Push failure should never break the primary API request; in-app notification is already stored
  }
}
