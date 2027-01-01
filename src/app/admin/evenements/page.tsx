import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/dates";
import { EventForm } from "./EventForm";

export const metadata = { title: "Événements" };

export default async function Page() {
  await requireAdmin();
  const supabase = await createClient();
  const { data: events } = await supabase
    .from("club_events")
    .select("id, title, starts_at, capacity, registration_open")
    .order("starts_at", { ascending: false })
    .limit(40);

  return (
    <main>
      <Header title="Événements" back="/admin" />
      <div className="space-y-4 p-4">
        <section className="space-y-2">
          <h2 className="h2">Nouvel événement</h2>
          <EventForm />
        </section>
        <section className="space-y-2">
          <h2 className="h2">Tous les événements</h2>
          {!events?.length && <Empty>Aucun événement.</Empty>}
          {events?.map((e) => (
            <Link key={e.id} href={`/admin/evenements/${e.id}`} className="card flex items-center justify-between py-3">
              <div>
                <div className="font-semibold">{e.title}</div>
                <div className="text-sm text-muted">{fmtDateTime(e.starts_at)}</div>
              </div>
              <span className="text-muted">›</span>
            </Link>
          ))}
        </section>
      </div>
    </main>
  );
}
