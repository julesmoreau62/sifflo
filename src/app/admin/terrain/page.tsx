import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { ConfirmButton } from "@/components/ConfirmButton";
import { closeFields, reopenFields } from "@/actions/fields";
import { fixtureLabel, isPlateau } from "@/lib/matches";
import { fmtDay, fmtDateOnly, fmtTime, parisLocalToISO, parisToday } from "@/lib/dates";
import { getClub } from "@/lib/club";

export const metadata = { title: "Terrain impraticable" };

const REASONS = ["Terrain impraticable", "Arrêté municipal", "Terrain gelé", "Alerte météo"];

/** « 2026-11-14 » + n jours (dates sans heure, calcul en UTC pour éviter les changements d'heure) */
function addDays(ymd: string, n: number) {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export default async function Page({ searchParams }: { searchParams: Promise<{ jour?: string }> }) {
  const club = await getClub();
  await requireAdmin();
  const today = parisToday();
  const asked = (await searchParams).jour ?? "";
  const day = /^\d{4}-\d{2}-\d{2}$/.test(asked) && asked >= today ? asked : today;
  const from = parisLocalToISO(`${day}T00:00`);
  const to = parisLocalToISO(`${addDays(day, 1)}T00:00`);

  const supabase = await createClient();
  const [{ data: closures }, { data: matches }, { data: trainings }] = await Promise.all([
    supabase.from("field_closures").select("day, reason, match_status, match_ids, training_ids").gte("day", today).order("day"),
    supabase
      .from("matches")
      .select("id, kind, opponent, is_home, kickoff, time_tbc, status, teams(short_name)")
      .eq("is_home", true)
      .gte("kickoff", from)
      .lt("kickoff", to)
      .order("kickoff"),
    supabase
      .from("trainings")
      .select("id, starts_at, place, cancelled, teams(short_name)")
      .gte("starts_at", from)
      .lt("starts_at", to)
      .order("starts_at"),
  ]);
  const closed = closures?.find((c) => c.day === day);
  const short = (t: unknown) => (t as { short_name: string } | null)?.short_name ?? "";
  const openMatches = (matches ?? []).filter((m) => m.status === "scheduled");
  const openTrainings = (trainings ?? []).filter((t) => !t.cancelled);

  return (
    <main>
      <Header title="Terrain impraticable" subtitle="Tout annuler pour une journée, en un geste" back="/admin" />
      <div className="space-y-5 p-4">
        <form className="card flex items-end gap-2">
          <label className="flex-1 space-y-1">
            <span className="text-sm font-semibold">Journée</span>
            <input className="input" type="date" name="jour" defaultValue={day} min={today} />
          </label>
          <button className="btn-ghost">Afficher</button>
        </form>
        <div className="flex flex-wrap gap-2">
          {[0, 1, 2].map((n) => {
            const d = addDays(today, n);
            return (
              <Link key={d} href={`/admin/terrain?jour=${d}`} className={`chip border px-3 py-1.5 text-sm ${d === day ? "border-club bg-club text-white" : "border-line bg-card"}`}>
                {n === 0 ? "Aujourd'hui" : n === 1 ? "Demain" : fmtDateOnly(d)}
              </Link>
            );
          })}
        </div>

        {closed ? (
          <section className="card space-y-3 border-l-[3px] border-l-red-600">
            <div>
              <p className="eyebrow text-muted">Terrains fermés</p>
              <h2 className="mt-1 font-bold first-letter:uppercase">{fmtDay(`${day}T12:00:00Z`)} · {closed.reason}</h2>
              <p className="mt-1 text-sm text-muted">
                {closed.match_ids.length} match{closed.match_ids.length > 1 ? "s" : ""} {closed.match_status === "postponed" ? "reporté" : "annulé"}
                {closed.match_ids.length > 1 ? "s" : ""}, {closed.training_ids.length} entraînement{closed.training_ids.length > 1 ? "s" : ""} annulé
                {closed.training_ids.length > 1 ? "s" : ""}. Le bandeau est affiché sur l&apos;accueil.
              </p>
            </div>
            <ActionForm action={reopenFields}>
              <input type="hidden" name="day" value={day} />
              <ConfirmButton
                className="btn-ghost w-full"
                message="Rouvrir les terrains ? Les matchs et séances annulés par cette fermeture seront rétablis et les familles prévenues."
              >
                Rouvrir les terrains
              </ConfirmButton>
            </ActionForm>
          </section>
        ) : !openMatches.length && !openTrainings.length ? (
          <Empty>Aucun match à domicile ni entraînement prévu ce jour-là.</Empty>
        ) : (
          <ActionForm action={closeFields} className="space-y-4">
            <input type="hidden" name="day" value={day} />
            <section className="space-y-2">
              <h2 className="h2 first-letter:uppercase">{fmtDay(`${day}T12:00:00Z`)}</h2>
              {openMatches.map((m) => (
                <label key={m.id} className="card flex items-center gap-3 py-3">
                  <input type="checkbox" name="match_ids" value={m.id} defaultChecked className="h-5 w-5" />
                  <div>
                    <div className="font-semibold">{short(m.teams)} · {fixtureLabel(m, club)}</div>
                    <div className="text-sm text-muted">{isPlateau(m) ? "Plateau chez nous" : "Match à domicile"} · {m.time_tbc ? "À conf." : fmtTime(m.kickoff)}</div>
                  </div>
                </label>
              ))}
              {openTrainings.map((t) => (
                <label key={t.id} className="card flex items-center gap-3 py-3">
                  <input type="checkbox" name="training_ids" value={t.id} defaultChecked className="h-5 w-5" />
                  <div>
                    <div className="font-semibold">Entraînement · {short(t.teams)}</div>
                    <div className="text-sm text-muted">{fmtTime(t.starts_at)}{t.place ? ` · ${t.place}` : ""}</div>
                  </div>
                </label>
              ))}
              <p className="text-xs text-muted">Les matchs à l&apos;extérieur ne sont pas concernés. Décoche ce qui se joue ailleurs.</p>
            </section>

            <section className="card space-y-3">
              <label className="block space-y-1">
                <span className="text-sm font-semibold">Motif</span>
                <input className="input" name="reason" list="field-reasons" defaultValue={REASONS[0]} maxLength={120} required />
                <datalist id="field-reasons">
                  {REASONS.map((r) => <option key={r} value={r} />)}
                </datalist>
              </label>
              {openMatches.length > 0 && (
                <fieldset className="space-y-1">
                  <legend className="text-sm font-semibold">Les matchs sont</legend>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="radio" name="match_status" value="postponed" defaultChecked /> Reportés (à rejouer, cas habituel du district)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input type="radio" name="match_status" value="cancelled" /> Annulés
                  </label>
                </fieldset>
              )}
              {!openMatches.length && <input type="hidden" name="match_status" value="postponed" />}
              <ConfirmButton
                className="btn-primary w-full"
                message="Fermer les terrains ? Les éléments cochés seront annulés et une notification envoyée à chaque famille concernée."
              >
                Fermer les terrains et prévenir
              </ConfirmButton>
            </section>
          </ActionForm>
        )}

        {closures && closures.filter((c) => c.day !== day).length > 0 && (
          <section className="space-y-2">
            <h2 className="h2">Autres fermetures à venir</h2>
            {closures.filter((c) => c.day !== day).map((c) => (
              <Link key={c.day} href={`/admin/terrain?jour=${c.day}`} className="card flex items-center justify-between py-3">
                <span className="font-semibold">{fmtDateOnly(c.day)} · {c.reason}</span>
                <span className="text-muted">›</span>
              </Link>
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
