# Nestlog

Personal (non-commercial) installable PWA baby tracker, modeled on the Nara app. Tracks sleep, feeding, diapers, and the mother's pumping. Two parents have separate accounts, share a child, and sync in real time.

## Stack
Vite + React 18 + TypeScript, Tailwind CSS 3, react-router-dom 6, date-fns, vite-plugin-pwa (injectManifest, custom `src/sw.ts`). Backend is Supabase: Auth (email/password), Postgres with row-level security, realtime `postgres_changes`, Edge Functions (Deno) for web push.

## Commands
- `npm install`, `npm run dev`, `npm run build` (runs `tsc -b && vite build`)
- Env: copy `.env.example` to `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_VAPID_PUBLIC_KEY`)
- DB: run `supabase/migrations/*.sql` in order in the Supabase SQL editor (0001 init, 0002 push, 0003 child-creator select policy, 0004 pumping per side, 0005 baby firsts + photo bucket, 0006 growth, 0007 entry photos, 0008 multi texture/color on diapers, 0009 import keys, 0010 co-parent pumping edit, 0011 nap reminder prefs, 0012 members can update children, 0013 wrapped_stats function)

## Architecture notes
- Access is via `child_members`; RLS uses `is_child_member(child_id)`. Pumping sessions are visible to, and editable by, the logger and anyone sharing the linked child.
- `ChildContext` owns children, active child, members, create/invite/redeem. `loading` stays true until the list has loaded for the signed-in user (prevents a false redirect to /onboarding).
- Open timers are rows with `end_time` null (sleep, breastfeed, pumping), so "Save, keep going" works and syncs across devices.
- Volume is stored in ml; oz/ml conversion happens at the edges (`src/lib/units.tsx`).
- `useRecentRows(table, childId, timeField)` powers each card's history with realtime reload. Phones pause the realtime socket when the app is backgrounded, so `useLiveRefresh` (`src/lib/useLiveRefresh.ts`) also refetches on return-to-foreground, `online`, and every 45s (60s for History/Trends) while visible; it is wired into `useRecentRows`, `useWindowData`, and the Sleep/Pumping active-timer loaders, and Feeding adopts a partner's running breastfeed the same way. Entries are editable/deletable via `src/components/editors/*` and `EditorShell`.
- Baby Firsts: `milestones` table + private `milestone-photos` storage bucket (files under `<child_id>/`, access via `is_child_member`). UI in `FirstsCard`, `pages/Firsts.tsx`, `editors/MilestoneEditor`; age math in `src/lib/age.ts`; photos resized client-side in `src/lib/photos.ts`.
- Entry photos: `photo_path` on sleep/feedings/diapers/pumping (migration 0007), same private bucket. `usePhotoField` in `components/PhotoField.tsx` is the shared add/change/remove control; `lib/photos.ts` resizes to JPEG and names the failing step in errors.
- Growth: `growth_measurements` (kind weight|height|head; weight stored in grams, lengths in cm). Display units follow the oz/ml setting (oz = lb/oz + inches, ml = kg + cm). See `src/lib/growth.ts`, `GrowthCard`, `pages/Growth.tsx`, `editors/GrowthEditor`.
- Push: `src/lib/push.ts` (subscribe), `src/lib/notify.ts` (client calls `notify-partner`), Edge Functions in `supabase/functions/` (`notify-partner`, `send-reminders` on a pg_cron schedule). See README section 6.
- Design: tokens in `tailwind.config.js` (night/parchment/dusk/sage/amber, `header.*` card colors). Fonts: Lora (headings), DM Sans (body). Use original code and colors, not Nara's assets.

- History (`src/pages/History.tsx`): 7-day time-of-day grid built from `src/lib/timeline.ts` (`blocksForDay`); filters persist in localStorage; tapping a block opens its editor. Trends (`src/pages/Trends.tsx`): metrics defined in `src/lib/metrics.ts` as per-day `{v,w}` series; headline = weighted mean over days with entries; delta compares to the previous equal-length window; daytime = 7AM–7PM (`DAY_START_HOUR/DAY_END_HOUR`). Charts: `components/charts/BarChart.tsx`. `BottomNav` is on Activity/History/Trends/Account.

- Wake windows: `supabase/functions/_shared/wakeWindow.ts` (pure, no imports; shared by the app and the Deno `send-reminders` function). Follows Hatch's published guide: `bracketFor(ageDays)` gives wake windows per slot of the day (e.g. 10–11 months = 2h45 / 3h15 / 3h45, last = before bedtime; ages round to the nearest month). `suggestNext` = last wake-up + the window for the next slot, where the slot = daytime sleeps since the last 4h+ night sleep. Returns one target time (nap or bedtime), or null while asleep. UI: `WakeWindowHint` on the Sleep card (`SleepCard` fetches 120 sleep rows but lists 20). Push: nap block in `send-reminders` notifies `nap_lead_minutes` before the target (once per wake-up); prefs `nap_reminders`/`nap_lead_minutes`/`timezone` on `notification_prefs` (the client keeps `timezone` current; the job runs in UTC). No per-baby learning: the table is used as published.

- Nara import: `scripts/nara_to_sql.py <csv> <out_dir> <erik_id> <angel_id>` writes SQL for the Supabase SQL editor (bypasses RLS so each caregiver's rows are attributed to them). Rows carry `import_key`, so re-running is safe, and rows within 2 minutes of a hand-logged Nestlog row are skipped. Never commit the CSV or generated SQL (personal data).

- Birth date: optional at onboarding, editable in Settings (`updateBirthDate` in `ChildContext`, needs migration 0012). Drives wake-window age and the "Age" lines on Firsts/Growth.

- Wrapped (year in review): `wrapped_stats(child, year, tz)` in migration 0013 returns the whole year as JSON (security invoker, refuses non-members; sleep rows capped at 16h and stale open timers skipped). `src/lib/wrapped.ts` fetches it and holds the pure card logic (`cardsFor` skips cards with no data); `components/wrapped/WrappedCard.tsx` draws each card at a fixed 360×640 with inline colors; `pages/Wrapped.tsx` (lazy-loaded route `/wrapped`) is the tap-through viewer. Share: `lib/shareImage.ts` renders the card to 1080×1920 PNG with html-to-image (Google Fonts inlined via `cardFontCSS`, milestone photo loaded as a blob URL), pre-renders on show so Safari's tap-only `navigator.share` works, falls back to a download. Entry points: Dashboard banner Dec 1–Jan 14 (`isWrappedSeason`), Settings "Year in review" always.

## Not built yet
Child avatar/date header, offline queue, password reset, data export, leave/remove child, tests.

## Conventions
- Small focused commits. `main` is the branch.
- A standalone mock-data demo (`nestlog-demo.html`, single file, localStorage) exists outside this repo; keep it in sync only if asked.
