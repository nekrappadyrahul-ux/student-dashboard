/**
 * Seed script for TiffinTrack.
 * Creates a demo group with 6 friends, 30 days of sample tiffin history,
 * 6 sample tiffin/outing photos, and 3 sample outings.
 *
 * Usage:
 *   npm run seed
 *   # Optional: include your own Firebase Auth UID as the admin:
 *   SEED_ADMIN_UID=<your-uid> npm run seed
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import {
  addDaysToDateString,
  calculateMemberStatsFromEntries,
  getTodayIST,
} from "../src/lib/tiffin-logic";
import type { TiffinEntry, TiffinStatus } from "../src/types";

// Load .env.local automatically when run via tsx
function loadEnvLocal() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  const content = readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx === -1) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, "\n");

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    "Missing FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, or FIREBASE_PRIVATE_KEY in .env.local."
  );
  process.exit(1);
}

if (getApps().length === 0) {
  initializeApp({
    credential: cert({ projectId, clientEmail, privateKey }),
  });
}

const db = getFirestore();

const ADMIN_UID = process.env.SEED_ADMIN_UID || "demo_amit";

const DEMO_FRIENDS = [
  {
    uid: ADMIN_UID,
    displayName: "Amit Sharma",
    email: "amit.demo@tiffintrack.app",
    photoURL: "https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=200&fit=crop",
    role: "admin" as const,
    bringingRate: 0.85,
  },
  {
    uid: "demo_priya",
    displayName: "Priya Nair",
    email: "priya.demo@tiffintrack.app",
    photoURL: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?w=200&fit=crop",
    role: "member" as const,
    bringingRate: 0.78,
  },
  {
    uid: "demo_rahul",
    displayName: "Rahul Verma",
    email: "rahul.demo@tiffintrack.app",
    photoURL: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=200&fit=crop",
    role: "member" as const,
    bringingRate: 0.65,
  },
  {
    uid: "demo_sneha",
    displayName: "Sneha Iyer",
    email: "sneha.demo@tiffintrack.app",
    photoURL: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?w=200&fit=crop",
    role: "member" as const,
    bringingRate: 0.9,
  },
  {
    uid: "demo_vikram",
    displayName: "Vikram Patel",
    email: "vikram.demo@tiffintrack.app",
    photoURL: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?w=200&fit=crop",
    role: "member" as const,
    bringingRate: 0.55,
  },
  {
    uid: "demo_ananya",
    displayName: "Ananya Das",
    email: "ananya.demo@tiffintrack.app",
    photoURL: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=200&fit=crop",
    role: "member" as const,
    bringingRate: 0.72,
  },
];

const SAMPLE_DISHES = [
  "Paneer sabzi + roti",
  "Dal tadka & jeera rice",
  "Aloo gobi + paratha",
  "Rajma chawal",
  "Curd rice & pickle",
  "Palak paneer + phulka",
  "Poha & sprouts",
  "Bhindi masala + dal",
];

async function runSeed() {
  const todayStr = getTodayIST();
  const groupId = "demo_koramangala_squad";
  const groupRef = db.collection("groups").doc(groupId);
  const nowIso = new Date().toISOString();

  console.log(`Seeding demo group "${groupId}" relative to IST date ${todayStr}...`);

  await groupRef.set({
    name: "Koramangala Lunch Club",
    inviteCode: "DEMO26",
    adminUid: ADMIN_UID,
    memberUids: DEMO_FRIENDS.map((f) => f.uid),
    savingPerTiffin: 70,
    cutoffTime: "10:00",
    createdAt: addDaysToDateString(todayStr, -30) + "T03:30:00.000Z",
  });

  // Upsert user docs
  for (const f of DEMO_FRIENDS) {
    await db.collection("users").doc(f.uid).set(
      {
        name: f.displayName,
        email: f.email,
        photoURL: f.photoURL,
        fcmTokens: [],
        createdAt: nowIso,
      },
      { merge: true }
    );
  }

  // Generate 30 days of entries (-29 .. 0)
  const entriesByMember = new Map<string, TiffinEntry[]>();
  for (const f of DEMO_FRIENDS) {
    entriesByMember.set(f.uid, []);
  }

  const batch = db.batch();
  for (let offset = -29; offset <= 0; offset++) {
    const date = addDaysToDateString(todayStr, offset);
    for (let fIdx = 0; fIdx < DEMO_FRIENDS.length; fIdx++) {
      const friend = DEMO_FRIENDS[fIdx];
      // Deterministic pseudo-random pattern per friend & day
      const hash = Math.abs(Math.sin((offset + 40) * (fIdx + 3))) % 1;

      let status: TiffinStatus;
      if (offset === 0 && fIdx >= 4) {
        status = "undecided"; // Leave 2 friends non-responders today so Nudge works!
      } else if (hash < friend.bringingRate) {
        status = "bringing";
      } else {
        status = "not_bringing";
      }

      const amountSaved = status === "bringing" ? 70 : 0;
      const note =
        status === "bringing"
          ? SAMPLE_DISHES[(Math.abs(offset) + fIdx) % SAMPLE_DISHES.length]
          : "";
      const entryId = `${date}_${friend.uid}`;
      const entryData: Omit<TiffinEntry, "id"> = {
        uid: friend.uid,
        date,
        status,
        note,
        amountSaved,
        photoIds: [],
        updatedAt: `${date}T04:15:00.000Z`,
      };

      batch.set(groupRef.collection("entries").doc(entryId), entryData);
      entriesByMember.get(friend.uid)!.push({ id: entryId, ...entryData });
    }
  }
  await batch.commit();

  // Compute and write accurate member stats
  for (const friend of DEMO_FRIENDS) {
    const stats = calculateMemberStatsFromEntries(
      entriesByMember.get(friend.uid) ?? [],
      todayStr
    );
    await groupRef.collection("members").doc(friend.uid).set({
      uid: friend.uid,
      displayName: friend.displayName,
      photoURL: friend.photoURL,
      role: friend.role,
      joinedAt: addDaysToDateString(todayStr, -30) + "T03:30:00.000Z",
      currentStreak: stats.currentStreak,
      bestStreak: stats.bestStreak,
      totalSaved: stats.totalSaved,
    });
  }

  // 3 Sample Outings
  const outings = [
    {
      id: "outing_1",
      date: addDaysToDateString(todayStr, -18),
      place: "Sagar Ratna",
      attendeeUids: DEMO_FRIENDS.map((f) => f.uid),
      whatWeAte: "Masala dosa, filter coffee & vada",
      totalSpent: 1140,
      splitPerPerson: 190,
      mood: "☕",
      notes: "Crispy dosas after sprint demo!",
      photoIds: ["photo_outing_1"],
      createdBy: ADMIN_UID,
      createdAt: `${addDaysToDateString(todayStr, -18)}T08:00:00.000Z`,
    },
    {
      id: "outing_2",
      date: addDaysToDateString(todayStr, -10),
      place: "Pizza Hut",
      attendeeUids: DEMO_FRIENDS.slice(0, 4).map((f) => f.uid),
      whatWeAte: "Paneer Makhani Pizza & garlic bread",
      totalSpent: 1320,
      splitPerPerson: 330,
      mood: "🍕",
      notes: "Friday cheat lunch!",
      photoIds: ["photo_outing_2"],
      createdBy: "demo_rahul",
      createdAt: `${addDaysToDateString(todayStr, -10)}T08:30:00.000Z`,
    },
    {
      id: "outing_3",
      date: addDaysToDateString(todayStr, -3),
      place: "Meghana Foods",
      attendeeUids: DEMO_FRIENDS.map((f) => f.uid),
      whatWeAte: "Veg & Paneer Biryani",
      totalSpent: 1680,
      splitPerPerson: 280,
      mood: "🔥",
      notes: "Spicy biryani feast",
      photoIds: [],
      createdBy: "demo_priya",
      createdAt: `${addDaysToDateString(todayStr, -3)}T08:15:00.000Z`,
    },
  ];

  for (const o of outings) {
    const { id, ...rest } = o;
    await groupRef.collection("outings").doc(id).set(rest);
  }

  // 6 Sample Photos (tiffin + outings)
  const samplePhotos = [
    {
      id: "photo_tiffin_1",
      uid: ADMIN_UID,
      date: todayStr,
      type: "food",
      storagePath: "seed/photo_tiffin_1.jpg",
      url: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=900&fit=crop",
      thumbUrl: "https://images.unsplash.com/photo-1585937421612-70a008356fbe?w=400&fit=crop",
      mediaType: "image",
      caption: "Hot dal tadka & paneer sabzi straight from home!",
      emoji: "🍱",
      favouritedBy: ["demo_priya", "demo_sneha"],
      reactions: { "😋": ["demo_priya", "demo_rahul"], "🔥": ["demo_sneha"] },
      createdAt: `${todayStr}T05:30:00.000Z`,
    },
    {
      id: "photo_tiffin_2",
      uid: "demo_priya",
      date: addDaysToDateString(todayStr, -1),
      type: "food",
      storagePath: "seed/photo_tiffin_2.jpg",
      url: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=900&fit=crop",
      thumbUrl: "https://images.unsplash.com/photo-1565557623262-b51c2513a641?w=400&fit=crop",
      mediaType: "image",
      caption: "Rajma chawal Tuesday ❤️",
      emoji: "🍛",
      favouritedBy: [ADMIN_UID],
      reactions: { "❤️": [ADMIN_UID, "demo_ananya"] },
      createdAt: `${addDaysToDateString(todayStr, -1)}T07:00:00.000Z`,
    },
    {
      id: "photo_tiffin_3",
      uid: "demo_sneha",
      date: addDaysToDateString(todayStr, -4),
      type: "food",
      storagePath: "seed/photo_tiffin_3.jpg",
      url: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=900&fit=crop",
      thumbUrl: "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=400&fit=crop",
      mediaType: "image",
      caption: "Palak paneer + hot phulkas",
      emoji: "🫓",
      favouritedBy: [],
      reactions: { "😋": ["demo_vikram"] },
      createdAt: `${addDaysToDateString(todayStr, -4)}T07:15:00.000Z`,
    },
    {
      id: "photo_tiffin_4",
      uid: "demo_ananya",
      date: addDaysToDateString(todayStr, -7),
      type: "selfie",
      storagePath: "seed/photo_tiffin_4.jpg",
      url: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=900&fit=crop",
      thumbUrl: "https://images.unsplash.com/photo-1601050690597-df0568f70950?w=400&fit=crop",
      mediaType: "image",
      caption: "Homemade samosa Friday treat!",
      emoji: "🔥",
      favouritedBy: [ADMIN_UID, "demo_rahul"],
      reactions: { "🔥": [ADMIN_UID, "demo_rahul", "demo_priya"] },
      createdAt: `${addDaysToDateString(todayStr, -7)}T07:20:00.000Z`,
    },
    {
      id: "photo_outing_1",
      uid: ADMIN_UID,
      date: addDaysToDateString(todayStr, -18),
      type: "outing",
      outingId: "outing_1",
      storagePath: "seed/photo_outing_1.jpg",
      url: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=900&fit=crop",
      thumbUrl: "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=400&fit=crop",
      mediaType: "image",
      caption: "Crispy masala dosa at Sagar Ratna!",
      emoji: "☕",
      favouritedBy: ["demo_priya"],
      reactions: { "❤️": ["demo_priya", "demo_sneha"] },
      createdAt: `${addDaysToDateString(todayStr, -18)}T08:10:00.000Z`,
    },
    {
      id: "photo_outing_2",
      uid: "demo_rahul",
      date: addDaysToDateString(todayStr, -10),
      type: "outing",
      outingId: "outing_2",
      storagePath: "seed/photo_outing_2.jpg",
      url: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=900&fit=crop",
      thumbUrl: "https://images.unsplash.com/photo-1513104890138-7c749659a591?w=400&fit=crop",
      mediaType: "image",
      caption: "Pizza Hut team outing 🍕",
      emoji: "🍕",
      favouritedBy: [ADMIN_UID],
      reactions: { "😋": [ADMIN_UID, "demo_sneha"] },
      createdAt: `${addDaysToDateString(todayStr, -10)}T08:40:00.000Z`,
    },
  ];

  for (const p of samplePhotos) {
    const { id, ...rest } = p;
    await groupRef.collection("photos").doc(id).set(rest);
  }

  // Link today's photo to today's entry
  await groupRef
    .collection("entries")
    .doc(`${todayStr}_${ADMIN_UID}`)
    .set({ photoIds: ["photo_tiffin_1"], status: "bringing", amountSaved: 70 }, { merge: true });

  // Sample notifications
  await groupRef.collection("notifications").doc("seed_notif_1").set({
    type: "status_change",
    message: "Sneha Iyer is bringing tiffin today 🍱",
    actorUid: "demo_sneha",
    date: todayStr,
    createdAt: `${todayStr}T03:45:00.000Z`,
    readBy: [],
  });

  await groupRef.collection("notifications").doc("seed_notif_2").set({
    type: "outing_tagged",
    message: "Priya Nair added an outing: Meghana Foods 🔥",
    actorUid: "demo_priya",
    outingId: "outing_3",
    createdAt: `${addDaysToDateString(todayStr, -3)}T08:15:00.000Z`,
    readBy: [],
  });

  console.log("✅ Seed complete!");
  console.log(`   Group: Koramangala Lunch Club`);
  console.log(`   Invite Code: DEMO26`);
  console.log(`   Friends: ${DEMO_FRIENDS.length}, History: 30 days, Outings: 3, Photos: 6`);
}

runSeed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  });
