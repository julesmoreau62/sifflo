import Link from "next/link";
import { PartnerMark, type Partner } from "./PartnerCard";

/** Encadré « Match présenté par » sous le score (fiche du match). */
export function MatchSponsor({ partner }: { partner: Partner }) {
  return (
    <Link
      href={`/partenaires/${partner.id}`}
      className="card flex items-center gap-4 transition-colors hover:border-club/40"
      aria-label={`Match présenté par ${partner.name}`}
    >
      <span className="flex shrink-0 items-center justify-center rounded-xl bg-white px-2 py-1.5" style={{ width: 128, height: 48 }}>
        <PartnerMark p={partner} />
      </span>
      <span className="min-w-0">
        <span className="eyebrow block text-muted">Match présenté par</span>
        <span className="mt-1 block leading-snug font-semibold">{partner.name}</span>
      </span>
    </Link>
  );
}
