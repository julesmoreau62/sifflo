import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { PartnerCard, TIER_LABEL, type Partner } from "@/components/PartnerCard";
import { getClub } from "@/lib/club";
import { countPartnerViews } from "@/lib/partner-stats";
import { sharedRead, must } from "@/lib/public-cache";

export const metadata = { title: "Partenaires" };

export default async function Page() {
  const club = await getClub();
  const v = await getViewer();
  const supabase = await createClient();
  // Partagée 5 min entre les visiteurs (src/lib/public-cache.ts), oubliée à chaque modification
  const data = await sharedRead("partenaires", 300, supabase, async (db) => must(await db.from("partners").select("*").order("sort_order").order("name"), "Partenaires"));
  const partners = (data ?? []) as Partner[];
  await countPartnerViews(partners.map((p) => p.id), "liste");

  return (
    <main>
      <Header title="Nos partenaires" subtitle={`Ils soutiennent le ${club.name}`} back="/club" />
      <div className="space-y-5 p-4">
        {v?.profile.is_admin && (
          <Link href="/admin/partenaires" className="btn-accent w-full">
            Gérer les partenaires
          </Link>
        )}
        {!partners.length && <Empty>Les partenaires du club apparaîtront ici.</Empty>}
        {(["major", "official", "supporter"] as const).map((tier) => {
          const list = partners.filter((p) => p.tier === tier);
          if (!list.length) return null;
          return (
            <section key={tier} className="space-y-2">
              <h2 className="h2">{TIER_LABEL[tier]}</h2>
              {list.map((p) => (
                <PartnerCard key={p.id} p={p} />
              ))}
            </section>
          );
        })}
      </div>
    </main>
  );
}
