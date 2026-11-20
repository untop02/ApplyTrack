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

- **Dashboard** — "Welcome back, Unto" greeting with today's date (Finnish formatting), honest progress summary, animated KPI counters, submission timeline (once dates are recorded), status donut, clickable pipeline funnel, upcoming schedule and a real-activity timeline
- **Applications** — sortable table + drag-and-drop Kanban (dnd-kit), search, state filters (submitted / stage / outcome), quick actions: record submission date, mark response, change stage, conclude with an outcome
- **Application detail** — CRM-style record with recruitment progress stepper, a "Record update" panel, recorded event timeline, interview log, notes and recruiter contacts
- **Interviews** — upcoming/past views with countdowns and outcomes
- **Follow-ups** — overdue/today/upcoming sections with animated completion
- **Analytics** — headline metrics computed strictly from real records, submission timeline with an honest "no dates yet" state, status breakdown and by-state table
- **Command palette** — `⌘K` / `Ctrl+K` to jump anywhere or find any application
- **Settings** — profile, currency (EUR), default view, motion preference, JSON export/import, legacy-data backup handling

## Data model

Applications move through: **tracked → submitted** with stages **awaiting response → screening → interview → offer**, and conclude with an outcome **offer / rejected / withdrawn / no response**. Every stage change, response flag and outcome is appended to the application's event timeline — the activity feed and analytics are derived from those real events only.

On first load after the format upgrade, any previous (v1) workspace contents are automatically backed up under a separate key; Settings offers a download/remove action for that backup.

## Design system

Design tokens live in `src/index.css` as Tailwind v4 `@theme` variables: warm neutral surfaces, deep-navy sidebar, cobalt primary accent, and semantic greens/ambers/reds. Components in `src/components/ui` are built specifically for this app — no UI kit dependency.

Animations use Motion with `MotionConfig reducedMotion` honoring both the system preference and an in-app override; skeletons, toasts and empty states are all first-class.

## Structure

```
src/
  components/   ui primitives, layout shell, charts, app-specific widgets
  pages/        Dashboard, Applications, ApplicationDetail, Interviews,
                FollowUps, Analytics, Settings
  store/        localStorage-backed store (React context) + migration
  data/         real initial dataset (17 submitted applications)
  lib/          analytics, formatting (fi-FI), constants
```
