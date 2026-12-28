"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, FileSearch, MapPinOff } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import type { MetadataResult } from "@/types/analysis";

interface MetadataCardProps {
  metadata: MetadataResult;
}

export function MetadataCard({ metadata }: MetadataCardProps) {
  const [expanded, setExpanded] = useState(false);

  const cameraLabel =
    [metadata.camera_make, metadata.camera_model].filter(Boolean).join(" ") ||
    "Not present";

  return (
    <section
      aria-label="Metadata Analysis"
      className="rounded-2xl border border-navy/15 bg-white p-6 shadow-sm flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream border border-navy/10 text-navy">
              <FileSearch className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted">
                Module 01 · EXIF / XMP / IPTC
              </p>
              <h3 className="font-serif text-xl font-medium text-navy">
                Metadata Analysis
              </h3>
            </div>
          </div>
          <StatusBadge
            label={metadata.metadata_status.replace("_", " ")}
            tone={metadata.metadata_status === "present" ? "info" : "neutral"}
            tooltip="Metadata is extracted from the binary file and can be edited or stripped."
          />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-navy">
          {metadata.metadata_status_explanation}
        </p>

        <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-cream-soft border border-navy/10 p-4 text-xs">
          <div>
            <dt className="font-mono uppercase text-navy-muted">Camera</dt>
            <dd className="mt-0.5 font-medium text-navy">{cameraLabel}</dd>
          </div>
          <div>
            <dt className="font-mono uppercase text-navy-muted">Software</dt>
            <dd className="mt-0.5 font-medium text-navy break-words">
              {metadata.software || "Not present"}
            </dd>
          </div>
          <div>
            <dt className="font-mono uppercase text-navy-muted">Timestamps</dt>
            <dd className="mt-0.5 font-medium text-navy">
              {Object.keys(metadata.timestamps).length > 0
                ? Object.values(metadata.timestamps)[0]
                : "Not present"}
            </dd>
          </div>
          <div>
            <dt className="font-mono uppercase text-navy-muted">GPS Metadata</dt>
            <dd className="mt-0.5 font-medium text-navy flex items-center gap-1">
              {metadata.privacy_indicators.gps_metadata_present ? (
                <>
                  <MapPinOff className="h-3.5 w-3.5 text-coral-deep" aria-hidden="true" />
                  <span>Present (coordinates redacted)</span>
                </>
              ) : (
                "Not detected"
              )}
            </dd>
          </div>
        </dl>

        {metadata.privacy_indicators.device_serial_present ? (
          <p className="mt-2.5 text-xs font-mono text-navy-muted">
            Privacy notice: Device serial number tag was detected and redacted.
          </p>
        ) : null}

        <div className="mt-4">
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            aria-expanded={expanded}
            className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-navy underline underline-offset-4 hover:text-coral-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
          >
            {expanded ? (
              <>
                <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                Hide raw metadata inspector
              </>
            ) : (
              <>
                <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                Expand raw metadata inspector ({Object.keys(metadata.exif).length + Object.keys(metadata.xmp).length} fields)
              </>
            )}
          </button>

          {expanded ? (
            <pre className="mt-2 max-h-60 overflow-auto rounded-xl bg-navy p-3.5 font-mono text-[11px] text-cream-soft">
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

      <p className="mt-4 pt-3 border-t border-navy/10 text-xs text-navy-muted">
        Metadata timestamps and camera tags are self-reported and never standalone proof of authenticity.
      </p>
    </section>
  );
}
