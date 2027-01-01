import { headers } from "next/headers";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header, Empty } from "@/components/ui";
import { bookmarkletHref } from "@/lib/fff-bookmarklet";
import { FffSync } from "./FffSync";

export const metadata = { title: "Mise à jour FFF" };

export default async function Page() {
  const club = await getClub();
  const v = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase.from("teams").select("id, short_name, fff_code").not("fff_code", "is", null).order("sort_order").order("name");
  const teams = (data ?? []).filter((t) => canManageTeam(v, t.id)) as { id: string; short_name: string; fff_code: string }[];

  const h = await headers();
  const host = h.get("host") ?? "";
  const proto = h.get("x-forwarded-proto") ?? (/localhost|127\.0\.0\.1/.test(host) ? "http" : "https");
  const dest = `${proto}://${host}/admin/fff`;
  const clubUrl = club.fff.clubUrl;

  return (
    <main>
      <Header title="Mise à jour FFF" back="/admin" />
      <div className="space-y-4 p-4 sm:px-7">
        {!clubUrl || !teams.length ? (
          <Empty>
            {!clubUrl
              ? "L'adresse de la page FFF du club n'est pas encore renseignée. Demande à la personne qui a installé l'appli de la relier."
              : "Aucune de tes équipes n'a de code FFF. Demande à la personne qui a installé l'appli de les relier."}
          </Empty>
        ) : (
          <FffSync
            href={bookmarkletHref({ teams: teams.map((t) => ({ code: t.fff_code, name: t.short_name })), clubUrl, dest })}
            clubUrl={clubUrl}
            teams={teams.map((t) => t.short_name)}
          />
        )}
      </div>
    </main>
  );
}
