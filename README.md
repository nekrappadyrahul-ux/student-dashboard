# TiffinTrack 🍱

A mobile-first, installable PWA for friend groups to track daily home-cooked tiffins, save money (₹70/tiffin by default, configurable per group), nudge non-responders, log outings ("We went outside"), and collect shared lunch photo memories.

---

## Features

- **Google Sign-In & Onboarding**: Create a tiffin group (generates a 6-character invite code + WhatsApp share link) or join via code/deep-link (`/join/CODE`). Supports multiple groups with a top-bar Group Switcher.
- **Realtime Group Status Board**: Instant live updates via Firestore `onSnapshot`, animated summary chips (`5 bringing · 2 not · 3 haven't replied`), 1-tap **Nudge** (rate-limited to 1/person/day), and Today/Tomorrow swipe switch.
- **Thumb-Friendly Daily Tick**: Pre-set Today, Tomorrow, or any future date in **Asia/Kolkata (IST)**. Enforces daily cutoff time (10:00 AM default; admin can override any day). Celebrates ticks & streak milestones (3, 7, 14, 30+ days) with confetti, haptics, and optional sound effects.
- **Daily Tiffin Photos & Memories**: In-app camera (`getUserMedia` front/back switch + shutter flash) & gallery upload (images + ≤15s videos). Client-side compression (`browser-image-compression`, EXIF GPS stripped), progress ring, offline IndexedDB upload queue, masonry & timeline views, "On This Day", auto-generated monthly slideshow, reactions (`❤️ 😋 🔥 😂`), comments, and WhatsApp share.
- **We Went Outside Outing Log**: Track eating out, tag friends, auto-split bills, attach photos, view outing badges on the Calendar, and compare **Saved by Tiffin vs Spent Outside** on the Dashboard.
- **PWA + Web Push Notifications**: Installable on Android/iOS/Desktop with offline shell caching, FCM background & foreground push alerts, in-app alert bell, and a secured morning reminder cron endpoint.

---

## Step-by-Step Setup

### 1. Create the Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and click **Add project**.
2. Name it `tiffintrack` (or your preferred name) and create the project.

### 2. Enable Google Sign-In
1. In the left sidebar, open **Build → Authentication → Get started**.
2. Open the **Sign-in method** tab, select **Google**, toggle **Enable**, choose a support email, and click **Save**.
3. Under **Settings → Authorized domains**, ensure `localhost` (for local dev) and your production Vercel domain are listed.

### 3. Create Firestore Database & Deploy Rules/Indexes
1. Open **Build → Firestore Database → Create database**.
2. Choose **Start in production mode** and select the region closest to India (e.g. `asia-south1 (Mumbai)`).
3. Copy the rules from [`firestore.rules`](./firestore.rules) into the **Rules** tab (or deploy via Firebase CLI: `firebase deploy --only firestore`).
4. Deploy composite indexes from [`firestore.indexes.json`](./firestore.indexes.json) (`firebase deploy --only firestore:indexes`).

### 4. Enable Firebase Storage & Deploy Rules
1. Open **Build → Storage → Get started** and create your default bucket.
2. Copy the rules from [`storage.rules`](./storage.rules) into Storage **Rules** (or `firebase deploy --only storage`).
3. If downloading photos via `fetch()` in the browser, configure Storage CORS if needed via `gsutil cors set`.

### 5. Get the Firebase Web Config
1. Open **Project Settings (gear icon) → General → Your apps → Web (`</>`)**.
2. Register an app named `TiffinTrack Web`.
3. Copy `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId`, and `appId` into `.env.local` as `NEXT_PUBLIC_FIREBASE_*`.

### 6. Get the Service Account Key (Admin SDK)
1. Open **Project Settings → Service accounts**.
2. Click **Generate new private key** and download the JSON file (keep it secret; never commit it).
3. From that JSON file, copy:
   - `project_id` → `FIREBASE_PROJECT_ID`
   - `client_email` → `FIREBASE_CLIENT_EMAIL`
   - `private_key` → `FIREBASE_PRIVATE_KEY` (keep inside double quotes with `\n` escapes)
   - Your bucket name (e.g. `your-project.firebasestorage.app` or `.appspot.com`) → `FIREBASE_STORAGE_BUCKET`

### 7. Set Up Firebase Cloud Messaging (FCM) & VAPID Key
1. Open **Project Settings → Cloud Messaging → Web configuration**.
2. Under **Web Push certificates**, click **Generate key pair**.
3. Copy the public key string into `NEXT_PUBLIC_FIREBASE_VAPID_KEY` in `.env.local`.

### 8. Fill `.env.local`
Copy the template:
```bash
cp .env.example .env.local
```
Fill in all variables from steps 5–7 and set a strong random string for `CRON_SECRET`.

### 9. Run Locally & Seed Sample Data
```bash
npm install
npm run dev
```
Open `http://localhost:3000`.

To seed the demo group (`Koramangala Lunch Club`, invite code `DEMO26`, 6 friends, 30 days of history, 6 photos, 3 outings):
```bash
# Optionally pass your Firebase Auth UID so you are the group admin:
SEED_ADMIN_UID=<your-uid> npm run seed
```
Or join the seeded group with code **`DEMO26`** after signing in!

### 10. Verify Quality Checks & Tests
```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

### 11. Deploy to Vercel
1. Push your repository to GitHub/GitLab/Bitbucket.
2. Import the project in [Vercel](https://vercel.com/).
3. Add every variable from `.env.example` in **Vercel → Project Settings → Environment Variables** (set `NEXT_PUBLIC_APP_URL` to your `https://your-app.vercel.app` domain).
4. Deploy!

### 12. Schedule the Morning Reminder Cron
The endpoint `GET /api/cron/morning-reminder` checks all groups before their IST cutoff time and sends push + in-app reminders to members who haven't responded today.

**Option A — Vercel Cron (`vercel.json`)** (at 09:00 AM IST = `03:30 UTC`):
```json
{
  "crons": [
    {
      "path": "/api/cron/morning-reminder",
      "schedule": "30 3 * * *"
    }
  ]
}
```
Vercel automatically sends `Authorization: Bearer $CRON_SECRET` when `CRON_SECRET` is set in your project environment variables.

**Option B — External Cron (cron-job.org / GitHub Actions)**:
Send an HTTP `GET` request daily at `09:00 AM IST` (`03:30 UTC`) to:
```text
https://your-app.vercel.app/api/cron/morning-reminder
```
with header:
```text
Authorization: Bearer <your-CRON_SECRET>
```
