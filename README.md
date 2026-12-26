# ZikriyonAI — full-stack app (Next.js + Prisma + PostgreSQL)

**ZikriyonAI** · Zikr-E-Ameen Innovations & Programming Corporation (**ZEAIPC**) · Founder **Arman Ansari**
Frontend **https://zikriyonai.zeaipc.in** (Vercel) · Public API **https://api.zikriyonai.zeaipc.in/v1** · Support `support@zeaipc.in`

A **single Next.js (App Router, TypeScript) application** where the frontend *and* the backend are real: real accounts,
real streaming from your EC2 gateway, real UPI orders, real wallet accounting, real API-key management. No mock data, no
fake AI, no client-only state.

### The UI is your original design, verbatim

The interface is **not** a re-skin. It is your `public/index.html` design, ported to React without touching a single
visual rule:

* `src/styles/legacy.css` — the entire `<style>` block of `public/index.html` (design tokens, Light/Dark/Blue themes,
  splash, `.head`, `.brand-text`, `.welcome` + conic-gradient orb, `.suggestion`, `.msg-bubble`, `.msg-time`,
  `.code-block`, composer, `.drawer`, `.modal`, animations) copied **byte for byte**.
* `src/styles/features.css` — your `public/zikriyon-features.css` copied byte for byte (`.zik-pill`, `.zik-nav`,
  `.zik-nav-item`, `.zik-stat`, `.zik-grid3`, `.zik-bar`, `.zik-item`, `.zik-kv`, `.zik-code`, `.zik-warn`, `.zik-note`,
  `.zik-center`, `.zik-sheet-ico`, `.zik-plan`, …).
* The DOM is the original markup: `.head` with brand + credit `.zik-pill`, `#splash`, `#welcome` with the orb and four
  suggestion cards, `.message.user-message` / `.message.bot-message` bubbles with `.msg-time` and `.message-actions`,
  the bottom `.composer` with `.model-pill`, the `.drawer` with the two-column `.zik-nav` grid, and the model / settings /
  profile / auth modals.
* Fonts are the same `<link>` tags: **Inter** (300–900), **JetBrains Mono** (400,500), **Material Symbols Rounded**.
* Themes: Light / Dark / Blue via `body[data-theme]`, plus the two accent colour pickers — both persisted in
  `localStorage` and applied before first paint.
* Only the behaviour behind the markup changed: the panels now call the real Next.js API instead of Firebase/localStorage.

---

## 1. What works

| Area | Route(s) | Notes |
|---|---|---|
| Streaming chat | `/`, `POST /api/chat` | SSE proxy to `${ZIKRIYON_API_URL}/v1/chat/completions` with `stream: true`; Stop button aborts the upstream request; Markdown + highlighted code blocks + copy button; chats saved to `Conversation`/`Message`. `maxDuration = 60` for Vercel. |
| Auth | `/login`, `/signup`, `/api/auth/*` | bcrypt hashes, HttpOnly JWT session cookie backed by a `Session` row (revocable on logout), `USER`/`ADMIN` roles, Zod validation, per-IP rate limits. |
| Google sign-in | `Continue with Google` in the auth modal + `/login` | Firebase popup → ID token → `POST /api/auth/firebase` → token verified against Google's certificates → Postgres user upserted (`firebaseUid`, `photoUrl`, `provider`) → same HttpOnly session cookie. Same email = accounts linked, wallet untouched. |
| Firebase mirror | `src/lib/firebase.ts`, `firestore.rules`, `database.rules.json` | Optional `users/{uid}` profile mirror in Firestore and `status/{uid}` presence in Realtime Database. Money, credits, orders and keys stay in Postgres only. |
| Guests | `/` | `GUEST_DAILY_MESSAGES` free messages/day per IP+UA, counted in the `GuestQuota` table. |
| Wallet & credits | `/billing`, `/api/billing/*` | 1 ZIK Credit = ₹0.01. Balance, ledger, daily login reward, referral codes, student requests, order history. |
| UPI billing | `/api/billing/order`, `/api/billing/submit-utr` | Creates a `pending` `Order` with a unique `ZEA-XXXXXXXX` id, returns a UPI deep link + QR (generated server-side), accepts a 12-digit UTR (duplicate UTRs rejected). |
| Owner panel | `/admin`, `/api/admin/*` | Approve (atomic wallet credit + `CreditTransaction`, idempotent) or reject UTR orders, review student verifications, browse users, watch recent usage. |
| API keys | `/keys`, `/api/keys*` | `POST /admin/keys` on the gateway with `X-Admin-Token`; only `{userId, keyId, name, prefix, rpm, dailyRequests, dailyTokens, status, createdAt}` is stored — the raw `sk-arc-…` value is shown once and never persisted. Revoke calls `DELETE /admin/keys/{id}`; usage is read from `/admin/usage?days=7`. The dashboard also prints ready-to-paste cURL / Python / JavaScript examples against the **public** API base. |
| Support | `/policies`, `POST /api/support` | Writes a real `SupportTicket` row. |
| Policies | `/policies` | FAQ, refund, fair-use, credit-advance, privacy and terms text carried over from `zikriyon-panels.js` and `zikriyon-catalog.js`. |
| Assets & branding | `/public` | `zikriyon.png`, `ZikriyonAI.img`, `manifest.json`, `twa-manifest.json`, `sw.js`, `icons/**`, `screenshots/**`, `.well-known/assetlinks.json`, plus the original `zikriyon-catalog.js`. |

