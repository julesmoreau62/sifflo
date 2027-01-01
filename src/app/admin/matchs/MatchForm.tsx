"use client";

import { useState } from "react";
import { saveMatch } from "@/actions/matches";
import { isoToParisLocal } from "@/lib/dates";
import { SubmitButton } from "@/components/SubmitButton";

type M = {
  id?: string;
  team_id?: string;
  kind?: string | null;
  opponent?: string;
  is_home?: boolean;
  kickoff?: string;
  ends_at?: string | null;
  time_tbc?: boolean;
  venue?: string | null;
  address?: string | null;
  competition?: string | null;
  notes?: string | null;
};

type Team = { id: string; name: string; category?: string | null };

/** Les équipes de football d'animation (catégorie « … plateaux ») passent par défaut en plateau. */
const playsPlateaux = (t?: Team) => !!t?.category && /plateau/i.test(t.category);

const toggle =
  "btn-ghost has-[:checked]:border-club has-[:checked]:bg-club has-[:checked]:text-white dark:has-[:checked]:border-accent dark:has-[:checked]:bg-accent dark:has-[:checked]:text-club";

export function MatchForm({ m = {}, teams }: { m?: M; teams: Team[] }) {
  const firstTeam = m.team_id ?? teams[0]?.id;
  const [kind, setKind] = useState<"match" | "plateau">(
    m.kind === "plateau" || (!m.id && playsPlateaux(teams.find((t) => t.id === firstTeam))) ? "plateau" : "match",
  );
  const plateau = kind === "plateau";
  const endTime = m.ends_at ? isoToParisLocal(m.ends_at).slice(11, 16) : "";

  return (
    <form action={saveMatch} className="card space-y-3">
      {m.id && <input type="hidden" name="id" value={m.id} />}
      <div>
        <label className="label">Équipe</label>
        <select
          className="input"
          name="team_id"
          defaultValue={firstTeam}
          required
          onChange={(e) => {
            if (!m.id) setKind(playsPlateaux(teams.find((t) => t.id === e.target.value)) ? "plateau" : "match");
          }}
        >
          {teams.map((t) => (
            <option key={t.id} value={t.id}>
              {t.name}
            </option>
          ))}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className={toggle}>
          <input type="radio" name="kind" value="match" checked={!plateau} onChange={() => setKind("match")} className="sr-only" />
          Match
        </label>
        <label className={toggle}>
          <input type="radio" name="kind" value="plateau" checked={plateau} onChange={() => setKind("plateau")} className="sr-only" />
          Plateau
        </label>
      </div>
      {plateau && (
        <p className="text-xs text-muted">
          Plateau U7, U9 ou U11 : plusieurs clubs sur un même lieu, sans score ni classement. Convocation, covoiturage et
          absences fonctionnent comme pour un match.
        </p>
      )}
      <div>
        <label className="label">{plateau ? "Clubs présents (facultatif)" : "Adversaire"}</label>
        <input
          className="input"
          name="opponent"
          defaultValue={m.opponent}
          required={!plateau}
          placeholder={plateau ? "ex. Arques, Wizernes, Blendecques" : "ex. AS Voisins"}
        />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <label className={toggle}>
          <input type="radio" name="is_home" value="1" defaultChecked={m.is_home ?? true} className="sr-only" />
          {plateau ? "Chez nous" : "Domicile"}
        </label>
        <label className={toggle}>
          <input type="radio" name="is_home" value="0" defaultChecked={m.is_home === false} className="sr-only" />
          {plateau ? "Ailleurs" : "Extérieur"}
        </label>
      </div>
      <div>
        <label className="label">{plateau ? "Début" : "Coup d'envoi"}</label>
        <input
          className="input"
          type="datetime-local"
          name="kickoff"
          defaultValue={m.kickoff ? isoToParisLocal(m.kickoff) : ""}
          required
        />
        {plateau && (
          <label className="mt-2 block">
            <span className="label">Fin (facultatif)</span>
            <input className="input" type="time" name="ends_time" defaultValue={endTime} />
          </label>
        )}
        <label className="mt-2 flex items-center gap-2 text-sm text-muted">
          <input type="checkbox" name="time_tbc" defaultChecked={m.time_tbc} /> Horaire à confirmer
        </label>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <input
          className="input"
          name="competition"
          defaultValue={m.competition ?? ""}
          placeholder={plateau ? "Foot à 5, à 8…" : "Championnat, Coupe…"}
        />
        <input className="input" name="venue" defaultValue={m.venue ?? ""} placeholder="Stade" />
      </div>
      <input className="input" name="address" defaultValue={m.address ?? ""} placeholder="Adresse (pour l'itinéraire)" />
      <textarea className="input" name="notes" rows={2} defaultValue={m.notes ?? ""} placeholder="Infos (facultatif)" />
      <SubmitButton className="btn-primary w-full">{m.id ? "Enregistrer" : plateau ? "Créer le plateau" : "Créer le match"}</SubmitButton>
      {m.id && (
        <p className="text-xs text-muted">
          Si tu changes l&apos;horaire, le rendez-vous de la convocation est décalé d&apos;autant et l&apos;équipe est
          prévenue.
        </p>
      )}
    </form>
  );
}
