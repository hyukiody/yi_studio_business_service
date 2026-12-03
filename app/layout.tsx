import type { Metadata } from 'next';
import Link from 'next/link';
import './globals.css';
import { Header } from '@/components/layout/Header';

export const metadata: Metadata = {
  title: 'YI Studio Business Service',
  description: 'Professional web services and technology portfolio',
  openGraph: {
    title: 'YI Studio - Professional Development Services',
    description: 'Expert technology consulting and web development',
    type: 'website',
  },
};

const HEADER_NAV_ITEMS = [
  { label: 'About', href: '/about' },
  { label: 'Stack', href: '/stack' },
  { label: 'Portfolio', href: '/portfolio' },
  { label: 'Feed', href: '/feed' },
  { label: 'Social', href: '/social' },
  { label: 'Contact', href: '/contact' },
] as const;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-white text-gray-900 antialiased">
        <Header
          title="YI Studio"
          subtitle="Development Service"
          showLogo={true}
        >
          <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-4 text-sm font-medium">
            {HEADER_NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="px-2.5 py-1.5 rounded-md text-gray-700 hover:text-[#E87A00] hover:bg-[#FFE3C2]/40 transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </Header>
        {children}
      </body>
    </html>
  );
}
