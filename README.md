# Evalyzer v2.2 — Eva Cosmetics Personalized AI Skincare & Haircare Platform

**Evalyzer (EVA Platform)** is a full-stack omnichannel beauty consultation, recommendation, retail pharmacy booth, and market analytics ecosystem built for **Eva Cosmetics**.

It combines **conversational Arabic/English AI consultation ("Julia" via Google Gemini Live & Guided Consultation)** and **transient facial awareness analysis (`gemini-4-hydrogen` Vision)** with a **deterministic, ingredient-verified Recommendation Engine**, a **Native Flutter Consumer App** (`apps/mobile`), an installable **Consumer Web & Pharmacy Kiosk PWA** (`apps/consumer`), and a **Role-Based Operations Portal** (`apps/portal`) for **In-Store Pharmacists**, **Pharmacy Branch Admins**, **Eva Data Scientists**, and **Platform Administrators**, backed by **Supabase PostgreSQL** (`29` RLS-secured tables via **Prisma 6**).

---

## Architecture & Monorepo Structure

```text
Project/Evalyzer/
├─ .github/workflows/
│  └─ ci.yml                  # Workspace typecheck, build, and automated integration test CI
├─ packages/
│  └─ shared/                 # @evalyzer/shared — Shared TypeScript DTOs, constants, Egypt governorates & Zod schemas
├─ apps/
│  ├─ server/                 # @evalyzer/server — Express + TypeScript + Prisma 6 (Supabase + RLS) + RBAC + Geospatial API
│  ├─ mobile/                 # evalyzer_mobile — Native Flutter Consumer App (Android / Web, Riverpod, GoRouter)
│  ├─ consumer/               # @evalyzer/consumer — Consumer Web & In-Store Pharmacy Kiosk (/kiosk/:pharmacyCode)
│  └─ portal/                 # @evalyzer/portal — Operations Portal (Pharmacist, Pharmacy Admin, Data Team, Platform Admin)
└─ docs/
   ├─ SRS_v2.0.md             # Software Requirements Specification
   ├─ Test_Cases_v2.0.md      # 20 End-to-End Test Cases + 12/12 Automated Suite Traceability
   └─ API_Reference.md        # Complete REST API & RBAC Endpoint Reference
```

---

## Native Flutter Consumer App (`apps/mobile`)

Designed in Eva's **Clinical-Luxury** aesthetic with full **Arabic (RTL default) & English (LTR)** support:

1. **Auth-First Entry Gate (`auth_screen.dart`):**
   - Email/Password Sign In & Registration, **Mobile OTP Verification**, Forgot/Reset Password flow, and secure token persistence via `flutter_secure_storage`.
2. **Julia Consultation (`julia_consult_screen.dart`):**
   - Step-by-step guided consultation for skin type, skin concerns, hair texture/concerns, sensitivity toggles, ingredient allergies to exclude, beauty goals, Egypt governorate, and GPS coordinates.
   - Single-speaker audio/TTS coordination, optional transient camera awareness check (never stored on server), and conversational confirmation badges.
3. **Allergen-Free Safe Catalog & Nearby Pharmacies (`safe_products_screen.dart`, `product_detail_screen.dart`):**
   - Queries `GET /api/catalog/products/safe-for-me` to strictly exclude products containing any user-flagged allergens or sensitivity triggers.
   - Displays every safe formulation alongside **nearby Eva partner pharmacies in stock sorted by Haversine `distanceKm`**, stock count, local branch price, direct Google Maps navigation, and one-tap branch calling.
