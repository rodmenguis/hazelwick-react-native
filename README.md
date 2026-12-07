# Hazelwick Pantry Rewards (React Native, Expo)

A stamp-card loyalty app for a small cafe. Customers hold a digital stamp card and a member code. Staff at the till credit stamps and redeem one-time codes. The owner sees the numbers. The whole app runs offline from a bundled copy of the demo data.

Hazelwick Pantry is a fictional brand made for portfolio demos. Search for trademark conflicts before any public release.

## Stack

- Expo SDK 58, React Native 0.88, React 19, TypeScript (strict)
- expo-router (file based routes in `src/app`)
- AsyncStorage for local persistence
- react-native-svg for the glyphs, icons and QR code (`qrcode-generator`, pure JS)
- Fraunces, Nunito Sans and JetBrains Mono through `@expo-google-fonts`
- jest-expo for unit tests

## Run it

```bash
npm install
npx expo start          # then press a (Android), i (iOS) or w (web), or scan with Expo Go
npm run web             # browser
```

Checks:

```bash
npm run typecheck       # tsc --noEmit
npm test                # jest-expo unit tests
npm run export:web      # expo export --platform web, output in dist/
```

No account, EAS build or native SDK is needed for any of the above.

## Building Android on Windows (260 character path limit)

Native builds run CMake and ninja under `android/app/.cxx/...` and `node_modules/...`, and the generated paths can pass the Windows 260 character limit (the build then fails with "Filename longer than 260 characters" or a missing ninja file). The CMake 3.22.1 that the Android Gradle plugin bundles has a ninja that fails on long paths even with Windows LongPathsEnabled=1.

This project handles that with a local Expo config plugin, `plugins/withCmakeVersion.js` (registered in `app.json`). On every `npx expo prebuild` it adds `externalNativeBuild { cmake { version "3.31.6" } }` to the `android` block of the generated `android/app/build.gradle` (idempotent). Install CMake 3.31.6 once through the Android SDK Manager (`sdkmanager "cmake;3.31.6"`).

Recommended Windows flow:

1. Build from a short path such as `D:\b3` (copy the project without `node_modules`, `android`, `dist` and `.git`), then run `npm ci`.
2. `npx expo prebuild --platform android --clean --no-install`
3. `android\gradlew assembleRelease -PreactNativeArchitectures=x86_64 --no-daemon`

Optional extras: set `buildStagingDirectory = file("C:/b/hz")` inside `externalNativeBuild { cmake { ... } }` to move the CMake staging folder to a short path, and enable long paths once as administrator with `reg add HKLM\SYSTEM\CurrentControlSet\Control\FileSystem /v LongPathsEnabled /t REG_DWORD /d 1 /f` plus `git config --system core.longpaths true`.

The `android/` folder is generated and git-ignored. After changing the package name, run `npx expo prebuild --platform android --clean` so it picks up `com.hazelwick.demo.rn`.

## Data layer

Screens depend only on the `Repository` interface (`src/data/repository.ts`).

- `LocalRepository` (default) holds the data in memory, saves it to AsyncStorage after every change, and loads it from the bundled `src/data/seed.json` on first launch. At load every timestamp moves by (now minus the seed anchor 2026-12-06T18:00Z); special windows move by whole shop-local days so they keep their Chicago wall-clock times, and statuses and displayed times both use America/Chicago (times are labelled CST or CDT), and members flagged `birthdayThisMonth` get the current month (shop timezone, America/Chicago) in their date of birth.
- `RemoteRepository` calls the endpoints in the API contract through a configurable base URL. It is only created when "Use server" is switched on in Demo settings, so by default no network call is ever made.
- Business rules (stamps, rewards, claims, birthday treat, duplicate guard, undo window, redeeming, owner numbers) live in pure functions in `src/domain/rules.ts` and use the same error tokens and friendly texts as the spec.
- Demo settings (Welcome and Rewards screens) hold the "Use server" switch, the server address and "Reset demo data", which restores the seed and signs you out.

## Screens

1. Welcome (`/`): wordmark, headline from settings, Join the club and I already have an account
2. Sign in (`/signin`): demo role picker, customer (choose a seeded member, default Ava Demo), staff, owner. No passwords. The choice persists across reloads.
3. Card (`/card`): greeting, stamp card with drop animation and a reward-ready state, active specials carousel with Claim or View code, recent activity
4. Rewards (`/rewards`): stat tiles, Redeem reward, Birthday treat (birthday month only), your codes with a code sheet and QR, history
5. Special detail (`/special/:id`): status, availability, claim or view code, deep link works signed out ("Join to claim", then back)
6. Till (`/till`): look up a member code or an RDM-, BD- or SP- code, credit stamps with a quantity stepper, duplicate-stamp confirmation, undo last stamp, mark a code as redeemed
7. Owner numbers (`/owner/numbers`): members, new this week, active in 30 days, stamps today, 7 and 30 days, redeemed rewards, birthday treats and specials. The other owner tabs are shown as "Skipped in demo".

Skipped for the demo: real sign up and sign in, camera scanning, member QR page, profile, owner staff, specials editor, reward settings, activity feed, customers list and email blasts.

## Project layout

```
src/app          routes (expo-router)
src/data         Repository interface, Local and Remote implementations, seed.json, storage
src/domain       types, rules, time helpers, seed preparation, error tokens
src/state        app provider, useLoad hook
src/ui           theme tokens, components, glyphs, icons, stamp card, QR, code sheet
scripts          make-icons.mjs draws the app icons without image tooling
__tests__        repository, rules and remote tests
```
