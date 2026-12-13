import {
  handleAuthLogin,
  handleAuthRegisterPatient,
  handleAuthSwitchRole,
  verifySessionToken,
} from './auth';
import { callMyDocApi } from './queue';
import { Env, MyDocEnvelope } from './types';

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-App-Session',
  'Access-Control-Max-Age': '86400',
};

const ALLOWED_METHODS = new Set(['GET', 'POST', 'PATCH', 'DELETE']);

function jsonResponse(payload: unknown, status = 200, extraHeaders: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
      ...extraHeaders,
    },
  });
}

function extractSessionToken(request: Request): string | null {
  const customHeader = request.headers.get('X-App-Session');
  if (customHeader) return customHeader.trim();

  const auth = request.headers.get('Authorization');
  if (!auth) return null;
  if (auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  return auth.trim();
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    const url = new URL(request.url);
    const pathname = url.pathname;

    // Безопасное логирование: только метод и путь без query-параметров и ПДн
    console.info(`[proxy] ${request.method} ${pathname}`);

    try {
      // Health check
      if (pathname === '/health' && request.method === 'GET') {
        return jsonResponse({
          IsSuccess: true,
          Error: null,
          Data: {
            status: 'ok',
            service: 'mydoc-proxy',
            hasToken: Boolean(env.MYDOC_TOKEN),
          },
          Pagination: null,
        });
      }

      // Auth endpoints
      if (pathname === '/auth/login' && request.method === 'POST') {
        const result = await handleAuthLogin(request, env);
        return jsonResponse(result.body, result.status);
      }

      if (pathname === '/auth/register' && request.method === 'POST') {
        const result = await handleAuthRegisterPatient(request, env);
        return jsonResponse(result.body, result.status);
      }

      if (pathname === '/auth/session' && request.method === 'GET') {
        const token = extractSessionToken(request);
        const session = token ? await verifySessionToken(token, env) : null;
        if (!session) {
          return jsonResponse(
            {
              IsSuccess: false,
              Error: 'Сессия недействительна или истекла.',
              Data: null,
              Pagination: null,
            } satisfies MyDocEnvelope<null>,
            401
          );
        }
        return jsonResponse({
          IsSuccess: true,
          Error: null,
          Data: {
            expiresAt: session.exp,
            activeRole: session.activeRole,
            availableRoles: session.availableRoles,
            patient: session.patient,
            doctor: session.doctor,
          },
          Pagination: null,
        });
      }

      if (pathname === '/auth/switch-role' && request.method === 'POST') {
        const token = extractSessionToken(request);
        const session = token ? await verifySessionToken(token, env) : null;
        if (!session) {
          return jsonResponse(
            {
              IsSuccess: false,
              Error: 'Сессия недействительна или истекла.',
              Data: null,
              Pagination: null,
            } satisfies MyDocEnvelope<null>,
            401
          );
        }
        const result = await handleAuthSwitchRole(request, session, env);
        return jsonResponse(result.body, result.status);
      }

      // Proxy pass-through to MyDoc REST API: /api/<endpoint>
      if (pathname.startsWith('/api/')) {
        if (!ALLOWED_METHODS.has(request.method.toUpperCase())) {
          return jsonResponse(
            {
              IsSuccess: false,
              Error: `Метод ${request.method} не поддерживается.`,
              Data: null,
              Pagination: null,
            } satisfies MyDocEnvelope<null>,
            405
          );
        }

        const token = extractSessionToken(request);
        const session = token ? await verifySessionToken(token, env) : null;
        if (!session) {
          return jsonResponse(
            {
              IsSuccess: false,
              Error: 'Сессия истекла или отсутствует. Выполните вход повторно.',
              Data: null,
              Pagination: null,
            } satisfies MyDocEnvelope<null>,
            401
          );
        }

        const upstreamPath = pathname.slice('/api'.length) + url.search;
        const bodyText =
          request.method === 'GET' || request.method === 'DELETE'
            ? undefined
            : await request.text();

        const upstreamResult = await callMyDocApi(env, request.method, upstreamPath, bodyText);

        return new Response(upstreamResult.body, {
          status: upstreamResult.status,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'X-Proxy-Cache': upstreamResult.fromCache ? 'HIT' : 'MISS',
            ...CORS_HEADERS,
          },
        });
      }

      return jsonResponse(
        {
          IsSuccess: false,
          Error: 'Маршрут не найден.',
          Data: null,
          Pagination: null,
        } satisfies MyDocEnvelope<null>,
        404
      );
    } catch {
      return jsonResponse(
        {
          IsSuccess: false,
          Error: 'Внутренняя ошибка прокси-сервера.',
          Data: null,
          Pagination: null,
        } satisfies MyDocEnvelope<null>,
        502
      );
    }
  },
};