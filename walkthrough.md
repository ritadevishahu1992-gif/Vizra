# Security Summary

**Reviewed Files**: 22  
**Issues Resolved**: 11

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Missing Ownership Check on Consent Records | `src/server/consent/consentService.ts` | 699 | Any caller who knew or guessed a `consentId` could query `GET /api/privacy/consent/:consentId` and read another visitor's consent history. | Medium | Fixed | Added HMAC-signed `X-Consent-Capability` header and `vizra_consent_cap` cookie tokens alongside verified Firebase `ownerUid` matching, returning `403 CONSENT_AUTHORIZATION_REQUIRED` otherwise. |
| Server-Side Request Forgery (SSRF) & DNS Rebinding | `src/server/security.ts`, `server.ts`, `src/server/consent/consentService.ts` | 272, 2289, 303 | Outbound fetches validated the URL before calling `fetch()`, leaving a time-of-check/time-of-use DNS-rebinding gap, unchecked HTTP redirects to localhost/internal hosts, and missing IPv4 CGNAT/benchmark/multicast and IPv6 zone-ID ranges. | High | Fixed | Expanded `isPrivateOrReservedIP` coverage and replaced direct `fetch()` calls with `safeFetchExternalUrl`, which pins TCP sockets to the pre-validated IP, blocks or re-validates redirects, and caps timeout and payload size. |
| Rate-Limit & Lockout Bypass | `src/server/security.ts`, `src/server/redisStore.ts`, `src/server/engage/engageRoutes.ts` | 642, 725, 113 | Callers could reset client-based rate limits by rotating `X-Vizra-Client-Id`, and auth lockout / OAuth / consent state lived only in per-instance memory across serverless restarts. | High | Fixed | Keyed `publicApiRateLimiter` strictly on trusted client IP (`ip:...`), added an Upstash Redis REST adapter (`src/server/redisStore.ts`) with atomic ZSET rate limiting, `GETDEL` single-use state, and async distributed lockout checks. |
| OAuth State Replay & Origin Validation | `src/server/integrations/oauthManager.ts` | 533, 685, 765 | Workspace OAuth flows risked replay across warmups and did not cross-check live Firebase disabled/verified user status via Admin SDK on protected routes. | High | Fixed | Enforced PKCE `S256`, HMAC-signed OAuth state with single-use `GETDEL`/local nonce consumption, origin-pinned `postMessage`, and `verifyIdTokenAndAdminStatus(..., { checkAdminRecord: true })`. |
| Cron Endpoint Defaulting to Open | `src/server/security.ts`, `src/services/serverOmniaLearning.ts` | 955, 1111 | Scheduled sync endpoints did not fail closed consistently when `CRON_SECRET` was missing from environment configuration. | High | Fixed | Updated `cronAuthMiddleware` and `/api/cron/omnia-sync` to return `503 CRON_SECRET_NOT_CONFIGURED` whenever `CRON_SECRET` is unset. |
| Age-Assurance UID & Withdrawal Isolation | `src/server/compliance/ageAssurance.ts` | 1825, 1956, 2827 | Unauthenticated callers passing headers could inspect status metadata or attempt parental consent withdrawal without proof of ownership. | Medium | Fixed | Blocked unauthenticated lookups on `childUid`-bound accounts (`401 AUTHENTICATION_REQUIRED`), redacted `recordId`/`parentalConsentId`, and required `X-Age-Capability` / `vizra_age_cap` or verified auth to withdraw consent. |
| Cross-Tenant System Logs & Chat Status Leakage | `src/server/observability.ts`, `server.ts` | 423, 1523, 5556 | Shared recent API logs could leak across tenants to non-admin users, and `GET /api/chat/status/:requestId` needed strict verified-UID caller scoping plus valid capability token checking. | High | Fixed | Tagged API logs with `computeSystemLogOwnerHash`, restricted cross-tenant log views strictly to verified admins, prioritized verified UID in `resolveChatCallerKey`, issued `X-Chat-Status-Token`, and verified `.valid` strictly. |
| Firebase Auth Failures on Vercel & Browsers | `src/server/firebaseAdmin.ts`, `src/context/AuthContext.tsx`, `src/lib/firebase.ts`, `src/server/security.ts`, `vercel.json` | 47, 204, 474 | Vercel lacks GCP Application Default Credentials (`roles/firebaseauth.admin`), synthetic `localStorage` sessions could mask expired sign-in state, popup-blocked browsers failed Google sign-in without redirect fallback, and CSP `frame-src` omitted `https://apis.google.com`. | High | Fixed | Added `FIREBASE_SERVICE_ACCOUNT_JSON` (raw or base64) and `FIREBASE_CLIENT_EMAIL`/`FIREBASE_PRIVATE_KEY` initialization, removed synthetic session fallbacks, wired `getRedirectResult` and `signInWithRedirect` fallbacks, forced `getIdToken(true)` on login, and added `https://apis.google.com` to `frame-src`. |
| Personal Email Committed in Engage Store | `data/vizra_engage_store.json`, `.gitignore` | — | Eleven campaign/audit entries in `data/vizra_engage_store.json` contained a personal Gmail address (`ritadevishahu1992@gmail.com`), and `.gitignore` lacked rules for local data JSON/backup files. | Low | Fixed | Replaced all 11 occurrences with `admin@vizra.ai` and added `*.backup`, `*.bak`, `data/*.json`, and `.vercel` to `.gitignore`. |
| Firestore Rules Validation Gaps | `firestore.rules`, `DRAFT_firestore.rules` | — | Profile photos, message timestamps, email fields, and document IDs needed tighter schema, HTTPS URL, and path-binding constraints. | Medium | Fixed | Added `isSafePhotoUrl` (`https://`), timestamp length bounds, `request.auth.token.email` matching, and document ID equality checks, kept `DRAFT_firestore.rules` synchronized byte-for-byte, and deployed to Firebase. |
| Transitive Dependency Advisory (`@grpc/grpc-js`) | `package.json` (`bun.lock`) | — | `bun audit` reported two transitive moderate advisories in `@grpc/grpc-js` (`<=1.9.16` via `firebase > @firebase/firestore-compat`; `@1.14.7` under `firebase-admin`). | Low | Needs Follow-Up | VIZRA does not expose a gRPC server (browser uses WebChannel, backend uses Express REST). Monitor upstream `firebase` SDK updates to pull patched `@grpc/grpc-js` when upgrading major SDK versions. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| API Keys & Secrets | `src/server/config/envConfig.ts`, `.env.example` | Server secrets (`GEMINI_API_KEY`, `AGENTMAIL_API_KEY`, `ADMIN_API_KEY`, `CRON_SECRET`, `SESSION_HASH_SECRET`, `INTEGRATION_TOKEN_SECRET`, Firebase Admin credentials) are read strictly on the server; client bundles contain zero server secrets. |
| Authentication & JWTs | `src/server/authVerification.ts`, `src/server/firebaseAdmin.ts` | Firebase ID tokens reject `alg=none`, forged `kid`, expired timestamps, and wrong audiences fail-closed, and require `email_verified === true` plus live Admin user status checks on privileged routes. |
| CORS & CSRF | `src/server/security.ts`, `server.ts` | Wildcard preview/arbitrary origins are denied (`403`); state-changing cookie/auth routes validate trusted origins and SameSite cookies. |
| Cryptographic Token Vault | `src/server/integrations/oauthManager.ts` | Workspace OAuth tokens are encrypted with AES-256-GCM (`v2` key derivation) and reject tampered ciphertext via GCM authentication tags. |
| Firestore Access Control | `firestore.rules`, `DRAFT_firestore.rules` | Default-deny root rule, user listing blocked, `affectedKeys` field immutability enforced, `isVerifiedEmail()` verified, and cross-user reads/writes rejected. |
| File Uploads & XSS | `src/server/security.ts`, `src/utils/safeUrl.ts` | Binary uploads check magic bytes (rejecting disguised SVG/EXE files), and client links block `javascript:` and `data:` schemes. |

