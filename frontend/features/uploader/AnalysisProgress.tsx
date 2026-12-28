"use client";

import React from "react";
import { CheckCircle2, Circle, Loader2, MinusCircle, XCircle } from "lucide-react";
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
  return (
    <section
      aria-label="Analysis progress"
      aria-live="polite"
      className="rounded-2xl border border-navy/15 bg-white p-6 sm:p-8 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy/10 pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-turquoise-deep font-semibold">
            Asynchronous Investigation Pipeline
          </p>
          <h2 className="mt-1 font-serif text-2xl font-medium text-navy">
            Examining {filename || "uploaded image"}
          </h2>
        </div>
        <span className="font-mono text-xs text-navy-muted bg-cream px-3 py-1 rounded-full border border-navy/10">
          Live backend state
        </span>
      </div>

      <ol className="mt-6 space-y-3">
        {stages.map((stage, idx) => {
          const isUploadInProgress =
            stage.key === "uploading" && stage.status === "in_progress";
          return (
            <li
              key={stage.key}
              className={`flex items-center justify-between gap-4 rounded-xl border px-4 py-3 text-sm transition-colors ${
                stage.status === "in_progress"
                  ? "border-turquoise-deep/50 bg-turquoise/10"
                  : stage.status === "completed"
                  ? "border-navy/10 bg-cream-soft/60"
                  : stage.status === "failed"
                  ? "border-coral-deep/40 bg-coral/10"
                  : "border-navy/10 bg-white opacity-75"
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="font-mono text-xs text-navy-muted w-5">
                  0{idx + 1}
                </span>
                {stage.status === "completed" ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-turquoise-deep"
                    aria-hidden="true"
                  />
                ) : stage.status === "in_progress" ? (
                  <Loader2
                    className="h-4 w-4 shrink-0 text-navy animate-spin"
                    aria-hidden="true"
                  />
                ) : stage.status === "skipped" ? (
                  <MinusCircle
                    className="h-4 w-4 shrink-0 text-navy-muted"
                    aria-hidden="true"
                  />
                ) : stage.status === "failed" ? (
                  <XCircle
                    className="h-4 w-4 shrink-0 text-coral-deep"
                    aria-hidden="true"
                  />
                ) : (
                  <Circle
                    className="h-4 w-4 shrink-0 text-navy/30"
                    aria-hidden="true"
                  />
                )}
                <span className="font-medium text-navy truncate">{stage.label}</span>
              </div>

              <span className="font-mono text-xs text-navy-muted shrink-0">
                {isUploadInProgress
                  ? `${uploadPercent}%`
                  : stage.detail || stage.status}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
