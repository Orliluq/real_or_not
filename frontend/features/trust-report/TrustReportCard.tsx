"use client";

import React from "react";
import {
  AlertTriangle,
  Download,
  FileCheck2,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/components/StatusBadge";
import { formatBytes, formatTimestamp } from "@/lib/format";
import type { FinalAssessmentCategory, TrustReport } from "@/types/analysis";

interface TrustReportCardProps {
  report: TrustReport;
  localPreviewUrl: string | null;
  filename: string | null;
  sourceFileDeleted: boolean;
  onAnalyzeAnother: () => void;
  onClearResults: () => void;
}

function assessmentTone(cat: FinalAssessmentCategory): BadgeTone {
  switch (cat) {
    case "Evidence available":
      return "verified";
    case "Incomplete verification":
      return "warning";
    case "Conflicting signals":
      return "danger";
    case "Analysis unavailable":
      return "danger";
    default:
      return "neutral";
  }
}

export function TrustReportCard({
  report,
  localPreviewUrl,
  filename,
  sourceFileDeleted,
  onAnalyzeAnother,
  onClearResults,
}: TrustReportCardProps) {
  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(report, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `real-or-not-report-${report.file_overview.sha256_hex.slice(0, 12)}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section
      aria-label="Evidence-Based Trust Report"
      className="rounded-2xl border-2 border-navy/20 bg-white p-6 sm:p-8 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-navy/10 pb-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-coral-deep font-semibold">
            Module 05 · Unified Trust Report
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-navy">
            Evidence-Based Summary
          </h2>
        </div>
        <StatusBadge
          label={report.final_assessment_category}
          tone={assessmentTone(report.final_assessment_category)}
          tooltip="Deterministic assessment derived from backend evidence — never a fabricated 0–100 score."
        />
      </div>

      {/* File overview + local preview */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
        <div className="rounded-xl border border-navy/15 bg-cream-soft p-2.5">
          {localPreviewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={localPreviewUrl}
              alt={`Local preview of ${filename || "analyzed image"}`}
              className="aspect-square w-full rounded-lg object-contain bg-white"
            />
          ) : (
            <div className="aspect-square w-full rounded-lg bg-cream flex items-center justify-center text-xs text-navy-muted font-mono">
              Local preview unavailable
            </div>
          )}
          <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-wider text-navy-muted">
            Local browser preview only
          </p>
        </div>

        <div className="space-y-4">
          <p className="text-base leading-relaxed text-navy">
            {report.final_assessment_summary}
          </p>

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-cream-soft border border-navy/10 p-4 text-xs">
            <div>
              <dt className="font-mono uppercase text-navy-muted">Format</dt>
              <dd className="mt-0.5 font-semibold text-navy">
                {report.file_overview.file_format} ({report.file_overview.color_mode})
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted">Dimensions</dt>
              <dd className="mt-0.5 font-semibold text-navy">
                {report.file_overview.width} × {report.file_overview.height} px
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted">File Size</dt>
              <dd className="mt-0.5 font-semibold text-navy">
                {formatBytes(report.file_overview.file_size_bytes)}
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-2">
              <dt className="font-mono uppercase text-navy-muted">Analyzed At</dt>
              <dd className="mt-0.5 font-semibold text-navy">
                {formatTimestamp(report.file_overview.analysis_timestamp)}
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted">Source Cleanup</dt>
              <dd className="mt-0.5 font-semibold text-turquoise-deep">
                {sourceFileDeleted ? "Deleted from storage" : "Pending"}
              </dd>
            </div>
          </dl>

          {report.evidence_highlights.length > 0 ? (
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wider text-navy-muted font-semibold">
                Observed Technical Signals
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-navy">
                {report.evidence_highlights.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <FileCheck2
                      className="h-4 w-4 shrink-0 mt-0.5 text-turquoise-deep"
                      aria-hidden="true"
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {/* WHAT THIS RESULT DOES NOT PROVE */}
      <div className="mt-6 rounded-xl border border-coral-deep/30 bg-coral/10 p-5">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="h-4 w-4 text-coral-deep shrink-0"
            aria-hidden="true"
          />
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-navy">
            WHAT THIS RESULT DOES NOT PROVE
          </h3>
        </div>
        <ul className="mt-3 space-y-1.5 text-sm text-navy/90 list-disc pl-5">
          {report.what_this_result_does_not_prove.map((line, i) => (
            <li key={i}>{line}</li>
          ))}
        </ul>
      </div>

      {/* Actions */}
      <div className="mt-6 flex flex-wrap items-center gap-3 pt-4 border-t border-navy/10">
        <button
          type="button"
          onClick={handleDownloadJson}
          className="inline-flex items-center gap-2 rounded-xl bg-navy px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-cream-soft hover:bg-navy/90 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          Download JSON report
        </button>

        <button
          type="button"
          onClick={onAnalyzeAnother}
          className="inline-flex items-center gap-2 rounded-xl border border-navy/25 bg-cream-soft px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-navy hover:bg-cream transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          Analyze another image
        </button>

        <button
          type="button"
          onClick={onClearResults}
          className="inline-flex items-center gap-2 rounded-xl border border-coral-deep/40 bg-white px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-coral-deep hover:bg-coral/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          Clear &amp; delete results
        </button>
      </div>
    </section>
  );
}
