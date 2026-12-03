# Security Policy

## Security Overview

YI Studio Business Service enforces defense-in-depth across both its static showcase and Backend-For-Frontend (BFF) deployment modes:

1. **Zero-Trust Boundary Validation** - Strict server-side Zod schemas (`lib/security/schemas.ts`) and text sanitization (`lib/security/input-validator.ts`)
2. **Zero-State PII Persistence** - Daily-salted SHA-256 hashing (`hashPII` 64-char hex for email, `hashIpForStorage` 43-char base64url for IP addresses) with constant-time verification
3. **Explicit CORS Allowlisting** - `CORS_ALLOWED_ORIGINS` validation with `Vary: Origin` and `0` wildcard (`*`) headers
4. **Fail-Closed Bot & Rate Protection** - Server-side Cloudflare Turnstile verification in production and Upstash Redis / bounded (`10,000`-key) sliding-window rate limiting
5. **CI/CD & Pre-Commit Scanning** - Automated TruffleHog secret scanning, `npm audit`, Prisma schema drift checks, and pre-commit secret/workspace guards

---

## Reporting Security Issues

**DO NOT** open public GitHub issues for security vulnerabilities.

Instead, please report security concerns privately through **GitHub Security Advisories** (`Security` tab -> `Report a vulnerability`) on this repository, or contact the maintainers via `security@example.com`.

Include:
- Description of the vulnerability
- Affected route or module and steps to reproduce
- Potential security or privacy impact
- Suggested remediation (if available)

---

## Security Best Practices for Contributors

1. **Never commit secrets or local workspace paths**
   ```bash
   # Placeholder-only template in version control (.env.example)
   DATABASE_URL=string
   PII_HASH_SALT_SECRET=string
   TURNSTILE_SECRET_KEY=string
   ```

2. **Use `.env.local` for local development (gitignored)**
   ```bash
   cp .env.example .env.local
   ```

3. **Required GitHub Secrets / Runtime Variables (Dynamic BFF Mode)**
   ```text
   DATABASE_URL              # PostgreSQL connection string
   PII_HASH_SALT_SECRET      # High-entropy secret for daily PII salt rotation
   TURNSTILE_SECRET_KEY      # Cloudflare Turnstile server secret
   CORS_ALLOWED_ORIGINS      # Comma-separated trusted frontend origins
   UPSTASH_REDIS_REST_URL    # Upstash Redis REST endpoint
   UPSTASH_REDIS_REST_TOKEN  # Upstash Redis authentication token
   ```

---

## Security Architecture Summary

| Control | Module | Enforcement |
| :--- | :--- | :--- |
| **Email & IP Anonymization** | `lib/security/pii-hasher.ts` | `SHA-256(value \|\| dailySalt)` (64-char hex / 43-char base64url) |
| **Payload & Metadata Scrubbing** | `lib/security/schemas.ts` | Rejects malformed payloads and nested PII/credential keys in telemetry metadata |
| **Cross-Origin Isolation** | `lib/security/cors.ts` | Rejects unlisted `Origin` headers with `403` |
| **Abuse & DoS Mitigation** | `lib/security/rate-limiter.ts` | `5/hr` contact limit per hashed IP; `100/min` session + `300/min` IP telemetry limits |
| **Static Showcase Fail-Closed** | `components/forms/ContactForm.tsx` | Disables live form POSTs when deployed statically without `NEXT_PUBLIC_API_BASE_URL` |
