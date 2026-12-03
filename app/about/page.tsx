import { MainLayout } from '@/components/layout/MainLayout';

export default function AboutPage() {
  return (
    <MainLayout>
      <section className="max-w-3xl">
        <h1 className="text-3xl font-bold mb-6 text-gray-900">About YI Studio</h1>
        <p className="text-gray-700 mb-6 leading-relaxed">
          YI Studio delivers software engineering, web architecture, and systems consulting
          grounded in S.O.L.I.D. design principles and zero-trust data privacy.
        </p>
        <div className="grid gap-6 sm:grid-cols-2">
          <div className="bg-white border-2 border-[#E87A00] rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Modular Architecture</h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Strict interface segregation, deterministic builds, and clean separation between
              static presentation layers and backend API boundaries.
            </p>
          </div>
          <div className="bg-white border-2 border-[#E87A00] rounded-xl p-6 shadow-sm">
            <h2 className="text-lg font-bold text-gray-900 mb-2">Privacy by Design</h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              Zero-state raw PII custody with daily-rotated SHA-256 anonymization, explicit CORS
              allowlists, and fail-closed boundary validation.
            </p>
          </div>
        </div>
      </section>
    </MainLayout>
  );
}
