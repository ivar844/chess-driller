import type { IncomingMessage, ServerResponse } from 'node:http';

const ALLOWED_RATINGS = new Set([
  '0',
  '400',
  '1000',
  '1200',
  '1400',
  '1600',
  '1800',
  '2000',
  '2200',
  '2500',
]);

const ALLOWED_SPEEDS = new Set([
  'ultraBullet',
  'bullet',
  'blitz',
  'rapid',
  'classical',
  'correspondence',
]);

const SAFE_FEN_RE = /^[rnbqkpRNBQKP1-8/\swbKQkq\-a-h0-9]+$/;

function sendJson(
  res: ServerResponse,
  status: number,
  body: unknown,
  cacheControl = 'no-store',
): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', cacheControl);
  res.end(JSON.stringify(body));
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
): Promise<void> {
  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'method_not_allowed' });
    return;
  }

  const token = (process.env.LICHESS_TOKEN ?? '').trim();
  const url = new URL(req.url ?? '/', 'http://localhost');

  // Lightweight capability check so the frontend knows whether shared Explorer is active
  if (url.searchParams.get('ping') === '1') {
    sendJson(
      res,
      200,
      { configured: Boolean(token) },
      'public, s-maxage=300, stale-while-revalidate=600',
    );
    return;
  }

  if (!token) {
    sendJson(res, 503, { error: 'not_configured', configured: false });
    return;
  }

  const fen = (url.searchParams.get('fen') ?? '').trim();
  if (!fen || fen.length > 120 || !SAFE_FEN_RE.test(fen)) {
    sendJson(res, 400, { error: 'invalid_fen' });
    return;
  }

  const rawRatings = (url.searchParams.get('ratings') ?? '1200,1400,1600')
    .split(',')
    .map((r) => r.trim())
    .filter((r) => ALLOWED_RATINGS.has(r));
  const ratings = rawRatings.length > 0 ? rawRatings.join(',') : '1200,1400,1600';

  const rawSpeeds = (url.searchParams.get('speeds') ?? 'blitz,rapid')
    .split(',')
    .map((s) => s.trim())
    .filter((s) => ALLOWED_SPEEDS.has(s));
  const speeds = rawSpeeds.length > 0 ? rawSpeeds.join(',') : 'blitz,rapid';

  const upstreamUrl =
    `https://explorer.lichess.ovh/lichess?variant=standard` +
    `&speeds=${encodeURIComponent(speeds)}` +
    `&ratings=${encodeURIComponent(ratings)}` +
    `&fen=${encodeURIComponent(fen)}`;

  try {
    const upstream = await fetch(upstreamUrl, {
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/json',
      },
    });

    if (upstream.status === 429) {
      sendJson(res, 429, { error: 'rate_limited' });
      return;
    }

    if (upstream.status === 401 || upstream.status === 403) {
      sendJson(res, 502, { error: 'upstream_unauthorized' });
      return;
    }

    if (!upstream.ok) {
      sendJson(res, 502, { error: `upstream_${upstream.status}` });
      return;
    }

    const data = (await upstream.json()) as {
      moves?: Array<{
        uci: string;
        san: string;
        white: number;
        draws: number;
        black: number;
      }>;
    };

    const moves = (data.moves ?? []).slice(0, 12).map((m) => ({
      uci: m.uci,
      san: m.san,
      white: m.white,
      draws: m.draws,
      black: m.black,
    }));

    // Edge-cache on Vercel CDN for 7 days (stale-while-revalidate 30 days)
    // Almost all users query the same opening positions -> near-zero upstream calls!
    sendJson(
      res,
      200,
      { moves },
      'public, s-maxage=604800, stale-while-revalidate=2592000',
    );
  } catch {
    sendJson(res, 502, { error: 'upstream_fetch_failed' });
  }
}
