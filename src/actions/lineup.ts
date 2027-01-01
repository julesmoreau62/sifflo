"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireStaff, canManageTeam } from "@/lib/auth";
import { liveMinute } from "@/lib/live";
import { FORMATIONS, onField, spots, subMinute } from "@/lib/lineup";
import type { FormState } from "@/actions/auth";
import { str, clickTime, opId, isDuplicate } from "@/lib/form";

type M = {
  id: string;
  team_id: string;
  kind: string;
  status: string;
  period: number;
  live_started_at: string | null;
  second_half_at: string | null;
  teams: { half_minutes: number } | null;
};

async function load(id: string) {
  const v = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("matches")
    .select("id, team_id, kind, status, period, live_started_at, second_half_at, teams(half_minutes)")
    .eq("id", id)
    .maybeSingle();
  const m = data as unknown as M | null;
  if (!m || !canManageTeam(v, m.team_id)) return { error: "Réservé à l'encadrement de l'équipe." } as const;
  if (m.kind === "plateau") return { error: "Pas de composition pour un plateau." } as const;
  return { v, supabase, m } as const;
}

const done = (id: string) => {
  revalidatePath(`/matchs/${id}`);
  revalidatePath(`/matchs/${id}/compo`);
};

/** Enregistre la composition : système, titulaires placés, remplaçants. Remplace la précédente. */
export async function saveLineup(_: FormState, form: FormData): Promise<FormState> {
  const r = await load(str(form, "match_id"));
  if ("error" in r) return { error: r.error };
  const { supabase, m } = r;

  const formation = str(form, "formation");
  if (!Object.values(FORMATIONS).flat().includes(formation)) return { error: "Système de jeu inconnu." };

  const starters = spots(formation)
    .map((s) => ({ slot: s.slot, player_id: str(form, `slot_${s.slot}`) }))
    .filter((s) => s.player_id);
  const ids = starters.map((s) => s.player_id);
  if (new Set(ids).size !== ids.length) return { error: "Un joueur est placé deux fois sur le terrain." };
  const subs = [...new Set(form.getAll("subs").map(String))].filter((p) => p && !ids.includes(p));

  const { error: e1 } = await supabase.from("matches").update({ formation }).eq("id", m.id);
  const { error: e2 } = await supabase.from("match_lineups").delete().eq("match_id", m.id);
  if (e1 || e2) return { error: "Impossible d'enregistrer la composition." };
  const rows = [
    ...starters.map((s) => ({ match_id: m.id, player_id: s.player_id, role: "starter" as const, slot: s.slot })),
    ...subs.map((p) => ({ match_id: m.id, player_id: p, role: "sub" as const, slot: null })),
  ];
  if (rows.length) {
    const { error } = await supabase.from("match_lineups").insert(rows);
    if (error) return { error: "Impossible d'enregistrer la composition." };
  }
  done(m.id);
  return { ok: `Composition enregistrée : ${starters.length} titulaire${starters.length > 1 ? "s" : ""}, ${subs.length} remplaçant${subs.length > 1 ? "s" : ""}.` };
}

/** Changement saisi au bord du terrain (ou après coup, avec la minute). */
export async function addSubstitution(form: FormData) {
  const r = await load(str(form, "match_id"));
  if ("error" in r) throw new Error(r.error);
  const { v, supabase, m } = r;
  if (m.status !== "live" && m.status !== "played") throw new Error("Le match n'a pas commencé");
  const out = str(form, "player_out");
  const inn = str(form, "player_in");
  if (!out || !inn || out === inn) throw new Error("Choisis le joueur qui sort et celui qui entre");

  const half = m.teams?.half_minutes ?? 45;
  const typed = str(form, "minute");
  const minute = typed
    ? Math.max(0, Math.min(2 * half, Number(typed) || 0))
    : subMinute(liveMinute({ ...m, half_minutes: half }, clickTime(form)), m.period, half);

  const op = opId(form);
  const [{ data: lineup }, { data: subs }, { data: reds }] = await Promise.all([
    supabase.from("match_lineups").select("player_id, role").eq("match_id", m.id),
    supabase.from("match_substitutions").select("id, minute, player_out, player_in").eq("match_id", m.id),
    supabase.from("match_events").select("minute, player_id").eq("match_id", m.id).eq("kind", "red").not("player_id", "is", null),
  ]);
  // Même changement rejoué après une coupure du réseau : déjà enregistré (sinon « n'est pas sur le terrain »)
  if (op && (subs ?? []).some((s) => s.id === op)) return done(m.id);
  const field = onField(
    (lineup ?? []).filter((l) => l.role === "starter").map((l) => l.player_id),
    (subs ?? []).filter((s) => s.minute <= minute),
    (reds ?? []).filter((e) => (e.minute ?? 0) <= minute).map((e) => ({ minute: e.minute ?? 0, player_id: e.player_id! })),
  );
  if (!field.has(out)) throw new Error("Ce joueur n'est pas sur le terrain");
  if (field.has(inn)) throw new Error("Ce joueur est déjà sur le terrain");

  const { error } = await supabase
    .from("match_substitutions")
    .insert({ ...(op ? { id: op } : {}), match_id: m.id, minute, player_out: out, player_in: inn, created_by: v.profile.id });
  if (op && isDuplicate(error)) return done(m.id);
  if (error) throw new Error("Impossible d'enregistrer le changement");
  done(m.id);
}

export async function deleteSubstitution(form: FormData) {
  const r = await load(str(form, "match_id"));
  if ("error" in r) throw new Error(r.error);
  const { error } = await r.supabase.from("match_substitutions").delete().eq("id", str(form, "sub_id")).eq("match_id", r.m.id);
  if (error) throw new Error("Impossible d'annuler le changement");
  done(r.m.id);
}
