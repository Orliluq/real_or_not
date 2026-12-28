"use client";

import React from "react";
import { Activity, Cpu, FileSearch, Fingerprint, Shield, ShieldCheck } from "lucide-react";
import { usePreferences } from "@/lib/preferences";
import type { AnalysisStage } from "@/types/analysis";

interface LabOverviewPanelProps {
  phase: "idle" | "uploading" | "analyzing" | "done" | "error";
  stages: AnalysisStage[];
}

const MODULE_ICONS = [FileSearch, Shield, Fingerprint, Cpu, ShieldCheck] as const;

export function LabOverviewPanel({ phase, stages }: LabOverviewPanelProps) {
  const { t } = usePreferences();
  const ov = t.labOverview;

  const completedStages = stages.filter(
    (s) => s.status === "completed" || s.status === "skipped"
  ).length;
  const isBusy = phase === "uploading" || phase === "analyzing";
  const ringProgress = isBusy && stages.length > 0 ? completedStages / stages.length : 1;
  const ringRadius = 26;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - ringProgress);

  return (
    <aside
      data-testid="lab-overview-panel"
      aria-label={ov.sectionAria}
      className="rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-white/95 dark:bg-[#111C2E]/95 p-5 sm:p-6 shadow-sm space-y-5 transition-colors"
    >
      {/* Header + SVG Ring */}
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1 min-w-0">
          <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {ov.eyebrow}
          </p>
          <h2 className="font-serif text-xl sm:text-2xl font-medium text-navy dark:text-slate-100 leading-tight">
            {ov.title}
          </h2>
          <p className="text-xs leading-relaxed text-navy-muted dark:text-slate-400">
            {ov.subtitle}
          </p>
        </div>

        <div className="relative h-16 w-16 shrink-0 flex items-center justify-center">
          <svg
            className="h-16 w-16 -rotate-90"
            viewBox="0 0 64 64"
            role="img"
            aria-label={ov.pipelineHeading}
          >
            <circle
              cx="32"
              cy="32"
              r={ringRadius}
              fill="none"
              strokeWidth="6"
              className="stroke-navy/10 dark:stroke-slate-800"
            />
            <circle
              cx="32"
              cy="32"
              r={ringRadius}
              fill="none"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringOffset}
              className={`transition-all duration-500 ${
                isBusy
                  ? "stroke-coral-deep dark:stroke-coral"
                  : "stroke-turquoise-deep dark:stroke-turquoise"
              }`}
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="font-mono text-sm font-bold text-navy dark:text-slate-100 leading-none">
              {isBusy ? `${completedStages}/${stages.length}` : "5/5"}
            </span>
          </div>
        </div>
      </div>

      {/* 5-Layer Pipeline Breakdown */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-navy-muted dark:text-slate-400">
          <Activity className="h-3.5 w-3.5 text-turquoise-deep dark:text-turquoise" aria-hidden="true" />
          <span>{ov.pipelineHeading}</span>
        </div>

        <ol className="space-y-2">
          {ov.modules.map((mod, idx) => {
            const Icon = MODULE_ICONS[idx];
            const isOptIn = idx === 3;
            return (
              <li
                key={mod.code}
                className="flex items-center justify-between gap-3 rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/80 dark:bg-[#17253B] px-3 py-2.5"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-white dark:bg-slate-800 border border-navy/10 dark:border-slate-700 text-navy dark:text-turquoise">
                    <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-mono text-xs font-semibold text-navy dark:text-slate-100 truncate">
                      {mod.code} · {mod.name}
                    </p>
                    <p className="text-[11px] text-navy-muted dark:text-slate-400 truncate">
                      {mod.detail}
                    </p>
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded-full border px-2 py-0.5 font-mono text-[10px] font-semibold ${
                    isOptIn
                      ? "border-amber-400/50 bg-amber-50 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200 dark:border-amber-400/40"
                      : "border-turquoise-deep/35 bg-turquoise/15 text-navy dark:bg-turquoise/15 dark:text-turquoise dark:border-turquoise/40"
                  }`}
                >
                  {isOptIn ? ov.statusOptIn : isBusy ? ov.statusRunning : ov.statusReady}
                </span>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Technical Guardrails & Capacity Telemetry */}
      <div className="space-y-2.5 pt-2 border-t border-navy/10 dark:border-slate-800">
        <p className="font-mono text-[11px] uppercase tracking-wider text-navy-muted dark:text-slate-400">
          {ov.limitsHeading}
        </p>
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B] p-3">
            <p className="font-mono text-[10px] uppercase text-navy-muted dark:text-slate-400">
              {ov.maxSizeLabel}
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-navy dark:text-slate-100">
              {ov.maxSizeValue}
            </p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
              <div className="h-full w-full rounded-full bg-turquoise-deep dark:bg-turquoise" />
            </div>
          </div>

          <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B] p-3">
            <p className="font-mono text-[10px] uppercase text-navy-muted dark:text-slate-400">
              {ov.maxPixelsLabel}
            </p>
            <p className="mt-1 font-mono text-sm font-bold text-navy dark:text-slate-100">
              {ov.maxPixelsValue}
            </p>
            <div className="mt-1.5 h-1.5 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
              <div className="h-full w-4/5 rounded-full bg-sky-600 dark:bg-sky-400" />
            </div>
          </div>

          <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B] p-3">
            <p className="font-mono text-[10px] uppercase text-navy-muted dark:text-slate-400">
              {ov.formatsLabel}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-navy dark:text-slate-100">
              {ov.formatsValue}
            </p>
          </div>

          <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B] p-3">
            <p className="font-mono text-[10px] uppercase text-navy-muted dark:text-slate-400">
              {ov.retentionLabel}
            </p>
            <p className="mt-1 font-mono text-xs font-semibold text-navy dark:text-slate-100">
              {ov.retentionValue}
            </p>
          </div>
        </div>
      </div>

      <p className="pt-2 border-t border-navy/10 dark:border-slate-800 font-mono text-[11px] text-navy-muted dark:text-slate-400">
        {ov.principleNote}
      </p>
    </aside>
  );
}
