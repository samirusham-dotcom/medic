const memoryCache = new Map<string, { expiresAt: number; body: string; status: number }>();

const LONG_TTL_PREFIXES = [
  '/branches',
  '/patientsources',
  '/countries',
  '/services',
  '/servicecategories',
  '/bookingservices',
  '/bookingstaff',
  '/users',
  '/userpositions',
  '/positions',
  '/worktime',
  '/compilereviews',
];

const SHORT_TTL_PREFIXES = [
  '/bookingavailability',
  '/journal',
  '/patients',
  '/patient-seeing',
  '/reviews',
  '/appointments',
];

export function resolveCacheTtlSeconds(apiPath: string): number {
  const normalized = apiPath.toLowerCase();
  if (SHORT_TTL_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return 45;
  }
  if (LONG_TTL_PREFIXES.some((prefix) => normalized.startsWith(prefix))) {
    return 300;
  }
  return 45;
}

function buildCacheUrl(cacheKey: string): string {
  return `https://cache.mydoc-proxy.internal${cacheKey.startsWith('/') ? '' : '/'}${cacheKey}`;
}

export async function getCachedGetResponse(
  cacheKey: string
): Promise<{ body: string; status: number } | null> {
  const now = Date.now();
  const mem = memoryCache.get(cacheKey);
  if (mem && mem.expiresAt > now) {
    return { body: mem.body, status: mem.status };
  }
  if (mem && mem.expiresAt <= now) {
    memoryCache.delete(cacheKey);
  }

  try {
    const cacheStorage = caches as unknown as { default?: Cache };
    const edgeCache = cacheStorage?.default;
    if (edgeCache) {
      const matched = await edgeCache.match(new Request(buildCacheUrl(cacheKey), { method: 'GET' }));
      if (matched) {
        const body = await matched.text();
        const status = matched.status;
        memoryCache.set(cacheKey, {
          expiresAt: now + 30_000,
          body,
          status,
        });
        return { body, status };
      }
    }
  } catch {
    // Fallback to in-memory cache in local/unsupported runtime
  }

  return null;
}

export async function setCachedGetResponse(
  cacheKey: string,
  body: string,
  status: number,
  ttlSeconds: number
): Promise<void> {
  const expiresAt = Date.now() + ttlSeconds * 1000;
  memoryCache.set(cacheKey, { expiresAt, body, status });

  if (memoryCache.size > 300) {
    const firstKey = memoryCache.keys().next().value;
    if (firstKey) {
      memoryCache.delete(firstKey);
    }
  }

  try {
    const cacheStorage = caches as unknown as { default?: Cache };
    const edgeCache = cacheStorage?.default;
    if (edgeCache) {
      const cacheRes = new Response(body, {
        status,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': `public, max-age=${ttlSeconds}`,
        },
      });
      await edgeCache.put(new Request(buildCacheUrl(cacheKey), { method: 'GET' }), cacheRes);
    }
  } catch {
    // Ignore Cache API errors in local dev
  }
}

export async function invalidateCacheByMutation(apiPath: string): Promise<void> {
  const lower = apiPath.toLowerCase();
  const prefixesToClear: string[] = [];

  if (lower.startsWith('/appointments')) {
    prefixesToClear.push('/journal', '/bookingavailability', '/bookingservices');
  } else if (lower.startsWith('/patients')) {
    prefixesToClear.push('/patients');
  }

  if (prefixesToClear.length === 0) return;

  for (const key of Array.from(memoryCache.keys())) {
    if (prefixesToClear.some((prefix) => key.toLowerCase().startsWith(prefix))) {
      memoryCache.delete(key);
    }
  }

  // Note: Edge Cache API does not support wildcard purge; short TTL (45s) handles expiry
  // while memoryCache immediately reflects changes in the warm isolate.
}