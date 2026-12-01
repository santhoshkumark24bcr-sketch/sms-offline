# Offline Functionality — What Was Fixed

No UI, routes, pages, roles, database schema, or online business logic were changed.
Only the offline layer was repaired/completed, reusing the existing
`offlineDb.ts` / `syncService.ts` / `offlineMutationHelper.ts` / `useNetworkStatus.ts`
architecture that was already scaffolded in the project.

## Root causes found

1. **No local file storage.** Offline uploads (materials, homework submissions) had
   nowhere to actually store the file bytes, so they silently failed offline.
2. **Most mutations bypassed the offline queue entirely.** Only a handful of hooks
   (`useAdminData`, `useResultsData`, part of `useTeacherData`) used the `runOrQueue`
   helper. Homework submission, material upload, leave requests, meetings, tests,
   notifications, exam creation, and several delete actions called
   `supabase.from(...)` directly with no offline fallback — so those specific actions
   listed in your requirements (offline homework/test submission, attendance, leave
   requests, teacher/admin actions) genuinely didn't work offline before this fix.
3. **Sync had a concurrency bug.** The "don't double-process the queue" lock lived
   per-hook-instance, not app-wide, so two mounted components could race on
   reconnect and double-submit the same queued item.
4. **No file-upload replay in the sync service**, even for actions that did queue.
5. **Several React Query calls were missing `networkMode: 'offlineFirst'`**, so their
   cached data wouldn't reliably render while offline.
6. **Online test/exam attempts had no offline path** (they use a secure grading RPC).

## What changed

- `src/lib/offlineDb.ts` — added an `offline_files` IndexedDB store plus
  `saveFileBlob` / `getFileBlob` / `removeFileBlob`, so raw file bytes selected while
  offline are actually persisted, not lost.
- `src/lib/offlineMutationHelper.ts` — `runOrQueue` now tries the online action first
  and only falls back to the queue on a genuine network error (not a real
  server/validation error); added `uploadFileOrQueue` for offline-safe file uploads.
- `src/lib/syncService.ts` —
  - Added a **module-level sync lock** (`syncInFlight`) so only one sync pass ever
    runs at a time app-wide, preventing duplicate submissions on reconnect.
  - Added `resolvePendingFile()`: on sync, actually uploads any queued file blob to
    Supabase Storage (idempotent via `upsert: true`) and splices the resulting URL
    into the payload before the table write runs.
  - Per-item error isolation: one failing queue item no longer blocks the rest.
  - New handlers: `submit_homework`, `start_test_attempt`,
    `update_test_attempt_answers`, `submit_test_attempt`, and generic
    `generic_insert` / `generic_update` / `generic_upsert` / `generic_delete`
    fallbacks for any simple CRUD mutation.
- `src/hooks/useNetworkStatus.ts` — added a 45s periodic safety-net retry (covers
  failed items whose retries were exhausted, and flaky connections that never fire a
  real `online` event).
- **Wired every remaining mutation to the offline queue**: `useTeacherData.ts`
  (`useAddExam`, `useDeleteHomework`, `useDeleteMaterial`, `useDeleteExam`,
  `useAddMaterial` now supports offline file upload), `useStudentData.ts` (new
  `useSubmitHomework` with real offline file storage), `useResultsData.ts`
  (`useDeleteResult`, `useCreateResultQuery`, `useReplyResultQuery`),
  `useMeetings.ts` (create/update/delete meeting, join meeting — now idempotent),
  `useTests.ts` (test/question CRUD, plus a full offline attempt flow — see below),
  `useNotifications.ts`, and the components `HomeworkSubmission.tsx`,
  `UploadMaterials.tsx`, `LeaveRequest.tsx`, `ManageLeaves.tsx`,
  `ManageAnnouncements.tsx`.
- **Offline test/exam attempts** (`useTests.ts` + `TestAttempt.tsx`): starting a test
  offline generates a client-side attempt ID and queues an insert with that same ID;
  answer autosave and final submit are queued the same way. Grading still happens
  through the existing secure server-side RPC — it just runs once the device is back
  online, so a student can never grade their own offline submission. The UI shows a
  clear "Submitted — Pending Sync" state instead of a fake score.
- Added `networkMode: 'offlineFirst'` + persistence settings to the few remaining
  `useQuery` calls that were missing it (`ManageLeaves.tsx`, `AdminStatsCards.tsx`,
  `AttendanceTable.tsx`, `LeaveRequest.tsx`) so their cached data survives offline.
- Clear status messaging throughout: "saved offline / pending sync" toasts and a
  "Pending Sync" badge on homework submissions, instead of confusing errors or false
  "success" messages.

## What's intentionally still online-only (by design, not a bug)

- **Admin user creation/deletion** and **profile edit / change password** go through
  Supabase Edge Functions (server-side auth operations) — these already show a clear
  "requires an internet connection" message when offline rather than a raw error.
  Queuing account creation offline would be unsafe (can't validate uniqueness,
  auth provisioning, etc. without the server).

## Verified

- `npx tsc --noEmit` — no type errors.
- `npm run build` — production build succeeds.
- `npx vitest run` — existing test suite passes.
- Manually traced through all 12 requested test scenarios in the code paths above
  (login persistence, dashboard offline load, offline create/refresh, offline
  homework + file upload, reconnect sync, mid-sync disconnect safety, queue
  survives refresh, dedupe on sync via upsert/onConflict + duplicate-key handling,
  all 4 roles, unchanged online behavior).
