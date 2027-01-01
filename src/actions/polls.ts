"use server";

import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireActive, requireStaff, canManageTeam } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { pushToUsers, teamAudience, allActiveUsers } from "@/lib/push";
import { parisLocalToISO } from "@/lib/dates";
import { getClub } from "@/lib/club";
import type { FormState } from "@/actions/auth";
import { str } from "@/lib/form";

const AUDIENCES = ["all", "parents", "players"] as const;

/** Crée un sondage (équipe ou tout le club) et prévient les personnes concernées. */
export async function createPoll(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  const v = await requireStaff();
  const target = str(form, "team_id"); // "club" = tout le club
  const teamId = target === "club" ? null : target;
  if (teamId ? !canManageTeam(v, teamId) : !v.profile.is_admin) return { error: "Tu ne peux pas créer ce sondage." };

  const audience = (AUDIENCES as readonly string[]).includes(str(form, "audience")) ? (str(form, "audience") as (typeof AUDIENCES)[number]) : "all";
  const question = str(form, "question").slice(0, 200);
  const details = str(form, "details").slice(0, 1000) || null;
  const options = [...new Set(str(form, "options").split("\n").map((o) => o.trim().slice(0, 80)).filter(Boolean))];
  const closesLocal = str(form, "closes_at");
  const closesAt = closesLocal ? parisLocalToISO(closesLocal) : null;

  if (question.length < 3) return { error: "Écrivez la question." };
  if (options.length < 2) return { error: "Il faut au moins deux choix (un par ligne)." };
  if (options.length > 15) return { error: "Quinze choix au maximum." };
  if (closesAt && Date.parse(closesAt) <= Date.now()) return { error: "La date de clôture est déjà passée." };

  const supabase = await createClient();
  const { data: poll, error } = await supabase
    .from("polls")
    .insert({
      team_id: teamId,
      audience: teamId ? audience : "all",
      question,
      details,
      multiple: form.get("multiple") === "on",
      allow_comment: form.get("allow_comment") === "on",
      closes_at: closesAt,
      created_by: v.profile.id,
    })
    .select("id")
    .single();
  if (error || !poll) return { error: "Impossible de créer le sondage." };
  const { error: e2 } = await supabase.from("poll_options").insert(options.map((label, position) => ({ poll_id: poll.id, label, position })));
  if (e2) {
    await supabase.from("polls").delete().eq("id", poll.id);
    return { error: "Impossible d'enregistrer les choix." };
  }

  const { data: team } = teamId ? await supabase.from("teams").select("short_name").eq("id", teamId).single() : { data: null };
  after(async () => {
    const ids = teamId ? await teamAudience(teamId, teamId ? audience : "all", false) : await allActiveUsers(club.id);
    await pushToUsers(club.id, ids.filter((id) => id !== v.profile.id),
      { title: `Sondage · ${team?.short_name ?? club.name}`, body: question, url: `/sondages/${poll.id}` },
    );
  });
  revalidatePath("/sondages");
  revalidatePath("/");
  redirect(`/sondages/${poll.id}`);
}

/** Répondre ou changer sa réponse (contrôles dans poll_vote : visibilité, clôture, nombre de choix). */
export async function votePoll(_: FormState, form: FormData): Promise<FormState> {
  await requireActive();
  const pollId = str(form, "poll_id");
  const choices = form.getAll("option").map(String).filter(Boolean);
  if (!choices.length) return { error: "Choisis une réponse." };
  const supabase = await createClient();
  const { error } = await supabase.rpc("poll_vote", { p_poll: pollId, p_options: choices, p_comment: str(form, "comment") || null });
  if (error) {
    if (error.message.includes("clos")) return { error: "Ce sondage est clos." };
    if (error.message.includes("Un seul")) return { error: "Un seul choix possible." };
    return { error: "Impossible d'enregistrer ta réponse." };
  }
  revalidatePath(`/sondages/${pollId}`);
  revalidatePath("/sondages");
  revalidatePath("/");
  return { ok: "Réponse enregistrée. Tu peux la modifier tant que le sondage est ouvert." };
}

/** Relance seulement les personnes qui n'ont pas répondu (une fois toutes les 12 h au plus). */
export async function remindPoll(_: FormState, form: FormData): Promise<FormState> {
  const club = await getClub();
  await requireStaff();
  const pollId = str(form, "poll_id");
  const supabase = await createClient();
  const { data: poll } = await supabase.from("polls").select("question, teams(short_name)").eq("id", pollId).maybeSingle();
  if (!poll) return { error: "Sondage introuvable." };
  const { data, error } = await supabase.rpc("poll_remind", { p_poll: pollId });
  if (error) return { error: "Réservé à l'encadrement." };
  const ids = ((data ?? []) as { user_id: string }[]).map((r) => r.user_id);
  if (!ids.length) return { ok: "Rien à relancer : tout le monde a répondu, le sondage est clos, ou une relance a eu lieu il y a moins de 12 h." };
  const from = (poll.teams as unknown as { short_name: string } | null)?.short_name ?? club.name;
  after(() => pushToUsers(club.id, ids, { title: `Rappel · sondage ${from}`, body: poll.question, url: `/sondages/${pollId}` }));
  revalidatePath(`/sondages/${pollId}`);
  return { ok: `Rappel envoyé à ${ids.length} personne${ids.length > 1 ? "s" : ""} sans réponse.` };
}

export async function closePoll(form: FormData) {
  await requireStaff();
  const pollId = str(form, "poll_id");
  const supabase = await createClient();
  const { error } = await supabase.from("polls").update({ closes_at: new Date().toISOString() }).eq("id", pollId);
  if (error) throw new Error("Impossible de clore le sondage.");
  revalidatePath(`/sondages/${pollId}`);
  revalidatePath("/sondages");
}

export async function deletePoll(form: FormData) {
  await requireStaff();
  const supabase = await createClient();
  const { error } = await supabase.from("polls").delete().eq("id", str(form, "poll_id"));
  if (error) throw new Error("Impossible de supprimer le sondage.");
  revalidatePath("/sondages");
  redirect("/sondages");
}
