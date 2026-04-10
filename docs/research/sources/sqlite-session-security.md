# SQLite-Backed Session Storage Security Considerations

**Date:** April 2026
**Sources:**
- SQLite Security Page — https://sqlite.org/security.html
- SQLite Forum: "SQLite Encryption and Secure Storage" — https://www.sqliteforum.com/p/sqlite-encryption-and-secure-storage
- DataSunrise: "SQLite Encryption" — https://www.datasunrise.com/knowledge-center/sqlite-encryption/
- Stephen Collins: "Basic Security Practices for SQLite" — https://stephencollins.tech/posts/basic-security-practices-sqlite
- Databunker: "Secure Session Storage in Web Apps" — https://databunker.org/use-case/secure-session-storage/

**Relevance to PrismOS:** PrismOS uses SQLite (via libsql/Drizzle) for session storage, user accounts, passkey credentials, TOTP secrets, and backup codes. Understanding SQLite-specific security considerations is critical.

---

## Core Security Properties of SQLite

### No Built-In Access Control
SQLite has **no built-in password protection or user authentication**. Security relies entirely on:
- Operating system file permissions
- Application-level access control
- Network isolation (for self-hosted deployments)

### Data at Rest
SQLite databases store data as **plain text files by default**. Anyone with file system access can read the entire database, including:
- Session tokens
- TOTP secrets
- Backup codes
- Passkey public keys
- User email addresses

## Encryption Options

### SQLCipher
- Widely used extension providing **256-bit AES encryption** at rest
- Transparent to the application — no code changes needed
- Adds performance overhead (~5-15% for typical workloads)
- Requires separate build of SQLite or the SQLCipher library

### libsql Encryption
- libsql (used by PrismOS via Turso) supports encryption natively
- Can be enabled via configuration without changing application code

## Security Recommendations for PrismOS

### 1. File System Permissions
```bash
# Database file should be readable only by the app user
chmod 600 /path/to/prismos.db
chown app-user:app-user /path/to/prismos.db
```

### 2. Database File Location
- Store outside the web root (never in `public/`)
- In Docker deployments, use a named volume with restricted permissions
- Ensure the SQLite WAL file (`*.db-wal`) and SHM file (`*.db-shm`) have the same permissions

### 3. Sensitive Data Handling
| Data | Current Storage | Recommendation |
|------|----------------|----------------|
| Session tokens | Plain text in `session.token` | Acceptable if DB is encrypted at rest |
| TOTP secrets | Plain text in `twoFactor.secret` | **Should be encrypted** at application level |
| Backup codes | Plain text in `twoFactor.backupCodes` | **Must be hashed** (bcrypt/scrypt), not stored as plaintext |
| Passkey public keys | Plain text in `passkey.publicKey` | Acceptable (public keys are not secret) |
| User passwords | Hashed via scrypt (Better Auth default) | Correct |

### 4. SQL Injection Prevention
- PrismOS uses Drizzle ORM — parameterized queries by default
- Never construct raw SQL from user input
- Validate all inputs with Zod schemas before database operations

### 5. Backup Security
- Database backups contain all sensitive data
- Encrypt backups before storing or transmitting
- Secure backup storage with the same rigor as the production database

### 6. Concurrency and WAL Mode
- SQLite in WAL mode (default for libsql) allows concurrent reads
- Session lookups are read-heavy — WAL mode is appropriate
- Ensure only one process writes to the database to prevent corruption

### 7. Docker-Specific Concerns
- Named volumes persist data correctly across container restarts
- Bind mounts may have permission issues depending on host OS
- Ensure the database file is not included in Docker image layers (use `.dockerignore`)
- Volume backups should be encrypted

## Comparison with Alternative Session Stores

| Store | Pros | Cons |
|-------|------|------|
| **SQLite** (PrismOS current) | Simple, zero-dependency, persistent | No built-in encryption, file-level access control only |
| **Redis** | Fast, built-in TTL, in-memory | Additional dependency, data loss on restart without persistence |
| **PostgreSQL** | Row-level security, encryption extensions | Heavier dependency for small deployments |

For PrismOS's self-hosted, single-instance deployment model, SQLite is appropriate. The key mitigation is **filesystem permissions + encryption at rest**.
