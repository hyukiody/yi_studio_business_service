# CI/CD & Dual-Mode Build Workflow Notes

1. `ci.yml` validates Prisma schema formatting and migration parity against ephemeral PostgreSQL, runs `prisma generate`, executes `tsc --noEmit`, ESLint, and Vitest security tests, verifies both `output: 'standalone'` and `STATIC_EXPORT=true` (`output: 'export'`) Next.js builds, and enforces `npm audit` + TruffleHog secret scanning.
2. `deploy.yml` configures GitHub Pages (`actions/configure-pages@v4`), generates the Prisma client types, runs lint/typecheck/unit gates, compiles `./out` with `STATIC_EXPORT=true` and `PAGES_BASE_PATH` aligned to the repository Pages path, and deploys via `actions/deploy-pages@v4`.

Reference implementations: `src/app/api/v1/contact/route.ts`, `next.config.mjs`, and `docs/SECURITY.md`.
