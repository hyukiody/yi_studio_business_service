'use client';

import { useState } from 'react';

/**
 * ContactForm — Production-Ready Lead Capture with Static Showcase Fail-Closed Gate
 *
 * In static showcase deployments (`output: 'export'`), interactive form submission
 * fails closed unless `NEXT_PUBLIC_API_BASE_URL` is explicitly configured to a
 * valid HTTPS (or local `http://localhost` / `http://127.0.0.1`) external BFF origin.
 */

function isValidExternalBffUrl(rawBase: string): boolean {
  if (!rawBase) {
    return false;
  }

  try {
    const parsed = new URL(rawBase);
    if (parsed.protocol === 'https:') {
      return Boolean(parsed.hostname);
    }
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export interface ContactBffConfig {
  isStaticShowcase: boolean;
  hasExternalBff: boolean;
  hasLiveBff: boolean;
  contactEndpoint: string;
}

/**
 * Synchronously resolves static-showcase vs. BFF mode during render
 * (zero useEffect / window checks so SSR static export and hydrated DOM match).
 */
export function resolveContactBffConfig(): ContactBffConfig {
  const isStaticShowcase = process.env.NEXT_PUBLIC_STATIC_EXPORT === 'true';
  const configuredApiBase = (process.env.NEXT_PUBLIC_API_BASE_URL ?? '')
    .trim()
    .replace(/\/+$/, '');
  const configuredBasePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? '')
    .trim()
    .replace(/\/+$/, '');
  const hasExternalBff = isValidExternalBffUrl(configuredApiBase);
  const hasLiveBff = isStaticShowcase ? hasExternalBff : true;
  const contactEndpoint = hasExternalBff
    ? `${configuredApiBase}/api/v1/contact`
    : `${configuredBasePath}/api/v1/contact`;

  return {
    isStaticShowcase,
    hasExternalBff,
    hasLiveBff,
    contactEndpoint,
  };
}

export async function submitContactPayload(
  payload: { name: unknown; email: unknown; message: unknown },
  config: ContactBffConfig = resolveContactBffConfig()
): Promise<{ status: 'offline' | 'success' | 'error'; errorMessage?: string }> {
  if (!config.hasLiveBff) {
    return { status: 'offline' };
  }

  try {
    const response = await fetch(config.contactEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const result = (await response.json()) as {
      success?: boolean;
      message?: string;
      error?: string;
    };

    if (response.ok && result.success) {
      return { status: 'success' };
    }
    return {
      status: 'error',
      errorMessage: result.error || 'Failed to send message',
    };
  } catch (error) {
    console.error('Contact form submission failed:', error);
    return {
      status: 'error',
      errorMessage: 'An unexpected error occurred. Please try again.',
    };
  }
}

export function ContactForm() {
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const bffConfig = resolveContactBffConfig();
  const { hasLiveBff } = bffConfig;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!hasLiveBff) {
      return;
    }

    setStatus('loading');
    setErrorMessage('');

    const formData = new FormData(event.currentTarget);
    const data = {
      name: formData.get('name'),
      email: formData.get('email'),
      message: formData.get('message'),
    };

    const outcome = await submitContactPayload(data, bffConfig);
    if (outcome.status === 'success') {
      setStatus('success');
    } else if (outcome.status === 'error') {
      setStatus('error');
      setErrorMessage(outcome.errorMessage || 'Failed to send message');
    }
  }

  if (!hasLiveBff) {
    return (
      <section
        role="status"
        aria-live="polite"
        aria-labelledby="static-showcase-contact-heading"
        data-contact-mode="static-offline"
        className="w-full max-w-md p-6 bg-[#FFE3C2]/60 border-4 border-[#E87A00] rounded-xl text-gray-900 shadow-sm"
      >
        <h2
          id="static-showcase-contact-heading"
          className="text-xl font-bold text-gray-900 mb-2"
        >
          Interactive Form Offline (Static Showcase)
        </h2>
        <p className="text-sm text-gray-800 leading-relaxed mb-4">
          Interactive form intake is offline while this site runs in static showcase mode without
          an external backend-for-frontend endpoint configured. No form data or personally
          identifiable information is transmitted from this page.
        </p>
        <button
          type="button"
          disabled
          aria-disabled="true"
          className="w-full p-4 bg-gray-300 text-gray-700 font-bold rounded-lg cursor-not-allowed"
        >
          Form Intake Offline in Static Mode
        </button>
      </section>
    );
  }

  if (status === 'success') {
    return (
      <div className="p-8 bg-green-50 border-2 border-green-500 rounded-xl text-center">
        <h2 className="text-2xl font-bold text-green-700 mb-2">Message Sent!</h2>
        <p className="text-green-600">Thank you for reaching out. We will get back to you shortly.</p>
        <button
          onClick={() => setStatus('idle')}
          className="mt-4 text-green-700 underline font-medium"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-6 w-full max-w-md">
      <div className="flex flex-col gap-2">
        <label htmlFor="name" className="text-sm font-bold text-gray-700 uppercase tracking-wider">
          Name
        </label>
        <input
          id="name"
          name="name"
          required
          type="text"
          placeholder="Your name"
          className="p-4 border-4 border-[#E87A00] rounded-lg focus:ring-4 focus:ring-[#E87A00]/20 outline-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="text-sm font-bold text-gray-700 uppercase tracking-wider">
          Email
        </label>
        <input
          id="email"
          name="email"
          required
          type="email"
          placeholder="your@email.com"
          className="p-4 border-4 border-[#E87A00] rounded-lg focus:ring-4 focus:ring-[#E87A00]/20 outline-none"
        />
      </div>

      <div className="flex flex-col gap-2">
        <label htmlFor="message" className="text-sm font-bold text-gray-700 uppercase tracking-wider">
          Message
        </label>
        <textarea
          id="message"
          name="message"
          required
          rows={4}
          placeholder="How can we help?"
          className="p-4 border-4 border-[#E87A00] rounded-lg focus:ring-4 focus:ring-[#E87A00]/20 outline-none transition-all"
        />
      </div>

      {status === 'error' && (
        <div className="p-4 bg-red-50 border-2 border-red-500 rounded-lg text-red-700 text-sm">
          {errorMessage}
        </div>
      )}

      <button
        type="submit"
        disabled={status === 'loading'}
        className="mt-4 p-4 bg-[#E87A00] text-white font-bold rounded-lg shadow-lg hover:bg-[#FF8A00] active:scale-95 transition-all disabled:opacity-50 disabled:scale-100"
      >
        {status === 'loading' ? 'Sending...' : 'Send Message'}
      </button>
    </form>
  );
}
