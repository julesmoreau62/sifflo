"use server";

import { revalidatePath } from "next/cache";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { dbMessage } from "@/lib/db-error";
import { opt, str } from "@/lib/form";
import { forgetShared } from "@/lib/public-cache";

// Les droits (joueur majeur ou encadrement, droit à l'image) sont vérifiés par la base :
// règles du stockage « players » et déclencheur players_card_guard.

export type CardState = { ok?: string; error?: string } | undefined;

const MAX_BYTES = 300 * 1024;
const TYPES: Record<string, string> = { "image/webp": "webp", "image/jpeg": "jpg" };

async function refresh(playerId: string, teamId: string) {
  // Carte et vignettes de l'équipe gardées 60 s dans le cache partagé : on les oublie tout de suite
  await forgetShared(`joueur/${playerId}`, ...(teamId ? [`equipes/${teamId}`] : []));
  revalidatePath(`/joueurs/${playerId}`);
  if (teamId) revalidatePath(`/admin/equipes/${teamId}`);
  revalidatePath("/profil");
}

async function currentPhoto(supabase: Awaited<ReturnType<typeof createClient>>, playerId: string) {
  const { data } = await supabase.from("players").select("photo_path").eq("id", playerId).maybeSingle();
  return data?.photo_path as string | null | undefined;
}

export async function uploadPlayerPhoto(_: CardState, form: FormData): Promise<CardState> {
  await requireActive();
  const playerId = String(form.get("player_id") ?? "");
  const teamId = String(form.get("team_id") ?? "");
  const photo = form.get("photo");
  if (!(photo instanceof File) || !photo.size) return { error: "Choisis une photo." };
  const ext = TYPES[photo.type];
  if (!ext) return { error: "Photo non reconnue : réessaie avec une image JPEG." };
  if (photo.size > MAX_BYTES) return { error: "Photo trop lourde après réduction (300 Ko au plus)." };

  const supabase = await createClient();
  const previous = await currentPhoto(supabase, playerId);
  const path = `${playerId}/${crypto.randomUUID()}.${ext}`;
  const up = await supabase.storage
    .from("players")
    .upload(path, photo, { contentType: photo.type, cacheControl: "31536000" });
  if (up.error) return { error: "Envoi refusé : la photo demande un joueur majeur avec le droit à l'image accordé." };
  const { error } = await supabase.from("players").update({ photo_path: path }).eq("id", playerId);
  if (error) {
    await supabase.storage.from("players").remove([path]);
    return { error: dbMessage(error) };
  }
  if (previous) await supabase.storage.from("players").remove([previous]);
  await refresh(playerId, teamId);
  return { ok: "Photo enregistrée." };
}

export async function removePlayerPhoto(form: FormData) {
  await requireActive();
  const playerId = String(form.get("player_id") ?? "");
  const supabase = await createClient();
  const previous = await currentPhoto(supabase, playerId);
  const { error } = await supabase.from("players").update({ photo_path: null }).eq("id", playerId);
  if (error) throw new Error(dbMessage(error));
  if (previous) await supabase.storage.from("players").remove([previous]);
  await refresh(playerId, String(form.get("team_id") ?? ""));
}

export async function setCardPublic(form: FormData) {
  await requireActive();
  const playerId = String(form.get("player_id") ?? "");
  const supabase = await createClient();
  const { error } = await supabase
    .from("players")
    .update({ card_public: form.get("card_public") === "1" })
    .eq("id", playerId);
  if (error) throw new Error(dbMessage(error));
  await refresh(playerId, String(form.get("team_id") ?? ""));
}

const FEET = ["droit", "gauche", "deux"];

export async function updatePlayerProfile(_: CardState, form: FormData): Promise<CardState> {
  await requireActive();
  const playerId = str(form, "player_id");
  const foot = opt(form, "strong_foot");
  const year = opt(form, "joined_year");
  const bio = opt(form, "bio");
  if (foot && !FEET.includes(foot)) return { error: "Pied fort non reconnu." };
  const joined = year ? Number(year) : null;
  if (joined != null && (!Number.isInteger(joined) || joined < 1900 || joined > new Date().getFullYear()))
    return { error: "Année d'arrivée au club invalide." };
  if (bio && bio.length > 280) return { error: "Présentation trop longue (280 caractères au plus)." };
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("players")
    .update({ strong_foot: foot, joined_year: joined, bio })
    .eq("id", playerId)
    .select("id");
  if (error) return { error: dbMessage(error) };
  if (!data?.length) return { error: "Tu ne peux pas modifier ce profil." };
  await refresh(playerId, str(form, "team_id"));
  return { ok: "Profil enregistré." };
}
