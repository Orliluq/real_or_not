# Deployment Guide (`docs/DEPLOYMENT.md`)

## Backend Deployment (AWS SAM)

### Prerequisites
- AWS CLI configured with deployment permissions (S3, SQS, DynamoDB, Lambda, ECR, API Gateway, IAM, CloudWatch, Secrets Manager)
- AWS SAM CLI (`sam --version`)
- Docker (for building the `Dockerfile.worker` container image with pinned `c2patool v0.29.1`)

### 1. Build Backend & Worker Container
```bash
cd infrastructure
sam build --template-file template.yaml
```

### 2. Deploy Staging Environment
```bash
sam deploy \
  --stack-name real-or-not-staging \
  --resolve-s3 \
  --resolve-image-repos \
  --capabilities CAPABILITY_IAM \
  --parameter-overrides \
    Environment=staging \
    FrontendOrigin=https://staging.your-domain.com \
    UploadTokenSecret="$(openssl rand -hex 32)" \
    HFModelId=Ateeqq/ai-vs-human-image-detector \
    HFModelVersion=60e8240691
```

### 3. Store Hugging Face Token in AWS Secrets Manager
```bash
aws secretsmanager put-secret-value \
  --secret-id real-or-not/staging/hf-token \
  --secret-string '{"HF_TOKEN":"hf_your_real_token_here"}'
```

### 4. Verify Health Endpoint
```bash
curl -s "<ApiEndpointUrl>/health"
```
Confirm `c2patool_available: true`, `c2patool_version: "c2patool 0.29.1"`, and `ai_model_configured: true`.

---

## Frontend Deployment (AWS Amplify Hosting)
1. Connect the `Orliluq/real_or_not` GitHub repository in AWS Amplify Hosting.
2. Set the app root directory to `frontend/`.
3. Configure environment variable:
   - `NEXT_PUBLIC_API_BASE_URL=<ApiEndpointUrl>`
4. Verify Next.js 15 App Router SSR/static build completes and update `FrontendOrigin` in the SAM stack to the live Amplify URL to lock down CORS.

---

## Operational Cost Assumptions (MVP / Low Traffic)
- **AWS Lambda (API + Worker)**: Pay-per-invocation; covered largely by AWS Free Tier at low volume.
- **Amazon S3**: Minimal storage cost because source objects are deleted immediately after report persistence (24h lifecycle fallback).
- **Amazon SQS + DynamoDB (On-Demand)**: Pennies/month at MVP volume; zero idle EC2, NAT Gateway, EKS, or GPU charges.
- **Hugging Face Inference Providers**: Usage-based per inference call (only invoked when users explicitly opt in).
