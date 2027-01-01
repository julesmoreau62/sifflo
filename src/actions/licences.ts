"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireStaff, canManageTeam, isTreasurer } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { shortName } from "@/lib/notify";
import { getClub } from "@/lib/club";
import { HEALTH_DOCS, missingItems, type HealthDoc } from "@/lib/licences";
import type { FormState } from "@/actions/auth";
import { str } from "@/lib/form";

/** Enregistre en une fois les dossiers de licence d'une équipe (seuls les dossiers modifiés sont écrits). */
export async function saveLicences(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  const v = await requireStaff();
  const teamId = str(form, "team_id");
  if (!canManageTeam(v, teamId)) return { error: "Réservé à l'encadrement de l'équipe." };

  const supabase = await createClient();
  const { data: tp } = await supabase.from("team_players").select("player_id").eq("team_id", teamId);
  const ids = (tp ?? []).map((r) => r.player_id);
  if (!ids.length) return { error: "Aucun joueur dans l'effectif." };

  const { data: existing } = await supabase
    .from("player_licences")
    .select("player_id, licence_ok, fee_paid, health, note")
    .eq("season", club.season)
    .in("player_id", ids);
  const before = new Map((existing ?? []).map((r) => [r.player_id, r]));
  // Cotisations réservées au trésorier : la case n'est pas envoyée, on garde la valeur enregistrée
  const canFee = isTreasurer(v) || club.feesByStaff;

  const now = new Date().toISOString();
  const rows = ids
    .map((id) => {
      const h = str(form, `health_${id}`) as HealthDoc;
      return {
        player_id: id,
        season: club.season,
        licence_ok: form.get(`licence_${id}`) === "on",
        fee_paid: canFee ? form.get(`fee_${id}`) === "on" : (before.get(id)?.fee_paid ?? false),
        health: HEALTH_DOCS.includes(h) ? h : "missing",
        note: str(form, `note_${id}`).slice(0, 200) || null,
      };
    })
    .filter((r) => {
      const b = before.get(r.player_id);
      if (!b) return r.licence_ok || r.fee_paid || r.health !== "missing" || r.note;
      return b.licence_ok !== r.licence_ok || b.fee_paid !== r.fee_paid || b.health !== r.health || (b.note ?? null) !== r.note;
    })
    .map((r) => ({ ...r, updated_by: v.profile.id, updated_at: now }));

  if (!rows.length) return { ok: "Aucune modification." };
  const { error } = await supabase.from("player_licences").upsert(rows, { onConflict: "player_id,season" });
  if (error) return { error: "Impossible d'enregistrer les dossiers." };

  revalidatePath(`/admin/equipes/${teamId}`, "layout");
  revalidatePath("/matchs", "layout");
  return { ok: `${rows.length} dossier${rows.length > 1 ? "s" : ""} mis à jour.` };
}

/** Relance en un clic les familles des joueurs dont le dossier est incomplet. */
export async function remindLicences(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  const v = await requireStaff();
  const teamId = str(form, "team_id");
  if (!canManageTeam(v, teamId)) return { error: "Réservé à l'encadrement de l'équipe." };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("licence_reminders", { p_team: teamId, p_season: club.season });
  if (error) return { error: "Impossible de lancer la relance." };
  const todo = (data ?? []) as { player_id: string; licence_ok: boolean; fee_paid: boolean; health: HealthDoc }[];
  if (!todo.length) return { ok: "Rien à relancer : dossiers complets ou déjà relancés aujourd'hui." };

  after(async () => {
    const admin = createAdminClient();
    const pids = todo.map((t) => t.player_id);
    const [{ data: players }, { data: guardians }] = await Promise.all([
      admin.from("players").select("id, first_name, last_name, user_id").in("id", pids),
      admin.from("guardians").select("player_id, user_id").in("player_id", pids),
    ]);
    // Une notification par compte, qui regroupe ses enfants
    const lines = new Map<string, string[]>();
    for (const t of todo) {
      const p = (players ?? []).find((x) => x.id === t.player_id);
      if (!p) continue;
      const line = `${shortName(p)} : ${missingItems(t).join(", ")}`;
      const users = [p.user_id, ...(guardians ?? []).filter((g) => g.player_id === p.id).map((g) => g.user_id)];
      for (const u of users) if (u) lines.set(u, [...(lines.get(u) ?? []), line]);
    }
    await Promise.all(
      [...lines].map(([u, l]) =>
        pushToUsers(club.id, [u], {
          title: `Dossier de licence ${club.season} à compléter`,
          body: `${l.join(" · ")}. Merci de voir avec l'encadrement.`,
          url: "/",
        }),
      ),
    );
  });

  revalidatePath(`/admin/equipes/${teamId}/licences`);
  return { ok: `Relance envoyée pour ${todo.length} joueur${todo.length > 1 ? "s" : ""}.` };
}
