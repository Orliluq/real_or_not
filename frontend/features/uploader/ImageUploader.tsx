"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, Lock, ShieldCheck, Upload } from "lucide-react";
import { ALLOWED_MIME_TYPES, formatBytes, MAX_UPLOAD_BYTES } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";

interface ImageUploaderProps {
  disabled?: boolean;
  uploadPercent?: number;
  isUploading?: boolean;
  onAnalyze: (file: File, aiConsent: boolean) => void;
}

type UploadValidationError =
  | { kind: "svg" }
  | { kind: "unsupported"; mime: string }
  | { kind: "empty" }
  | { kind: "tooLarge"; sizeBytes: number };

export function ImageUploader({
  disabled = false,
  uploadPercent = 0,
  isUploading = false,
  onAnalyze,
}: ImageUploaderProps) {
  const { t } = usePreferences();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [validationError, setValidationError] = useState<UploadValidationError | null>(null);
  // MUST default to unchecked (explicit opt-in consent)
  const [aiConsent, setAiConsent] = useState<boolean>(false);

  const validateFile = (file: File): UploadValidationError | null => {
    const mime = file.type.toLowerCase();
    if (mime === "image/svg+xml" || file.name.toLowerCase().endsWith(".svg")) {
      return { kind: "svg" };
    }
    if (!ALLOWED_MIME_TYPES.has(mime)) {
      return { kind: "unsupported", mime: file.type };
    }
    if (file.size === 0) {
      return { kind: "empty" };
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return { kind: "tooLarge", sizeBytes: file.size };
    }
    return null;
  };

  const clientError =
    validationError === null
      ? null
      : validationError.kind === "svg"
      ? t.uploader.errSvg
      : validationError.kind === "unsupported"
      ? t.uploader.errUnsupported(validationError.mime)
      : validationError.kind === "empty"
      ? t.uploader.errEmpty
      : t.uploader.errTooLarge(formatBytes(validationError.sizeBytes));

  const handleCandidateFile = (file: File | undefined | null) => {
    if (!file) return;
    const err = validateFile(file);
    if (err) {
      setValidationError(err);
      setSelectedFile(null);
      return;
    }
    setValidationError(null);
    setSelectedFile(file);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (disabled) return;
    handleCandidateFile(e.dataTransfer.files?.[0]);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile || disabled) return;
    onAnalyze(selectedFile, aiConsent);
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5" aria-label={t.uploader.formAria}>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label={t.uploader.dropAria}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (!disabled && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          e.preventDefault();
          if (!disabled) setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={handleDrop}
        className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950 ${
          dragActive
            ? "border-turquoise-deep dark:border-turquoise bg-turquoise/10"
            : "border-navy/25 dark:border-slate-700 bg-white dark:bg-[#0F1828] hover:border-navy/50 dark:hover:border-turquoise/60"
        } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => handleCandidateFile(e.target.files?.[0])}
          aria-label={t.uploader.selectAria}
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-cream dark:bg-slate-800 border border-navy/10 dark:border-slate-700 text-navy dark:text-turquoise">
          <Upload className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="mt-4 font-serif text-xl font-medium text-navy dark:text-slate-100">
          {selectedFile ? selectedFile.name : t.uploader.dropTitle}
        </p>

        <p className="mt-1.5 text-sm text-navy-muted dark:text-slate-400">
          {selectedFile ? (
            <span className="font-mono text-xs bg-cream dark:bg-slate-800 px-2.5 py-1 rounded-md border border-navy/10 dark:border-slate-700 text-navy dark:text-slate-200">
              {selectedFile.type || "image"} · {formatBytes(selectedFile.size)}
            </span>
          ) : (
            t.uploader.supportedHint
          )}
        </p>

        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          <button
            type="button"
            disabled={disabled}
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="rounded-lg border border-navy/25 dark:border-slate-600 bg-cream-soft dark:bg-slate-800 px-4 py-2 text-sm font-medium text-navy dark:text-slate-100 hover:bg-cream dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
          >
            {selectedFile ? t.uploader.chooseDifferent : t.uploader.browseFiles}
          </button>
        </div>

        <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-navy-muted/80 dark:text-slate-500">
          {t.uploader.securityHint}
        </p>
      </div>

      {clientError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-coral-deep/40 dark:border-coral/40 bg-coral/15 dark:bg-coral/10 p-3.5 text-sm text-navy dark:text-coral"
        >
          <AlertCircle
            className="h-4 w-4 shrink-0 mt-0.5 text-coral-deep dark:text-coral"
            aria-hidden="true"
          />
          <span>{clientError}</span>
        </div>
      ) : null}

      {/* Explicit, unchecked Hugging Face consent */}
      <div className="rounded-xl border border-navy/15 dark:border-slate-700/80 bg-white dark:bg-[#0F1828] p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            id="hf-consent-checkbox"
            type="checkbox"
            checked={aiConsent}
            disabled={disabled}
            onChange={(e) => setAiConsent(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-navy/40 dark:border-slate-600 text-navy dark:text-turquoise focus:ring-coral"
          />
          <span className="text-sm leading-relaxed text-navy dark:text-slate-200">
            <strong className="font-semibold">{t.uploader.consentStrong}</strong>
            {t.uploader.consentBody}
            <span className="block mt-1 text-xs text-navy-muted dark:text-slate-400">
              {t.uploader.consentLocalNote}
            </span>
          </span>
        </label>
      </div>

      {/* Privacy notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream/70 dark:bg-[#17253B]/70 border border-navy/10 dark:border-slate-800 px-4 py-3 text-xs text-navy-muted dark:text-slate-300">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-navy dark:text-turquoise shrink-0" aria-hidden="true" />
          <span>{t.uploader.privacyNotice}</span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-navy dark:text-slate-200">
          <ShieldCheck
            className="h-3.5 w-3.5 text-turquoise-deep dark:text-turquoise"
            aria-hidden="true"
          />
          <span>{t.uploader.noPublicUrls}</span>
        </div>
      </div>

      {/* Upload progress bar */}
      {isUploading ? (
        <div className="space-y-1.5" role="status" aria-live="polite">
          <div className="flex justify-between font-mono text-xs text-navy dark:text-slate-200">
            <span>{t.uploader.uploadingBinary}</span>
            <span>{uploadPercent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-navy/10 dark:bg-slate-800">
            <div
              className="h-full bg-turquoise-deep dark:bg-turquoise transition-all duration-150"
              style={{ width: `${uploadPercent}%` }}
            />
          </div>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={!selectedFile || disabled}
        className="w-full rounded-xl bg-navy dark:bg-turquoise px-6 py-3.5 font-mono text-sm font-semibold uppercase tracking-widest text-cream-soft dark:text-slate-950 shadow-sm transition-all hover:bg-navy/90 dark:hover:bg-turquoise/90 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-950"
      >
        {t.uploader.analyzeCta}
      </button>
    </form>
  );
}
