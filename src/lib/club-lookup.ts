import { createClient as createJsClient } from "@supabase/supabase-js";
import { edgeCached, edgeForget } from "@/lib/edge-cache";

type ClubRow = {
  id: string; slug: string; name: string; short_name: string; motto: string; season: string;
  home_team_short_name: string | null; crest_url: string; icon_url: string | null;
  primary_color: string; accent_color: string; stadium_name: string; stadium_address: string; stadium_access: string;
  fff_club_number: number | null; fff_club_url: string | null; fees_by_staff: boolean; fee_payment_url?: string | null;
  legal: Record<string, string> | null;
  partner_logo_frames: Record<string, { viewBox: string; width: number; height: number }> | null;
};

export type Club = ReturnType<typeof toClub>;

function toClub(r: ClubRow) {
  const legal = r.legal ?? {};
  return {
    id: r.id,
    slug: r.slug,
    name: r.name,
    shortName: r.short_name,
    motto: r.motto,
    season: r.season,
    homeTeamShortName: r.home_team_short_name ?? "",
    crest: r.crest_url,
    icon: r.icon_url ?? r.crest_url,
    partnerLogoFrames: r.partner_logo_frames ?? {},
    colors: { primary: r.primary_color, accent: r.accent_color },
    stadium: { name: r.stadium_name, address: r.stadium_address, access: r.stadium_access },
    fff: { clubUrl: r.fff_club_url ?? "", clubNumber: r.fff_club_number },
    /** Les éducateurs cochent « cotisation payée » (sinon : trésorier et dirigeants seulement). */
    feesByStaff: r.fees_by_staff,
    /** Lien de paiement en ligne de la cotisation (HelloAsso…), proposé aux familles qui ont un reste dû. */
    feePaymentUrl: r.fee_payment_url ?? "",
    legal: {
      legalForm: legal.legalForm || "Association loi 1901",
      address: legal.address ?? "",
      rna: legal.rna ?? "",
      siret: legal.siret ?? "",
      publisher: legal.publisher ?? "",
      contactEmail: legal.contactEmail ?? "",
      developer: legal.developer || "L'hébergeur de cette application",
      developerUrl: legal.developerUrl ?? "",
      databaseRegion: legal.databaseRegion || "Union européenne",
      updatedAt: legal.updatedAt || "2026-11-05",
    },
  };
}

// Une installation = un club : c'est la seule ligne de la table clubs, créée par scripts/creer-club.mjs.
// Sa fiche change rarement : gardée une minute en mémoire et dans le cache partagé de Cloudflare
// (src/lib/edge-cache.ts). La mémoire seule ne suffit pas : Cloudflare démarre beaucoup de copies du
// worker, chacune relirait la fiche.
const TTL_MS = 60_000;
const CACHE_PATH = "club";
let memo: { club: Club; at: number } | null = null;

async function fetchClub() {
  const anon = createJsClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await anon.from("clubs").select("*").order("created_at").limit(1).maybeSingle();
  if (error) throw new Error(`Lecture du club : ${error.message}`);
  return data ? toClub(data as ClubRow) : null;
}

/**
 * Oublie la fiche gardée (après une modification des réglages) : en mémoire et dans le cache partagé
 * de ce centre de données, pour l'adresse `host`. Les autres la relisent sous une minute.
 */
export async function forgetStoredClub(host: string | null) {
  memo = null;
  await edgeForget(host, CACHE_PATH);
}

/**
 * Fiche du club, ou null tant qu'il n'est pas créé. `host` : nom d'hôte de la requête, sous lequel
 * la fiche est rangée dans le cache partagé. Sert à getClub et au proxy.
 */
export async function loadClub(host: string | null) {
  if (memo && Date.now() - memo.at < TTL_MS) return memo.club;
  const club = await edgeCached(host, CACHE_PATH, TTL_MS / 1000, fetchClub);
  memo = club ? { club, at: Date.now() } : null;
  return club;
}
