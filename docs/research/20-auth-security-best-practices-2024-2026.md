# Report 20: Authentication Security Best Practices (2024-2026)

> Research report for PrismOS Phase 4 auth hardening. Covers WebAuthn/FIDO2, Better Auth, TOTP, session management, and OWASP 2025 guidelines with specific applicability to PrismOS's self-hosted Next.js + SQLite + Caddy TLS deployment model.

**Date:** 2026-04-10
**Author:** Research agent
**PrismOS Auth Stack:** Better Auth 1.5.6, Next.js 15.5.15, SQLite/libsql, Caddy TLS, Docker

---

## Table of Contents

1. [Executive Summary](#1-executive-summary)
2. [PrismOS Current Auth Implementation](#2-prismos-current-auth-implementation)
3. [Better Auth Security Advisories](#3-better-auth-security-advisories)
4. [Next.js Middleware Security](#4-nextjs-middleware-security)
5. [WebAuthn/FIDO2 Security](#5-webauthnfido2-security)
6. [Passkey Implementation Pitfalls](#6-passkey-implementation-pitfalls)
7. [TOTP 2FA Security](#7-totp-2fa-security)
8. [Session Management](#8-session-management)
9. [Cookie Security](#9-cookie-security)
10. [SQLite Session Storage](#10-sqlite-session-storage)
11. [OWASP 2025 Compliance Assessment](#11-owasp-2025-compliance-assessment)
12. [Hardening Recommendations](#12-hardening-recommendations)
13. [Gaps Requiring Further Investigation](#13-gaps-requiring-further-investigation)
14. [Sources](#14-sources)

---

## 1. Executive Summary

PrismOS's Phase 4 auth implementation is architecturally sound. It uses Better Auth 1.5.6 (past all known CVEs), Next.js 15.5.15 (past the critical CVE-2025-29927 middleware bypass), and a defense-in-depth approach with middleware + API-level auth checks. The major areas requiring hardening are:

1. **TOTP rate limiting** — unverified; TOTP brute force is feasible in hours without it
2. **Backup code storage** — must verify codes are hashed, not stored as plaintext
3. **TOTP secret storage** — stored as plaintext in SQLite; should be encrypted
4. **Session lifetime tuning** — 7-day default may be too long for director accounts
5. **Defense-in-depth for API routes** — verify all DAL routes independently check auth
6. **Database encryption at rest** — SQLite stores sensitive data in plaintext by default

No critical vulnerabilities were found in the current deployment. All known CVEs in Better Auth and Next.js are patched in the installed versions.

---

## 2. PrismOS Current Auth Implementation

### Architecture Overview

```
Browser -> Caddy TLS -> Next.js Middleware (auth check) -> App / API Routes
                                                              |
                                                    Better Auth API (/api/auth/[...all])
                                                              |
                                                    SQLite (libsql) via Drizzle
```

### Components

| Component | File | Purpose |
|-----------|------|---------|
| Auth config | `lib/auth.ts` | Better Auth instance with passkey + TOTP plugins |
| Auth client | `lib/auth-client.ts` | Client-side auth hooks |
| Session helper | `lib/auth-session.ts` | Server-side session verification |
| Middleware session | `lib/auth-session-middleware.ts` | Middleware-compatible session check (fetches from /api/auth/get-session) |
| Middleware | `middleware.ts` | Redirects unauthenticated users to /sign-in |
| Auth API | `app/api/auth/[...all]/route.ts` | Better Auth catch-all handler |
| DB schema | `db/schema.ts` | User, session, account, passkey, twoFactor, inviteTokens tables |
| Auth UI | `components/auth/` | SignIn, SignUp, MFA setup, passkey enrollment, user menu |

### Auth Features
- Email/password authentication (scrypt hashing)
- TOTP two-factor authentication with backup codes
- Passkey/WebAuthn enrollment and authentication
- Invite-only sign-up (inviteTokens table with role, expiry)
- Role-based access (director / evaluator / viewer)
- Middleware-enforced auth (skipped for auth API, DAL API, static assets)
- Session stored in SQLite with cookie-based session tokens

### Configuration

| Setting | Value | Source |
|---------|-------|--------|
| Auth secret | `BETTER_AUTH_SECRET` env var | Required |
| Base URL | `BETTER_AUTH_URL` env var | Required |
| Password hashing | scrypt (Better Auth default) | Built-in |
| Session expiry | 7 days (default) | Not explicitly configured |
| Cookie security | HttpOnly + Secure + SameSite=Lax | Better Auth defaults |
| rpID | `url?.hostname ?? 'localhost'` | Derived from BETTER_AUTH_URL |
| rpName | 'PrismOS' | Hardcoded |
| TOTP issuer | 'PrismOS' | Hardcoded |

---

## 3. Better Auth Security Advisories

### CVE-2025-61928 — Critical Account Takeover via API Keys Plugin

- **CVSS**: Critical
- **Affected**: All versions with API keys plugin, fixed in v1.3.26
- **Mechanism**: Unauthenticated POST to `/api/auth/api-key/create` with a victim's `userId` in the body would create a valid API key — no session required
- **PrismOS impact**: **Not affected** — PrismOS does not use the API keys plugin
- **Lesson**: Better Auth plugins can have authorization bypass flaws. Audit any new plugin before adoption.

### CVE-2025-53535 — Open Redirect in originCheck

- **CVSS**: Medium
- **Affected**: Versions before 1.2.10
- **Mechanism**: `url.startsWith()` used for origin validation is trivially bypassable
- **PrismOS impact**: **Not affected** — PrismOS runs v1.5.6 (well past the fix)

### Known Issues in Better Auth (GitHub)

| Issue | Status | PrismOS Relevance |
|-------|--------|-------------------|
| Rate limit defaults ignored (#6742) | Open | **High** — TOTP brute force protection depends on this |
| API key rate limiting unexpected (#6035) | Open | Low — no API keys used |
| Backup code generation error (#5331) | Open | **Medium** — verify backup codes work |
| TOTP cookie issues (#4905) | Fixed | Low — older version issue |

---

## 4. Next.js Middleware Security

### CVE-2025-29927 — Middleware Authorization Bypass (CVSS 9.1)

- **Affected**: Next.js 15.0.0 through 15.2.2
- **Patched**: Next.js 15.2.3+
- **PrismOS**: Runs **15.5.15** — **PATCHED**
- **Mechanism**: The `x-middleware-subrequest` internal header could be injected by attackers to skip middleware entirely
- **Impact if unpatched**: Complete auth bypass — all protected routes accessible without authentication

### Middleware Architecture Assessment

PrismOS's middleware (`middleware.ts`) follows the standard pattern:
1. Checks `NEXT_PUBLIC_AUTH_ENABLED` — skips auth in localStorage mode (correct)
2. Calls `getAuthenticatedUserForMiddleware()` which fetches `/api/auth/get-session` internally
3. Redirects to `/sign-in` if no session

**Strengths:**
- Clean separation of auth-required and auth-exempt routes via matcher
- Callback URL preservation for post-login redirect
- Auth API routes excluded from auth check (prevents self-referential fetch)

**Potential concern:**
- The middleware fetches from `/api/auth/get-session` via `fetch()` on every request. This is a network round-trip (localhost, but still) on every page load. Consider Better Auth's cookie cache (`cookieCache`) to reduce database lookups.

### Defense-in-Depth Recommendation

Never rely solely on middleware for auth. The DAL API routes (`/api/dal/`) are excluded from middleware auth and should independently verify sessions. **This must be verified.**

---

## 5. WebAuthn/FIDO2 Security

### Core Security Model
WebAuthn is fundamentally phishing-resistant due to cryptographic origin binding — the authenticator refuses to sign challenges for origins other than the one used during registration. Attack success rates: 15-30% against passwords vs. <1% against FIDO2.

### Attack Vectors Relevant to PrismOS

| Attack | Risk Level | Mitigation Status |
|--------|------------|-------------------|
| Origin/RP ID validation gap | Medium | SimpleWebAuthn handles this |
| Challenge replay | Low | SimpleWebAuthn generates proper nonces |
| Subdomain credential theft | Low | rpID set to specific hostname |
| Recovery flow phishing | Medium | PrismOS has email/password fallback |
| Browser extension MitB | Low | Out of scope for server-side defense |
| Signature counter bypass | Low | SimpleWebAuthn checks counters |
| Credential ID deduplication | Low | SimpleWebAuthn handles this |
| Attestation negligence | Low | Acceptable for non-enterprise context |

### PrismOS-Specific WebAuthn Concerns

1. **rpID stability**: Set from `BETTER_AUTH_URL` hostname. If the deployment domain changes, all existing passkeys become invalid. Document this clearly for self-hosters.
2. **rpID on localhost**: Falls back to `'localhost'` when `BETTER_AUTH_URL` is not set. This is fine for development but could cause issues if auth is accidentally enabled without the URL set.
3. **SimpleWebAuthn dependency**: Better Auth delegates all WebAuthn cryptographic operations to SimpleWebAuthn, which is a well-maintained, battle-tested library. This is a good choice.

---

## 6. Passkey Implementation Pitfalls

### Credential Storage
PrismOS stores passkey credentials in the `passkey` table with fields for `publicKey`, `credentialId`, `counter`, `deviceType`, `backedUp`, and `transports`. This schema covers all required fields per WebAuthn best practices.

### Recovery Flow
PrismOS supports three auth methods (email/password, TOTP, passkey), providing natural fallback paths. However:
- There is no explicit passkey recovery flow — users fall back to email/password
- If a user has only enrolled a passkey (no password), recovery requires password reset
- NCSC recommends maintaining password + MFA alongside passkeys until the ecosystem matures

### Credential Management UI
The `PasskeyEnrollDialog.tsx` component handles enrollment. Verify that users can:
- View enrolled passkeys with names and dates
- Remove individual passkeys
- Understand which passkeys are synced vs. device-bound

### Cross-Platform Considerations
Cross-platform passkey success rates hover around 80%. Users should be encouraged to enroll passkeys on multiple devices and maintain TOTP as a backup.

---

## 7. TOTP 2FA Security

### Brute Force Feasibility

**This is the highest-priority security concern for PrismOS.**

Without rate limiting, TOTP brute force is mathematically feasible:

| Attack Rate | Duration | Success Probability |
|---|---|---|
| 10 guesses/sec | 1 hour | 28% |
| 10 guesses/sec | 5 hours | **80%** |
| 1 guess/sec | 24 hours | 54% |

With proper rate limiting (5 attempts, 15-minute lockout), the time to 50% success probability extends to approximately 6 months — effectively impractical.

### Better Auth Rate Limiting Concerns

Better Auth has built-in rate limiting, but GitHub issue #6742 reports that route-specific rate limits may be ignored. **PrismOS must verify that TOTP verification endpoints are actually rate-limited.**

### Backup Code Security

PrismOS's `twoFactor` table stores backup codes in a `text` column called `backupCodes`. **Critical question: Are these hashed or plaintext?**

Best practices require:
- Backup codes generated with CSPRNG
- Stored as hashed values (bcrypt/scrypt)
- Single-use (marked consumed after use)
- 8-10 codes of 8-10 alphanumeric characters

If Better Auth stores backup codes as plaintext (or reversibly encrypted), a database breach exposes all backup codes.

### TOTP Secret Security

The `twoFactor.secret` column stores the shared TOTP secret. This is stored as plaintext in SQLite. If the database is compromised, an attacker can generate valid TOTP codes for all users.

**Recommendation**: Encrypt TOTP secrets at the application level using a key derived from `BETTER_AUTH_SECRET`, or enable SQLite encryption at rest.

---

## 8. Session Management

### Current Configuration
Better Auth defaults (PrismOS does not override):
- **Session expiry**: 7 days
- **Update age**: 1 day (sliding window)
- **Fresh age**: 1 day (for sensitive operations)
- **Cookie cache**: Not explicitly enabled

### Session Lifecycle

1. User authenticates (email/password, passkey, or TOTP)
2. Better Auth creates a session row in the `session` table
3. Session token sent as `better-auth.session_token` cookie
4. On each request, middleware fetches `/api/auth/get-session` to verify
5. Session auto-refreshes when `updateAge` threshold reached
6. Session expires after `expiresIn` (7 days) without refresh

### Security Assessment

| Property | Status | OWASP Compliance |
|----------|--------|------------------|
| High-entropy session IDs | Yes (Better Auth default) | Compliant |
| Session regeneration on login | Yes (new session created) | Compliant |
| HttpOnly cookies | Yes | Compliant |
| Secure cookies (HTTPS only) | Yes (auto in production) | Compliant |
| SameSite attribute | Lax | Compliant (Strict preferred) |
| Session revocation on logout | Yes | Compliant |
| Idle timeout | Not configured | **Non-compliant** — 7-day sessions with no idle timeout |
| Absolute timeout | 7 days | Acceptable |
| Token rotation | Not implemented | **Gap** — token is static for session lifetime |

### Recommendations

1. **Add idle timeout**: Consider 30-minute idle timeout for director accounts, 2-hour for evaluators
2. **Consider cookie caching**: Reduces database lookups per request (currently every request hits the DB via middleware)
3. **Enable session revocation on password change**: Use `revokeOtherSessions: true` in `changePassword()` calls
4. **Avoid cookie caching with session revocation**: If cookie cache is enabled, revoked sessions persist until cache expires

---

## 9. Cookie Security

### Current Cookie Configuration

Better Auth sets these cookies by default:
- `better-auth.session_token` — session token (HttpOnly, Secure, SameSite=Lax)
- `better-auth.session_data` — cached session data (if cookie cache enabled)
- `better-auth.dont_remember` — remember-me flag
- Two-factor plugin adds a `two_factor` cookie

### Assessment

| Attribute | Current | Recommended | Notes |
|-----------|---------|-------------|-------|
| HttpOnly | Yes | Yes | Prevents XSS cookie theft |
| Secure | Auto (production) | Force `true` | Consider `advanced.useSecureCookies: true` |
| SameSite | Lax | Lax or Strict | Lax is acceptable for self-hosted; Strict for maximum CSRF protection |
| Cookie prefix | `better-auth` | Custom prefix | Reduces fingerprinting |
| Domain | Not set | Omit | Correct — restricts to exact domain |
| Cache strategy | Not enabled | Consider `jwe` | If enabling cookie cache, use encrypted JWE strategy |

### Caddy TLS Integration
PrismOS deploys behind Caddy for automatic TLS. Ensure:
- HSTS header is set (`Strict-Transport-Security: max-age=31536000; includeSubDomains`)
- Caddy strips `x-middleware-subrequest` and other internal headers from incoming requests
- TLS 1.2+ is enforced (Caddy default)

---

## 10. SQLite Session Storage

### Security Properties
SQLite provides **no built-in encryption or access control**. All data is stored in plaintext files readable by anyone with filesystem access.

### Sensitive Data in PrismOS SQLite

| Table | Sensitive Fields | Risk |
|-------|-----------------|------|
| `session` | `token` | Session hijacking if DB exposed |
| `twoFactor` | `secret`, `backupCodes` | TOTP bypass, full account takeover |
| `passkey` | `publicKey` | Low risk (public keys are not secret) |
| `user` | `email` | PII exposure |
| `account` | `accessToken`, `refreshToken` | OAuth token theft |
| `inviteTokens` | `token` | Unauthorized account creation |

### Recommendations

1. **Filesystem permissions**: `chmod 600` on the database file; ensure WAL and SHM files have matching permissions
2. **Database location**: Store outside web root (PrismOS does this correctly)
3. **Encryption at rest**: Enable libsql encryption or use SQLCipher for the database file
4. **Backup encryption**: Encrypt database backups before storage/transmission
5. **Docker volumes**: Use named volumes with restricted permissions; ensure DB is in `.dockerignore`

---

## 11. OWASP 2025 Compliance Assessment

### A07:2025 Authentication Failures Checklist

| OWASP Requirement | PrismOS Status | Compliance |
|---|---|---|
| Enforce MFA | TOTP + Passkey available (not mandatory) | **Partial** — MFA is optional |
| Prevent credential stuffing/brute force | Rate limiting (verify working) | **Unverified** |
| No default credentials | Invite-only signup, no defaults | **Compliant** |
| Test against weak password lists | Not implemented | **Non-compliant** |
| NIST 800-63b password policies | Not explicitly configured | **Non-compliant** |
| No forced password rotation | Not implemented (correct) | **Compliant** |
| Rate limit failed logins | Built-in (verify working) | **Unverified** |
| Server-side high-entropy session IDs | Yes (Better Auth) | **Compliant** |
| No session IDs in URLs | Cookies only | **Compliant** |
| Session invalidation on logout | Yes | **Compliant** |
| Anti-enumeration on auth endpoints | Yes (Better Auth) | **Compliant** |
| Password hashing (scrypt) | Yes (Better Auth default) | **Compliant** |
| HTTPS enforcement | Yes (Caddy TLS) | **Compliant** |

### Key Gaps

1. **MFA is optional** — OWASP recommends enforcing MFA. Consider requiring MFA for director accounts.
2. **No password strength validation** — No integration with breached password lists (haveibeenpwned) or minimum complexity requirements
3. **Rate limiting unverified** — Better Auth's rate limiting has known bugs; must be tested
4. **No idle session timeout** — OWASP recommends 2-30 minutes depending on sensitivity

---

## 12. Hardening Recommendations

### Priority 1: Critical (implement immediately)

#### 1.1 Verify TOTP Rate Limiting
**Risk**: Without rate limiting, TOTP can be brute-forced in 5 hours with 80% probability.
**Action**: Write an integration test that verifies the TOTP verification endpoint returns 429 after 5 failed attempts. If rate limiting is not working (per GitHub #6742), implement custom middleware or a rate-limiting wrapper.

```typescript
// In auth config, explicitly set rate limits:
rateLimit: {
  enabled: true,
  window: 60,    // 60 seconds
  max: 5,        // 5 attempts per window
  // Apply stricter limits to TOTP/auth endpoints
}
```

#### 1.2 Verify Backup Code Hashing
**Risk**: If backup codes are stored as plaintext, a database breach immediately compromises all accounts with 2FA.
**Action**: Inspect the `twoFactor.backupCodes` column in a test database. If codes are plaintext or reversibly encoded, file a security issue with Better Auth or implement application-level hashing.

#### 1.3 Verify DAL API Auth
**Risk**: DAL API routes (`/api/dal/`) are excluded from middleware auth. If they lack independent auth verification, they are open to unauthenticated access.
**Action**: Audit all `/api/dal/` route handlers to confirm they call `getAuthenticatedUser(headers)` and reject unauthenticated requests.

### Priority 2: High (implement within 2 weeks)

#### 2.1 Add Password Strength Validation
**Risk**: Users can set weak passwords that are trivially guessable or present in breach databases.
**Action**: Integrate a password strength checker (e.g., zxcvbn) and optionally check against the haveibeenpwned Pwned Passwords API (k-anonymity model, no plaintext passwords sent).

```typescript
emailAndPassword: {
  enabled: true,
  minPasswordLength: 12,  // NIST 800-63b recommends 8 minimum; 12 is better
  // Add custom validation:
  // password: { validate: checkPasswordStrength }
}
```

#### 2.2 Require MFA for Director Accounts
**Risk**: Director accounts have full access to all portfolio data and user management. Without mandatory MFA, a compromised password grants complete access.
**Action**: Enforce TOTP or passkey enrollment for users with the `director` role. Block director-level operations until MFA is configured.

#### 2.3 Configure Explicit Session Timeouts
**Risk**: 7-day sessions with no idle timeout leave accounts vulnerable on shared/unattended machines.
**Action**:
```typescript
session: {
  expiresIn: 7 * 24 * 60 * 60,   // 7 days absolute
  updateAge: 60 * 60,             // 1 hour sliding window (reduced from 1 day)
  // Consider role-based timeouts in a custom session plugin
}
```

#### 2.4 Add Caddy Security Headers
**Action**: In the Caddyfile, add:
```caddy
header {
    Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
    X-Content-Type-Options "nosniff"
    X-Frame-Options "DENY"
    Referrer-Policy "strict-origin-when-cross-origin"
    Content-Security-Policy "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'"
    -x-middleware-subrequest
}
```

### Priority 3: Medium (implement within 1 month)

#### 3.1 Encrypt TOTP Secrets at Rest
**Risk**: If the SQLite database file is stolen, plaintext TOTP secrets allow generating valid codes for all users.
**Action**: Either enable libsql database encryption, or implement application-level encryption of the `twoFactor.secret` field using a key derived from `BETTER_AUTH_SECRET`.

#### 3.2 Enable Cookie Cache with JWE
**Risk**: Currently, every request triggers a database lookup via the middleware's fetch to `/api/auth/get-session`. This creates performance overhead and unnecessary DB load.
**Action**:
```typescript
session: {
  cookieCache: {
    enabled: true,
    maxAge: 5 * 60,   // 5 minutes
    strategy: 'jwe',   // Encrypted, not readable by client
  }
}
```
**Warning**: Cookie cache delays session revocation. The 5-minute maxAge is a compromise.

#### 3.3 Force Secure Cookies
**Action**: Even though Better Auth auto-enables Secure in production, explicitly force it:
```typescript
advanced: {
  useSecureCookies: true,
}
```

#### 3.4 Document Passkey Domain Stability
**Risk**: Self-hosters changing their domain will invalidate all passkeys.
**Action**: Add clear documentation that the deployment domain must be stable for passkey authentication. Include recovery instructions (re-enroll via email/password login).

#### 3.5 Implement Account Lockout Logging
**Risk**: Without logging, brute force and credential stuffing attempts go undetected.
**Action**: Log all authentication failures with IP address, user agent, and timestamp. Alert on patterns (e.g., >10 failed attempts for the same email within 1 hour).

### Priority 4: Low (nice-to-have)

#### 4.1 Consider SameSite=Strict
For a self-hosted app that is never embedded or linked to from external sites, SameSite=Strict provides stronger CSRF protection than Lax.

#### 4.2 Database File Encryption
If deploying in environments where filesystem access cannot be fully trusted, enable libsql encryption or SQLCipher.

#### 4.3 Session Token Rotation
Better Auth does not implement automatic token rotation. While mitigated by HttpOnly+Secure+SameSite cookies, periodic token rotation would further reduce the window of stolen-token exploitation.

#### 4.4 Passkey Attestation Verification
For high-assurance deployments, verify authenticator attestation via FIDO Metadata Service. Not needed for typical PrismOS self-hosted use.

---

## 13. Gaps Requiring Further Investigation

1. **Backup code storage format**: Inspect the actual database to determine if `twoFactor.backupCodes` stores hashed or plaintext values. This is the single most important unknown.

2. **Rate limiting functionality**: Write an integration test to confirm Better Auth's rate limiting actually works on the TOTP verification endpoint. GitHub issue #6742 suggests defaults may be ignored.

3. **DAL API route auth verification**: Audit all files in `app/api/dal/` to confirm independent auth checks. The middleware matcher explicitly excludes these routes.

4. **Invite token entropy and expiry**: Verify that invite tokens in the `inviteTokens` table have sufficient entropy (>= 128 bits) and that expired tokens are rejected and cleaned up.

5. **twoFactor.verified column**: Better Auth added a `verified` boolean to prevent unverified TOTP from blocking sign-in. Verify the PrismOS schema includes this column; if not, a migration may be needed.

6. **Password reset flow security**: Verify that the password reset flow uses time-limited tokens, invalidates tokens after use, and does not leak whether an email is registered.

7. **Session IP/UA binding**: The `session` table stores `ipAddress` and `userAgent`. Verify whether Better Auth validates these on subsequent requests (session binding) or only stores them for audit purposes.

8. **Better Auth version monitoring**: Set up a process to track Better Auth releases and security advisories. The library is actively maintained but has had two CVEs in its history.

---

## 14. Sources

### Better Auth Documentation
- [Security Reference](https://better-auth.com/docs/reference/security)
- [Session Management](https://better-auth.com/docs/concepts/session-management)
- [Cookie Configuration](https://better-auth.com/docs/concepts/cookies)
- [Passkey Plugin](https://better-auth.com/docs/plugins/passkey)
- [Options Reference](https://better-auth.com/docs/reference/options)

### Security Advisories
- [CVE-2025-61928: Better Auth API Key Account Takeover](https://zeropath.com/blog/breaking-authentication-unauthenticated-api-key-creation-in-better-auth-cve-2025-61928) (ZeroPath)
- [CVE-2025-53535: Better Auth Open Redirect](https://github.com/better-auth/better-auth/security/advisories/GHSA-36rg-gfq2-3h56) (GitHub Advisory)
- [CVE-2025-29927: Next.js Middleware Bypass](https://securitylabs.datadoghq.com/articles/nextjs-middleware-auth-bypass/) (Datadog Security Labs)
- [CVE-2025-29927: Next.js Authorization Bypass](https://jfrog.com/blog/cve-2025-29927-next-js-authorization-bypass/) (JFrog)
- [Vercel Postmortem on Next.js Middleware Bypass](https://vercel.com/blog/postmortem-on-next-js-middleware-bypass)

### OWASP
- [OWASP Top 10 2025: A07 Authentication Failures](https://owasp.org/Top10/2025/A07_2025-Authentication_Failures/)
- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [OWASP Session Management Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)

### WebAuthn & Passkeys
- [WebAuthn Logic Flaws: Breaking the Passwordless Handshake](https://instatunnel.my/blog/the-webauthn-loop-common-logic-flaws-in-the-passwordless-handshake) (InstaTunnel)
- [Cryptographic Origin Binding](https://workos.com/blog/cryptographic-origin-binding) (WorkOS)
- [Passkeys: Not Perfect But Getting Better](https://www.ncsc.gov.uk/blog-post/passkeys-not-perfect-getting-better) (UK NCSC)
- [WebAuthn Relying Party ID](https://www.corbado.com/blog/webauthn-relying-party-id-rpid-passkeys) (Corbado)
- [Privacy and Security of FIDO2 Revisited](https://petsymposium.org/popets/2025/popets-2025-0100.pdf) (PETS 2025)
- [Defeating FIDO2 using BitM and Reflected XSS](https://link.springer.com/article/10.1007/s11416-025-00556-2) (Springer, 2025)
- [Challenges and Improvements for Passkey Adoption](https://www.mdpi.com/2076-3417/15/8/4414) (MDPI Applied Sciences)

### TOTP & MFA
- [Brute Forcing TOTP MFA is Surprisingly Realistic](https://pulsesecurity.co.nz/articles/totp-bruting) (Pulse Security NZ)
- [MFA Best Practices 2026](https://www.miniorange.com/blog/multi-factor-authentication-mfa-best-practices/) (miniOrange)
- [From TOTP to Phishing-Resistant Passkeys](https://fedresources.com/from-totp-to-phishing-resistant-passkeys-a-guide-to-multi-factor-authentication/) (Fed Resources)

### Session & Cookie Security
- [Bypassing SameSite Cookie Restrictions](https://portswigger.net/web-security/csrf/bypassing-samesite-restrictions) (PortSwigger)
- [SameSite Cookies Explained](https://web.dev/articles/samesite-cookies-explained) (web.dev)
- [DeepWiki: Better Auth Session & Cookie Management](https://deepwiki.com/better-auth/better-auth/3.3-session-and-cookie-management)

### SQLite Security
- [SQLite Security](https://sqlite.org/security.html) (Official)
- [SQLite Encryption and Secure Storage](https://www.sqliteforum.com/p/sqlite-encryption-and-secure-storage)
- [Basic Security Practices for SQLite](https://stephencollins.tech/posts/basic-security-practices-sqlite)

### Better Auth GitHub Issues
- [#6742: Rate limit defaults ignored](https://github.com/better-auth/better-auth/issues/6742)
- [#6035: API key rate limiting unexpected](https://github.com/better-auth/better-auth/issues/6035)
- [#5331: Backup code generation error](https://github.com/better-auth/better-auth/issues/5331)
- [#5738: TOTP-only 2FA method](https://github.com/better-auth/better-auth/issues/5738)
- [#4905: TOTP cookie issues](https://github.com/better-auth/better-auth/issues/4905)

---

*Source files with detailed notes are in `docs/research/sources/`.*

---

## Related Reports

- [ISO 56000 Updates](22-iso56000-updates-2024-2026.md) — ISO 56001 Clause 7 (Support) and Clause 9 (Performance Evaluation) require documented information control and audit trails that depend on secure authentication
- Cross-reference (2026-12-13): the middleware session check above is gone. `proxy.ts` now runs on Node (Next 16) and calls `getAuthenticatedUser` (`platform/auth/auth-session.ts`) directly instead of fetching `/api/auth/get-session`.
