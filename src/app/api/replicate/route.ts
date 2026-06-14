import { NextRequest, NextResponse } from 'next/server';
import Replicate from 'replicate';
import { checkRateLimit, getRateLimitHeaders } from '@/lib/rate-limiter';
import { logger } from '@/lib/logger';

/**
 * Replicate API Route for Cloud-based Demucs Stem Separation
 *
 * Required env: REPLICATE_API_TOKEN
 */

const MAX_FILE_SIZE = 100 * 1024 * 1024; // 100 MB

// Block private/loopback IP ranges to prevent SSRF
function isSafeAudioUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  if (url.protocol !== 'https:') return false;

  const hostname = url.hostname.toLowerCase();
  const privatePatterns = [
    /^localhost$/,
    /^127\./,
    /^10\./,
    /^172\.(1[6-9]|2\d|3[01])\./,
    /^192\.168\./,
    /^0\./,
    /^169\.254\./,
    /^::1$/,
    /^fc00:/,
    /^fe80:/,
    /metadata\.google\.internal/,
  ];
  return !privatePatterns.some((p) => p.test(hostname));
}

export async function POST(request: NextRequest) {
  // Rate limit: 5 cloud separations per minute per IP
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0].trim() ||
    request.headers.get('x-real-ip') ||
    'unknown';
  const rateLimitResult = checkRateLimit(ip, { limit: 5, windowMs: 60_000 });
  const rateLimitHeaders = getRateLimitHeaders(rateLimitResult);

  if (!rateLimitResult.allowed) {
    return NextResponse.json(
      { error: 'Too many requests. Please try again later.' },
      {
        status: 429,
        headers: rateLimitHeaders as Record<string, string>,
      }
    );
  }

  try {
    const apiToken = process.env.REPLICATE_API_TOKEN;
    if (!apiToken) {
      return NextResponse.json(
        { error: 'Cloud separation is not configured on this server.' },
        { status: 503 }
      );
    }

    const formData = await request.formData();
    const audioFile = formData.get('audio');
    const audioUrlRaw = formData.get('audioUrl');

    // Parse numeric params safely
    const shiftsRaw = formData.get('shifts');
    const overlapRaw = formData.get('overlap');
    const shifts = typeof shiftsRaw === 'string' ? parseInt(shiftsRaw, 10) : 1;
    const overlap = typeof overlapRaw === 'string' ? parseFloat(overlapRaw) : 0.25;
    const safeShifts = Number.isFinite(shifts) ? Math.min(Math.max(shifts, 1), 10) : 1;
    const safeOverlap = Number.isFinite(overlap) ? Math.min(Math.max(overlap, 0.1), 0.5) : 0.25;

    if (!audioFile && !audioUrlRaw) {
      return NextResponse.json({ error: 'No audio file or URL provided.' }, { status: 400 });
    }

    let audioInput: string;

    if (typeof audioUrlRaw === 'string') {
      if (!isSafeAudioUrl(audioUrlRaw)) {
        return NextResponse.json(
          { error: 'Invalid audio URL. Only public HTTPS URLs are accepted.' },
          { status: 400 }
        );
      }
      audioInput = audioUrlRaw;
    } else if (audioFile instanceof File) {
      // Validate file size before buffering
      if (audioFile.size > MAX_FILE_SIZE) {
        return NextResponse.json(
          { error: `File too large. Maximum allowed size is ${MAX_FILE_SIZE / 1024 / 1024} MB.` },
          { status: 413 }
        );
      }
      // Validate MIME type is audio
      if (!audioFile.type.startsWith('audio/')) {
        return NextResponse.json(
          { error: 'Uploaded file must be an audio file.' },
          { status: 400 }
        );
      }
      const buffer = await audioFile.arrayBuffer();
      const base64 = Buffer.from(buffer).toString('base64');
      // Use a safe MIME type — trust only the server-validated audio/* prefix
      const safeMime = audioFile.type.replace(/[^a-zA-Z0-9/+.-]/g, '');
      audioInput = `data:${safeMime};base64,${base64}`;
    } else {
      return NextResponse.json({ error: 'Invalid audio input.' }, { status: 400 });
    }

    const replicate = new Replicate({ auth: apiToken });

    const output = await replicate.run(
      'cjwbw/demucs:25a173108cff36ef9f80f854c162d01df9e6528be175794b81158fa03836d953',
      {
        input: {
          audio: audioInput,
          shifts: safeShifts,
          overlap: safeOverlap,
        },
      }
    );

    return NextResponse.json(
      {
        success: true,
        stems: output,
        model: 'cjwbw/demucs',
        message: 'Separation complete. Download stems from the provided URLs.',
      },
      { headers: rateLimitHeaders as Record<string, string> }
    );

  } catch (error) {
    logger.error('Replicate API error', error);

    if (error instanceof Error) {
      if (error.message.includes('rate limit')) {
        return NextResponse.json(
          { error: 'Rate limit exceeded. Please try again later.' },
          { status: 429 }
        );
      }
      if (error.message.includes('authentication')) {
        return NextResponse.json(
          { error: 'Cloud separation is misconfigured. Contact the administrator.' },
          { status: 503 }
        );
      }
    }

    // Never leak raw error messages to the client
    return NextResponse.json(
      { error: 'Separation failed. Please try again.' },
      { status: 500 }
    );
  }
}

export async function GET() {
  const hasToken = !!process.env.REPLICATE_API_TOKEN;

  return NextResponse.json({
    available: hasToken,
    model: 'cjwbw/demucs',
    description: 'Cloud-based Demucs stem separation via Replicate',
    instructions: hasToken
      ? 'POST with form-data: audio (file, max 100 MB) or audioUrl (HTTPS string), optional: shifts (1-10), overlap (0.1-0.5)'
      : 'REPLICATE_API_TOKEN is not configured on this server.',
  });
}
