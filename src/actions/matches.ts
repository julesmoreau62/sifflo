"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { requireStaff, canManageTeam, requireActive, requireAdmin } from "@/lib/auth";
import { pushToUsers, convocationAudience } from "@/lib/push";
import { notifyTeamAndFollowers } from "@/lib/notify";
import { notifyPredictionResults } from "@/lib/prediction-notify";
import { parisLocalToISO, fmtDateTime, fmtTime } from "@/lib/dates";
import { getClub } from "@/lib/club";
import { fixtureLabel, isPlateau } from "@/lib/matches";
import { str, opt, check } from "@/lib/form";
import { overridesSomeoneElse, notifyOverride } from "@/lib/answer-override";

type MatchInfo = { id: string; team_id: string; kind: string; opponent: string; kickoff: string; teams: { short_name: string } | null };

async function loadMatch(id: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select("id, team_id, kind, opponent, kickoff, is_home, status, time_tbc, teams(short_name)")
    .eq("id", id)
    .single();
  return data as unknown as (MatchInfo & { status: string; time_tbc: boolean; is_home: boolean }) | null;
}

export async function saveMatch(form: FormData) {
  const club = await getClub();
  const v = await requireStaff();
  const id = str(form, "id");
  const teamId = str(form, "team_id");
  if (!canManageTeam(v, teamId)) throw new Error("Équipe non autorisée");
  const supabase = await createClient();

  const kind = str(form, "kind") === "plateau" ? "plateau" : "match";
  const opponent = str(form, "opponent");
  if (kind === "match" && !opponent) throw new Error("Adversaire obligatoire");
  const kickoffLocal = str(form, "kickoff");
  const kickoff = parisLocalToISO(kickoffLocal);
  // Plateau : heure de fin facultative, le même jour que le début
  const endsTime = kind === "plateau" ? str(form, "ends_time") : "";
  const ends_at = endsTime ? parisLocalToISO(`${kickoffLocal.slice(0, 10)}T${endsTime}`) : null;
  if (ends_at && ends_at <= kickoff) throw new Error("La fin du plateau doit suivre le début");

  const row = {
    team_id: teamId,
    kind,
    opponent,
    is_home: str(form, "is_home") === "1",
    kickoff,
    ends_at,
    time_tbc: form.get("time_tbc") === "on",
    venue: opt(form, "venue"),
    address: opt(form, "address"),
    competition: opt(form, "competition"),
    notes: opt(form, "notes"),
  };

  if (!id) {
    const newId = crypto.randomUUID();
    check((await supabase.from("matches").insert({ id: newId, ...row })).error);
    revalidatePath("/matchs");
    redirect(`/admin/matchs/${newId}`);
  }

  const before = await loadMatch(id);
  check((await supabase.from("matches").update(row).eq("id", id)).error);

  // L'horaire change : le rendez-vous de la convocation suit, et l'équipe est prévenue.
  if (before && new Date(before.kickoff).getTime() !== new Date(row.kickoff).getTime()) {
    const delta = new Date(row.kickoff).getTime() - new Date(before.kickoff).getTime();
    const { data: conv } = await supabase.from("convocations").select("id, meet_at").eq("match_id", id).maybeSingle();
    if (conv) {
      const meet = new Date(new Date(conv.meet_at).getTime() + delta).toISOString();
      check((await supabase.from("convocations").update({ meet_at: meet }).eq("id", conv.id)).error);
    }
    if (!row.time_tbc) {
      notifyTeamAndFollowers(teamId, {
        title: `Changement d'horaire · ${before.teams?.short_name ?? ""}`,
        body: `${fixtureLabel(row, club)} : ${fmtDateTime(row.kickoff)}${conv ? " (rendez-vous décalé d'autant)" : ""}`,
        url: `/matchs/${id}`,
      });
    }
  }
  revalidatePath(`/matchs/${id}`);
  revalidatePath(`/admin/matchs/${id}`);
}

