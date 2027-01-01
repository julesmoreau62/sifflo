import Link from "next/link";
import { PartnerMark, type Partner } from "./PartnerCard";

/** Partenaire mis en avant sur l'accueil : seulement son logo, en grand. */
export function HomeSponsor({ partner }: { partner: Partner }) {
  return (
    <aside aria-label="Partenaire du club">
      <Link
        href={`/partenaires/${partner.id}`}
        className="card flex h-32 items-center justify-center px-8 py-5 transition-colors hover:border-club/40"
        aria-label={`Découvrir ${partner.name}, partenaire du club`}
      >
        {partner.logo_url ? (
          <PartnerMark p={partner} />
        ) : (
          <span className="text-center font-sport text-3xl leading-tight font-bold uppercase" style={{ color: "var(--club-readable)" }}>{partner.name}</span>
        )}
      </Link>
    </aside>
  );
}