The whole plan/pack catalog (68 items, groups, entitlements, pricing, rewards) is **not re-typed**:
`src/lib/catalog-data.js` is your `zikriyon-catalog.js` verbatim (only the UMD wrapper became an ES export), and
`src/lib/catalog.ts` adds types and the per-turn cost formula.

### Two different API hosts (on purpose)

| Variable | Who uses it | Value |
|---|---|---|
| `ZIKRIYON_API_URL` | **server only** — `/api/chat`, `/api/keys`, `/admin/keys`, `/admin/usage` | `https://api.zikriyonai.zeaipc.in.net` |
| `NEXT_PUBLIC_API_BASE_URL` | **shown to users** on `/keys`, docs, cURL/Python/JS examples | `https://api.zikriyonai.zeaipc.in/v1` |

The `...net` host is never rendered in the UI; only the public `/v1` base is.

---

## 2. Run it locally

PostgreSQL is required (Neon free tier takes a minute):

```bash
unzip zikriyonai.zip && cd zikriyonai
npm install
cp .env.example .env        # then edit .env — DATABASE_URL must point at Postgres
npm run setup               # prisma generate + db push + create the owner account
npm run dev                 # http://localhost:3000
```

Production build locally:

```bash
npm run build && npm start
```

### `.env`

| Variable | Meaning |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string. On Vercel + Neon use the **pooled** URL with `?sslmode=require&connection_limit=1`. |
| `SESSION_SECRET` | 32+ random chars. `openssl rand -base64 48`. |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` / `ADMIN_NAME` | Owner account created by `npm run db:seed`. |
| `ZIKRIYON_API_URL` | Internal gateway, `https://api.zikriyonai.zeaipc.in.net` (server-side only). |
| `ZIKRIYON_MASTER_KEY` | `sk-arc-…` bearer used server-side for chat and `/v1/models`. |
| `ZIKRIYON_ADMIN_TOKEN` | `X-Admin-Token` for `/admin/keys` and `/admin/usage`. |
| `ZIKRIYON_MODEL` | Default model id (`zikriyonai-7b`). |
| `FIREBASE_PROJECT_ID` | `zikriyon-ai` (default). Used to verify Google ID tokens. |
| `NEXT_PUBLIC_APP_URL` | `https://zikriyonai.zeaipc.in` — cookies, metadata, share links. |
| `NEXT_PUBLIC_API_BASE_URL` | `https://api.zikriyonai.zeaipc.in/v1` — public API base shown in the UI. |
| `UPI_ID` / `UPI_NAME` | `zikreameen@okhdfcbank` / `Zikriyon AI`. |
| `GUEST_DAILY_MESSAGES`, `SIGNUP_BONUS_CREDITS`, `DAILY_LOGIN_REWARD_CREDITS` | Free allowances. |

