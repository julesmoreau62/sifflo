"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin, requireBureau, isTreasurer, isSecretary } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { selectIn } from "@/lib/batch";
import { shortName } from "@/lib/notify";
import { forgetClub, getClub } from "@/lib/club";
import { HEALTH_DOCS, type HealthDoc } from "@/lib/licences";
import { FEE_METHODS, fmtEuros, parseAmount, type DossierRow, type FeeMethod } from "@/lib/bureau";
import { parisToday } from "@/lib/dates";
import type { FormState } from "@/actions/auth";
import { str, check } from "@/lib/form";

const isDate = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

/**
 * Dossiers de toute la saison, depuis la vue du bureau. Chacun n'écrit que ses colonnes :
 * le trésorier la cotisation, le secrétariat la licence et la santé (la base le vérifie aussi).
 */
export async function saveDossiers(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  const v = await requireBureau("tresorier", "secretaire");
  const canFee = isTreasurer(v);
  const canDoc = isSecretary(v);
  const ids = form.getAll("ids").map(String);
  if (!ids.length) return { ok: "Aucune modification." };

  const supabase = await createClient();
  const { data, error: readError } = await supabase.rpc("licence_overview", { p_season: club.season });
  if (readError) return { error: "Impossible de lire les dossiers." };
  const before = new Map(((data ?? []) as DossierRow[]).map((r) => [r.player_id, r]));

  const rows = [];
  for (const id of ids) {
    const b = before.get(id);
    if (!b) continue;
    const next = {
      player_id: id,
      season: club.season,
      licence_ok: b.licence_ok,
      health: b.health,
      fee_paid: b.fee_paid,
      fee_amount: b.fee_amount == null ? null : Number(b.fee_amount),
      fee_method: b.fee_method,
      fee_paid_on: b.fee_paid_on,
      fee_due: b.fee_due == null ? null : Number(b.fee_due),
      note: str(form, `note_${id}`).slice(0, 200) || null,
    };
    if (canDoc) {
      const h = str(form, `health_${id}`) as HealthDoc;
      next.licence_ok = form.get(`licence_${id}`) === "on";
      next.health = HEALTH_DOCS.includes(h) ? h : "missing";
    }
    if (canFee) {
      // Les montants payés viennent des versements ; ici, la case (exonération, cas particulier) et le montant convenu
      const due = parseAmount(str(form, `due_${id}`));
      if (due === "invalide") return { error: `Montant convenu invalide pour ${b.first_name} ${b.last_name}.` };
      next.fee_paid = form.get(`fee_${id}`) === "on";
      next.fee_due = due;
    }
    const changed =
      next.licence_ok !== b.licence_ok ||
      next.health !== b.health ||
      next.fee_paid !== b.fee_paid ||
      next.fee_due !== (b.fee_due == null ? null : Number(b.fee_due)) ||
      next.note !== (b.note ?? null);
    if (changed) rows.push({ ...next, updated_by: v.profile.id, updated_at: new Date().toISOString() });
  }

  if (!rows.length) return { ok: "Aucune modification." };
  const { error } = await supabase.from("player_licences").upsert(rows, { onConflict: "player_id,season" });
  if (error) return { error: error.message.includes("réservé") ? error.message : "Impossible d'enregistrer les dossiers." };
  revalidatePath("/admin/dossiers");
  revalidatePath("/admin/tableau-de-bord");
  return { ok: `${rows.length} dossier${rows.length > 1 ? "s" : ""} mis à jour.` };
}

/**
 * Relance du bureau, pour tout le club ou une équipe : le trésorier relance les cotisations dues,
 * le secrétariat les dossiers incomplets. La base choisit les joueurs (une relance par jour au plus),
 * la notification part ensuite : une par compte, qui regroupe ses enfants.
 */
export async function remindDossiers(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  const kind = str(form, "kind");
  if (kind !== "cotisation" && kind !== "dossier") return { error: "Relance inconnue." };
  await requireBureau(kind === "cotisation" ? "tresorier" : "secretaire");

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("bureau_reminders", { p_season: club.season, p_kind: kind, p_team: str(form, "team_id") || null });
  if (error) return { error: "Impossible de lancer la relance." };
  const todo = (data ?? []) as { player_id: string; licence_ok: boolean; health: HealthDoc; fee_left: number | string | null }[];
  if (!todo.length) return { ok: "Rien à relancer : tout est à jour, ou les familles ont déjà été relancées aujourd'hui." };

  after(async () => {
    if (!process.env.SUPABASE_SECRET_KEY) return;
    const admin = createAdminClient();
    const pids = todo.map((t) => t.player_id);
    // Par paquets : une relance de tout le club concerne jusqu'à tous les joueurs (voir src/lib/batch.ts)
    const [{ data: players }, { data: guardians }] = await Promise.all([
      selectIn(pids, (part) => admin.from("players").select("id, first_name, last_name, user_id").eq("club_id", club.id).in("id", part)),
      selectIn(pids, (part) => admin.from("guardians").select("player_id, user_id").eq("club_id", club.id).in("player_id", part)),
    ]);
    const lines = new Map<string, string[]>();
    for (const t of todo) {
      const p = (players ?? []).find((x) => x.id === t.player_id);
      if (!p) continue;
      const left = t.fee_left == null ? 0 : Number(t.fee_left);
      const what =
        kind === "cotisation"
          ? left > 0 ? `reste ${fmtEuros(left)}` : "cotisation à régler"
          : [!t.licence_ok && "licence à valider", t.health === "missing" && "questionnaire ou certificat médical"].filter(Boolean).join(", ");
      const users = [p.user_id, ...(guardians ?? []).filter((g) => g.player_id === p.id).map((g) => g.user_id)];
      for (const u of users) if (u) lines.set(u, [...(lines.get(u) ?? []), `${shortName(p)} : ${what}`]);
    }
    await Promise.all(
      [...lines].map(([u, l]) =>
        pushToUsers(club.id, [u], {
          title: kind === "cotisation" ? `Cotisation ${club.season} à régler` : `Dossier de licence ${club.season} à compléter`,
          body: `${l.join(" · ")}. Merci de voir avec ${kind === "cotisation" ? "le trésorier" : "le secrétariat"} du club.`,
          url: "/profil",
        }),
      ),
    );
  });

  revalidatePath("/admin/dossiers");
  return { ok: `Relance envoyée pour ${todo.length} joueur${todo.length > 1 ? "s" : ""}.` };
}

