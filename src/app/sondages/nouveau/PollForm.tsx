"use client";

import { useActionState, useState } from "react";
import { createPoll } from "@/actions/polls";
import { FormError } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

const TEMPLATES = [
  {
    label: "Fête de fin de saison",
    question: "Quelle date pour la fête de fin de saison ?",
    options: "Samedi 13 juin\nSamedi 20 juin\nSamedi 27 juin",
    multiple: true,
    comment: false,
    details: "Cochez toutes les dates qui vous conviennent.",
  },
  {
    label: "Taille de survêtement",
    question: "Quelle taille de survêtement ?",
    options: "6 ans\n8 ans\n10 ans\n12 ans\n14 ans\nXS\nS\nM\nL\nXL\nXXL",
    multiple: true,
    comment: true,
    details: "Plusieurs enfants ? Cochez chaque taille et précisez qui porte quoi.",
  },
  {
    label: "Choix d'un créneau",
    question: "Quel créneau vous convient le mieux ?",
    options: "Mercredi 14 h – 15 h 30\nMercredi 17 h – 18 h 30\nSamedi 10 h – 11 h 30",
    multiple: false,
    comment: false,
    details: "",
  },
];

export function PollForm({ targets }: { targets: { id: string; label: string }[] }) {
  const [state, action, pending] = useActionState(createPoll, undefined);
  const [target, setTarget] = useState(targets[0]?.id ?? "");
  const [f, setF] = useState({ question: "", options: "", details: "", multiple: false, comment: false });

  return (
    <form
      action={action}
      className="space-y-4"
      onSubmit={(e) => {
        if (!confirm("Publier ce sondage et prévenir les personnes concernées ?")) e.preventDefault();
      }}
    >
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <button
            key={t.label}
            type="button"
            className="btn-ghost px-3 py-1.5 text-xs"
            onClick={() => setF({ question: t.question, options: t.options, details: t.details, multiple: t.multiple, comment: t.comment })}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card space-y-3">
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="label" htmlFor="team_id">Pour</label>
            <select id="team_id" name="team_id" className="input" value={target} onChange={(e) => setTarget(e.target.value)}>
              {targets.map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="label" htmlFor="audience">Public</label>
            <select id="audience" name="audience" className="input" disabled={target === "club"} defaultValue="all">
              <option value="all">Parents et joueurs</option>
              <option value="parents">Parents</option>
              <option value="players">Joueurs</option>
            </select>
          </div>
        </div>
        <div>
          <label className="label" htmlFor="question">Question</label>
          <input id="question" name="question" className="input" required maxLength={200} value={f.question} onChange={(e) => setF({ ...f, question: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="options">Choix (un par ligne)</label>
          <textarea id="options" name="options" className="input" rows={5} required value={f.options} onChange={(e) => setF({ ...f, options: e.target.value })} />
        </div>
        <div>
          <label className="label" htmlFor="details">Précisions (facultatif)</label>
          <textarea id="details" name="details" className="input" rows={2} maxLength={1000} value={f.details} onChange={(e) => setF({ ...f, details: e.target.value })} />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="multiple" checked={f.multiple} onChange={(e) => setF({ ...f, multiple: e.target.checked })} className="h-5 w-5 accent-[var(--club-primary)]" />
          Plusieurs choix possibles
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="allow_comment" checked={f.comment} onChange={(e) => setF({ ...f, comment: e.target.checked })} className="h-5 w-5 accent-[var(--club-primary)]" />
          Champ libre pour préciser (ex. « Lucas : M, Emma : 10 ans »)
        </label>
        <div>
          <label className="label" htmlFor="closes_at">Clôture (facultatif)</label>
          <input id="closes_at" name="closes_at" type="datetime-local" className="input" />
        </div>
      </div>

      <FormError error={state?.error} />
      <SubmitButton className="btn-primary w-full" disabled={pending}>
        {pending ? "Publication…" : "Publier et prévenir"}
      </SubmitButton>
    </form>
  );
}
