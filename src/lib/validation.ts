import { z } from "zod";

export const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format.");

export const cutoffTimeSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Cutoff time must be HH:mm (24h).");

export const createGroupSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Group name must be at least 2 characters.")
    .max(48, "Group name must be under 48 characters."),
  savingPerTiffin: z
    .number()
    .finite()
    .min(1, "Saving amount must be at least ₹1.")
    .max(5000, "Saving amount cannot exceed ₹5,000."),
  cutoffTime: cutoffTimeSchema.default("10:00"),
});

export const joinGroupSchema = z.object({
  inviteCode: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z0-9]{6}$/, "Invite code must be 6 alphanumeric characters."),
});

export const updateGroupSchema = z.object({
  name: z.string().trim().min(2).max(48).optional(),
  savingPerTiffin: z.number().finite().min(1).max(5000).optional(),
  cutoffTime: cutoffTimeSchema.optional(),
  regenerateCode: z.boolean().optional(),
});

export const setEntrySchema = z.object({
  groupId: z.string().min(1),
  date: dateSchema,
  status: z.enum(["bringing", "not_bringing", "undecided"]),
  note: z.string().trim().max(120, "Note must be 120 characters or less.").optional().default(""),
  targetUid: z.string().min(1).optional(), // Admin override for another member
});

export const createPhotoSchema = z.object({
  groupId: z.string().min(1),
  photoId: z.string().min(1),
  date: dateSchema,
  type: z.enum(["food", "selfie", "outing"]),
  storagePath: z.string().min(1),
  thumbPath: z.string().optional(),
  thumbUrl: z.string().url(),
  url: z.string().url(),
  mediaType: z.enum(["image", "video"]).optional().default("image"),
  caption: z.string().trim().max(200).optional().default(""),
  emoji: z.string().trim().max(16).optional().default(""),
  outingId: z.string().min(1).optional(),
});

export const reactPhotoSchema = z.object({
  groupId: z.string().min(1),
  action: z.enum(["react", "favourite"]),
  emoji: z.enum(["❤️", "😋", "🔥", "😂"]).optional(),
});

export const commentPhotoSchema = z.object({
  groupId: z.string().min(1),
  text: z
    .string()
    .trim()
    .min(1, "Comment cannot be empty.")
    .max(240, "Comment cannot exceed 240 characters."),
});

export const createOutingSchema = z.object({
  groupId: z.string().min(1),
  outingId: z.string().min(1).optional(),
  date: dateSchema,
  place: z.string().trim().min(1, "Place name is required.").max(80),
  attendeeUids: z.array(z.string().min(1)).min(1, "Select at least one friend."),
  whatWeAte: z.string().trim().max(180).optional().default(""),
  totalSpent: z.number().finite().min(0).max(500000),
  splitPerPerson: z.number().finite().min(0).max(500000).optional(),
  mood: z.string().trim().max(16).optional().default("😋"),
  notes: z.string().trim().max(300).optional().default(""),
  photoIds: z.array(z.string()).max(6).optional().default([]),
});

export const updateOutingSchema = z.object({
  groupId: z.string().min(1),
  place: z.string().trim().min(1).max(80).optional(),
  attendeeUids: z.array(z.string().min(1)).min(1).optional(),
  whatWeAte: z.string().trim().max(180).optional(),
  totalSpent: z.number().finite().min(0).max(500000).optional(),
  splitPerPerson: z.number().finite().min(0).max(500000).optional(),
  mood: z.string().trim().max(16).optional(),
  notes: z.string().trim().max(300).optional(),
  photoIds: z.array(z.string()).max(6).optional(),
});

export const nudgeSchema = z.object({
  groupId: z.string().min(1),
  targetUid: z.string().min(1),
  date: dateSchema,
});

export const fcmTokenSchema = z.object({
  token: z.string().trim().min(10, "Invalid FCM token."),
});
