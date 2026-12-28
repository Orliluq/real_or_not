# Security Architecture (`docs/SECURITY.md`)

## File Upload & Binary Safety
- **Magic-byte validation**: Every file is validated against actual binary signatures (`JPEG`, `PNG`, `WEBP`), never trusting browser MIME types or file extensions.
- **Explicit rejections**: SVG/XML/HTML (XSS/script risk), ELF/PE/Mach-O/script executables, unsupported formats, truncated/corrupted streams, files over 10 MiB, dimensions over 16,000 px, pixel counts over 40 MP, and suspicious compression ratios (decompression-bomb guard).
- **Safe C2PA execution**: `c2patool v0.29.1` is invoked with `subprocess.run(..., shell=False, timeout=20)` against controlled temporary filenames inside an isolated `TemporaryDirectory`.
- **XML/XMP safety**: Any XMP block containing `<!DOCTYPE` or `<!ENTITY` is rejected to prevent XXE / billion-laughs attacks.

## Storage, Access Control & Secrets
- **Private S3 Bucket**: `BlockPublicAcls`, `BlockPublicPolicy`, `IgnorePublicAcls`, `RestrictPublicBuckets`, SSE-S3 AES-256 encryption, TLS-only bucket policy, restrictive CORS.
- **Random object keys**: Uploaded files are stored under `uploads/{uuid4_hex}`; user filenames are never used as S3 keys.
- **Short-lived Presigned POST**: Enforces `content-length-range` (`1..10485760`) and exact `Content-Type` match.
- **Report Access Tokens**: `GET` and `DELETE /v1/analyses/{analysis_id}` require a 256-bit unguessable bearer token; **only its SHA-256 hash is stored server-side** and verified with `hmac.compare_digest`.
- **Secrets isolation**: `HF_TOKEN` is stored in AWS Secrets Manager (`HF_SECRET_ARN`), never exposed to the browser, never committed to Git, and redacted from structured JSON logs.
- **Least-privilege IAM**: API Lambda and Worker Lambda have separate minimal IAM policies scoped strictly to `uploads/*`, the specific SQS queue, and the specific DynamoDB table.
