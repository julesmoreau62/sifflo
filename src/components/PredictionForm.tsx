"use client";

import { useState } from "react";
import { ActionForm } from "@/components/ActionForm";
import { savePrediction } from "@/actions/predictions";

function Side({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <div className="min-w-0 text-center">
      <p className="truncate text-xs font-bold">{label}</p>
      <div className="mt-1.5 flex items-center justify-center gap-1">
        <button type="button" className="score-step !h-9 !w-9 !text-lg" onClick={() => onChange(Math.max(0, value - 1))} disabled={value <= 0} aria-label={`Un but de moins pour ${label}`}>−</button>
        <span className="w-9 font-sport text-4xl leading-none font-bold tabular-nums" aria-live="polite" aria-label={`${label} : ${value}`}>{value}</span>
        <button type="button" className="score-step !h-9 !w-9 !text-lg" onClick={() => onChange(Math.min(30, value + 1))} disabled={value >= 30} aria-label={`Un but de plus pour ${label}`}>+</button>
      </div>
    </div>
  );
}

/** Saisie du pronostic : tableau de score domicile / extérieur, enregistré du point de vue du club. */
export type ScorerCandidate = { player_id: string; display_name: string; shirt_number: number | null };

export function PredictionForm({ matchId, home, away, clubIsHome, initial, candidates = [] }: {
  matchId: string;
  home: string;
  away: string;
  clubIsHome: boolean;
  initial: { score_for: number; score_against: number; scorer_id?: string | null } | null;
  /** buteurs possibles (scorer_candidates) ; vide = pas de choix du buteur */
  candidates?: ScorerCandidate[];
}) {
  const start = initial ? (clubIsHome ? [initial.score_for, initial.score_against] : [initial.score_against, initial.score_for]) : [1, 0];
  const [homeScore, setHomeScore] = useState(start[0]);
  const [awayScore, setAwayScore] = useState(start[1]);
  const scoreFor = clubIsHome ? homeScore : awayScore;
  const scoreAgainst = clubIsHome ? awayScore : homeScore;
  const [scorer, setScorer] = useState(initial?.scorer_id ?? "");
  const saved = !!initial && initial.score_for === scoreFor && initial.score_against === scoreAgainst && (initial.scorer_id ?? "") === scorer;

  return (
    <ActionForm action={savePrediction} done={{ title: initial ? "Pronostic modifié" : "Pronostic enregistré", detail: "Verdict au coup de sifflet final", xp: initial ? undefined : 5 }}>
      <input type="hidden" name="match_id" value={matchId} />
      <input type="hidden" name="score_for" value={scoreFor} />
      <input type="hidden" name="score_against" value={scoreAgainst} />
      {candidates.length > 0 && <input type="hidden" name="scorer_id" value={scorer} />}
      {/* Un div porte l'espacement : le fieldset d'ActionForm est en display: contents */}
      <div className="space-y-3">
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-1 rounded-2xl px-2 py-3" style={{ background: "var(--club-soft)" }}>
          <Side label={home} value={homeScore} onChange={setHomeScore} />
          <span aria-hidden="true" className="pb-1.5 font-sport text-2xl leading-none font-bold text-muted">–</span>
          <Side label={away} value={awayScore} onChange={setAwayScore} />
        </div>

        {candidates.length > 0 && (
          <label className="block text-sm">
            <span className="font-semibold">Ton buteur</span> <span className="text-muted">(+2 points s&apos;il marque)</span>
            {/* Détachée du formulaire (attribut form) : la remise à zéro après l'envoi la vidait à l'écran
                alors que le buteur était enregistré. La valeur part par le champ caché scorer_id. */}
            <select className="input mt-1" form={`buteur-${matchId}`} value={scorer} onChange={(e) => setScorer(e.target.value)}>
              <option value="">Pas de buteur</option>
              {candidates.map((c) => (
                <option key={c.player_id} value={c.player_id}>
                  {c.shirt_number != null ? `${c.shirt_number}. ` : ""}{c.display_name}
                </option>
              ))}
            </select>
          </label>
        )}

        <button className={saved ? "btn-ghost w-full" : "btn-primary w-full"} disabled={saved}>
          {saved ? "✓ Pronostic enregistré" : initial ? "Modifier mon pronostic" : "Valider mon pronostic"}
        </button>
      </div>
    </ActionForm>
  );
}
