# Evalyzer Platform — REST API & RBAC Reference (v2.1)

**Base URL (Dev):** `http://localhost:4000/api`  
**Database:** Supabase PostgreSQL (`29` RLS-secured tables via Prisma 6)  
**Authentication:** Bearer JWT Access Token (`tokenType: 'access'`, `Authorization: Bearer <token>`)

---

## 1. Health & AI Endpoints

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public | Server health status + non-dismissible `MEDICAL_DISCLAIMER` |
| `POST` | `/api/ai/token` | Public | Mints short-lived Gemini Live (`gemini-3.8-live`) ephemeral token; never leaks raw API key |
| `POST` | `/api/ai/awareness-check` | Public | Transient memory-only skin awareness via `gemini-4-hydrogen` Vision (`imageStoredOnServer: false`) |

---

## 2. Authentication, OTP & Account Security (`/api/auth`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `POST` | `/api/auth/register` | Public | Registers `CONSUMER`, normalizes phone, returns Access + DB-backed Refresh Token |
| `POST` | `/api/auth/login` | Public | Email/password login for all 5 roles, checks `ACTIVE` status, returns Access + Refresh Token |
| `POST` | `/api/auth/phone-otp/request` | Public | Issues 6-digit SHA-256 hashed `OtpCode` (`PHONE_LOGIN`, 5-min TTL) |
| `POST` | `/api/auth/phone-login` | Public | Verifies OTP, indexed consumer phone lookup, saves routine, binds optional `boothToken` |
| `POST` | `/api/auth/refresh` | Public | Validates & rotates DB-stored `RefreshToken` (revokes old token, issues new pair) |
| `POST` | `/api/auth/logout` | Optional | Revokes submitted `refreshToken` (or all active tokens for authenticated user) |
| `GET` | `/api/auth/me` | `requireAuth` | Returns active user profile, pharmacy metadata, permissions, allergies, and goals |
| `PUT` | `/api/auth/profile` | `requireAuth` | Updates user profile, `UserAllergy`, and `UserGoal` preferences |
| `PUT` | `/api/auth/change-password` | `requireAuth` | Updates password hash and revokes all active refresh tokens |
| `POST` | `/api/auth/forgot-password` | Public | Creates 6-digit `PASSWORD_RESET` OTP (10-min TTL) |
| `POST` | `/api/auth/reset-password` | Public | Verifies reset OTP, sets new password, revokes all active refresh tokens |
| `GET` | `/api/auth/permissions` | Optional | Returns current role permissions and full RBAC role matrix |

---

## 3. Catalog & Recommendations (`/api/catalog`, `/api/recommendations`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/catalog/products` | Public | Filter active products by `category`, `subCategory`, `search` (case-insensitive), `skinType` |
| `GET` | `/api/catalog/products/:id` | Public | Full product detail, key/allergen ingredients, customer reviews, and related products |
| `GET` | `/api/catalog/ingredients` | Public | Lists all ingredients ordered by common allergens first |
| `GET` | `/api/catalog/goals` | Public | Lists skincare & haircare goals |
| `GET` | `/api/catalog/promotions` | Public | Lists currently active global/regional promotions (`region` filter) |
| `GET` | `/api/catalog/articles` | Public | Lists published educational beauty articles & tips |
| `GET` | `/api/catalog/pharmacies` | Public | Lists active pharmacy branches |
| `GET` | `/api/catalog/pharmacies/:codeOrId` | Public | Dedicated kiosk metadata, active promotions, and branch weather context |
| `GET` | `/api/catalog/kiosks` | Public | Public directory of active doctor-created pharmacy kiosks |
| `GET` | `/api/catalog/kiosks/:kioskCode` | Public | Resolves a specific kiosk link (`/kiosk/:kioskCode`) |
| `GET` | `/api/catalog/weather` | Public | Live OpenWeather (or regional climate fallback) UV/humidity advisory |
| `POST` | `/api/recommendations` | Optional | Runs allergen-safe deterministic Skincare (AM/PM) + Haircare engine (`< 3s` NFR-01) |
| `GET` | `/api/recommendations/my-routines` | `requireAuth` | Lists authenticated user's saved/generated routines |
| `POST` | `/api/recommendations/:id/save` | `requireAuth` | Saves routine to user profile (IDOR-protected) |
| `GET` | `/api/recommendations/:id` | Optional | Returns routine detail; owned routines require owner, Admin, or matching branch staff |

