import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ConfirmButton } from "@/components/ConfirmButton";
import Link from "next/link";
import { ImageInput } from "@/components/ImageInput";
import { PartnerLogo, TIER_LABEL, type Partner, type PartnerPrivate } from "@/components/PartnerCard";
import { savePartner, setSponsorOfWeek, deletePartner } from "@/actions/partners";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Partenaires" };

function PartnerForm({ p, priv }: { p?: Partner & { sort_order?: number }; priv?: PartnerPrivate }) {
  return (
    <form action={savePartner} className="space-y-2">
      {p && <input type="hidden" name="id" value={p.id} />}
      <input className="input" name="name" defaultValue={p?.name} placeholder="Nom" required />
      <div className="grid grid-cols-2 gap-2">
        <select className="input" name="tier" defaultValue={p?.tier ?? "official"}>
          <option value="major">Majeur</option>
          <option value="official">Officiel</option>
          <option value="supporter">Supporter</option>
        </select>
        <input className="input" name="sort_order" type="number" defaultValue={p?.sort_order ?? 0} placeholder="Ordre" />
      </div>
      <input className="input" name="activity" defaultValue={p?.activity ?? ""} placeholder="Activité (ex. Boulangerie-pâtisserie)" />
      <textarea className="input" name="description" rows={3} defaultValue={p?.description ?? ""} placeholder="Présentation" />
      <textarea className="input" name="member_offer" rows={2} defaultValue={p?.member_offer ?? ""} placeholder="Offre aux licenciés (ex. -10 % sur présentation de la licence)" />
      <p className="eyebrow pt-1 text-muted">Coordonnées publiques</p>
      <div className="grid grid-cols-2 gap-2">
        <input className="input" name="phone" type="tel" defaultValue={p?.phone ?? ""} placeholder="Téléphone" autoComplete="off" />
        <input className="input" name="email" type="email" defaultValue={p?.email ?? ""} placeholder="E-mail" autoComplete="off" />
      </div>
      <input className="input" name="address" defaultValue={p?.address ?? ""} placeholder="Adresse" />
      <input className="input" name="hours" defaultValue={p?.hours ?? ""} placeholder="Horaires (ex. Mar-sam 7h-19h)" />
      <input className="input" name="website" type="url" defaultValue={p?.website ?? ""} placeholder="Site web (https://…)" />
      <div className="grid grid-cols-2 gap-2">
        <input className="input" name="facebook" type="url" defaultValue={p?.facebook ?? ""} placeholder="Facebook (https://…)" />
        <input className="input" name="instagram" type="url" defaultValue={p?.instagram ?? ""} placeholder="Instagram (https://…)" />
      </div>
      <fieldset className="space-y-2 rounded-2xl border border-line p-3">
        <legend className="eyebrow px-1 text-muted">Suivi interne · dirigeants uniquement</legend>
        <div className="grid grid-cols-2 gap-2">
          <input className="input" name="contact_name" defaultValue={priv?.contact_name ?? ""} placeholder="Interlocuteur" />
          <input className="input" name="contact_role" defaultValue={priv?.contact_role ?? ""} placeholder="Fonction" />
          <input className="input" name="contact_phone" type="tel" defaultValue={priv?.contact_phone ?? ""} placeholder="Son téléphone" />
          <input className="input" name="contact_email" type="email" defaultValue={priv?.contact_email ?? ""} placeholder="Son e-mail" />
        </div>
        <input className="input" name="amount" inputMode="decimal" defaultValue={priv?.amount ?? ""} placeholder="Montant annuel (€)" />
        <div className="grid grid-cols-2 gap-2">
          <label className="block text-xs text-muted">
            Début du contrat
            <input className="input mt-1" name="contract_start" type="date" defaultValue={priv?.contract_start ?? ""} />
          </label>
          <label className="block text-xs text-muted">
            Fin du contrat
            <input className="input mt-1" name="contract_end" type="date" defaultValue={priv?.contract_end ?? ""} />
          </label>
        </div>
        <textarea className="input" name="notes" rows={2} defaultValue={priv?.notes ?? ""} placeholder="Notes (contreparties, panneau, maillots…)" />
      </fieldset>
      <label className="block text-xs text-muted">
        Logo (PNG, JPEG ou WebP, 2 Mo max)
        <ImageInput className="mt-1 block w-full text-sm" name="logo" accept="image/png,image/jpeg,image/webp" maxSide={800} keepAlpha />
      </label>
      <SubmitButton className="btn-primary w-full">{p ? "Enregistrer" : "Ajouter le partenaire"}</SubmitButton>
    </form>
  );
}

export default async function Page() {
  await requireAdmin();
  const supabase = await createClient();
  const [{ data }, { data: privData }] = await Promise.all([
    supabase.from("partners").select("*").order("sort_order").order("name"),
    supabase.from("partner_private").select("*"),
  ]);
  const partners = (data ?? []) as (Partner & { sort_order: number })[];
  const privates = new Map(((privData ?? []) as PartnerPrivate[]).map((r) => [r.partner_id, r]));

  return (
    <main>
      <Header title="Partenaires" back="/admin" />
      <div className="space-y-4 p-4">
        <section className="card space-y-2">
          <h2 className="h2">Nouveau partenaire</h2>
          <PartnerForm />
        </section>

        {!partners.length && <Empty>Aucun partenaire.</Empty>}
        {partners.map((p) => (
          <details key={p.id} className="card">
            <summary className="flex cursor-pointer list-none items-center gap-3">
              <PartnerLogo p={p} size={40} />
              <div className="flex-1">
                <div className="font-semibold">{p.name}</div>
                <div className="text-xs text-muted">{TIER_LABEL[p.tier]}</div>
              </div>
              {p.sponsor_of_week && <span className="chip bg-accent text-club">Sponsor de la semaine</span>}
            </summary>
            <div className="mt-3 space-y-3 border-t border-line pt-3">
              <form action={setSponsorOfWeek}>
                <input type="hidden" name="id" value={p.sponsor_of_week ? "" : p.id} />
                <SubmitButton className="btn-ghost w-full">
                  {p.sponsor_of_week ? "Retirer « sponsor de la semaine »" : "★ En faire le sponsor de la semaine"}
                </SubmitButton>
              </form>
              <Link href={`/partenaires/${p.id}`} className="btn-ghost w-full">
                Voir la fiche
              </Link>
              <Link href={`/admin/partenaires/${p.id}/bilan`} className="btn-ghost w-full">
                Bilan à envoyer au partenaire
              </Link>
              <PartnerForm p={p} priv={privates.get(p.id)} />
              <form action={deletePartner}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton className="btn-danger w-full" message={`Supprimer ${p.name} ?`}>
                  Supprimer
                </ConfirmButton>
              </form>
            </div>
          </details>
        ))}
      </div>
    </main>
  );
}
