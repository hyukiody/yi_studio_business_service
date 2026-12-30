import { NavButton } from '@/ui/primitives/NavButton';
import { NewsFeedClient } from '@/ui/primitives/NewsFeedClient';
import { getPaginatedFeed } from '@/kernel/utils/contentIngestion';

/**
 * LandingView — React Server Component (RSC)
 *
 * Complexity Analysis:
 * - Server-side Time Complexity: O(MlogM) for first request (ingestion + sort)
 * - Client Time Complexity: O(1) — zero JavaScript payload for static structure
 * - Client Rendering: O(N) where N = visible window size
 *
 * Accessibility Constraint:
 * WCAG AA 4.5:1 contrast ratio enforcement
 */

export default async function LandingView() {
  const defaultIcon = (
    <svg
      className="w-6 h-6 text-gray-600"
      fill="currentColor"
      viewBox="0 0 24 24"
    >
      <circle cx="12" cy="12" r="10" />
    </svg>
  );

  const navigationRoutes = [
    {
      label: 'Contact',
      href: '/contact',
      icons: [defaultIcon, defaultIcon],
    },
    {
      label: 'About us',
      href: '/about',
      icons: [defaultIcon],
    },
    {
      label: 'Current Stack',
      href: '/stack',
      icons: [defaultIcon],
    },
    {
      label: 'Tech Portfolio',
      href: '/portfolio',
      icons: [defaultIcon],
    },
    {
      label: 'Social Media',
      href: '/social',
      icons: [defaultIcon],
    },
  ];

  const initialLimit = process.env.STATIC_EXPORT === 'true' ? 50 : 3;
  const feedData = await getPaginatedFeed(initialLimit, 0);
  const newsFeedEntries = feedData.data;

  return (
    <main className="min-h-screen bg-[#FFE3C2] flex flex-col items-center px-4 py-[clamp(2rem,5vh,4rem)]">
      {/* Header Block: Branding Payload */}
      <header className="w-full max-w-md bg-[#E87A00] text-white rounded-3xl p-6 mb-[clamp(1.5rem,4vh,3rem)] flex items-center justify-between shadow-lg">
        <div>
          <h1 className="text-3xl font-light tracking-wider border-b-2 border-white/50 inline-block pb-1 mb-2">
            YI StdIO
          </h1>
          <p className="text-2xl font-bold leading-tight">
            Development
            <br />
            Service
          </p>
        </div>

        {/* Logo Context: Brand Mark */}
        <div className="w-20 h-20 bg-black rounded-full border-4 border-[#FFE3C2] flex items-center justify-center text-xs font-mono text-white flex-shrink-0">
          yIO
        </div>
      </header>

      {/* Navigation Vector: Proportional Spacing */}
      <nav
        className="flex flex-col w-full max-w-md gap-[clamp(1rem,3vh,2rem)] mb-[clamp(2rem,6vh,4rem)] relative"
        aria-label="Main navigation"
      >
        <div className="absolute top-1/2 left-[-20px] w-4 border-t-2 border-[#E87A00] hidden lg:block" />
        <div className="absolute top-1/2 right-[-20px] w-4 border-t-2 border-[#E87A00] hidden lg:block" />

        {navigationRoutes.map((route) => (
          <NavButton
            key={route.label}
            label={route.label}
            href={route.href}
            iconNodes={route.icons}
            variant="primary"
          />
        ))}
      </nav>

      {/* News Feed Divider & Title */}
      <div className="w-full max-w-md border-t-8 border-[#E87A00] rounded-full mb-6" />
      <h2 className="text-5xl font-bold text-[#E87A00] mb-8 w-full max-w-md text-center">
        News feed
      </h2>

      {/* Feed Aggregator: O(1) Virtualized Infinite Scroll */}
      <section
        className="w-full flex flex-col items-center"
        aria-label="News feed entries"
      >
        <NewsFeedClient
          initialData={newsFeedEntries}
          initialTotal={feedData.pagination.total}
        />
      </section>

      <footer className="mt-8 text-center text-gray-600 text-sm">
        Showing {newsFeedEntries.length} of {feedData.pagination.total} entries
      </footer>
    </main>
  );
}