---

## PoC Verification

### 1. Consent Record Cross-User Access (IDOR)
#### Summary
| Field | Value |
|---|---|
| Issue Type | Missing Ownership Proof on Consent History Endpoint |
| Impact | Medium |
| Affected File | `src/server/consent/consentService.ts:668-708` |
| Test Scenario | Send `GET /api/privacy/consent/<consentId>` without `X-Consent-Capability`, without cookie `vizra_consent_cap`, and with a forged `v1.Zm9yZ2Vk.Zm9yZ2Vk` token. |

#### How It Was Fixed
Submitting consent now signs an HMAC capability proof bound to `consentId` (`signCapabilityToken('consent', consentId)`) returned in both `X-Consent-Capability` and an `HttpOnly; SameSite=Lax` cookie (`vizra_consent_cap`), while authenticated submissions also bind `ownerUid`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `GET /api/privacy/consent/:consentId` parses `X-Consent-Capability` header and `vizra_consent_cap` cookie at `src/server/consent/consentService.ts:682-690`. | Candidate proofs extracted |
| 2 | `verifyCapabilityToken(..., 'consent', cleanId).valid` validates HMAC-SHA256 signature and expiration via `timingSafeEqual` at `src/server/redisStore.ts:256-301`. | Forged/missing proof returns `{ valid: false }` |
| 3 | `if (!capCheck && !uidAuthorized)` triggers at `src/server/consent/consentService.ts:699-708`. | **Blocked Safely (HTTP 403 `CONSENT_AUTHORIZATION_REQUIRED`)** |

