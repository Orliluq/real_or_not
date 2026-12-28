"use client";

import React from "react";
import { Cpu } from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/components/StatusBadge";
import {
  formatModelVersion,
  localizeAILimitation,
  localizeAISignalDescription,
} from "@/lib/localizeReport";
import { usePreferences } from "@/lib/preferences";
import type { AIDetectionResult, AIDetectionStatus } from "@/types/analysis";

interface AIDetectionCardProps {
  ai: AIDetectionResult;
}

function aiTone(status: AIDetectionStatus): BadgeTone {
  switch (status) {
    case "COMPLETED":
      return "info";
    case "AI_DETECTION_SKIPPED_BY_USER":
      return "neutral";
    default:
      return "warning";
  }
}

export function AIDetectionCard({ ai }: AIDetectionCardProps) {
  const { locale, t } = usePreferences();

  return (
    <section
      aria-label={t.ai.sectionAria}
      className="min-w-0 overflow-hidden rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-white dark:bg-[#111C2E] p-6 shadow-sm flex flex-col justify-between transition-colors"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream dark:bg-slate-800 border border-navy/10 dark:border-slate-700 text-navy dark:text-turquoise">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted dark:text-slate-400">
                {t.ai.eyebrow}
              </p>
              <h3 className="font-serif text-xl font-medium text-navy dark:text-slate-100">
                {t.ai.title}
              </h3>
            </div>
          </div>
          <StatusBadge
            label={t.ai.statuses[ai.status]}
            tone={aiTone(ai.status)}
            tooltip={t.ai.tooltip}
          />
        </div>

        <p className="mt-4 text-sm font-medium text-navy dark:text-slate-200">
          {localizeAISignalDescription(ai, locale)}
        </p>

        {ai.error_reason ? (
          <p className="mt-2 rounded-lg border border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-500/10 px-3 py-2 text-xs text-amber-950 dark:text-amber-200 break-words">
            {ai.error_reason}
          </p>
        ) : null}

        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-cream-soft dark:bg-[#17253B] border border-navy/10 dark:border-slate-800 p-4 text-xs">
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.ai.model}
            </dt>
            <dd className="mt-0.5 font-mono font-medium text-navy dark:text-slate-100 break-all">
              {ai.model_id || t.ai.notConfigured}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.ai.versionProvider}
            </dt>
            <dd
              data-testid="ai-version-provider"
              title={ai.model_version || undefined}
              className="mt-0.5 font-mono font-medium text-navy dark:text-slate-100 break-all"
            >
              {formatModelVersion(ai.model_version)} · {ai.inference_provider || "—"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.ai.predictedClass}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-navy dark:text-slate-100 break-words">
              {ai.predicted_class || "—"}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.ai.rawModelScore}
            </dt>
            <dd className="mt-0.5 font-mono font-semibold text-navy dark:text-slate-100">
              {typeof ai.raw_model_score === "number"
                ? ai.raw_model_score.toFixed(4)
                : "—"}
            </dd>
          </div>
        </dl>

        {ai.all_scores.length > 0 ? (
          <div className="mt-4 space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-navy-muted dark:text-slate-400">
              {t.ai.rawOutputsHeading}
            </h4>
            {ai.all_scores.map((item) => {
              const synth =
                item.label.toLowerCase().includes("ai") ||
                item.label.toLowerCase().includes("fake");
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between font-mono text-xs text-navy dark:text-slate-200">
                    <span>{item.label}</span>
                    <span>{item.score.toFixed(4)}</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        synth
                          ? "bg-coral-deep dark:bg-coral"
                          : "bg-turquoise-deep dark:bg-turquoise"
                      }`}
                      style={{ width: `${Math.min(100, Math.round(item.score * 100))}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {ai.limitations.length > 0 ? (
        <div className="mt-4 pt-3 border-t border-navy/10 dark:border-slate-800">
          <p className="font-mono text-[11px] uppercase tracking-wider text-navy-muted dark:text-slate-400 font-semibold">
            {t.ai.modelLimitations}
          </p>
          <ul className="mt-1.5 space-y-1 text-xs text-navy-muted dark:text-slate-400 list-disc pl-4">
            {ai.limitations.slice(0, 3).map((lim, i) => (
              <li key={i}>{localizeAILimitation(lim, locale)}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
