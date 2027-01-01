"use server";

import { revalidatePath } from "next/cache";
import { requireBureau } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { syncHelloAsso } from "@/lib/helloasso";
import { dbMessage } from "@/lib/db-error";
import type { FormState } from "@/actions/auth";
import { str } from "@/lib/form";

const PAGE = "/admin/dossiers/helloasso";
const refresh = () => {
  revalidatePath(PAGE);
  revalidatePath("/admin/dossiers", "layout");
};

/** Compte HelloAsso du club. Clé secrète vide : celle déjà enregistrée est gardée. */
export async function saveHelloAsso(_: FormState, form: FormData): Promise<FormState> {
  await requireBureau("tresorier");
  const supabase = await createClient();
  const { error } = await supabase.rpc("helloasso_save", {
    p_org: str(form, "org_slug"),
    p_form: str(form, "form_slug"),
    p_client_id: str(form, "client_id"),
    p_secret: String(form.get("client_secret") ?? ""),
  });
  if (error) return { error: dbMessage(error) };
  refresh();
  return { ok: "Compte HelloAsso enregistré. Lance une synchronisation pour vérifier les clés." };
}

export async function disconnectHelloAsso(): Promise<FormState> {
  await requireBureau("tresorier");
  const supabase = await createClient();
  const { error } = await supabase.rpc("helloasso_disconnect");
  if (error) return { error: dbMessage(error) };
  refresh();
  return { ok: "Compte HelloAsso délié. Les versements déjà importés restent." };
}

/** Relecture immédiate. Client admin : seul à lire la clé secrète, limité au club de la requête. */
export async function syncHelloAssoNow(): Promise<FormState> {
  await requireBureau("tresorier");
  const club = await getClub();
  let r: Awaited<ReturnType<typeof syncHelloAsso>>;
  try {
    r = await syncHelloAsso(createAdminClient(), club.id);
  } catch {
    // Serveur sans clé secrète (copie de test) ou base injoignable
    return { error: "Synchronisation impossible pour l'instant. Réessaie plus tard." };
  }
  refresh();
  if ("error" in r) return { error: r.error };
  return { ok: r.imported ? `${r.imported} nouveau${r.imported > 1 ? "x" : ""} paiement${r.imported > 1 ? "s" : ""} importé${r.imported > 1 ? "s" : ""}.` : "Aucun nouveau paiement." };
}

export async function attachHelloAsso(_: FormState, form: FormData): Promise<FormState> {
  await requireBureau("tresorier");
  const player = str(form, "player_id");
  if (!player) return { error: "Choisis le joueur." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("helloasso_attach", {
    p_payment: Number(str(form, "payment_id")),
    p_item: Number(str(form, "item_id")),
    p_player: player,
  });
  if (error) return { error: dbMessage(error) };
  refresh();
  return { ok: "Versement enregistré." };
}

export async function ignoreHelloAsso(form: FormData) {
  await requireBureau("tresorier");
  const supabase = await createClient();
  await supabase.rpc("helloasso_ignore", {
    p_payment: Number(str(form, "payment_id")),
    p_item: Number(str(form, "item_id")),
    p_ignored: str(form, "ignored") === "1",
  });
  refresh();
}
