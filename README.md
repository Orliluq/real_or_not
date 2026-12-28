# REAL OR NOT?

**Can we trust what we see?**  
**Don't just look. Investigate.**

`AI · Digital Forensics · Content Authenticity`

REAL OR NOT? is a digital authenticity investigation laboratory for static images (JPEG, PNG, WebP). Instead of declaring an image "REAL" or "FAKE" from a single opaque detector, it combines five independent technical analysis modules and presents transparent, reproducible evidence alongside explicit boundaries of what the evidence does *not* prove.

---

## Screenshots

### Upload & Explicit Consent Laboratory
![REAL OR NOT? Uploader](docs/screenshots/hero-uploader.png)

### Unified Trust Report & Five-Module Forensics Dashboard
![REAL OR NOT? Trust Report Dashboard](docs/screenshots/trust-report-dashboard.png)

---

## Architecture

```mermaid
flowchart LR
  U[Browser / Next.js App Router] -->|1. POST /v1/uploads/presign| API[API Gateway HTTP API + FastAPI / Mangum Lambda]
  U -->|2. Presigned POST + content-length-range| S3[(Private S3 Bucket\nSSE-S3 · 24h TTL)]
  U -->|3. POST /v1/analyses + upload_token| API
  API -->|4. Enqueue job| SQS[[Amazon SQS + DLQ]]
  API -->|Create QUEUED record + SHA-256 token hash| DDB[(Amazon DynamoDB\nOn-Demand · 24h TTL)]
  SQS -->|5. Trigger batch=1| W[Analysis Worker Lambda Container\nPython 3.12 + pinned c2patool v0.29.1]
  W -->|Read & Validate Binary| S3
  W -->|6. Optional opt-in inference| HF[Hugging Face Inference Providers\nAteeqq/ai-vs-human-image-detector]
  W -->|7. Persist Trust Report| DDB
  W -->|8. Delete source object| S3
  U -->|9. Poll GET /v1/analyses/:id w/ Bearer token| API
```

---

## Five Independent Analysis Modules

1. **Module 01 — Metadata Analysis (`backend/app/services/metadata.py`)**: Extracts binary format, dimensions, color mode, EXIF, XMP, and IPTC metadata. Distinguishes missing vs. likely-stripped metadata, rejects XML DTD/XXE payloads, and **never exposes GPS coordinates or device serial numbers by default**.
2. **Module 02 — C2PA Content Credentials (`backend/app/services/c2pa_verifier.py`)**: Runs pinned official `c2patool v0.29.1` (`c2pa-rs 0.92.8`, C2PA 2.x / 2.5 compatible) via `subprocess.run(..., shell=False)` with timeouts and isolated temp files. Classifies all six required states: `VERIFIED CREDENTIALS`, `CREDENTIALS FOUND — VALIDATION INCOMPLETE`, `UNTRUSTED SIGNER`, `INVALID CREDENTIALS`, `NO CREDENTIALS FOUND`, and `UNSUPPORTED / ERROR`.
3. **Module 03 — SHA-256 File Integrity (`backend/app/services/integrity.py`)**: Computes the exact SHA-256 digest over the original uploaded binary bytes (never a resized preview) with one-click clipboard copy.
4. **Module 04 — Experimental AI-Generated Image Detection (`backend/app/services/ai_detector.py`)**: Calls real Hugging Face Inference Providers (`https://router.huggingface.co/hf-inference/models/{HF_MODEL_ID}`) using `Ateeqq/ai-vs-human-image-detector` (Apache-2.0, pinned commit `60e8240691`). Strictly gated by an unchecked opt-in consent checkbox; returns `AI_DETECTION_SKIPPED_BY_USER`, `AI_DETECTION_NOT_CONFIGURED`, or `AI_DETECTION_UNAVAILABLE` without ever substituting mock results.
5. **Module 05 — Evidence-Based Trust Report (`backend/app/services/trust_report.py`)**: Deterministic summary (`Evidence available`, `Limited evidence`, `Incomplete verification`, `Conflicting signals`, `Analysis unavailable`) with zero arbitrary 0–100 trust scores, a mandatory **WHAT THIS RESULT DOES NOT PROVE** section, and structured JSON export.