/** Tarifs par équipe et réduction fratrie : trésorier. */
export async function saveFeeRates(_: FormState, form: FormData): Promise<FormState> {
  await requireBureau("tresorier");
  const rates: Record<string, number | null> = {};
  for (const id of form.getAll("team_ids").map(String)) {
    const v = parseAmount(str(form, `rate_${id}`));
    if (v === "invalide") return { error: "Un tarif est invalide (ex. 120 ou 95,50)." };
    rates[id] = v;
  }
  const discount = parseAmount(str(form, "sibling_discount"));
  if (discount === "invalide") return { error: "Réduction fratrie invalide." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_fee_rates", { p_rates: rates, p_sibling_discount: discount ?? 0 });
  if (error) return { error: error.message };
  revalidatePath("/admin/dossiers", "layout");
  return { ok: "Tarifs enregistrés." };
}

/** Versement (chèque, espèces, Pass'Sport…) : le dossier se met à jour dans la base. */
export async function addPayment(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  await requireBureau("tresorier");
  const playerId = str(form, "player_id");
  const amount = parseAmount(str(form, "amount"));
  if (amount === "invalide" || !amount) return { error: "Indique un montant (ex. 50 ou 45,50)." };
  const method = str(form, "method");
  if (!(method in FEE_METHODS)) return { error: "Choisis le mode de paiement." };
  const paidOn = str(form, "paid_on");
  const cashOn = str(form, "cash_on");
  const supabase = await createClient();
  const { error } = await supabase.from("fee_payments").insert({
    player_id: playerId,
    season: club.season,
    amount,
    method: method as FeeMethod,
    paid_on: isDate(paidOn) ? paidOn : parisToday(),
    cash_on: method === "cheque" && isDate(cashOn) ? cashOn : null,
    // Les chèques restent à encaisser (à la date prévue, ou dès que possible) ; les autres modes sont encaissés d'office
    cashed: method !== "cheque",
    note: str(form, "note").slice(0, 200) || null,
  });
  if (error) return { error: "Impossible d'enregistrer le versement." };
  revalidatePath("/admin/dossiers", "layout");
  return { ok: "Versement enregistré." };
}

export async function deletePayment(form: FormData) {
  await requireBureau("tresorier");
  const supabase = await createClient();
  check((await supabase.from("fee_payments").delete().eq("id", str(form, "id"))).error);
  revalidatePath("/admin/dossiers", "layout");
}

export async function setPaymentCashed(form: FormData) {
  await requireBureau("tresorier");
  const supabase = await createClient();
  check((await supabase.from("fee_payments").update({ cashed: form.get("cashed") === "1" }).eq("id", str(form, "id"))).error);
  revalidatePath("/admin/dossiers", "layout");
}

/** Réglages du club (nom, couleurs, stade, règle des cotisations). */
export async function saveClubSettings(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_update_club", {
    p_name: str(form, "name"),
    p_short_name: str(form, "short_name"),
    p_motto: str(form, "motto"),
    p_primary: str(form, "primary_color"),
    p_accent: str(form, "accent_color"),
    p_stadium_name: str(form, "stadium_name"),
    p_stadium_address: str(form, "stadium_address"),
    p_stadium_access: str(form, "stadium_access"),
    p_home_team: str(form, "home_team"),
    p_fees_by_staff: form.get("fees_by_staff") === "on",
  });
  if (error) return { error: error.message };
  await forgetClub();
  revalidatePath("/", "layout");
  return { ok: "Réglages enregistrés. Ils s'affichent partout d'ici une minute." };
}

/** Passage à la saison suivante, confirmé en recopiant son nom. */
export async function startSeason(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const season = str(form, "season");
  if (str(form, "confirm") !== season) return { error: `Recopie « ${season} » pour confirmer.` };
  const supabase = await createClient();
  const { error } = await supabase.rpc("admin_start_season", {
    p_season: season,
    p_clear_rosters: form.get("clear_rosters") === "on",
    p_clear_staff: form.get("clear_staff") === "on",
  });
  if (error) return { error: error.message };
  await forgetClub();
  revalidatePath("/", "layout");
  return { ok: `Bienvenue dans la saison ${season} !` };
}
