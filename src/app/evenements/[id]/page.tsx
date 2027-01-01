import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { fmtDay, fmtTime, nowMs } from "@/lib/dates";
import { RegisterForm } from "./RegisterForm";
import { getClub } from "@/lib/club";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await getViewer();
  const supabase = await createClient();
  const [{ data: e }, { data: taken }] = await Promise.all([
    supabase.from("club_events").select("*").eq("id", id).maybeSingle(),
    supabase.rpc("event_places_taken", { p_event: id }),
  ]);
  if (!e) notFound();

  const left = e.capacity != null ? Math.max(0, e.capacity - (taken ?? 0)) : null;
  const past = new Date(e.starts_at).getTime() < nowMs();
  const canRegister = e.registration_open && !past && (left == null || left > 0);
  const q = encodeURIComponent(e.place ?? "");

  return (
    <main>
      <Header title={e.title} subtitle={e.category ?? undefined} back="/evenements" />
      <div className="space-y-4 p-4">
        <section className="card space-y-2">
          <div className="font-semibold first-letter:uppercase">
            {fmtDay(e.starts_at)} · {fmtTime(e.starts_at)}
            {e.ends_at ? `–${fmtTime(e.ends_at)}` : ""}
          </div>
          {e.place && (
            <a className="block text-sm text-muted underline" href={`https://www.google.com/maps/dir/?api=1&destination=${q}`} target="_blank" rel="noreferrer">
              📍 {e.place}
            </a>
          )}
          {e.price && <div className="text-sm">💶 {e.price}</div>}
          {left != null && (
            <div className="text-sm">
              🎟️ {left > 0 ? `${left} place${left > 1 ? "s" : ""} restante${left > 1 ? "s" : ""}` : "Complet"} sur {e.capacity}
            </div>
          )}
          {e.description && <p className="whitespace-pre-line pt-2 text-sm leading-relaxed">{e.description}</p>}
        </section>

        {canRegister ? (
          <RegisterForm
            clubName={(await getClub()).name}
            eventId={id}
            max={Math.min(20, left ?? 20)}
            defaults={v ? { name: `${v.profile.first_name} ${v.profile.last_name}`.trim(), phone: v.profile.phone ?? "" } : undefined}
          />
        ) : (
          <p className="card text-center text-sm text-muted">
            {past ? "Cet événement est passé." : left === 0 ? "C'est complet !" : "Les inscriptions sont fermées."}
          </p>
        )}

        {v?.profile.is_admin && (
          <Link href={`/admin/evenements/${id}`} className="btn-ghost w-full">
            Gérer · voir les inscrits
          </Link>
        )}
      </div>
    </main>
  );
}
