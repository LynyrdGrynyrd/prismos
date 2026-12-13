# Authentication & Security

> Synthesized from Report 20. Last updated: 2026-04-10.

## Summary

PrismOS's Phase 4 auth implementation is architecturally sound, using Better Auth 1.5.6, Next.js 15.5.15, and a defense-in-depth approach with middleware plus API-level auth checks. All known CVEs in Better Auth and Next.js are patched in the installed versions. The highest-priority security concerns are TOTP rate limiting (unverified), backup code storage format (unknown), TOTP secret plaintext storage in SQLite, and the need to verify independent auth on DAL API routes. No critical vulnerabilities were found in the current deployment.

## Key Facts

- **Auth stack**: Better Auth 1.5.6 + passkeys (WebAuthn/FIDO2) + TOTP 2FA + email/password (scrypt)
- **All known CVEs patched**: Better Auth past CVE-2025-61928 and CVE-2025-53535; Next.js past CVE-2025-29927
- **Invite-only sign-up** with role-based access (director / evaluator / viewer)
- **WebAuthn is fundamentally phishing-resistant**: <1% attack success vs. 15-30% against passwords
- **TOTP brute force is feasible in 5 hours** (80% probability at 10 guesses/sec) without rate limiting
- **Session management**: 7-day expiry, HttpOnly + Secure + SameSite=Lax cookies, SQLite session storage
- **SQLite has no built-in encryption** -- TOTP secrets stored as plaintext, session tokens readable on filesystem
- **Deployment**: Caddy TLS termination, Docker, self-hosted

## Details

### Architecture

```
Browser -> Caddy TLS -> Next.js Middleware (auth check) -> App / API Routes
                                                              |
                                                    Better Auth API (/api/auth/[...all])
                                                              |
                                                    SQLite (libsql) via Drizzle
```

### Auth Features

| Feature | Status | Implementation |
|---------|--------|---------------|
| Email/password | Shipped | scrypt hashing (Better Auth default) |
| TOTP 2FA | Shipped | With backup codes |
| Passkey/WebAuthn | Shipped | Enrollment and authentication |
| Invite-only sign-up | Shipped | inviteTokens table with role, expiry |
| Role-based access | Shipped | director / evaluator / viewer |
| Middleware auth | Shipped | Skipped for auth API, DAL API, static assets |

### Known Risks (Prioritized)

**Priority 1: Critical**

1. **TOTP rate limiting unverified**: Better Auth has built-in rate limiting but GitHub issue #6742 reports route-specific limits may be ignored. Without rate limiting, TOTP is brute-forceable. Action: write integration test verifying 429 after 5 failed attempts.

2. **Backup code storage format unknown**: The `twoFactor.backupCodes` column may store codes as plaintext. A database breach would immediately compromise all 2FA-protected accounts. Action: inspect actual database values.

3. **DAL API route auth gap**: Routes at `/api/dal/` are excluded from middleware auth and may lack independent auth verification. Action: audit all DAL route handlers for `getAuthenticatedUser()` calls.

**Priority 2: High**

4. **No password strength validation**: No integration with breach databases or minimum complexity. Recommend: zxcvbn + haveibeenpwned Pwned Passwords API, minimum 12 characters.

5. **MFA is optional**: OWASP recommends enforcing MFA. Director accounts should require TOTP or passkey enrollment.

6. **7-day sessions with no idle timeout**: OWASP recommends 2-30 minutes depending on sensitivity. Consider 30-minute idle for directors, 2-hour for evaluators.

7. **Missing Caddy security headers**: HSTS, X-Content-Type-Options, X-Frame-Options, CSP, strip x-middleware-subrequest.

**Priority 3: Medium**

8. **TOTP secrets stored as plaintext in SQLite**: If database file is stolen, attacker can generate valid TOTP codes for all users. Encrypt at application level using key from BETTER_AUTH_SECRET.

