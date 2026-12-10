"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Camera,
  Check,
  ImagePlus,
  RefreshCw,
  RotateCcw,
  Sparkles,
  SwitchCamera,
  WifiOff,
  X,
} from "lucide-react";
import { useAuth } from "@/components/providers/AuthProvider";
import { useGroup } from "@/components/providers/GroupProvider";
import { useToast } from "@/components/providers/ToastProvider";
import { BottomSheet } from "@/components/ui/BottomSheet";
import { apiFetch } from "@/lib/api-client";
import {
  blobToDataUrl,
  captureVideoThumbnail,
  compressAndStripImage,
  createPhotoId,
  enqueueOfflinePhoto,
  uploadMediaToStorage,
  validateVideoFile,
} from "@/lib/image-utils";
import { soundFX, triggerHaptic } from "@/lib/sound";
import type { PhotoType, TiffinPhoto } from "@/types";

interface CameraUploadSheetProps {
  open: boolean;
  onClose: () => void;
  date: string;
  defaultType?: PhotoType;
  outingId?: string;
  replacePhotoId?: string;
  onUploaded?: (photo: TiffinPhoto) => void;
}

const QUICK_EMOJIS = ["🍱", "😋", "🌶️", "🥘", "🫓", "🔥"];

export function CameraUploadSheet({
  open,
  onClose,
  date,
  defaultType = "food",
  outingId,
  replacePhotoId,
  onUploaded,
}: CameraUploadSheetProps) {
  const { user } = useAuth();
  const { activeGroup, isOnline, syncOfflineUploads, notifyMemoryUploaded } =
    useGroup();
  const { showToast } = useToast();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);
  const nativeCaptureRef = useRef<HTMLInputElement | null>(null);

  const [mode, setMode] = useState<"choose" | "camera" | "preview">("choose");
  const [facingMode, setFacingMode] = useState<"environment" | "user">(
    "environment"
  );
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [shutterFlash, setShutterFlash] = useState(false);

  const [photoType, setPhotoType] = useState<PhotoType>(defaultType);
  const [caption, setCaption] = useState("");
  const [emoji, setEmoji] = useState("🍱");

  const [selectedFile, setSelectedFile] = useState<Blob | File | null>(null);
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  }, []);

  const resetAll = useCallback(() => {
    stopCamera();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setMode("choose");
    setCameraError(null);
    setSelectedFile(null);
    setPreviewUrl(null);
    setCaption("");
    setEmoji("🍱");
    setPhotoType(defaultType);
    setUploading(false);
    setProgress(0);
    setUploadError(null);
  }, [stopCamera, previewUrl, defaultType]);

  useEffect(() => {
    if (!open) {
      resetAll();
    }
  }, [open, resetAll]);

  const startCamera = useCallback(
    async (facing: "environment" | "user") => {
      stopCamera();
      setCameraError(null);
      if (
        typeof navigator === "undefined" ||
        !navigator.mediaDevices?.getUserMedia
      ) {
        setCameraError(
          "In-app camera is not supported here. Use 'Take with Device Camera' or 'Upload from Gallery'."
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing }, width: { ideal: 1280 } },
          audio: false,
        });
        streamRef.current = stream;
        setMode("camera");
        setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
          }
        }, 50);
      } catch (err) {
        const name = (err as { name?: string })?.name;
        if (name === "NotAllowedError" || name === "PermissionDeniedError") {
          setCameraError(
            "Camera permission was denied. You can still upload a photo or short video from your gallery!"
          );
        } else {
          setCameraError(
            "Could not access camera. Please choose a photo from your gallery."
          );
        }
      }
    },
    [stopCamera]
  );

  const captureFromVideo = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;

    soundFX.playShutter();
    triggerHaptic(15);
    setShutterFlash(true);
    setTimeout(() => setShutterFlash(false), 180);

    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        stopCamera();
        const url = URL.createObjectURL(blob);
        setSelectedFile(blob);
        setMediaType("image");
        setPreviewUrl(url);
        setMode("preview");
      },
      "image/jpeg",
      0.92
    );
  }, [facingMode, stopCamera]);

  const handleFileChosen = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const isVideo = file.type.startsWith("video/");
    const isImage = file.type.startsWith("image/");
    if (!isImage && !isVideo) {
      showToast("Please select an image or video file.", "error");
      return;
    }

    if (isImage && file.size > 25 * 1024 * 1024) {
      showToast("Image file is too large (max 25 MB before compression).", "error");
      return;
    }

    if (isVideo) {
      try {
        await validateVideoFile(file);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "Invalid video file.",
          "error"
        );
        return;
      }
    }

    stopCamera();
    const url = URL.createObjectURL(file);
    setSelectedFile(file);
    setMediaType(isVideo ? "video" : "image");
    setPreviewUrl(url);
    setMode("preview");
  };

  const handleUpload = async () => {
    if (!selectedFile || !user || !activeGroup) return;
    setUploading(true);
    setUploadError(null);
    setProgress(8);

    try {
      let mainBlob: Blob;
      let thumbBlob: Blob;

      if (mediaType === "image") {
        const processed = await compressAndStripImage(selectedFile);
        mainBlob = processed.mainBlob;
        thumbBlob = processed.thumbBlob;
      } else {
        mainBlob = selectedFile;
        thumbBlob = await captureVideoThumbnail(selectedFile as File);
      }

      setProgress(22);
      const photoId = createPhotoId();

      // Offline queueing if disconnected
      if (!isOnline) {
        const [dataUrl, thumbDataUrl] = await Promise.all([
          blobToDataUrl(mainBlob),
          blobToDataUrl(thumbBlob),
        ]);
        await enqueueOfflinePhoto({
          id: photoId,
          groupId: activeGroup.id,
          date,
          type: outingId ? "outing" : photoType,
          caption: caption.trim(),
          emoji,
          outingId,
          mediaType,
          dataUrl,
          thumbDataUrl,
          createdAt: new Date().toISOString(),
        });
        await syncOfflineUploads();
        showToast(
          "You're offline! Photo queued and will upload automatically when back online.",
          "info"
        );
        onClose();
        return;
      }

      const uploaded = await uploadMediaToStorage({
        groupId: activeGroup.id,
        uid: user.uid,
        date,
        photoId,
        mainBlob,
        thumbBlob,
        mediaType,
        contentType:
          mediaType === "video"
            ? (selectedFile as File).type || "video/mp4"
            : "image/jpeg",
        onProgress: (pct) => setProgress(Math.max(22, pct)),
      });

      const res = await apiFetch<{ photo: TiffinPhoto }>("/api/photos", {
        method: "POST",
        body: {
          groupId: activeGroup.id,
          photoId,
          date,
          type: outingId ? "outing" : photoType,
          storagePath: uploaded.storagePath,
          thumbPath: uploaded.thumbPath,
          thumbUrl: uploaded.thumbUrl,
          url: uploaded.url,
          mediaType,
          caption: caption.trim(),
          emoji,
          ...(outingId ? { outingId } : {}),
        },
      });

      if (replacePhotoId) {
        await apiFetch(
          `/api/photos/${replacePhotoId}?groupId=${encodeURIComponent(
            activeGroup.id
          )}`,
          { method: "DELETE" }
        ).catch(() => undefined);
      }

      soundFX.playPop();
      triggerHaptic([12, 24, 12]);
      notifyMemoryUploaded(uploaded.thumbUrl || uploaded.url);
      showToast("Memory uploaded! 📸", "success");
      onUploaded?.(res.photo);
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Upload failed. Please retry.";
      setUploadError(msg);
      showToast(msg, "error");
    } finally {
      setUploading(false);
    }
  };

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (progress / 100) * circumference;

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={replacePhotoId ? "Replace Photo" : "Add Tiffin Memory 📸"}
      subtitle="Compressed on-device · Location EXIF stripped for privacy"
    >
      <input
        ref={galleryInputRef}
        type="file"
        accept="image/*,video/*"
        className="hidden"
        onChange={handleFileChosen}
      />
      <input
        ref={nativeCaptureRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileChosen}
      />

      {cameraError && (
        <div className="mb-4 rounded-2xl border border-amber-300 bg-amber-50 p-3 text-xs font-medium text-amber-900 dark:border-amber-700 dark:bg-amber-950/60 dark:text-amber-200">
          {cameraError}
        </div>
      )}

      {mode === "choose" && (
        <div className="space-y-3">
          {!outingId && (
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-stone-500 dark:text-stone-400">
                Photo Type
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    { id: "food", label: "🍛 Food Photo" },
                    { id: "selfie", label: "🤳 Selfie with Tiffin" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPhotoType(item.id)}
                    className={`rounded-2xl border py-2.5 text-xs font-bold transition ${
                      photoType === item.id
                        ? "border-saffron-500 bg-saffron-50 text-saffron-700 dark:bg-saffron-950/60 dark:text-amber-300"
                        : "border-stone-200 bg-white text-stone-600 dark:border-stone-800 dark:bg-stone-900 dark:text-stone-300"
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => void startCamera(facingMode)}
            className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 px-4 py-3.5 font-display text-sm font-bold text-white shadow-glow transition active:scale-[0.97]"
          >
            <Camera className="h-5 w-5" />
            Take Photo (In-App Camera)
          </button>

          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => nativeCaptureRef.current?.click()}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-amber-900/15 bg-white px-3 py-3 text-xs font-bold text-stone-700 transition active:scale-[0.97] dark:border-amber-200/15 dark:bg-stone-900 dark:text-stone-200"
            >
              <Camera className="h-4 w-4 text-saffron-500" />
              Device Camera
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="flex min-h-[52px] items-center justify-center gap-2 rounded-2xl border border-amber-900/15 bg-white px-3 py-3 text-xs font-bold text-stone-700 transition active:scale-[0.97] dark:border-amber-200/15 dark:bg-stone-900 dark:text-stone-200"
            >
              <ImagePlus className="h-4 w-4 text-coriander-600" />
              Gallery / Video (≤15s)
            </button>
          </div>
        </div>
      )}

      {mode === "camera" && (
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-3xl bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`aspect-[4/5] w-full object-cover ${
                facingMode === "user" ? "-scale-x-100" : ""
              }`}
            />
            <AnimatePresence>
              {shutterFlash && (
                <motion.div
                  initial={{ opacity: 0.9 }}
                  animate={{ opacity: 0 }}
                  exit={{ opacity: 0 }}
                  className="pointer-events-none absolute inset-0 bg-white"
                />
              )}
            </AnimatePresence>

            <div className="absolute inset-x-0 bottom-4 flex items-center justify-around px-6">
              <button
                type="button"
                onClick={() => {
                  stopCamera();
                  setMode("choose");
                }}
                aria-label="Cancel camera"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md"
              >
                <X className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={captureFromVideo}
                aria-label="Capture photo"
                className="flex h-16 w-16 items-center justify-center rounded-full border-4 border-white bg-saffron-500 shadow-lg transition active:scale-90"
              >
                <span className="h-12 w-12 rounded-full bg-white/25" />
              </button>

              <button
                type="button"
                onClick={() => {
                  const next =
                    facingMode === "environment" ? "user" : "environment";
                  setFacingMode(next);
                  void startCamera(next);
                }}
                aria-label="Switch front or back camera"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-md"
              >
                <SwitchCamera className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>
      )}

      {mode === "preview" && previewUrl && (
        <div className="space-y-4">
          <div className="relative overflow-hidden rounded-3xl border border-amber-900/10 bg-stone-100 dark:bg-stone-900">
            {mediaType === "video" ? (
              <video
                src={previewUrl}
                controls
                playsInline
                className="max-h-72 w-full object-contain"
              />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={previewUrl}
                alt="Selected preview"
                className="max-h-72 w-full object-cover"
              />
            )}

            {uploading && (
              <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/55 backdrop-blur-sm">
                <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
                  <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    fill="none"
                    stroke="rgba(255,255,255,0.25)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="32"
                    cy="32"
                    r={radius}
                    fill="none"
                    stroke="#F97316"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={circumference}
                    strokeDashoffset={strokeDashoffset}
                  />
                </svg>
                <p className="mt-2 text-xs font-bold text-white">
                  {progress}%
                </p>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {QUICK_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-lg transition ${
                  emoji === em
                    ? "bg-saffron-500/20 ring-2 ring-saffron-500"
                    : "bg-stone-100 dark:bg-stone-800"
                }`}
              >
                {em}
              </button>
            ))}
          </div>

          <input
            type="text"
            value={caption}
            onChange={(e) => setCaption(e.target.value)}
            maxLength={200}
            placeholder="Add a caption (e.g. Mom's special paneer butter masala)"
            className="w-full rounded-2xl border border-amber-900/15 bg-white px-4 py-3 text-sm outline-none focus:border-saffron-500 dark:border-amber-200/15 dark:bg-stone-900"
          />

          {uploadError && (
            <div className="flex items-center justify-between gap-2 rounded-2xl bg-red-50 p-3 text-xs text-red-700 dark:bg-red-950/60 dark:text-red-200">
              <span>{uploadError}</span>
              <button
                type="button"
                onClick={handleUpload}
                className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-red-600 px-2.5 py-1 font-bold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Retry
              </button>
            </div>
          )}

          <div className="flex gap-2.5">
            <button
              type="button"
              disabled={uploading}
              onClick={() => setMode("choose")}
              className="flex min-h-[52px] items-center justify-center gap-1.5 rounded-2xl border border-stone-200 px-4 text-sm font-bold text-stone-600 transition active:scale-[0.97] disabled:opacity-50 dark:border-stone-700 dark:text-stone-300"
            >
              <RotateCcw className="h-4 w-4" />
              Retake
            </button>
            <button
              type="button"
              disabled={uploading}
              onClick={handleUpload}
              className="flex min-h-[52px] flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-saffron-500 to-turmeric-500 px-5 font-display text-sm font-bold text-white shadow-glow transition active:scale-[0.97] disabled:opacity-60"
            >
              {!isOnline ? (
                <>
                  <WifiOff className="h-4 w-4" />
                  Queue Offline
                </>
              ) : uploading ? (
                <>
                  <Sparkles className="h-4 w-4 animate-spin" />
                  Uploading...
                </>
              ) : (
                <>
                  <Check className="h-4 w-4" />
                  Save Memory
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </BottomSheet>
  );
}
