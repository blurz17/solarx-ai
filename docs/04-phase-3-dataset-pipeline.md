# Phase 3 — Dataset upload and validation pipeline

**Goal:** the Upload dataset screen works for real: upload → validate → review checks → process → predictions, with the states the design draws.
**Prereqs:** phase 2. **Blocks:** phase 4 (analytics needs processed readings).

## What changes vs. today

Today `POST /api/v2/audits` is synchronous: multipart in, one audit JSON out, three hard errors, 10 MB, file discarded. The design needs an **asynchronous job with a check report** that a human reads before processing. That is a new resource (`datasets`), not a tweak to `/audits`.

Keep `/api/v2/audits` working (legacy), mark it deprecated in the spec.

## Endpoints

```http
POST /api/v2/datasets                       multipart: file, plantId?, algorithm?
  202 { "datasetId": "...", "status": "queued" }
  413 payload_too_large   (> 20 MB, per the design's "Demo limit: 20 MB per file")
  415 unsupported_media_type   (not .csv / text/csv)
  400 validation_failed   (empty file, no rows)

GET  /api/v2/datasets/{id}
  200 {
    "id": "...", "status": "queued|validating|validated|invalid|processing|processed|failed",
    "progress": 0.0-1.0, "originalFilename": "...", "byteSize": 12345, "createdAt": "...",
    "counts": { "rowsTotal": 12000, "rowsAccepted": 11870, "rowsRejected": 130 },
    "checks": [ { "code": "required_columns", "severity": "error|warning|defaulted",
                  "message": "...", "fixHint": "...", "affectedRows": 0, "sampleRows": [] } ],
    "errorMessage": null
  }

GET  /api/v2/datasets/{id}/preview?rows=20   200 { "columns": [...], "rows": [[...]] }
POST /api/v2/datasets/{id}/process           202 (only when status = validated)
POST /api/v2/datasets/{id}/reprocess         202 (algorithm change)
GET  /api/v2/datasets?page=1&pageSize=20     200 paged list
DELETE /api/v2/datasets/{id}                 204 soft delete
```

## The check engine (this is the deliverable the design cares about)

Copy in the design: *"If a check fails, you'll see what went wrong and how to fix it. Your results will not be generated until the dataset passes validation."*

Every check returns a `code`, a `severity`, a human `message`, a `fixHint` and, where useful, `sampleRows`.

| code | severity | meaning |
|---|---|---|
| `file_empty` | error | zero data rows |
| `unsupported_format` | error | not CSV |
| `required_columns_missing` | error | missing `DATE_TIME` / `AC_POWER` / `IRRADIATION` (see `CsvReader` aliases) |
| `date_unparseable` | error | > 5% of rows have an unreadable timestamp |
| `numeric_unparseable` | error | required numeric column has non-numeric values |
| `value_out_of_range` | error | irradiation outside 0-1.5, ambient outside -10..55, humidity/cloud outside 0-100, hour outside 0-23 |
| `duplicate_timestamps` | warning | same (inverter, timestamp) twice |
| `missing_value_ratio` | warning | a used column is > 20% empty |
| `column_defaulted` | defaulted | a column was absent and a default was applied (humidity 50, cloud 35, wind 10, module = ambient + 25·irr) — this must be visible, because it silently changes predictions |
| `time_gap` | warning | gaps > 6 h inside the recorded span |
| `too_few_rows` | error | < 100 rows (a fleet audit on 20 rows is noise) |
| `unknown_algorithm` | error | algorithm id not in `ModelCatalog` |

Order: cheap structural checks first, then row-level. Stop at the first `error` class that makes row-level checks impossible (e.g. missing required column) but still return everything already known.

## State machine

```
queued ──▶ validating ──▶ validated ──▶ processing ──▶ processed
                  │                          │
                  └──▶ invalid               └──▶ failed
```
One worker (`BackgroundService` reading a `Channel<Guid>`); the DB row is authoritative, so a restart resumes `queued`/`validating` rows. `progress` = rows checked / rows total for validating, inverters done / total for processing.

## Storage

`IFileStore` in Application; local implementation writes `data/uploads/{workspaceId}/{datasetId}.csv`, computes SHA-256 at write time, deletes on `DELETE`. Swap for S3-compatible later without touching Application.

## Tasks

P3-01 … P3-12 in `TODO.md`.

## Acceptance

- The design's states are all reachable from real responses: `no file selected` (client), `selected file` (client), `uploading` (client progress), `uploaded` (202), `validating` (status), `validated` (checks with no errors), `upload failed` (413/415/500), `too large` (413), `unsupported format` (415).
- A CSV missing `AC_POWER` returns `required_columns_missing` with a fix hint naming the accepted aliases.
- A CSV that omits humidity/cloud/wind returns `column_defaulted` warnings and still validates.
- Processing a validated dataset writes readings, one `audits` row, and makes phase 4's analytics endpoints return non-empty data.
- Reprocessing with a different algorithm replaces derived results without duplicating readings.

## Out of scope

Excel/Parquet support, multi-file uploads, column mapping UI, streaming ingest. Note them as follow-ups if the design later needs them.
