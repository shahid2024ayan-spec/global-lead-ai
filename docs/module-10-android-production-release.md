# Module 10 — Android production APK and release

## What is included
- Expo app configuration can receive the EAS project ID through the build environment; no project ID or signing credential is committed.
- EAS production profile builds an installable Android APK with EAS-managed Android signing credentials.
- Manual GitHub Actions workflow validates configuration, runs Expo Doctor and TypeScript checks, builds the APK, downloads it, and stores it as a 30-day workflow artifact.
- Publishing a public GitHub Release is an explicit workflow input and is off by default.
- Existing debug APK workflow remains available for development builds.

## One-time GitHub setup
In repository Settings → Secrets and variables → Actions, add:

**Variables**
- `EAS_PROJECT_ID`: the project ID created by `eas init` for this Expo project.
- `EXPO_PUBLIC_SUPABASE_URL`: the Supabase project URL.
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`: the Supabase publishable key.

**Secret**
- `EXPO_TOKEN`: an Expo access token with permission to build this project.

Do not add Supabase service-role keys, provider API keys, or other server secrets to Expo public variables.

## First-time EAS setup
1. Sign in to the Expo account that will own the app.
2. From `apps/mobile`, run `npx eas-cli@latest init` and create/link the project.
3. Copy the resulting EAS project ID into the GitHub Actions Variable `EAS_PROJECT_ID`.
4. In Expo project → Environment variables, add `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` to the **production** environment used by EAS Build. The GitHub Variables are only used for preflight validation; cloud builds must also receive these values from EAS.
5. Configure EAS Android production credentials. EAS can generate and manage the Android keystore; keep credentials in Expo's secure credential storage.
6. Add the Expo access token to GitHub Actions Secrets as `EXPO_TOKEN`.

## Build and release
1. Open GitHub → Actions → Android Production APK → Run workflow.
2. Leave `publish_github_release` unchecked for the first candidate build.
3. Wait for the EAS build and APK artifact upload to succeed.
4. Download the artifact and test installation, login, email confirmation, password recovery, discovery, CRM and follow-ups on a physical Android device.
5. Only after acceptance testing, run the workflow again with `publish_github_release` checked to publish a public APK download.

## Release gates not implied by a successful build
- Physical-device acceptance testing.
- Supabase Auth redirect URLs and leaked-password protection.
- Two-account RLS isolation and unauthenticated-access tests.
- Live provider tests with valid server-side credentials.
- Secure Module 08 follow-up scheduler configuration.
- Production backend URL and monitoring.
- Google Play publication requires a Play Console account and a separate release process.

A successful EAS build proves that a signed APK was produced; it does not prove live service configuration, business readiness, or a successful physical-device test.
