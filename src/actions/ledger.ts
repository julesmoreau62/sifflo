"use server";

import { revalidatePath } from "next/cache";
import { requireBureau } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { parseAmount } from "@/lib/bureau";
import { LEDGER_CATEGORIES, LEDGER_METHODS } from "@/lib/ledger";
import { parisToday } from "@/lib/dates";
import type { FormState } from "@/actions/auth";
import { str, check } from "@/lib/form";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/** Recette ou dépense du livre de trésorerie (hors cotisations, qui viennent des versements) : trésorier. */
export async function addLedgerEntry(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  await requireBureau("tresorier");
  const direction = str(form, "direction");
  if (direction !== "recette" && direction !== "depense") return { error: "Choisis recette ou dépense." };
  const category = str(form, "category");
  if (!(category in LEDGER_CATEGORIES)) return { error: "Choisis une catégorie." };
  const label = str(form, "label").slice(0, 120);
  if (!label) return { error: "Indique un libellé (ex. Buvette du tournoi U11)." };
  const amount = parseAmount(str(form, "amount"));
  if (amount === "invalide" || !amount) return { error: "Indique un montant (ex. 50 ou 45,50)." };
  const method = str(form, "method");
  const date = str(form, "entry_date");

  const supabase = await createClient();
  const { error } = await supabase.from("ledger_entries").insert({
    season: club.season,
    entry_date: isDate(date) ? date : parisToday(),
    direction,
    category,
    label,
    amount,
    method: method in LEDGER_METHODS ? method : null,
    note: str(form, "note").slice(0, 200) || null,
  });
  if (error) return { error: "Impossible d'enregistrer l'écriture." };
  revalidatePath("/admin/tresorerie");
  return { ok: direction === "recette" ? "Recette enregistrée." : "Dépense enregistrée." };
}

export async function deleteLedgerEntry(form: FormData) {
  await requireBureau("tresorier");
  const supabase = await createClient();
  check((await supabase.from("ledger_entries").delete().eq("id", str(form, "id"))).error);
  revalidatePath("/admin/tresorerie");
}
