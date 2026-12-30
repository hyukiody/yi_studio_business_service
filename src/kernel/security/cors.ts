import { NextRequest, NextResponse } from 'next/server';

function normalizeOrigin(candidate: string | undefined): string | null {
  if (!candidate) {
    return null;
  }
  const trimmed = candidate.trim();
  if (!trimmed || trimmed === '*') {
    return null;
  }
  try {
    return new URL(trimmed).origin;
  } catch {
    return null;
  }
}

export function getAllowedCorsOrigins(): Set<string> {
  const origins = new Set<string>();
  const rawList = [
    process.env.CORS_ALLOWED_ORIGINS ?? '',
    process.env.CORS_ALLOWED_ORIGIN ?? '',
  ]
    .join(',')
    .split(',');

  for (const item of rawList) {
    const normalized = normalizeOrigin(item);
    if (normalized) {
      origins.add(normalized);
    }
  }

  for (const envUrl of [
    process.env.NEXT_PUBLIC_SITE_URL,
    process.env.NEXT_PUBLIC_APP_URL,
  ]) {
    const normalized = normalizeOrigin(envUrl);
    if (normalized) {
      origins.add(normalized);
    }
  }

  if (process.env.NODE_ENV !== 'production') {
    origins.add('http://localhost:3000');
    origins.add('http://127.0.0.1:3000');
  }

  return origins;
}

export interface CorsDecision {
  allowed: boolean;
  origin: string | null;
}

export function evaluateCors(request: NextRequest): CorsDecision {
  const requestOrigin = request.headers.get('origin')?.trim() || null;
  if (!requestOrigin) {
    return { allowed: true, origin: null };
  }

  // Always allow exact same-origin browser POST/GET requests
  try {
    if (new URL(request.url).origin === requestOrigin) {
      return { allowed: true, origin: requestOrigin };
    }
  } catch {
    // Fall through to explicit allowlist check
  }

  const allowlist = getAllowedCorsOrigins();
  if (allowlist.has(requestOrigin)) {
    return { allowed: true, origin: requestOrigin };
  }

  return { allowed: false, origin: null };
}

export function applyCorsHeaders<T>(
  response: NextResponse<T>,
  decision: CorsDecision
): NextResponse<T> {
  response.headers.set('Vary', 'Origin');
  if (decision.allowed && decision.origin) {
    response.headers.set('Access-Control-Allow-Origin', decision.origin);
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    response.headers.set('Access-Control-Max-Age', '600');
  }
  return response;
}

export function extractClientIp(request: NextRequest): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim();
  if (forwarded) {
    return forwarded;
  }
  const realIp = request.headers.get('x-real-ip')?.trim();
  if (realIp) {
    return realIp;
  }
  return '0.0.0.0';
}
