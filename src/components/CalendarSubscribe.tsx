"use client";

import { useState } from "react";
import { Icon } from "./Icon";

/** Abonnement calendrier, replié par défaut : lien webcal:// (iPhone, Mac) ou URL à copier (Google, Outlook). */
export function CalendarSubscribe({ path, label }: { path: string; label: string }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const full = () => `${window.location.origin}${path}`;
  return (
    <div className="space-y-2">
      <button type="button" className="text-link min-h-11" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="calendar" className="h-4 w-4 shrink-0" /> {label}
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-2">
          <a
            href={path}
            className="btn-ghost text-sm"
            onClick={(e) => {
              e.preventDefault();
              window.location.href = full().replace(/^https?:/, "webcal:");
            }}
          >
            iPhone, Mac
          </a>
          <button
            type="button"
            className="btn-ghost text-sm"
            onClick={async () => {
              await navigator.clipboard.writeText(full());
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }}
          >
            {copied ? "✓ Lien copié" : "Copier le lien"}
          </button>
          <p className="col-span-2 text-xs text-muted">Google ou Outlook : copie le lien puis ajoute-le comme agenda « à partir d&apos;une URL ».</p>
        </div>
      )}
    </div>
  );
}