4. **Signature UI/UX, Motion & Live Themes (`app_theme.dart`, `evalyzer_splash_overlay.dart`, `glass_widgets.dart`, `main_shell.dart`):**
   - **Kinetic 3-Layer Splash Overlay:** Orbital swoosh curve, spring-overshoot Julia sphere, diagonal specular shimmer, sparkles, and tap-to-skip.
   - **4 Live Theme Presets + Daylight / Night Shift Modes:** `Porcelain Plum`, `Lunar Moon` (with custom starfield constellations, twinkling hero stars, and RTL-mirrored crescent moon), `Rose Silk`, and `Botanical Sage`, persisted in `SharedPreferences` with high-contrast night typography and dark-surface dropdowns/chips.
   - **Staggered Wave Navigation & Adaptive NavBar:** 6-slot staggered category choreography (`Cubic(0.22, 1.0, 0.36, 1.0)`) and scroll-reactive frosted-glass bottom dock (`adaptive` / `expanded` / `compact`) or wide-screen `NavigationRail`.
5. **Routine, Booth QR Sync, Bag & Analytics (`home_routine_screen.dart`, `pharmacies_screen.dart`, `cart_sheet.dart`, `profile_screen.dart`):**
   - AM/PM/Hair routine schedule paired with live OpenWeather UV/temperature advisory.
   - Bi-directional **Pharmacy Booth QR Sync** & Routine Purchase QR code generation.
   - Shopping bag with active regional promotions, Paymob online card / card checkout, skin profile radar analytics (`fl_chart`), and live theme customizer.

---

## Backend, Security & Platform Highlights

1. **Zero Client-Side API Key Exposure:** Gemini Live ephemeral tokens are minted server-side via `POST /api/ai/token` (`gemini-3.8-live` via `@google/genai` `v1alpha` `authTokens.create`), never exposing `GEMINI_API_KEY` to client bundles and falling back gracefully to Interactive Guided + Browser/Device TTS when omitted or unavailable.
2. **Educational Awareness & Privacy (REQ-009..011, NFR-05, NFR-06):**
   - Non-dismissible Medical Disclaimer notice where required by SRS.
   - Camera snapshots analyzed transiently via `POST /api/ai/awareness-check` are **never written to disk or database** (`imageStoredOnServer: false`).
3. **Production Auth & API Security:**
   - **OTP-Verified Mobile Phone Login** (`POST /api/auth/phone-otp/request` → `POST /api/auth/phone-login`) with indexed lookups and 5-attempt caps.
   - **Strict Token Separation & Rotation:** Access tokens (`tokenType: 'access'`) vs DB-hashed `RefreshToken` rotation (`POST /api/auth/refresh`), revocation (`POST /api/auth/logout`), and Forgot/Reset Password.
   - **Routine IDOR Protection:** Ownership and branch-staff verification on `GET /api/recommendations/:id` and `POST /api/recommendations/:id/save`.
   - **Localhost + Configured CORS & Helmet Headers** with auth rate limiting.
4. **Geospatial Pharmacy Inventory & Allergen-Safe Engine:**
   - 15 official Eva Cosmetics SKUs with studio assets served from `/products`, multi-branch pharmacy coordinates (`Pharmacy.latitude`, `Pharmacy.longitude`) including Maadi (`EVA-CAI-01`), Zamalek (`EVA-CAI-02`), Nasr City (`EVA-CAI-03`), Alexandria (`EVA-ALX-01`), and Giza (`EVA-GIZ-01`).
   - Transactional checkout (`POST /api/consumer/orders`) with promotions, atomic inventory deduction, Paymob checkout + HMAC webhook verification, full shipping lifecycle (`PENDING → PROCESSING → SHIPPED → DELIVERED → CANCELLED`), and stock restoration on cancellation.
5. **Pharmacy Kiosk, Pharmacist, Data Team & Platform Admin Portals (`apps/portal`, `apps/consumer`):**
   - Hierarchical onboarding (**Platform Admin → Pharmacy + Pharmacy Admin → Branch Pharmacists → Kiosks `/kiosk/:pharmacyCode`**).
   - Cross-browser QR scanner (`BarcodeDetector` + `jsqr` canvas fallback) and strictly anonymized aggregate analytics (`dailyVolume`, 95% CI `/trends`, Egypt Governorate Heatmap, Affinity Matrix, and live measured `apiAvgResponseMs`).

