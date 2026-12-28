"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, FileSearch, MapPinOff } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { localizeMetadataExplanation } from "@/lib/localizeReport";
import { usePreferences } from "@/lib/preferences";
import type { MetadataResult } from "@/types/analysis";

interface MetadataCardProps {
  metadata: MetadataResult;
}

export function MetadataCard({ metadata }: MetadataCardProps) {
  const { locale, t } = usePreferences();
  const [expanded, setExpanded] = useState(false);

  const cameraLabel =
    [metadata.camera_make, metadata.camera_model].filter(Boolean).join(" ") ||
    t.metadata.notPresent;

  return (
    <section
      aria-label={t.metadata.sectionAria}
      className="min-w-0 overflow-hidden rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-white dark:bg-[#111C2E] p-6 shadow-sm flex flex-col justify-between transition-colors"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream dark:bg-slate-800 border border-navy/10 dark:border-slate-700 text-navy dark:text-turquoise">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted dark:text-slate-400">
                {t.metadata.eyebrow}
              </p>
              <h3 className="font-serif text-xl font-medium text-navy dark:text-slate-100">
                {t.metadata.title}
              </h3>
            </div>
          </div>
          <StatusBadge
            label={
              t.metadata.statuses[metadata.metadata_status] ||
              metadata.metadata_status.replace("_", " ")
            }
            tone={metadata.metadata_status === "present" ? "info" : "neutral"}
            tooltip={t.metadata.tooltip}
          />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-navy dark:text-slate-200">
          {localizeMetadataExplanation(metadata, locale)}
        </p>

        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-cream-soft dark:bg-[#17253B] border border-navy/10 dark:border-slate-800 p-4 text-xs">
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.metadata.camera}
            </dt>
            <dd className="mt-0.5 font-medium text-navy dark:text-slate-100 break-words">
              {cameraLabel}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.metadata.software}
            </dt>
            <dd className="mt-0.5 font-medium text-navy dark:text-slate-100 break-words">
              {metadata.software || t.metadata.notPresent}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.metadata.timestamps}
            </dt>
            <dd className="mt-0.5 font-medium text-navy dark:text-slate-100 break-words">
              {Object.keys(metadata.timestamps).length > 0
                ? Object.values(metadata.timestamps)[0]
                : t.metadata.notPresent}
            </dd>
          </div>
          <div className="min-w-0">
            <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
              {t.metadata.gpsMetadata}
            </dt>
            <dd className="mt-0.5 font-medium text-navy dark:text-slate-100 flex items-center gap-1">
              {metadata.privacy_indicators.gps_metadata_present ? (
                <>
                  <MapPinOff
                    className="h-3.5 w-3.5 text-coral-deep dark:text-coral"
                    aria-hidden="true"
                  />
                  <span>{t.metadata.gpsRedacted}</span>
                </>
              ) : (
                t.metadata.notDetected
              )}
            </dd>
          </div>
        </dl>

        {metadata.privacy_indicators.device_serial_present ? (
          <p className="mt-2.5 text-xs font-mono text-navy-muted dark:text-slate-400">
            {t.metadata.serialNotice}
          </p>
        ) : null}

        <div className="mt-4">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-navy dark:text-turquoise underline underline-offset-4 hover:text-coral-deep dark:hover:text-coral focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                {t.metadata.hideInspector}
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                {t.metadata.expandInspector(
                  Object.keys(metadata.exif).length + Object.keys(metadata.xmp).length
                )}
              </>
            )}
          </button>

          {expanded ? (
            <pre className="mt-2 max-h-60 overflow-auto rounded-xl bg-navy dark:bg-[#080F1A] border border-transparent dark:border-slate-800 p-3.5 font-mono text-[11px] text-cream-soft dark:text-slate-200">
              {JSON.stringify(
                {
                  exif: metadata.exif,
                  xmp: metadata.xmp,
                  iptc: metadata.iptc,
                  timestamps: metadata.timestamps,
                  warnings: metadata.warnings,
                },
                null,
                2
              )}
            </pre>
          ) : null}
        </div>
      </div>

      <p className="mt-4 pt-3 border-t border-navy/10 dark:border-slate-800 text-xs text-navy-muted dark:text-slate-400">
        {t.metadata.footerNote}
      </p>
    </section>
  );
}
