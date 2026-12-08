# 1Another

A church event discovery and management platform. Browse events from local churches, RSVP, follow churches, and manage recurring event series — available as a web app and on Android & iOS via [Capacitor](https://capacitorjs.com).

## Features

- **Event discovery** — Browse, search, and filter upcoming church events by type, date, and category
- **Event management** — Create, edit, and cancel events with optional registration, capacity limits, and custom attendee fields
- **Series** — Group recurring events into series with configurable cadences (weekly, biweekly, monthly)
- **Churches** — Browse church profiles, view service times, and follow churches
- **Organisers** — groups inside a Church (such as its Youth) that host Events and Series; a small Church hosts everything itself (see `docs/adr/0003`)
- **Roles** — Grants on a Church, Organiser, Series or Event, cascading down the hierarchy, plus platform admins; checked through one CASL Ability (see `GLOSSARY.md` and `docs/adr/0001`)
- **Authentication** — Email/password sign-up and OAuth via [Auth.js v5](https://authjs.dev)
- **Push notifications** — Event reminders sent via FCM to Android and iOS devices, with per-user opt-out preferences
- **Mobile** — Native Android and iOS apps via Capacitor

## Tech Stack

| Layer              | Technology                                                 |
| ------------------ | ---------------------------------------------------------- |
| Framework          | [Next.js 16](https://nextjs.org) (App Router)              |
| Language           | TypeScript                                                 |
| Styling            | Tailwind CSS v4                                            |
| Components         | Radix UI / shadcn                                          |
| Auth               | Auth.js (NextAuth v5)                                      |
| Database           | PostgreSQL via [Prisma](https://www.prisma.io)             |
| Forms              | React Hook Form + Zod                                      |
| File storage       | [Vercel Blob](https://vercel.com/docs/storage/vercel-blob) |
| Mobile             | Capacitor (Android & iOS)                                  |
| Push notifications | Firebase Cloud Messaging (FCM)                             |
| Testing            | Jest + Testing Library                                     |

## Prerequisites

- Node.js 20+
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

# Vercel Blob (photo uploads)
BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."

# Firebase (push notifications)
FIREBASE_PROJECT_ID="your-firebase-project-id"
FIREBASE_CLIENT_EMAIL="firebase-adminsdk@your-project.iam.gserviceaccount.com"
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n...\n-----END PRIVATE KEY-----\n"
```

### 3. Set up the database

```bash
npx prisma migrate dev
npx prisma db seed
```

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
| `npm run lint`          | Run ESLint                           |
| `npm test`              | Run the test suite                   |
| `npm run test:unit`     | Run only the mocked unit tests       |
| `npm run test:db`       | Run only the database tests          |
| `npm run test:watch`    | Run tests in watch mode              |
| `npm run test:coverage` | Run tests with coverage report       |

### Database tests

Files named `*.db.test.ts` run against a real Postgres on the same server as
`DATABASE_URL`, in a database named after it with `_test` appended (override
with `TEST_DATABASE_URL`). Jest migrates that template once, then clones one
database per worker from it. Every test starts from empty tables, and setup
refuses to touch any database whose name does not end in `_test`.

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
    upload/       # POST — generate Vercel Blob client upload token
    push/
      register-token/  # POST — upsert device FCM token for authenticated user
components/
  push-notification-provider.tsx  # Capacitor permission + FCM token registration
  notification-settings.tsx       # Per-user notification preference UI
lib/
  actions/        # Server actions
    notifications.ts  # Save/fetch notification preferences
  data/           # Data fetching helpers
  hooks/          # Custom React hooks
  validations/    # Zod schemas
  firebase-admin.ts        # Firebase Admin SDK singleton
  notifications.ts         # FCM multicast send + stale token cleanup
  schedule-notification.ts # Schedule / cancel ScheduledNotification rows
  notification-types.ts    # Notification type keys and metadata
scripts/
prisma/
  schema.prisma   # Database schema
  seed.ts         # Database seed script
```

## Push Notifications

Push notifications are delivered via [Firebase Cloud Messaging (FCM)](https://firebase.google.com/docs/cloud-messaging) and work on both Android and iOS native builds.

### How it works

1. **Token registration** — When the app opens on a native device, `PushNotificationProvider` requests permission and registers with FCM. The FCM token is sent to `/api/push/register-token` and stored in the `PushToken` table.
2. **Scheduling** — Server actions write rows to the `ScheduledNotification` table when users attend events. Each row contains the user ID, notification type, scheduled time, and message payload.
3. **Delivery** — An external cron service (cron-job.org) calls `GET /api/cron/event-reminders` every minute. The handler checks the user's opt-out preferences and sends via `firebase-admin` `sendEachForMulticast`.
4. **Stale token cleanup** — Tokens that FCM rejects as invalid or unregistered are automatically deleted from the database.

### Notification types

| Type                 | When sent                                                                             |
| -------------------- | ------------------------------------------------------------------------------------- |
| `EVENT_REMINDER`     | Before an event the user is attending (configurable: 1h, 2h, 4h, or 24h — default 2h) |
| `NEW_SERIES_SESSION` | When a new session is added to a series the user follows                              |
| `EVENT_CANCELLED`    | When an event the user is attending is cancelled                                      |

### Firebase setup

1. Create a Firebase project at [console.firebase.google.com](https://console.firebase.google.com).
2. Add Android and iOS apps using bundle ID `com.oneanother.app`.
3. Download `google-services.json` (Android) and `GoogleService-Info.plist` (iOS) and place them in the respective native project directories.
4. Generate a service account key: **Project Settings → Service Accounts → Generate new private key**.
5. Add the three `FIREBASE_*` variables from the downloaded JSON to `.env.local`.

> **Important:** `FIREBASE_PRIVATE_KEY` must use literal `\n` for newlines in `.env.local`, not actual line breaks.

### Cron job setup

Notification delivery runs via a [Vercel Cron Job](https://vercel.com/docs/cron-jobs) configured in `vercel.json`. Vercel automatically generates and injects `CRON_SECRET` — no manual setup required.

The cron runs once per day on Hobby plans, or up to once per minute on Pro. To trigger the endpoint manually during local development:

```powershell
Invoke-RestMethod -Uri "http://localhost:3000/api/cron/process-notifications"
```

### User preferences

Users can opt out of individual notification types at **Profile → Notifications**. All notifications are enabled by default (opt-out model). A `NotificationPreference` row is only written when the user disables a type or saves a custom config (e.g. a non-default `EVENT_REMINDER` lead time); re-enabling with no custom config deletes the row. Preferences are checked at send time, so changes take effect immediately even for already-scheduled notifications.

## Mobile (Capacitor)

The app is configured as a Capacitor project under the app ID `com.oneanother.app`.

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

For local development with a physical device, update the `server.url` in `capacitor.config.ts` to your machine's local IP address.

The app loads the deployed site rather than bundled files. Which site depends on the build:

- `CAP_SERVER_URL` set: that URL (e.g. a Vercel preview share link).
- Otherwise, a development build loads the local dev server above.
- Otherwise, a production build (`NODE_ENV=production`) loads `NEXT_PUBLIC_SITE_URL`. `npx cap sync` fails if neither URL is set, so a release can't ship pointing at nothing.

Native plugins in use: App (Android back button), Push Notifications/FCM, Status Bar, Splash Screen (held until the first page renders), Keyboard (resizes the page; bottom bars hide while it's up), Haptics, Browser (external links open in an in-app browser), Filesystem + Share (CSV export via the share sheet). Their web-side helpers live in `lib/native/` and fall back to web behaviour outside the app.

**Mobile-first UI conventions:** safe-area utilities (`pt-safe`, `pb-safe`, `pb-nav`, `top-below-header`) in `app/globals.css`; `touch-target` grows small controls to a 44px tap area; prefer `NativeSelect` over `Select` and drawers for sheets; use `ExternalLink` for links leaving the app.
