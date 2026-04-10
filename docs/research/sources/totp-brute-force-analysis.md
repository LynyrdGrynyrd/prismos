# TOTP Brute Force Feasibility Analysis

**Date:** 2024-2025
**Source:** Pulse Security NZ — https://pulsesecurity.co.nz/articles/totp-bruting
**Additional Sources:**
- Medium (Aceiny): "Designing Two-Factor Authentication That Scales" — https://medium.com/@a_zeraibi/designing-two-factor-authentication-that-scales-a2f78fab65e4
- IS Decisions: "How to protect MFA against brute force attacks" — https://www.isdecisions.com/en/blog/mfa/mfa-brute-force-attacks
- Twilio: "Verification and two-factor authentication best practices" — https://www.twilio.com/docs/verify/developer-best-practices

**Relevance to PrismOS:** PrismOS uses TOTP 2FA via Better Auth's two-factor plugin. Without proper rate limiting, TOTP codes can be brute-forced in hours.

---

## The Mathematics of TOTP Brute Force

### Base Probability
A standard 6-digit TOTP code has 1,000,000 possible values. With a 30-second time step, an attacker has a 1/1,000,000 chance per guess per time window.

### Real-World Window Size
Most implementations accept codes from adjacent time windows to account for clock skew. A common configuration accepts 4 codes before and 4 codes after the current code, giving **9 valid codes at any moment**.

This improves attacker odds to **9/1,000,000 per attempt**.

### Attack Feasibility (Binomial Distribution)

| Attack Rate | Duration | Success Probability |
|---|---|---|
| 10 guesses/sec | 1 hour | **28%** |
| 10 guesses/sec | 5 hours | **80%** |
| 1 guess/sec | 24 hours | **54%** |

**Key insight**: At 10 guesses/second with no rate limiting, an attacker has an 80% chance of breaking TOTP within 5 hours.

### With Rate Limiting (5 attempts, 15-minute lockout)
Maximum attempts per hour drops to ~20. At this rate:
- 50% breach probability requires **approximately 6 months**
- Attack becomes impractical

## Best Practices for TOTP Protection

### Rate Limiting
1. **Account lockout** after 3-5 failed TOTP attempts for 15-30 minutes
2. **Progressive delay**: Double the delay after each failed attempt
3. **Atomic counter increment**: Rate limit counters must increment atomically — if parallel requests can bypass the counter, the protection is worthless
4. **Global rate limit** per IP in addition to per-account limits

### Backup Code Security
1. Generate codes during initial TOTP enrollment
2. Use **cryptographically secure random** generation
3. Codes must have **adequate length and entropy** (typically 8-10 alphanumeric characters)
4. Store **hashed** versions of backup codes — never plaintext
5. Each code is **single-use** — mark as consumed after use
6. Limit total number of backup codes (typically 8-10)

### TOTP Secret Security
1. Generate shared secret using CSPRNG
2. Secret must be at least **128 bits** (160 bits recommended, per RFC 4226)
3. Never log or expose the secret after initial enrollment
4. Store encrypted at rest if possible

### General 2FA Hygiene
1. **Single-use**: Each code valid for one verification only
2. **Short expiry**: 30-second time step is standard
3. **Server lockout**: Lock after failed attempts
4. **Logging/alerts**: Log all 2FA attempts, alert on repeated failures
5. **Fallback security**: Backup codes and recovery methods must be as secure as primary 2FA
6. **Require password re-entry**: Before enabling/disabling 2FA
