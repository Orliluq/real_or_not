"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Shield } from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/components/StatusBadge";
import { localizeC2PAExplanation, localizeC2PASpecNote } from "@/lib/localizeReport";
import { usePreferences } from "@/lib/preferences";
import type { C2PAResult, C2PAStatus } from "@/types/analysis";

interface C2PACardProps {
  c2pa: C2PAResult;
}

function c2paTone(status: C2PAStatus): BadgeTone {
  switch (status) {
    case "VERIFIED CREDENTIALS":
      return "verified";
    case "UNTRUSTED SIGNER":
    case "CREDENTIALS FOUND — VALIDATION INCOMPLETE":
      return "warning";
    case "INVALID CREDENTIALS":
    case "UNSUPPORTED / ERROR":
      return "danger";
    default:
      return "neutral";
  }
}

export function C2PACard({ c2pa }: C2PACardProps) {
  const { locale, t } = usePreferences();
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-label={t.c2pa.sectionAria}
      className="min-w-0 overflow-hidden rounded-2xl border border-navy/15 dark:border-slate-700/80 bg-white dark:bg-[#111C2E] p-6 shadow-sm flex flex-col justify-between transition-colors"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream dark:bg-slate-800 border border-navy/10 dark:border-slate-700 text-navy dark:text-turquoise">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted dark:text-slate-400">
                {t.c2pa.eyebrow(c2pa.tool_version || "c2patool")}
              </p>
              <h3 className="font-serif text-xl font-medium text-navy dark:text-slate-100">
                {t.c2pa.title}
              </h3>
            </div>
          </div>
          <StatusBadge
            label={t.c2pa.statuses[c2pa.status] || c2pa.status}
            tone={c2paTone(c2pa.status)}
            tooltip={t.c2pa.tooltip}
          />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-navy dark:text-slate-200">
          {localizeC2PAExplanation(c2pa, locale)}
        </p>

        {c2pa.manifest_present ? (
          <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-cream-soft dark:bg-[#17253B] border border-navy/10 dark:border-slate-800 p-4 text-xs">
            <div className="min-w-0">
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.c2pa.claimGenerator}
              </dt>
              <dd className="mt-0.5 font-medium text-navy dark:text-slate-100 break-words">
                {c2pa.claim_generator || t.c2pa.notSpecified}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.c2pa.signerIssuer}
              </dt>
              <dd className="mt-0.5 font-medium text-navy dark:text-slate-100 break-words">
                {c2pa.signing_info?.issuer ||
                  c2pa.signing_info?.common_name ||
                  t.c2pa.unavailable}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.c2pa.signatureValidation}
              </dt>
              <dd className="mt-0.5 font-medium text-navy dark:text-slate-100">
                {c2pa.signature_valid === true
                  ? t.c2pa.sigValid
                  : c2pa.signature_valid === false
                  ? t.c2pa.sigInvalid
                  : t.c2pa.sigUnverified}
              </dd>
            </div>
            <div className="min-w-0">
              <dt className="font-mono uppercase text-navy-muted dark:text-slate-400">
                {t.c2pa.trustChain}
              </dt>
              <dd className="mt-0.5 font-medium text-navy dark:text-slate-100">
                {c2pa.trust_chain_valid === true
                  ? t.c2pa.trustValid
                  : c2pa.trust_chain_valid === false
                  ? t.c2pa.trustUntrusted
                  : t.c2pa.trustNotEstablished}
              </dd>
            </div>
          </dl>
        ) : null}

        {c2pa.creation_actions.length > 0 || c2pa.editing_actions.length > 0 ? (
          <div className="mt-4 space-y-2 text-xs">
            <h4 className="font-mono uppercase tracking-wider text-navy-muted dark:text-slate-400 font-semibold">
              {t.c2pa.recordedActions}
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {[...c2pa.creation_actions, ...c2pa.editing_actions].map((a, idx) => (
                <span
                  key={idx}
                  className="rounded-md bg-cream dark:bg-slate-800 border border-navy/10 dark:border-slate-700 px-2 py-1 font-mono text-[11px] text-navy dark:text-slate-200"
                >
                  {a.action}
                  {a.software_agent ? ` (${a.software_agent})` : ""}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {c2pa.validation_errors.length > 0 ? (
          <div className="mt-4 rounded-xl border border-coral-deep/30 dark:border-coral/40 bg-coral/10 p-3 text-xs">
            <p className="font-mono font-semibold uppercase text-navy dark:text-slate-100">
              {t.c2pa.validationFindings}
            </p>
            <ul className="mt-1.5 space-y-1 text-navy/90 dark:text-slate-200">
              {c2pa.validation_errors.map((err, i) => (
                <li key={i} className="font-mono">
                  <span className="font-semibold">{err.code}</span>
                  {err.explanation ? `: ${err.explanation}` : ""}
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        {c2pa.raw_manifest_summary ? (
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
                  {t.c2pa.hideDetails}
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  {t.c2pa.expandDetails}
                </>
              )}
            </button>
            {expanded ? (
              <pre className="mt-2 max-h-60 overflow-auto rounded-xl bg-navy dark:bg-[#080F1A] border border-transparent dark:border-slate-800 p-3.5 font-mono text-[11px] text-cream-soft dark:text-slate-200">
                {JSON.stringify(
                  {
                    active_manifest: c2pa.active_manifest,
                    signing_info: c2pa.signing_info,
                    ingredients: c2pa.ingredients,
                    ai_assertions: c2pa.ai_assertions,
                    provenance_references: c2pa.provenance_references,
                    summary: c2pa.raw_manifest_summary,
                  },
                  null,
                  2
                )}
              </pre>
            ) : null}
          </div>
        ) : null}
      </div>

      <p className="mt-4 pt-3 border-t border-navy/10 dark:border-slate-800 text-xs leading-relaxed text-navy-muted dark:text-slate-400">
        {localizeC2PASpecNote(c2pa, locale)}
      </p>
    </section>
  );
}
