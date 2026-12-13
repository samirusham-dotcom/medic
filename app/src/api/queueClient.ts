import Constants from 'expo-constants';
import { handleDemoRequest } from '../demo/demoHandler';
import { MyDocEnvelope } from './types';

export class ApiBusinessError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiBusinessError';
  }
}

export class ApiHttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
    this.name = 'ApiHttpError';
  }
}

const DEFAULT_API_URL =
  process.env.EXPO_PUBLIC_API_URL ||
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ||
  '';

let baseApiUrl = DEFAULT_API_URL.replace(/\/+$/, '');
let sessionToken: string | null = null;
let isDemoMode = !baseApiUrl;
let onUnauthorizedCallback: (() => void) | null = null;

// Очередь запросов для соблюдения лимита не более 1 запроса в 2 сек
const MIN_REQUEST_INTERVAL_MS = 2100;
let queueChain: Promise<void> = Promise.resolve();
let lastRequestTimestamp = 0;

// Клиентский кэш GET (ключ содержит полный путь и query, включая branch_id)
const clientGetCache = new Map<string, { expiresAt: number; payload: MyDocEnvelope<unknown> }>();
const inFlightRequests = new Map<string, Promise<MyDocEnvelope<unknown>>>();

const DICTIONARY_PREFIXES = [
  '/api/branches',
  '/api/patientsources',
  '/api/countries',
  '/api/services',
  '/api/servicecategories',
  '/api/bookingservices',
  '/api/bookingstaff',
  '/api/users',
  '/api/userpositions',
  '/api/positions',
  '/api/worktime',
  '/api/compilereviews',
];

function resolveClientCacheTtlMs(path: string): number {
  const lower = path.toLowerCase();
  if (DICTIONARY_PREFIXES.some((p) => lower.startsWith(p))) {
    return 300_000; // 5 минут для справочников
  }
  return 45_000; // 45 сек для динамических данных
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function configureApiClient(options: {
  baseUrl?: string;
  token?: string | null;
  demoMode?: boolean;
  onUnauthorized?: () => void;
}) {
  if (options.baseUrl !== undefined) {
    baseApiUrl = options.baseUrl.replace(/\/+$/, '');
  }
  if (options.token !== undefined) {
    sessionToken = options.token;
  }
  if (options.demoMode !== undefined) {
    isDemoMode = options.demoMode;
  }
  if (options.onUnauthorized !== undefined) {
    onUnauthorizedCallback = options.onUnauthorized;
  }
}

export function getApiConfig() {
  return {
    baseApiUrl,
    isDemoMode,
    hasToken: Boolean(sessionToken),
  };
}

export function clearClientApiCache(prefix?: string) {
  if (!prefix) {
    clientGetCache.clear();
    return;
  }
  const lower = prefix.toLowerCase();
  for (const key of Array.from(clientGetCache.keys())) {
    if (key.toLowerCase().startsWith(lower)) {
      clientGetCache.delete(key);
    }
  }
}

function enqueueSequential<T>(task: () => Promise<T>): Promise<T> {
  const next = queueChain.then(async () => {
    const elapsed = Date.now() - lastRequestTimestamp;
    if (lastRequestTimestamp > 0 && elapsed < MIN_REQUEST_INTERVAL_MS) {
      await sleep(MIN_REQUEST_INTERVAL_MS - elapsed);
    }
    try {
      return await task();
    } finally {
      lastRequestTimestamp = Date.now();
    }
  });

  queueChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function performFetchWithRetry<T>(
  method: string,
  pathWithQuery: string,
  body?: unknown
): Promise<MyDocEnvelope<T>> {
  const maxAttempts = 3; // 1 основная попытка + 2 ретрая ТОЛЬКО при сетевой ошибке / 5xx

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const response = await enqueueSequential(async () => {
        const headers: Record<string, string> = {
          Accept: 'application/json',
        };
        if (sessionToken) {
          headers['X-App-Session'] = sessionToken;
        }
        if (body !== undefined && method !== 'GET' && method !== 'DELETE') {
          headers['Content-Type'] = 'application/json; charset=utf-8';
        }

        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15_000);

        try {
          return await fetch(`${baseApiUrl}${pathWithQuery}`, {
            method,
            headers,
            body:
              body !== undefined && method !== 'GET' && method !== 'DELETE'
                ? JSON.stringify(body)
                : undefined,
            signal: controller.signal,
          });
        } finally {
          clearTimeout(timer);
        }
      });

      if (response.status === 401) {
        onUnauthorizedCallback?.();
        throw new ApiHttpError(401, 'Сессия истекла или недействительна (401).');
      }

      if (response.status === 403) {
        throw new ApiHttpError(403, 'Нет доступных филиалов для токена клиники (403).');
      }

      if (response.status === 404) {
        throw new ApiHttpError(404, 'Данные или метод не найдены (404).');
      }

      if (response.status >= 500) {
        throw new ApiHttpError(response.status, `Ошибка сервера (${response.status}).`);
      }

      const envelope = (await response.json()) as MyDocEnvelope<T>;

      // ВАЖНО: при IsSuccess=false НЕ ретраим — сразу отдаём ошибку бизнес-логики пользователю
      if (envelope && envelope.IsSuccess === false) {
        throw new ApiBusinessError(envelope.Error || 'Операция отклонена МИС MyDoc.');
      }

      return envelope;
    } catch (err) {
      // Бизнес-ошибки и 4xx не ретраим
      if (
        err instanceof ApiBusinessError ||
        (err instanceof ApiHttpError && err.status >= 400 && err.status < 500)
      ) {
        throw err;
      }

      if (attempt === maxAttempts) {
        throw err instanceof Error
          ? err
          : new Error('Не удалось связаться с сервером MyDoc. Проверьте сеть.');
      }

      await sleep(900 * attempt);
    }
  }

  throw new Error('Непредвиденная ошибка API-клиента.');
}