---

## 4. Consumer Commerce, QR Sync & Progress (`/api/consumer`)

| Method | Endpoint | Auth / Role | Description |
|---|---|---|---|
| `GET` | `/api/consumer/wishlist` | `requireAuth` | Returns user's wishlisted products |
| `POST` | `/api/consumer/wishlist/:productId` | `requireAuth` | Toggles product in wishlist |
| `GET` | `/api/consumer/progress` | `requireAuth` | Lists weekly skin/hair self-assessment progress (zero photos stored) |
| `POST` | `/api/consumer/progress` | `requireAuth` | Logs weekly hydration, clarity, comfort, and hair health scores |
| `POST` | `/api/consumer/feedback` | Optional | Submits product/routine rating & comment with keyword/sentiment extraction |
| `POST` | `/api/consumer/qr/purchase` | Optional | Generates `EVA-PUR-XXXX` routine purchase QR session |
| `POST` | `/api/consumer/qr/claim-booth` | `requireAuth` | Links authenticated consumer's latest routine to a pharmacy booth QR (`SCANNED`) |
| `POST` | `/api/consumer/pharmacy-sync` | Optional | Looks up consumer routine & branch stock by `qrToken` or indexed `phone` |
| `POST` | `/api/consumer/orders` | Optional | Creates order with active promotion discount, atomic `PharmacyInventory` deduction, Paymob/Mock payment & webhook/push dispatch |
| `GET` | `/api/consumer/orders/my` | `requireAuth` | Returns consumer's order history with `shippingStatus` & payment info |
| `POST` | `/api/consumer/orders/:id/cancel` | `requireAuth` | Cancels `PENDING`/`PROCESSING` order and atomically restores branch stock |
| `POST` | `/api/consumer/payments/paymob-webhook` | HMAC Signed | Verifies Paymob SHA-512 HMAC and updates `Payment` & `Order` status |

---

## 5. Pharmacy, Data Team & Admin Operations

### Pharmacy Portal (`/api/pharmacy` — `PHARMACIST`, `PHARMACY_ADMIN`, `ADMIN`)
- `GET /dashboard`, `GET /inventory`, `PUT /inventory/:productId`, `POST /booth-qr`, `GET /booth-qr/:token`, `POST /scan-qr`, `POST /pos-sale`, `GET /orders`, `PATCH /orders/:id/status`, `GET /promotions`, `PUT /promotions/:promotionId/toggle`, `GET /local-analytics`
- **Doctor Management (`PHARMACY_ADMIN`, `ADMIN`):** `GET /doctors`, `POST /doctors`, `PATCH /doctors/:doctorId/status`
- **Kiosk Management (`PHARMACIST`, `ADMIN`):** `GET /kiosks`, `POST /kiosks`, `PATCH /kiosks/:kioskId/toggle`, `DELETE /kiosks/:kioskId`

### Data Team Analytics (`/api/analytics` — `DATA_TEAM`, `ADMIN`)
- `GET /kpis` (real 7-day PostgreSQL `dailyVolume` + anonymized KPIs)
- `GET /heatmap` (Egypt governorate demand density & skin breakdown)
- `GET /trends` (`POSTGRES_AGGREGATE` historical + 95% CI forecast)
- `GET /voice-insights`, `GET /product-performance`, `GET /export` (CSV/JSON)

### Admin Governance (`/api/admin` — `ADMIN`)
- `GET /overview` (DB latency, measured `apiAvgResponseMs`, Gemini bridge status, recent audit logs)
- `GET|POST|PATCH /pharmacies` (provisions Pharmacy + dedicated `PHARMACY_ADMIN`)
- `GET|POST|PUT /users` (RBAC user & role management)
- `GET|POST|PUT|DELETE /products` + `POST /products/:id/duplicate`
- `GET|POST|PUT /articles` (Beauty Content CMS)
- `GET|PUT /ai-models` + `POST /ai-models/:id/retrain`
- `GET|PUT /regions`, `GET|PATCH /orders/:id/status`, `GET /reports`, `GET /audit-logs`
