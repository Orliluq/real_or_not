"use client";

import React, { useState } from "react";
import { Check, Copy, Fingerprint } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatBytes } from "@/lib/format";
import type { IntegrityResult } from "@/types/analysis";

interface IntegrityCardProps {
  integrity: IntegrityResult;
}

export function IntegrityCard({ integrity }: IntegrityCardProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(integrity.sha256_hex);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for restricted clipboard environments
      setCopied(false);
    }
  };

  return (
    <section
      aria-label="SHA-256 Integrity Check"
      className="rounded-2xl border border-navy/15 bg-white p-6 shadow-sm flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream border border-navy/10 text-navy">
              <Fingerprint className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted">
                Module 03
              </p>
              <h3 className="font-serif text-xl font-medium text-navy">
                Integrity Check
              </h3>
            </div>
          </div>
          <StatusBadge
            label={integrity.algorithm}
            tone="info"
            tooltip="Cryptographic hash computed from the original uploaded binary bytes."
          />
        </div>

        <div className="mt-5 rounded-xl border border-navy/15 bg-cream-soft p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-navy-muted">
              Original Binary Digest ({formatBytes(integrity.file_size_bytes)})
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label="Copy SHA-256 hash to clipboard"
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy/20 bg-white px-2.5 py-1 font-mono text-xs font-medium text-navy hover:bg-cream transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-turquoise-deep" aria-hidden="true" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Copy SHA-256</span>
                </>
              )}
            </button>
          </div>
          <code
            data-testid="sha256-digest"
            className="mt-2 block break-all font-mono text-xs text-navy select-all"
          >
            {integrity.sha256_hex}
          </code>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-navy-muted">
        {integrity.explanation}
      </p>
    </section>
  );
}