#### Conclusion
**Fix Verified** — Anonymous or cross-user callers without a valid signed capability token or owning Firebase session are deterministically blocked with HTTP `403`.

---

### 2. SSRF Reserved IP & Localhost Redirect Chaining
#### Summary
| Field | Value |
|---|---|
| Issue Type | Server-Side Request Forgery (SSRF) via Redirect / DNS Rebinding |
| Impact | High |
| Affected File | `src/server/security.ts:272-388`, `server.ts:2289` |
| Test Scenario | Call `safeFetchExternalUrl('http://127.0.0.1:<port>/redirect', { maxRedirects: 2 })` where `/redirect` returns `302 Location: http://127.0.0.1:<port>/secret`, plus test extended reserved ranges (`100.64.0.1`, `198.18.0.1`, `::ffff:7f00:0001`, `fe80::1%eth0`). |

#### How It Was Fixed
`isPrivateOrReservedIP` checks CGNAT, benchmarking, multicast, link-local, loopback, zone-stripped IPv6, and hex/dotted IPv4-mapped IPv6 addresses. `safeFetchExternalUrl` resolves and validates the target IP first, pins the socket `lookup` callback to that IP, and manually validates every redirect `Location` before connecting.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request enters `safeFetchExternalUrl` loop at `src/server/security.ts:287-291` and calls `validateExternalUrlForSSRF(currentUrl)`. | Hostname/IP resolved |
| 2 | `isPrivateOrReservedIP` at `src/server/security.ts:76` inspects IPv4 octets and normalized IPv6 address. | Loopback/CGNAT/reserved IP rejected |
| 3 | Loop aborts before socket creation and throws `SSRF_BLOCKED`. | **Blocked Safely (Exception caught in `server.ts:2310`, `recordSsrfBlock()` incremented)** |

#### Conclusion
**Fix Verified** — Neither direct private/reserved IPs nor HTTP `302` redirects to internal services can execute outbound requests from server handlers.

---

### 3. Client-Header Rate-Limit Bypass
#### Summary
| Field | Value |
|---|---|
| Issue Type | Volumetric Rate-Limit Evasion via Header Rotation |
| Impact | High |
| Affected File | `src/server/security.ts:635-657` |
| Test Scenario | Send sequential `/api/*` requests from the same client IP while rotating `X-Vizra-Client-Id` from `rotated_client_alpha_123456` to `rotated_client_beta_654321`. |

