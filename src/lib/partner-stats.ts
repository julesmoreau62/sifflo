import "server-only";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Emplacements où un partenaire du club s'affiche (migration 0052, table partner_stats). */
export type PartnerPlacement = "accueil" | "match" | "liste" | "fiche";

// Accueil et fiche de match sont très vus (et rechargés pendant un direct) : une page sur dix
// appelle la base, qui compte dix vues. Liste et fiche partenaire, peu vues, sont comptées une par une.
const SAMPLED: Record<PartnerPlacement, boolean> = { accueil: true, match: true, liste: false, fiche: false };

/** Compte l'affichage de partenaires, après la réponse : n'allonge pas l'affichage de la page. */
export async function countPartnerViews(partnerIds: (string | null | undefined)[], placement: PartnerPlacement) {
  const ids = [...new Set(partnerIds.filter((id): id is string => !!id))];
  if (!ids.length) return;
  const sampled = SAMPLED[placement];
  if (sampled && Math.random() >= 0.1) return;
  // Le client (cookies, club) se prépare pendant le rendu : after() n'y a plus accès
  const supabase = await createClient();
  after(async () => {
    const { error } = await supabase.rpc("partner_seen", { p_partners: ids, p_placement: placement, p_weight: sampled ? 10 : 1 });
    if (error) console.error("Vue de partenaire :", error.message);
  });
}

/** Liens de la fiche partenaire comptés au clic (route /partenaires/<id>/lien/<type>). */
export const PARTNER_LINK_KINDS = ["site", "facebook", "instagram", "plan"] as const;
export type PartnerLinkKind = (typeof PARTNER_LINK_KINDS)[number];
