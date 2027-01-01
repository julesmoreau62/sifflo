"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireActive, type Viewer } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { familyOf, shortName } from "@/lib/notify";
import { dbMessage } from "@/lib/db-error";
import { parisLocalToISO, fmtDayShort } from "@/lib/dates";
import { fixtureLabel, type ClubNames } from "@/lib/matches";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";

type MatchInfo = { id: string; kind: string; is_home: boolean; opponent: string; kickoff: string; teams: { short_name: string } | null };

async function matchInfo(matchId: string) {
  const { data } = await createAdminClient()
    .from("matches")
    .select("id, kind, is_home, opponent, kickoff, teams(short_name)")
    .eq("id", matchId)
    .maybeSingle();
  return data as unknown as MatchInfo | null;
}

const label = (m: MatchInfo, club: ClubNames) => `${m.teams?.short_name ?? ""} · ${fixtureLabel(m, club)}, ${fmtDayShort(m.kickoff)}`;

/** Prévient en tâche de fond, sans jamais prévenir l'auteur de l'action. */
async function notify(v: Viewer, matchId: string, users: () => Promise<string[]>, body: (m: MatchInfo) => string) {
  const club = await getClub();
  after(async () => {
    const m = await matchInfo(matchId);
    if (!m) return;
    const ids = (await users()).filter((id) => id !== v.profile.id);
    await pushToUsers(club.id, ids, { title: `Covoiturage · ${m.teams?.short_name ?? ""}`, body: body(m), url: `/matchs/${matchId}#covoiturage` });
  });
}

const me = (v: Viewer) => shortName(v.profile);

async function playerName(playerId: string) {
  const { data } = await createAdminClient().from("players").select("first_name, last_name").eq("id", playerId).maybeSingle();
  return shortName(data);
}

async function offerOf(offerId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("carpool_offers").select("id, match_id, driver_id").eq("id", offerId).maybeSingle();
  return data;
}

/** Proposer (ou modifier) ses places pour un match. */
export async function saveCarpoolOffer(form: FormData): Promise<string | void> {
  const club = await getClub();
  const v = await requireActive();
  const matchId = str(form, "match_id");
  const seats = Number(form.get("seats"));
  if (!Number.isInteger(seats) || seats < 1 || seats > 8) return "Entre 1 et 8 places.";
  const departs = str(form, "departs_at");
  const row = {
    seats,
    departs_at: departs ? parisLocalToISO(departs) : null,
    meet_place: str(form, "meet_place").slice(0, 120) || null,
    phone: str(form, "phone").slice(0, 20) || null,
    notes: str(form, "notes").slice(0, 200) || null,
  };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("carpool_offers")
    .select("id")
    .eq("match_id", matchId)
    .eq("driver_id", v.profile.id)
    .maybeSingle();
  const { error } = existing
    ? await supabase.from("carpool_offers").update(row).eq("id", existing.id)
    : await supabase.from("carpool_offers").insert({ match_id: matchId, driver_id: v.profile.id, ...row });
  if (error) return dbMessage(error);

  if (!existing) {
    // Les familles qui cherchent une place sont prévenues
    notify(
      v,
      matchId,
      async () => {
        const { data } = await createAdminClient().from("carpool_requests").select("player_id").eq("match_id", matchId);
        return familyOf((data ?? []).map((r) => r.player_id));
      },
      (m) => `${me(v)} propose ${seats} place${seats > 1 ? "s" : ""} pour ${label(m, club)}.`,
    );
  }
  revalidatePath(`/matchs/${matchId}`);
}

/** Retirer sa proposition : les passagers sont prévenus. */
export async function deleteCarpoolOffer(form: FormData): Promise<string | void> {
  const club = await getClub();
  const v = await requireActive();
  const offer = await offerOf(str(form, "offer_id"));
  if (!offer) return "Proposition introuvable.";
  const supabase = await createClient();
  const { data: passengers } = await supabase.from("carpool_passengers").select("player_id").eq("offer_id", offer.id);
  const { error, count } = await supabase.from("carpool_offers").delete({ count: "exact" }).eq("id", offer.id);
  if (error) return dbMessage(error);
  if (!count) return "Action non autorisée.";
  const players = (passengers ?? []).map((p) => p.player_id);
  notify(v, offer.match_id, () => familyOf(players), (m) => `La voiture de ${me(v)} ne part plus (${label(m, club)}). Cherche une autre place.`);
  revalidatePath(`/matchs/${offer.match_id}`);
}

