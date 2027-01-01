"use client";

import { useActionState, useState } from "react";
import { saveClubSettings, startSeason } from "@/actions/bureau";
import { FormError, Notice } from "@/components/ui-base";
import { SubmitButton } from "@/components/SubmitButton";

type Settings = {
  name: string; shortName: string; motto: string; primary: string; accent: string;
  stadiumName: string; stadiumAddress: string; stadiumAccess: string; homeTeam: string; feesByStaff: boolean;
};

export function ClubSettingsForm({ club, teams }: { club: Settings; teams: string[] }) {
  const [state, action, pending] = useActionState(saveClubSettings, undefined);
  const [primary, setPrimary] = useState(club.primary);
  const [accent, setAccent] = useState(club.accent);
  return (
    <form action={action} className="card space-y-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <div>
          <label className="label" htmlFor="name">Nom du club</label>
          <input id="name" name="name" className="input" defaultValue={club.name} required minLength={2} maxLength={80} />
        </div>
        <div>
          <label className="label" htmlFor="short_name">Nom court</label>
          <input id="short_name" name="short_name" className="input" defaultValue={club.shortName} required maxLength={8} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="motto">Devise (sous le nom, en haut de l&apos;appli)</label>
        <input id="motto" name="motto" className="input" defaultValue={club.motto} maxLength={80} placeholder="Allez le club !" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        {(
          [
            ["primary_color", "Couleur principale", primary, setPrimary],
            ["accent_color", "Couleur d'accent", accent, setAccent],
          ] as const
        ).map(([name, label, value, set]) => (
          <div key={name}>
            <label className="label" htmlFor={name}>{label}</label>
            <div className="flex items-center gap-2">
              <input type="color" aria-label={`${label} (palette)`} value={value} onChange={(e) => set(e.target.value)} className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border border-line bg-card p-1" />
              <input id={name} name={name} className="input font-mono" value={value} onChange={(e) => set(e.target.value)} pattern="#[0-9a-fA-F]{6}" required />
            </div>
          </div>
        ))}
      </div>
      {/* Aperçu : la tuile et le bouton tels qu'ils apparaîtront */}
      <div className="flex items-center gap-3 rounded-2xl p-3" style={{ background: `color-mix(in srgb, ${primary} 8%, #fff)` }} aria-hidden="true">
        <span className="flex h-10 w-10 items-center justify-center rounded-full font-sport font-bold text-white" style={{ background: primary }}>{club.shortName.slice(0, 3)}</span>
        <span className="rounded-full px-3 py-1 text-xs font-bold" style={{ background: accent, color: `color-mix(in srgb, ${primary} 36%, #0b0f14)` }}>Aperçu</span>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="stadium_name">Stade</label>
          <input id="stadium_name" name="stadium_name" className="input" defaultValue={club.stadiumName} maxLength={120} />
        </div>
        <div>
          <label className="label" htmlFor="home_team">Équipe phare (affiche de l&apos;accueil)</label>
          <select id="home_team" name="home_team" className="input" defaultValue={club.homeTeam}>
            <option value="">Aucune</option>
            {teams.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="stadium_address">Adresse du stade</label>
        <input id="stadium_address" name="stadium_address" className="input" defaultValue={club.stadiumAddress} maxLength={200} />
      </div>
      <div>
        <label className="label" htmlFor="stadium_access">Accès, parking</label>
        <textarea id="stadium_access" name="stadium_access" className="input" rows={2} defaultValue={club.stadiumAccess} maxLength={500} />
      </div>

      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="fees_by_staff" defaultChecked={club.feesByStaff} className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--club-primary)]" />
        <span>
          <span className="block font-semibold">Les éducateurs cochent les cotisations</span>
          <span className="text-muted">Décoché : seuls le trésorier et les dirigeants les modifient, les éducateurs les voient.</span>
        </span>
      </label>

      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-primary w-full" disabled={pending}>{pending ? "Enregistrement…" : "Enregistrer les réglages"}</SubmitButton>
    </form>
  );
}

export function SeasonForm({ current, next, rostered, staff }: { current: string; next: string; rostered: number; staff: number }) {
  const [state, action, pending] = useActionState(startSeason, undefined);
  return (
    <form action={action} className="card space-y-3">
      <input type="hidden" name="season" value={next} />
      <p className="text-sm">
        Passer de <b>{current}</b> à <b>{next}</b>.
      </p>
      <ul className="list-disc space-y-1 pl-5 text-xs text-muted">
        <li>Les dossiers de licence repartent de zéro ; ceux de {current} sont conservés.</li>
        <li>Les matchs, les statistiques et les comptes ne bougent pas.</li>
        <li>L&apos;import du calendrier FFF de la nouvelle saison se fait ensuite.</li>
      </ul>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="clear_rosters" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--club-primary)]" />
        <span>
          Vider les effectifs ({rostered} joueur{rostered > 1 ? "s" : ""} placé{rostered > 1 ? "s" : ""})
          <span className="block text-xs text-muted">Les joueurs restent dans le club, à replacer dans leur nouvelle catégorie. Les parents ne voient plus l&apos;équipe tant que l&apos;enfant n&apos;est pas replacé.</span>
        </span>
      </label>
      <label className="flex items-start gap-3 text-sm">
        <input type="checkbox" name="clear_staff" className="mt-0.5 h-5 w-5 shrink-0 accent-[var(--club-primary)]" />
        <span>
          Retirer l&apos;encadrement des équipes ({staff} rattachement{staff > 1 ? "s" : ""})
          <span className="block text-xs text-muted">Les comptes des éducateurs restent validés.</span>
        </span>
      </label>
      <div>
        <label className="label" htmlFor="confirm">Recopie « {next} » pour confirmer</label>
        <input id="confirm" name="confirm" className="input" autoComplete="off" placeholder={next} required />
      </div>
      <FormError error={state?.error} />
      {state?.ok && <Notice>{state.ok}</Notice>}
      <SubmitButton className="btn-danger w-full" disabled={pending}>{pending ? "Passage…" : `Passer à la saison ${next}`}</SubmitButton>
    </form>
  );
}
