import { MainLayout } from '@/components/layout/MainLayout';

const PUBLIC_SHOWCASE_HIGHLIGHTS = [
  {
    id: 'dual-mode-showcase-bff',
    name: 'Dual-Mode Web Showcase & BFF',
    language: 'TypeScript / Next.js',
    description:
      'Compile-time split architecture emitting static showcase bundles for CDN/GitHub Pages alongside a hardened standalone Backend-For-Frontend.',
  },
  {
    id: 'zero-state-pii-pipeline',
    name: 'Zero-State PII Boundary Pipeline',
    language: 'TypeScript / Zod / Prisma',
    description:
      'Daily-salted SHA-256 PII anonymization, recursive telemetry metadata scrubbing, and bounded sliding-window rate limiting.',
  },
] as const;

export default function PortfolioPage() {
  return (
    <MainLayout>
      <section className="max-w-3xl">
        <h1 className="text-3xl font-bold mb-4 text-gray-900">Project Portfolio</h1>
        <p className="text-gray-700 mb-8 leading-relaxed">
          Selected public engineering patterns built with architectural rigor, deterministic CI
          verification, and privacy-preserving defaults.
        </p>
        <div className="grid gap-6 sm:grid-cols-2">
          {PUBLIC_SHOWCASE_HIGHLIGHTS.map((item) => (
            <article
              key={item.id}
              className="bg-white border-2 border-[#E87A00] rounded-xl p-6 shadow-sm flex flex-col justify-between"
            >
              <div>
                <span className="inline-block text-xs font-semibold uppercase tracking-wider text-[#E87A00] mb-2">
                  {item.language}
                </span>
                <h2 className="text-xl font-bold text-gray-900 mb-2">{item.name}</h2>
                <p className="text-sm text-gray-700 leading-relaxed">{item.description}</p>
              </div>
            </article>
          ))}
        </div>
      </section>
    </MainLayout>
  );
}