export async function apiRequest<T>(
  method: 'GET' | 'POST' | 'PATCH' | 'DELETE',
  pathWithQuery: string,
  options?: {
    body?: unknown;
    skipCache?: boolean;
  }
): Promise<MyDocEnvelope<T>> {
  const normalizedPath = pathWithQuery.startsWith('/') ? pathWithQuery : `/${pathWithQuery}`;

  // Режим DEMO
  if (isDemoMode || !baseApiUrl) {
    const demoEnvelope = await handleDemoRequest<T>(method, normalizedPath, options?.body);
    if (demoEnvelope.IsSuccess === false) {
      throw new ApiBusinessError(demoEnvelope.Error || 'Ошибка демо-режима.');
    }
    return demoEnvelope;
  }

  // Кэш и дедупликация для GET
  if (method === 'GET' && !options?.skipCache) {
    const cached = clientGetCache.get(normalizedPath);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.payload as MyDocEnvelope<T>;
    }
    if (cached) {
      clientGetCache.delete(normalizedPath);
    }

    const inFlight = inFlightRequests.get(normalizedPath);
    if (inFlight) {
      return inFlight as Promise<MyDocEnvelope<T>>;
    }
  }

  const runPromise = performFetchWithRetry<T>(method, normalizedPath, options?.body).then(
    (res) => {
      if (method === 'GET') {
        const ttl = resolveClientCacheTtlMs(normalizedPath);
        clientGetCache.set(normalizedPath, {
          expiresAt: Date.now() + ttl,
          payload: res as MyDocEnvelope<unknown>,
        });
      } else {
        // Инвалидация смежных кэшей после мутаций
        if (normalizedPath.includes('/appointments')) {
          clearClientApiCache('/api/journal');
          clearClientApiCache('/api/bookingavailability');
          clearClientApiCache('/api/bookingservices');
        } else if (normalizedPath.includes('/patients')) {
          clearClientApiCache('/api/patients');
        }
      }
      return res;
    }
  );

  if (method === 'GET' && !options?.skipCache) {
    const wrapped = runPromise.finally(() => {
      inFlightRequests.delete(normalizedPath);
    });
    inFlightRequests.set(normalizedPath, wrapped as Promise<MyDocEnvelope<unknown>>);
    return wrapped;
  }

  return runPromise;
}