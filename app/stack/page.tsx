import { MainLayout } from '@/components/layout/MainLayout';

const STACK_LAYERS = [
  {
    category: 'Presentation & Static Showcase',
    items: ['Next.js App Router (React Server Components)', 'TypeScript Strict Mode', 'Tailwind CSS (WCAG AA Contrast)'],
  },
  {
    category: 'Backend-For-Frontend & Persistence',
    items: ['Zod Boundary Schemas', 'Prisma ORM (PostgreSQL)', 'Upstash Redis & Bounded Sliding-Window Rate Limiting'],
  },
  {
    category: 'Security & Verification',
    items: ['Daily-Rotated SHA-256 PII Hashing', 'Cloudflare Turnstile Verification', 'Vitest, ESLint & GitHub Actions Drift Gates'],
  },
] as const;

export default function StackPage() {
  return (
    <MainLayout>
      <section className="max-w-3xl">
        <h1 className="text-3xl font-bold mb-4 text-gray-900">Technology Stack</h1>
        <p className="text-gray-700 mb-8 leading-relaxed">
          Modern technologies and frameworks selected for production reliability, deterministic
          builds, and strict data minimization.
        </p>
        <div className="grid gap-6">
          {STACK_LAYERS.map((layer) => (
            <div
              key={layer.category}
              className="bg-white border-2 border-[#E87A00] rounded-xl p-6 shadow-sm"
            >
              <h2 className="text-lg font-bold text-gray-900 mb-3">{layer.category}</h2>
              <ul className="list-disc list-inside space-y-1.5 text-sm text-gray-700">
                {layer.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
    </MainLayout>
  );
}