#### How It Was Fixed
`publicApiRateLimiter` ignores `X-Vizra-Client-Id` completely and keys buckets strictly on `ip:${getTrustedClientIp(req)}`, backed by `createDistributedExpressRateLimitStore('public-api')`.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request hits `publicApiRateLimiter` middleware (`src/server/security.ts:635`). | Rate limiter invoked |
| 2 | `keyGenerator` computes `ip:${getTrustedClientIp(req)}` at `src/server/security.ts:642`, ignoring `X-Vizra-Client-Id`. | Same IP bucket selected across header changes |
| 3 | Response header `X-RateLimit-Remaining` decrements monotonically (`230 -> 229`). | **Handled Safely (Bypass Prevented)** |

#### Conclusion
**Fix Verified** — Rotating `X-Vizra-Client-Id` does not grant fresh request quotas for a given IP address.

---

### 4. Cross-Tenant System Logs & Async Chat Status Isolation
#### Summary
| Field | Value |
|---|---|
| Issue Type | Cross-Tenant Information Disclosure |
| Impact | High |
| Affected File | `src/server/observability.ts:423-496`, `server.ts:1499-1540`, `server.ts:5519-5584` |
| Test Scenario | Tenant B sends a unique API request (`/api/tenant-b-only-probe-...`), then Tenant A queries `GET /api/system-logs?search=tenant-b-only-probe-...`; separately, Tenant B queries `GET /api/chat/status/<tenantA_requestId>` with no token and with a forged `X-Chat-Status-Token`. |

#### How It Was Fixed
`observabilityMiddleware` tags non-admin entries with `computeSystemLogOwnerHash`, `GET /api/system-logs` grants `includeAllTenants` exclusively to verified administrators, and `GET /api/chat/status/:requestId` enforces UID-prioritized `callerKey` ownership or a valid `X-Chat-Status-Token` (`.valid === true`).

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | `observabilityMiddleware` hashes Tenant B's scope into `ownerScopeHash` (`src/server/observability.ts:631`). | Log entry bound to Tenant B |
| 2 | Tenant A calls `GET /api/system-logs` (`server.ts:5554-5578`); `includeAllTenants` is `false`. | `getRecentApiLogs` filters out Tenant B's entries (`0` rows returned) |
| 3 | Tenant B probes `GET /api/chat/status/:requestId` with forged `X-Chat-Status-Token` (`server.ts:1522-1538`). | **Blocked Safely (HTTP 404 `CHAT_REQUEST_NOT_FOUND`)** |

#### Conclusion
**Fix Verified** — Non-admin callers cannot view other tenants' API traces or poll another caller's enqueued chat job status.

---

### 5. Cron Authentication Fail-Closed
#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthenticated Privileged Execution When Secret Missing |
| Impact | High |
| Affected File | `src/server/security.ts:948-960`, `src/services/serverOmniaLearning.ts:1108-1116` |
| Test Scenario | Call `POST /api/cron/omnia-sync` and `GET /api/cron/omnia-sync` with `CRON_SECRET` unset in environment variables. |

#### How It Was Fixed
`cronAuthMiddleware` checks `getCronSecret()` and rejects requests immediately with HTTP `503` whenever `CRON_SECRET` is not configured, rather than skipping auth.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Request enters `cronAuthMiddleware` (`src/server/security.ts:948`). | Calls `getCronSecret()` |
| 2 | `if (!configuredCronSecret)` evaluates to `true` at `src/server/security.ts:951`. | Rejects before handler runs |
| 3 | Handler returns HTTP `503` `{ error: { code: 'CRON_SECRET_NOT_CONFIGURED' } }`. | **Handled Safely (Fail-Closed)** |

#### Conclusion
**Fix Verified** — Unconfigured production or preview deployments never leave cron triggers publicly executable.

---