export async function setMatchStatus(form: FormData) {
  const club = await getClub();
  const v = await requireStaff();
  const id = str(form, "id");
  const status = str(form, "status") as "scheduled" | "postponed" | "cancelled";
  const m = await loadMatch(id);
  if (!m || !canManageTeam(v, m.team_id)) throw new Error("Non autorisé");
  const supabase = await createClient();
  check(
    (await supabase.from("matches").update({ status, score_for: null, score_against: null }).eq("id", id)).error,
  );
  const words = { postponed: "reporté", cancelled: "annulé", scheduled: "rétabli" } as const;
  notifyTeamAndFollowers(m.team_id, {
    title: `${isPlateau(m) ? "Plateau" : "Match"} ${words[status]} · ${m.teams?.short_name ?? ""}`,
    body: `${fixtureLabel(m, club)} (${fmtDateTime(m.kickoff)}) : ${words[status]}.`,
    url: `/matchs/${id}`,
  });
  revalidatePath(`/admin/matchs/${id}`);
  revalidatePath(`/matchs/${id}`);
}

export async function setResult(form: FormData) {
  const club = await getClub();
  const v = await requireStaff();
  const id = str(form, "id");
  const m = await loadMatch(id);
  if (!m || !canManageTeam(v, m.team_id)) throw new Error("Non autorisé");
  if (isPlateau(m)) throw new Error("Un plateau n'a pas de score");
  const sf = Number(form.get("score_for"));
  const sa = Number(form.get("score_against"));
  if (!Number.isInteger(sf) || !Number.isInteger(sa) || sf < 0 || sa < 0) throw new Error("Score invalide");
  const supabase = await createClient();
  const first = m.status !== "played";
  // Première saisie du résultat : ouvre le vote de l'homme du match pour 24 h
  check(
    (
      await supabase
        .from("matches")
        .update({ status: "played", score_for: sf, score_against: sa, period: 0, ...(first ? { ended_at: new Date().toISOString() } : {}) })
        .eq("id", id)
    ).error,
  );

  const home = m.is_home ? `${club.shortName} ${sf}` : `${m.opponent} ${sa}`;
  const away = m.is_home ? `${sa} ${m.opponent}` : `${sf} ${club.shortName}`;
  const verdict = sf > sa ? "Victoire" : sf < sa ? "Défaite" : "Match nul";
  notifyTeamAndFollowers(m.team_id, {
    title: `${first ? "Résultat" : "Score corrigé"} · ${m.teams?.short_name ?? ""} · ${verdict}`,
    body: `${home} – ${away}`,
    url: `/matchs/${id}`,
  });
  // Premier résultat saisi : points et rang de chaque pronostiqueur (pas à chaque correction)
  if (first) notifyPredictionResults(club, id, `${home} – ${away}`);
  revalidatePath(`/admin/matchs/${id}`);
  revalidatePath(`/matchs/${id}`);
  revalidatePath("/");
}

export async function deleteMatch(form: FormData) {
  const v = await requireStaff();
  const id = str(form, "id");
  const m = await loadMatch(id);
  if (!m || !canManageTeam(v, m.team_id)) throw new Error("Non autorisé");
  const supabase = await createClient();
  check((await supabase.from("matches").delete().eq("id", id)).error);
  revalidatePath("/matchs");
  redirect("/admin/matchs");
}

// ---------- Convocations ----------

