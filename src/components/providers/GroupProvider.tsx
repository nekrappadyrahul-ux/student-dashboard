"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  getFirebaseMessagingSafe,
  isFirebaseConfigured,
} from "@/lib/firebase/client";
import { apiFetch } from "@/lib/api-client";
import type {
  AppNotification,
  Group,
  GroupMember,
  Outing,
  TiffinEntry,
  TiffinPhoto,
} from "@/types";
import { useAuth } from "./AuthProvider";
import { useToast } from "./ToastProvider";

export interface NudgeRecord {
  id: string;
  targetUid: string;
  nudgerUid: string;
  date: string;
  createdAt: string;
}

interface GroupContextValue {
  groups: Group[];
  activeGroup: Group | null;
  setActiveGroupId: (groupId: string) => void;
  members: GroupMember[];
  entries: TiffinEntry[];
  photos: TiffinPhoto[];
  outings: Outing[];
  notifications: AppNotification[];
  nudges: NudgeRecord[];
  unreadCount: number;
  loadingGroups: boolean;
  loadingDetails: boolean;
  isOnline: boolean;
  queuedUploadsCount: number;
  pushPermission: NotificationPermission | "unsupported";
  requestPushPermission: () => Promise<void>;
  syncOfflineUploads: () => Promise<void>;
  lastUploadedMemory: { thumbUrl: string; ts: number } | null;
  newMemoriesBadgeCount: number;
  notifyMemoryUploaded: (thumbUrl: string) => void;
  clearMemoriesBadge: () => void;
}

const GroupContext = createContext<GroupContextValue | undefined>(undefined);

