# Software Requirements Specification (SRS) — Evalyzer (EVA Platform)
**Version:** 2.1 (Supabase PostgreSQL, Security-Hardened & Omnichannel Release)  
**Organization:** Team 4 — Eva Cosmetics Capstone Project  

---

## 1. Purpose & Scope
Evalyzer is an omnichannel personalized **skincare and haircare** platform built around a **User-Data-First** recommendation architecture enhanced by conversational AI (**Julia** via Google Gemini 3.8 Live) and transient facial awareness (**Gemini 4 Hydrogen Vision**). It serves six distinct actors across web, installable mobile PWA, and physical pharmacy booths:

1. **Guest Visitor:** Quick awareness consultation, routine preview, product catalog & `/product/:id` browsing, and online checkout.
2. **Registered Consumer:** OTP-verified mobile login or email/password auth, persistent skin/hair profiles, saved ingredient allergies, saved AM/PM & haircare routines, weekly progress tracking, wishlist, product reviews, order tracking/cancellation, and QR sync with pharmacy booths.
3. **Pharmacist / Branch Doctor (`PHARMACIST`):** Pharmacy kiosk creation (`/kiosk/:pharmacyCode`), dynamic Booth QR generation, customer QR scanning, stock-matched guest consultations, POS sales, shelf inventory management, branch order fulfillment, local analytics, and regional promotions.
4. **Pharmacy Branch Admin (`PHARMACY_ADMIN`):** Manages branch doctors (`PHARMACIST`) and oversees branch kiosks, inventory, and analytics within their assigned pharmacy branch (`pharmacyId`).
5. **Eva Data Team (`DATA_TEAM`):** Strictly anonymized market intelligence computed from PostgreSQL aggregates, Egypt governorate demand heatmap, 95% confidence-interval trend forecasts, voice/sentiment word cloud, co-purchase affinity matrix, and CSV/PDF report exports.
6. **Platform Administrator (`ADMIN`):** System health & live latency monitoring, pharmacy + pharmacy-admin provisioning, RBAC user management, product catalog & beauty content CMS, global order fulfillment management, AI model lifecycle governance, regional settings, and immutable audit trails.

---

## 2. Technical Architecture & Constraints
- **Monorepo:** npm workspaces (`@evalyzer/shared`, `@evalyzer/server`, `@evalyzer/consumer`, `@evalyzer/portal`).
- **Backend:** Node.js + Express + TypeScript, secured with Helmet, strict `CORS_ORIGINS` allowlist, Express Rate Limit (including dedicated auth brute-force limits), bcryptjs password hashing, separated Access/Refresh JWTs with DB-backed `RefreshToken` rotation/revocation, SHA-256 `OtpCode` verification, and Zod schema validation.
- **Database:** **Supabase PostgreSQL** (`29` normalized tables with Row Level Security enabled on all `public` tables and 36+ FK/query indexes) accessed via **Prisma 6** using **Supavisor** Transaction Pooler (`:6543?pgbouncer=true`) at runtime and Session Pooler (`:5432`) for migrations.
- **Conversational & Vision Layer:** Google Gemini 3.8 Live (`gemini-3.8-live`) accessed via server-minted ephemeral tokens (`POST /api/ai/token`, zero raw API key fallback) and `gemini-4-hydrogen` Vision for transient memory-only awareness observations (`POST /api/ai/awareness-check`), with seamless Interactive Guided + Browser TTS simulation fallback.
- **External Service Adapters:** OpenWeather (UV & humidity tuning), Paymob 3-step checkout + SHA-512 HMAC webhook verification, FCM push notifications, n8n workflow webhooks, and `EVA_INVENTORY_API_URL` ERP stock sync — operating in live mode when credentials are provided and simulation mode otherwise.

---

## 3. Functional & Security Requirements Traceability

