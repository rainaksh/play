import type express from 'express';

const DEFAULT_ALLOWED_BRIDGE_PATTERNS: RegExp[] = [
  /^https:\/\/rainaksh\.github\.io$/i,
  /^https:\/\/[a-z0-9-]+\.github\.io$/i,
  /^https:\/\/[a-z0-9-]+\.run\.app$/i,
  /^https:\/\/[a-z0-9-]+\.onrender\.com$/i,
  /^https:\/\/[a-z0-9-]+\.up\.railway\.app$/i,
  /^https:\/\/[a-z0-9-]+\.web\.app$/i,
  /^https:\/\/[a-z0-9-]+\.firebaseapp\.com$/i,
  /^https:\/\/[a-z0-9-]+\.pages\.dev$/i,
  /^https:\/\/[a-z0-9-]+\.netlify\.app$/i,
  /^https:\/\/[a-z0-9-]+\.vercel\.app$/i,
  /^http:\/\/localhost:\d{2,5}$/i,
  /^http:\/\/127\.0\.0\.1:\d{2,5}$/i,
];

export function isOriginAllowedForBridge(origin: string | undefined): boolean {
  if (!origin) return false;
  const clean = origin.trim();
  const configuredAppUrl = (process.env.APP_URL || '').trim().replace(/\/+$/, '');
  if (configuredAppUrl && clean.toLowerCase() === configuredAppUrl.toLowerCase()) {
    return true;
  }
  const extraOrigins = (process.env.ALLOWED_ORIGINS || '')
    .split(',')
    .map((item) => item.trim().replace(/\/+$/, '').toLowerCase())
    .filter(Boolean);
  if (extraOrigins.includes(clean.toLowerCase())) {
    return true;
  }
  return DEFAULT_ALLOWED_BRIDGE_PATTERNS.some((re) => re.test(clean));
}

/**
 * Sets baseline browser security headers without blocking AI Studio iframe embedding
 * (never emits X-Frame-Options).
 */
export function applySecurityHeaders(
  _req: express.Request,
  res: express.Response,
  next: express.NextFunction
) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader(
    'Permissions-Policy',
    'camera=(), microphone=(self), geolocation=(self), display-capture=(self)'
  );
  res.removeHeader('X-Powered-By');
  return next();
}

/**
 * Full-stack API CORS middleware for explicitly allowlisted frontends (e.g. GitHub Pages,
 * custom domains in ALLOWED_ORIGINS, or Cloud Run) with credentials enabled for HttpOnly sessions.
 */
export function createApiCorsMiddleware() {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (origin && isOriginAllowedForBridge(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With'
      );
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    if (req.method === 'OPTIONS') {
      return origin && isOriginAllowedForBridge(origin)
        ? res.sendStatus(204)
        : res.status(403).json({ error: 'Origin not allowlisted.' });
    }
    return next();
  };
}

/**
 * Scoped CORS middleware exclusively for public external registration & bridge endpoints.
 * Reflects only explicitly allowlisted origins (never sets Access-Control-Allow-Origin: *).
 */
export function createScopedBridgeCorsMiddleware(bridgePaths: Set<string>) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (!bridgePaths.has(req.path)) {
      return next();
    }
    const origin = typeof req.headers.origin === 'string' ? req.headers.origin : undefined;
    if (origin && isOriginAllowedForBridge(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Access-Control-Allow-Credentials', 'true');
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
      res.setHeader(
        'Access-Control-Allow-Headers',
        'Content-Type, Authorization, X-Requested-With'
      );
      res.setHeader('Access-Control-Max-Age', '86400');
    }
    if (req.method === 'OPTIONS') {
      return origin && isOriginAllowedForBridge(origin)
        ? res.sendStatus(204)
        : res.status(403).json({ error: 'Origin not allowlisted for external bridge.' });
    }
    return next();
  };
}

/**
 * In-memory sliding-window rate limiter to protect auth, admin, bridge, and payment routes.
 */
export function createRateLimiter(options: {
  windowMs: number;
  maxRequests: number;
  keyPrefix: string;
  message?: string;
}) {
  const buckets = new Map<string, number[]>();
  const { windowMs, maxRequests, keyPrefix, message } = options;

  // Periodic cleanup to avoid unbounded map growth
  const cleanupTimer = setInterval(() => {
    const cutoff = Date.now() - windowMs;
    for (const [key, stamps] of buckets.entries()) {
      const fresh = stamps.filter((t) => t > cutoff);
      if (fresh.length === 0) {
        buckets.delete(key);
      } else {
        buckets.set(key, fresh);
      }
    }
  }, Math.max(30_000, windowMs));
  cleanupTimer.unref?.();

  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = String(req.ip || req.socket?.remoteAddress || 'unknown');
    const bucketKey = `${keyPrefix}:${ip}`;
    const now = Date.now();
    const cutoff = now - windowMs;
    const recent = (buckets.get(bucketKey) || []).filter((t) => t > cutoff);

    if (recent.length >= maxRequests) {
      const retrySec = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retrySec));
      return res.status(429).json({
        error:
          message ||
          `Too many requests. Please wait ${retrySec}s before trying again.`,
      });
    }

    recent.push(now);
    buckets.set(bucketKey, recent);
    return next();
  };
}

/**
 * Validates that user-supplied avatar, artwork, or media URLs are strictly HTTP(S),
 * local bundled relative image paths, or safe image/audio data URIs (never javascript:/vbscript:/text/html).
 */
export function isSafeHttpOrMediaUrl(
  raw: string,
  options: {
    allowDataAudio?: boolean;
    allowRelativeAsset?: boolean;
    allowDocumentData?: boolean;
  } = {}
): boolean {
  const clean = raw.trim();
  if (!clean) return false;
  if (clean.startsWith('blob:')) return false;

  if (
    options.allowRelativeAsset &&
    (clean.startsWith('/assets/') || clean.startsWith('./assets/'))
  ) {
    return true;
  }
  if (options.allowRelativeAsset && clean.startsWith('/src/assets/images/')) {
    return true;
  }
  if (/^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);/i.test(clean)) {
    return true;
  }
  if (
    options.allowDataAudio &&
    /^data:audio\/(mpeg|mp3|ogg|wav|webm|aac|mp4);/i.test(clean)
  ) {
    return true;
  }
  if (
    options.allowDocumentData &&
    /^data:application\/pdf;/i.test(clean)
  ) {
    return true;
  }
  try {
    const parsed = new URL(clean);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
