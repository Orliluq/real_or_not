"use client";

import React, { useState } from "react";
import { ChevronDown, ChevronUp, Shield } from "lucide-react";
import { StatusBadge, type BadgeTone } from "@/components/StatusBadge";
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
  const [expanded, setExpanded] = useState(false);

  return (
    <section
      aria-label="C2PA Content Credentials"
      className="rounded-2xl border border-navy/15 bg-white p-6 shadow-sm flex flex-col justify-between"
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-cream border border-navy/10 text-navy">
              <Shield className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <p className="font-mono text-[11px] uppercase tracking-widest text-navy-muted">
                Module 02 · {c2pa.tool_version || "c2patool"}
              </p>
              <h3 className="font-serif text-xl font-medium text-navy">
                Content Credentials (C2PA)
              </h3>
            </div>
          </div>
          <StatusBadge
            label={c2pa.status}
            tone={c2paTone(c2pa.status)}
            tooltip="Verified using official c2patool binary against the uploaded file."
          />
        </div>

        <p className="mt-4 text-sm leading-relaxed text-navy">{c2pa.explanation}</p>

        {c2pa.manifest_present ? (
          <dl className="mt-4 grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-xl bg-cream-soft border border-navy/10 p-4 text-xs">
            <div>
              <dt className="font-mono uppercase text-navy-muted">Claim Generator</dt>
              <dd className="mt-0.5 font-medium text-navy break-words">
                {c2pa.claim_generator || "Not specified"}
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted">Signer / Issuer</dt>
              <dd className="mt-0.5 font-medium text-navy break-words">
                {c2pa.signing_info?.issuer || c2pa.signing_info?.common_name || "Unavailable"}
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted">Signature Validation</dt>
              <dd className="mt-0.5 font-medium text-navy">
                {c2pa.signature_valid === true
                  ? "Cryptographically valid"
                  : c2pa.signature_valid === false
                  ? "Failed / invalid"
                  : "Unverified"}
              </dd>
            </div>
            <div>
              <dt className="font-mono uppercase text-navy-muted">Trust Chain</dt>
              <dd className="mt-0.5 font-medium text-navy">
                {c2pa.trust_chain_valid === true
                  ? "Trusted certificate chain"
                  : c2pa.trust_chain_valid === false
                  ? "Untrusted signer"
                  : "Not established"}
              </dd>
            </div>
          </dl>
        ) : null}

        {c2pa.creation_actions.length > 0 || c2pa.editing_actions.length > 0 ? (
          <div className="mt-4 space-y-2 text-xs">
            <h4 className="font-mono uppercase tracking-wider text-navy-muted font-semibold">
              Recorded Provenance Actions
            </h4>
            <div className="flex flex-wrap gap-1.5">
              {[...c2pa.creation_actions, ...c2pa.editing_actions].map((a, idx) => (
                <span
                  key={idx}
                  className="rounded-md bg-cream border border-navy/10 px-2 py-1 font-mono text-[11px] text-navy"
                >
                  {a.action}
                  {a.software_agent ? ` (${a.software_agent})` : ""}
                </span>
              ))}
            </div>
          </div>
        ) : null}

        {c2pa.validation_errors.length > 0 ? (
          <div className="mt-4 rounded-xl border border-coral-deep/30 bg-coral/10 p-3 text-xs">
            <p className="font-mono font-semibold uppercase text-navy">Validation Findings</p>
            <ul className="mt-1.5 space-y-1 text-navy/90">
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
              className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-navy underline underline-offset-4 hover:text-coral-deep focus:outline-none focus-visible:ring-2 focus-visible:ring-coral"
            >
              {expanded ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                  Hide technical details
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  Expand technical details
                </>
              )}
            </button>
            {expanded ? (
              <pre className="mt-2 max-h-60 overflow-auto rounded-xl bg-navy p-3.5 font-mono text-[11px] text-cream-soft">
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

      <p className="mt-4 pt-3 border-t border-navy/10 text-xs leading-relaxed text-navy-muted">
        {c2pa.spec_note}
      </p>
    </section>
  );
}
