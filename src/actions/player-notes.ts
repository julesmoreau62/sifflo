"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { check, str } from "@/lib/form";
import { familyOf, shortName } from "@/lib/notify";
import { pushToUsers } from "@/lib/push";

// Droits vérifiés par la base (player_notes) : encadrement du joueur ou dirigeant, en son nom.

function refresh(teamId: string) {
  if (teamId) revalidatePath(`/admin/equipes/${teamId}`);
  revalidatePath("/profil");
}

export async function addPlayerNote(form: FormData) {
  const v = await requireStaff();
  const club = await getClub();
  const playerId = str(form, "player_id");
  const body = str(form, "body");
  if (!body) throw new Error("Écrivez un message.");
  if (body.length > 1000) throw new Error("Message trop long (1000 caractères au plus).");
  const supabase = await createClient();
  check((await supabase.from("player_notes").insert({ player_id: playerId, author_id: v.profile.id, body })).error);

  // Le joueur (s'il a un compte) et ses parents sont prévenus, sans le texte : il reste dans l'appli.
  const { data: p } = await supabase.from("players").select("first_name, last_name").eq("id", playerId).maybeSingle();
  after(async () => {
    const ids = await familyOf([playerId]);
    await pushToUsers(club.id, ids, {
      title: `Un mot de ${v.profile.first_name} ${v.profile.last_name.slice(0, 1)}.`,
      body: `Nouveau message de l'éducateur pour ${shortName(p)}.`,
      url: "/profil",
    });
  });
  refresh(str(form, "team_id"));
}

export async function deletePlayerNote(form: FormData) {
  await requireStaff();
  const supabase = await createClient();
  check((await supabase.from("player_notes").delete().eq("id", str(form, "note_id"))).error);
  refresh(str(form, "team_id"));
}
