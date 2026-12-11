# Error codes

Every failure is RFC 7807 (RFC 9457) `ProblemDetails` with
`Content-Type: application/problem+json`. Two things in the body matter:

- `title` — the machine-readable code for problems produced by
  `ApiControllerBase.FromError`. **This is the value to switch on.**
  (ASP.NET's built-in validation response uses a human sentence here; see below.)
- `errors` — a `field -> [messages]` map on validation failures. When it is
  present, render field errors and do not switch on `title`.

`detail` is human text and may change; never parse it. `status` repeats the HTTP
status; `instance` is the request path.

The full wire shape is `ProblemDetails` in `docs/api/openapi.yaml`.

## 1. Live codes (implemented today)

These come from `Error.Code` through the switch in
`src/SolarX.Api/Controllers/ApiControllerBase.cs`. That switch is the source of
truth; this table is its human-readable copy.

| `title` | HTTP | Raised by | Meaning |
|---|---|---|---|
| `validation_failed` | 400 | `Error.Validation(...)`, and `ModelState` in a controller | Validation failed. `errors` is always present. |
| `bad_request` | 400 | `Error.BadRequest(...)` | Input is well-formed but unusable (bad CSV, no daylight rows). `detail` says why. |
| `not_found` | 404 | `Error.NotFound(...)` | Unknown id, not in the caller's workspace, or the bundled demo dataset is missing. |
| `upstream_unavailable` | 503 | `Error.Upstream(...)` | The Python inference service or the weather provider is down or returned an unusable answer. |
| `email_taken` | 409 | `Error("email_taken", ...)` in the register handler | An account with that email already exists (compared on the normalized address). |
| `dataset_not_processed` | 409 | `Error("dataset_not_processed", ...)` in the dataset audit handler | Dataset has not been processed yet, so no audit exists. |
| `invalid_credentials` | 401 | `Error("invalid_credentials", ...)` in the login handler | Wrong email or password, or the account is locked/inactive. Deliberately identical for every case. |
| `token_expired` | 401 | `Error("token_expired", ...)` in the refresh handler | The refresh token is unknown, expired or revoked. Send the user to Login. |
| `invalid_current_password` | 400 | `Error("invalid_current_password", ...)` in the change-password handler | The supplied current password is wrong. |
| *(any other code)* | 500 | `FromError` fallback | **A bug**: a code was added without a status mapping. Fix the switch. |

Responses written by the framework instead of `FromError`:

| Status | Body | When |
|---|---|---|
| 400 | `ValidationProblemDetails`, `errors` map | `[ApiController]` model binding rejects the body (wrong type, missing required member); or a controller adds `ModelState` errors (missing weather, missing/empty/oversized/non-CSV upload file). `title` is ASP.NET's sentence, not a code. |
| 401 | `ProblemDetails`, `title: unauthorized` | A `[Authorize]` endpoint is called without a usable bearer token: missing, malformed, expired, or signed with the wrong key. Refresh and retry once. |
| 413 | may be an empty body | `[RequestSizeLimit]` on `POST /api/v2/datasets` (20 MB) rejects the request at the server. Do not assume JSON. |
| 415 | may be an empty body | Wrong `Content-Type` for a JSON endpoint. |
| 500 | `ProblemDetails`, `title: An unexpected error occurred` | Unhandled exception (`ExceptionHandlingMiddleware`). |
| 503 | `ProblemDetails`, `title: Upstream service unavailable` | Unhandled upstream exception: `HttpRequestException`, timeout or `TimeoutRejectedException`. |
| 503 | `ProblemDetails`, `title: AI service unavailable` | `GET /health`, `GET /api/v2/health`, `/health/ready` when the Python service is unreachable. This is the one 503 that does not use `upstream_unavailable`; key on the status. |

## 2. Codes the build plan adds

These are contracted for later phases. They are listed here so the Angular client
can code the states now; the OpenAPI operation carries the matching response.

| `title` | HTTP | Phase / task | Meaning |
|---|---|---|---|
| `unknown_model` | 400 | P6 | Model id not in the catalogue; `detail` lists the valid ids. |
| `dataset_invalid` | 409 | P3 | `POST /datasets/{id}/process` before the dataset reached `validated`. |
| `payload_too_large` | 413 | P3 | Upload over the dataset limit (20 MB for the product API). |
| `unsupported_media_type` | 415 | P3 | Upload is not a CSV. |

Rate limiting (P1-11) returns **429** with `Retry-After`. Key on the status and
that header, not on a `title`.

An invalid model id on the existing `/api/v2/predictions`, `/loss-assessments`
and `/forecasts` is currently `400 validation_failed` with
`errors.algorithm`, not `unknown_model`; keep handling both.

## 3. Adding a code

1. Add it to the `Error.Code` switch in `ApiControllerBase.FromError` with its
   status. An unmapped code becomes a 500.
2. Add the row here.
3. Describe the response on the affected operation in `docs/api/openapi.yaml`.
4. Cover it with a test (the response status and `title`).
5. If it changes an existing successful response, that is a `contract-change:`
   commit (see `tests/golden/README.md`).
