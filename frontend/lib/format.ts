export const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MiB

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      dateStyle: "medium",
      timeStyle: "medium",
    });
  } catch {
    return iso;
  }
}

export function validateFileClientSide(file: File): string | null {
  const mime = file.type.toLowerCase();
  if (mime === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
    return "SVG files are rejected for security reasons. Please upload a JPEG, PNG, or WebP image.";
  }
  if (!ALLOWED_MIME_TYPES.has(mime)) {
    return `Unsupported file type (${file.type || "unknown"}). Supported formats: JPEG, PNG, WebP.`;
  }
  if (file.size === 0) {
    return "The selected file is empty.";
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return `File size (${formatBytes(file.size)}) exceeds the 10 MiB limit.`;
  }
  return null;
}
