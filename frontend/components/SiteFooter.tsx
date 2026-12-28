"use client";

import React from "react";
import { usePreferences } from "@/lib/preferences";

export function SiteFooter() {
  const { t } = usePreferences();
  const year = new Date().getFullYear();

  return (
    <footer className="border-t border-navy/10 dark:border-slate-800 bg-cream-soft dark:bg-slate-950 transition-colors">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 py-6 flex flex-col gap-3 text-xs text-navy-muted dark:text-slate-400">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <p className="font-mono text-navy/90 dark:text-slate-200">{t.footer.tagline}</p>
          <p>{t.footer.scope}</p>
        </div>
        <div className="pt-3 border-t border-navy/10 dark:border-slate-800/80 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 font-mono text-[11px]">
          <p data-testid="footer-copyright" className="text-navy dark:text-slate-300 font-medium">
            {t.footer.copyright(year)}
          </p>
          <p className="text-navy-muted/80 dark:text-slate-500">
            C2PA · EXIF/XMP · SHA-256 · Hugging Face
          </p>
        </div>
      </div>
    </footer>
  );
}
