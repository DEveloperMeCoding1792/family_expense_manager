# Notification Setup Guide (FCM Push + Resend Email)

> Detailed step-by-step credential configuration and connection testing will be verified interactively during **Phase 10**.

## 1. Browser Push Notifications — Firebase Cloud Messaging (FCM)
- **Service:** Firebase Cloud Messaging (Spark Plan — Free)
- **Website:** https://console.firebase.google.com/
- **Setup Summary:**
  1. Create a Firebase project (Google Analytics optional).
  2. Register a **Web App** in Project Settings → General to obtain `NEXT_PUBLIC_FIREBASE_*` values.
  3. Go to **Cloud Messaging → Web configuration → Web Push certificates** and generate a key pair (`NEXT_PUBLIC_FIREBASE_VAPID_KEY`).
  4. Go to **Project Settings → Service accounts → Generate new private key** to obtain `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, and `FIREBASE_PRIVATE_KEY` for `backend/.env` (never expose this file to Git or the frontend).
- **Important iOS Requirement:** Web Push on iPhone/iPad requires iOS/iPadOS 16.4+ and the user must install the PWA to the Home Screen via Safari.
- **Permission Rule:** The app only asks for browser notification permission when a user explicitly clicks **Enable Notifications**—never on initial page load.

## 2. Transactional Email — Resend
- **Service:** Resend (Free tier: up to 3,000 emails/month)
- **Website:** https://resend.com/
- **Setup Summary:**
  1. Create a Resend account.
  2. Add and verify your sending domain (or use Resend's testing sender only for your own verified account email during development).
  3. Create an API key and place it in `backend/.env` as `RESEND_API_KEY` and configure `EMAIL_FROM`.
- **Reliability Rules:**
  - Every email delivery attempt is recorded in `notification_logs` with `SENT` or `FAILED` + provider error message.
  - Idempotency keys prevent duplicate daily reminders, budget threshold warnings, and monthly reports.
