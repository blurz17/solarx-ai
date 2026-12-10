# Phase 2 — Persistence and domain model

**Goal:** stop losing everything on restart. Give the product a workspace, plants, inverters, panels, and a history of readings, datasets, audits and predictions.
**Prereqs:** phase 1 (users exist). **Blocks:** phases 3-7.

## Provider decision (D3)

**PostgreSQL 16 + EF Core 10 everywhere, tests included. No SQLite anywhere** (user decision, 10 Dec 2026).
`SolarX.Infrastructure/Persistence/SolarXDbContext` uses `Npgsql.EntityFrameworkCore.PostgreSQL`. There is one provider and one query path.
Tests run against a real PostgreSQL 16: **Testcontainers** locally and a `postgres:16` **service container** in CI. Do not add a second provider for tests.
Migrations live in `src/SolarX.Infrastructure/Persistence/Migrations`. Never call `EnsureCreated()` outside a throwaway test database.

## Schema v1

Names are snake_case in the database, PascalCase in C#.

```
workspaces(id, name, slug UNIQUE, is_demo, plan, created_at, created_by_user_id)
workspace_members(workspace_id, user_id, role owner|analyst|viewer, joined_at, PK(workspace_id,user_id))

plants(id, workspace_id, external_plant_id, name, latitude, longitude, timezone, capacity_kwp, created_at)
inverters(id, plant_id, external_source_key, name, capacity_kw, installed_on)
panels(id, inverter_id, label, string_index, capacity_w, last_cleaned_at)   -- one row per panel; seeded 1:1 with inverters if the data has no panel granularity

readings(id, plant_id, inverter_id, panel_id NULL, timestamp_utc, irradiation, ambient_temperature,
         module_temperature, temp_diff, relative_humidity, cloud_cover, wind_speed, hour_sin, hour_cos,
         ac_power_kw, source dataset_id)
   index (plant_id, inverter_id, timestamp_utc)

datasets(id, workspace_id, plant_id, uploaded_by, original_filename, content_type, byte_size, checksum,
         storage_path, status, algorithm, rows_total, rows_accepted, rows_rejected,
         created_at, validated_at, processed_at, error_message)

dataset_checks(id, dataset_id, code, severity error|warning|defaulted, message, fix_hint,
               affected_rows, sample_rows_json)

audits(id, workspace_id, dataset_id NULL, algorithm, requested_by, created_at,
       summary_json, plant_ids_json)
audit_inverters(id, audit_id, plant_id, source_key, readings, actual_kw, expected_kw, loss_kw,
                performance_ratio, outage_count, status, recommendation)
audit_daily_trends(id, audit_id, date, actual_kw, expected_kw, loss_kw, performance_ratio)

predictions(id, workspace_id, inverter_id NULL, requested_by, algorithm, inverter_count,
            request_json, response_json, created_at)
loss_assessments(id, workspace_id, requested_by, algorithm, actual_kw, expected_kw, loss_kw,
                 loss_percent, performance_ratio, status, created_at)

user_settings(user_id PK, display_name, timezone, locale, updated_at)
workspace_settings(workspace_id PK, active_model_id, tariff_per_kwh, currency, updated_at)

-- no notifications table: notification preferences and delivery were cancelled on 10 Dec (00-gap-analysis.md §0.1)
-- password reset needs no table: phase 1 replaces users.password_hash directly (no tokens, no approval rows)
```

**Why `panel` exists even though the CSV has no panel column:** the dashboard counts *panels* ("Total solar panels") and the cleaning screen ranks them. Seed one panel per inverter (capacity from the inverter) and keep `panel_id` nullable on readings. When real panel-level data arrives, only the seeding changes.

## Rules

- Domain and Application never see `DbContext`. Ports live in `SolarX.Application/Abstractions` (`IWorkspaceRepository`, `IReadingRepository`, `IAuditRepository`, `IDatasetRepository`, `ISettingsRepository`, `IUnitOfWork`).
- Every table that records an action carries `created_by_user_id` and `created_at`. Do not expose them on the wire unless a screen needs them.
- `GET /api/v2/audits/demo` and `POST /api/v2/audits` keep their **exact current response shapes**; they just also write a row now.
- Seed on first login: create the demo workspace, a plant from `data/processed/test.csv` (two plants exist in that file: `4135001`, `4136001`), inverters, panels, and the readings for the demo dataset. Idempotent by `(workspace_id, checksum)`.
- Retention: readings and predictions kept 24 months, datasets' blobs 30 days after `DELETE`.
- `workspace_settings.tariff_per_kwh` and `currency` exist so phase 5 can turn recoverable kWh into money. No notification columns.

## Endpoints added

```http
GET /api/v2/workspaces/current      → { id, name, isDemo, plan, panelCount, plantCount, createdAt }
GET /api/v2/plants                  → [ { id, name, externalPlantId, capacityKwp, inverterCount } ]
GET /api/v2/plants/{id}/inverters   → [ { id, sourceKey, name, capacityKw, panelCount, lastReadingAt } ]
```

## Tasks

P2-01 … P2-10 in `TODO.md`.

## Acceptance

- Restart the API: the demo workspace, its audits and its predictions are still there.
- `POST /api/v2/audits` with the Postman fixture still returns the same JSON as `tests/golden/responses/loss-audit-csv.json` (modulo the algorithm label), and a new `audits` row exists.
- Seeding twice does not duplicate readings.
- Migration applies cleanly to an empty database and to one seeded by an older migration.

## Out of scope

Analytics tables (phase 4), recommendations (phase 5), settings endpoints (phase 6). Do not build a generic repository abstraction; one port per aggregate.
