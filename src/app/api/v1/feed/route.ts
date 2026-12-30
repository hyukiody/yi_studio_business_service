import { NextRequest, NextResponse } from 'next/server';
import { applyCorsHeaders, evaluateCors } from '@/kernel/security/cors';
import { FeedQuerySchema } from '@/kernel/security/schemas';
import { getPaginatedFeed } from '@/kernel/utils/contentIngestion';

export const dynamic = 'force-static';
export const revalidate = 3600;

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

export async function GET(req: NextRequest): Promise<NextResponse> {
  const cors = evaluateCors(req);
  if (!cors.allowed) {
    return applyCorsHeaders(
      NextResponse.json({ error: 'Origin not allowed' }, { status: 403 }),
      cors
    );
  }

  try {
    const searchParams = req.nextUrl.searchParams;
    const parsed = FeedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? undefined,
      offset: searchParams.get('offset') ?? undefined,
    });

    if (!parsed.success) {
      return applyCorsHeaders(
        NextResponse.json(
          { error: 'Invalid pagination query parameters' },
          { status: 400 }
        ),
        cors
      );
    }

    const result = await getPaginatedFeed(parsed.data.limit, parsed.data.offset);
    const response = NextResponse.json(result);
    response.headers.set(
      'Cache-Control',
      'public, max-age=300, stale-while-revalidate=600'
    );
    response.headers.set('Content-Type', 'application/json');

    return applyCorsHeaders(response, cors);
  } catch (error) {
    console.error('Feed API error:', error);
    return applyCorsHeaders(
      NextResponse.json({ error: 'Failed to fetch feed' }, { status: 500 }),
      cors
    );
  }
}