No secret reaches the browser: `ZIKRIYON_MASTER_KEY`, `ZIKRIYON_ADMIN_TOKEN` and `SESSION_SECRET` are read only in
server modules (`src/lib/env.ts`) and are never prefixed `NEXT_PUBLIC_`.

---

## 3. Deploy the frontend on Vercel

1. **Create the database** (Neon or Supabase). Copy the **pooled** connection string.
2. **Import the repo** at <https://vercel.com/new> → framework preset **Next.js** (auto-detected). Root directory `/`.
3. **Add the environment variables** below (Project → Settings → Environment Variables), for Production *and* Preview.
4. **Deploy.** `postinstall` runs `prisma generate`; the build runs it again. Nothing else is needed on Vercel.
   `vercel.json` ka build command `node scripts/vercel-build.mjs` hai (dashboard ki setting ko override karta hai).
   Wo script pehle `prisma db push --skip-generate` chalati hai (retry ke saath) — schema apne aap sync ho jata hai —
   aur phir `npm run build` (prisma generate + next build). Agar db push fail ho jaye (Prisma Postgres free tier par
   kabhi `too many connections for role "prisma_migration"` aata hai) to build rukta nahi, warning ke saath aage badh
   jaata hai; aise case me ek baar khud chalao:

   ```bash
   DATABASE_URL="postgresql://…" npx prisma db push
   ```
5. **Create the tables + owner account once** from your machine (Vercel never runs migrations):

   ```bash
   DATABASE_URL="postgresql://…pooled…" npx prisma db push
   DATABASE_URL="postgresql://…pooled…" ADMIN_EMAIL="zikreameen@gmail.com" ADMIN_PASSWORD="…" node prisma/seed.mjs
   ```

6. **Domain**: Vercel → Settings → Domains → add `zikriyonai.zeaipc.in`, then point the CNAME at
   `cname.vercel-dns.com` in your DNS.

### Environment variables to paste into Vercel

| Key | Value | Environment |
|---|---|---|
| `DATABASE_URL` | `postgresql://user:pass@ep-xxx-pooler.region.aws.neon.tech/neondb?sslmode=require&connection_limit=1` | Production, Preview |
| `SESSION_SECRET` | 48+ random chars (`openssl rand -base64 48`) | Production, Preview |
| `ADMIN_EMAIL` | `zikreameen@gmail.com` | Production |
| `ADMIN_PASSWORD` | a strong password (only needed for the one-off seed) | Production |
| `ADMIN_NAME` | `Arman Ansari` | Production |
| `ZIKRIYON_API_URL` | `https://api.zikriyonai.zeaipc.in.net` | Production, Preview |
| `ZIKRIYON_MASTER_KEY` | your `sk-arc-…` master key | Production, Preview |
| `ZIKRIYON_ADMIN_TOKEN` | your gateway admin token | Production, Preview |
| `ZIKRIYON_MODEL` | `zikriyonai-7b` | Production, Preview |
| `NEXT_PUBLIC_APP_URL` | `https://zikriyonai.zeaipc.in` | Production, Preview |
| `NEXT_PUBLIC_API_BASE_URL` | `https://api.zikriyonai.zeaipc.in/v1` | Production, Preview |
| `NEXT_PUBLIC_SUPPORT_EMAIL` | `support@zeaipc.in` | Production, Preview |
| `UPI_ID` | `zikreameen@okhdfcbank` | Production |
| `UPI_NAME` | `Zikriyon AI` | Production |
| `GUEST_DAILY_MESSAGES` | `3` | Production, Preview |
| `SIGNUP_BONUS_CREDITS` | `500` | Production, Preview |
| `DAILY_LOGIN_REWARD_CREDITS` | `25` | Production, Preview |
| `REFERRAL_REWARD_CREDITS` | `200` | Production, Preview |

After changing any `NEXT_PUBLIC_*` value you must redeploy — they are inlined at build time.

