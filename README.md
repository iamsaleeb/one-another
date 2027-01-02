# 1Another

A church event discovery and management platform. Browse events from local churches, RSVP, follow churches, and manage recurring event series — available as a web app and on Android & iOS via [Capacitor](https://capacitorjs.com).

## Features

- **Event discovery** — Browse, search, and filter upcoming church events by type, date, and category
- **Event management** — Create, edit, and cancel events with optional registration, capacity limits, and custom attendee fields
- **Series** — Group recurring events into series with configurable cadences (weekly, biweekly, monthly)
- **Churches** — Browse church profiles, view weekly, special and Passion Week services, and follow churches
- **Organisers** — groups inside a Church (such as its Youth) that host Events and Series; a small Church hosts everything itself (see `docs/adr/0003`)
- **Roles** — Grants on a Church, Organiser, Series or Event, cascading down the hierarchy, plus platform admins; checked through one CASL Ability (see `GLOSSARY.md` and `docs/adr/0001`)
- **Authentication** — Passwordless sign-in with a 8-digit code emailed through [Resend](https://resend.com), on [Auth.js v5](https://authjs.dev). The account is made on the first successful sign-in
- **Push notifications** — Event reminders sent via FCM to Android and iOS devices, with per-user opt-out preferences
- **Mobile** — Native Android and iOS apps via Capacitor

## Tech Stack

| Layer              | Technology                                                          |
| ------------------ | ------------------------------------------------------------------- |
| Framework          | [Next.js 16](https://nextjs.org) (App Router)                       |
| Language           | TypeScript                                                          |
| Styling            | Tailwind CSS v4                                                     |
| Components         | shadcn (Radix UI), animated by [Animate UI](https://animate-ui.com) |
| Auth               | Auth.js (NextAuth v5)                                               |
| Database           | PostgreSQL via [Prisma](https://www.prisma.io)                      |
| Forms              | React Hook Form + Zod                                               |
| File storage       | [Vercel Blob](https://vercel.com/docs/storage/vercel-blob)          |
| Mobile             | Capacitor (Android & iOS)                                           |
| Push notifications | Firebase Cloud Messaging (FCM)                                      |
| Testing            | Jest + Testing Library, Playwright                                  |

## Prerequisites

- Node.js 24+
- PostgreSQL database
- Android Studio or Xcode (for mobile development)
- Firebase project (for push notifications)

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and fill in the required values:

```env
DATABASE_URL="postgresql://user:password@localhost:5432/oneanother"
AUTH_SECRET="your-auth-secret"

# Sign in with 00000000 instead of an emailed code (seeded test accounts)
OTP_DEV_BYPASS=true

# Vercel Blob (photo uploads)
BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."

# Firebase (push notifications)
FIREBASE_PROJECT_ID="your-firebase-project-id"
FIREBASE_CLIENT_EMAIL="firebase-adminsdk@your-project.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

`OTP_DEV_BYPASS=true` makes the server accept the code `00000000` for any
email instead of sending one, which is how the seeded accounts sign in. It is
never honoured when `VERCEL_ENV` is `production`. Leave it unset when your
database holds real accounts. PR previews set it on deploy; any other
deployment needs it set on the Vercel project to use the test code.

### 3. Set up the database

```bash
npx prisma migrate dev
npx prisma db seed
```

The seed wipes the database and fills it with demo data: six Churches and a
mission Church with no admin yet, their Organisers, Series and Events, and a
user for every kind of Grant. With `OTP_DEV_BYPASS=true`, sign in as any of
them with the code `00000000`.

| Sign in as                                              | To see                                                                                                                                                              |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `churchadmin1@example.com`                              | Church admin of St. Mary: both Organisers, and more Access requests than the Manage hub lists at once ("2 more waiting")                                            |
| `churchadmin2@example.com`                              | Church admin of St. Mark: requests on the Church, a Series and an Event; the Annual Church Family Picnic's Helpers History (approved, declined, withdrawn, revoked) |
| `churchadmin3@example.com` … `churchadmin6@example.com` | Church admins of St. George, St. Pishoy, St. Anthony and Archangel Michael                                                                                          |
| `churchteam@example.com`                                | Church Team at St. Mary: creates Events and Series hosted by St. Mary, and runs only those they create                                                              |
| `platformadmin@example.com`                             | Platform admin: reviews Reports, and can open and edit everything                                                                                                   |
| `youthleader@example.com`                               | Organiser Admin of St. Mary Youth, including the Lenten Series it hosts                                                                                             |
| `youthteam@example.com`                                 | Organiser Team of St. Mary Youth: creates Events and Series for the Youth                                                                                           |
| `sundayschool@example.com`                              | Organiser Admin of St. Mary Sunday School                                                                                                                           |
| `seriesmanager@example.com`                             | Series Manager of Lenten Tasbeha Nights: the Series, its sessions and their requests                                                                                |
| `serieseditor@example.com`                              | Series Editor of Young Adults Fellowship: edits the Series and its sessions                                                                                         |
| `eventstaff@example.com`                                | Event Manager of one Event (Friday Midnight Praise): edits, publishes and cancels it, sees its attendees and chooses its Helpers                                    |
| `eventeditor@example.com`                               | Event Editor of the picnic, the role picked when approving their Access request                                                                                     |
| `user@example.com`                                      | A member with a request under review (Book of Acts — Session 3)                                                                                                     |
| `user2@example.com`                                     | A member with no Grants and no requests                                                                                                                             |

The platform admin account in `prisma/seed.ts` is asked only about requests
nobody else can review, here the one at St. Verena. The other demo requesters
(`abanoub@`, `fady@`, `camp1@` … `camp8@` and so on) are in
`prisma/seed-access.ts`.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Scripts

| Command                 | Description                          |
| ----------------------- | ------------------------------------ |
| `npm run dev`           | Start the Next.js development server |
| `npm run build`         | Create a production build            |
| `npm run start`         | Start the production server          |
| `npm run format`        | Format every file with Prettier      |
| `npm run format:check`  | Check formatting                     |
| `npm run lint`          | Run ESLint; warnings fail too        |
| `npm run typecheck`     | Type check with TypeScript           |
| `npm run audit:check`   | Fail on any known vulnerability      |
| `npm test`              | Run the test suite                   |
| `npm run test:unit`     | Run only the mocked unit tests       |
| `npm run test:db`       | Run only the database tests          |
| `npm run test:watch`    | Run tests in watch mode              |
| `npm run test:coverage` | Run tests with coverage report       |
| `npm run test:e2e`      | Run the browser tests                |

CI runs all of these on every PR and on `master`
(`.github/workflows/checks.yml`). The `CI passed` check sums them up.

### Two TypeScript versions

ESLint and `ts-node` can't use TypeScript 7 yet, so two versions are installed,
the way Microsoft recommends:

- `@typescript/native` is TypeScript 7. It provides `tsc`, so `npm run typecheck`
  uses it.
- `typescript` is TypeScript 6. ESLint, `ts-node` and `next build` load it.

Once `typescript-eslint` and `eslint-config-next` accept TypeScript 7, replace
both with `typescript`.

### Prisma stays on 7

`npm outdated` lists `prisma` 8, but it can't be updated alone. Prisma 8 replaces
`@prisma/client` with a new query API and migration system, and `@casl/prisma`,
which the permission checks rely on, doesn't support it yet
([casl#1283](https://github.com/stalniy/casl/issues/1283)).

### Console output in tests

Any console output fails the test that caused it. Fix the cause, or if the
output is the point, expect it with `jest.spyOn` (see `test/console-guard.ts`).

### Database tests

Files named `*.db.test.ts` run against a real Postgres on the same server as
`DATABASE_URL`, in a database named after it with `_test` appended (override
with `TEST_DATABASE_URL`). Jest migrates that template once, then clones one
database per worker from it. Every test starts from empty tables, and setup
refuses to touch any database whose name does not end in `_test`.

### Browser tests

The `e2e/*.e2e.ts` files run at phone size against a production build on port
3100: in Chromium, and in CI also in WebKit, the engine iPhones use. Install
Chromium once:

```bash
npx playwright install chromium
```

`npm run test:e2e` drops, migrates and seeds its own database, then builds and
runs the tests. The database is on the same server as `DATABASE_URL`, named after
it with `_e2e` appended (override with `E2E_DATABASE_URL`, whose database name
must end in `_e2e`). Arguments after `--` go to `playwright test`, so this runs
only the sign-in tests (after the setup sign-ins), in a visible browser:

```bash
npm run test:e2e -- sign-in --headed
```

`E2E_REUSE=1` skips all of that and runs the tests on the last run's database and
build. Use it only when nothing but `e2e/` has changed.

Set `E2E_BROWSER=webkit` to use WebKit (`npx playwright install webkit` first).
On Windows, Playwright's WebKit can crash when a page change animates,
so trust the CI job over a local failure there.

Tests that sign in or ask to help allow for one retry only, so `--retries` above
1 and `--repeat-each` fail on them. A run leaves a build made from the test data
in `.next`, so build again before `npm run start`.

In CI, Chromium's tests are split over three jobs, and WebKit's, which is slower,
over six. Each job uploads its report
as an artifact, such as `playwright-report-webkit-2`. Download and unzip it, then open it with:

```bash
npx playwright show-report path/to/unzipped-folder
```

Every user journey gets a browser test. Edge cases go in Jest.

## Deployments

| Where      | When                                                                 |
| ---------- | -------------------------------------------------------------------- |
| Preview    | Every PR, once its checks pass                                       |
| Staging    | Every merge to `master`, once its checks pass (`deploy-staging.yml`) |
| Production | Merging the Release Please PR (`deploy.yml`), and only then          |

Staging is https://staging.one-another.app. Each deploy rebuilds its database and
seeds it, so anything entered there is lost at the next merge. Once production is
live, take `reset` out of `deploy-staging.yml`, so that staging tries each
migration on existing data first. The seeded
accounts sign in with `00000000`, as on previews.

All three run the same steps (`deploy-to-vercel.yml`): check that the
environment's variables are set, migrate, deploy, smoke test. Staging and
production need one more variable than previews, `NEXT_PUBLIC_SITE_URL`.
The smoke test also fails if the app's database is missing the newest migration,
which usually means GitHub and Vercel hold different `DATABASE_URL`s.

A production deploy waits for CI on the release commit, runs the migrations,
builds without going live, smoke tests that build, then promotes it.

- **Retry a failed deploy:** run the "Deploy production" workflow with the
  release tag.
- **Undo a deploy:** Instant Rollback in Vercel. It doesn't undo migrations, so a
  migration must never break the release before it: remove a column one release
  after the code stops using it. Until the app launches, a migration may break
  the release before it, as there is no data to protect; a release that does
  can't be rolled back to the one before.
- **Never seed production:** the seed creates demo users.

Production deploys, and staging deploys when the app has changed, then build the
Android app: see
[Android builds](#android-builds).

## Project Structure

```
app/
  (app)/          # Authenticated app routes
    churches/     # Church browsing & profiles
    events/       # Event detail pages
    my-events/    # Attended & created events
    manage/       # Manage dashboard (anyone holding a Grant)
    series/       # Event series
    admin/        # Admin panel
    profile/
      notifications/   # User notification preferences page
  (auth)/         # Unauthenticated routes (login, register)
  api/
    auth/         # Auth.js route handler
    cron/
      notification-sweeper/  # POST — scheduled notification recovery
    queues/       # Private queue consumers for notification triggers and pushes
    upload/       # POST — generate Vercel Blob client upload token
    push/
      register-device/ # POST — upsert device installation id for authenticated user
domains/
  notifications/  # Triggers, type registry, delivery, preferences and their UI
lib/
  actions/        # Server actions
  data/           # Data fetching helpers
  hooks/          # Custom React hooks
  validations/    # Zod schemas
  firebase-admin.ts        # Firebase Admin SDK singleton
scripts/
prisma/
  schema.prisma   # Database schema
  seed.ts         # Database seed script
```

## Push Notifications

Push notifications are delivered via [Firebase Cloud Messaging (FCM)](https://firebase.google.com/docs/cloud-messaging) and work on both Android and iOS native builds.

### How it works

1. **Permission** — The app never asks on opening. After someone registers for or saves an event, saves a series or follows a church, `PushDrawer` offers pushes, and only its "Turn on" opens the system dialog, which an iPhone shows once ever. While pushes are off, `PushOffCard` in the inbox and in **Profile → Notifications** turns them on, through the phone's settings if need be.
2. **Device registration** — Once pushes are allowed, `PushNotificationProvider` registers the signed-in user's device with FCM. Its [Firebase installation ID](https://firebase.google.com/docs/cloud-messaging/migrate/tokens-to-fids) (FID) is sent to `/api/push/register-device` and stored in the `PushDevice` table. `@capacitor/push-notifications` only knows FCM tokens, so our own small native plugin, `AppPush`, does the registering.
3. **Triggers** — When something happens, or falls due later, the change that causes it records a `NotificationTrigger` row in the same database transaction. A reminder is a trigger with a future time.
4. **Fan-out** — The trigger goes on the `notification-triggers` [Vercel Queues](https://vercel.com/docs/queues) topic, delayed until it is due. Its consumer works out who should hear, adds an inbox item for each of them and puts their pushes on the `notification-push` topic.
5. **Delivery** — The `notification-push` consumer checks the user's opt-out preferences and sends via `firebase-admin` `sendEachForMulticast`, retrying failures.
6. **Stale device cleanup** — Devices whose FID FCM no longer knows, such as after an uninstall, are deleted from the database.

The consumers are `app/api/queues/*`, declared as triggers in `vercel.json`.

### Notification types

Each type is defined in `domains/notifications/registry/`.

| Type                    | When sent                                                                             |
| ----------------------- | ------------------------------------------------------------------------------------- |
| `EVENT_REMINDER`        | Before an event the user is attending (configurable: 1h, 2h, 4h, or 24h — default 2h) |
| `NEW_SERIES_SESSION`    | When a new session is added to a series the user follows                              |
| `EVENT_CANCELLED`       | When an event the user is attending is cancelled                                      |
| `ROLE_REQUEST_RECEIVED` | When someone requests a role the user can review                                      |
| `ROLE_REQUEST_OUTCOME`  | When the user's role request is approved or denied                                    |

### Firebase setup

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
2. Add Android and iOS apps using bundle ID `com.oneanother.mobile`, and a second Android app, `com.oneanother.mobile.staging`. The one `google-services.json` covers both Android apps.
3. Download `google-services.json` (Android) and `GoogleService-Info.plist` (iOS) and place them in the respective native project directories. In Xcode, add the iOS file to the App target, and add the **Push Notifications** capability to it: without the capability an iPhone can't register for pushes.
4. Generate a service account key: **Project Settings → Service Accounts → Generate new private key**.
5. Add the three `FIREBASE_*` variables from the downloaded JSON to `.env.local`.

> **Important:** `FIREBASE_PRIVATE_KEY` must use literal `\n` for newlines in `.env.local`, not actual line breaks.

### Scheduled sweeper

A static [Vercel Schedule](https://vercel.com/docs/schedules), `notification-sweeper` in `vercel.json`, runs every 15 minutes. It queues triggers that have come within six days of being due (the queue keeps a message for seven), and re-sends triggers and pushes that are overdue because a message was lost. Its function has the `schedule/v1beta` trigger, so on Vercel it has no public URL and only the scheduler can call it: there is no secret to configure. Schedules start active in production and inactive in preview and staging.

To run it once in production, use `vercel schedules invoke notification-sweeper`.

### Local development

Outside a Vercel deployment (a pulled `.env.local` included) there is no queue, so queued work runs in-process as soon as the request that caused it finishes. A delayed trigger, such as a reminder, can't be held, and nothing runs the sweeper locally: once it is due, run the sweeper by hand to send it (it picks up a trigger 15 minutes after it was due). Send the headers the scheduler would:

```powershell
Invoke-RestMethod -Method Post -Uri "http://localhost:3000/api/cron/notification-sweeper" -Headers @{
  "ce-specversion" = "1.0"
  "ce-type" = "com.vercel.schedule.v1beta"
  "ce-source" = "local"
  "ce-id" = "local"
  "ce-vssscheduledat" = (Get-Date).ToUniversalTime().ToString("o")
  "ce-vssscheduleid" = "local"
  "ce-vssschedulename" = "notification-sweeper"
  "ce-vssnamespace" = "default"
  "ce-vssschedulesource" = "static"
  "ce-vssexpression" = "*/15 * * * *"
}
```

Pushes also need the Firebase credentials above. The inbox works without them.

### User preferences

Users can opt out of the push for each notification type at **Profile → Notifications**; the inbox item still appears. All pushes are enabled by default (opt-out model). A `NotificationPreference` row is only written when the user disables a type or saves a custom config (e.g. a non-default `EVENT_REMINDER` lead time); re-enabling with no custom config deletes the row. Preferences are read when a notification goes out, so changes apply to reminders already scheduled.

## Mobile (Capacitor)

The app is configured as a Capacitor project under the app ID `com.oneanother.mobile`. Android staging and local builds are a separate app, `com.oneanother.mobile.staging`, named "1Another Staging". It is for our own phones, beside the real app, and isn't on Google Play.

**Android:**

```bash
npx cap sync android
npx cap open android
```

**iOS:**

```bash
npx cap sync ios
npx cap open ios
```

Development builds load the server set by `server.url` in `capacitor.config.ts`. Production builds (`NODE_ENV=production`) refuse to sync without `CAP_SERVER_URL`. To point a build somewhere else, such as your machine's local IP address or a Vercel preview, set `CAP_SERVER_URL` when syncing:

```bash
CAP_SERVER_URL="http://192.168.0.10:3000" npx cap sync android
```

For a local IP address, also add the host to `allowedDevOrigins` in `next.config.ts`. Otherwise the page loads but buttons don't respond.

Syncing against an `http://` address changes `AndroidManifest.xml` and adds `network_security_config.xml`, to allow plain HTTP. Don't commit either.

### Links that open the app

Links to an Event, Series, Church or Organiser open the app when it is installed, and the website when it isn't. The phone only does this once the site says the app is its own, in a file under `/.well-known`. Each file answers 404 until its variables are set in Vercel, for staging and production separately. They aren't secret. Redeploy after changing them.

**Android** reads `/.well-known/assetlinks.json`:

- `ANDROID_APP_ID`: `com.oneanother.mobile.staging` for staging, `com.oneanother.mobile` for production.
- `ANDROID_CERT_FINGERPRINTS`: SHA-256 fingerprints, separated by commas. Our upload key's, from `keytool -list -v -keystore staging.jks`, is for the `.apk`. The real app also needs Google Play's, from Play Console under App integrity → App signing key certificate, for installs from Play.

Android checks the file when it installs the app. To see what it decided:

```bash
adb shell pm get-app-links com.oneanother.mobile.staging
```

**iOS** reads `/.well-known/apple-app-site-association`, from `APPLE_APP_ID`: the Apple team's ID, a dot and the bundle ID, such as `ABCDE12345.com.oneanother.mobile`. Associated domains need a paid Apple Developer team, so this is untested until there is one, and building for a real iPhone needs that team too, in Debug as well. The app takes links to `www.one-another.app`; for a staging build, pass `APP_LINK_HOST=staging.one-another.app` to `xcodebuild`.

An app opens only links to the site it was built for. To try a link against a local server, send it straight to the app:

```bash
adb shell am start -a android.intent.action.VIEW -d "http://192.168.0.10:3000/events/<id>" -n com.oneanother.mobile.staging/com.oneanother.mobile.MainActivity
```

### Android builds

`build-android.yml` builds the signed app after each release, and after a merge that changes the app. The app opens the website, so most merges don't: `scripts/app-commit.sh` says what counts. Download it from the run's page on GitHub, under **Artifacts**, within 90 days.

| After a deploy to | Run            | Files                                                   |
| ----------------- | -------------- | ------------------------------------------------------- |
| Staging           | CI             | `.apk` to install directly                              |
| Production        | Release Please | `.aab` for Google Play, and an `.apk` of the same build |

- **Install an APK:** open it on the phone and allow installs from that source. Staging and production are separate apps, so both can be installed. Google Play signs its copies with a different key, so uninstall one from Play before installing the `.apk` of the same app, and the other way round.
- **Publish:** upload the production `.aab` to 1Another in Play Console. Testers get the real app too, through its testing tracks. The staging app never goes there.
- **Test the real app before its site is live:** run the "Build Android" workflow from `master` with `production` and "internal testing" ticked. It builds the real app, `com.oneanother.mobile`, opening staging, with a version ending in `-internal` and the commit that last changed the app. Upload its `.aab` to the internal testing track only, and never promote it: it would show the public a site with demo data. Play refuses the same app twice, so build again only once it has changed. Its version code is numbered as staging's is, lower than any release's, so the first release replaces it on testers' phones.
- **Retry a failed build:** run the "Build Android" workflow from `master`, with the release tag for production. It doesn't deploy the site again.
- **Version:** comes from `package.json`. The version code is `major * 1000000 + minor * 1000 + patch`, so 0.20.0 is 20000. Play accepts each code once, so replacing an uploaded build takes a new release. Staging builds use the number of commits on `master` up to the last one that changed the app, so each new one installs over the last, and the same app keeps its version. A release always gets a new version, as the site has the same one; its run page says when the app itself is unchanged and needs no upload.

Both builds refuse a commit that isn't on `master`. The signing keys are secrets of the GitHub environments `staging` and `production`. To set one up, run this in PowerShell, outside the repo, for each environment with its own key:

```powershell
keytool -genkeypair -keystore staging.jks -storetype PKCS12 -alias upload -keyalg RSA -keysize 4096 -validity 10000
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$PWD\staging.jks")) | gh secret set ANDROID_KEYSTORE_BASE64 --env staging --repo iamsaleeb/one-another
gh secret set ANDROID_KEYSTORE_PASSWORD --env staging --repo iamsaleeb/one-another
```

**Keep the `production` key and its password somewhere safe outside GitHub.** GitHub never shows a secret again, and Play takes only uploads signed with this key until Google resets it.
