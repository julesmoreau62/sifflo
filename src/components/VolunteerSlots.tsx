import { createClient } from "@/lib/supabase/server";
import { Empty } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { ActionForm } from "@/components/ActionForm";
import { signUpSlot, withdrawSlot, deleteSlotV } from "@/actions/volunteers";
import { fmtDay, fmtTime, nowMs } from "@/lib/dates";
import { SubmitButton } from "@/components/SubmitButton";

/** Liste des créneaux bénévoles à venir, groupés par jour. */
export async function VolunteerSlots({ viewerId, admin }: { viewerId: string; admin: boolean }) {
  const supabase = await createClient();
  const { data: slots } = await supabase
    .from("volunteer_slots")
    .select("id, title, starts_at, ends_at, needed, notes, volunteer_signups(user_id)")
    .gte("starts_at", new Date(nowMs() - 3600e3).toISOString())
    .order("starts_at")
    .limit(80);

  const all = (slots ?? []) as {
    id: string;
    title: string;
    starts_at: string;
    ends_at: string | null;
    needed: number;
    notes: string | null;
    volunteer_signups: { user_id: string }[];
  }[];
  const ids = [...new Set(all.flatMap((s) => s.volunteer_signups.map((x) => x.user_id)))];
  const { data: names } = ids.length ? await supabase.rpc("display_names", { p_ids: ids }) : { data: [] };
  const nameOf = (id: string) => (names as { id: string; display_name: string }[] | null)?.find((n) => n.id === id)?.display_name ?? "…";

  if (!all.length) return <Empty>Aucun créneau à pourvoir pour l&apos;instant. Merci !</Empty>;

  const days = new Map<string, typeof all>();
  for (const s of all) days.set(fmtDay(s.starts_at), [...(days.get(fmtDay(s.starts_at)) ?? []), s]);

  return (
    <>
      {[...days].map(([day, list]) => (
        <section key={day} className="space-y-2">
          <h2 className="h2 first-letter:uppercase">{day}</h2>
          {list.map((s) => {
            const taken = s.volunteer_signups.length;
            const mine = s.volunteer_signups.some((x) => x.user_id === viewerId);
            const full = taken >= s.needed;
            return (
              <div key={s.id} id={`creneau-${s.id}`} className="card scroll-mt-4 space-y-2 py-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold">{s.title}</div>
                    <div className="text-sm text-muted">
                      {fmtTime(s.starts_at)}
                      {s.ends_at ? `–${fmtTime(s.ends_at)}` : ""}
                      {s.notes ? ` · ${s.notes}` : ""}
                    </div>
                  </div>
                  <span className={`chip ${full ? "bg-emerald-100 text-emerald-800" : "bg-accent/20 text-ink"}`}>
                    {taken}/{s.needed}
                  </span>
                </div>
                {taken > 0 && (
                  <div className="flex flex-wrap gap-1 text-xs">
                    {s.volunteer_signups.map((x) => (
                      <span key={x.user_id} className="chip gap-1 bg-line text-ink">
                        {nameOf(x.user_id)}
                        {admin && x.user_id !== viewerId && (
                          <form action={withdrawSlot} className="inline">
                            <input type="hidden" name="slot_id" value={s.id} />
                            <input type="hidden" name="user_id" value={x.user_id} />
                            <SubmitButton className="text-red-600" aria-label="Retirer">
                              ✕
                            </SubmitButton>
                          </form>
                        )}
                      </span>
                    ))}
                  </div>
                )}
                <div className="flex gap-2">
                  {mine ? (
                    <form action={withdrawSlot} className="flex-1">
                      <input type="hidden" name="slot_id" value={s.id} />
                      <SubmitButton className="btn-ghost w-full">✓ Inscrit · se désinscrire</SubmitButton>
                    </form>
                  ) : (
                    <ActionForm action={signUpSlot} done={{ title: "Merci pour le coup de main !", detail: "Rappel la veille", xp: 10 }} className="flex-1">
                      <input type="hidden" name="slot_id" value={s.id} />
                      <SubmitButton className="btn-accent w-full" disabled={full}>
                        {full ? "Complet" : "Je m'inscris"}
                      </SubmitButton>
                    </ActionForm>
                  )}
                  {admin && (
                    <form action={deleteSlotV}>
                      <input type="hidden" name="slot_id" value={s.id} />
                      <ConfirmButton className="btn-danger" message="Supprimer ce créneau ?">
                        ✕
                      </ConfirmButton>
                    </form>
                  )}
                </div>
              </div>
            );
          })}
        </section>
      ))}
    </>
  );
}
