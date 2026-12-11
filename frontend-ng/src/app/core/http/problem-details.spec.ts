import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { describe, expect, it } from 'vitest';
import { ApiError, parseProblemDetails } from './problem-details';

function response(status: number, body: unknown = {}, headers?: Record<string, string>): HttpErrorResponse {
  return new HttpErrorResponse({
    status,
    error: body,
    headers: new HttpHeaders(headers),
  });
}

describe('parseProblemDetails', () => {
  it('uses the machine-readable title and detail from ProblemDetails', () => {
    const error = parseProblemDetails(response(401, { title: 'invalid_credentials', detail: 'Try again.' }));
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ code: 'invalid_credentials', status: 401, detail: 'Try again.' });
  });

  it.each([
    [400, 'bad_request'],
    [401, 'unauthorized'],
    [403, 'forbidden'],
    [404, 'not_found'],
    [409, 'conflict'],
    [413, 'payload_too_large'],
    [415, 'unsupported_media_type'],
    [429, 'rate_limited'],
    [500, 'server_error'],
    [503, 'server_error'],
  ])('falls back to %s code for HTTP %i with no title', (status, code) => {
    expect(parseProblemDetails(response(status)).code).toBe(code);
  });

  it('maps a network failure to status zero and network code', () => {
    const error = parseProblemDetails(new HttpErrorResponse({ status: 0, error: new ProgressEvent('error') }));
    expect(error).toMatchObject({ code: 'network', status: 0, detail: null, fieldErrors: {} });
  });

  it('keeps validation messages grouped by field', () => {
    const error = parseProblemDetails(response(400, {
      title: 'validation_failed',
      errors: { email: ['Required.', 'Must be valid.'], password: ['Required.'] },
    }));
    expect(error.fieldErrors).toEqual({ email: ['Required.', 'Must be valid.'], password: ['Required.'] });
  });

  it('normalizes a single string field error to an array', () => {
    expect(parseProblemDetails(response(400, { errors: { email: 'Required.' } })).fieldErrors)
      .toEqual({ email: ['Required.'] });
  });

  it('ignores malformed field-error values', () => {
    expect(parseProblemDetails(response(400, { errors: { email: [1, null], other: null } })).fieldErrors)
      .toEqual({});
  });

  it('reads Retry-After seconds on 429', () => {
    expect(parseProblemDetails(response(429, {}, { 'Retry-After': '17' })).retryAfterSeconds).toBe(17);
  });

  it('uses the 429 detail countdown when a proxy strips the Retry-After header', () => {
    expect(parseProblemDetails(response(429, { detail: 'Too many attempts. Try again in 883 seconds.' })).retryAfterSeconds).toBe(883);
  });

  it('clamps a negative Retry-After value to zero', () => {
    expect(parseProblemDetails(response(429, {}, { 'Retry-After': '-4' })).retryAfterSeconds).toBe(0);
  });

  it('does not interpret Retry-After on other statuses', () => {
    expect(parseProblemDetails(response(503, {}, { 'Retry-After': '10' })).retryAfterSeconds).toBeUndefined();
  });

  it('uses an unknown-error fallback for an unrecognized non-server status', () => {
    expect(parseProblemDetails(response(418)).code).toBe('unknown_error');
  });
});
