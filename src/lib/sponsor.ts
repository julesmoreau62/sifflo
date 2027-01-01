import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Partner } from "@/components/PartnerCard";

/**
 * Partenaire qui présente chaque match : celui choisi par un dirigeant (match_sponsors),
 * sinon le partenaire de la semaine. Une seule lecture pour plusieurs matchs.
 */
export async function matchSponsors(supabase: SupabaseClient, matchIds: string[]) {
  const result = new Map<string, Partner>();
  if (!matchIds.length) return result;
  const [{ data: chosen }, { data: weekly }] = await Promise.all([
    supabase.from("match_sponsors").select("match_id, partners(*)").in("match_id", matchIds),
    supabase.from("partners").select("*").eq("sponsor_of_week", true).maybeSingle(),
  ]);
  for (const row of (chosen ?? []) as unknown as { match_id: string; partners: Partner | null }[]) {
    if (row.partners) result.set(row.match_id, row.partners);
  }
  if (weekly) for (const id of matchIds) if (!result.has(id)) result.set(id, weekly as Partner);
  return result;
}
