# Better Auth Security Review (2024-2026)

**Date:** April 2026
**Library Version Evaluated:** 1.5.6 (PrismOS current)
**Sources:**
- Better Auth Security Docs — https://better-auth.com/docs/reference/security
- Better Auth Session Management — https://better-auth.com/docs/concepts/session-management
- Better Auth Cookie Docs — https://better-auth.com/docs/concepts/cookies
- CVE-2025-61928 (ZeroPath) — https://zeropath.com/blog/breaking-authentication-unauthenticated-api-key-creation-in-better-auth-cve-2025-61928
- CVE-2025-53535 (GitLab Advisory) — https://advisories.gitlab.com/pkg/npm/better-auth/CVE-2025-53535/
- GitHub Security Advisory GHSA-36rg-gfq2-3h56 — https://github.com/better-auth/better-auth/security/advisories/GHSA-36rg-gfq2-3h56
- GitHub Issues: #5331, #6742, #6035, #5738, #4905
- Better Auth Passkey Plugin — https://better-auth.com/docs/plugins/passkey

**Relevance to PrismOS:** PrismOS uses Better Auth 1.5.6 as its auth library with email/password, TOTP 2FA, and passkeys.

---

## Known CVEs

### CVE-2025-61928 — Critical Account Takeover via API Keys Plugin (CVSS: Critical)

**Affected:** All versions with API keys plugin, fixed in v1.3.26
**Impact:** Unauthenticated attackers could create API keys for arbitrary users by passing a `userId` in the request body. The `createApiKey` handler fabricated a user object from attacker-controlled data when no session was present.
**PrismOS relevance:** PrismOS does NOT use the API keys plugin, so this CVE does not directly affect the deployment. However, it demonstrates the kind of authorization bypass that can exist in Better Auth plugins — any future plugin additions should be audited.

### CVE-2025-53535 — Open Redirect in originCheck Middleware (CVSS: Medium)

**Affected:** Versions before 1.2.10
**Impact:** The `matchesPattern` function used `url.startsWith()` for origin validation, which can be bypassed with crafted URLs. Affected routes: `/verify-email`, `/reset-password/:token`, `/delete-user/callback`, `/magic-link/verify`, `/oauth-proxy-callback`.
**PrismOS relevance:** PrismOS 1.5.6 is well past the fix. No action needed, but this pattern (startsWith for origin validation) is a common vulnerability to watch for in custom code.

## Security Architecture

### Password Hashing
- Uses **scrypt** by default (memory-hard, CPU-intensive)
- Hashing function is customizable via configuration
- Anti-enumeration: sign-up endpoints return identical responses for registered/unregistered emails when `requireEmailVerification` is enabled

### Session Management
- Cookie-based sessions, stored server-side in the database
- Default expiration: 7 days (configurable via `session.expiresIn`)
- Session refresh: when `updateAge` threshold is reached (default: 1 day), expiration extends
- Session freshness: some endpoints require "fresh" sessions (created within `freshAge` limit, default: 1 day)
- Session revocation: individual or bulk (`revokeSession`, `revokeOtherSessions`, `revokeSessions`)
- **WARNING**: When `cookieCache` is enabled, revoked sessions may remain active on other devices until the cookie cache expires (`maxAge`)

### Cookie Security
- All cookies are **signed** using BETTER_AUTH_SECRET
- **HttpOnly**: enabled by default
- **Secure**: automatically enabled in production mode
- **SameSite**: Lax by default
- Three cookie cache encoding strategies: compact (default), jwt, jwe (fully encrypted)
- Secret rotation supported via versioned secrets
- Default cookie names: `session_token`, `session_data`, `dont_remember`
- Cookie prefix customizable (default: `better-auth`)

### CSRF Protection (Multi-Layer)
1. Restricts requests to non-simple headers or `application/json` Content-Type
2. Validates `Origin` headers against `trustedOrigins` configuration
3. `SameSite=Lax` cookie attribute by default
4. Fetch Metadata headers (`Sec-Fetch-Site`, `Sec-Fetch-Mode`, `Sec-Fetch-Dest`) for first-login CSRF
5. Blocks cross-site navigation during sign-in/sign-up without cookies

### Rate Limiting
- Built-in rate limiting across all routes
- Stricter limits on high-risk endpoints
- **Known issues**: GitHub issue #6742 reports route-specific rate limits being ignored; #6035 reports rate limiting not behaving as expected due to `last_request_at` logic
- IP detection reads from `X-Forwarded-For` by default; customizable for Cloudflare etc.

### TOTP Two-Factor
- Stores secret and backup codes in `twoFactor` table
- `verified` boolean prevents unverified TOTP from gating sign-in
- Backup codes work as fallback during enrollment
- **Concern**: Backup codes stored as text — need to verify if they are hashed

### Passkey (WebAuthn)
- Powered by SimpleWebAuthn under the hood
- Requires `rpID` (hostname) and `rpName` configuration
- Stores: publicKey, credentialId, counter, deviceType, backedUp, transports
- Counter verification is built in via SimpleWebAuthn

## Security Hardening Options

| Option | Default | Notes |
|--------|---------|-------|
| `session.expiresIn` | 7 days | Consider reducing for high-security contexts |
| `session.updateAge` | 1 day | Sliding window for session refresh |
| `session.freshAge` | 1 day | Required freshness for sensitive operations |
| `session.cookieCache.strategy` | compact | Consider `jwe` for encrypted session data |
| `advanced.useSecureCookies` | auto | Force `true` in production |
| `rateLimit` | enabled | Verify route-specific limits work correctly |
| `trustedOrigins` | based on baseURL | Must be explicitly configured |
| `disableCSRFCheck` | false | NEVER enable in production |
| `disableOriginCheck` | false | NEVER enable in production |

## Known Issues and Concerns

1. **Rate limiting bugs**: Multiple GitHub issues report rate limiting not working as expected — verify PrismOS rate limiting is functional
2. **Cookie cache + revocation race**: Revoked sessions can persist until cookie cache expires
3. **Backup code storage**: Verify backup codes are stored hashed, not in plaintext
4. **Social login + 2FA**: Users signing in via social providers cannot enable/disable 2FA (requires password verification) — not applicable to PrismOS currently
5. **TOTP enrollment state**: The `verified` boolean was added later; ensure the twoFactor table has this column
