import Link from "next/link";
import { notFound } from "next/navigation";
import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { fmtDay } from "@/lib/dates";
import { cachedImage } from "@/lib/images";
import { sharedRead, must } from "@/lib/public-cache";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const v = await getViewer();
  const supabase = await createClient();
  // Partagée 60 s entre les visiteurs (src/lib/public-cache.ts), oubliée à chaque modification
  const n = UUID.test(id) ? await sharedRead(`actus/${id}`, 60, supabase, async (db) => must(await db.from("news").select("*").eq("id", id).maybeSingle(), "Actualité")) : null;
  if (!n) notFound();

  return (
    <main>
      <Header title={n.title} subtitle={`${n.category ? n.category + " · " : ""}${fmtDay(n.published_at)}`} back="/actus" />
      <article className="space-y-4 p-4">
        {n.image_url && (
          // eslint-disable-next-line @next/next/no-img-element -- photo publiée dans le stockage du club
          <img src={cachedImage(n.image_url)} alt={n.title} width={800} height={450} className="aspect-video w-full rounded-2xl object-cover" />
        )}
        {n.important && <span className="chip bg-red-100 text-red-700">Important</span>}
        <p className="whitespace-pre-line leading-relaxed">{n.body}</p>
        {v?.profile.is_admin && (
          <Link href={`/admin/actus?id=${n.id}`} className="btn-ghost w-full">
            Modifier
          </Link>
        )}
      </article>
    </main>
  );
}
