"use client";

import React from "react";
import { AlertCircle, Globe, Microscope, Moon, RotateCcw, Sun } from "lucide-react";
import { AIDetectionCard } from "@/features/ai-detection/AIDetectionCard";
import { C2PACard } from "@/features/c2pa/C2PACard";
import { MetadataCard } from "@/features/metadata/MetadataCard";
import { ForensicVisualMetrics } from "@/features/trust-report/ForensicVisualMetrics";
import { IntegrityCard } from "@/features/trust-report/IntegrityCard";
import { TrustReportCard } from "@/features/trust-report/TrustReportCard";
import { AnalysisProgress } from "@/features/uploader/AnalysisProgress";
import { ImageUploader } from "@/features/uploader/ImageUploader";
import { LabOverviewPanel } from "@/features/uploader/LabOverviewPanel";
import { useAnalysis } from "@/hooks/useAnalysis";
import { usePreferences } from "@/lib/preferences";

export default function HomePage() {
  const { locale, setLocale, theme, toggleTheme, t } = usePreferences();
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
    <div className="flex-1 flex flex-col">
      {/* Top Laboratory Bar */}
      <header className="border-b border-navy/10 dark:border-slate-800 bg-cream-soft/90 dark:bg-slate-950/90 backdrop-blur-sm sticky top-0 z-20 transition-colors">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-navy dark:bg-turquoise text-cream-soft dark:text-slate-950">
              <Microscope className="h-4 w-4" aria-hidden="true" />
            </div>
            <span className="font-mono text-sm font-bold tracking-wider text-navy dark:text-slate-100 truncate">
              {t.brand.title}
            </span>
          </div>

          <p className="hidden lg:block font-mono text-[11px] uppercase tracking-widest text-navy-muted dark:text-slate-400">
            {t.brand.subtitle}
          </p>

          {/* Language & Theme Controls */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={t.controls.languageLabel}
              className="inline-flex items-center rounded-lg border border-navy/15 dark:border-slate-700 bg-white dark:bg-[#111C2E] p-0.5 font-mono text-xs"
            >
              <Globe
                className="h-3.5 w-3.5 mx-1.5 text-navy-muted dark:text-slate-400 hidden sm:block"
                aria-hidden="true"
              />
              <button
                type="button"
                data-testid="lang-en"
                aria-pressed={locale === "en"}
                onClick={() => setLocale("en")}
                className={`rounded-md px-2 py-1 font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                  locale === "en"
                    ? "bg-navy text-cream-soft dark:bg-turquoise dark:text-slate-950"
                    : "text-navy-muted dark:text-slate-300 hover:text-navy dark:hover:text-white"
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="lang-es"
                aria-pressed={locale === "es"}
                onClick={() => setLocale("es")}
                className={`rounded-md px-2 py-1 font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral ${
                  locale === "es"
                    ? "bg-navy text-cream-soft dark:bg-turquoise dark:text-slate-950"
                    : "text-navy-muted dark:text-slate-300 hover:text-navy dark:hover:text-white"
                }`}
              >
                ES
              </button>
            </div>

            <button
              type="button"
              data-testid="theme-toggle"
              aria-label={t.controls.themeToggleAria}
              aria-pressed={theme === "dark"}
              onClick={toggleTheme}
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy/15 dark:border-slate-700 bg-white dark:bg-[#111C2E] px-2.5 py-1.5 font-mono text-xs font-semibold text-navy dark:text-slate-200 hover:bg-cream dark:hover:bg-slate-800 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.controls.themeToLight}</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-navy" aria-hidden="true" />
                  <span className="hidden sm:inline">{t.controls.themeToDark}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 lab-grid-bg">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-8 sm:py-12 space-y-8 sm:space-y-10">
          {phase === "done" && report ? (
            <>
              {/* Compact Full-Width Editorial Header during Results */}
              <section className="space-y-3">
                <div className="inline-flex items-center gap-2 rounded-full border border-navy/15 dark:border-slate-700 bg-cream dark:bg-[#111C2E] px-3.5 py-1 font-mono text-xs uppercase tracking-widest text-navy dark:text-slate-200">
                  <span
                    className="h-2 w-2 rounded-full bg-turquoise-deep dark:bg-turquoise"
                    aria-hidden="true"
                  />
                  <span>{t.brand.badge}</span>
                </div>
                <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-2">
                  <h1 className="font-serif text-3xl sm:text-5xl font-medium tracking-tight text-navy dark:text-white leading-[1.08]">
                    {t.brand.title}
                  </h1>
                  <p className="font-serif text-lg sm:text-xl italic text-navy-muted dark:text-slate-300">
                    {t.brand.tagline}
                  </p>
                </div>
              </section>

              <div className="space-y-6" data-testid="results-dashboard">
                <TrustReportCard
                  report={report}
                  localPreviewUrl={localPreviewUrl}
                  filename={selectedFilename}
                  sourceFileDeleted={Boolean(record?.source_file_deleted)}
                  onAnalyzeAnother={clearAndDelete}
                  onClearResults={clearAndDelete}
                />

                <ForensicVisualMetrics report={report} />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <C2PACard c2pa={report.provenance_report} />
                  <MetadataCard metadata={report.metadata_report} />
                  <IntegrityCard integrity={report.integrity_report} />
                  <AIDetectionCard ai={report.ai_analysis} />
                </div>
              </div>
            </>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left Column: Editorial Hero + Active Upload / Progress / Error */}
              <div className="lg:col-span-7 space-y-6 sm:space-y-8 min-w-0">
                <section className="space-y-4">
                  <div className="inline-flex items-center gap-2 rounded-full border border-navy/15 dark:border-slate-700 bg-cream dark:bg-[#111C2E] px-3.5 py-1 font-mono text-xs uppercase tracking-widest text-navy dark:text-slate-200">
                    <span
                      className="h-2 w-2 rounded-full bg-turquoise-deep dark:bg-turquoise"
                      aria-hidden="true"
                    />
                    <span>{t.brand.badge}</span>
                  </div>

                  <h1 className="font-serif text-4xl sm:text-5xl xl:text-6xl font-medium tracking-tight text-navy dark:text-white leading-[1.08]">
                    {t.brand.title}
                  </h1>

                  <p className="font-serif text-xl sm:text-2xl italic text-navy-muted dark:text-slate-300">
                    {t.brand.tagline}
                  </p>

                  <p className="text-base sm:text-lg leading-relaxed text-navy/85 dark:text-slate-300">
                    {t.brand.description}
                  </p>
                </section>

                {phase === "idle" || phase === "uploading" ? (
                  <section className="rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-cream-soft/80 dark:bg-[#111C2E]/85 p-5 sm:p-7 shadow-sm transition-colors">
                    <ImageUploader
                      disabled={phase === "uploading"}
                      isUploading={phase === "uploading"}
                      uploadPercent={uploadPercent}
                      onAnalyze={startAnalysis}
                    />
                  </section>
                ) : null}

                {phase === "analyzing" ? (
                  <AnalysisProgress
                    stages={stages}
                    filename={selectedFilename}
                    uploadPercent={uploadPercent}
                  />
                ) : null}

                {phase === "error" ? (
                  <section
                    role="alert"
                    className="rounded-2xl border border-coral-deep/40 dark:border-coral/40 bg-white dark:bg-[#111C2E] p-6 shadow-sm space-y-4"
                  >
                    <div className="flex items-start gap-3">
                      <AlertCircle
                        className="h-5 w-5 text-coral-deep dark:text-coral shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div>
                        <h2 className="font-serif text-xl font-medium text-navy dark:text-slate-100">
                          {t.error.title}
                        </h2>
                        <p className="mt-1 text-sm text-navy-muted dark:text-slate-300">
                          {error || t.error.fallback}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={clearAndDelete}
                      className="inline-flex items-center gap-2 rounded-xl bg-navy dark:bg-turquoise px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-cream-soft dark:text-slate-950 hover:bg-navy/90 dark:hover:bg-turquoise/90 focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
                    >
                      <RotateCcw className="h-4 w-4" aria-hidden="true" />
                      {t.error.retry}
                    </button>
                  </section>
                ) : null}
              </div>

              {/* Right Column: Live Forensic Lab Telemetry & 5-Module Overview */}
              <div className="lg:col-span-5 lg:sticky lg:top-20 min-w-0">
                <LabOverviewPanel phase={phase} stages={stages} />
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
