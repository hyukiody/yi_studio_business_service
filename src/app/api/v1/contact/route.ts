import { NextRequest, NextResponse } from 'next/server';
import { getPrismaClient } from '@/kernel/db/prisma';
import {
  applyCorsHeaders,
  evaluateCors,
  extractClientIp,
} from '@/kernel/security/cors';
import { inputValidator } from '@/kernel/security/input-validator';
import { piiHasher } from '@/kernel/security/pii-hasher';
import { contactFormLimiter } from '@/kernel/security/rate-limiter';
import { ContactRequestSchema } from '@/kernel/security/schemas';

export interface IContactResponse {
  success: boolean;
  message: string;
  error?: string;
}

function shouldEnforceTurnstile(): boolean {
  return (
    process.env.NODE_ENV === 'production' ||
    process.env.TURNSTILE_ENFORCE === 'true'
  );
}

async function validateTurnstileToken(
  token: string,
  secretKey: string
): Promise<boolean> {
  try {
    const response = await fetch(
      'https://challenges.cloudflare.com/turnstile/v0/siteverify',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          secret: secretKey,
          response: token,
        }),
      }
    );
    if (!response.ok) {
      return false;
    }
    const data = (await response.json()) as { success?: boolean };
    return data.success === true;
  } catch (error) {
    console.error('Turnstile validation error:', error);
    return false;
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

export async function POST(
  request: NextRequest
): Promise<NextResponse<IContactResponse>> {
  const cors = evaluateCors(request);
  if (!cors.allowed) {
    return applyCorsHeaders(
      NextResponse.json(
        { success: false, message: '', error: 'Origin not allowed' },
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
        { success: false, message: '', error: 'Malformed JSON body' },
        { status: 400 }
      ),
      cors
    );
  }

  try {
    // 1. Anonymize client IP immediately for rate-limiting & zero-state PII storage
    const rawIp = extractClientIp(request);
    const hashedIp = piiHasher.hashIpForStorage(rawIp);

    const { success: withinLimit } = await contactFormLimiter.limit(hashedIp);
    if (!withinLimit) {
      return applyCorsHeaders(
        NextResponse.json(
          {
            success: false,
            message: '',
            error: 'Rate limit exceeded. Please try again later.',
          },
          { status: 429 }
        ),
        cors
      );
    }

    // 2. Strict Zod schema validation
    const parsed = ContactRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Invalid request payload';
      return applyCorsHeaders(
        NextResponse.json(
          { success: false, message: '', error: firstIssue },
          { status: 400 }
        ),
        cors
      );
    }

    // 3. Fail-closed Turnstile verification in production
    const enforceTurnstile = shouldEnforceTurnstile();
    let captchaValidated = false;
    if (enforceTurnstile) {
      const secretKey = process.env.TURNSTILE_SECRET_KEY?.trim() || '';
      if (!secretKey) {
        return applyCorsHeaders(
          NextResponse.json(
            {
              success: false,
              message: '',
              error: 'CAPTCHA verification is unavailable',
            },
            { status: 503 }
          ),
          cors
        );
      }

      if (!parsed.data.turnstileToken) {
        return applyCorsHeaders(
          NextResponse.json(
            {
              success: false,
              message: '',
              error: 'CAPTCHA verification token is required',
            },
            { status: 403 }
          ),
          cors
        );
      }

      captchaValidated = await validateTurnstileToken(
        parsed.data.turnstileToken,
        secretKey
      );
      if (!captchaValidated) {
        return applyCorsHeaders(
          NextResponse.json(
            { success: false, message: '', error: 'CAPTCHA validation failed' },
            { status: 403 }
          ),
          cors
        );
      }
    } else if (
      parsed.data.turnstileToken &&
      process.env.TURNSTILE_SECRET_KEY?.trim()
    ) {
      captchaValidated = await validateTurnstileToken(
        parsed.data.turnstileToken,
        process.env.TURNSTILE_SECRET_KEY.trim()
      );
    }

    // 4. Secondary text sanitization & Zero-State PII hashing
    const sanitizedName = inputValidator.sanitizeText(parsed.data.name);
    const sanitizedMessage = inputValidator.sanitizeText(parsed.data.message);
    const emailHash = piiHasher.hashPII(parsed.data.email);

    // 5. Persist via shared PrismaClient singleton (hashed email + hashed IP)
    await getPrismaClient().contactSubmission.create({
      data: {
        emailHash,
        name: sanitizedName,
        message: sanitizedMessage,
        captchaValidated,
        ipAddress: hashedIp,
        userAgent: request.headers.get('user-agent')?.slice(0, 512) ?? null,
      },
    });

    return applyCorsHeaders(
      NextResponse.json({
        success: true,
        message: 'Thank you for your message. We will get back to you shortly.',
      }),
      cors
    );
  } catch (error) {
    console.error('Contact API error:', error);
    return applyCorsHeaders(
      NextResponse.json(
        { success: false, message: '', error: 'Internal server error' },
        { status: 500 }
      ),
      cors
    );
  }
}
