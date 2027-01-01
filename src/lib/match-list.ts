import "server-only";
import { headers } from "next/headers";
import { createClient as createJsClient, type SupabaseClient } from "@supabase/supabase-js";
import { getClub } from "@/lib/club";
import { edgeCached } from "@/lib/edge-cache";
import type { MatchRow } from "@/components/ui";

/**
 * Liste de la page /matchs, partagée entre tous les visiteurs du club par le cache de Cloudflare
 * (src/lib/edge-cache.ts). Matchs et équipes sont lisibles par tous dans le club (RLS « true » +
 * cloisonnement) : la liste est la même pour un visiteur, un parent ou un dirigeant.
 *
 * Avant : environ 24 Ko de matchs relus chez Supabase à chaque affichage. Maintenant, une seule petite
 * requête (empreinte : nombre de matchs et dernière modification) ; la liste n'est relue que si un match
 * a été ajouté, modifié ou supprimé. Une modification se voit donc tout de suite, sans délai de cache.
 */

const COLUMNS = "id, team_id, kind, ends_at, opponent, is_home, kickoff, time_tbc, venue, competition, status, score_for, score_against, teams(short_name, name)";
export const MATCH_LIST_LIMIT = 60;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Bascule « À venir » → « Résultats » arrondie à 10 min : une même liste sert pendant 10 min au plus. */
const PIVOT_STEP = 10 * 60 * 1000;
/** Garde-fou : nom d'équipe renommée (hors empreinte des matchs) repris au plus tard après une heure. */
const LIST_SECONDS = 3600;
const TEAMS_SECONDS = 300;

export type MatchListQuery = { vue: "avenir" | "resultats"; teamIds: string[] | null };

function anonClient(clubId: string) {
  return createJsClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { headers: { "x-club-id": clubId } },
  });
}

/** Un match commencé il y a moins de 3 h reste dans « À venir ». */
function pivotIso(now: number) {
  return new Date(Math.floor((now - 3 * 3600 * 1000) / PIVOT_STEP) * PIVOT_STEP).toISOString();
}

async function readList(supabase: SupabaseClient, { vue, teamIds }: MatchListQuery, pivot: string) {
  let q = supabase.from("matches").select(COLUMNS);
  q = vue === "resultats" ? q.lt("kickoff", pivot).order("kickoff", { ascending: false }) : q.gte("kickoff", pivot).order("kickoff");
  if (teamIds) q = q.in("team_id", teamIds.length ? teamIds : ["00000000-0000-0000-0000-000000000000"]);
  const { data, error } = await q.order("id").limit(MATCH_LIST_LIMIT);
  if (error) throw new Error(`Liste des matchs : ${error.message}`);
  return (data ?? []) as unknown as MatchRow[];
}

/** Empreinte des matchs du club : change à chaque ajout, modification ou suppression (≈ 100 octets). */
async function fingerprint(supabase: SupabaseClient) {
  const { data, count, error } = await supabase.from("matches")
    .select("updated_at", { count: "exact" }).order("updated_at", { ascending: false }).limit(1);
  if (error) throw new Error(`Empreinte des matchs : ${error.message}`);
  return `${count ?? 0}-${data?.[0] ? Date.parse(data[0].updated_at) : 0}`;
}

/**
 * Matchs à afficher. `fallback` : client de la session, utilisé tel quel si le cache ou la lecture sans
 * session échoue (même résultat, simplement sans partage).
 */
export async function matchList(query: MatchListQuery, fallback: SupabaseClient): Promise<MatchRow[]> {
  const pivot = pivotIso(Date.now());
  // Équipe venue de l'adresse (?equipe=…) : un identifiant invalide ne donne aucun match, comme avant
  if (query.teamIds) query = { ...query, teamIds: query.teamIds.filter((id) => UUID.test(id)) };
  try {
    const [club, host] = await Promise.all([getClub(), headers().then((h) => h.get("host"))]);
    const anon = anonClient(club.id);
    const fp = await fingerprint(anon);
    const who = query.teamIds ? [...new Set(query.teamIds)].sort().join(",") || "aucune" : "tout";
    return await edgeCached(host, `matchs/${club.id}/${query.vue}/${who}/${pivot}/${fp}`, LIST_SECONDS, () => readList(anon, query, pivot));
  } catch {
    return readList(fallback, query, pivot);
  }
}

/** Équipes du club pour les filtres (≈ 1 Ko), partagées 5 min. */
export async function matchListTeams(fallback: SupabaseClient): Promise<{ id: string; short_name: string }[]> {
  const read = async (supabase: SupabaseClient) => {
    const { data, error } = await supabase.from("teams").select("id, short_name").order("sort_order").order("name");
    if (error) throw new Error(`Équipes : ${error.message}`);
    return data ?? [];
  };
  try {
    const [club, host] = await Promise.all([getClub(), headers().then((h) => h.get("host"))]);
    return await edgeCached(host, `equipes/${club.id}`, TEAMS_SECONDS, () => read(anonClient(club.id)));
  } catch {
    return read(fallback);
  }
}