### Vercel notes

* `/api/chat` sets `maxDuration = 60` (Hobby ceiling). On Pro you can raise it to 300 if you want longer answers.
* Every route that touches the database declares `dynamic = 'force-dynamic'`, so nothing is cached at build time.
* Serverless functions are short-lived: the in-memory rate limiter (`src/lib/ratelimit.ts`) is per instance. That is
  acceptable for launch; move it to Upstash Redis if you need exact global limits.
* SQLite is gone from the schema — the datasource is `postgresql` only.

### Alternative: your own server (PM2 + Nginx/Caddy or Docker)

`ecosystem.config.js`, `Dockerfile`, `deploy/nginx.conf` and `deploy/Caddyfile` are included if you ever want to run the
whole app on the EC2 box instead of Vercel (same env vars, `DATABASE_URL` pointing at your Postgres). Nginx config already
disables proxy buffering so SSE arrives token by token.

---

## 3b. Firebase (Google login) — ek baar ka setup

Client config `src/lib/firebase.ts` me hardcoded hai, wahi project jo pehle tha (`zikriyon-ai`).
Console me sirf teen cheezein check karni hain:

1. Authentication → Sign-in method → **Google** enable.
2. Authentication → Settings → Authorized domains: `zikriyonai.zeaipc.in`, `localhost`, aur Vercel preview domain.
3. Firestore aur (optional) Realtime Database bana do, phir rules deploy karo:

```bash
npm i -g firebase-tools
firebase login
firebase use zikriyon-ai
firebase deploy --only firestore:rules,database
```

`firestore.rules` / `database.rules.json` repo me hain aur default-deny hain — sirf apna `users/{uid}`
aur apna `status/{uid}` likha ja sakta hai. Detail: `docs/FIREBASE.md`.

Vercel par `FIREBASE_PROJECT_ID=zikriyon-ai` add kar dena (default bhi yahi hai).

## 3c. Android APK (Capacitor + GitHub Actions)

App Capacitor shell hai jo deployed site load karta hai (`capacitor.config.ts` → `server.url`),
offline par `mobile/www/index.html` dikhata hai.

* App ID: `in.zeaipc.zikriyon` · App name: **Zikriyon AI**
* Keystore: `android/zeaipc-release.keystore` (PKCS12) · alias **ZEAIPC** · store + key password **ZEAIPC**
* Workflow: `.github/workflows/android.yml` — har `main` push, tag `v*` ya manual run par
  JDK 21 + Android SDK ke saath `assembleRelease` chalata hai, signature `apksigner` se verify karta hai,
  APK artifact upload karta hai; tag push par GitHub Release me bhi attach karta hai.

APK lena:

```
GitHub → Actions → "Android signed APK" → latest run → Artifacts → zikriyonai-release-apk
```

Local build (Android Studio ya SDK wale machine par):

```bash
npm ci && npx cap sync android
cd android && ./gradlew assembleRelease
# APK: android/app/build/outputs/apk/release/app-release.apk
```

> **Zaroori baat:** keystore repo me commit hai kyunki password `ZEAIPC` hai — iska matlab jiske paas repo
> access hai wo aapke naam se APK sign kar sakta hai, aur Play Console me wahi key hamesha chahiye hogi.
> Agar repo public rahega to Play App Signing on karke ise upload key banao, ya CI secrets
> (`ZEAIPC_KEYSTORE` = base64, `ZEAIPC_STORE_PASSWORD`, `ZEAIPC_KEY_ALIAS`, `ZEAIPC_KEY_PASSWORD`) se
> override kar do. Keystore kho gaya to Play par update nahi de paoge.

Play Store ke liye AAB chahiye to workflow me `assembleRelease` ki jagah `bundleRelease` kar do
(`android/app/build/outputs/bundle/release/app-release.aab`).

## 3d. React Native app (`mobile-rn/`)

Do alag Android apps hain, dono ek hi backend use karti hain:

