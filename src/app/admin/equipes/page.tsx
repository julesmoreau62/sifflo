import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { createTeam } from "@/actions/admin";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Équipes" };

export default async function Page() {
  const v = await requireStaff();
  const supabase = await createClient();
  let q = supabase.from("teams").select("id, name, short_name, category").order("sort_order").order("name");
  if (!v.profile.is_admin) q = q.in("id", v.staffTeamIds);
  const { data: teams } = await q;

  return (
    <main className="admin-wide">
      <Header title="Équipes" back="/admin" />
      <div className="space-y-3 p-4 sm:px-7 xl:grid xl:grid-cols-[minmax(0,1fr)_22rem] xl:items-start xl:gap-8 xl:space-y-0">
        <div className="space-y-3 lg:grid lg:grid-cols-2 lg:gap-3 lg:space-y-0">
          {!teams?.length && <Empty>Aucune équipe pour l&apos;instant.</Empty>}
          {teams?.map((t) => (
            <Link key={t.id} href={`/admin/equipes/${t.id}`} className="card flex items-center justify-between">
              <div>
                <div className="font-semibold">{t.name}</div>
                <div className="text-sm text-muted">
                  {t.short_name}
                  {t.category ? ` · ${t.category}` : ""}
                </div>
              </div>
              <span className="text-muted">›</span>
            </Link>
          ))}
        </div>

        {v.profile.is_admin && (
          <form action={createTeam} className="card space-y-3 xl:sticky xl:top-28">
            <h2 className="h2">Nouvelle équipe</h2>
            <input className="input" name="name" placeholder="Nom (ex. Seniors 1)" required />
            <div className="grid grid-cols-3 gap-2">
              <input className="input" name="short_name" placeholder="Abrégé (S1)" maxLength={6} />
              <input className="input" name="category" placeholder="Catégorie" />
              <input className="input" name="sort_order" type="number" placeholder="Ordre" />
            </div>
            <SubmitButton className="btn-primary w-full">Créer l&apos;équipe</SubmitButton>
          </form>
        )}
      </div>
    </main>
  );
}