---

## Quick Start

### 1. Backend API, Consumer Web/Kiosk & Operations Portal

```bash
cd "Project/Evalyzer"

# 1. Install all monorepo dependencies
npm install --legacy-peer-deps

# 2. Configure apps/server/.env from .env.example:
#    DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-eu-central-1.pooler.supabase.com:6543/postgres?pgbouncer=true"
#    DIRECT_URL="postgresql://postgres.<ref>:<password>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres"
#    JWT_SECRET="..."
#    GEMINI_API_KEY="..." # optional for live Gemini tokens

# 3. Build @evalyzer/shared, generate Prisma Client, push/migrate schema, and seed Supabase
npm run setup

# 4. Run all 12 automated unit & full-stack API integration tests
npm test

# 5. Launch Backend (:4000), Consumer Web/Kiosk (:5173), and Staff Portal (:5174)
npm run dev
```

### 2. Native Flutter Consumer App (`apps/mobile`)

```bash
cd "Project/Evalyzer/apps/mobile"

# 1. Fetch Flutter packages
flutter pub get

# 2. Static analysis & widget/unit tests
flutter analyze --no-fatal-infos
flutter test

# 3. Run on Web (Chrome / Edge) connected to local backend (:4000)
flutter run -d chrome --dart-define=API_BASE_URL=http://localhost:4000/api

# 4. Run on a USB-connected Android phone (with adb reverse)
adb reverse tcp:4000 tcp:4000
flutter run --dart-define=API_BASE_URL=http://127.0.0.1:4000/api
```

---

## Demo Accounts & Local Ports (Password: `Password123!`)

| Role | App / Route | URL / Port | Email |
|---|---|---|---|
| **Consumer (Mobile)** | Flutter Consumer App | `apps/mobile` (`:8085` static web / USB Android) | `sara@evalyzer.com` |
| **Consumer / Kiosk** | Consumer Web & Kiosk | `http://localhost:5173` (`/kiosk/EVA-CAI-01`) | `sara@evalyzer.com` |
| **Pharmacy Doctor** | Operations Portal | `http://localhost:5174/pharmacy` | `pharmacist@evalyzer.com` |
| **Pharmacy Admin** | Operations Portal | `http://localhost:5174/pharmacy-admin` | `maadi.admin@evalyzer.com` |
| **Data Team** | Operations Portal | `http://localhost:5174/data-team` | `datateam@evalyzer.com` |
| **Platform Admin** | Operations Portal | `http://localhost:5174/admin` | `admin@evalyzer.com` |
| **Backend REST API** | Express + Prisma 6 | `http://localhost:4000/api` | — |

---

## Cloudflare Workers Deployment & GitHub CI/CD

The primary consumer experience (**Flutter Consumer App**, `apps/mobile`) and the **Staff Operations Portal** (`apps/portal`) are deployed on **Cloudflare Workers Static Assets** via `cloudflare/worker.js` and `scripts/deploy-cloudflare.mjs`, with `/api/*` and fallback `/products/*` requests proxied to `API_ORIGIN` *(note: `apps/consumer` is retained in the repo as legacy/kiosk reference and product studio asset source)*:

| Target | Worker Name | Live URL | Source Bundle |
|---|---|---|---|
| **Flutter Consumer App** | `evalyzer-consumer` | https://evalyzer-consumer.omar-nail774.workers.dev | `apps/mobile/build/web` |
| **Operations Portal** | `evalyzer-portal` | https://evalyzer-portal.omar-nail774.workers.dev | `apps/portal/dist` |

*(Legacy alias `https://evalyzer-mobile.omar-nail774.workers.dev` redirects `301` to `https://evalyzer-consumer.omar-nail774.workers.dev`.)*