| | `android/` (Capacitor) | `mobile-rn/` (React Native / Expo) |
|---|---|---|
| UI | Web app WebView me | Native screens (View/Text/FlatList) |
| Design | 100% same (same CSS) | Same design tokens (`mobile-rn/src/theme.ts` — legacy.css se copy) |
| Size | chhota (~3.4 MB) | bada (~25-30 MB) |
| Release | `apk-latest` tag | `rn-latest` tag |

Screens: chat (welcome + streaming + drawer), login/signup, keys, billing (plans + UPI + UTR), policies, settings (Light/Dark/Blue), admin (owner).

Kaise chalayein:

```bash
cd mobile-rn
npm install
npx expo start          # Expo Go ya emulator
npx expo run:android    # local device (Android SDK chahiye)
```

APK (GitHub Actions): push `mobile-rn/**` ya workflow manually chalao → **Actions → "React Native APK (Expo)"** →
`zikriyonai-rn-apk` artifact, aur `rn-latest` release me bhi attach hota hai.

Notes:
* API base `mobile-rn/src/api.ts` me hai (`EXPO_PUBLIC_APP_URL`, default `https://zikriyonai.zeaipc.in`).
* Session cookie AsyncStorage me rakhi jaati hai aur har request me `Cookie` header se bheji jaati hai.
* SSE (streaming) `XMLHttpRequest.onprogress` se parse hota hai, kyunki RN ka `fetch` stream nahi padh sakta.
* Catalog ke liye naya read-only endpoint: `GET /api/billing/catalog`.
* Google sign-in abhi web app par hai (Firebase popup); native app me email/password se login hota hai — same account.

## 3e. EC2 idle auto-stop (paise bachane ke liye)

Jab pichle `IDLE_MINUTES` (default 30) minute me koi chat/API request na aaye, EC2 khud
shutdown ho jata hai (EC2 → Stop = $0/hr compute; models aur data disk par safe rehte hain).
Boot ke baad 5 minute ka grace period hota hai taaki server start hote hi band na ho.

Script: `deploy/auto-stop-idle.sh` — last activity `atomicarc-gateway` ke SQLite
`/data/gateway.db` ke `usage_logs` table se padhta hai (fallback: gateway log file ka mtime).

**Install (EC2 par, 2 commands):**

```bash
sudo install -m 755 deploy/auto-stop-idle.sh /opt/atomicarc/auto-stop-idle.sh
( sudo crontab -l 2>/dev/null; echo "*/5 * * * * /opt/atomicarc/auto-stop-idle.sh >> /var/log/auto-stop-idle.log 2>&1" ) | sudo crontab -
```

Test karne ke liye (shutdown nahi hoga):

```bash
DRY_RUN=1 IDLE_MINUTES=0 GRACE_MINUTES=0 /opt/atomicarc/auto-stop-idle.sh
```

Badalna ho to cron line me env daal do: `IDLE_MINUTES=45 /opt/atomicarc/auto-stop-idle.sh`.
Root cron se chalta hai, isliye `sudo shutdown` ke liye sudoers ki zaroorat nahi.

Note: `/api/status` (header badge) sirf `GET /health` ping karta hai — wo `usage_logs` me
nahi likha jaata, isliye status badge server ko jagta nahi rakhta.

## 4. HTTP API (all under `/api`)

