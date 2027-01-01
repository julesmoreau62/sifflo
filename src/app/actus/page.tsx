import Link from "next/link";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { NewsCard } from "@/components/NewsCard";
import { sharedRead, must } from "@/lib/public-cache";

export const metadata = { title: "Actualités" };

export default async function Page() {
  const v = await getViewer();
  const supabase = await createClient();
  // Partagée 60 s entre les visiteurs (src/lib/public-cache.ts), oubliée à chaque publication
  const news = await sharedRead("actus", 60, supabase, async (db) =>
    must(await db.from("news").select("id, title, body, category, important, published_at").order("published_at", { ascending: false }).limit(40), "Actualités"));

  return (
    <main>
      <Header title="Actualités" subtitle="Toute la vie du club" back="/" />
      <div className="space-y-3 p-4">
        {v?.profile.is_admin && (
          <Link href="/admin/actus" className="btn-accent w-full">
            + Publier une actu
          </Link>
        )}
        {!news?.length && <Empty>Aucune actualité pour l&apos;instant.</Empty>}
        {news?.map((n) => <NewsCard key={n.id} n={n} />)}
      </div>
    </main>
  );
}
