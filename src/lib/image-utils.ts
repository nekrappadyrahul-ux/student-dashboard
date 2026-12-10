"use client";

import { getDownloadURL, getStorage, ref, uploadBytesResumable } from "firebase/storage";
import { getFirebaseApp } from "@/lib/firebase/client";
import type { PhotoType, QueuedPhotoUpload } from "@/types";

const DB_NAME = "tiffintrack_offline_db";
const STORE_NAME = "photo_queue";

function openQueueDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function enqueueOfflinePhoto(
  item: QueuedPhotoUpload
): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openQueueDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getOfflinePhotoQueue(): Promise<QueuedPhotoUpload[]> {
  if (typeof indexedDB === "undefined") return [];
  const db = await openQueueDb();
  const items = await new Promise<QueuedPhotoUpload[]>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readonly");
    const req = tx.objectStore(STORE_NAME).getAll();
    req.onsuccess = () => resolve((req.result as QueuedPhotoUpload[]) ?? []);
    req.onerror = () => reject(req.error);
  });
  db.close();
  return items;
}

export async function removeOfflinePhoto(id: string): Promise<void> {
  if (typeof indexedDB === "undefined") return;
  const db = await openQueueDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, "readwrite");
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

/**
 * Re-draws an image through an offscreen HTMLCanvasElement to guarantee all EXIF metadata
 * (including GPS location) is stripped, while producing a clean JPEG blob.
 */
async function stripExifViaCanvas(
  file: Blob,
  maxDimension: number,
  quality: number
): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    throw new Error("Could not create canvas context for image processing.");
  }
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();

  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas image encoding failed."));
      },
      "image/jpeg",
      quality
    );
  });
}

export async function compressAndStripImage(file: File | Blob): Promise<{
  mainBlob: Blob;
  thumbBlob: Blob;
}> {
  const { default: imageCompression } = await import("browser-image-compression");
  const compressed = await imageCompression(file as File, {
    maxSizeMB: 1.5,
    maxWidthOrHeight: 1600,
    initialQuality: 0.82,
    useWebWorker: true,
    fileType: "image/jpeg",
    preserveExif: false,
  });

  // Ensure EXIF location is strictly stripped and generate a crisp 420px thumbnail
  const mainBlob = await stripExifViaCanvas(compressed, 1600, 0.82);
  const thumbBlob = await stripExifViaCanvas(compressed, 420, 0.72);
  return { mainBlob, thumbBlob };
}

export async function validateVideoFile(file: File): Promise<void> {
  if (file.size > 20 * 1024 * 1024) {
    throw new Error("Video must be 20 MB or smaller.");
  }
  await new Promise<void>((resolve, reject) => {
    const video = document.createElement("video");
    video.preload = "metadata";
    const objectUrl = URL.createObjectURL(file);
    video.onloadedmetadata = () => {
      URL.revokeObjectURL(objectUrl);
      if (Number.isFinite(video.duration) && video.duration > 15.5) {
        reject(new Error("Video must be 15 seconds or shorter."));
      } else {
        resolve();
      }
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not read video file."));
    };
    video.src = objectUrl;
  });
}

export async function captureVideoThumbnail(file: File): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;
    const objectUrl = URL.createObjectURL(file);
    video.onloadeddata = () => {
      video.currentTime = Math.min(0.5, video.duration / 2 || 0);
    };
    video.onseeked = () => {
      const canvas = document.createElement("canvas");
      const scale = Math.min(1, 420 / Math.max(video.videoWidth || 420, video.videoHeight || 420));
      canvas.width = Math.max(1, Math.round((video.videoWidth || 420) * scale));
      canvas.height = Math.max(1, Math.round((video.videoHeight || 420) * scale));
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        URL.revokeObjectURL(objectUrl);
        reject(new Error("Failed to capture video thumbnail."));
        return;
      }
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(objectUrl);
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error("Thumbnail encode failed."))),
        "image/jpeg",
        0.75
      );
    };
    video.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Could not process video."));
    };
    video.src = objectUrl;
  });
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

export async function dataUrlToBlob(dataUrl: string): Promise<Blob> {
  const res = await fetch(dataUrl);
  return res.blob();
}

export async function uploadMediaToStorage(params: {
  groupId: string;
  uid: string;
  date: string;
  photoId: string;
  mainBlob: Blob;
  thumbBlob: Blob;
  mediaType: "image" | "video";
  contentType?: string;
  onProgress?: (pct: number) => void;
}): Promise<{
  storagePath: string;
  thumbPath: string;
  url: string;
  thumbUrl: string;
}> {
  const app = getFirebaseApp();
  if (!app) {
    throw new Error("Firebase Storage is not configured.");
  }
  const storage = getStorage(app);

  const [year, month] = params.date.split("-");
  const ext = params.mediaType === "video" ? "mp4" : "jpg";
  const storagePath = `groups/${params.groupId}/photos/${year}/${month}/${params.photoId}.${ext}`;
  const thumbPath = `groups/${params.groupId}/photos/${year}/${month}/${params.photoId}_thumb.jpg`;

  const mainRef = ref(storage, storagePath);
  const thumbRef = ref(storage, thumbPath);

  const mainTask = uploadBytesResumable(mainRef, params.mainBlob, {
    contentType:
      params.contentType ??
      (params.mediaType === "video" ? "video/mp4" : "image/jpeg"),
    customMetadata: { uid: params.uid },
  });

  await new Promise<void>((resolve, reject) => {
    mainTask.on(
      "state_changed",
      (snap) => {
        if (params.onProgress && snap.totalBytes > 0) {
          params.onProgress(
            Math.round((snap.bytesTransferred / snap.totalBytes) * 85)
          );
        }
      },
      (err) => reject(err),
      () => resolve()
    );
  });

  const thumbTask = uploadBytesResumable(thumbRef, params.thumbBlob, {
    contentType: "image/jpeg",
    customMetadata: { uid: params.uid },
  });

  await new Promise<void>((resolve, reject) => {
    thumbTask.on(
      "state_changed",
      undefined,
      (err) => reject(err),
      () => resolve()
    );
  });

  if (params.onProgress) params.onProgress(95);

  const [url, thumbUrl] = await Promise.all([
    getDownloadURL(mainRef),
    getDownloadURL(thumbRef),
  ]);

  if (params.onProgress) params.onProgress(100);

  return { storagePath, thumbPath, url, thumbUrl };
}

export function createPhotoId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  }
  return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export type { PhotoType };
