# Backend API Contract (`docs/API.md`)

Interactive OpenAPI documentation is served at `/docs` (Swagger UI) and `/redoc`.

## `GET /health`
Returns service health, runtime mode (`local` / `aws`), `c2patool` version, and whether an AI model is configured (no secrets exposed).

## `POST /v1/uploads/presign`
Generates a short-lived presigned POST authorization (`300s` default) with `content-length-range` (`1..10 MiB`).

**Request**:
```json
{
  "filename": "photo.jpg",
  "mime_type": "image/jpeg",
  "file_size": 141200
}
```
**Response (`201 Created`)**: `upload_id`, `presigned_post` (`url`, `fields`), HMAC-signed `upload_token`, `expires_at`, `max_file_size_bytes`.

## `POST /v1/analyses`
Verifies `upload_token` ownership, checks that the object exists in storage, validates its size and binary magic header, persists a `QUEUED` record with a hashed access token, and enqueues the job to SQS (or local async worker).

**Request**:
```json
{
  "upload_id": "...",
  "upload_token": "...",
  "ai_consent": false
}
```
**Response (`202 Accepted`)**: `analysis_id`, `access_token` (shown once; only its SHA-256 hash is stored server-side), `status`, `created_at`.

## `GET /v1/analyses/{analysis_id}`
Requires `Authorization: Bearer <access_token>` (or `X-Analysis-Token`).
Returns `status` (`QUEUED`, `PROCESSING`, `COMPLETED`, `PARTIALLY_COMPLETED`, `FAILED`), real-time `stages[]`, `completed_modules[]`, `source_file_deleted`, and the full `report` (`TrustReport`) once ready.

## `DELETE /v1/analyses/{analysis_id}`
Requires `Authorization: Bearer <access_token>`. Deletes the analysis record and any remaining source object. Returns `204 No Content`.
