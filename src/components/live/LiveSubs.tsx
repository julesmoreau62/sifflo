import Link from "next/link";
import { addSubstitution, deleteSubstitution } from "@/actions/lineup";
import { ConfirmButton } from "@/components/ConfirmButton";
import { LiveForm } from "./LiveForm";
import { fairPlayAlerts } from "@/lib/lineup";

type P = { id: string; name: string; minutes: number };
type S = { id: string; minute: number; out: string; in: string };

/**
 * Changements, pour l'encadrement : pendant le direct (minute prise au clic) ou après coup
 * (minute à saisir). Le temps de jeu de chacun sur le match s'affiche pour garder l'équité.
 */
export function LiveSubs({
  matchId,
  field,
  bench,
  subs,
  askMinute = false,
  live = false,
  fairPlay = false,
  now,
  total,
}: {
  matchId: string;
  live?: boolean;
  /** Équité du temps de jeu suivie (football à 8, jusqu'aux U13). */
  fairPlay?: boolean;
  now: number;
  total: number;
  field: P[];
  bench: P[];
  subs: S[];
  askMinute?: boolean;
}) {
  const hidden = <input type="hidden" name="match_id" value={matchId} />;
  const half = Math.ceil(total / 2);
  const opt = (p: P) => (
    <option key={p.id} value={p.id}>
      {fairPlay && p.minutes < half ? "⚠️ " : ""}
      {p.name} · {p.minutes}&apos;
    </option>
  );
  const alerts = fairPlay && live ? fairPlayAlerts(bench, now, total) : [];
  const shortAfter = fairPlay && !live ? [...field, ...bench].filter((p) => p.minutes < half).sort((a, b) => a.minutes - b.minutes) : [];

  return (
    <section className="card space-y-3">
      <h2 className="h2">Changements</h2>
      {alerts.length > 0 && (
        <div className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          <p className="font-semibold">Moins de la moitié du match ({half}&apos;)</p>
          <ul className="mt-1 space-y-0.5">
            {alerts.map((a) => (
              <li key={a.id} className="flex justify-between gap-2">
                <span>{a.name} · {a.minutes}&apos;</span>
                <span className={a.late ? "font-semibold text-red-700" : "tabular-nums"}>
                  {a.late ? "ne peut plus l'atteindre" : `à faire entrer avant la ${a.latest}e`}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {shortAfter.length > 0 && (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
          Sous la moitié du match ({half}&apos;) : {shortAfter.map((p) => `${p.name} (${p.minutes}')`).join(", ")}.
        </p>
      )}
      {bench.length > 0 && field.length > 0 ? (
        <LiveForm action={addSubstitution} className="space-y-2">
          {hidden}
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">
              Sort
              <select name="player_out" className="input mt-1" required defaultValue="">
                <option value="" disabled>Choisir…</option>
                {field.map(opt)}
              </select>
            </label>
            <label className="text-xs text-muted">
              Entre
              <select name="player_in" className="input mt-1" required defaultValue="">
                <option value="" disabled>Choisir…</option>
                {bench.map(opt)}
              </select>
            </label>
          </div>
          {askMinute && (
            <input className="input" type="number" name="minute" min={0} max={200} placeholder="Minute du changement" required />
          )}
          <button className="btn-primary w-full">🔁 Valider le changement</button>
        </LiveForm>
      ) : (
        <p className="text-sm text-muted">
          {field.length ? "Aucun remplaçant sur le banc." : "Aucun joueur sur le terrain."}{" "}
          <Link href={`/matchs/${matchId}/compo`} className="underline">Modifier la composition</Link>
        </p>
      )}

      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Temps de jeu sur ce match</summary>
        <ul className="mt-2 divide-y divide-line">
          {[...field.map((p) => ({ ...p, on: true })), ...bench.map((p) => ({ ...p, on: false }))]
            .sort((a, b) => a.minutes - b.minutes)
            .map((p) => (
              <li key={p.id} className="flex justify-between py-1.5">
                <span>
                  {p.on ? "🟢 " : "⚪ "}
                  {p.name}
                </span>
                <span className="tabular-nums text-muted">{p.minutes}&apos;</span>
              </li>
            ))}
        </ul>
      </details>

      {subs.length > 0 && (
        <ul className="divide-y divide-line text-sm">
          {subs.map((s) => (
            <li key={s.id} className="flex items-center justify-between py-1.5">
              <span>
                <span className="mr-2 inline-block w-8 text-right text-muted">{s.minute}&apos;</span>
                🔁 {s.in} <span className="text-muted">pour</span> {s.out}
              </span>
              <LiveForm action={deleteSubstitution}>
                {hidden}
                <input type="hidden" name="sub_id" value={s.id} />
                <ConfirmButton className="text-xs text-red-600" message="Annuler ce changement ?">
                  Annuler
                </ConfirmButton>
              </LiveForm>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
