# Environment Setup — Family Expense Manager

## 1. Local Toolchain Prerequisites
- **Node.js:** v20+ (tested with `v24.14.0`) and `npm`
- **Git:** v2.x+
- **Docker Desktop:** Recommended for running local PostgreSQL (`infrastructure/docker-compose.yml`), or use a free [Supabase](https://supabase.com/) database project.

## 2. Backend Environment Variables (`backend/.env`)
Copy `backend/.env.example` to `backend/.env`. Never commit `.env` to Git.

| Variable | Visibility | Description |
| :--- | :--- | :--- |
| `NODE_ENV` | Public | `development` \| `production` \| `test` |
| `PORT` | Public | Backend HTTP port (default `4000`) |
| `APP_URL` | Public | Backend base URL (used for links/Swagger) |
| `FRONTEND_URL` | Public | Frontend URL for CORS, email links, and invitations (`http://localhost:3000`) |
| `DATABASE_URL` | **Secret** | PostgreSQL connection string (e.g. `postgresql://fem_user:fem_local_password@localhost:5432/family_expense_manager`) |
| `DATABASE_SSL` | Public | `false` locally, `true` for Supabase/production |
| `JWT_ACCESS_SECRET` | **Secret** | Long random secret (32+ chars) for signing access tokens |
| `JWT_REFRESH_SECRET` | **Secret** | Distinct long random secret (32+ chars) for signing refresh tokens |
| `JWT_ACCESS_EXPIRES_IN` | Public | Access token TTL (e.g. `15m`) |
| `JWT_REFRESH_EXPIRES_IN` | Public | Refresh token TTL (e.g. `30d`) |
| `GOOGLE_CLIENT_ID` | Public | Google Cloud OAuth 2.0 Web Client ID for Google Sign-In |
| `SUPABASE_URL` | Public | Supabase project URL (for private file storage) |
| `SUPABASE_SERVICE_ROLE_KEY` | **Secret** | Server-side Supabase service role key (never expose to frontend) |
| `SUPABASE_STORAGE_BUCKET` | Public | Private bucket name (e.g. `family-expense-private`) |
| `RESEND_API_KEY` | **Secret** | Resend transactional email API key |
| `EMAIL_FROM` | Public | Verified sender email address (e.g. `Family Expense Manager <noreply@yourdomain.com>`) |
| `FIREBASE_PROJECT_ID` | Public | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | **Secret** | Firebase Admin SDK service account client email |
| `FIREBASE_PRIVATE_KEY` | **Secret** | Firebase Admin SDK service account private key (`\n`-escaped in `.env`) |
| `PLATFORM_ADMIN_EMAILS` | Public | Comma-separated bootstrap emails allowed Platform Admin access |

## 3. Frontend Environment Variables (`frontend/.env.local`)
Copy `frontend/.env.example` to `frontend/.env.local`. Never put private backend secrets in `NEXT_PUBLIC_*` variables.

| Variable | Visibility | Description |
| :--- | :--- | :--- |
| `NEXT_PUBLIC_API_URL` | Public | Backend API base URL (e.g. `http://localhost:4000/api/v1`) |
| `NEXT_PUBLIC_APP_NAME` | Public | Display name (`Family Expense Manager`) |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | Public | Google Cloud OAuth 2.0 Web Client ID for Google Sign-In |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Public | Firebase Web SDK API key |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Public | Firebase Web Auth domain |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Public | Firebase project ID |
| `NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET` | Public | Firebase storage bucket |
| `NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID` | Public | Firebase Cloud Messaging sender ID |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Public | Firebase Web App ID |
| `NEXT_PUBLIC_FIREBASE_VAPID_KEY` | Public | Web Push certificate (VAPID) public key |

## 4. Starting Local PostgreSQL (Docker)
1. Ensure Docker Desktop is running.
2. Run:
   ```powershell
   docker compose -f infrastructure/docker-compose.yml up -d
   ```
3. Verify health:
   ```powershell
   docker ps
   ```
