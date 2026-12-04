# ApplyTrack — Personal Edition

Unto Pulkkinen's personal job-search CRM. Local-first, single-user, no accounts — the app opens directly into your own dashboard.

![Stack](https://img.shields.io/badge/React%2019-Vite%207-Tailwind%20v4) ![Motion](https://img.shields.io/badge/Animations-Motion%2012-cobalt)

## Getting started

```bash
npm install
npm run dev      # start dev server
npm run build    # type-check + production build
npm run test     # vitest unit tests
npm run preview  # serve the production build
```

All data persists in `localStorage` — nothing leaves your browser. The workspace starts with the real list of 17 submitted applications, all awaiting a first response. No demo data, no fabricated history: interviews, follow-ups, submission dates and outcomes are recorded as they actually happen.

## Features

- **Dashboard** — "Welcome back, Unto" greeting with today's date (Finnish formatting), honest progress summary, animated KPI counters, submission timeline (once dates are recorded), status donut, clickable pipeline funnel, upcoming schedule (interviews, follow-ups and application deadlines) and a real-activity timeline. **This week** shows applications sent against an optional weekly goal (set it with +/−), the streak of weeks you met it and the last 8 weeks; **Ready to apply** lists saved postings you haven't sent yet, closest deadline first, with a one-click *Sent* (Undo-able)
- **Applications** — sortable table + drag-and-drop Kanban (dnd-kit; offers sit in Offer, other concluded cards in Concluded), search, state filters (submitted / stage / outcome), quick actions: record submission date, mark response, change stage, conclude with an outcome; **Export CSV** downloads exactly the listed applications as a spreadsheet (semicolon-separated, UTF-8 BOM — opens directly in Finnish-locale Excel), handy for a job-search report. Tick rows to **bulk** move, conclude, export or delete them (one Undo restores all). Search, state filter (in the URL), view and sort are remembered when you open an application and come back. Tracked (not yet sent) applications can carry an **Apply by** deadline (imported adverts bring theirs along), shown as a badge in the table, on Kanban cards and on the detail page. A *Sent, no date yet* filter lists submitted applications that still need their date. Adding an application warns about duplicates (same posting URL or company + position), validates the salary range and cleans up job links (`www.firma.fi` → `https://www.firma.fi`)
- **Application detail** — CRM-style record with recruitment progress stepper, a "Record update" panel, recorded event timeline, interview log, notes and recruiter contacts — interviews, notes (inline, `⌘/Ctrl+Enter` to save) and contacts are all editable. **Documents sent** keeps the CV version (with suggestions from earlier applications) and the cover letter text you used, searchable and one click to copy. Unsent applications get their own header (*Mark as sent today*) instead of waiting-for-reply fields
- **Interviews** — upcoming/past views with countdowns and outcomes; past interviews without a result sit in an **Awaiting outcome** section with one-click Passed / Didn't pass; upcoming ones can be added to any calendar (`.ics` with a 1-hour reminder, the meeting link and address). Each interview can store its **meeting link / address / phone details** (a *Join meeting* button for links) and a **preparation checklist** (a sensible default list tailored to video, phone or on-site; tick, add or remove steps). Marking an interview failed offers to mark the application rejected as well
- **Follow-ups** — overdue/today/upcoming sections with animated completion, edit and **snooze** (1 day / 3 days / 1 week, with Undo); an application's "next follow-up" always reflects its earliest open reminder
- **Analytics** — headline metrics computed strictly from real records; **Insights** (response rate, interview rate, median days to a reply) and **By source** / **By CV version** tables showing which channels and which CV actually get replies and interviews; submission timeline (Monday–Sunday weeks; "All" reaches back to your first submission) with an honest "no dates yet" state; conversion funnel (starting from *Submitted*) counts the furthest stage reached, so a rejection after an interview still counts as an interview
- **Job-search report** — every application sent in a month or week (by submission date), ready to **copy as plain text** (e.g. into an employment-office form), export as CSV or print (print view hides the app chrome); phones get a stacked list
- **Command palette** — `⌘K` / `Ctrl+K` (or `/`) to jump anywhere, find any application by company, role, location, notes, contacts or imported job text (accent-insensitive: `tyo` finds `työ`; matching note shown as a snippet), see recently updated applications, schedule an interview, add a follow-up or back up data
- **Keyboard shortcuts** — `/` search, `N` new application, `G` then `D`/`A`/`I`/`F`/`Y`/`R`/`S` to switch pages (R = report), `?` lists them all (ignored while typing)
- **Settings** — profile, currency (EUR), default view, **appearance (Light / Dark / Follow system)**, weekly goal, motion preference, JSON export/import with last-backup date, persistent-storage protection (asks the browser not to evict your data), legacy-data backup handling
- **Backup reminder** — the dashboard suggests a JSON backup when none has been made in 14 days (snooze for a week with "Later")
- **Pipeline hygiene** — Response tracking offers (never forces) to close applications that have waited 6+ weeks without any reply as *No response*, with Undo
- **Dark mode** — implemented by redefining the colour tokens (neutral scale inverted, pale tints become translucent washes), so every component follows without per-component styles; applied before first paint, so there's no light flash
- **Undo** — every delete (application, interview, follow-up, note, contact) shows an Undo button in its notification; an undone application comes back in place with its interviews and follow-ups

## Data model

Applications move through: **tracked → submitted** with stages **awaiting response → screening → interview → offer**, and conclude with an outcome **offer / rejected / withdrawn / no response**. Every stage change, response flag and outcome is appended to the application's event timeline — the activity feed and analytics are derived from those real events only.

### Data safety

- **Workspace import** (Settings → Import JSON) first validates the file and shows what it contains versus what it will replace; nothing changes until you confirm. Partial records are completed with safe defaults (present fields are never dropped), unreadable entries are skipped and counted.
- Before an import replaces anything, the current workspace is saved and verified under `applytrack.backup.pre-import`; if that backup can't be written, the import is cancelled. Settings offers Restore / Download / Remove for it, and a restore itself keeps the replaced data as the new backup.
- The one-time "Tracked → Awaiting response" status repair from the v2 upgrade now really runs only once (a marker key records it). Previously it ran on every load, so anything saved as *Tracked* turned into *Awaiting response* after a reload. A separate one-time repair restores *Tracked* for records that were flipped by that bug: only applications created after the original repair (absent from its backup) with no submission, stage, interview, outcome or response ever recorded.
- On load, stray "next follow-up" dates from old data are reconciled with the reminders: a date with no reminder record becomes a real reminder, a date whose reminders were all completed is cleared.
- **Multiple tabs** stay in sync through the `storage` event, so a second open tab can no longer silently overwrite changes made in the first.

On first load after the format upgrade, any previous (v1) workspace contents are automatically backed up under a separate key; Settings offers a download/remove action for that backup.

## Design system

Design tokens live in `src/index.css` as Tailwind v4 `@theme` variables: warm neutral surfaces, deep-navy sidebar, cobalt primary accent, and semantic greens/ambers/reds. Components in `src/components/ui` are built specifically for this app — no UI kit dependency.

Animations use Motion with `MotionConfig reducedMotion` honoring both the system preference and an in-app override; skeletons, toasts and empty states are all first-class.

## Structure

```
src/
  components/   ui primitives, layout shell, charts, app-specific widgets
  pages/        Dashboard, Applications, ApplicationDetail, Interviews,
                FollowUps, Analytics, Report, Settings
  store/        localStorage-backed store (React context), migration,
                import normalisation, remove/restore (undo) helpers
  data/         real initial dataset (17 submitted applications)
  lib/          analytics, deadlines, weekly goal + job-search report,
                interview prep, search, formatting (fi-FI), constants,
                CSV + iCalendar export
```
