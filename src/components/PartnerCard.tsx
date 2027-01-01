/* eslint-disable @next/next/no-img-element -- logos hébergés sur Supabase Storage */
import Link from "next/link";
import { getClub } from "@/lib/club";
import { cachedImage } from "@/lib/images";

export type Partner = {
  id: string;
  name: string;
  tier: "major" | "official" | "supporter";
  logo_url: string | null;
  description: string | null;
  website: string | null;
  phone: string | null;
  address: string | null;
  sponsor_of_week: boolean;
  activity?: string | null;
  member_offer?: string | null;
  email?: string | null;
  hours?: string | null;
  facebook?: string | null;
  instagram?: string | null;
};

/** Suivi interne d'un partenaire (dirigeants uniquement, table partner_private). */
export type PartnerPrivate = {
  partner_id: string;
  contact_name: string | null;
  contact_role: string | null;
  contact_phone: string | null;
  contact_email: string | null;
  amount: number | null;
  contract_start: string | null;
  contract_end: string | null;
  notes: string | null;
};

export const TIER_SHORT = { major: "Partenaire majeur", official: "Partenaire officiel", supporter: "Supporter" } as const;

export const mapsUrl = (address: string) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(address)}`;

export const TIER_LABEL = { major: "Partenaires majeurs", official: "Partenaires officiels", supporter: "Supporters" } as const;

export async function PartnerMark({ p, className = "h-full w-full object-contain" }: { p: Pick<Partner, "name" | "logo_url">; className?: string }) {
  const club = await getClub();
  if (!p.logo_url) return <span className="font-sport text-2xl font-bold text-club">{p.name.slice(0, 2).toLocaleUpperCase("fr-FR")}</span>;
  const frames: Record<string, { viewBox: string; width: number; height: number }> = club.partnerLogoFrames;
  const frame = frames[p.logo_url];
  if (frame) {
    return (
      <svg role="img" aria-label={p.name} viewBox={frame.viewBox} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" className={className}>
        <image href={cachedImage(p.logo_url)} width={frame.width} height={frame.height} />
      </svg>
    );
  }
  return <img src={cachedImage(p.logo_url)} alt={p.name} className={className} />;
}

export function PartnerLogo({ p, size = 56 }: { p: Partner; size?: number }) {
  return p.logo_url ? (
    <span className="inline-flex shrink-0 items-center justify-center rounded-xl bg-white p-1" style={{ width: size, height: size }}><PartnerMark p={p} /></span>
  ) : (
    <span className="inline-flex shrink-0 items-center justify-center rounded-xl bg-line font-bold text-muted" style={{ width: size, height: size }}>
      {p.name.slice(0, 2).toUpperCase()}
    </span>
  );
}

export function PartnerCard({ p }: { p: Partner }) {
  return (
    <Link href={`/partenaires/${p.id}`} className="card flex items-center gap-3 transition-colors hover:border-club/40">
      <PartnerLogo p={p} size={p.tier === "major" ? 64 : 48} />
      <div className="min-w-0 flex-1">
        <div className="font-semibold">{p.name}</div>
        {p.activity && <div className="text-sm text-muted">{p.activity}</div>}
        {p.member_offer && <div className="mt-1 text-xs font-semibold text-club dark:text-accent">Offre licenciés</div>}
        {p.sponsor_of_week && <span className="chip mt-1 bg-accent text-club">Sponsor de la semaine</span>}
      </div>
      <span aria-hidden className="text-muted">›</span>
    </Link>
  );
}
