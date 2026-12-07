# Build & Deploy

## 1) Web

```bash
cd apps/mobile
npm install
npm run export:web     # → dist/ (verified: bundles JS + assets)
# serve dist/ with any static host (Netlify, Pages, nginx)
```

Local dev server: `npm run web` (Metro, hot reload).

## 2) Android APK via EAS (requires an Expo account — free)

> Status: **not produced in this session.** The repo is EAS-ready (`apps/mobile/eas.json`,
> `preview` profile builds an APK). Do not claim an APK exists until this build succeeds.

```bash
npm install -g eas-cli
eas login
cd apps/mobile
eas build -p android --profile preview   # → downloadable .apk
```

First build creates `android/` via prebuild automatically (expo-camera and
expo-notifications plugins are configured in `app.json`). Prebuild itself is
verified in CI (job `android-prebuild`). Local APK builds are also possible
with `npx expo prebuild -p android && cd android && ./gradlew assembleRelease`
if you have JDK 17 + Android SDK installed.

> Why no APK is committed: producing an APK requires the Android SDK (Java 17,
> platform + build-tools, ~2 GB) or an EAS cloud build with an Expo account.
> The build environment for this repository snapshot had neither, so the APK
> step is documented but intentionally not claimed as done.

## 3) Server (Docker)

```bash
cd server
cp .env.example .env       # set JWT_SECRET, GEMINI_API_KEY (never commit .env)
docker build -t fitcombat-server .
docker run -p 8080:8080 -v fitcombat-data:/data --env-file .env fitcombat-server
# health check:
#   curl http://localhost:8080/health
```

Without Docker: `go run .` (requires Go 1.24+).

## 4) Wiring the AI coach

```bash
# apps/mobile
EXPO_PUBLIC_API_URL=http://192.168.1.10:8080 npm run web
# or set extra.apiUrl in apps/mobile/app.json for production builds
```

No key? The coach falls back to the deterministic offline coach, and the local
plan generator + weekly review keep working.

## 5) Test matrix

```bash
cd packages/shared && npm test          # 10 tests
cd server && go test ./...              # 6 tests
cd apps/mobile && npx tsc --noEmit      # strict typecheck
cd apps/mobile && npm run export:web    # web bundle
```

Replit: import the repo, set Node 20+, run `npm install` in `apps/mobile`, then
`npm run web`. Docker services run the same way as above.
