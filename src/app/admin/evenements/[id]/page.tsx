import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { deleteClubEvent, deleteRegistration } from "@/actions/events";
import { fmtDateTime } from "@/lib/dates";
import { EventForm } from "../EventForm";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireAdmin();
  const supabase = await createClient();
  const [{ data: e }, { data: regs }] = await Promise.all([
    supabase.from("club_events").select("*").eq("id", id).maybeSingle(),
    supabase.from("event_registrations").select("*").eq("event_id", id).order("created_at"),
  ]);
  if (!e) notFound();
  const total = (regs ?? []).reduce((n, r) => n + r.participants, 0);

  return (
    <main>
      <Header title={e.title} subtitle={fmtDateTime(e.starts_at)} back="/admin/evenements" />
      <div className="space-y-5 p-4">
        <Link href={`/evenements/${id}`} className="btn-ghost w-full">
          Voir la page publique
        </Link>

        <section className="space-y-2">
          <div className="flex items-baseline justify-between">
            <h2 className="h2">
              Inscrits · {total} participant{total > 1 ? "s" : ""}
              {e.capacity ? ` / ${e.capacity}` : ""}
            </h2>
            {!!regs?.length && (
              <a href={`/admin/evenements/${id}/inscrits.csv`} className="text-sm underline">
                Exporter (CSV)
              </a>
            )}
          </div>
          {!regs?.length && <Empty>Aucune inscription pour l&apos;instant.</Empty>}
          {regs?.map((r) => (
            <div key={r.id} className="card space-y-1 py-3 text-sm">
              <div className="flex justify-between">
                <span className="font-semibold">
                  {r.name} · {r.participants} pers.
                </span>
                <form action={deleteRegistration}>
                  <input type="hidden" name="registration_id" value={r.id} />
                  <input type="hidden" name="event_id" value={id} />
                  <ConfirmButton className="text-xs text-red-600" message={`Supprimer l'inscription de ${r.name} ?`}>
                    Supprimer
                  </ConfirmButton>
                </form>
              </div>
              <div className="text-muted">
                <a href={`mailto:${r.email}`} className="underline">
                  {r.email}
                </a>
                {r.phone && (
                  <>
                    {" · "}
                    <a href={`tel:${r.phone}`} className="underline">
                      {r.phone}
                    </a>
                  </>
                )}
              </div>
              {r.notes && <div className="text-muted">« {r.notes} »</div>}
            </div>
          ))}
        </section>

        <section className="space-y-2">
          <h2 className="h2">Modifier</h2>
          <EventForm e={e} />
        </section>

        <form action={deleteClubEvent}>
          <input type="hidden" name="id" value={id} />
          <ConfirmButton className="btn-danger w-full" message="Supprimer l'événement et toutes ses inscriptions ?">
            Supprimer l&apos;événement
          </ConfirmButton>
        </form>
      </div>
    </main>
  );
}
