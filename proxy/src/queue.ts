import {
  getCachedGetResponse,
  invalidateCacheByMutation,
  resolveCacheTtlSeconds,
  setCachedGetResponse,
} from './cache';
import { Env, MyDocEnvelope } from './types';

let queueChain: Promise<void> = Promise.resolve();
let lastCallTimestamp = 0;
const inFlightGets = new Map<string, Promise<UpstreamResult>>();

export interface UpstreamResult {
  status: number;
  body: string;
  fromCache: boolean;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function enqueueSequential<T>(task: () => Promise<T>, minIntervalMs: number): Promise<T> {
  const run = queueChain.then(async () => {
    const now = Date.now();
    const elapsed = now - lastCallTimestamp;
    if (lastCallTimestamp > 0 && elapsed < minIntervalMs) {
      await sleep(minIntervalMs - elapsed);
    }
    try {
      return await task();
    } finally {
      lastCallTimestamp = Date.now();
    }
  });

  queueChain = run.then(
    () => undefined,
    () => undefined
  );

  return run;
}

export async function callMyDocApi(
  env: Env,
  method: string,
  apiPathWithQuery: string,
  bodyText?: string
): Promise<UpstreamResult> {
  const upperMethod = method.toUpperCase();
  const baseUrl = (env.MYDOC_BASE_URL || 'https://api.my-doc.kz/api').replace(/\/+$/, '');
  const minIntervalMs = Number(env.MIN_INTERVAL_MS || '2100');
  const normalizedPath = apiPathWithQuery.startsWith('/') ? apiPathWithQuery : `/${apiPathWithQuery}`;
  const pathOnly = normalizedPath.split('?')[0];

  if (!env.MYDOC_TOKEN) {
    return {
      status: 500,
      fromCache: false,
      body: JSON.stringify({
        IsSuccess: false,
        Error: 'Серверная ошибка: не задан MYDOC_TOKEN в секретах прокси.',
        Data: null,
        Pagination: null,
      } satisfies MyDocEnvelope<null>),
    };
  }

  // 1. Check GET cache
  if (upperMethod === 'GET') {
    const cached = await getCachedGetResponse(normalizedPath);
    if (cached) {
      return {
        status: cached.status,
        body: cached.body,
        fromCache: true,
      };
    }

    // 2. Deduplicate identical concurrent GET requests
    const existing = inFlightGets.get(normalizedPath);
    if (existing) {
      return existing;
    }
  }

  const execute = async (): Promise<UpstreamResult> => {
    const result = await enqueueSequential(async () => {
      const targetUrl = `${baseUrl}${normalizedPath}`;
      const headers: Record<string, string> = {
        // ВАЖНО: токен MyDoc передаётся БЕЗ префикса Bearer
        Authorization: env.MYDOC_TOKEN,
        Accept: 'application/json',
      };

      if (bodyText && upperMethod !== 'GET' && upperMethod !== 'DELETE') {
        headers['Content-Type'] = 'application/json; charset=utf-8';
      }

      const response = await fetch(targetUrl, {
        method: upperMethod,
        headers,
        body: upperMethod === 'GET' || upperMethod === 'DELETE' ? undefined : bodyText,
      });

      const responseText = await response.text();
      return {
        status: response.status,
        body: responseText,
        fromCache: false,
      };
    }, minIntervalMs);

    // Cache successful GET responses (including IsSuccess=true JSON)
    if (upperMethod === 'GET' && result.status >= 200 && result.status < 300) {
      try {
        const parsed = JSON.parse(result.body) as MyDocEnvelope;
        if (parsed && parsed.IsSuccess !== false) {
          const ttl = resolveCacheTtlSeconds(pathOnly);
          await setCachedGetResponse(normalizedPath, result.body, result.status, ttl);
        }
      } catch {
        // Do not cache non-JSON responses
      }
    }

    // Invalidate related caches on mutations
    if (upperMethod === 'POST' || upperMethod === 'PATCH' || upperMethod === 'DELETE') {
      await invalidateCacheByMutation(pathOnly);
    }

    return result;
  };

  if (upperMethod === 'GET') {
    const promise = execute().finally(() => {
      inFlightGets.delete(normalizedPath);
    });
    inFlightGets.set(normalizedPath, promise);
    return promise;
  }

  return execute();
}