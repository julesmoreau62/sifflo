"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { dbMessage } from "@/lib/db-error";
import { parseRoster, nameKey, MAX_IMPORT, type ImportedPlayer } from "@/lib/roster-import";

export type RosterImportState = { ok?: string; error?: string } | undefined;

const plural = (n: number, s: string) => `${n} ${s}${n > 1 ? "s" : ""}`;

/**
 * Import d'un effectif collé. Un joueur déjà connu (même nom et prénom, dates de naissance compatibles)
 * n'est pas recréé : il est ignoré s'il est déjà dans l'équipe, sinon rattaché (surclassement, deuxième équipe).
 * Seuls les joueurs visibles de l'auteur (RLS) peuvent être reconnus.
 */
export async function importRoster(_: RosterImportState, form: FormData): Promise<RosterImportState> {
  const v = await requireStaff();
  const teamId = String(form.get("team_id") ?? "");
  if (!canManageTeam(v, teamId)) return { error: "Action non autorisée." };

  const rows = parseRoster(String(form.get("roster") ?? ""));
  const valid = rows.flatMap((r) => (r.ok ? [r.player] : []));
  const invalid = rows.length - valid.length;
  if (!valid.length) return { error: rows.length ? "Aucune ligne lisible : vérifie le format." : "Colle la liste des joueurs." };
  if (valid.length > MAX_IMPORT) return { error: `${MAX_IMPORT} joueurs au plus par import.` };

  const supabase = await createClient();
  const [{ data: known, error: e1 }, { data: inTeam, error: e2 }] = await Promise.all([
    supabase.from("players").select("id, first_name, last_name, birth_date"),
    supabase.from("team_players").select("player_id").eq("team_id", teamId),
  ]);
  if (e1 || e2) return { error: dbMessage(e1 ?? e2) };
  const teamIds = new Set((inTeam ?? []).map((r) => r.player_id));

  const sameBirth = (a: string | null, b: string | null) => !a || !b || a === b;
  const findKnown = (p: ImportedPlayer) => {
    const k = nameKey(p.first_name, p.last_name);
    const matches = (known ?? []).filter((x) => nameKey(x.first_name, x.last_name) === k && sameBirth(x.birth_date, p.birth_date));
    // Préférer celui déjà dans l'équipe, puis une date identique.
    return (
      matches.find((x) => teamIds.has(x.id)) ??
      matches.find((x) => x.birth_date && x.birth_date === p.birth_date) ??
      matches[0]
    );
  };

  const seen = new Set<string>();
  const toCreate: (ImportedPlayer & { id: string })[] = [];
  const toLink: string[] = [];
  let already = 0;
  let duplicates = 0;
  for (const p of valid) {
    const key = `${nameKey(p.first_name, p.last_name)}|${p.birth_date ?? ""}`;
    if (seen.has(key)) {
      duplicates++;
      continue;
    }
    seen.add(key);
    const k = findKnown(p);
    if (k && teamIds.has(k.id)) already++;
    else if (k) {
      if (!toLink.includes(k.id)) toLink.push(k.id);
      else duplicates++;
    } else toCreate.push({ ...p, id: crypto.randomUUID() });
  }

  // id généré ici : un éducateur ne « voit » le joueur qu'une fois rattaché à son équipe.
  if (toCreate.length) {
    const { error } = await supabase.from("players").insert(toCreate);
    if (error) return { error: dbMessage(error) };
  }
  const links = [...toCreate.map((p) => p.id), ...toLink].map((player_id) => ({ team_id: teamId, player_id }));
  if (links.length) {
    const { error } = await supabase.from("team_players").insert(links);
    if (error) return { error: dbMessage(error) };
  }
  revalidatePath(`/admin/equipes/${teamId}`);

  const parts = [];
  if (toCreate.length) parts.push(`${plural(toCreate.length, "joueur")} ajouté${toCreate.length > 1 ? "s" : ""}`);
  if (toLink.length) parts.push(`${plural(toLink.length, "joueur")} d'une autre équipe rattaché${toLink.length > 1 ? "s" : ""}`);
  if (already) parts.push(`${already} déjà dans l'équipe`);
  if (duplicates) parts.push(`${plural(duplicates, "doublon")} dans la liste`);
  if (invalid) parts.push(`${plural(invalid, "ligne")} ignorée${invalid > 1 ? "s" : ""}`);
  return { ok: parts.join(" · ") + "." };
}