| ID | Requirement | Implementation Status |
|---|---|---|
| **REQ-001** | Collect user's skin type (`OILY`, `DRY`, `COMBINATION`, `NORMAL`) | Implemented (`SkincareWizard` Step 1 + `submit_profile`) |
| **REQ-002** | Collect user's hair type & concerns (`STRAIGHT`..`COILY`, Hair Fall, Frizz, etc.) | Implemented (`SkincareWizard` Step 3) |
| **REQ-003** | Collect primary beauty goals (Hydration, Acne Control, Brightening, Anti-Aging, Hair Strength) | Implemented (`SkincareWizard` Step 5) |
| **REQ-004** | Allow specifying known allergies or ingredients to avoid | Implemented (`SkincareWizard` Step 4 + `ProfilePage`) |
| **REQ-005** | Filter product database based on skin/hair profile & pharmacy stock | Implemented (`recommendationEngine.ts`) |
| **REQ-006** | Strictly exclude products containing user's allergens or sensitive-skin irritants | Implemented & unit-tested (`recommendationEngine.ts`) |
| **REQ-007** | Present structured Morning (AM), Evening (PM) Skincare & Haircare routines | Implemented (`SkincareWizard` Step 7) |
| **REQ-008** | Explain why each product was recommended (`reason` / `reasonAr`) | Implemented on every product & routine step |
| **REQ-009..010** | Optional camera image upload with non-medical educational observations via Gemini Vision | Implemented (`SkincareWizard` Step 0 + `gemini-4-hydrogen` in `/api/ai/awareness-check`) |
| **REQ-011** | Prominent non-dismissible disclaimer stating results are not a medical diagnosis | Implemented (`MedicalDisclaimerBanner.tsx`) |
| **REQ-012** | Cross-browser QR Booth sync supporting iOS Safari & Firefox alongside Chrome | Implemented (`BoothSyncPage.tsx` with `BarcodeDetector` + `jsqr` canvas fallback) |
| **REQ-013** | Dedicated Product Detail view (`/product/:id`) with ingredients, suitability & customer reviews | Implemented (`ProductDetailPage.tsx` + 15 custom SKU SVG illustrations) |
| **REQ-014..016** | Promotion discount calculation, transactional stock deduction, shipping lifecycle & order cancellation | Implemented (`consumer.ts`, `pharmacy.ts`, `admin.ts`, `ShopPage.tsx`, `ProfilePage.tsx`) |
| **SEC-001..006** | OTP mobile login, DB-backed RefreshToken rotation/logout, Forgot/Reset Password, Routine IDOR protection, zero Gemini key leakage, strict `CORS_ORIGINS` | Implemented & integration-tested (`auth.ts`, `middleware/auth.ts`, `recommendations.ts`, `app.ts`, `integrations.ts`) |
| **OPS-001..005** | `Admin → Pharmacy Admin → Pharmacist → PharmacyKiosk` hierarchy, Data Team real PostgreSQL analytics, and Admin order/CMS/audit governance | Implemented (`apps/portal` + `admin.ts`, `pharmacy.ts`, `analytics.ts`) |

---

## 4. Non-Functional Requirements Verification

- **NFR-01 (Performance < 3s):** Recommendation engine + Supabase query executes well below the `3000ms` threshold (verified in automated tests).
- **NFR-02 (Page Load & PWA):** Vite-bundled assets + Service Worker caching (`sw.js`) deliver fast repeat loads.
- **NFR-03 (Credential Security):** Salted `bcryptjs` (cost factor 10) for passwords; SHA-256 hashing for `RefreshToken` and `OtpCode` records.
- **NFR-04 (Web & Database Security):** Parameterized Prisma queries, strict Zod schemas, Helmet headers, strict `CORS_ORIGINS`, RLS enabled on all 29 Supabase `public` tables, and server-side ephemeral token minting.
- **NFR-05 (Image Privacy):** Facial camera frames are processed transiently in memory and immediately discarded (`imageStoredOnServer: false`).
- **NFR-06 (Non-Dismissible Disclaimer):** Rendered permanently without a close button alongside AI scans and routines.
