import Link from 'next/link';
import { MainLayout } from '@/components/layout/MainLayout';

interface ISocialChannel {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly href: string;
  readonly ctaLabel: string;
}

const OFFICIAL_CHANNELS: readonly ISocialChannel[] = [
  {
    id: 'engineering-feed',
    title: 'Engineering News Feed',
    description:
      'First-party architectural notes, release dispatches, and system reliability updates published directly on our platform.',
    href: '/feed',
    ctaLabel: 'Browse News Feed',
  },
  {
    id: 'direct-contact',
    title: 'Direct Studio Inquiries',
    description:
      'Reach the YI Studio engineering team for technical consulting, architecture reviews, and partnership inquiries.',
    href: '/contact',
    ctaLabel: 'View Contact Options',
  },
];

export default function SocialPage() {
  return (
    <MainLayout>
      <section aria-labelledby="social-heading" className="max-w-3xl">
        <h1 id="social-heading" className="text-3xl font-bold text-gray-900 mb-4">
          Social Media &amp; Official Channels
        </h1>
        <p className="text-gray-700 mb-8 leading-relaxed">
          YI Studio publishes verified engineering updates through privacy-preserving, first-party
          channels without third-party tracking widgets.
        </p>

        <ul className="grid gap-6 sm:grid-cols-2" aria-label="Official communication channels">
          {OFFICIAL_CHANNELS.map((channel) => (
            <li
              key={channel.id}
              className="bg-white border-2 border-[#E87A00] rounded-xl p-6 shadow-sm flex flex-col justify-between"
            >
              <div>
                <h2 className="text-xl font-bold text-gray-900 mb-2">{channel.title}</h2>
                <p className="text-gray-700 text-sm mb-6 leading-relaxed">
                  {channel.description}
                </p>
              </div>
              <Link
                href={channel.href}
                className="inline-flex items-center justify-center px-4 py-2.5 bg-[#E87A00] text-white font-semibold rounded-lg hover:bg-[#cc6b00] focus:outline-none focus:ring-4 focus:ring-[#E87A00]/30 transition-colors"
              >
                {channel.ctaLabel}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </MainLayout>
  );
}
