"use client";

import React from "react";
import { Activity, BarChart3, Cpu, Layers, Maximize2 } from "lucide-react";
import { formatBytes, MAX_UPLOAD_BYTES } from "@/lib/format";
import { usePreferences } from "@/lib/preferences";
import type { TrustReport } from "@/types/analysis";

interface ForensicVisualMetricsProps {
  report: TrustReport;
}

const MAX_PIXELS = 40_000_000;

function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const tmp = y;
    y = x % y;
    x = tmp;
  }
  return x || 1;
}

function formatAspectRatio(w: number, h: number): string {
  if (w <= 0 || h <= 0) return "—";
  const d = gcd(w, h);
  const rw = Math.round(w / d);
  const rh = Math.round(h / d);
  if (rw > 25 || rh > 25) {
    return `${(w / h).toFixed(2)}:1`;
  }
  return `${rw}:${rh}`;
}

type LayerTone = "verified" | "active" | "partial" | "warning" | "skipped";

const LAYER_BAR_STYLES: Record<LayerTone, { bar: string; dot: string; width: string }> = {
  verified: {
    bar: "bg-turquoise-deep dark:bg-turquoise",
    dot: "bg-turquoise-deep dark:bg-turquoise",
    width: "100%",
  },
  active: {
    bar: "bg-sky-600 dark:bg-sky-400",
    dot: "bg-sky-600 dark:bg-sky-400",
    width: "80%",
  },
  partial: {
    bar: "bg-amber-500 dark:bg-amber-400",
    dot: "bg-amber-500 dark:bg-amber-400",
    width: "55%",
  },
  warning: {
    bar: "bg-coral-deep dark:bg-coral",
    dot: "bg-coral-deep dark:bg-coral",
    width: "100%",
  },
  skipped: {
    bar: "bg-navy/20 dark:bg-slate-700",
    dot: "bg-navy/30 dark:bg-slate-600",
    width: "20%",
  },
};

