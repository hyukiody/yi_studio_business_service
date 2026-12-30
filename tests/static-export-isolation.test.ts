import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ContactForm,
  resolveContactBffConfig,
  submitContactPayload,
} from '@/ui/forms/ContactForm';
import { VirtualizedFeed } from '@/cartridges/showcase/feed/VirtualizedFeed';
import {
  NewsFeedClient,
  fetchFeedPage,
  isStaticShowcaseWithoutExternalBff,
} from '@/ui/primitives/NewsFeedClient';
import { DefaultTelemetryProvider } from '@/kernel/telemetry/provider';
import type { IFeedEntry } from '@/kernel/utils/contentIngestion';

const SAMPLE_ENTRIES: IFeedEntry[] = [
  {
    id: 'entry-1',
    title: 'Static Showcase Article',
    subtitle: 'Zero-PII Static Export',
    isoDateString: '2026-12-15',
    content: 'Verified static export article body.',
  },
];

describe('Track A Static Export — Zero-Outbound /api/v1/* Isolation Suite', () => {
  const originalEnv = { ...process.env };
  let fetchSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NODE_ENV: 'production',
      NEXT_PUBLIC_STATIC_EXPORT: 'true',
      NEXT_PUBLIC_API_BASE_URL: '',
      NEXT_PUBLIC_BASE_PATH: '/yi_studio_business_service',
    };
    fetchSpy = vi.spyOn(globalThis, 'fetch');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
    delete (globalThis as unknown as { window?: unknown }).window;
  });

  it('ContactForm emits data-contact-mode="static-offline" during SSR and makes 0 calls to /api/v1/contact on submit attempt', async () => {
    const config = resolveContactBffConfig();
    expect(config.isStaticShowcase).toBe(true);
    expect(config.hasExternalBff).toBe(false);
    expect(config.hasLiveBff).toBe(false);

    const html = renderToStaticMarkup(React.createElement(ContactForm));
    expect(html).toContain('data-contact-mode="static-offline"');
    expect(html).not.toContain('<form');

    const outcome = await submitContactPayload(
      { name: 'Test User', email: 'test@example.com', message: 'Static attempt' },
      config
    );
    expect(outcome).toEqual({ status: 'offline' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('NewsFeedClient and VirtualizedFeed render cleanly and make 0 calls to /api/v1/feed in static-offline mode', async () => {
    expect(isStaticShowcaseWithoutExternalBff()).toBe(true);

    const newsHtml = renderToStaticMarkup(
      React.createElement(NewsFeedClient, {
        initialData: SAMPLE_ENTRIES,
        initialTotal: 10,
      })
    );
    expect(newsHtml).toContain('Static Showcase Article');

    const virtHtml = renderToStaticMarkup(
      React.createElement(VirtualizedFeed, {
        initialEntries: SAMPLE_ENTRIES,
      })
    );
    expect(virtHtml).toContain('Static Showcase Article');

    const page = await fetchFeedPage(5, 1);
    expect(page).toBeNull();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('DefaultTelemetryProvider makes 0 calls to /api/v1/telemetry (including keepalive) on enqueue + flush in browser static mode', async () => {
    // Simulate hydrated browser window so static-export check (not SSR null check) is tested
    (globalThis as unknown as { window?: Record<string, unknown> }).window = {};

    const provider = new DefaultTelemetryProvider({ autoStart: false });
    await provider.recordEvent({
      eventName: 'page_view',
      sessionId: 'session_static_001',
      timestamp: Date.now(),
    });
    await provider.recordInteraction({
      eventName: 'click_cta',
      eventType: 'click',
      componentId: 'hero_cta',
      sessionId: 'session_static_001',
      timestamp: Date.now(),
    });
    expect(provider.getQueuedCount()).toBe(2);

    await provider.flush();
    expect(provider.getQueuedCount()).toBe(0);
    expect(fetchSpy).not.toHaveBeenCalled();
    provider.stopAutoFlush();
  });
});
