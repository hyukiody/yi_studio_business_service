# YI Studio Business Service

S.O.L.I.D.-compliant, zero-state PII corporate showcase and Next.js App Router Backend-For-Frontend (BFF), engineered with a compile-time **Dual-Mode Deployment Split** (`STATIC_EXPORT=true` static showcase for GitHub Pages / CDN vs. `output: 'standalone'` containerized BFF) and an isolated persistence schema.

---

## 1. Dual-Mode Build & Deployment Architecture

| Mode | Build Command | Output & Runtime Behavior |
| :--- | :--- | :--- |
| **Static Showcase (`GitHub Pages` / CDN)** | `npm run build:static` (`STATIC_EXPORT=true npm run build`) | Emits prerendered static routes and `.nojekyll` into `out/` (`output: 'export'` in `next.config.mjs`). Supports subpath hosting via `PAGES_BASE_PATH` / `NEXT_PUBLIC_BASE_PATH` (automatically wired from `actions/configure-pages` in `.github/workflows/deploy.yml`). When `NEXT_PUBLIC_API_BASE_URL` is unset, `src/ui/forms/ContactForm.tsx` disables live POST submission fail-closed and `src/ui/primitives/NewsFeedClient.tsx` serves pre-ingested MDX entries offline. |
| **Containerized Dynamic BFF** | `npm run build` (`output: 'standalone'`) | Bundles the Node.js standalone server and `src/app/api/v1/{contact,telemetry,feed}/route.ts` backed by Prisma (`prisma/schema.prisma`) and Upstash Redis / bounded in-memory rate limiting. |

### Security & Privacy Controls (`src/kernel/security/*` & `src/kernel/db/prisma.ts`)
1. **Zero-State Daily-Rotated PII Hashing (`src/kernel/security/pii-hasher.ts`):**
   - `hashPII`: 64-char hex `SHA-256(pii || dailySalt)` with constant-time `timingSafeEqual` verification and fail-closed salt resolution (`PII_HASH_SALT_SECRET`).
   - `hashIpForStorage`: **43-char base64url** `SHA-256(ip || dailySalt)`, preserving full 256-bit digest entropy inside PostgreSQL `@db.VarChar(45)` columns without truncation or raw IP retention.
2. **Zod Boundary Validation & Recursive PII Rejection (`src/kernel/security/schemas.ts`):**
   - `ContactRequestSchema`, `TelemetryEventRequestSchema`, and `FeedQuerySchema` enforce strict boundary schemas and recursively reject forbidden nested PII or credential keys (`email`, `phone`, `ip`, `ipaddress`, `password`, `secret`, `token`, `authorization`) inside telemetry `metadata`.
3. **Explicit CORS Allowlist (`src/kernel/security/cors.ts`):**
   - Enforces `CORS_ALLOWED_ORIGINS` (plus configured site origins) with `Vary: Origin` and `403` responses on untrusted cross-origin requests (`0` `*` wildcards).
4. **Fail-Closed Cloudflare Turnstile (`src/app/api/v1/contact/route.ts`):**
   - Returns `503 Service Unavailable` in `NODE_ENV=production` when `TURNSTILE_SECRET_KEY` is unset, and verifies tokens server-side before database writes.
5. **Bounded & Distributed Rate Limiting (`src/kernel/security/rate-limiter.ts`):**
   - Uses lazy Upstash Redis sliding-window limiters when `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` are configured (failing closed in `NODE_ENV=production` unless `ALLOW_IN_MEMORY_RATELIMIT=true`), with a `BoundedInMemoryLimiter` (`maxBuckets = 10_000`) fallback for local development and tests.
6. **Isolated Prisma Singleton (`src/kernel/db/prisma.ts`, `prisma/schema.prisma`):**
   - Lazy `PrismaClient` singleton managing `ContactSubmission`, `TelemetryEvent`, and `RateLimitState` in a dedicated application database schema.

---

## 2. Directory Structure

```text
├── .github/workflows/{ci,deploy}.yml                        # CI drift/security gates & GitHub Pages deployment
├── content/{news,portfolio}/                                # MDX engineering articles & portfolio metadata
├── docs/                                                    # Public security, privacy, and architecture guides
├── prisma/{migrations,schema.prisma,seed.ts}                # PostgreSQL data model & baseline migration
├── public/.nojekyll                                         # Preserves _next/ assets on GitHub Pages
├── src/
│   ├── app/
│   │   ├── (public)/{about,contact,feed,portfolio,social,stack}/  # Track A static showcase & MDX feed routes
│   │   └── api/v1/{contact,telemetry,feed}/route.ts               # Hardened App Router BFF endpoints
│   ├── cartridges/showcase/feed/                            # Showcase feature cartridge components
│   ├── kernel/
│   │   ├── db/prisma.ts                                     # Lazy PrismaClient singleton
│   │   ├── hooks/                                           # Telemetry, Turnstile & virtualization hooks
│   │   ├── security/{cors,environment-config,input-validator,pii-hasher,rate-limiter,schemas}.ts
│   │   ├── telemetry/{interfaces,provider}.ts               # SSR-safe batched keepalive telemetry client
│   │   └── utils/{common,contentIngestion,virtualization}.ts
│   └── ui/{forms,layout,primitives}/                        # S.O.L.I.D. UI components (SSR-safe)
└── tests/{bff-security,static-export-isolation}.test.ts     # Vitest security, isolation & content suites
```

---

## 3. Verification & Build Commands

```bash
npx prisma generate
npx prisma validate
npx prisma format --check
npx tsc --noEmit
npm run lint
npx vitest run --pool=forks --maxWorkers=2
npm run build          # Dynamic standalone BFF build (.next-standalone/standalone)
npm run build:static   # Static export build (STATIC_EXPORT=true -> out/)
```

**License**: MIT
