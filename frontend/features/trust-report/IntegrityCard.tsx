"use client";

import React, { useState } from "react";
import { Check, Copy, Fingerprint } from "lucide-react";
import { StatusBadge } from "@/components/StatusBadge";
import { formatBytes } from "@/lib/format";
import { localizeIntegrityExplanation } from "@/lib/localizeReport";
import { usePreferences } from "@/lib/preferences";
import type { IntegrityResult } from "@/types/analysis";

interface IntegrityCardProps {
  integrity: IntegrityResult;
}

export function IntegrityCard({ integrity }: IntegrityCardProps) {
  const { locale, t } = usePreferences();
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(integrity.sha256_hex);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <section
      aria-label={t.integrity.sectionAria}
      className="min-w-0 overflow-hidden rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-white dark:bg-[#111C2E] p-6 shadow-sm flex flex-col justify-between transition-colors"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream dark:bg-slate-800 border border-navy/10 dark:border-slate-700 text-navy dark:text-turquoise">
              <Fingerprint className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted dark:text-slate-400">
                {t.integrity.eyebrow}
              </p>
              <h3 className="font-serif text-xl font-medium text-navy dark:text-slate-100">
                {t.integrity.title}
              </h3>
            </div>
          </div>
          <StatusBadge
            label={integrity.algorithm}
            tone="info"
            tooltip={t.integrity.tooltip}
          />
        </div>

        <div className="mt-5 rounded-xl border border-navy/15 dark:border-slate-800 bg-cream-soft dark:bg-[#17253B] p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[11px] uppercase tracking-wider text-navy-muted dark:text-slate-400">
              {t.integrity.digestLabel(formatBytes(integrity.file_size_bytes))}
            </span>
            <button
              type="button"
              onClick={handleCopy}
              aria-label={t.integrity.copyAria}
              className="inline-flex items-center gap-1.5 rounded-lg border border-navy/20 dark:border-slate-600 bg-white dark:bg-slate-800 px-2.5 py-1 font-mono text-xs font-medium text-navy dark:text-slate-100 hover:bg-cream dark:hover:bg-slate-700 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
            >
              {copied ? (
                <>
                  <Check
                    className="h-3.5 w-3.5 text-turquoise-deep dark:text-turquoise"
                    aria-hidden="true"
                  />
                  <span>{t.integrity.copied}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{t.integrity.copySha}</span>
                </>
              )}
            </button>
          </div>
          <code
            data-testid="sha256-digest"
            className="mt-2 block break-all font-mono text-xs text-navy dark:text-turquoise select-all"
          >
            {integrity.sha256_hex}
          </code>
        </div>
      </div>

      <p className="mt-4 text-xs leading-relaxed text-navy-muted dark:text-slate-400">
        {localizeIntegrityExplanation(integrity.explanation, locale)}
      </p>
    </section>
  );
}