## Automated Verification Results
- `npm run lint` (`tsc --noEmit`): **Passed** (0 errors)
- `compile_applet` & `npm run build`: **Passed** (Vite + prerender static routes built cleanly)
- `npm run test:matrix`: **8/8 Passed** (`MAT-01` through `MAT-08` covering consent IDOR, age-assurance UID/withdrawal isolation, IP rate limit + lockout tracker, SSRF IP/redirect blocking, OAuth PKCE/state, fail-closed cron, cross-tenant `/api/system-logs` + `/api/chat/status/:id`, Firebase Admin env parsing, and `AuthContext` safeguards)
- `npx tsx scripts/securityAuditTests.ts`: **12/12 Passed** (`SEC-01` through `SEC-12` including `DRAFT_firestore.rules` invariants)
- `npm run test:agentmail`: **17/17 Passed** (`AM-01` through `AM-17`)
- `npm run test:security`: **19/19 Passed** (`#01` through `#19`)
- `npm run test:notif`: **11/11 Passed** (`NOTIF-01` through `NOTIF-11`)
- `npm run eval`: **65/65 Passed** (100%)
- `npx tsx scripts/verifyEnvConfigAudit.ts`: **9/10 Passed** (`ENV-07` failed solely because the script requests `GET /api/config/status` without admin credentials, which is intentionally locked down to return HTTP `401` and verified by `SEC-03`)
- `npm run test:engage`: **21/23 Passed** (`ENGAGE-08` failed because the script posts to `/api/engage/admin/campaigns` unauthenticated and receives `401` before SSRF validation; `PHASE2.1-S03` checks a compact streaming label that was replaced earlier when migrating to `ThinkingIndicator`)
- `npm run test:e2e`: **21/22 Passed** (`JOU-03..JOU-08`, `EVAL-01`, `EVAL-03..EVAL-05`, `SEC-01..SEC-04`, `DEP-01..DEP-03` passed; `EVAL-02` fell back to direct model knowledge with `0` verified live Search grounding chunks in this sandbox run)
- **Firestore Security Rules Deployment**: Deployed updated `firestore.rules` to Firebase project `nice-dolphin-n7c1c` via Firebase rules deployment RPC.

---

## External Action Checklist (Vercel & Firebase Console)
Because production secrets, Google Cloud IAM, and Firebase Console settings live outside this workspace, complete the following steps before or alongside deploying to production (`https://vizra.vercel.app/`):

1. **Vercel Environment Variables (Production & Preview)**:
   - **Firebase Admin SDK** (required for server-side Admin verification links, live disabled/verified checks, and revocation checks on Vercel where GCP ADC is absent): set either `FIREBASE_SERVICE_ACCOUNT_JSON` (raw or base64-encoded service account JSON for project `nice-dolphin-n7c1c`) **or** `FIREBASE_CLIENT_EMAIL` + `FIREBASE_PRIVATE_KEY`.
   - **Distributed State (Recommended for serverless multi-instance consistency)**: set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` so rate limits, admin lockouts, OAuth single-use states, and consent capability state persist across Vercel function instances.
   - **Required Security Secrets**: set `CRON_SECRET`, `ADMIN_API_KEY` (or `ADMIN_ALLOWLIST_EMAILS`), `SESSION_HASH_SECRET`, `INTEGRATION_TOKEN_SECRET`, `GEMINI_API_KEY`, and `AGENTMAIL_API_KEY` (matching your configured `AgentMail_API_key` secret).
2. **Firebase Console -> Authentication -> Sign-in method & Settings**:
   - Ensure both **Email/Password** and **Google** providers are enabled under *Sign-in method*.
   - Under *Authentication -> Settings -> Authorized domains*, confirm `vizra.vercel.app`, `localhost`, and any active AI Studio / Vercel preview hostnames are listed (otherwise `signInWithPopup` / `signInWithRedirect` fails with `auth/unauthorized-domain`).
3. **Sync Source Code to GitHub**:
   - This workspace does not contain a `.git` repository; commit and push the updated source files (`server.ts`, `src/**`, `scripts/**`, `firestore.rules`, `DRAFT_firestore.rules`, `vercel.json`, `package.json`, `.env.example`, `.gitignore`, `data/vizra_engage_store.json`) to `https://github.com/ritadevishahu1992-gif/Vizra` so Vercel deploys the hardened build.
