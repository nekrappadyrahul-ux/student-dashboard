export type TiffinStatus = "bringing" | "not_bringing" | "undecided";

export type PhotoType = "food" | "selfie" | "outing";

export type ReactionEmoji = "❤️" | "😋" | "🔥" | "😂";

export interface UserProfile {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  fcmTokens: string[];
  createdAt: string;
}

export interface Group {
  id: string;
  name: string;
  inviteCode: string;
  adminUid: string;
  memberUids: string[];
  savingPerTiffin: number;
  cutoffTime: string; // "HH:mm" 24-hour IST format, e.g. "10:00"
  createdAt: string;
}

export interface GroupMember {
  uid: string;
  displayName: string;
  photoURL: string;
  role: "admin" | "member";
  joinedAt: string;
  currentStreak: number;
  bestStreak: number;
  totalSaved: number;
}

export interface TiffinEntry {
  id: string; // YYYY-MM-DD_uid
  uid: string;
  date: string; // YYYY-MM-DD in Asia/Kolkata
  status: TiffinStatus;
  note: string;
  amountSaved: number;
  photoIds: string[];
  updatedAt: string;
  updatedBy?: string;
}

export interface TiffinPhoto {
  id: string;
  uid: string;
  date: string; // YYYY-MM-DD
  type: PhotoType;
  storagePath: string;
  thumbPath?: string;
  thumbUrl: string;
  url: string;
  mediaType?: "image" | "video";
  caption: string;
  emoji?: string;
  outingId?: string;
  favouritedBy: string[];
  reactions: Record<string, string[]>; // emoji -> array of uids
  createdAt: string;
}

export interface PhotoComment {
  id: string;
  uid: string;
  displayName?: string;
  photoURL?: string;
  text: string;
  createdAt: string;
}

export interface Outing {
  id: string;
  date: string; // YYYY-MM-DD
  place: string;
  attendeeUids: string[];
  whatWeAte: string;
  totalSpent: number;
  splitPerPerson: number;
  mood: string;
  notes: string;
  photoIds: string[];
  createdBy: string;
  createdAt: string;
}

export type NotificationType =
  | "status_change"
  | "nudge"
  | "morning_reminder"
  | "photo_added"
  | "photo_reaction"
  | "photo_comment"
  | "outing_tagged"
  | "member_joined";

export interface AppNotification {
  id: string;
  type: NotificationType;
  message: string;
  actorUid: string;
  targetUid?: string;
  date?: string;
  photoId?: string;
  outingId?: string;
  createdAt: string;
  readBy: string[];
}

export interface MemberSavingsBreakdown {
  uid: string;
  todaySaved: number;
  weekSaved: number;
  monthSaved: number;
  allTimeSaved: number;
  currentStreak: number;
  bestStreak: number;
  bringingDaysCount: number;
}

export interface GroupInsights {
  mostConsistentMemberUid: string | null;
  mostConsistentCount: number;
  bestDayOfWeek: string | null;
  bestDayCount: number;
  mostPhotosMemberUid: string | null;
  mostPhotosCount: number;
}

export interface QueuedPhotoUpload {
  id: string;
  groupId: string;
  date: string;
  type: PhotoType;
  caption: string;
  emoji?: string;
  outingId?: string;
  mediaType: "image" | "video";
  dataUrl: string;
  thumbDataUrl: string;
  createdAt: string;
}
