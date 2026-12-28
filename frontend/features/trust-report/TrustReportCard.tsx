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
import {
  localizeAssessmentSummary,
  localizeDoesNotProve,
  localizeEvidenceHighlight,
} from "@/lib/localizeReport";
import { usePreferences } from "@/lib/preferences";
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
  const { locale, t } = usePreferences();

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
      aria-label={t.trustReport.sectionAria}
      className="rounded-2xl border-2 border-navy/20 dark:border-slate-700 bg-white dark:bg-[#111C2E] p-6 sm:p-8 shadow-sm transition-colors"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-navy/10 dark:border-slate-800 pb-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-coral-deep dark:text-coral font-semibold">
            {t.trustReport.eyebrow}
          </p>
          <h2 className="mt-1 font-serif text-2xl sm:text-3xl font-medium text-navy dark:text-slate-100">
            {t.trustReport.title}
          </h2>
        </div>
        <StatusBadge
          label={
            t.trustReport.categories[report.final_assessment_category] ||
            report.final_assessment_category
          }
          tone={assessmentTone(report.final_assessment_category)}
          tooltip={t.trustReport.badgeTooltip}
        />
      </div>

      {/* File overview + local preview */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-[200px_1fr] gap-6 items-start">
        <div className="rounded-xl border border-navy/15 dark:border-slate-700 bg-cream-soft dark:bg-[#17253B] p-2.5">
          {localPreviewUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={localPreviewUrl}
              alt={
                locale === "es"
                  ? `Vista previa local de ${filename || "la imagen analizada"}`
                  : `Local preview of ${filename || "analyzed image"}`
              }
              className="aspect-square w-full rounded-lg object-contain bg-white dark:bg-[#0B1320]"
            />
          ) : (
            <div className="aspect-square w-full rounded-lg bg-cream dark:bg-slate-800 flex items-center justify-center text-xs text-navy-muted dark:text-slate-400 font-mono">
              {t.trustReport.localPreviewUnavailable}
            </div>
          )}
          <p className="mt-2 text-center font-mono text-[10px] uppercase tracking-wider text-navy-muted dark:text-slate-400">
            {t.trustReport.localPreviewCaption}
          </p>
        </div>

        <div className="space-y-4 min-w-0">
          <p className="text-base leading-relaxed text-navy dark:text-slate-200">
            {localizeAssessmentSummary(report, locale)}
          </p>

          <dl className="grid grid-cols-2 sm:grid-cols-3 gap-3 rounded-xl bg-cream-soft dark:bg-[#17253B] border border-navy/10 dark:border-slate-800 p-4 text-xs">
            <div>
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.trustReport.format}
              </dt>
              <dd className="mt-0.5 font-semibold text-navy dark:text-slate-100">
                {report.file_overview.file_format} ({report.file_overview.color_mode})
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.trustReport.dimensions}
              </dt>
              <dd className="mt-0.5 font-semibold text-navy dark:text-slate-100">
                {report.file_overview.width} × {report.file_overview.height} px
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.trustReport.fileSize}
              </dt>
              <dd className="mt-0.5 font-semibold text-navy dark:text-slate-100">
                {formatBytes(report.file_overview.file_size_bytes)}
              </dd>
            </div>
            <div className="col-span-2 sm:col-span-2">
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.trustReport.analyzedAt}
              </dt>
              <dd className="mt-0.5 font-semibold text-navy dark:text-slate-100">
                {formatTimestamp(report.file_overview.analysis_timestamp)}
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.trustReport.sourceCleanup}
              </dt>
              <dd className="mt-0.5 font-semibold text-turquoise-deep dark:text-turquoise">
                {sourceFileDeleted
                  ? t.trustReport.deletedFromStorage
                  : t.trustReport.pending}
              </dd>
            </div>
          </dl>

          {report.evidence_highlights.length > 0 ? (
            <div>
              <h3 className="font-mono text-xs uppercase tracking-wider text-navy-muted dark:text-slate-400 font-semibold">
                {t.trustReport.observedSignals}
              </h3>
              <ul className="mt-2 space-y-1.5 text-sm text-navy dark:text-slate-200">
                {report.evidence_highlights.map((item, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <FileCheck2
                      className="h-4 w-4 shrink-0 mt-0.5 text-turquoise-deep dark:text-turquoise"
                      aria-hidden="true"
                    />
                    <span className="break-words min-w-0">
                      {localizeEvidenceHighlight(item, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {/* WHAT THIS RESULT DOES NOT PROVE */}
      <div className="mt-6 rounded-xl border border-coral-deep/30 dark:border-coral/35 bg-coral/10 dark:bg-coral/10 p-5">
        <div className="flex items-center gap-2">
          <AlertTriangle
            className="h-4 w-4 text-coral-deep dark:text-coral shrink-0"
            aria-hidden="true"
          />
          <h3 className="font-mono text-xs font-bold uppercase tracking-widest text-navy dark:text-slate-100">
            {t.trustReport.doesNotProveTitle}
          </h3>
        </div>
        <ul className="mt-3 space-y-1.5 text-sm text-navy/90 dark:text-slate-200 list-disc pl-5">
          {report.what_this_result_does_not_prove.map((line, i) => (
            <li key={i}>{localizeDoesNotProve(line, locale)}</li>
          ))}
        </ul>
      </div>

      {/* Actions */}
      <div className="mt-6 flex flex-wrap items-center gap-3 pt-4 border-t border-navy/10 dark:border-slate-800">
        <button
          type="button"
          onClick={handleDownloadJson}
          className="inline-flex items-center gap-2 rounded-xl bg-navy dark:bg-turquoise px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-cream-soft dark:text-slate-950 hover:bg-navy/90 dark:hover:bg-turquoise/90 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        >
          <Download className="h-4 w-4" aria-hidden="true" />
          {t.trustReport.downloadJson}
        </button>

        <button
          type="button"
          onClick={onAnalyzeAnother}
          className="inline-flex items-center gap-2 rounded-xl border border-navy/25 dark:border-slate-600 bg-cream-soft dark:bg-slate-800 px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-navy dark:text-slate-100 hover:bg-cream dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
          {t.trustReport.analyzeAnother}
        </button>

        <button
          type="button"
          onClick={onClearResults}
          className="inline-flex items-center gap-2 rounded-xl border border-coral-deep/40 dark:border-coral/50 bg-white dark:bg-[#111C2E] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-coral-deep dark:text-coral hover:bg-coral/10 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {t.trustReport.clearResults}
        </button>
      </div>
    </section>
  );
}
