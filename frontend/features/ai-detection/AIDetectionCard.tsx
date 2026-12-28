"use client";

import React from "react";
import { Cpu } from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/components/StatusBadge";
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

function aiLabel(status: AIDetectionStatus): string {
  switch (status) {
    case "COMPLETED":
      return "Inference completed";
    case "AI_DETECTION_SKIPPED_BY_USER":
      return "Skipped (no consent)";
    case "AI_DETECTION_NOT_CONFIGURED":
      return "Not configured";
    case "AI_DETECTION_UNAVAILABLE":
      return "Provider unavailable";
  }
}

export function AIDetectionCard({ ai }: AIDetectionCardProps) {
  return (
    <section
      aria-label="Experimental AI-Generated Image Detection"
      className="rounded-2xl border border-navy/15 bg-white p-6 shadow-sm flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream border border-navy/10 text-navy">
              <Cpu className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted">
                Module 04 · Experimental Signal
              </p>
              <h3 className="font-serif text-xl font-medium text-navy">
                AI Detection
              </h3>
            </div>
          </div>
          <StatusBadge
            label={aiLabel(ai.status)}
            tone={aiTone(ai.status)}
            tooltip="Real Hugging Face Inference Providers classification — never a universal probability."
          />
        </div>

        <p className="mt-4 text-sm font-medium text-navy">{ai.signal_description}</p>

        {ai.error_reason ? (
          <p className="mt-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-950">
            {ai.error_reason}
          </p>
        ) : null}

        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-cream-soft border border-navy/10 p-4 text-xs">
          <div>
            <dt className="font-mono uppercase text-navy-muted">Model</dt>
            <dd className="mt-0.5 font-mono font-medium text-navy break-all">
              {ai.model_id || "Not configured"}
            </dd>
          </div>
          <div>
            <dt className="font-mono uppercase text-navy-muted">Version / Provider</dt>
            <dd className="mt-0.5 font-mono font-medium text-navy">
              {ai.model_version || "—"} · {ai.inference_provider || "—"}
            </dd>
          </div>
          <div>
            <dt className="font-mono uppercase text-navy-muted">Predicted Class</dt>
            <dd className="mt-0.5 font-mono font-semibold text-navy">
              {ai.predicted_class || "—"}
            </dd>
          </div>
          <div>
            <dt className="font-mono uppercase text-navy-muted">Raw Model Score</dt>
            <dd className="mt-0.5 font-mono font-semibold text-navy">
              {typeof ai.raw_model_score === "number"
                ? ai.raw_model_score.toFixed(4)
                : "—"}
            </dd>
          </div>
        </dl>

        {ai.all_scores.length > 0 ? (
          <div className="mt-4 space-y-2">
            <h4 className="font-mono text-[11px] uppercase tracking-wider text-navy-muted">
              Raw Classifier Outputs (not authenticity probabilities)
            </h4>
            {ai.all_scores.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between font-mono text-xs text-navy">
                  <span>{item.label}</span>
                  <span>{item.score.toFixed(4)}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-navy/10 overflow-hidden">
                  <div
                    className="h-full bg-navy/70"
                    style={{ width: `${Math.min(100, Math.round(item.score * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        ) : null}
      </div>

      {ai.limitations.length > 0 ? (
        <div className="mt-4 pt-3 border-t border-navy/10">
          <p className="font-mono text-[11px] uppercase tracking-wider text-navy-muted font-semibold">
            Model Limitations
          </p>
          <ul className="mt-1.5 space-y-1 text-xs text-navy-muted list-disc pl-4">
            {ai.limitations.slice(0, 3).map((lim, i) => (
              <li key={i}>{lim}</li>
            ))}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
