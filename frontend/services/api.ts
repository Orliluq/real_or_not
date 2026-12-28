import type {
  AnalysisRecordResponse,
  CreateAnalysisResponse,
  PresignUploadResponse,
} from "@/types/analysis";

const API_BASE = (
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8000"
).replace(/\/$/, "");

async function parseErrorDetail(resp: Response): Promise<string> {
  try {
    const data = await resp.json();
    if (typeof data?.detail === "string") return data.detail;
    if (Array.isArray(data?.detail) && data.detail[0]?.msg) {
      return String(data.detail[0].msg);
    }
  } catch {
    // fall through
  }
  return `Request failed with HTTP ${resp.status}.`;
}

export async function requestPresignedUpload(
  file: File
): Promise<PresignUploadResponse> {
  const resp = await fetch(`${API_BASE}/v1/uploads/presign`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      filename: file.name,
      mime_type: file.type || "application/octet-stream",
      file_size: file.size,
    }),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp));
  }
  return resp.json();
}

export function uploadToPresignedPost(
  presign: PresignUploadResponse,
  file: File,
  onProgress: (percent: number) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const formData = new FormData();
    Object.entries(presign.presigned_post.fields).forEach(([k, v]) => {
      formData.append(k, v);
    });
    formData.append("file", file);

    const xhr = new XMLHttpRequest();
    xhr.open("POST", presign.presigned_post.url, true);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        onProgress(Math.min(100, Math.round((event.loaded / event.total) * 100)));
      }
    };

    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress(100);
        resolve();
      } else {
        reject(new Error(`Upload failed with HTTP ${xhr.status}.`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading image to storage."));
    };

    xhr.send(formData);
  });
}

export async function createAnalysis(
  uploadId: string,
  uploadToken: string,
  aiConsent: boolean
): Promise<CreateAnalysisResponse> {
  const resp = await fetch(`${API_BASE}/v1/analyses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      upload_id: uploadId,
      upload_token: uploadToken,
      ai_consent: aiConsent,
    }),
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp));
  }
  return resp.json();
}

export async function fetchAnalysis(
  analysisId: string,
  accessToken: string
): Promise<AnalysisRecordResponse> {
  const resp = await fetch(`${API_BASE}/v1/analyses/${analysisId}`, {
    method: "GET",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    cache: "no-store",
  });
  if (!resp.ok) {
    throw new Error(await parseErrorDetail(resp));
  }
  return resp.json();
}

export async function deleteAnalysis(
  analysisId: string,
  accessToken: string
): Promise<void> {
  const resp = await fetch(`${API_BASE}/v1/analyses/${analysisId}`, {
    method: "DELETE",
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });
  if (!resp.ok && resp.status !== 404) {
    throw new Error(await parseErrorDetail(resp));
  }
}
