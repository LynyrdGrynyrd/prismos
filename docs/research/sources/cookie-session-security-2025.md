# Cookie & Session Security Best Practices (2025)

**Date:** 2025
**Sources:**
- PortSwigger: "Bypassing SameSite cookie restrictions" — https://portswigger.net/web-security/csrf/bypassing-samesite-restrictions
- OWASP: SameSite — https://owasp.org/www-community/SameSite
- web.dev: "SameSite cookies explained" — https://web.dev/articles/samesite-cookies-explained
- Better Auth Cookie Docs — https://better-auth.com/docs/concepts/cookies
- Better Auth Session Management — https://better-auth.com/docs/concepts/session-management

**Relevance to PrismOS:** PrismOS uses Better Auth's cookie-based session management. Understanding cookie security attributes and potential bypass techniques is essential.

---

## Cookie Security Attributes Checklist

### Required Attributes for Session Cookies

| Attribute | Value | Purpose | PrismOS Status |
|-----------|-------|---------|----------------|
| **Secure** | true | Only send over HTTPS | Auto in production (Better Auth) |
| **HttpOnly** | true | Block JavaScript access | Enabled by default (Better Auth) |
| **SameSite** | Lax (minimum) | CSRF protection | Lax by default (Better Auth) |
| **Domain** | Omit or strict | Prevent subdomain leakage | Not explicitly set |
| **Path** | Restrictive | Scope cookie | Default `/` |

### SameSite Attribute Details

**SameSite=Lax** (Better Auth default, Chrome default since 2024):
- Cookies sent with same-site requests and top-level GET navigations from other sites
- Blocks cookies on cross-site POST requests
- Does NOT protect against GET-based CSRF (e.g., state-changing GET endpoints)

**SameSite=Strict** (more secure):
- Cookies never sent on any cross-site request
- Breaks some legitimate flows (e.g., clicking links from email)
- Recommended for admin panels or apps that never need cross-site traffic

**For PrismOS**: SameSite=Lax is appropriate since the app is self-hosted and accessed directly. Consider Strict if PrismOS is never linked to from external sites.

### Known SameSite Bypasses (PortSwigger, 2024-2025)
1. **Method override**: If the app accepts `_method` parameter or `X-HTTP-Method-Override` header, POST actions can be triggered via GET links
2. **Gadget chains**: Using same-site redirects or sibling subdomains to escalate from Lax to full cookie access
3. **Client-side redirects**: JavaScript-driven redirects may carry cookies differently

## Session Security for Self-Hosted Apps

### Session Fixation Prevention
- Better Auth generates new session IDs on login (standard behavior)
- Verify that session IDs are regenerated on privilege changes (role changes)

### Session Lifetime
Better Auth defaults:
- **expiresIn**: 7 days — relatively long; consider reducing for director-level access
- **updateAge**: 1 day — sliding window refresh
- **freshAge**: 1 day — required freshness for sensitive operations

Recommended for PrismOS:
- Keep 7-day expiry for evaluator/viewer roles
- Consider shorter expiry (1-2 days) for director role
- Ensure `freshAge` is enforced for settings changes and user management

### Token Rotation
Better Auth does NOT implement automatic session token rotation (generating a new token on each request or at intervals). The session token remains constant for the duration of the session.

**Risk**: If a session token is stolen (via XSS, network sniffing), it remains valid until expiry.
**Mitigation**: HttpOnly + Secure + SameSite cookies significantly reduce token theft vectors. Enforce HTTPS via Caddy TLS.

### Session Revocation
- Individual session revocation via `revokeSession()`
- Bulk revocation via `revokeSessions()` or `revokeOtherSessions()`
- **WARNING**: With cookie caching enabled, revoked sessions may persist for up to `maxAge` duration
- Password change can trigger session revocation (`revokeOtherSessions: true`)

### Cache-Control Headers
Ensure protected pages include:
```
Cache-Control: no-store, no-cache, must-revalidate
Pragma: no-cache
```
This prevents browsers and proxies from caching authenticated content.