export function ForensicVisualMetrics({ report }: ForensicVisualMetricsProps) {
  const { t } = usePreferences();
  const { file_overview, metadata_report, provenance_report, ai_analysis } = report;

  // 1. 5-layer coverage model (strictly reflects technical signals, never a truth percentage)
  const metadataTone: LayerTone =
    metadata_report.metadata_status === "present"
      ? "active"
      : metadata_report.metadata_status === "minimal" ||
        metadata_report.metadata_status === "likely_stripped"
      ? "partial"
      : "skipped";

  const c2paTone: LayerTone =
    provenance_report.status === "VERIFIED CREDENTIALS"
      ? "verified"
      : provenance_report.status === "UNTRUSTED SIGNER" ||
        provenance_report.status === "CREDENTIALS FOUND — VALIDATION INCOMPLETE"
      ? "partial"
      : provenance_report.status === "INVALID CREDENTIALS" ||
        provenance_report.status === "UNSUPPORTED / ERROR"
      ? "warning"
      : "skipped";

  const aiTone: LayerTone =
    ai_analysis.status === "COMPLETED"
      ? "active"
      : ai_analysis.status === "AI_DETECTION_SKIPPED_BY_USER"
      ? "skipped"
      : "partial";

  const layers: Array<{
    key: string;
    label: string;
    tone: LayerTone;
    statusText: string;
    hasEvidence: boolean;
  }> = [
    {
      key: "binary",
      label: t.visuals.layerBinary,
      tone: "verified",
      statusText: `${file_overview.file_format} · ${t.visuals.statusVerified}`,
      hasEvidence: true,
    },
    {
      key: "metadata",
      label: t.visuals.layerMetadata,
      tone: metadataTone,
      statusText:
        t.metadata.statuses[metadata_report.metadata_status] || metadata_report.metadata_status,
      hasEvidence: metadata_report.metadata_status !== "unavailable",
    },
    {
      key: "c2pa",
      label: t.visuals.layerC2pa,
      tone: c2paTone,
      statusText:
        provenance_report.status === "NO CREDENTIALS FOUND"
          ? t.visuals.statusSkipped
          : provenance_report.status === "VERIFIED CREDENTIALS"
          ? t.visuals.statusVerified
          : provenance_report.status === "INVALID CREDENTIALS" ||
            provenance_report.status === "UNSUPPORTED / ERROR"
          ? t.visuals.statusWarning
          : t.visuals.statusPartial,
      hasEvidence:
        provenance_report.status !== "NO CREDENTIALS FOUND" &&
        provenance_report.status !== "UNSUPPORTED / ERROR",
    },
    {
      key: "integrity",
      label: t.visuals.layerIntegrity,
      tone: "verified",
      statusText: `SHA-256 · ${t.visuals.statusVerified}`,
      hasEvidence: true,
    },
    {
      key: "ai",
      label: t.visuals.layerAi,
      tone: aiTone,
      statusText: t.ai.statuses[ai_analysis.status],
      hasEvidence: ai_analysis.status === "COMPLETED",
    },
  ];

  const activeLayersCount = layers.filter((l) => l.hasEvidence).length;
  const ringRadius = 34;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - activeLayersCount / 5);

  // 2. Binary & resolution telemetry
  const sizePct = Math.min(100, (file_overview.file_size_bytes / MAX_UPLOAD_BYTES) * 100);
  const pixelCount = file_overview.width * file_overview.height;
  const megapixels = pixelCount / 1_000_000;
  const pixelPct = Math.min(100, (pixelCount / MAX_PIXELS) * 100);

  // Aspect-ratio scaled box inside 96x64 SVG canvas
  const maxBoxW = 78;
  const maxBoxH = 48;
  const aspect =
    file_overview.width > 0 && file_overview.height > 0
      ? file_overview.width / file_overview.height
      : 1;
  const boxW = aspect >= maxBoxW / maxBoxH ? maxBoxW : Math.max(16, maxBoxH * aspect);
  const boxH = aspect >= maxBoxW / maxBoxH ? Math.max(16, maxBoxW / aspect) : maxBoxH;

  // 3. Metadata & privacy bar chart
  const exifCount = Object.keys(metadata_report.exif).filter(
    (k) => !k.startsWith("Container:")
  ).length;
  const xmpCount = Object.keys(metadata_report.xmp).length;
  const iptcCount =
    typeof metadata_report.iptc.photoshop_resource_blocks === "number"
      ? metadata_report.iptc.photoshop_resource_blocks
      : Object.keys(metadata_report.iptc).length;
  const tsCount = Object.keys(metadata_report.timestamps).length;
  const redactedCount =
    (metadata_report.privacy_indicators.gps_coordinates_redacted ? 1 : 0) +
    (metadata_report.privacy_indicators.device_serial_redacted ? 1 : 0);

  const metaBars = [
    { label: t.visuals.exifTags, value: exifCount, color: "bg-navy dark:bg-sky-400" },
    { label: t.visuals.xmpFields, value: xmpCount, color: "bg-turquoise-deep dark:bg-turquoise" },
    { label: t.visuals.iptcBlocks, value: iptcCount, color: "bg-sky-600 dark:bg-indigo-400" },
    { label: t.visuals.timestamps, value: tsCount, color: "bg-amber-500 dark:bg-amber-400" },
    {
      label: t.visuals.privacyRedactions,
      value: redactedCount,
      color: "bg-coral-deep dark:bg-coral",
    },
  ];
  const maxMetaCount = Math.max(1, ...metaBars.map((b) => b.value));

  // 4. AI classifier visual gauge
  const topScore =
    ai_analysis.status === "COMPLETED" && typeof ai_analysis.raw_model_score === "number"
      ? Math.max(0, Math.min(1, ai_analysis.raw_model_score))
      : null;
  const isSyntheticTop =
    (ai_analysis.predicted_class || "").toLowerCase().includes("ai") ||
    (ai_analysis.predicted_class || "").toLowerCase().includes("fake") ||
    (ai_analysis.predicted_class || "").toLowerCase().includes("synth");

  const arcRadius = 46;
  const arcLength = Math.PI * arcRadius;
  const arcOffset = topScore !== null ? arcLength * (1 - topScore) : arcLength;

  return (
    <section
      aria-label={t.visuals.sectionAria}
      data-testid="visual-metrics-panel"
      className="rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-white dark:bg-[#111C2E] p-6 sm:p-7 shadow-sm space-y-6 transition-colors"
    >
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-navy/10 dark:border-slate-800 pb-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-widest text-turquoise-deep dark:text-turquoise font-semibold flex items-center gap-1.5">
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.visuals.eyebrow}</span>
          </p>
          <h2 className="mt-1 font-serif text-xl sm:text-2xl font-medium text-navy dark:text-slate-100">
            {t.visuals.title}
          </h2>
        </div>
        <p className="max-w-md text-xs text-navy-muted dark:text-slate-400">
          {t.visuals.disclaimer}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Card 1: 5-Layer Coverage Ring + Bars */}
        <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B]/70 p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Layers
                className="h-4 w-4 text-turquoise-deep dark:text-turquoise"
                aria-hidden="true"
              />
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-navy dark:text-slate-200">
                {t.visuals.modulesHeading}
              </h3>
            </div>
            <span className="font-mono text-[11px] text-navy-muted dark:text-slate-400">
              {t.visuals.modulesActive(activeLayersCount)}
            </span>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5">
            <div className="relative shrink-0">
              <svg
                width="88"
                height="88"
                viewBox="0 0 88 88"
                role="img"
                aria-label={t.visuals.modulesActive(activeLayersCount)}
              >
                <circle
                  cx="44"
                  cy="44"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  className="text-navy/10 dark:text-slate-700"
                />
                <circle
                  cx="44"
                  cy="44"
                  r={ringRadius}
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="8"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  transform="rotate(-90 44 44)"
                  className="text-turquoise-deep dark:text-turquoise transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="font-mono text-lg font-bold text-navy dark:text-slate-100">
                  {activeLayersCount}/5
                </span>
              </div>
            </div>

            <div className="w-full space-y-2.5">
              {layers.map((layer) => {
                const style = LAYER_BAR_STYLES[layer.tone];
                return (
                  <div key={layer.key} className="space-y-1">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-medium text-navy dark:text-slate-200 truncate">
                        <span
                          className={`h-2 w-2 rounded-full shrink-0 ${style.dot}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{layer.label}</span>
                      </span>
                      <span className="font-mono text-[11px] text-navy-muted dark:text-slate-400 shrink-0">
                        {layer.statusText}
                      </span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${style.bar}`}
                        style={{ width: style.width }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Card 2: Binary & Resolution Telemetry */}
        <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B]/70 p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Maximize2
              className="h-4 w-4 text-coral-deep dark:text-coral"
              aria-hidden="true"
            />
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-navy dark:text-slate-200">
              {t.visuals.telemetryHeading}
            </h3>
          </div>

          <div className="space-y-3">
            {/* File size budget */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-navy dark:text-slate-200">{t.visuals.fileSizeBudget}</span>
                <span className="font-mono font-semibold text-navy dark:text-slate-100">
                  {formatBytes(file_overview.file_size_bytes)} ({sizePct.toFixed(1)}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-turquoise-deep dark:bg-turquoise transition-all duration-500"
                  style={{ width: `${Math.max(2, sizePct)}%` }}
                />
              </div>
            </div>

            {/* Megapixel budget */}
            <div className="space-y-1">
              <div className="flex justify-between text-xs">
                <span className="text-navy dark:text-slate-200">{t.visuals.pixelBudget}</span>
                <span className="font-mono font-semibold text-navy dark:text-slate-100">
                  {megapixels.toFixed(2)} MP ({pixelPct.toFixed(1)}%)
                </span>
              </div>
              <div className="h-2 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
                <div
                  className="h-full rounded-full bg-sky-600 dark:bg-sky-400 transition-all duration-500"
                  style={{ width: `${Math.max(2, pixelPct)}%` }}
                />
              </div>
            </div>

            {/* Aspect Ratio Geometry Diagram */}
            <div className="flex items-center justify-between gap-4 rounded-lg border border-navy/10 dark:border-slate-700/80 bg-white/80 dark:bg-[#0F1828] px-3.5 py-2.5">
              <div className="space-y-0.5 text-xs">
                <p className="font-mono text-[11px] uppercase tracking-wider text-navy-muted dark:text-slate-400">
                  {t.visuals.aspectGeometry}
                </p>
                <p className="font-mono text-sm font-semibold text-navy dark:text-slate-100">
                  {formatAspectRatio(file_overview.width, file_overview.height)} ·{" "}
                  {file_overview.width}×{file_overview.height} px
                </p>
                <p className="font-mono text-[11px] text-navy-muted dark:text-slate-400">
                  {t.visuals.colorSpace}: {file_overview.color_mode}
                </p>
              </div>
              <svg
                width="96"
                height="64"
                viewBox="0 0 96 64"
                role="img"
                aria-label={`${file_overview.width} by ${file_overview.height}`}
                className="shrink-0"
              >
                <rect
                  x={(96 - boxW) / 2}
                  y={(64 - boxH) / 2}
                  width={boxW}
                  height={boxH}
                  rx="4"
                  className="fill-turquoise/20 stroke-turquoise-deep dark:fill-turquoise/15 dark:stroke-turquoise"
                  strokeWidth="1.75"
                />
                <line
                  x1={(96 - boxW) / 2}
                  y1={(64 - boxH) / 2}
                  x2={(96 + boxW) / 2}
                  y2={(64 + boxH) / 2}
                  className="stroke-navy/25 dark:stroke-slate-500/50"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Card 3: Metadata & Privacy Signal Bar Chart */}
        <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B]/70 p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center gap-2">
            <BarChart3
              className="h-4 w-4 text-navy dark:text-sky-400"
              aria-hidden="true"
            />
            <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-navy dark:text-slate-200">
              {t.visuals.metadataChartHeading}
            </h3>
          </div>

          <div className="space-y-2.5">
            {metaBars.map((item) => {
              const barPct = item.value > 0 ? Math.max(8, (item.value / maxMetaCount) * 100) : 0;
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex justify-between text-xs">
                    <span className="text-navy dark:text-slate-200">{item.label}</span>
                    <span className="font-mono font-semibold text-navy dark:text-slate-100">
                      {item.value}
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${item.color}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Card 4: Experimental AI Classifier Output Gauge */}
        <div className="rounded-xl border border-navy/10 dark:border-slate-800 bg-cream-soft/70 dark:bg-[#17253B]/70 p-4 sm:p-5 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Cpu
                className="h-4 w-4 text-coral-deep dark:text-coral"
                aria-hidden="true"
              />
              <h3 className="font-mono text-xs font-semibold uppercase tracking-wider text-navy dark:text-slate-200">
                {t.visuals.aiMeterHeading}
              </h3>
            </div>
            <span className="font-mono text-[11px] text-navy-muted dark:text-slate-400">
              {t.ai.statuses[ai_analysis.status]}
            </span>
          </div>

          {topScore !== null && ai_analysis.all_scores.length > 0 ? (
            <div className="flex flex-col sm:flex-row items-center gap-4">
              <div className="shrink-0 flex flex-col items-center">
                <svg
                  width="120"
                  height="72"
                  viewBox="0 0 120 72"
                  role="img"
                  aria-label={`${ai_analysis.predicted_class ?? "score"} ${topScore.toFixed(4)}`}
                >
                  <path
                    d="M 14 60 A 46 46 0 0 1 106 60"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    className="text-navy/10 dark:text-slate-700"
                  />
                  <path
                    d="M 14 60 A 46 46 0 0 1 106 60"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="10"
                    strokeLinecap="round"
                    strokeDasharray={arcLength}
                    strokeDashoffset={arcOffset}
                    className={
                      isSyntheticTop
                        ? "text-coral-deep dark:text-coral transition-all duration-500"
                        : "text-turquoise-deep dark:text-turquoise transition-all duration-500"
                    }
                  />
                  <text
                    x="60"
                    y="54"
                    textAnchor="middle"
                    className="fill-navy dark:fill-slate-100 font-mono text-sm font-bold"
                  >
                    {topScore.toFixed(4)}
                  </text>
                </svg>
                <span className="font-mono text-[11px] uppercase tracking-wider text-navy-muted dark:text-slate-400">
                  {ai_analysis.predicted_class}
                </span>
              </div>

              <div className="w-full space-y-2">
                {ai_analysis.all_scores.map((s) => {
                  const synth =
                    s.label.toLowerCase().includes("ai") ||
                    s.label.toLowerCase().includes("fake");
                  return (
                    <div key={s.label} className="space-y-1">
                      <div className="flex justify-between font-mono text-xs text-navy dark:text-slate-200">
                        <span>{s.label}</span>
                        <span>{s.score.toFixed(4)}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-navy/10 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${
                            synth
                              ? "bg-coral-deep dark:bg-coral"
                              : "bg-turquoise-deep dark:bg-turquoise"
                          }`}
                          style={{ width: `${Math.min(100, Math.max(2, s.score * 100))}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
                <p className="pt-1 font-mono text-[10px] text-navy-muted dark:text-slate-400">
                  {t.visuals.aiRawCaption}
                </p>
              </div>
            </div>
          ) : (
            <div className="rounded-lg border border-dashed border-navy/20 dark:border-slate-700 bg-white/60 dark:bg-[#0F1828]/70 p-4 text-xs text-navy-muted dark:text-slate-400">
              {ai_analysis.status === "AI_DETECTION_SKIPPED_BY_USER"
                ? t.visuals.aiNotRun
                : t.visuals.aiUnavailable}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
