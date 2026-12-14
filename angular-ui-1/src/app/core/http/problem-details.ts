import { HttpErrorResponse } from '@angular/common/http';

export interface ApiErrorInit {
  code: string;
  status: number;
  detail: string | null;
  fieldErrors: Record<string, string[]>;
  retryAfterSeconds?: number;
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly detail: string | null;
  readonly fieldErrors: Record<string, string[]>;
  readonly retryAfterSeconds?: number;

  constructor(init: ApiErrorInit) {
    super(init.detail ?? init.code);
    this.name = 'ApiError';
    this.code = init.code;
    this.status = init.status;
    this.detail = init.detail;
    this.fieldErrors = init.fieldErrors;
    this.retryAfterSeconds = init.retryAfterSeconds;
  }
}

const STATUS_CODES: Record<number, string> = {
  0: 'network',
  400: 'bad_request',
  401: 'unauthorized',
  403: 'forbidden',
  404: 'not_found',
  409: 'conflict',
  413: 'payload_too_large',
  415: 'unsupported_media_type',
  429: 'rate_limited',
};

interface ProblemBody {
  title?: unknown;
  detail?: unknown;
  errors?: unknown;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseFieldErrors(value: unknown): Record<string, string[]> {
  if (!isRecord(value)) return {};

  return Object.fromEntries(
    Object.entries(value).flatMap(([field, messages]) => {
      if (typeof messages === 'string') return [[field, [messages]]];
      if (!Array.isArray(messages)) return [];
      const strings = messages.filter((message): message is string => typeof message === 'string');
      return strings.length ? [[field, strings]] : [];
    }),
  );
}

function retryAfterSeconds(error: unknown): number | undefined {
  let value: string | null = null;
  if (error instanceof HttpErrorResponse) {
    value = error.headers.get('Retry-After');
  } else if (isRecord(error) && isRecord(error['headers'])) {
    const headers = error['headers'];
    const direct = headers['Retry-After'] ?? headers['retry-after'];
    if (typeof direct === 'string') value = direct;
    if (typeof direct === 'number') value = String(direct);
    if (value === null && typeof headers['get'] === 'function') {
      const getHeader = headers['get'];
      if (getHeader instanceof Function) {
        const result: unknown = getHeader.call(headers, 'Retry-After');
        if (typeof result === 'string') value = result;
      }
    }
  }

  if (value === null) return undefined;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(0, seconds);

  const timestamp = Date.parse(value);
  return Number.isNaN(timestamp) ? undefined : Math.max(0, Math.ceil((timestamp - Date.now()) / 1000));
}

export function parseProblemDetails(error: unknown): ApiError {
  const status = error instanceof HttpErrorResponse
    ? error.status
    : isRecord(error) && typeof error['status'] === 'number'
      ? error['status']
      : 0;
  const body: ProblemBody = error instanceof HttpErrorResponse
    ? isRecord(error.error) ? error.error : {}
    : isRecord(error) && isRecord(error['error']) ? error['error'] : isRecord(error) ? error : {};
  const title = typeof body.title === 'string' && body.title.trim() ? body.title : undefined;
  const detail = typeof body.detail === 'string' ? body.detail : null;
  const retryAfter = status === 429 ? retryAfterSeconds(error) ?? retryAfterDetail(detail) : undefined;

  return new ApiError({
    code: title ?? STATUS_CODES[status] ?? (status >= 500 ? 'server_error' : 'unknown_error'),
    status,
    detail,
    fieldErrors: parseFieldErrors(body.errors),
    ...(retryAfter === undefined ? {} : { retryAfterSeconds: retryAfter }),
  });
}

function retryAfterDetail(detail: string | null): number | undefined {
  const match = detail?.match(/try again in\s+(\d+)\s+seconds?/i);
  return match ? Number(match[1]) : undefined;
}
