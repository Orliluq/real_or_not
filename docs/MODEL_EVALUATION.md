# Model Evaluation & Selection (`docs/MODEL_EVALUATION.md`)

## Objective
Select a real, open-licensed Hugging Face `image-classification` model specifically trained for AI-generated / synthetic image detection and verified active on **Hugging Face Inference Providers** (`hf-inference`).

---

## Candidate Models Investigated

| Candidate | Architecture | License | HF Provider | Classes (`id2label`) | Model Card Notes |
|---|---|---|---|---|---|
| `Ateeqq/ai-vs-human-image-detector` (commit `60e8240691`) | `SiglipForImageClassification` (SigLIP2) | **Apache-2.0** | `hf-inference` (active) | `0: ai`, `1: hum` | Trained on 120,000 images (60k AI / 60k human). Eval accuracy 0.9923 on held-out test set. Model card transparently notes user reports of overfitting on certain distributions. |
| `prithivMLmods/AI-vs-Deepfake-vs-Real-Siglip2` (commit `4b0c6081b9`) | `SiglipForImageClassification` (SigLIP2) | Apache-2.0 | `hf-inference` (active) | `0: AI`, `1: Deepfake`, `2: Real` | Fine-tuned from `google/siglip2-base-patch16-224` for 3-class single-label classification. |
| `buildborderless/CommunityForensics-DeepfakeDet-ViT` (commit `ac6ee457be`) | `ViTForImageClassification` (`num_labels: 1`) | MIT | `hf-inference` | Single logit (no `id2label`) | CVPR 2025 paper (2.7M samples, 4,803 generators). Rejected as default for v1.0 because `num_labels: 1` lacks standard multi-label `id2label` mapping on the generic HF image-classification router. |
| `umm-maybe/AI-image-detector` (commit `c7e223baf1`) | ViT | CC-BY-4.0 | `hf-inference` | `artificial`, `human` | Created Oct 2022; model card explicitly warns it predates Midjourney 5, SDXL, and DALL-E 3 and targets artistic images only. Rejected. |

---

## Live Empirical Benchmark (2026-12-28)

Both primary SigLIP2 candidates were benchmarked live against `https://router.huggingface.co/hf-inference/models/{model_id}` using three verifiable fixtures from `contentauth/c2patool`:

1. **`earth_apollo17.jpg`** — Authentic 1972 NASA Apollo 17 photograph (no C2PA).
2. **`C.jpg`** — Programmatically generated synthetic gradient test image (with C2PA test manifest).
3. **`verify.jpeg`** — Authentic photograph edited in Adobe Photoshop by Pia Blumenthal (with Adobe C2PA manifest & ingredients).

| Fixture | Expected Signal | `Ateeqq/ai-vs-human-image-detector` | `prithivMLmods/AI-vs-Deepfake-vs-Real-Siglip2` |
|---|---|---|---|
| `earth_apollo17.jpg` (Authentic photo) | Non-synthetic | **`hum` (`0.9970`)** — Correct (4747ms cold) | `AI` (`0.9834`) — **False Positive** |
| `C.jpg` (Synthetic gradient) | Synthetic | **`ai` (`0.9994`)** — Correct (354ms warm) | `AI` (`0.9994`) — Correct |
| `verify.jpeg` (Authentic edited photo) | Non-synthetic | **`hum` (`0.9998`)** — Correct (356ms warm) | `AI` (`0.9998`) — **False Positive** |

---

## Primary Model Decision

**Selected Primary Model:** `Ateeqq/ai-vs-human-image-detector` (pinned revision `60e8240691`)  
**License:** Apache-2.0  
**Provider:** Hugging Face Inference Providers (`hf-inference`)

### Justification
- Achieved **3/3 correct discrimination** on authentic photography vs. synthetic imagery in live testing, with ~355ms warm latency.
- `prithivMLmods/AI-vs-Deepfake-vs-Real-Siglip2` exhibited severe false positives on both authentic NASA and authentic Adobe Photoshop photographs.
- Permissive **Apache-2.0** license suitable for open-source and production use.
- Cleanly configurable via `HF_MODEL_ID` and `HF_MODEL_VERSION` environment variables so future models can be swapped without code changes.

### Known Limitations & Responsible Framing
- **Not a probability of truth**: The raw softmax score (`0.0–1.0`) reflects relative class activation on the model's training distribution, never a universal probability that an image is real or AI-generated.
- **Overfitting & Distribution Shift**: Users have reported overfitting on some real-world image distributions; heavy JPEG compression, screenshots, cropping, or newer generators can degrade accuracy.
- **Consent & Non-Negotiable Principle**: Inference runs **only** when the user checks the explicit opt-in consent box. Its output is presented as one experimental signal alongside C2PA, metadata, and SHA-256—never as a standalone verdict.
