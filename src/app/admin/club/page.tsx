import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Header } from "@/components/ui";
import { nextSeason } from "@/lib/bureau";
import { ClubSettingsForm, SeasonForm } from "./ClubForms";

export const metadata = { title: "Réglages du club" };

export default async function Page() {
  const club = await getClub();
  await requireAdmin();
  const supabase = await createClient();
  const [{ count: rostered }, { count: staff }, { data: teams }] = await Promise.all([
    supabase.from("team_players").select("player_id", { count: "exact", head: true }),
    supabase.from("team_staff").select("user_id", { count: "exact", head: true }),
    supabase.from("teams").select("short_name").order("sort_order"),
  ]);

  return (
    <main className="admin-wide">
      <Header title="Réglages du club" subtitle={`${club.name} · saison ${club.season}`} back="/admin" />
      <div className="space-y-6 p-4 sm:px-7 xl:grid xl:grid-cols-[minmax(0,1fr)_24rem] xl:items-start xl:gap-8 xl:space-y-0">
        <section className="space-y-2">
          <h2 className="h2">Identité et stade</h2>
          <ClubSettingsForm
            club={{
              name: club.name,
              shortName: club.shortName,
              motto: club.motto,
              primary: club.colors.primary,
              accent: club.colors.accent,
              stadiumName: club.stadium.name,
              stadiumAddress: club.stadium.address,
              stadiumAccess: club.stadium.access,
              homeTeam: club.homeTeamShortName,
              feesByStaff: club.feesByStaff,
            }}
            teams={(teams ?? []).map((t) => t.short_name)}
          />
          <p className="text-xs text-muted">
            L&apos;écusson, l&apos;adresse du site et les mentions légales se changent avec la personne qui a installé l&apos;appli.
          </p>
        </section>
        <section className="space-y-2 xl:sticky xl:top-28">
          <h2 className="h2">Passage de saison</h2>
          <SeasonForm current={club.season} next={nextSeason(club.season)} rostered={rostered ?? 0} staff={staff ?? 0} />
        </section>
      </div>
    </main>
  );
}