/** « Je cherche une place pour Lucas » */
export async function requestCarpoolSeat(form: FormData): Promise<string | void> {
  const club = await getClub();
  const v = await requireActive();
  const matchId = str(form, "match_id");
  const playerId = str(form, "player_id");
  const supabase = await createClient();
  const { error } = await supabase
    .from("carpool_requests")
    .insert({ match_id: matchId, player_id: playerId, created_by: v.profile.id });
  if (error) return dbMessage(error);

  // Les conducteurs qui ont encore de la place sont prévenus
  notify(
    v,
    matchId,
    async () => {
      const { data } = await createAdminClient()
        .from("carpool_offers")
        .select("driver_id, seats, carpool_passengers(player_id)")
        .eq("match_id", matchId);
      return (data ?? []).filter((o) => o.carpool_passengers.length < o.seats).map((o) => o.driver_id);
    },
    (m) => `${m.teams?.short_name ?? ""} : une place est demandée pour un joueur (${label(m, club)}).`,
  );
  revalidatePath(`/matchs/${matchId}`);
}

export async function cancelCarpoolRequest(form: FormData): Promise<string | void> {
  await requireActive();
  const matchId = str(form, "match_id");
  const supabase = await createClient();
  const { error } = await supabase.from("carpool_requests").delete().eq("match_id", matchId).eq("player_id", str(form, "player_id"));
  if (error) return dbMessage(error);
  revalidatePath(`/matchs/${matchId}`);
}

/** Installer un joueur dans une voiture : par son parent, ou par le conducteur si une place était demandée. */
export async function joinCarpool(form: FormData): Promise<string | void> {
  const club = await getClub();
  const v = await requireActive();
  const offer = await offerOf(str(form, "offer_id"));
  if (!offer) return "Proposition introuvable.";
  const playerId = str(form, "player_id");
  const supabase = await createClient();
  const { error } = await supabase.rpc("carpool_join", { p_offer: offer.id, p_player: playerId });
  if (error) return dbMessage(error);

  const byDriver = offer.driver_id === v.profile.id;
  const name = await playerName(playerId);
  notify(
    v,
    offer.match_id,
    async () => (byDriver ? familyOf([playerId]) : [offer.driver_id]),
    (m) =>
      byDriver
        ? `${me(v)} emmène ${name} : ${label(m, club)}. Le rendez-vous est dans l'appli.`
        : `${me(v)} a réservé une place pour ${name} dans ta voiture (${label(m, club)}).`,
  );
  revalidatePath(`/matchs/${offer.match_id}`);
}

/** Retirer un joueur d'une voiture (son parent, le conducteur ou l'encadrement). */
export async function leaveCarpool(form: FormData): Promise<string | void> {
  const club = await getClub();
  const v = await requireActive();
  const offer = await offerOf(str(form, "offer_id"));
  if (!offer) return "Proposition introuvable.";
  const playerId = str(form, "player_id");
  const supabase = await createClient();
  const { error, count } = await supabase
    .from("carpool_passengers")
    .delete({ count: "exact" })
    .eq("offer_id", offer.id)
    .eq("player_id", playerId);
  if (error) return dbMessage(error);
  if (!count) return "Action non autorisée.";

  const byDriver = offer.driver_id === v.profile.id;
  const name = await playerName(playerId);
  notify(
    v,
    offer.match_id,
    async () => (byDriver ? familyOf([playerId]) : [offer.driver_id]),
    (m) =>
      byDriver
        ? `${me(v)} ne peut plus emmener ${name} (${label(m, club)}). Cherche une autre place.`
        : `${name} ne monte plus dans ta voiture : une place s'est libérée (${label(m, club)}).`,
  );
  revalidatePath(`/matchs/${offer.match_id}`);
}
