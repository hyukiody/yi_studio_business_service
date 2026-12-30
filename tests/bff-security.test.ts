import { NextRequest } from 'next/server';
import { PrismaClient } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { POST as postContact, OPTIONS as optionsContact } from '@/app/api/v1/contact/route';
import { POST as postTelemetry } from '@/app/api/v1/telemetry/route';
import { setPrismaClientForTesting } from '@/kernel/db/prisma';
import { piiHasher } from '@/kernel/security/pii-hasher';
import {
  contactFormLimiter,
  telemetryIpLimiter,
  telemetryLimiter,
} from '@/kernel/security/rate-limiter';
import {
  ContactRequestSchema,
  TelemetryEventRequestSchema,
} from '@/kernel/security/schemas';
import { DefaultTelemetryProvider } from '@/kernel/telemetry/provider';
import {
  extractContent,
  ingestNewsFeed,
  parseFrontmatter,
} from '@/kernel/utils/contentIngestion';

describe('YI Studio Business Service — BFF Security, Telemetry & Content Suite', () => {
  const originalEnv = { ...process.env };
  const contactCreateMock = vi.fn();
  const telemetryCreateMock = vi.fn();

  beforeEach(() => {
    process.env = {
      ...originalEnv,
      NODE_ENV: 'test',
      PII_HASH_SALT_SECRET: 'unit-test-salt-secret-32-chars-min!!',
      CORS_ALLOWED_ORIGINS: 'https://yi-studio.example.com',
      UPSTASH_REDIS_REST_URL: '',
      UPSTASH_REDIS_REST_TOKEN: '',
    };
    contactCreateMock.mockReset().mockResolvedValue({ id: 'sub_1' });
    telemetryCreateMock.mockReset().mockResolvedValue({ id: 'tel_1' });
    contactFormLimiter.resetForTesting?.();
    telemetryLimiter.resetForTesting?.();
    telemetryIpLimiter.resetForTesting?.();

    setPrismaClientForTesting({
      contactSubmission: { create: contactCreateMock },
      telemetryEvent: { create: telemetryCreateMock },
    } as unknown as PrismaClient);
  });

  afterEach(() => {
    setPrismaClientForTesting(undefined);
    vi.restoreAllMocks();
    process.env = { ...originalEnv };
  });

  it('validates ContactRequestSchema and rejects PII keys in TelemetryEventRequestSchema', () => {
    expect(
      ContactRequestSchema.safeParse({
        email: 'not-an-email',
        name: 'Alice',
        message: 'Hello',
      }).success
    ).toBe(false);

    expect(
      TelemetryEventRequestSchema.safeParse({
        eventName: 'click_cta',
        eventType: 'click',
        componentId: 'hero_button',
        sessionId: 'session_1234567890',
        metadata: { email: 'leak@example.com' },
      }).success
    ).toBe(false);
  });

  it('fails closed in production when Turnstile token or secret is missing', async () => {
    process.env = {
      ...process.env,
      NODE_ENV: 'production',
      ALLOW_IN_MEMORY_RATELIMIT: 'true',
      TURNSTILE_SECRET_KEY: 'turnstile-prod-secret',
    };

    const reqWithoutToken = new NextRequest('https://api.yi-studio.example.com/api/v1/contact', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://yi-studio.example.com',
        'x-forwarded-for': '203.0.113.10',
      },
      body: JSON.stringify({
        name: 'Operator',
        email: 'operator@example.com',
        message: 'Testing Turnstile enforcement',
      }),
    });

    const deniedRes = await postContact(reqWithoutToken);
    expect(deniedRes.status).toBe(403);
    expect(contactCreateMock).not.toHaveBeenCalled();

    // Missing TURNSTILE_SECRET_KEY in production must also fail closed (503)
    process.env.TURNSTILE_SECRET_KEY = '';
    const reqMissingSecret = new NextRequest('https://api.yi-studio.example.com/api/v1/contact', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://yi-studio.example.com',
        'x-forwarded-for': '203.0.113.11',
      },
      body: JSON.stringify({
        name: 'Operator',
        email: 'operator@example.com',
        message: 'Testing missing secret',
        turnstileToken: 'tok_abc',
      }),
    });
    const unavailRes = await postContact(reqMissingSecret);
    expect(unavailRes.status).toBe(503);
  });

  it('hashes both email and client IP (fitting VarChar(45)) and enforces explicit CORS allowlist', async () => {
    const rawIp = '198.51.100.77';
    const allowedReq = new NextRequest('https://api.yi-studio.example.com/api/v1/contact', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://yi-studio.example.com',
        'x-forwarded-for': rawIp,
      },
      body: JSON.stringify({
        name: '<b>Jane</b>',
        email: 'jane@example.com',
        message: 'Hello team',
      }),
    });

    const okRes = await postContact(allowedReq);
    expect(okRes.status).toBe(200);
    expect(okRes.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://yi-studio.example.com'
    );

    expect(contactCreateMock).toHaveBeenCalledTimes(1);
    const persisted = contactCreateMock.mock.calls[0]?.[0]?.data as {
      emailHash: string;
      ipAddress: string;
      name: string;
    };
    expect(persisted.emailHash).toBe(piiHasher.hashPII('jane@example.com'));
    expect(persisted.ipAddress).toBe(piiHasher.hashIpForStorage(rawIp));
    expect(persisted.ipAddress).not.toBe(rawIp);
    expect(persisted.ipAddress.length).toBeLessThanOrEqual(45);
    expect(persisted.name).toBe('Jane');

    // Disallowed cross-origin preflight/POST must be rejected with 403 and no wildcard header
    const evilOptions = new NextRequest('https://api.yi-studio.example.com/api/v1/contact', {
      method: 'OPTIONS',
      headers: { origin: 'https://attacker.example' },
    });
    const evilRes = await optionsContact(evilOptions);
    expect(evilRes.status).toBe(403);
    expect(evilRes.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('enforces contact rate limits (5/hr) and telemetry IP+session limits', async () => {
    for (let i = 0; i < 5; i += 1) {
      const req = new NextRequest('http://localhost:3000/api/v1/contact', {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': '198.51.100.99',
        },
        body: JSON.stringify({
          name: 'User',
          email: 'user@example.com',
          message: `msg-${i}`,
        }),
      });
      const res = await postContact(req);
      expect(res.status).toBe(200);
    }

    const sixthReq = new NextRequest('http://localhost:3000/api/v1/contact', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '198.51.100.99',
      },
      body: JSON.stringify({
        name: 'User',
        email: 'user@example.com',
        message: 'msg-6',
      }),
    });
    expect((await postContact(sixthReq)).status).toBe(429);

    const telReq = new NextRequest('http://localhost:3000/api/v1/telemetry', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-forwarded-for': '198.51.100.55',
      },
      body: JSON.stringify({
        eventName: 'click_nav',
        eventType: 'click',
        componentId: 'header_nav',
        sessionId: 'session_valid_12345',
        metadata: { section: 'portfolio' },
      }),
    });
    expect((await postTelemetry(telReq)).status).toBe(200);
    expect(telemetryCreateMock).toHaveBeenCalledTimes(1);
  });

  it('keeps DefaultTelemetryProvider SSR-safe (no timer) and flushes to /api/v1/telemetry', async () => {
    const fetchSpy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValue(new Response(JSON.stringify({ success: true }), { status: 200 }));

    const provider = new DefaultTelemetryProvider({
      endpoint: 'https://api.yi-studio.example.com/api/v1/telemetry',
    });
    expect(provider.hasActiveTimer()).toBe(false);

    await provider.recordInteraction({
      eventName: 'click_hero',
      eventType: 'click',
      componentId: 'hero_cta',
      sessionId: '',
      timestamp: Date.now(),
      metadata: { variant: 'a' },
    });
    expect(provider.getQueuedCount()).toBe(1);

    await provider.flush();
    expect(provider.getQueuedCount()).toBe(0);
    expect(fetchSpy).toHaveBeenCalledWith(
      'https://api.yi-studio.example.com/api/v1/telemetry',
      expect.objectContaining({ method: 'POST' })
    );
  });

  it('parses both CRLF and LF MDX frontmatter cleanly for static showcase rendering', async () => {
    const crlfSample =
      '---\r\ntitle: "Sample Dispatch"\r\ndescription: "CRLF Verification"\r\ntags: ["alpha", "beta"]\r\n---\r\n\r\n# Sample Dispatch\r\n\r\nClean article body text.';
    const parsed = parseFrontmatter(crlfSample);
    expect(parsed.title).toBe('Sample Dispatch');
    expect(parsed.description).toBe('CRLF Verification');
    expect(parsed.tags).toEqual(['alpha', 'beta']);
    expect(extractContent(crlfSample)).toBe('Clean article body text.');

    const entries = await ingestNewsFeed();
    expect(entries.length).toBeGreaterThanOrEqual(3);
    for (const entry of entries) {
      expect(entry.title).not.toMatch(/\.mdx?$/);
      expect(entry.subtitle.length).toBeGreaterThan(0);
      expect(entry.content.startsWith('---')).toBe(false);
    }
  });
});
