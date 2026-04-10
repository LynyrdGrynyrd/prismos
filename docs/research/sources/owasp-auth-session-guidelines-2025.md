# OWASP Authentication & Session Management Guidelines (2025)

**Date:** 2025
**Sources:**
- OWASP Top 10 2025 A07 Authentication Failures — https://owasp.org/Top10/2025/A07_2025-Authentication_Failures/
- OWASP Authentication Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html
- OWASP Session Management Cheat Sheet — https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- IntelligenceX Blog: A07 Deep Dive — https://blog.intelligencex.org/owasp-a07-2025-authentication-failures-comprehensive-guide
- TrustedSec: AppSec Session Management — https://trustedsec.com/blog/appsec-cheat-sheet-session-management

**Relevance to PrismOS:** These are the authoritative guidelines against which PrismOS's auth implementation should be evaluated.

---

## OWASP Top 10 2025: A07 Authentication Failures

Authentication Failures ranks #7 with **36 mapped CWEs** including:
- CWE-287: Improper Authentication
- CWE-384: Session Fixation
- CWE-259: Hard-coded Passwords
- CWE-798: Hard-coded Credentials
- CWE-297: Certificate Validation

### Vulnerability Indicators
An application is vulnerable if it:
1. Permits automated attacks (credential stuffing, brute force)
2. Uses default, weak, or well-known passwords
3. Uses weak credential recovery/forgot-password processes
4. Uses plain text, encrypted, or weakly hashed passwords
5. Has missing or ineffective MFA
6. Exposes session identifiers in URLs
7. Reuses session IDs after successful login (session fixation)
8. Does not correctly invalidate sessions during logout or inactivity

### Prevention Guidelines
1. **Enforce MFA** to prevent credential stuffing, brute force, stolen credential reuse
2. **Support password managers** — do not disable paste on password fields
3. **Eliminate default credentials** especially for admin accounts
4. **Test against weak password lists** (haveibeenpwned.com breach lists)
5. **Adopt NIST 800-63b** for evidence-based password policies
6. **Do NOT force rotation** unless breach is suspected
7. **Rate limit** failed login attempts with consistent error messaging
8. **Use server-side session manager** generating high-entropy random session IDs after login
9. **Validate JWT claims**: verify `aud`, `iss`, and scopes

## OWASP Session Management Cheat Sheet

### Session ID Requirements
- At least **64 bits of entropy** using CSPRNG
- Use generic cookie names (not framework defaults like `JSESSIONID`)
- Session ID must be meaningless — no PII embedded

### Cookie Security Attributes
| Attribute | Requirement | Purpose |
|-----------|-------------|---------|
| **Secure** | Required | Only send over HTTPS |
| **HttpOnly** | Required | Block JavaScript access (XSS defense) |
| **SameSite** | Lax minimum, Strict preferred | CSRF protection |
| **Domain** | Omit or restrict narrowly | Prevent cross-subdomain attacks |
| **Path** | Restrictive | Scope cookie to auth paths |

### Session Fixation Prevention
Session ID **must be regenerated** after any privilege level change:
- After authentication (login)
- After permission/role changes
- After switching between HTTP and HTTPS

### Session Timeout Requirements
| Type | Recommended | Purpose |
|------|-------------|---------|
| **Idle timeout** | 2-5 min (high-value), 15-30 min (low-risk) | Protect unattended sessions |
| **Absolute timeout** | 4-8 hours | Maximum session lifetime |
| **Renewal timeout** | Optional | Periodic session ID regeneration |

Enforcement must be **server-side only** — never rely on client-side time tracking.

### Session Revocation
- Use `Cache-Control: no-store` to prevent session caching
- Implement `Clear-Site-Data` header during logout
- Invalidate session server-side on logout (not just client cookie deletion)

### Transport Security
- HTTPS for entire session lifecycle
- Implement HSTS headers
- Never switch between HTTP/HTTPS mid-session

## Attack Scenarios (from OWASP 2025)

1. **Hybrid password spray**: Attackers adjust leaked credentials incrementally (Winter2025 -> Winter2026)
2. **Single-factor reliance**: Passwords as sole factor + complexity requirements driving reuse
3. **Session timeout abuse**: Improperly configured timeouts allowing access through shared computers
