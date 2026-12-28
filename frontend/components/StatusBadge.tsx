"use client";

import React from "react";
import { Info } from "lucide-react";

export type BadgeTone = "verified" | "warning" | "danger" | "neutral" | "info";

const TONE_CLASSES: Record<BadgeTone, string> = {
  verified: "bg-turquoise/20 text-navy border-turquoise-deep/40",
  warning: "bg-amber-100 text-amber-950 border-amber-400/60",
  danger: "bg-coral/20 text-navy border-coral-deep/50",
  neutral: "bg-cream text-navy-muted border-navy/15",
  info: "bg-navy/10 text-navy border-navy/25",
};

interface StatusBadgeProps {
  label: string;
  tone?: BadgeTone;
  tooltip?: string;
}

export function StatusBadge({ label, tone = "neutral", tooltip }: StatusBadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-mono text-xs font-semibold tracking-wide uppercase ${TONE_CLASSES[tone]}`}
      title={tooltip}
    >
      <span>{label}</span>
      {tooltip ? (
        <Info className="h-3.5 w-3.5 shrink-0 opacity-75" aria-hidden="true" />
      ) : null}
    </span>
  );
}
