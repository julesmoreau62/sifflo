"use client";

import { useState, useSyncExternalStore } from "react";
import { fillTemplate, MESSAGE_TEMPLATES } from "@/lib/bureau-tools";
import { Field, useOrigin, useStored, type ToolsClub } from "./shared";

const noop = () => () => {};

/** Textes prêts à coller dans WhatsApp, Facebook ou un e-mail : rien ne passe par l'appli. */
export function Messages({ club }: { club: ToolsClub }) {
  const origin = useOrigin();
  const [id, setId] = useStored("messages:modele", MESSAGE_TEMPLATES[0].id);
  const [vars, setVars] = useStored<Record<string, string>>("messages:champs", {});
  const [copied, setCopied] = useState(false);
  const t = MESSAGE_TEMPLATES.find((x) => x.id === id) ?? MESSAGE_TEMPLATES[0];
  const text = fillTemplate(t.text, { ...vars, club: club.name, saison: club.season, lien: origin });

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };
  const share = async () => {
    try {
      await navigator.share({ text });
    } catch {
      /* partage annulé */
    }
  };
  const canShare = useSyncExternalStore(noop, () => "share" in navigator, () => false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {MESSAGE_TEMPLATES.map((m) => (
          <button key={m.id} type="button" onClick={() => setId(m.id)} className={m.id === t.id ? "chip pill-on px-3 py-1.5 text-sm" : "chip border border-line px-3 py-1.5 text-sm"}>
            {m.title}
          </button>
        ))}
      </div>
      <div className="card grid gap-4 sm:grid-cols-2">
        {t.fields.map((f) => (
          <Field key={f.key} label={f.label}>
            <input className="input" value={vars[f.key] ?? ""} onChange={(e) => setVars((prev) => ({ ...prev, [f.key]: e.target.value }))} placeholder={f.placeholder} />
          </Field>
        ))}
      </div>
      <div className="card">
        <p className="text-xs font-semibold text-muted">Aperçu</p>
        <p className="mt-2 whitespace-pre-line">{text}</p>
      </div>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-primary" onClick={copy}>
          {copied ? "Copié ✓" : "Copier le texte"}
        </button>
        <a className="btn-ghost" href={`https://wa.me/?text=${encodeURIComponent(text)}`} target="_blank" rel="noopener noreferrer">
          Ouvrir dans WhatsApp
        </a>
        {canShare && (
          <button type="button" className="btn-ghost" onClick={share}>
            Partager…
          </button>
        )}
      </div>
      <p className="text-sm text-muted">Pour prévenir les membres dans l&apos;appli (notification), utilisez plutôt Messages ou l&apos;annonce à tout le club.</p>
    </div>
  );
}
