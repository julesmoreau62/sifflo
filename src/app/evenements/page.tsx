import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDateTime, nowMs } from "@/lib/dates";

export const metadata = { title: "Événements" };

export default async function Page() {
  const v = await getViewer();
  const supabase = await createClient();
  const since = new Date(nowMs() - 6 * 3600e3).toISOString();
  const { data: events } = await supabase
    .from("club_events")
    .select("id, title, category, starts_at, place, price, capacity, registration_open")
    .gte("starts_at", since)
    .order("starts_at");

  return (
    <main>
      <Header title="Événements" subtitle="Loto, stages, repas, tournois…" back="/club" />
      <div className="space-y-3 p-4">
        {v?.profile.is_admin && (
          <Link href="/admin/evenements" className="btn-accent w-full">
            Gérer les événements
          </Link>
        )}
        {!events?.length && <Empty>Aucun événement à venir.</Empty>}
        {events?.map((e) => (
          <Link key={e.id} href={`/evenements/${e.id}`} className="card block space-y-1">
            <div className="flex items-center gap-2 text-xs text-muted">
              {e.category && <span className="chip bg-line text-ink">{e.category}</span>}
              <span className="first-letter:uppercase">{fmtDateTime(e.starts_at)}</span>
            </div>
            <div className="font-semibold">{e.title}</div>
            <div className="text-sm text-muted">
              {[e.place, e.price].filter(Boolean).join(" · ")}
              {e.registration_open ? "" : " · Inscriptions fermées"}
            </div>
          </Link>
        ))}
      </div>
    </main>
  );
}
