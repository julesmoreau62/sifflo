"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { getClub } from "@/lib/club";
import { str, opt, check } from "@/lib/form";
import { forgetPublicHome } from "@/lib/home-public";
import { forgetShared } from "@/lib/public-cache";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function url(f: FormData, k: string, label: string) {
  const v = opt(f, k);
  if (v && !/^https?:\/\//i.test(v)) throw new Error(`${label} doit commencer par https://`);
  return v;
}
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const date = (f: FormData, k: string) => {
  const v = opt(f, k);
  if (v && !DATE.test(v)) throw new Error("Date de contrat invalide");
  return v;
};
const TYPES: Record<string, string> = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp" };

export async function savePartner(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = str(form, "id") || crypto.randomUUID();
  const website = url(form, "website", "Le site");
  const email = opt(form, "email");
  if (email && !EMAIL.test(email)) throw new Error("Adresse e-mail du partenaire invalide");

  const row: Record<string, unknown> = {
    name: str(form, "name"),
    tier: str(form, "tier") || "official",
    description: opt(form, "description"),
    website,
    phone: opt(form, "phone"),
    address: opt(form, "address"),
    activity: opt(form, "activity"),
    member_offer: opt(form, "member_offer"),
    email,
    hours: opt(form, "hours"),
    facebook: url(form, "facebook", "Le lien Facebook"),
    instagram: url(form, "instagram", "Le lien Instagram"),
    sort_order: Number(form.get("sort_order") || 0),
  };

  // Logo envoyé dans le stockage public « partners » (2 Mo max, PNG/JPEG/WebP)
  const file = form.get("logo");
  if (file instanceof File && file.size > 0) {
    const ext = TYPES[file.type];
    if (!ext) throw new Error("Logo au format PNG, JPEG ou WebP uniquement");
    if (file.size > 2 * 1024 * 1024) throw new Error("Logo trop lourd (2 Mo maximum)");
    const path = `${(await getClub()).id}/${id}/${Date.now()}.${ext}`;
    const up = await supabase.storage.from("partners").upload(path, file, { contentType: file.type, upsert: true, cacheControl: "31536000" });
    check(up.error);
    row.logo_url = supabase.storage.from("partners").getPublicUrl(path).data.publicUrl;
  }

  check((await supabase.from("partners").upsert({ id, ...row })).error);

  // Suivi interne (dirigeants) : seulement si le formulaire le contient
  if (form.has("contact_name")) {
    const contactEmail = opt(form, "contact_email");
    if (contactEmail && !EMAIL.test(contactEmail)) throw new Error("Adresse e-mail de l'interlocuteur invalide");
    const rawAmount = str(form, "amount").replace(/\s/g, "").replace(",", ".");
    const amount = rawAmount ? Number(rawAmount) : null;
    if (amount !== null && (!Number.isFinite(amount) || amount < 0)) throw new Error("Montant invalide");
    const contract_start = date(form, "contract_start");
    const contract_end = date(form, "contract_end");
    if (contract_start && contract_end && contract_end < contract_start) throw new Error("La fin du contrat est avant son début");
    check(
      (
        await supabase.from("partner_private").upsert({
          partner_id: id,
          contact_name: opt(form, "contact_name"),
          contact_role: opt(form, "contact_role"),
          contact_phone: opt(form, "contact_phone"),
          contact_email: contactEmail,
          amount,
          contract_start,
          contract_end,
          notes: opt(form, "notes"),
        })
      ).error,
    );
  }
  revalidatePath("/");
  await forgetShared("partenaires"); // liste gardée 5 min dans le cache partagé
  await forgetPublicHome(); // partenaire de la semaine gardé 30 s dans le cache partagé
  revalidatePath("/partenaires");
  revalidatePath(`/partenaires/${id}`);
  revalidatePath("/admin/partenaires");
}

export async function setSponsorOfWeek(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = str(form, "id");
  // Un seul à la fois : on retire l'actuel avant de nommer le nouveau
  check((await supabase.from("partners").update({ sponsor_of_week: false }).eq("sponsor_of_week", true)).error);
  if (id) check((await supabase.from("partners").update({ sponsor_of_week: true }).eq("id", id)).error);
  revalidatePath("/");
  await forgetShared("partenaires"); // liste gardée 5 min dans le cache partagé
  await forgetPublicHome(); // partenaire de la semaine gardé 30 s dans le cache partagé
  revalidatePath("/partenaires", "layout");
  revalidatePath("/admin/partenaires");
}

export async function deletePartner(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = str(form, "id");
  const folder = `${(await getClub()).id}/${id}`;
  const { data: files } = await supabase.storage.from("partners").list(folder);
  if (files?.length) await supabase.storage.from("partners").remove(files.map((f) => `${folder}/${f.name}`));
  check((await supabase.from("partners").delete().eq("id", id)).error);
  revalidatePath("/");
  await forgetShared("partenaires"); // liste gardée 5 min dans le cache partagé
  await forgetPublicHome(); // partenaire de la semaine gardé 30 s dans le cache partagé
  revalidatePath("/partenaires");
  revalidatePath("/admin/partenaires");
}