| Method | Path | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/signup` | — | Create account (+ welcome credits, optional `referral`). |
| POST | `/auth/login` | — | Sign in, sets the session cookie. |
| POST | `/auth/firebase` | — | Exchange a Firebase ID token (Google) for our session cookie. |
| POST | `/auth/logout` | cookie | Revokes the session row. |
| GET | `/auth/me` | optional | Current user, balance, guest allowance, default model. |
| POST | `/chat` | optional | SSE stream: `meta` → `delta`… → `done` (or `error`). Guests limited per day. |
| GET/POST | `/conversations` | user | List / create chats. |
| GET/PATCH/DELETE | `/conversations/{id}` | user | Read messages, rename, delete. |
| GET | `/models` | — | Model list from the gateway (falls back to `ZIKRIYON_MODEL` with a warning). |
| GET/POST | `/keys` | user | List keys / create one on the gateway. |
| DELETE | `/keys/{id}` | user | Revoke on the gateway + mark revoked. |
| GET | `/keys/usage?days=7` | user | Gateway usage mapped to your keys. |
| GET | `/billing/overview` | user | Balance, ledger, orders, referral, student state. |
| POST | `/billing/order` | user | Create a `pending` order + UPI link + QR. |
| POST | `/billing/submit-utr` | user | Attach the 12-digit UTR (unique). |
| POST | `/billing/daily-reward` | user | Claim once per UTC day. |
| GET | `/billing/orders` | user | Order history. |
| GET/POST | `/billing/student` | user | Student verification. |
| POST | `/support` | optional | Support / refund / bug ticket. |
| GET | `/admin/stats` | ADMIN | Totals, recent usage, recent users. |
| GET | `/admin/orders?status=` | ADMIN | `submitted` (default), `pending`, `paid`, `rejected`, `all`. |
| POST | `/admin/orders/action` | ADMIN | `{orderId, action: "approve" \| "reject", reason?}`. |
| GET | `/admin/students?status=` | ADMIN | Student requests. |
| POST | `/admin/students/action` | ADMIN | Approve / reject a request. |
| GET | `/admin/users?q=` | ADMIN | User list with balances and counts. |

Chat cost per turn: `modelBase + ceil(promptChars/1000) + 3 × ceil(completionChars/1000)` credits (the same formula as
`PRICING` in your catalog). The exact charge and token counts are written to `UsageLog` and shown under each answer.

### Calling the public API

```bash
curl https://api.zikriyonai.zeaipc.in/v1/chat/completions \
  -H "Authorization: Bearer sk-arc-..." \
  -H "Content-Type: application/json" \
  -d '{"model":"zikriyonai-7b","stream":true,"messages":[{"role":"user","content":"Hello"}]}'
```

`GET https://api.zikriyonai.zeaipc.in/v1/models` lists the served model.

### Official Python SDK — `zeaipc`

```bash
pip install zeaipc
```

```python
from zeaipc import ZikriyonAI

client = ZikriyonAI(api_key="sk-arc-YOUR_KEY")
print(client.chat("Namaste, tum kaun ho?"))

# Streaming
for chunk in client.stream("Apna intro 2 lines mein do"):
    print(chunk, end="", flush=True)
```

Keys `/keys` dashboard se banao (`sk-arc-…` sirf ek baar dikhta hai).

---

### Firebase chat mirror (Firestore + Realtime Database)

Har chat Postgres ke saath-saath Firebase me bhi save hoti hai (best-effort mirror):

- Firestore: `users/{uid}/chats/{chatId}` + `messages/{msgId}` subcollection
- Realtime Database: `users/{uid}/chats/{chatId}` (meta + messages)

Server-side service account se likha jaata hai (client ko koi key nahi chahiye). Vercel env vars:

| Key | Value |
|---|---|
| `FIREBASE_SERVICE_ACCOUNT` | service account JSON, ek line me (ya neeche wale do) |
| `FIREBASE_CLIENT_EMAIL` | `firebase-adminsdk-…@zikriyon-ai.iam.gserviceaccount.com` |
| `FIREBASE_PRIVATE_KEY` | `"-----BEGIN PRIVATE KEY-----\n…\n-----END PRIVATE KEY-----\n"` |
| `FIREBASE_DATABASE_URL` | `https://zikriyon-ai-default-rtdb.asia-southeast1.firebasedatabase.app` |
| `FIREBASE_PROJECT_ID` | `zikriyon-ai` |

Service account key: Firebase Console → Project settings → Service accounts → **Generate new private key**.
Agar env set nahi hai to mirror chup-chaap skip ho jaata hai (chat Postgres me normal chalta hai).

## 5. Database

`prisma/schema.prisma` — `User`, `Session`, `Wallet`, `CreditTransaction`, `Conversation`, `Message`, `UsageLog`,
`GuestQuota`, `ApiKey`, `Order`, `StudentVerification`, `SupportTicket`, `DailyReward`.

