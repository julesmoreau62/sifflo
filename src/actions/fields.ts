"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { createClient, createAdminClient } from "@/lib/supabase/server";
import { pushToUsers, teamAudience } from "@/lib/push";
import { dbMessage } from "@/lib/db-error";
import { fmtDateOnly, fmtTime } from "@/lib/dates";
import { fixtureLabel } from "@/lib/matches";
import { getClub } from "@/lib/club";
import { str } from "@/lib/form";
import { forgetPublicHome } from "@/lib/home-public";

const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s);

type Item = { kind: "match" | "training"; item_id: string; team_id: string };

/** Les dirigeants ferment les terrains pour la journée : matchs à domicile et séances choisis. */
export async function closeFields(form: FormData): Promise<string | void> {
  await requireAdmin();
  const day = str(form, "day");
  const reason = str(form, "reason");
  const status = str(form, "match_status");
  if (!isDay(day)) return "Journée invalide.";
  if (status !== "postponed" && status !== "cancelled") return "Choisis « reporté » ou « annulé ».";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("close_fields", {
    p_day: day,
    p_reason: reason,
    p_match_status: status,
    p_matches: form.getAll("match_ids").map(String),
    p_trainings: form.getAll("training_ids").map(String),
  });
  if (error) return dbMessage(error);
  const items = (data ?? []) as Item[];
  const verb = status === "postponed" ? "reporté" : "annulé";
  after(() =>
    notifyItems(items, {
      title: `Terrains fermés · ${fmtDateOnly(day)}`,
      intro: `${reason}.`,
      match: (line) => `Match ${verb} : ${line}`,
      training: (line) => `Entraînement annulé : ${line}`,
    }),
  );
  await revalidateItems(items);
}

/** Erreur ou levée de l'arrêté : on rétablit ce que la fermeture avait annulé. */
export async function reopenFields(form: FormData): Promise<string | void> {
  await requireAdmin();
  const day = str(form, "day");
  if (!isDay(day)) return "Journée invalide.";
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("reopen_fields", { p_day: day });
  if (error) return dbMessage(error);
  const items = (data ?? []) as Item[];
  after(() =>
    notifyItems(items, {
      title: `Terrains rouverts · ${fmtDateOnly(day)}`,
      intro: "Finalement, on joue.",
      match: (line) => `Match maintenu : ${line}`,
      training: (line) => `Entraînement maintenu : ${line}`,
    }),
  );
  await revalidateItems(items);
}

async function revalidateItems(items: Item[]) {
  // Bandeau « Terrains fermés » de l'accueil gardé 30 s dans le cache partagé : relu tout de suite ici
  await forgetPublicHome();
  revalidatePath("/");
  revalidatePath("/matchs");
  revalidatePath("/admin/terrain");
  for (const it of items) {
    revalidatePath(it.kind === "match" ? `/matchs/${it.item_id}` : `/entrainements/${it.item_id}`);
    revalidatePath(`/equipes/${it.team_id}`);
  }
}

type Wording = {
  title: string;
  intro: string;
  match: (line: string) => string;
  training: (line: string) => string;
};

/**
 * Une seule notification par compte, qui ne liste que ses équipes : une famille avec trois
 * enfants reçoit un message, pas trois. Les supporters ne sont prévenus que pour les matchs,
 * selon leur préférence « matchs ».
 */
async function notifyItems(items: Item[], w: Wording) {
  const club = await getClub();
  if (!items.length || !process.env.SUPABASE_SECRET_KEY) return;
  const admin = createAdminClient();
  const ids = (k: Item["kind"]) => items.filter((i) => i.kind === k).map((i) => i.item_id);
  const [{ data: matches }, { data: trainings }] = await Promise.all([
    admin.from("matches").select("id, team_id, kind, opponent, is_home, kickoff, teams(short_name)").in("id", ids("match")),
    admin.from("trainings").select("id, team_id, starts_at, teams(short_name)").in("id", ids("training")),
  ]);
  const short = (t: unknown) => (t as { short_name: string } | null)?.short_name ?? "";
  const lines = [
    ...(matches ?? []).map((m) => ({
      team: m.team_id,
      isMatch: true,
      at: m.kickoff as string,
      url: `/matchs/${m.id}`,
      text: w.match(`${short(m.teams)} · ${fixtureLabel(m, club)} (${fmtTime(m.kickoff)})`),
    })),
    ...(trainings ?? []).map((t) => ({
      team: t.team_id,
      isMatch: false,
      at: t.starts_at as string,
      url: `/entrainements/${t.id}`,
      text: w.training(`${short(t.teams)} (${fmtTime(t.starts_at)})`),
    })),
  ].sort((a, b) => a.at.localeCompare(b.at));

  // Destinataires par équipe : membres (toujours) et supporters (matchs seulement)
  const teams = [...new Set(lines.map((l) => l.team))];
  const audiences = await Promise.all(
    teams.map(async (team) => {
      const members = await teamAudience(team, "all", false);
      const withFollowers = lines.some((l) => l.team === team && l.isMatch) ? await teamAudience(team, "all", true) : members;
      return { team, members: new Set(members), all: withFollowers };
    }),
  );

  const perUser = new Map<string, { member: boolean; lines: typeof lines }>();
  for (const a of audiences) {
    for (const user of a.all) {
      const member = a.members.has(user);
      const mine = lines.filter((l) => l.team === a.team && (member || l.isMatch));
      if (!mine.length) continue;
      const cur = perUser.get(user) ?? { member: false, lines: [] };
      cur.member ||= member;
      cur.lines.push(...mine.filter((l) => !cur.lines.includes(l)));
      perUser.set(user, cur);
    }
  }

  // Regroupe les comptes qui reçoivent exactement le même message
  const groups = new Map<string, { member: boolean; body: string; url: string; users: string[] }>();
  for (const [user, { member, lines: mine }] of perUser) {
    mine.sort((a, b) => a.at.localeCompare(b.at));
    const shown = mine.slice(0, 4).map((l) => l.text);
    if (mine.length > 4) shown.push(`et ${mine.length - 4} autre(s).`);
    const body = `${w.intro} ${shown.join(" · ")}`;
    const url = mine.length === 1 ? mine[0].url : "/";
    const key = `${member}|${url}|${body}`;
    const g = groups.get(key) ?? { member, body, url, users: [] };
    g.users.push(user);
    groups.set(key, g);
  }
  await Promise.all(
    [...groups.values()].map((g) =>
      pushToUsers(club.id, g.users, { title: w.title, body: g.body, url: g.url }, g.member ? null : "matches"),
    ),
  );
}