### Automated GitHub Actions (`.github/workflows/`)
- **`ci.yml`:** Runs the TypeScript/Node workspace test & build suite **plus** the `flutter-mobile` job (`flutter pub get`, `flutter analyze --no-fatal-infos`, `flutter test`, and `flutter build web`).
- **`deploy-cloudflare.yml`:** Automatically builds `@evalyzer/portal` + **Flutter Consumer App (`apps/mobile`)** and deploys them to `evalyzer-portal` and `evalyzer-consumer` on every push to `main` (or manually via `workflow_dispatch` for `all`, `consumer`, or `portal`).

To enable automated deploys in GitHub Actions, configure these repository **Secrets / Variables** (`Settings → Secrets and variables → Actions`):
- `CLOUDFLARE_API_TOKEN` *(Secret — Workers Scripts Edit)*
- `CLOUDFLARE_ACCOUNT_ID` *(Secret — Cloudflare Account ID)*
- `EVALYZER_API_ORIGIN` *(Optional Variable/Secret — persistent HTTPS origin of `@evalyzer/server`, e.g., Railway / Render / Cloudflare Tunnel URL)*

### Manual Deployment from Terminal

```bash
# Dry-run both Cloudflare targets (consumer = Flutter apps/mobile, portal = apps/portal)
node scripts/deploy-cloudflare.mjs --target=all --dry-run

# Deploy all targets (or only Flutter Consumer App)
CLOUDFLARE_ACCOUNT_ID="<id>" CLOUDFLARE_API_TOKEN="<token>" npm run deploy:cloudflare
CLOUDFLARE_ACCOUNT_ID="<id>" CLOUDFLARE_API_TOKEN="<token>" npm run deploy:consumer
```

---

## 🔒 Production Readiness & 24/7 Backend Hosting

`@evalyzer/server` and `cloudflare/worker.js` are hardened for production:
- **Startup & Lifecycle:** Validates `DATABASE_URL` and strong `JWT_SECRET` (`>= 32` chars, rejects dev fallback) when `NODE_ENV=production`; binds `0.0.0.0`; gracefully closes HTTP connections and `prisma.$disconnect()` on `SIGTERM`/`SIGINT`.
- **Health & Observability:** `/health` and `/api/health` execute a live PostgreSQL query (`SELECT 1`), returning `200 { status: "ok", db: "connected" }` or `503 { status: "degraded" }`; JSON `404` handler for unknown `/api/*` routes; Cloudflare Edge Worker catches upstream failures cleanly (`502` JSON) and injects `Strict-Transport-Security`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy`, and smart `Cache-Control`.
- **Security Guards:** Suppresses `devOtp` / `devResetCode` hints when `NODE_ENV=production` (unless `ALLOW_DEMO_AUTH_CODES=true`), locks down `localhost` CORS in production, verifies Paymob HMAC signatures with `crypto.timingSafeEqual`, and bounds all outbound fetch calls with 8s timeouts.

### 1-Click 24/7 Backend Hosting (Railway / Render / Docker)
To replace any temporary local tunnel with a 24/7 backend:
1. Deploy the root [`Dockerfile`](Dockerfile) directly using [`railway.json`](railway.json) (Railway) or [`render.yaml`](render.yaml) (Render) — both use `/health` as the container healthcheck.
2. Set the required production environment variables from [`.env.example`](.env.example): `NODE_ENV=production`, `DATABASE_URL`, `DIRECT_URL`, strong `JWT_SECRET`, `CORS_ORIGINS=https://evalyzer-consumer.omar-nail774.workers.dev,https://evalyzer-portal.omar-nail774.workers.dev`, and optional `GEMINI_API_KEY`.
3. Update `API_ORIGIN` on Cloudflare Workers (`evalyzer-consumer` & `evalyzer-portal`) to your persistent HTTPS backend URL (`EVALYZER_API_ORIGIN`).
