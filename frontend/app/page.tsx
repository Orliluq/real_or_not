"use client";

import React from "react";
import { AlertCircle, Microscope, RotateCcw } from "lucide-react";
import { AIDetectionCard } from "@/features/ai-detection/AIDetectionCard";
import { C2PACard } from "@/features/c2pa/C2PACard";
import { MetadataCard } from "@/features/metadata/MetadataCard";
import { IntegrityCard } from "@/features/trust-report/IntegrityCard";
import { TrustReportCard } from "@/features/trust-report/TrustReportCard";
import { AnalysisProgress } from "@/features/uploader/AnalysisProgress";
import { ImageUploader } from "@/features/uploader/ImageUploader";
import { useAnalysis } from "@/hooks/useAnalysis";

export default function HomePage() {
  const {
    phase,
    uploadPercent,
    localPreviewUrl,
    selectedFilename,
    record,
    stages,
    error,
    startAnalysis,
    clearAndDelete,
  } = useAnalysis();

  const report = record?.report ?? null;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Laboratory Bar */}
      <header className="border-b border-navy/10 bg-cream-soft/90 backdrop-blur-sm sticky top-0 z-20">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy text-cream-soft">
              <Microscope className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="font-mono text-sm font-bold tracking-wider text-navy">
              REAL OR NOT?
            </span>
          </div>
          <p className="hidden sm:block font-mono text-[11px] uppercase tracking-widest text-navy-muted">
            AI · Digital Forensics · Content Authenticity
          </p>
        </div>
      </header>

      <main className="flex-1 lab-grid-bg">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-10 sm:py-14 space-y-10">
          {/* Editorial Hero */}
          <section className="max-w-3xl space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-navy/15 bg-cream px-3.5 py-1 font-mono text-xs uppercase tracking-widest text-navy">
              <span className="h-2 w-2 rounded-full bg-turquoise-deep" aria-hidden="true" />
              <span>Don&apos;t just look. Investigate.</span>
            </div>

            <h1 className="font-serif text-4xl sm:text-6xl font-medium tracking-tight text-navy leading-[1.08]">
              REAL OR NOT?
            </h1>

            <p className="font-serif text-xl sm:text-2xl italic text-navy-muted">
              Can we trust what we see?
            </p>

            <p className="text-base sm:text-lg leading-relaxed text-navy/85 max-w-2xl">
              Every image tells a story. But how much of that story can we actually verify?
              Upload a static image to examine five independent technical signals: EXIF/XMP
              metadata, C2PA Content Credentials, SHA-256 file integrity, opt-in experimental
              AI detection, and an evidence-based Trust Report.
            </p>
          </section>

          {/* Upload / Active Investigation / Results */}
          {phase === "idle" || phase === "uploading" ? (
            <section className="max-w-3xl rounded-2xl border border-navy/15 bg-cream-soft/80 p-5 sm:p-7 shadow-sm">
              <ImageUploader
                disabled={phase === "uploading"}
                isUploading={phase === "uploading"}
                uploadPercent={uploadPercent}
                onAnalyze={startAnalysis}
              />
            </section>
          ) : null}

          {phase === "analyzing" ? (
            <div className="max-w-3xl">
              <AnalysisProgress
                stages={stages}
                filename={selectedFilename}
                uploadPercent={uploadPercent}
              />
            </div>
          ) : null}

          {phase === "error" ? (
            <section
              role="alert"
              className="max-w-3xl rounded-2xl border border-coral-deep/40 bg-white p-6 shadow-sm space-y-4"
            >
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="h-5 w-5 text-coral-deep shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div>
                  <h2 className="font-serif text-xl font-medium text-navy">
                    Analysis could not be completed
                  </h2>
                  <p className="mt-1 text-sm text-navy-muted">
                    {error || "An unexpected error occurred."}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={clearAndDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-cream-soft hover:bg-navy/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Try another image
              </button>
            </section>
          ) : null}

          {phase === "done" && report ? (
            <div className="space-y-6" data-testid="results-dashboard">
              <TrustReportCard
                report={report}
                localPreviewUrl={localPreviewUrl}
                filename={selectedFilename}
                sourceFileDeleted={Boolean(record?.source_file_deleted)}
                onAnalyzeAnother={clearAndDelete}
                onClearResults={clearAndDelete}
              />

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <C2PACard c2pa={report.provenance_report} />
                <MetadataCard metadata={report.metadata_report} />
                <IntegrityCard integrity={report.integrity_report} />
                <AIDetectionCard ai={report.ai_analysis} />
              </div>
            </div>
          ) : null}
        </div>
      </main>

      <footer className="border-t border-navy/10 bg-cream-soft">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-navy-muted">
          <p className="font-mono">
            REAL OR NOT? · Can we trust what we see? · Don&apos;t just look. Investigate.
          </p>
          <p>
            Static images (JPEG, PNG, WebP) · Transparent evidence, never absolute truth claims.
          </p>
        </div>
      </footer>
    </div>
  );
}
