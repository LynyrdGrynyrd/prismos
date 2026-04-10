# WebAuthn/FIDO2 Security Best Practices and Attack Vectors (2024-2026)

**Date:** April 2026
**Sources:**
- FIDO Alliance / W3C WebAuthn specification
- Springer: "Defeating FIDO2/CTAP2/WebAuthn using browser in the middle and reflected XSS" (2025) — https://link.springer.com/article/10.1007/s11416-025-00556-2
- PETS 2025: "Privacy and Security of FIDO2 Revisited" — https://petsymposium.org/popets/2025/popets-2025-0100.pdf
- InstaTunnel: "WebAuthn Logic Flaws: Breaking the Passwordless Handshake" — https://instatunnel.my/blog/the-webauthn-loop-common-logic-flaws-in-the-passwordless-handshake
- WorkOS: "Cryptographic Origin Binding" — https://workos.com/blog/cryptographic-origin-binding
- UK NCSC: "Passkeys: they're not perfect but they're getting better" — https://www.ncsc.gov.uk/blog-post/passkeys-not-perfect-getting-better
- Corbado: "WebAuthn Relying Party ID" — https://www.corbado.com/blog/webauthn-relying-party-id-rpid-passkeys
- Newsletter SecurePatterns: "Passkey Authentication: Secure Relying Party Architecture" — https://newsletter.securepatterns.dev/p/passkey-authentication-architecting-a-secure-relying-party

**Relevance to PrismOS:** PrismOS uses Better Auth's passkey plugin (powered by SimpleWebAuthn) for WebAuthn/FIDO2 passkey authentication. Understanding attack vectors and implementation pitfalls is critical for hardening.

---

## Core Security Strengths of WebAuthn

- **Phishing resistance**: Credentials are cryptographically bound to the origin (rpID). The authenticator refuses to sign challenges for origins other than the one used during registration.
- **No shared secrets**: The server stores only the public key; the private key never leaves the authenticator.
- **Replay protection**: Each authentication ceremony includes a server-generated challenge (nonce) that must be unique and time-bound.
- **Credential isolation**: Each credential is scoped to a specific rpID; it cannot be used across different relying parties.

Phishing attacks show a 15-30% success rate against passwords versus less than 1% against FIDO2.

## Known Attack Vectors (2024-2026)

### 1. Browser-in-the-Middle (BitM) + Reflected XSS
Research published in 2025 (Springer) demonstrates that combining browser-in-the-middle attacks with reflected XSS can defeat FIDO2/WebAuthn. The attack works by:
- Exploiting XSS to inject malicious JavaScript that intercepts the WebAuthn ceremony
- Overriding the `navigator.credentials` API within the browser context
- 115,881 Chrome extensions use activeTab/tabs permission, sufficient for MitB attacks

**Mitigation**: Strong CSP headers, XSS prevention, subresource integrity for scripts.

### 2. Origin & RP ID Validation Gap
Backend systems may verify signatures without validating the `origin` field in `clientDataJSON`. An attacker can proxy a legitimate WebAuthn ceremony through a malicious domain. If the backend skips origin validation, it accepts valid signatures from "invalid" origins.

**Mitigation**: Always validate the `origin` field in `clientDataJSON` against a strict allowlist. Compare full origin strings, not just substrings.

### 3. Static Challenge / Replay Attacks
Using predictable challenges (user IDs, timestamps) allows attackers to intercept signed assertions and replay them. Challenges must be:
- Generated server-side with high entropy (>= 16 bytes)
- Time-bound and single-use
- Consumed immediately after verification (delete from store after first use)
- Stored server-side with 60-120 second TTL

### 4. Subdomain Credential Theft
If the rpID is set to a parent domain (e.g., `example.com`), any subdomain (`user-content.example.com`) can create, use, and exfiltrate passkey credentials valid for all applications under that domain.

**Mitigation**: Use the most specific rpID possible. For PrismOS self-hosted on a single domain, the rpID should match the exact hostname.

### 5. Recovery Flow Attacks
Attackers increasingly target account recovery processes via phishing, potentially undermining passkey security benefits. In 2024, over 22% of breaches exploited credential fallback mechanisms.

**Mitigation**: Encourage multiple passkey enrollment across devices, provide offline recovery codes, require identity verification + 24-hour waiting periods for high-value accounts.

### 6. Attestation Negligence
Defaulting to `attestation: "none"` provides no assurance about authenticator legitimacy. Attackers can register virtual/software-emulated authenticators.

**Mitigation**: For enterprise contexts, use FIDO Metadata Service (MDS3) to verify authenticator properties.

### 7. Frontend/Backend Desync
Frontend signals "success" without backend verifying cryptographic signatures. Multiple 2024 CVEs affected Next.js wrappers where the backend accepted frontend-reported status without signature verification.

**Mitigation**: Backend must be the sole source of truth. Frontend only transports raw bytes.

### 8. Signature Counter Verification
The authenticator increments a counter with each use. Failure to check the counter allows cloned authenticators to be used undetected.

**Mitigation**: Store and verify the signature counter on each authentication. Alert on counter decrements.

### 9. Credential ID Deduplication
Credential IDs are probabilistically unique, not guaranteed. Failing to check for duplicate credential IDs during registration opens authentication confusion attacks.

**Mitigation**: Reject registration attempts when the credential ID already exists in the database.

## NCSC Assessment (UK National Cyber Security Centre)

The NCSC identifies six barriers to passkey adoption:
1. **Inconsistent support**: Multiple passkey "flavors" (device-bound, synced, physical tokens)
2. **Device loss risks**: Unclear recovery paths
3. **Migration challenges**: Transferring passkeys between credential managers is difficult (FIDO Alliance Credential Exchange is being developed)
4. **Account recovery vulnerabilities**: Attackers target recovery processes
5. **Multi-factor ambiguity**: No consensus on whether synced passkeys constitute "multi-factor"
6. **Accessibility gaps**: Assumes exclusive device access and biometric capability

**NCSC recommendation**: Continue using passwords + additional factors rather than passkey-only until these challenges resolve.

## Developer Verification Checklist

- [ ] Parse `clientDataJSON` and enforce strict origin matching
- [ ] Generate random, single-use, time-bound challenges (>= 16 bytes entropy, 60-120s TTL)
- [ ] Cache challenges server-side; delete after first use
- [ ] Audit recovery fallbacks; treat SMS as degraded security
- [ ] Verify attestation via MDS3 for enterprise contexts
- [ ] Never trust frontend validation signals
- [ ] Store and check signature counters
- [ ] Reject duplicate credential IDs during registration
- [ ] Use battle-tested libraries (SimpleWebAuthn, FIDO2-lib)
- [ ] Set rpID to the most specific hostname possible