---

## Repository Structure

```text
.
├── backend/
│   ├── app/
│   │   ├── api/routes.py               # FastAPI endpoints + token auth
│   │   ├── core/                       # Settings, structured JSON logging, HMAC/token hashing
│   │   ├── schemas/analysis.py         # Pydantic v2 models
│   │   ├── services/                   # validation, metadata, c2pa_verifier, integrity, ai_detector, trust_report, storage, queue, repository
│   │   ├── workers/analysis_worker.py  # Async pipeline + AWS Lambda SQS handler
│   │   └── main.py                     # FastAPI app + Mangum Lambda handler
│   ├── tests/                          # Pytest suite + official C2PA fixtures
│   ├── Dockerfile.worker               # Multi-stage Lambda container with pinned c2patool v0.29.1
│   ├── pyproject.toml
│   └── requirements.txt
├── frontend/
│   ├── app/                            # Next.js App Router (layout, page, globals)
│   ├── components/                     # Shared UI primitives
│   ├── features/                       # uploader, metadata, c2pa, ai-detection, trust-report
│   ├── hooks/useAnalysis.ts            # Presigned upload + real backend polling
│   ├── services/api.ts                 # Backend API client
│   ├── types/analysis.ts               # Shared TypeScript contracts
│   └── e2e/forensics.spec.ts           # Playwright E2E + responsive suite
├── infrastructure/
│   ├── template.yaml                   # AWS SAM IaC (S3, SQS+DLQ, DynamoDB, API & Worker Lambdas, HTTP API)
│   └── parameters/staging.json
├── docs/
│   ├── ARCHITECTURE.md
│   ├── MODEL_EVALUATION.md
│   ├── SECURITY.md
│   ├── PRIVACY.md
│   ├── API.md
│   └── DEPLOYMENT.md
├── .github/workflows/ci.yml
├── .env.example
└── README.md
```

---

## Local Installation & Running

### Prerequisites
- Python 3.10+ (3.12 recommended for AWS Lambda parity)
- Node.js 20+ (tested on Node 24)
- `c2patool v0.29.1` (`cargo install c2patool --version 0.29.1 --locked`)

### 1. Environment Variables
```bash
cp .env.example .env
# Optionally set HF_TOKEN for live Hugging Face Inference Providers
```

### 2. Run Backend (Local Async Mode)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```
OpenAPI docs: `http://localhost:8000/docs` · Health: `http://localhost:8000/health`

### 3. Run Frontend
```bash
cd frontend
npm install
npm run dev
```
Open `http://localhost:3000`.

---

## Running Tests

### Backend (Pytest + Ruff)
```bash
cd backend
.venv/bin/pytest -v
.venv/bin/ruff check app tests
```

### Frontend (TypeScript + Production Build + Playwright E2E)
```bash
cd frontend
npm run typecheck
npm run build
npx playwright install chromium
E2E_BASE_URL=http://localhost:3000 npx playwright test
```

---

## Documentation
- [Architecture](docs/ARCHITECTURE.md)
- [Model Evaluation & Live Benchmark](docs/MODEL_EVALUATION.md)
- [API Contract](docs/API.md)
- [Security](docs/SECURITY.md)
- [Privacy Policy & Retention](docs/PRIVACY.md)
- [AWS SAM & Amplify Deployment Guide](docs/DEPLOYMENT.md)

---

## Known Limitations
- **Scope v1.0**: Static images only (JPEG, PNG, WebP up to 10 MiB / 40 MP). Video and audio are intentionally excluded from v1.0.
- **C2PA Trust List**: Without a configured `C2PA_TRUST_ANCHORS_PATH`, valid C2PA test/custom certificates resolve to `UNTRUSTED SIGNER` by design.
- **AI Detection**: Scores are relative classifier outputs on the model's training distribution, not universal probabilities. Compression, resizing, and unseen generators can cause false positives or false negatives.
