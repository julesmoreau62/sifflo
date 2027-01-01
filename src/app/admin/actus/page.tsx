import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import { saveNews, deleteNews } from "@/actions/club";
import { ImageConsentList } from "@/components/ImageConsentList";
import { ImageInput } from "@/components/ImageInput";
import { cachedImage } from "@/lib/images";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Actualités" };

const CATEGORIES = ["Officiel", "Résultats", "Stage", "Tournoi", "Recrutement", "Événement"];

export default async function Page({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  await requireAdmin();
  const { id } = await searchParams;
  const supabase = await createClient();
  const { data: n } = id ? await supabase.from("news").select("*").eq("id", id).maybeSingle() : { data: null };

  return (
    <main>
      <Header title={n ? "Modifier l'actu" : "Nouvelle actu"} back={n ? `/actus/${n.id}` : "/admin"} />
      <div className="space-y-4 p-4">
        <ImageConsentList />
        <form action={saveNews} className="card space-y-3">
          {n && <input type="hidden" name="id" value={n.id} />}
          <input className="input" name="title" defaultValue={n?.title} placeholder="Titre" required />
          <select className="input" name="category" defaultValue={n?.category ?? ""}>
            <option value="">Sans catégorie</option>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
          <textarea className="input" name="body" rows={8} defaultValue={n?.body} placeholder="Texte" required />
          <div className="space-y-2">
            <label htmlFor="news-photo" className="label">Photo de l&apos;actualité</label>
            <ImageInput id="news-photo" className="input" name="photo" accept="image/jpeg,image/png,image/webp" aria-describedby="news-photo-help" maxSide={1200} />
            <p id="news-photo-help" className="text-xs text-muted">JPEG, PNG ou WebP · 2 Mo maximum, réduite automatiquement avant l&apos;envoi. Une photo horizontale est idéale pour l&apos;accueil.</p>
            {n?.image_url && (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element -- photo du stockage du club */}
                <img src={cachedImage(n.image_url)} alt={n.title} width={640} height={360} className="aspect-video w-full rounded-xl object-cover" />
                <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="remove_image" />Retirer la photo actuelle</label>
              </>
            )}
          </div>
          <label className="flex items-start gap-2 text-sm">
            <input type="checkbox" name="featured" defaultChecked={!!n?.featured_at} className="mt-1" />
            <span>Mettre à la une de l&apos;accueil<span className="mt-1 block text-xs text-muted">La dernière actualité mise à la une passe en tête. Sinon, l&apos;accueil affiche la plus récente.</span></span>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="important" defaultChecked={n?.important} />
            Important (badge rouge{n ? "" : " + notification à tout le club"})
          </label>
          <SubmitButton className="btn-primary w-full">{n ? "Enregistrer" : "Publier"}</SubmitButton>
        </form>
        {n && (
          <form action={deleteNews}>
            <input type="hidden" name="id" value={n.id} />
            <ConfirmButton className="btn-danger w-full" message="Supprimer cette actualité ?">
              Supprimer
            </ConfirmButton>
          </form>
        )}
      </div>
    </main>
  );
}
