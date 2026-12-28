# Privacy by Default (`docs/PRIVACY.md`)

## Core Privacy Commitments
1. **No indefinite image retention**: Original uploaded images are deleted from S3/storage immediately after the analysis report is persisted. An S3 24-hour lifecycle rule cleans up any abandoned uploads.
2. **Ephemeral reports**: Analysis records in DynamoDB expire automatically after 24 hours via TTL (`expires_at`), and users can delete their report immediately via `DELETE /v1/analyses/{analysis_id}` ("Clear & delete results").
3. **Local-only image preview**: The uploaded image preview is rendered via `URL.createObjectURL(file)` strictly inside the user's browser and revoked on reset. No public image URLs are ever created.
4. **Sensitive metadata redaction**:
   - Precise GPS coordinates are **never** returned or logged by default (only a boolean indicator that GPS metadata was detected).
   - Device/camera/lens serial numbers (`BodySerialNumber`, `LensSerialNumber`, etc.) are **never** returned or logged by default.
5. **Explicit opt-in for external AI inference**: Sending an image to Hugging Face Inference Providers requires checking an explicit, unchecked consent checkbox. Metadata, C2PA, and SHA-256 work fully without external inference.
6. **Sanitized logging**: Application logs are structured JSON and exclude file contents, secrets, tokens, GPS coordinates, and serial numbers.
