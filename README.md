# 🔬 REAL OR NOT?

> **Can we trust what we see?**  
> **Don't just look. Investigate.**  
> `AI · Digital Forensics · Content Authenticity`

![Estado](https://img.shields.io/badge/Estado-Laboratorio_v1.1-0F1E36?style=flat-square)
![C2PA](https://img.shields.io/badge/C2PA-c2patool_v0.29.1_(2.5)-2EC4B6?style=flat-square)
![Idiomas](https://img.shields.io/badge/Idiomas-EN_%7C_ES-FF6B6B?style=flat-square)
![Tema](https://img.shields.io/badge/Tema-Light_%7C_Dark-1E293B?style=flat-square)
![Privacidad](https://img.shields.io/badge/Privacidad-Sin_almacenamiento_permanente-0F1E36?style=flat-square)

---

## 🧪 ¿Qué es REAL OR NOT??

**REAL OR NOT?** es un **pequeño laboratorio web de análisis forense digital** donde cualquier persona puede cargar una imagen estática (**JPEG, PNG o WebP**, hasta **10 MiB / 40 MP**) y examinar sus evidencias técnicas reales en cuestión de segundos.

A diferencia de los detectores opacos que arrojan un porcentaje inventado de «verdadero» o «falso», **REAL OR NOT?** combina **5 módulos independientes de análisis técnico** y presenta un reporte transparente, descargable en JSON y acompañado siempre de sus **limitaciones explícitas**.

### 🧭 Principios irrenunciables del laboratorio
- ❌ **Nunca** declara que una imagen es «100% real» o «100% falsa» basándose en un único detector.
- 🛡️ **C2PA verifica procedencia e integridad criptográfica de credenciales**, no la veracidad histórica de lo representado.
- 🚫 **Sin puntajes arbitrarios de 0–100**: las métricas visuales muestran cobertura de evidencia, telemetría del archivo y salidas crudas del clasificador, nunca probabilidades inventadas.
- 🔒 **Privacidad por diseño**: las coordenadas GPS y los números de serie de cámara se redactan por defecto; el envío a Hugging Face exige **consentimiento explícito desmarcado por defecto**; el archivo original se elimina tras generar el reporte.

---

## 🧭 Los 5 módulos del laboratorio web

Cuando cargas una imagen en el laboratorio, el pipeline asíncrono ejecuta cinco capas independientes:

```mermaid
flowchart TB
    IMG["🖼️ Imagen cargada<br/>(JPEG · PNG · WebP · ≤ 10 MiB · ≤ 40 MP)"] --> VAL["🛡️ Validación binaria & anti-bomba<br/>(magic bytes, sin SVG, sin animadas)"]

    VAL --> M1["1️⃣ Metadata Analysis<br/>📋 EXIF · XMP · IPTC · Privacidad"]
    VAL --> M2["2️⃣ Content Credentials<br/>🔏 Verificación C2PA (c2patool v0.29.1)"]
    VAL --> M3["3️⃣ Integrity Check<br/>🔑 Hash criptográfico SHA-256"]
    VAL --> M4["4️⃣ AI Detection (Opcional)<br/>🤖 Hugging Face con consentimiento"]

    M1 --> M5["5️⃣ Trust Report + Telemetría Visual<br/>📊 Evidencias · Gráficas · Limitaciones · JSON"]
    M2 --> M5
    M3 --> M5
    M4 --> M5
```

| # | Módulo | Qué analiza | Qué demuestra | Qué NO demuestra |
| :---: | :--- | :--- | :--- | :--- |
| **1️⃣** | **Metadata Analysis** 📋 | Formato real, dimensiones, modo de color, **EXIF, XMP, IPTC**, cámara, software y fechas. | Información técnica disponible o si los metadatos fueron probablemente eliminados. | Que la cámara o fecha no hayan sido editadas (los metadatos se pueden falsificar o borrar). |
| **2️⃣** | **Content Credentials** 🔏 | Manifiestos **C2PA** reales con `c2patool v0.29.1` (`c2pa-rs 0.92.8`, compatible con C2PA 2.x/2.5). | Si existen credenciales firmadas, su emisor, acciones de edición y validez de firma/cadena. | La ausencia de C2PA no prueba falsedad; una credencial válida no prueba que el hecho ocurrió. |
| **3️⃣** | **Integrity Check** 🔑 | Huella criptográfica **SHA-256** sobre los bytes exactos del archivo original subido. | Identidad binaria reproducible del archivo para auditoría y cadena de custodia. | Si el archivo fue editado *antes* de calcularse el hash. |
| **4️⃣** | **AI Detection** 🤖 | Clasificador experimental real en **Hugging Face** (`Ateeqq/ai-vs-human-image-detector`, Apache-2.0) **solo con opt-in explícito**. | Salida cruda del modelo sobre patrones estadísticos de su distribución de entrenamiento. | No es una prueba definitiva: compresión, reescalado o generadores nuevos producen falsos positivos/negativos. |
| **5️⃣** | **Trust Report** 📊 | Síntesis determinística + **gráficas forenses** + bloque obligatorio *«Qué NO demuestra este resultado»* + exportación JSON. | Qué capas aportaron señal, contradicciones entre señales y nivel de incertidumbre. | No emite un puntaje global de autenticidad ni un veredicto absoluto. |

---

## 📊 Visualizaciones y experiencia web

El laboratorio web incluye:
- 🌐 **Cambio de idioma en vivo (`EN | ES`)** persistido en el navegador.
- 🌓 **Modo claro y modo oscuro (`Light | Dark`)** con paleta editorial de alto contraste.
- 📈 **Panel de telemetría forense visual**:
  - ⭕ **Anillo SVG de cobertura en 5 capas** (muestra cuántas capas técnicas arrojaron señal real).
  - 📏 **Medidores de presupuesto binario y resolución** (uso respecto a 10 MiB y 40 MP + diagrama SVG de relación de aspecto).
  - 📊 **Gráfica de conteos de metadatos y privacidad** (EXIF, XMP, IPTC, fechas y campos sensibles redactados).
  - 🎛️ **Medidor semicircular SVG para el clasificador de IA** (solo cuando se ejecuta con consentimiento explícito, aclarando que son salidas crudas del modelo).
- 📥 **Descarga del reporte completo en JSON** y botón **Limpiar / Eliminar** para borrar el análisis de inmediato.

---

## 🖼️ Capturas del laboratorio

### Carga de imagen y consentimiento explícito
![REAL OR NOT? Uploader](docs/screenshots/hero-uploader.png)

### Trust Report unificado y tablero de los 5 módulos
![REAL OR NOT? Trust Report Dashboard](docs/screenshots/trust-report-dashboard.png)

---

## 🏗️ Arquitectura asíncrona (Producción AWS + Paridad Local)

La carga del archivo nunca bloquea una petición HTTP larga: el navegador obtiene una URL prefirmada, sube el binario y consulta el estado por polling con token Bearer.

```mermaid
flowchart LR
  U["🌐 Navegador<br/>(Next.js 15 App Router)"] -->|"1. POST /v1/uploads/presign"| API["⚡ API Gateway HTTP API<br/>+ FastAPI / Mangum Lambda"]
  U -->|"2. Presigned POST<br/>(content-length-range)"| S3[("🪣 Bucket S3 Privado<br/>SSE-S3 · TTL 24h")]
  U -->|"3. POST /v1/analyses<br/>+ upload_token"| API
  API -->|"4. Encola trabajo"| SQS[["📨 Amazon SQS + DLQ"]]
  API -->|"Crea registro QUEUED<br/>+ hash SHA-256 del token"| DDB[("🗄️ Amazon DynamoDB<br/>On-Demand · TTL 24h")]
  SQS -->|"5. Dispara batch=1"| W["⚙️ Worker Lambda Container<br/>Python 3.12 + c2patool v0.29.1"]
  W -->|"Lee y valida binario"| S3
  W -->|"6. Inferencia opcional (opt-in)"| HF["🤗 Hugging Face Inference<br/>Ateeqq/ai-vs-human-image-detector"]
  W -->|"7. Guarda Trust Report"| DDB
  W -->|"8. Elimina imagen fuente"| S3
  U -->|"9. Polling GET /v1/analyses/:id<br/>(Bearer token)"| API
```

### 🔄 Ciclo de vida de un análisis

```mermaid
stateDiagram-v2
    [*] --> QUEUED: POST /v1/analyses
    QUEUED --> PROCESSING: Worker toma el trabajo
    PROCESSING --> COMPLETED: 5 módulos ejecutados + reporte guardado + fuente eliminada
    PROCESSING --> FAILED: Archivo corrupto / inválido / error crítico
    COMPLETED --> DELETED: Usuario pulsa "Eliminar" o expira TTL 24h
    FAILED --> DELETED: Usuario limpia o expira TTL 24h
```

---

## 🔍 Estados reales verificados en C2PA y AI Detection

### 🔏 Estados de Content Credentials (C2PA)
- ✅ `VERIFIED CREDENTIALS` — Manifiesto presente, firma válida y cadena de confianza verificada con trust anchors.
- ⚠️ `UNTRUSTED SIGNER` — Firma criptográficamente válida, pero el certificado no pertenece a una lista de confianza configurada.
- 🟡 `CREDENTIALS FOUND — VALIDATION INCOMPLETE` — Manifiesto presente con validación parcial.
- ❌ `INVALID CREDENTIALS` — Manifiesto alterado o firma inválida (detectado en pruebas con imagen manipulada).
- ⚪ `NO CREDENTIALS FOUND` — Sin manifiesto C2PA (muy común en fotos reales sin cámara compatible o redes sociales).
- 🚫 `UNSUPPORTED / ERROR` — Error de lectura o formato no compatible.

### 🤖 Estados del detector experimental de IA
- 🔬 `COMPLETED` — Inferencia real ejecutada en Hugging Face tras consentimiento del usuario.
- ⏭️ `AI_DETECTION_SKIPPED_BY_USER` — Consentimiento desmarcado (comportamiento por defecto).
- ⚙️ `AI_DETECTION_NOT_CONFIGURED` — Sin `HF_TOKEN` configurado en el backend.
- ⚠️ `AI_DETECTION_UNAVAILABLE` — Error de red, timeout o cuota del proveedor (nunca devuelve datos simulados).

---

## 📁 Estructura del repositorio

```text
.
├── backend/
│   ├── app/
│   │   ├── api/routes.py               # Endpoints FastAPI + autenticación por token
│   │   ├── core/                       # Configuración, logging JSON, HMAC y hashing
│   │   ├── schemas/analysis.py         # Contratos Pydantic v2
│   │   ├── services/                   # validation, metadata, c2pa_verifier, integrity, ai_detector, trust_report
│   │   ├── workers/analysis_worker.py  # Pipeline asíncrono + handler Lambda SQS
│   │   └── main.py                     # FastAPI + handler Mangum
│   ├── tests/                          # Suite Pytest (33 pruebas) + fixtures oficiales C2PA
│   └── Dockerfile.worker               # Contenedor Lambda multi-stage con c2patool v0.29.1
├── frontend/
│   ├── app/                            # Next.js 15 App Router (layout, page, globals)
│   ├── components/                     # StatusBadge, SiteFooter global
│   ├── features/                       # uploader, metadata, c2pa, ai-detection, trust-report (con ForensicVisualMetrics)
│   ├── lib/                            # i18n EN/ES, PreferencesProvider (tema + idioma), formato
│   ├── hooks/useAnalysis.ts            # Subida prefirmada + polling real al backend
│   └── e2e/forensics.spec.ts           # Suite Playwright E2E + responsive (375px–1920px)
├── infrastructure/
│   ├── template.yaml                   # AWS SAM IaC (S3, SQS+DLQ, DynamoDB, API & Worker Lambdas)
│   └── parameters/staging.json
├── docs/
│   ├── ARCHITECTURE.md                 # Arquitectura detallada
│   ├── MODEL_EVALUATION.md             # Benchmark real de modelos Hugging Face
│   ├── API.md                          # Contrato HTTP v1
│   ├── SECURITY.md                     # Controles de seguridad y hardening
│   ├── PRIVACY.md                      # Privacidad, redacción y retención
│   └── DEPLOYMENT.md                   # Guía de despliegue en AWS SAM y Amplify
├── .github/workflows/ci.yml            # CI en GitHub Actions (backend + frontend)
└── README.md
```

---

## 🚀 Instalación y ejecución local

### 📋 Requisitos previos
- **Python 3.10+** (recomendado 3.12 para paridad con AWS Lambda)
- **Node.js 20+** (probado en Node 24)
- **`c2patool v0.29.1`**:
  ```bash
  cargo install c2patool --version 0.29.1 --locked
  ```

### 1️⃣ Configurar variables de entorno
```bash
cp .env.example .env
# Opcional: define HF_TOKEN en .env para habilitar inferencia real en Hugging Face
```

### 2️⃣ Levantar el backend (modo asíncrono local)
```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
uvicorn app.main:app --reload --port 8000
```
- 📘 OpenAPI Docs: `http://localhost:8000/docs`
- 🩺 Healthcheck: `http://localhost:8000/health`

### 3️⃣ Levantar el frontend
```bash
cd frontend
npm install
npm run dev
```
Abre `http://localhost:3000` en tu navegador.

---

## 🧪 Ejecutar pruebas

### 🐍 Backend (Pytest + Ruff)
```bash
cd backend
.venv/bin/pytest -v
.venv/bin/ruff check app tests
```

### 🌐 Frontend (TypeScript + Build + Playwright E2E)
```bash
cd frontend
npm run typecheck
npm run build
npx playwright install chromium
E2E_BASE_URL=http://localhost:3000 npx playwright test
```

---

## 📚 Documentación técnica
- 🏗️ [Arquitectura](docs/ARCHITECTURE.md)
- 🤖 [Evaluación y benchmark real de modelos](docs/MODEL_EVALUATION.md)
- 🔌 [Contrato de API](docs/API.md)
- 🛡️ [Seguridad](docs/SECURITY.md)
- 🔒 [Privacidad y retención](docs/PRIVACY.md)
- ☁️ [Guía de despliegue AWS SAM y Amplify](docs/DEPLOYMENT.md)

---

## ⚠️ Limitaciones conocidas
- **Alcance actual**: solo imágenes estáticas (**JPEG, PNG, WebP** hasta 10 MiB / 40 MP). Video y audio no están incluidos en esta versión.
- **Lista de confianza C2PA**: sin `C2PA_TRUST_ANCHORS_PATH` configurado, los certificados de prueba o personalizados se muestran correctamente como `UNTRUSTED SIGNER`.
- **Detector de IA**: las puntuaciones son salidas relativas del clasificador sobre su distribución de entrenamiento, nunca una garantía universal de origen humano o sintético.

---

<p align="center">
  <strong>© 2026 REAL OR NOT? · Desarrollado por Orli Dun</strong>
</p>
