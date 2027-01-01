import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteAbsence } from "@/actions/absences";
import { fmtDateOnly, parisToday } from "@/lib/dates";
import { AbsenceForm } from "./AbsenceForm";

export const metadata = { title: "Absences" };

type Absence = { id: string; player_id: string; starts_on: string; ends_on: string; reason: string | null };

export default async function Page() {
  const v = await requireActive();
  const supabase = await createClient();

  // Mes enfants, et moi si je joue
  const { data: g } = await supabase.from("guardians").select("player_id").eq("user_id", v.profile.id);
  const childIds = (g ?? []).map((r) => r.player_id);
  const { data: players } = await supabase
    .from("players")
    .select("id, first_name, last_name, user_id")
    .or(`user_id.eq.${v.profile.id}${childIds.length ? `,id.in.(${childIds.join(",")})` : ""}`)
    .order("first_name");
  const mine = (players ?? []).filter((p) => p.user_id === v.profile.id || childIds.includes(p.id));

  const today = parisToday();
  const { data: rows } = mine.length
    ? await supabase
        .from("player_absences")
        .select("id, player_id, starts_on, ends_on, reason")
        .in("player_id", mine.map((p) => p.id))
        .gte("ends_on", today)
        .order("starts_on")
    : { data: [] as Absence[] };
  const absences = (rows ?? []) as Absence[];
  const nameOf = (id: string) => {
    const p = mine.find((x) => x.id === id);
    return p ? (p.user_id === v.profile.id ? "Moi" : p.first_name) : "";
  };

  return (
    <main>
      <Header
        title="Absences"
        subtitle="Vacances, blessure, week-end en famille : préviens l'éducateur à l'avance."
        back="/famille"
      />
      <div className="space-y-4 p-4">
        {!mine.length ? (
          <Empty>
            Aucun joueur n&apos;est rattaché à ton compte. Un dirigeant fait le lien entre parents et enfants.
          </Empty>
        ) : (
          <>
            <AbsenceForm
              players={mine.map((p) => ({ id: p.id, name: p.user_id === v.profile.id ? `Moi (${p.first_name})` : p.first_name }))}
              today={today}
            />

            <section className="card space-y-2">
              <h2 className="h2">Absences à venir</h2>
              {!absences.length && <p className="text-sm text-muted">Aucune absence prévue.</p>}
              <ul className="divide-y divide-line">
                {absences.map((a) => (
                  <li key={a.id} className="flex items-start justify-between gap-3 py-2.5 text-sm">
                    <div>
                      <div className="font-semibold">
                        {mine.length > 1 && `${nameOf(a.player_id)} · `}
                        {a.starts_on === a.ends_on
                          ? `le ${fmtDateOnly(a.starts_on)}`
                          : `du ${fmtDateOnly(a.starts_on)} au ${fmtDateOnly(a.ends_on)}`}
                      </div>
                      {a.reason && <div className="text-xs text-muted">{a.reason}</div>}
                    </div>
                    <form action={deleteAbsence}>
                      <input type="hidden" name="absence_id" value={a.id} />
                      <ConfirmButton className="text-xs text-red-600 underline" message="Supprimer cette absence ?">
                        Supprimer
                      </ConfirmButton>
                    </form>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted">
                Supprimer une absence ne change pas les convocations déjà marquées « absent » : si ton enfant peut
                finalement venir, réponds « présent » sur la page du{" "}
                <Link href="/matchs" className="underline">match</Link>.
              </p>
            </section>
          </>
        )}
      </div>
    </main>
  );
}
