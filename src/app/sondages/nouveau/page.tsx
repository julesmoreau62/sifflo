import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { PollForm } from "./PollForm";

export const metadata = { title: "Nouveau sondage" };

export default async function Page() {
  const v = await requireStaff();
  const supabase = await createClient();
  let q = supabase.from("teams").select("id, name").order("sort_order");
  if (!v.profile.is_admin) q = q.in("id", v.staffTeamIds);
  const { data: teams } = await q;
  const targets = [
    ...(v.profile.is_admin ? [{ id: "club", label: "Tout le club" }] : []),
    ...(teams ?? []).map((t) => ({ id: t.id, label: t.name })),
  ];
  return (
    <main>
      <Header title="Nouveau sondage" subtitle="Une notification part à chaque personne concernée" back="/sondages" />
      <div className="p-4">
        <PollForm targets={targets} />
      </div>
    </main>
  );
}
