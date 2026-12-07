# FitCombat AI — Architecture

## Layers

```
┌────────────────────────────────────────────────────────┐
│ apps/mobile (Expo RN + Web, TypeScript, expo-router)    │
│  UI screens → zustand store (persisted, local-first)    │
│  domain logic imported from @fitcombat/shared           │
└───────────────┬────────────────────────────────────────┘
                │ HTTP (only when a server is configured)
┌───────────────▼────────────────────────────────────────┐
│ server (Go + Gin + SQLite)                              │
│  /api/auth/*  JWT + bcrypt                              │
│  /api/profile explicit health consent required          │
│  /api/coach/chat → Gemini proxy (key from env only)     │
│                   ↳ offline rule-based fallback         │
│  /api/data, /api/account  GDPR-style deletion           │
└────────────────────────────────────────────────────────┘
```

**Local-first:** the app is fully functional offline. Plans, logs, meals, and
weights live in AsyncStorage on-device. The server adds: accounts, cloud sync of
the profile, and the full AI coach. No AI key ever ships in the app bundle.

## Shared domain package (`packages/shared`)

- `i18n.ts` — ar/en/fr dictionaries, RTL detection, EN fallback.
- `nutrition.ts` — Mifflin–St Jeor BMR, TDEE, macro split by goal, WHO BMI
  categories, Navy body-fat (informational only).
- `planner.ts` — deterministic plan generator (split tables × equipment × level),
  rule-based weekly review (adherence, RPE, pain) producing an explained
  `PlanChange` with one-tap undo, exercise swap finder.
- `data/combat.ts` — 8 combat sections, 40 lessons (ar/en names, drills, safety).
- `data/exercises.ts` — 40 gym/home exercises (muscles, mistakes, warnings,
  easier/harder chains).
- `index.ts` — `RepCounter` (hysteresis FSM) and `PunchDetector`
  (speed + cooldown), originally implemented for this project.

## Pose analysis (experimental)

Shipped: `src/pose/CameraCoach.tsx` + tested math (`angleFromLandmarks`,
`useRepCoach`) driven by a pose-landmark stream interface. No medical claims.

Integration roadmap:
1. **Web:** `@mediapipe/tasks-vision` (Apache-2.0) `PoseLandmarker` on a
   `<video>` element → 33 landmarks → `useRepCoach.update()`.
2. **Android:** MediaPipe Tasks (`com.google.mediapipe:tasks-vision`,
   Apache-2.0) via a small native module or `expo-camera` frame processors.
3. **Combat feedback:** PunchDetector already consumed wrist trajectories;
   technique grading stays heuristic until validated against labeled data.

## Security & privacy invariants

- `GEMINI_API_KEY` / `JWT_SECRET` only via server environment; `.env` git-ignored.
- Health-data storage requires an explicit consent boolean (app + server enforce).
- `DELETE /api/data` and `DELETE /api/account` wipe profile + chat logs (cascade).
- The AI system prompt (server/coach.go) forbids diagnosis, medication advice,
  and medical promises; all screens repeat the not-a-doctor notice.
- Ads (free tier) never render inside the session player.

## License decisions (why wger/FormAI code is not vendored)

wger is AGPL-3: we consume its REST API as an unmodified external service and
attribute data (CC-BY-SA) instead of copying code. FormAI is GPL-3: only the
algorithmic ideas (FSM rep counting, speed/cooldown punch detection) were
re-implemented from scratch in TypeScript. Lyftr and HealthOS are MIT and
informed the architecture; no source files were copied. Details:
`docs/THIRD_PARTY_NOTICES.md`.