export async function saveConvocation(form: FormData) {
  const club = await getClub();
  const v = await requireStaff();
  const matchId = str(form, "match_id");
  const m = await loadMatch(matchId);
  if (!m || !canManageTeam(v, m.team_id)) throw new Error("Non autorisé");
  const supabase = await createClient();
  const publish = str(form, "intent") === "publish";
  const playerIds = form.getAll("player_ids").map(String);

  const { data: existing } = await supabase
    .from("convocations")
    .select("id, published")
    .eq("match_id", matchId)
    .maybeSingle();

  const row = {
    match_id: matchId,
    meet_at: parisLocalToISO(str(form, "meet_at")),
    meet_place: opt(form, "meet_place"),
    message: opt(form, "message"),
    published: publish || !!existing?.published,
  };

  let convId = existing?.id as string | undefined;
  if (convId) {
    check((await supabase.from("convocations").update(row).eq("id", convId)).error);
  } else {
    convId = crypto.randomUUID();
    check((await supabase.from("convocations").insert({ id: convId, created_by: v.profile.id, ...row })).error);
  }

  // Synchronise la liste des convoqués sans perdre les réponses déjà données
  const { data: current } = await supabase
    .from("convocation_players")
    .select("player_id")
    .eq("convocation_id", convId);
  const cur = new Set((current ?? []).map((r) => r.player_id));
  const wanted = new Set(playerIds);
  const toAdd = playerIds.filter((p) => !cur.has(p));
  const toRemove = [...cur].filter((p) => !wanted.has(p));
  if (toRemove.length) {
    check(
      (await supabase.from("convocation_players").delete().eq("convocation_id", convId).in("player_id", toRemove)).error,
    );
  }
  if (toAdd.length) {
    check(
      (
        await supabase
          .from("convocation_players")
          .insert(toAdd.map((player_id) => ({ convocation_id: convId, player_id })))
      ).error,
    );
  }

  const justPublished = publish && !existing?.published;
  const id = convId;
  if (justPublished || (existing?.published && toAdd.length)) {
    after(async () => {
      let users = await convocationAudience(id);
      if (!justPublished) {
        // Déjà publiée : on ne prévient que les nouveaux convoqués
        const admin = createAdminClient();
        const [{ data: self }, { data: par }] = await Promise.all([
          admin.from("players").select("user_id").in("id", toAdd),
          admin.from("guardians").select("user_id").in("player_id", toAdd),
        ]);
        const fresh = new Set([...(self ?? []).map((r) => r.user_id), ...(par ?? []).map((r) => r.user_id)]);
        users = users.filter((u) => fresh.has(u));
      }
      await pushToUsers(club.id, users, {
        title: `Convocation · ${m.teams?.short_name ?? ""}`,
        body: `${fixtureLabel(m, club)}, ${fmtDateTime(m.kickoff)}. RDV ${fmtTime(row.meet_at)}${row.meet_place ? ` · ${row.meet_place}` : ""}. Réponds dans l'appli.`,
        url: `/matchs/${matchId}`,
      });
    });
  }

  revalidatePath(`/matchs/${matchId}`);
  redirect(`/matchs/${matchId}`);
}

export async function respondConvocation(form: FormData) {
  const v = await requireActive();
  const supabase = await createClient();
  const matchId = str(form, "match_id");
  const convId = str(form, "convocation_id");
  const playerId = str(form, "player_id");
  const response = str(form, "response");
  const { data: prev } = await supabase
    .from("convocation_players")
    .select("response, responded_by")
    .eq("convocation_id", convId)
    .eq("player_id", playerId)
    .maybeSingle();
  const { error } = await supabase.rpc("respond_convocation", { p_conv: convId, p_player: playerId, p_response: response });
  check(error);
  // Parent et ado répondent tous les deux : celui dont la réponse est remplacée est prévenu
  if (overridesSomeoneElse(prev, v.profile.id, response)) {
    const [club, m] = await Promise.all([getClub(), loadMatch(matchId)]);
    after(async () => {
      await notifyOverride({
        clubId: club.id,
        previousAuthor: prev!.responded_by!,
        author: v.profile.first_name,
        playerId,
        response,
        title: `Convocation · ${m?.teams?.short_name ?? "match"}`,
        url: `/matchs/${matchId}`,
      });
    });
  }
  revalidatePath(`/matchs/${matchId}`);
  revalidatePath("/");
}

/** Partenaire qui présente le match (dirigeants seulement). Vide = partenaire de la semaine. */
export async function setMatchSponsor(form: FormData): Promise<string | void> {
  await requireAdmin();
  const matchId = str(form, "match_id");
  const partnerId = str(form, "partner_id");
  const supabase = await createClient();
  const { error } = partnerId
    ? await supabase.from("match_sponsors").upsert({ match_id: matchId, partner_id: partnerId })
    : await supabase.from("match_sponsors").delete().eq("match_id", matchId);
  if (error) return "Enregistrement impossible.";
  revalidatePath(`/admin/matchs/${matchId}`);
  revalidatePath(`/matchs/${matchId}`);
  revalidatePath("/");
}