export function GroupProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();

  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroupId, setActiveGroupIdState] = useState<string | null>(null);
  const [members, setMembers] = useState<GroupMember[]>([]);
  const [entries, setEntries] = useState<TiffinEntry[]>([]);
  const [photos, setPhotos] = useState<TiffinPhoto[]>([]);
  const [outings, setOutings] = useState<Outing[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [nudges, setNudges] = useState<NudgeRecord[]>([]);

  const [loadingGroups, setLoadingGroups] = useState<boolean>(isFirebaseConfigured);
  const [loadingDetails, setLoadingDetails] = useState<boolean>(false);
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [queuedUploadsCount, setQueuedUploadsCount] = useState<number>(0);
  const [pushPermission, setPushPermission] = useState<
    NotificationPermission | "unsupported"
  >("default");
  const [lastUploadedMemory, setLastUploadedMemory] = useState<{
    thumbUrl: string;
    ts: number;
  } | null>(null);
  const [newMemoriesBadgeCount, setNewMemoriesBadgeCount] = useState<number>(0);

  const notifyMemoryUploaded = useCallback((thumbUrl: string) => {
    setLastUploadedMemory({ thumbUrl, ts: Date.now() });
    setNewMemoriesBadgeCount((c) => c + 1);
  }, []);

  const clearMemoriesBadge = useCallback(() => {
    setNewMemoriesBadgeCount(0);
  }, []);

  // Track online/offline state
  useEffect(() => {
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);

    if ("Notification" in window) {
      setPushPermission(Notification.permission);
    } else {
      setPushPermission("unsupported");
    }

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  // Load saved activeGroupId
  useEffect(() => {
    try {
      const saved = localStorage.getItem("tiffintrack_active_group");
      if (saved) setActiveGroupIdState(saved);
    } catch {
      // Ignore
    }
  }, []);

  const setActiveGroupId = useCallback((groupId: string) => {
    setActiveGroupIdState(groupId);
    try {
      localStorage.setItem("tiffintrack_active_group", groupId);
    } catch {
      // Ignore
    }
  }, []);

  // Realtime subscription to user's groups
  useEffect(() => {
    if (!user || !isFirebaseConfigured) {
      setGroups([]);
      setLoadingGroups(false);
      return;
    }

    setLoadingGroups(true);
    let cancelled = false;
    let unsub: (() => void) | undefined;

    void Promise.all([
      import("@/lib/firebase/db-client"),
      import("firebase/firestore"),
    ]).then(([{ getFirebaseDb }, { collection, onSnapshot, query, where }]) => {
      if (cancelled) return;
      const db = getFirebaseDb();
      if (!db) {
        setLoadingGroups(false);
        return;
      }
      const q = query(
        collection(db, "groups"),
        where("memberUids", "array-contains", user.uid)
      );

      unsub = onSnapshot(
        q,
        (snap) => {
          const list: Group[] = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<Group, "id">),
          }));
          list.sort((a, b) => a.createdAt.localeCompare(b.createdAt));
          setGroups(list);
          setLoadingGroups(false);
        },
        () => {
          setLoadingGroups(false);
        }
      );
    });

    return () => {
      cancelled = true;
      unsub?.();
    };
  }, [user]);

  const activeGroup = useMemo(() => {
    if (groups.length === 0) return null;
    const found = groups.find((g) => g.id === activeGroupId);
    return found ?? groups[0];
  }, [groups, activeGroupId]);

  // Realtime subscriptions to activeGroup subcollections
  useEffect(() => {
    if (!user || !isFirebaseConfigured || !activeGroup) {
      setMembers([]);
      setEntries([]);
      setPhotos([]);
      setOutings([]);
      setNotifications([]);
      setNudges([]);
      return;
    }

    setLoadingDetails(true);
    const gid = activeGroup.id;
    let cancelled = false;
    let unsubs: Array<() => void> = [];

    void Promise.all([
      import("@/lib/firebase/db-client"),
      import("firebase/firestore"),
    ]).then(([{ getFirebaseDb }, { collection, onSnapshot, orderBy, query }]) => {
      if (cancelled) return;
      const db = getFirebaseDb();
      if (!db) return;

      const unsubMembers = onSnapshot(
        collection(db, "groups", gid, "members"),
        (snap) => {
          const list: GroupMember[] = snap.docs.map((d) => ({
            uid: d.id,
            ...(d.data() as Omit<GroupMember, "uid">),
          }));
          list.sort((a, b) => a.displayName.localeCompare(b.displayName));
          setMembers(list);
          setLoadingDetails(false);
        }
      );

      const unsubEntries = onSnapshot(
        collection(db, "groups", gid, "entries"),
        (snap) => {
          setEntries(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TiffinEntry, "id">),
            }))
          );
        }
      );

      const unsubPhotos = onSnapshot(
        query(
          collection(db, "groups", gid, "photos"),
          orderBy("createdAt", "desc")
        ),
        (snap) => {
          setPhotos(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<TiffinPhoto, "id">),
            }))
          );
        }
      );

      const unsubOutings = onSnapshot(
        query(collection(db, "groups", gid, "outings"), orderBy("date", "desc")),
        (snap) => {
          setOutings(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<Outing, "id">),
            }))
          );
        }
      );

      const unsubNotifs = onSnapshot(
        query(
          collection(db, "groups", gid, "notifications"),
          orderBy("createdAt", "desc")
        ),
        (snap) => {
          setNotifications(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<AppNotification, "id">),
            }))
          );
        }
      );

      const unsubNudges = onSnapshot(
        collection(db, "groups", gid, "nudges"),
        (snap) => {
          setNudges(
            snap.docs.map((d) => ({
              id: d.id,
              ...(d.data() as Omit<NudgeRecord, "id">),
            }))
          );
        }
      );

      unsubs = [
        unsubMembers,
        unsubEntries,
        unsubPhotos,
        unsubOutings,
        unsubNotifs,
        unsubNudges,
      ];
    });

    return () => {
      cancelled = true;
      unsubs.forEach((fn) => fn());
    };
  }, [user, activeGroup]);

  // Foreground FCM listener
  useEffect(() => {
    if (!user) return;
    let cleanup: (() => void) | undefined;
    let cancelled = false;

    void getFirebaseMessagingSafe().then(async (messaging) => {
      if (!messaging || cancelled) return;
      const { onMessage } = await import("firebase/messaging");
      if (cancelled) return;
      cleanup = onMessage(messaging, (payload) => {
        const body = payload.notification?.body;
        if (body) {
          showToast(body, "info");
        }
      });
    });

    return () => {
      cancelled = true;
      if (cleanup) cleanup();
    };
  }, [user, showToast]);

  const registerFcmToken = useCallback(async () => {
    const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
    if (!vapidKey || typeof window === "undefined") return;
    const messaging = await getFirebaseMessagingSafe();
    if (!messaging) return;

    try {
      const { getToken } = await import("firebase/messaging");
      const registration = await navigator.serviceWorker?.getRegistration();
      const token = await getToken(messaging, {
        vapidKey,
        ...(registration ? { serviceWorkerRegistration: registration } : {}),
      });
      if (token) {
        await apiFetch("/api/fcm-token", {
          method: "POST",
          body: { token },
        });
      }
    } catch {
      // Gracefully ignore if browser blocks push service
    }
  }, []);

  // Automatically sync token if permission was already granted
  useEffect(() => {
    if (user && pushPermission === "granted") {
      void registerFcmToken();
    }
  }, [user, pushPermission, registerFcmToken]);

  const requestPushPermission = useCallback(async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPushPermission("unsupported");
      showToast(
        "Push notifications are not supported in this browser. You'll still see in-app alerts!",
        "info"
      );
      return;
    }

    try {
      const result = await Notification.requestPermission();
      setPushPermission(result);
      if (result === "granted") {
        await registerFcmToken();
        showToast("Push notifications enabled! 🔔", "success");
      } else {
        showToast(
          "Push permission denied. No worries—in-app notifications are still active!",
          "info"
        );
      }
    } catch {
      showToast("Could not request notification permission.", "error");
    }
  }, [registerFcmToken, showToast]);

  const syncOfflineUploads = useCallback(async () => {
    if (!user || !isOnline) return;
    const {
      dataUrlToBlob,
      getOfflinePhotoQueue,
      removeOfflinePhoto,
      uploadMediaToStorage,
    } = await import("@/lib/image-utils");
    const queue = await getOfflinePhotoQueue();
    setQueuedUploadsCount(queue.length);
    if (queue.length === 0) return;

    let syncedCount = 0;
    for (const item of queue) {
      try {
        const [mainBlob, thumbBlob] = await Promise.all([
          dataUrlToBlob(item.dataUrl),
          dataUrlToBlob(item.thumbDataUrl),
        ]);
        const uploaded = await uploadMediaToStorage({
          groupId: item.groupId,
          uid: user.uid,
          date: item.date,
          photoId: item.id,
          mainBlob,
          thumbBlob,
          mediaType: item.mediaType,
        });
        await apiFetch("/api/photos", {
          method: "POST",
          body: {
            groupId: item.groupId,
            photoId: item.id,
            date: item.date,
            type: item.type,
            storagePath: uploaded.storagePath,
            thumbPath: uploaded.thumbPath,
            thumbUrl: uploaded.thumbUrl,
            url: uploaded.url,
            mediaType: item.mediaType,
            caption: item.caption,
            emoji: item.emoji,
            outingId: item.outingId,
          },
        });
        await removeOfflinePhoto(item.id);
        syncedCount += 1;
      } catch {
        // Keep in queue for next retry
      }
    }

    const remaining = await getOfflinePhotoQueue();
    setQueuedUploadsCount(remaining.length);
    if (syncedCount > 0) {
      showToast(
        `Uploaded ${syncedCount} queued photo${syncedCount > 1 ? "s" : ""} 📸`,
        "success"
      );
    }
  }, [user, isOnline, showToast]);

  useEffect(() => {
    if (!user) return;
    void import("@/lib/image-utils")
      .then(({ getOfflinePhotoQueue }) => getOfflinePhotoQueue())
      .then((q) => setQueuedUploadsCount(q.length));
    if (isOnline) {
      void syncOfflineUploads();
    }
  }, [user, isOnline, syncOfflineUploads]);

  const unreadCount = useMemo(() => {
    if (!user) return 0;
    return notifications.filter((n) => !(n.readBy ?? []).includes(user.uid))
      .length;
  }, [notifications, user]);

  return (
    <GroupContext.Provider
      value={{
        groups,
        activeGroup,
        setActiveGroupId,
        members,
        entries,
        photos,
        outings,
        notifications,
        nudges,
        unreadCount,
        loadingGroups,
        loadingDetails,
        isOnline,
        queuedUploadsCount,
        pushPermission,
        requestPushPermission,
        syncOfflineUploads,
        lastUploadedMemory,
        newMemoriesBadgeCount,
        notifyMemoryUploaded,
        clearMemoriesBadge,
      }}
    >
      {children}
    </GroupContext.Provider>
  );
}

export function useGroup(): GroupContextValue {
  const ctx = useContext(GroupContext);
  if (!ctx) throw new Error("useGroup must be used within GroupProvider");
  return ctx;
}
