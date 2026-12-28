"use client";

import React from "react";
import { CheckCircle2, Circle, Loader2, MinusCircle, XCircle } from "lucide-react";
import { localizeStageStatus } from "@/lib/localizeReport";
import { usePreferences } from "@/lib/preferences";
import type { AnalysisStage } from "@/types/analysis";

interface AnalysisProgressProps {
  stages: AnalysisStage[];
  filename: string | null;
  uploadPercent: number;
}

export function AnalysisProgress({
  stages,
  filename,
  uploadPercent,
}: AnalysisProgressProps) {
  const { locale, t } = usePreferences();
  const completedCount = stages.filter(
    (s) => s.status === "completed" || s.status === "skipped"
  ).length;
  const overallPct =
    stages.length > 0 ? Math.round((completedCount / stages.length) * 100) : 0;

  return (
    <section
      aria-label={t.progress.sectionAria}
      aria-live="polite"
      className="rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-white dark:bg-[#111C2E] p-6 sm:p-8 shadow-sm transition-colors"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy/10 dark:border-slate-800 pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-turquoise-deep dark:text-turquoise font-semibold">
            {t.progress.eyebrow}
          </p>
          <h2 className="mt-1 font-serif text-2xl font-medium text-navy dark:text-slate-100">
            {t.progress.examining(filename || t.progress.defaultFilename)}
          </h2>
        </div>
        <span className="font-mono text-xs text-navy-muted dark:text-slate-300 bg-cream dark:bg-slate-800 px-3 py-1 rounded-full border border-navy/10 dark:border-slate-700">
          {t.progress.liveState} · {overallPct}%
        </span>
      </div>

      {/* Overall visual pipeline progress bar */}
      <div className="mt-4 h-2 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
        <div
          className="h-full rounded-full bg-turquoise-deep dark:bg-turquoise transition-all duration-300"
          style={{ width: `${Math.max(6, overallPct)}%` }}
        />
      </div>

      <ol className="mt-5 space-y-3">
        {stages.map((stage, idx) => {
          const isUploadInProgress =
            stage.key === "uploading" && stage.status === "in_progress";
          const label = t.progress.stageLabels[stage.key] || stage.label;
          return (
            <li
              key={stage.key}
              className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm transition-colors ${
                stage.status === "in_progress"
                  ? "border-turquoise-deep/50 dark:border-turquoise/60 bg-turquoise/10"
                  : stage.status === "completed"
                  ? "border-navy/10 dark:border-slate-800 bg-cream-soft/60 dark:bg-[#17253B]/70"
                  : stage.status === "failed"
                  ? "border-coral-deep/40 dark:border-coral/40 bg-coral/10"
                  : "border-navy/10 dark:border-slate-800 bg-white dark:bg-[#0F1828] opacity-75"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-xs text-navy-muted dark:text-slate-400 w-5">
                  0{idx + 1}
                </span>
                {stage.status === "completed" ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-turquoise-deep dark:text-turquoise"
                    aria-hidden="true"
                  />
                ) : stage.status === "in_progress" ? (
                  <Loader2
                    className="h-4 w-4 shrink-0 text-navy dark:text-turquoise animate-spin"
                    aria-hidden="true"
                  />
                ) : stage.status === "skipped" ? (
                  <MinusCircle
                    className="h-4 w-4 shrink-0 text-navy-muted dark:text-slate-400"
                    aria-hidden="true"
                  />
                ) : stage.status === "failed" ? (
                  <XCircle
                    className="h-4 w-4 shrink-0 text-coral-deep dark:text-coral"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="h-4 w-4 shrink-0 text-navy/30 dark:text-slate-600"
                    aria-hidden="true"
                  />
                )}
                <span className="font-medium text-navy dark:text-slate-100 truncate">
                  {label}
                </span>
              </div>

              <span className="font-mono text-xs text-navy-muted dark:text-slate-400 shrink-0">
                {isUploadInProgress
                  ? `${uploadPercent}%`
                  : localizeStageStatus(stage.status, stage.detail, locale)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
