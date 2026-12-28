"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, Lock, ShieldCheck, Upload } from "lucide-react";
import { formatBytes, validateFileClientSide } from "@/lib/format";

interface ImageUploaderProps {
  disabled?: boolean;
  uploadPercent?: number;
  isUploading?: boolean;
  onAnalyze: (file: File, aiConsent: boolean) => void;
}

export function ImageUploader({
  disabled = false,
  uploadPercent = 0,
  isUploading = false,
  onAnalyze,
}: ImageUploaderProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  // MUST default to unchecked (explicit opt-in consent)
  const [aiConsent, setAiConsent] = useState<boolean>(false);

  const handleCandidateFile = (file: File | undefined | null) => {
    if (!file) return;
    const err = validateFileClientSide(file);
    if (err) {
      setClientError(err);
      setSelectedFile(null);
      return;
    }
    setClientError(null);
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
    <form onSubmit={handleSubmit} className="space-y-5" aria-label="Image forensic upload form">
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-label="Drop an image file here or press Enter to browse files"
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
        className={`relative rounded-2xl border-2 border-dashed p-6 sm:p-10 text-center transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2 ${
          dragActive
            ? "border-turquoise-deep bg-turquoise/10"
            : "border-navy/25 bg-white hover:border-navy/50"
        } ${disabled ? "opacity-60 cursor-not-allowed" : ""}`}
      >
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => handleCandidateFile(e.target.files?.[0])}
          aria-label="Select image file"
        />

        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-cream border border-navy/10 text-navy">
          <Upload className="h-6 w-6" aria-hidden="true" />
        </div>

        <p className="mt-4 font-serif text-xl font-medium text-navy">
          {selectedFile ? selectedFile.name : "Drop a static image to investigate"}
        </p>

        <p className="mt-1.5 text-sm text-navy-muted">
          {selectedFile ? (
            <span className="font-mono text-xs bg-cream px-2.5 py-1 rounded-md border border-navy/10">
              {selectedFile.type || "image"} · {formatBytes(selectedFile.size)}
            </span>
          ) : (
            "Supported formats: JPEG, PNG, WebP · Maximum file size: 10 MiB"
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
            className="rounded-lg border border-navy/25 bg-cream-soft px-4 py-2 text-sm font-medium text-navy hover:bg-cream transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
          >
            {selectedFile ? "Choose a different file" : "Browse files"}
          </button>
        </div>

        <p className="mt-4 font-mono text-[11px] uppercase tracking-wider text-navy-muted/80">
          Binary signature validated server-side · SVG &amp; executables rejected
        </p>
      </div>

      {clientError ? (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-coral-deep/40 bg-coral/15 p-3.5 text-sm text-navy"
        >
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-coral-deep" aria-hidden="true" />
          <span>{clientError}</span>
        </div>
      ) : null}

      {/* Explicit, unchecked Hugging Face consent */}
      <div className="rounded-xl border border-navy/15 bg-white p-4">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            id="hf-consent-checkbox"
            type="checkbox"
            checked={aiConsent}
            disabled={disabled}
            onChange={(e) => setAiConsent(e.target.checked)}
            className="mt-1 h-4 w-4 rounded border-navy/40 text-navy focus:ring-coral"
          />
          <span className="text-sm leading-relaxed text-navy">
            <strong className="font-semibold">Optional external AI detection: </strong>
            I authorize sending this image to an external Hugging Face inference provider for
            experimental AI detection.
            <span className="block mt-1 text-xs text-navy-muted">
              Metadata extraction, C2PA Content Credentials verification, and SHA-256 integrity
              run locally on the backend regardless of this setting.
            </span>
          </span>
        </label>
      </div>

      {/* Privacy notice */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-cream/70 border border-navy/10 px-4 py-3 text-xs text-navy-muted">
        <div className="flex items-center gap-2">
          <Lock className="h-3.5 w-3.5 text-navy shrink-0" aria-hidden="true" />
          <span>
            Privacy by default: images are uploaded via short-lived presigned storage, deleted
            automatically after report generation, and previewed locally in your browser.
          </span>
        </div>
        <div className="flex items-center gap-1.5 font-mono text-[11px] text-navy">
          <ShieldCheck className="h-3.5 w-3.5 text-turquoise-deep" aria-hidden="true" />
          <span>No public image URLs</span>
        </div>
      </div>

      {/* Upload progress bar */}
      {isUploading ? (
        <div className="space-y-1.5" role="status" aria-live="polite">
          <div className="flex justify-between font-mono text-xs text-navy">
            <span>Uploading binary to temporary private storage…</span>
            <span>{uploadPercent}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-navy/10">
            <div
              className="h-full bg-turquoise-deep transition-all duration-150"
              style={{ width: `${uploadPercent}%` }}
            />
          </div>
        </div>
      ) : null}

      <button
        type="submit"
        disabled={!selectedFile || disabled}
        className="w-full rounded-xl bg-navy px-6 py-3.5 font-mono text-sm font-semibold uppercase tracking-widest text-cream-soft shadow-sm transition-all hover:bg-navy/90 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral focus-visible:ring-offset-2"
      >
        ANALYZE AN IMAGE
      </button>
    </form>
  );
}