9. **No cookie cache**: Every page request triggers a DB session lookup in the proxy (`proxy.ts` calls Better Auth's `getSession` directly; before Dec 2026 it fetched `/api/auth/get-session`). Enable cookie cache with JWE strategy (5-minute maxAge).

10. **Session token not rotated**: Token is static for session lifetime. Mitigated by HttpOnly+Secure+SameSite but periodic rotation would reduce stolen-token window.

### OWASP 2025 Compliance

| OWASP Requirement | Status |
|---|---|
| Enforce MFA | Partial (available, not mandatory) |
| Prevent credential stuffing/brute force | Unverified |
| No default credentials | Compliant (invite-only) |
| NIST 800-63b password policies | Non-compliant |
| No forced password rotation | Compliant |
| Server-side high-entropy session IDs | Compliant |
| No session IDs in URLs | Compliant |
| Session invalidation on logout | Compliant |
| Anti-enumeration on auth endpoints | Compliant |
| Password hashing (scrypt) | Compliant |
| HTTPS enforcement | Compliant (Caddy TLS) |

### WebAuthn Security Properties

- Phishing-resistant via cryptographic origin binding
- SimpleWebAuthn handles challenge generation, counter verification, credential deduplication
- rpID derived from BETTER_AUTH_URL hostname -- domain changes invalidate all passkeys
- Cross-platform passkey success rates ~80%; users should enroll on multiple devices
- Attestation verification not enabled (acceptable for non-enterprise context)

### SQLite Sensitive Data

| Table | Sensitive Fields | Risk |
|-------|-----------------|------|
| session | token | Session hijacking if DB exposed |
| twoFactor | secret, backupCodes | TOTP bypass, full account takeover |
| passkey | publicKey | Low (public keys are not secret) |
| user | email | PII exposure |
| account | accessToken, refreshToken | OAuth token theft |
| inviteTokens | token | Unauthorized account creation |

Mitigation: chmod 600 on database file, store outside web root, consider libsql encryption or SQLCipher.

### Hardening Roadmap

**Immediate:**
- Verify TOTP rate limiting works (integration test)
- Verify backup code hashing
- Audit DAL API routes for independent auth checks

**Within 2 weeks:**
- Add password strength validation (zxcvbn + haveibeenpwned)
- Require MFA for director accounts
- Configure explicit session timeouts
- Add Caddy security headers (HSTS, CSP, etc.)

**Within 1 month:**
- Encrypt TOTP secrets at rest
- Enable cookie cache with JWE
- Force Secure cookies explicitly
- Document passkey domain stability for self-hosters
- Implement account lockout logging

**Nice-to-have:**
- SameSite=Strict (stronger CSRF protection)
- Database file encryption (libsql or SQLCipher)
- Session token rotation
- Passkey attestation verification

### Open Investigations

1. Are backup codes hashed or plaintext in `twoFactor.backupCodes`?
2. Does Better Auth's rate limiting actually work on TOTP endpoints (GitHub #6742)?
3. Do all `/api/dal/` route handlers independently verify auth?
4. Do invite tokens have sufficient entropy (>= 128 bits) and proper expiry?
5. Does the `twoFactor` table include the `verified` boolean column?
6. Does the password reset flow use time-limited tokens and avoid email enumeration?
7. Does Better Auth validate IP/UA on session continuation (binding) or just store for audit?

## PrismOS Implementation Status

| Feature | Status | Notes |
|---------|--------|-------|
| Better Auth + passkeys + TOTP | Shipped (Phase 4) | v1.5.6, past all known CVEs |
| Invite-only sign-up | Shipped | Role-based invitations |
| Role-based access (3 roles) | Shipped | Director / evaluator / viewer |
| Middleware auth | Shipped | CVE-2025-29927 patched |
| Caddy TLS | Shipped | Automatic HTTPS |
| TOTP rate limit verification | Not done | Critical -- needs integration test |
| Backup code hashing verification | Not done | Critical -- needs DB inspection |
| DAL API auth audit | Not done | Critical -- needs route-by-route review |
| Password strength validation | Not built | High priority |
| Mandatory MFA for directors | Not built | High priority |
| Session idle timeout | Not built | High priority |
| Caddy security headers | Not built | High priority |
| TOTP secret encryption | Not built | Medium priority |
| Audit trail | Not built | Phase 5 |
| SSO/SAML | Not built | Phase 5 |

## Sources

- [Report 20: Authentication Security Best Practices 2024-2026](../20-auth-security-best-practices-2024-2026.md)
