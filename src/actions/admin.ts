"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin, requireStaff, requireBureau, BUREAU_LABELS, type BureauRole } from "@/lib/auth";
import { pushToUsers } from "@/lib/push";
import { getClub } from "@/lib/club";
import { purgeDetachedPhotos } from "@/lib/player-photo-files";
import { str, opt, check } from "@/lib/form";

// ---------- Membres ----------

/** Statut d'un compte. Le secrétariat valide les comptes mais ne touche pas au statut de dirigeant (vérifié dans la base). */
export async function setMember(form: FormData) {
  const club = await getClub();
  const v = await requireBureau("secretaire");
  const supabase = await createClient();
  const userId = str(form, "user_id");
  const status = str(form, "status") as "pending" | "active" | "rejected";
  const { data: before } = await supabase.from("club_members").select("status, is_admin").eq("user_id", userId).maybeSingle();
  const isAdmin = v.profile.is_admin ? form.get("is_admin") === "on" : !!before?.is_admin;
  check((await supabase.rpc("admin_set_member", { p_user: userId, p_status: status, p_is_admin: isAdmin })).error);
  if (before?.status !== "active" && status === "active") {
    after(() =>
      pushToUsers(club.id, [userId], { title: club.name, body: "Ton compte est validé. Bienvenue dans l'appli du club !", url: "/" }),
    );
  }
  revalidatePath("/admin/membres");
}

/** Rôles de bureau (trésorier, secrétaire) : dirigeants seulement. */
export async function setMemberRoles(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const roles = form.getAll("roles").map(String).filter((r): r is BureauRole => r in BUREAU_LABELS);
  check((await supabase.rpc("admin_set_roles", { p_user: str(form, "user_id"), p_roles: roles })).error);
  revalidatePath("/admin/membres");
}

export async function setMemberStaff(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const userId = str(form, "user_id");
  const teamIds = form.getAll("team_ids").map(String);
  // Seuls les changements sont écrits : le journal n'enregistre que les vraies arrivées et les vrais départs
  const { data: current } = await supabase.from("team_staff").select("team_id").eq("user_id", userId);
  const had = (current ?? []).map((r) => r.team_id);
  const removed = had.filter((t) => !teamIds.includes(t));
  const added = teamIds.filter((t) => !had.includes(t));
  if (removed.length) check((await supabase.from("team_staff").delete().eq("user_id", userId).in("team_id", removed)).error);
  if (added.length) check((await supabase.from("team_staff").insert(added.map((team_id) => ({ team_id, user_id: userId })))).error);
  revalidatePath("/admin/membres");
}

/** Rattache un compte à un joueur : comme parent, ou comme le joueur lui-même. */
export async function linkPlayer(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const userId = str(form, "user_id");
  const playerId = str(form, "player_id");
  if (!playerId) return;
  if (str(form, "as") === "self") {
    check((await supabase.from("players").update({ user_id: userId }).eq("id", playerId)).error);
  } else {
    check((await supabase.from("guardians").upsert({ player_id: playerId, user_id: userId })).error);
  }
  revalidatePath("/admin/membres");
}

export async function unlinkPlayer(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const userId = str(form, "user_id");
  const playerId = str(form, "player_id");
  if (str(form, "as") === "self") {
    check((await supabase.from("players").update({ user_id: null }).eq("id", playerId).eq("user_id", userId)).error);
  } else {
    check((await supabase.from("guardians").delete().eq("player_id", playerId).eq("user_id", userId)).error);
  }
  revalidatePath("/admin/membres");
}

// ---------- Équipes ----------

export async function createTeam(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  check(
    (
      await supabase.from("teams").insert({
        name: str(form, "name"),
        short_name: str(form, "short_name") || str(form, "name").slice(0, 4),
        category: opt(form, "category"),
        sort_order: Number(form.get("sort_order") || 0),
      })
    ).error,
  );
  revalidatePath("/admin/equipes");
}

export async function updateTeam(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  check(
    (
      await supabase
        .from("teams")
        .update({
          name: str(form, "name"),
          short_name: str(form, "short_name"),
          category: opt(form, "category"),
          sort_order: Number(form.get("sort_order") || 0),
          half_minutes: Number(form.get("half_minutes") || 45),
        })
        .eq("id", str(form, "team_id"))
    ).error,
  );
  revalidatePath(`/admin/equipes/${str(form, "team_id")}`);
}

export async function deleteTeam(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  check((await supabase.from("teams").delete().eq("id", str(form, "team_id"))).error);
  revalidatePath("/admin/equipes");
}

// ---------- Joueurs ----------

export async function addPlayer(form: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const teamId = str(form, "team_id");
  // id généré ici : un éducateur ne « voit » le joueur qu'une fois rattaché à son équipe
  const id = crypto.randomUUID();
  const { error } = await supabase
    .from("players")
    .insert({
      id,
      first_name: str(form, "first_name"),
      last_name: str(form, "last_name"),
      birth_date: opt(form, "birth_date"),
      shirt_number: form.get("shirt_number") ? Number(form.get("shirt_number")) : null,
      position: opt(form, "position"),
      image_consent: form.get("image_consent") === "on",
    });
  check(error);
  check((await supabase.from("team_players").insert({ team_id: teamId, player_id: id })).error);
  revalidatePath(`/admin/equipes/${teamId}`);
}

export async function updatePlayer(form: FormData) {
  await requireStaff();
  const supabase = await createClient();
  check(
    (
      await supabase
        .from("players")
        .update({
          first_name: str(form, "first_name"),
          last_name: str(form, "last_name"),
          birth_date: opt(form, "birth_date"),
          shirt_number: form.get("shirt_number") ? Number(form.get("shirt_number")) : null,
          position: opt(form, "position"),
          image_consent: form.get("image_consent") === "on",
        })
        .eq("id", str(form, "player_id"))
    ).error,
  );
  if (form.get("image_consent") !== "on") await purgeDetachedPhotos(supabase, str(form, "player_id"));
  revalidatePath(`/admin/equipes/${str(form, "team_id")}`);
}

export async function removePlayerFromTeam(form: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const teamId = str(form, "team_id");
  check(
    (await supabase.from("team_players").delete().eq("team_id", teamId).eq("player_id", str(form, "player_id"))).error,
  );
  revalidatePath(`/admin/equipes/${teamId}`);
}

// ---------- Créneaux d'entraînement ----------

export async function addSlot(form: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const teamId = str(form, "team_id");
  check(
    (
      await supabase.from("training_slots").insert({
        team_id: teamId,
        weekday: Number(form.get("weekday")),
        start_time: str(form, "start_time"),
        end_time: str(form, "end_time"),
        place: opt(form, "place"),
      })
    ).error,
  );
  check((await supabase.rpc("generate_trainings", { p_weeks: 3 })).error);
  revalidatePath(`/admin/equipes/${teamId}`);
}

export async function deleteSlot(form: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const teamId = str(form, "team_id");
  const slotId = str(form, "slot_id");
  // Les séances futures issues de ce créneau disparaissent aussi
  check(
    (
      await supabase
        .from("trainings")
        .delete()
        .eq("slot_id", slotId)
        .gt("starts_at", new Date().toISOString())
    ).error,
  );
  check((await supabase.from("training_slots").delete().eq("id", slotId)).error);
  revalidatePath(`/admin/equipes/${teamId}`);
}
