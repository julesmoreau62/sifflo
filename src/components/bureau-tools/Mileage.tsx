"use client";

import { KM_SCALE, KM_SCALE_YEAR, kmAllowance, taxReduction } from "@/lib/bureau-tools";
import { eur, Field, num, PrintBtn, Sheet, Stat, useStored, type ToolsClub } from "./shared";

type Trip = { id: string; date: string; reason: string; km: string };
type State = { name: string; cv: number; electric: boolean; mode: "abandon" | "remboursement"; trips: Trip[] };

const EMPTY: State = { name: "", cv: 2, electric: false, mode: "abandon", trips: [{ id: "t1", date: "", reason: "", km: "" }] };

/** Frais kilométriques d'un bénévole : note de frais ou abandon de frais (don), à imprimer et signer. */
export function Mileage({ club }: { club: ToolsClub }) {
  const [s, setS] = useStored<State>("kilometres", EMPTY);
  const patch = (p: Partial<State>) => setS((prev) => ({ ...prev, ...p }));
  const setTrip = (id: string, p: Partial<Trip>) => setS((prev) => ({ ...prev, trips: prev.trips.map((t) => (t.id === id ? { ...t, ...p } : t)) }));

  const km = s.trips.reduce((t, x) => t + Math.max(0, num(x.km)), 0);
  const amount = kmAllowance(km, s.cv, s.electric);
  const abandon = s.mode === "abandon";
  const today = new Date().toLocaleDateString("fr-FR");

  return (
    <div className="space-y-5">
      <div className="no-print space-y-4">
        <p className="text-sm text-muted">
          Barème kilométrique des salariés ({KM_SCALE_YEAR}), que l&apos;administration applique aussi aux bénévoles. Il change rarement : vérifiez-le chaque année sur service-public.fr. Rien n&apos;est envoyé : la note reste sur cet appareil.
        </p>
        <div className="card grid gap-4 sm:grid-cols-2">
          <Field label="Bénévole">
            <input className="input" value={s.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Prénom Nom" />
          </Field>
          <Field label="Puissance du véhicule">
            <select className="input" value={s.cv} onChange={(e) => patch({ cv: Number(e.target.value) })}>
              {KM_SCALE.map((k, i) => (
                <option key={k.cv} value={i}>{k.cv}</option>
              ))}
            </select>
          </Field>
          <Field label="Choix du bénévole">
            <select className="input" value={s.mode} onChange={(e) => patch({ mode: e.target.value as State["mode"] })}>
              <option value="abandon">Don au club (abandon de frais)</option>
              <option value="remboursement">Remboursement</option>
            </select>
          </Field>
          <label className="flex items-center gap-3 self-end py-3">
            <input type="checkbox" checked={s.electric} onChange={(e) => patch({ electric: e.target.checked })} className="h-5 w-5 accent-(--club-readable)" />
            <span className="text-sm">Véhicule électrique (+ 20 %)</span>
          </label>
        </div>

        <div className="card space-y-3">
          <h3 className="h2 !mb-0">Trajets</h3>
          {s.trips.map((t) => (
            <div key={t.id} className="grid grid-cols-[1fr_5.5rem] gap-2 sm:grid-cols-[9rem_1fr_6rem_auto]">
              <input className="input col-span-2 sm:col-span-1" type="date" value={t.date} onChange={(e) => setTrip(t.id, { date: e.target.value })} aria-label="Date" />
              <input className="input" value={t.reason} onChange={(e) => setTrip(t.id, { reason: e.target.value })} placeholder="Motif (ex. match U13 à Calais, aller-retour)" aria-label="Motif" />
              <input className="input" inputMode="decimal" value={t.km} onChange={(e) => setTrip(t.id, { km: e.target.value })} placeholder="km" aria-label="Kilomètres" />
              <button
                type="button"
                className="text-xs text-muted underline sm:self-center"
                onClick={() => setS((prev) => ({ ...prev, trips: prev.trips.length > 1 ? prev.trips.filter((x) => x.id !== t.id) : prev.trips }))}
              >
                Retirer
              </button>
            </div>
          ))}
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn-ghost" onClick={() => setS((prev) => ({ ...prev, trips: [...prev.trips, { id: `t${Date.now()}`, date: "", reason: "", km: "" }] }))}>
              Ajouter un trajet
            </button>
            <button type="button" className="btn-ghost" onClick={() => setS(EMPTY)}>
              Nouvelle note
            </button>
          </div>
        </div>

        <div className="card divide-y divide-line !py-1">
          <Stat label="Kilomètres" value={`${km.toLocaleString("fr-FR")} km`} />
          <Stat label={abandon ? "Montant du don" : "À rembourser"} value={eur(amount)} strong />
          {abandon && <Stat label="Réduction d'impôt du bénévole (66 %)" value={eur(taxReduction(amount))} />}
        </div>
        {abandon && (
          <p className="text-sm text-muted">
            L&apos;abandon de frais ouvre droit à la réduction d&apos;impôt seulement si le club peut délivrer des reçus de dons (association d&apos;intérêt général) : le trésorier remet ensuite un reçu fiscal (Cerfa 11580). Le calcul suppose moins de 5 000 km de bénévolat dans l&apos;année ; au-delà, le barème diminue.
          </p>
        )}
        <PrintBtn label="Imprimer la note à signer" />
      </div>

      <Sheet>
        <div className="space-y-5 text-sm leading-relaxed">
          <div>
            <p className="font-sport text-xl font-bold uppercase">{club.name}</p>
            <p className="text-muted">{[club.legalForm, club.address].filter(Boolean).join(" · ")}</p>
          </div>
          <h2 className="font-sport text-2xl font-bold uppercase">{abandon ? "Abandon de frais par un bénévole" : "Note de frais kilométriques"}</h2>
          <p>
            Bénévole : <b>{s.name || "…………………………"}</b> · Véhicule : {KM_SCALE[s.cv]?.cv}
            {s.electric ? ", électrique" : ""}
          </p>
          <table className="w-full">
            <thead className="border-b border-line text-left text-xs text-muted">
              <tr>
                <th className="py-1.5 font-semibold">Date</th>
                <th className="py-1.5 font-semibold">Motif du déplacement</th>
                <th className="py-1.5 text-right font-semibold">km</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {s.trips.map((t) => (
                <tr key={t.id}>
                  <td className="py-1.5">{t.date ? new Date(`${t.date}T12:00:00`).toLocaleDateString("fr-FR") : ""}</td>
                  <td className="py-1.5">{t.reason}</td>
                  <td className="py-1.5 text-right tabular-nums">{num(t.km) || ""}</td>
                </tr>
              ))}
              <tr className="font-bold">
                <td className="py-1.5" colSpan={2}>Total ({KM_SCALE_YEAR}{s.electric ? ", majoré de 20 %" : ""})</td>
                <td className="py-1.5 text-right tabular-nums">{km.toLocaleString("fr-FR")} km · {eur(amount)}</td>
              </tr>
            </tbody>
          </table>
          {abandon ? (
            <p>
              Je soussigné(e) {s.name || "…………………………"} certifie avoir engagé ces frais pour les besoins de l&apos;activité du {club.name}, à titre bénévole, et renonce
              expressément à leur remboursement. J&apos;en fais don à l&apos;association pour un montant de <b>{eur(amount)}</b>.
            </p>
          ) : (
            <p>
              Je soussigné(e) {s.name || "…………………………"} certifie avoir engagé ces frais pour les besoins de l&apos;activité du {club.name} et en demande le remboursement,
              soit <b>{eur(amount)}</b>.
            </p>
          )}
          <div className="grid grid-cols-2 gap-6 pt-6">
            <div>
              <p>Fait le {today}</p>
              <p className="mt-1 text-muted">Signature du bénévole</p>
              <div className="mt-2 h-16 border-b border-line" />
            </div>
            <div>
              <p>Pour le club, le trésorier</p>
              <p className="mt-1 text-muted">Visa</p>
              <div className="mt-2 h-16 border-b border-line" />
            </div>
          </div>
        </div>
      </Sheet>
    </div>
  );
}