```bash
npx prisma studio        # browse the data
npx prisma db push       # apply schema changes
```

---

## 6. Security notes

* Passwords: bcrypt (cost 11). Login returns one message for wrong email *and* wrong password.
* Sessions: HS256 JWT (`jti` + `sub`) **and** a `Session` row — logging out really revokes it. Cookie is `HttpOnly`,
  `SameSite=Lax`, and `Secure` whenever the request is HTTPS (so it works on Vercel and on `localhost`).
* Authorization is checked on the server in every route (`requireUser`, `requireAdmin`); the UI only reflects it.
* Zod validates every request body; rate limits: signup 5/15 min, login 10/10 min, chat 20/min (5/min guest),
  order 10/min, UTR 10/10 min, key creation 10/min.
* The raw gateway key is returned to the browser once, stored as a prefix only. Admin/owner routes never echo secrets.
* Errors from the gateway are surfaced with their real status and message (e.g. `401`, `403`, `429`) instead of hidden.

---

## 7. Things to know before going live

1. **`public/.well-known/assetlinks.json`** shipped in the original zip was not valid JSON (an extra `}]`) and contained
   `PASTE:YOUR:SHA256:FINGERPRINT:HERE`. It is now valid JSON with `REPLACE_WITH_YOUR_APP_SHA256_FINGERPRINT` — paste your
   Play App Signing SHA-256 before publishing the TWA.
2. **`public/sw.js`** is the old static service worker. It is copied for reference but **not registered** by the new app
   (it caches the old static `index.html`). If you still ship the TWA, register a Next-aware worker instead.
3. **`/admin` needs the seed**: run `node prisma/seed.mjs` with `ADMIN_EMAIL`/`ADMIN_PASSWORD` set.
   Signing up with that email does **not** grant the role.
4. **UPI verification is manual by design** — the owner approves each UTR in `/admin`. There is no payment gateway.
5. **Order credits** are granted in full on approval (`credits + bonus`); validity days from the catalog are shown on the
   order but per-bucket expiry is not enforced yet.
6. Rate limits are in-memory (see Vercel notes).
7. `public/index.html` and the old `zikriyon-*.js` bundles stay in `public/` untouched for reference, but they are no
   longer served as the app — Next.js renders the same markup from `src/components/legacy/`.
8. `next lint` is not configured (no ESLint config shipped); the build type-checks and compiles clean.

---

## 8. Project layout

```
prisma/schema.prisma        data model (PostgreSQL)
prisma/seed.mjs             owner account from ADMIN_EMAIL/ADMIN_PASSWORD
src/app/                    pages: / (chat), /login, /signup, /keys, /billing, /admin, /policies
src/app/api/**/route.ts     the backend (auth, chat, conversations, keys, billing, admin, support, models)
src/styles/legacy.css       the original index.html <style> block, verbatim
src/styles/features.css     the original zikriyon-features.css, verbatim
src/components/ChatScreen.tsx          chat orchestration (streaming, history, drawer)
src/components/legacy/                 Splash, AppHeader, Welcome, Messages, Composer, Drawer, Modals,
                                       Markdown, CodeSample, KeysPanel, BillingPanel, AdminPanel,
                                       AuthPageForm, SupportForm, Toasts
src/lib/                    env, db, auth, credits, ratelimit, validation, zikriyon (EC2 client), catalog, brand, ui
public/                     all original assets + branding, untouched
firestore.rules             Firestore security rules (default deny, own profile only)
database.rules.json         Realtime Database rules (presence only)
firebase.json               firebase-tools config for `firebase deploy`
docs/FIREBASE.md            Firebase + Postgres kaise saath chalte hain
capacitor.config.ts         Android shell (loads https://zikriyonai.zeaipc.in)
mobile/www/                 offline fallback page
android/                    Capacitor Android project + zeaipc-release.keystore
.github/workflows/          android.yml (signed APK), ci.yml (build check)
deploy/                     nginx.conf, Caddyfile (only for self-hosting)
ecosystem.config.js         PM2 (self-hosting)
Dockerfile                  production image (self-hosting)
```
