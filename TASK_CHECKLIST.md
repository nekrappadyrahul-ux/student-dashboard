# TiffinTrack — Task Checklist

- [x] Next.js 14 App Router + TypeScript strict + Tailwind CSS warm Indian kitchen theme & dark mode
- [x] Google Sign-In auth flow (`/login`), onboarding (`/onboarding`), invite link route (`/join/[code]`), session handling & sign-out
- [x] Daily Tick control (`Bringing` / `Not bringing` / `Not decided`, `>= 56px` tap targets, haptics, IST cutoff lock, future dates, notes)
- [x] Daily Photo capture & upload (in-app `getUserMedia` camera with front/back switch + shutter flash, gallery/≤15s video, `browser-image-compression`, EXIF GPS stripping, progress ring, retry, IndexedDB offline queue, fly-to-Memories animation)
- [x] Realtime Group Status Board (live `onSnapshot`, animated summary chips, pulsing non-responders, 1/day rate-limited Nudge, Today/Tomorrow swipe switch)
- [x] "We went outside" Outing Log (`OutingSheet` create + edit, bill split, friend tagging, calendar badge, dashboard comparison)
- [x] Memories tab (masonry & timeline views, Polaroid toggle, filters, "On This Day", monthly album Ken Burns slideshow with optional ambient music, full-screen viewer with swipe, pinch-to-zoom, double-tap heart, reactions, comments, download, Web Share / WhatsApp)
- [x] Notifications & Cron (`POST /api/nudge`, FCM push + in-app alerts `/alerts`, mark read, `GET /api/cron/morning-reminder` + `vercel.json`)
- [x] Savings, Streaks & Dashboard (historical `amountSaved` preservation, streak milestones, Recharts visualizations, leaderboard, smart insights)
- [x] Group Settings (`/group`: admin settings, invite regeneration, member removal, status override, photo moderation, leave group, group switcher)
- [x] Security Rules & Indexes (`firestore.rules`, `storage.rules`, `firestore.indexes.json`)
- [x] PWA (`manifest.json`, icons + maskable icon, `sw.js` offline shell + push listeners)
- [x] Seed script (`scripts/seed.ts`), `README.md`, `.env.example`, `PROJECT_STATUS.md`, `TASK_CHECKLIST.md`
- [x] Static & Runtime Verification (`npm test` 12/12, `npx tsc --noEmit`, `npm run lint`, `npm run build`, Chrome CDP viewport/console check, Lighthouse mobile audit 93/100/100/100)
- [ ] User action: Fill `.env.local` with Firebase credentials, deploy `firestore.rules` & `storage.rules`, run `npm run seed`, and deploy to Vercel
