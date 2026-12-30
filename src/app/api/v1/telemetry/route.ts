import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { Prisma } from '@prisma/client';
import { getPrismaClient } from '@/kernel/db/prisma';
import {
  applyCorsHeaders,
  evaluateCors,
  extractClientIp,
} from '@/kernel/security/cors';
import { piiHasher } from '@/kernel/security/pii-hasher';
import {
  telemetryIpLimiter,
  telemetryLimiter,
} from '@/kernel/security/rate-limiter';
import { TelemetryEventRequestSchema } from '@/kernel/security/schemas';

function computeIpRateBucket(rawIp: string): string {
  try {
    return piiHasher.hashIpForStorage(rawIp);
  } catch {
    // Ephemeral in-memory rate-limit key fallback when PII salt is unset in dev
    return crypto.createHash('sha256').update(rawIp).digest('base64url');
  }
}

export async function OPTIONS(request: NextRequest): Promise<NextResponse> {
  const cors = evaluateCors(request);
  if (!cors.allowed) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Origin not allowed' }, { status: 403 }),
      cors
    );
  }
  return applyCorsHeaders(new NextResponse(null, { status: 204 }), cors);
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  const cors = evaluateCors(request);
  if (!cors.allowed) {
    return applyCorsHeaders(
      NextResponse.json(
        { success: false, error: 'Origin not allowed' },
        { status: 403 }
      ),
      cors
    );
  }

  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return applyCorsHeaders(
      NextResponse.json(
        { success: false, error: 'Malformed JSON body' },
        { status: 400 }
      ),
      cors
    );
  }

  const parsed = TelemetryEventRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message || 'Invalid telemetry payload';
    return applyCorsHeaders(
      NextResponse.json({ success: false, error: firstIssue }, { status: 400 }),
      cors
    );
  }

  try {
    // 1. Composite IP + Session rate limiting (blocks sessionId-rotation bypass)
    const ipBucket = computeIpRateBucket(extractClientIp(request));
    const [ipAllowance, sessionAllowance] = await Promise.all([
      telemetryIpLimiter.limit(ipBucket),
      telemetryLimiter.limit(`${ipBucket}:${parsed.data.sessionId}`),
    ]);

    if (!ipAllowance.success || !sessionAllowance.success) {
      return applyCorsHeaders(
        NextResponse.json(
          { success: false, error: 'Rate limit exceeded' },
          { status: 429 }
        ),
        cors
      );
    }

    // 2. Persist anonymized interaction telemetry via shared PrismaClient singleton
    await getPrismaClient().telemetryEvent.create({
      data: {
        eventName: parsed.data.eventName,
        eventType: parsed.data.eventType,
        componentId: parsed.data.componentId,
        sessionId: parsed.data.sessionId,
        metadata: (parsed.data.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });

    return applyCorsHeaders(NextResponse.json({ success: true }), cors);
  } catch (error) {
    console.error('Telemetry ingestion error:', error);
    return applyCorsHeaders(
      NextResponse.json(
        { success: false, error: 'Internal server error' },
        { status: 500 }
      ),
      cors
    );
  }
}
