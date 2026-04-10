# Passkey Implementation Pitfalls (2025-2026)

**Date:** 2025-2026
**Sources:**
- Security Boulevard: "Passkeys at Scale: Enterprise Deployment Playbook 2026" — https://securityboulevard.com/2026/03/passkeys-at-scale-the-complete-enterprise-deployment-playbook-2026/
- Ofzen: "Passkey Technology Security: Expert October 2025 Guide" — https://www.ofzenandcomputing.com/passkey-technology-security/
- UK NCSC: "Passkeys: not perfect but getting better" — https://www.ncsc.gov.uk/blog-post/passkeys-not-perfect-getting-better
- MDPI: "Challenges and Potential Improvements for Passkey Adoption" — https://www.mdpi.com/2076-3417/15/8/4414
- Passkey Central: "2025 Wrap-Up: Passkey Upgrades and Improvements" — https://www.passkeycentral.org/news-and-events/passkey-upgrades-and-improvements
- Authsignal: "Passwordless authentication in 2025" — https://www.authsignal.com/blog/articles/passwordless-authentication-in-2025-the-year-passkeys-went-mainstream

**Relevance to PrismOS:** PrismOS offers passkey enrollment as an optional auth method. Understanding pitfalls in credential storage, cross-device sync, and recovery is critical.

---

## Credential Storage

### Synced Passkeys
Synced passkeys are stored in cloud keychains:
- **Apple**: iCloud Keychain
- **Google**: Google Password Manager
- **Microsoft**: Windows Hello cloud backup

The private key never leaves the secure enclave/TPM during authentication, but it IS synced (encrypted) across user devices within the same ecosystem.

### Security Implications
- **Pro**: Device loss doesn't mean credential loss (synced across ecosystem)
- **Con**: Security depends on the cloud account security (Apple ID, Google account)
- **Con**: Synced passkeys may not meet "hardware-bound" requirements for high-assurance contexts
- **Con**: Multi-factor ambiguity — no consensus on whether synced passkeys constitute multi-factor auth

### Device-Bound Passkeys
For higher assurance, device-bound passkeys (e.g., hardware security keys) ensure the private key never leaves the physical device. Better Auth's passkey table tracks `backedUp` and `deviceType` fields to distinguish these.

## Cross-Device & Cross-Platform Issues

### Current Challenges
1. **Cross-platform success rates hover around 80%** — significant failure rate
2. **24-48 hour waiting periods** for some recovery flows
3. **Pre-registered backup device requirements** create catch-22 scenarios
4. **Credential Exchange Protocol (CXP)** is being developed by FIDO Alliance to allow passkey transfer between credential managers, but not yet universally available

### Enrollment Prompts
Without auto-triggered enrollment prompts, organizations leave **75% of potential passkey adoption** on the table. The timing of the enrollment prompt carries the most downstream consequences — getting it wrong forces rework of recovery and enrollment strategy.

## Recovery Flows

### Recommended Recovery Hierarchy
1. **Alternate enrolled device**: User with passkeys on multiple devices uses a different device
2. **Backup codes**: Pre-generated one-time codes stored securely by the user
3. **Email re-verification**: Send a verification link to the registered email
4. **IT-issued Temporary Access Pass (TAP)**: For enterprise contexts
5. **Identity verification + waiting period**: For high-value accounts

### Recovery Flow Red Flags
- High recovery flow usage rates indicate enrollment problems (users on wrong devices) or device management problems (lost devices without backup enrollment)
- SMS recovery should be treated as "degraded security state" — notify user, limit permissions for 48 hours
- Recovery processes are increasingly targeted by phishing

## Pitfalls Specific to PrismOS

### 1. rpID Configuration
PrismOS sets `rpID` from `url?.hostname ?? 'localhost'`. This is correct for single-domain deployment, but:
- Must match the exact domain users access the app from
- If PrismOS is accessed via both IP and hostname, passkeys created on one won't work on the other
- Changing the domain later invalidates all existing passkeys

### 2. Credential Management UI
Users who cannot see or manage their enrolled passkeys generate support tickets or abandon passkey use. PrismOS should provide:
- List of enrolled passkeys with names/dates
- Ability to remove passkeys
- Clear indication of which passkeys are synced vs device-bound

### 3. Fallback Authentication
PrismOS supports email/password + TOTP as fallback. Ensure:
- Passkey-only users can still recover via email/password reset
- TOTP enrollment is encouraged alongside passkey enrollment
- Recovery codes are generated and stored securely

### 4. Self-Hosted Domain Stability
Self-hosted apps may change domains more frequently than SaaS. Document that changing the domain invalidates all passkeys and requires re-enrollment.
