# Architecture (`docs/ARCHITECTURE.md`)

## System Overview
REAL OR NOT? separates lightweight API request handling from heavy binary forensics and external inference using an asynchronous queue-backed worker architecture.

### AWS Production Topology (AWS SAM)
- **Frontend**: Next.js 15 App Router (TypeScript + Tailwind CSS), hosted on AWS Amplify Hosting (or any Next.js-compatible host).
- **API Tier**: Amazon API Gateway HTTP API → FastAPI + Mangum AWS Lambda (`real-or-not-api-{env}`).
- **Temporary Object Storage**: Private Amazon S3 bucket (`UploadBucket`) with Block Public Access, SSE-S3 AES-256 encryption, TLS-only bucket policy, restrictive CORS, and 24-hour fallback lifecycle expiration.
- **Asynchronous Queue**: Amazon SQS (`AnalysisQueue`) + Dead Letter Queue (`AnalysisDLQ`, `maxReceiveCount: 3`).
- **Forensics Worker**: Containerized AWS Lambda (`real-or-not-worker-{env}`, Python 3.12 + pinned `c2patool v0.29.1` built in multi-stage Amazon Linux 2023 container).
- **Persistence**: Amazon DynamoDB (`AnalysisTable`) with `PAY_PER_REQUEST` billing, server-side encryption, and 24-hour TTL on `expires_at`.
- **Secrets**: AWS Secrets Manager (`HF_SECRET_ARN`) for `HF_TOKEN`.

### Local Development Mode
Setting `STORAGE_BACKEND=local`, `QUEUE_BACKEND=local`, and `DB_BACKEND=local` runs the exact same abstractions locally:
- `LocalStorageAdapter` emulates S3 presigned POST with HMAC-signed upload policies and `content-length-range` checks.
- `LocalAsyncQueueAdapter` executes `process_analysis_job` in a background thread so frontend polling observes real stage transitions.
- `LocalSQLiteAnalysisRepository` enforces atomic `QUEUED -> PROCESSING` conditional claims (matching DynamoDB's `ConditionExpression`) and TTL expiry.

### C2PA Tooling Compatibility
- **Specification**: C2PA 2.x / 2.5 (published October 2026).
- **Pinned Binary**: `c2patool v0.29.1` (released December 11, 2026; built on `c2pa-rs v0.92.8`).
- **Execution Safety**: Executed via `subprocess.run([binary, ...], shell=False, timeout=20)` against controlled temporary filenames in an isolated `TemporaryDirectory`.
