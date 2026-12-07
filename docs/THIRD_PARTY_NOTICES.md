# Third-Party Notices & License Decisions

FitCombat AI code is original and licensed **MIT** (see `LICENSE`).
This file documents the open-source projects studied and how each was used,
with the legal reasoning.

## Used directly (MIT — compatible)

### Lyftr — https://github.com/Cawlumm/lyftr (MIT)
- **Use:** architectural inspiration for the monorepo layout (Expo app + Go/Gin
  backend + SQLite), Gym-Mode/rest-timer interaction patterns, and Open Food
  Facts integration approach. No source files were copied.
- © 2026 cwlumm, MIT License.

### HealthOS — https://github.com/jkguidaven/healthos (MIT)
- **Use:** local-first + bring-your-own-key philosophy, feature-folder
  structure, and the pattern of AI-generated plans with a deterministic local
  fallback. No source files were copied.
- © 2026 James Kenneth Guidaven, MIT License.

## Used as an external service (no code copied)

### wger — https://github.com/wger-project/wger (AGPL-3.0)
- **Decision:** AGPL would relicense the whole project; its stack (Django +
  Flutter) also differs from ours. We therefore do **not** vendor wger code.
  The app may optionally consume the public wger REST API for exercise data;
  such data is CC-BY-SA and is attributed here. Nothing AGPL is linked or
  distributed inside this repository.

### open-exercise-db — https://github.com/wrkout/exercises.json (code MIT, data CC0)

  Consumed at runtime through its public API (`src/lib/oedb.ts`) for licensed
  exercise images/videos. No source files are vendored; CC0 data requires no
  attribution but we credit the source in the UI anyway.

### Open Food Facts — https://world.openfoodfacts.org
- Food data fetched at runtime from the public API; database licensed **ODbL**.
  No OFF code is embedded. Barcode scanning uses OFF's supported API surface.

## Studied for ideas only (copyleft — code NOT copied)

### FormAI — https://github.com/ahmaddrashid0/form-ai (GPL-3.0)
- **Decision:** GPL-3 is incompatible with our MIT codebase if code were
  copied. Only uncopyrightable algorithmic *ideas* were used and re-implemented
  from scratch in TypeScript (`packages/shared/src/index.ts`):
  hysteresis state machines for rep counting, and speed/extension/cooldown
  heuristics for punch detection. Zero GPL source was read into the
  implementation file-by-file; implementations, parameters and structure are
  original.

## Runtime dependencies of note

| Dependency | License | Role |
|---|---|---|
| Expo / React Native / react-native-web | MIT | App shell (Android + Web) |
| MediaPipe Tasks Vision (CDN runtime load, web) | Apache-2.0 | Pose landmarks |
| open-exercise-db API (code MIT, exercise data CC0) | MIT / CC0 | Licensed exercise images/videos via public API — no code vendored, attribution shown in-app |
| Open Food Facts API | ODbL (data) | Food database |
| Gemini API | proprietary service | AI coach (server-side, key from env) |
| gin-gonic/gin, golang-jwt, bcrypt, modernc.org/sqlite | MIT/BSD-style | Go server |

If you redistribute this project, keep this notices file and the LICENSE intact.
