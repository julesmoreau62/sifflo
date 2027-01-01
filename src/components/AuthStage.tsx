import Link from "next/link";
import { Crest } from "@/components/ui";

/**
 * Écran d'entrée (connexion, inscription, mot de passe) : plein écran aux couleurs du club,
 * écusson dans le rond central, contenu sur un volet blanc. L'en-tête et la barre du bas sont masqués (.auth-stage).
 */
export function AuthStage({ back, eyebrow, title, subtitle, compact, children }: {
  back?: { href: string; label: string };
  eyebrow: string;
  title: string;
  subtitle?: string;
  /** Formulaire long : titre plus petit, pour laisser la place aux champs */
  compact?: boolean;
  children: React.ReactNode;
}) {
  return (
    <main className="auth-stage">
      <div className={`auth-stage-top ${compact ? "pb-14" : "pb-16"}`}>
        {/* Ligne médiane et rond central, centrés sur l'écusson (132 px sous le haut du bloc) */}
        <svg aria-hidden="true" className="auth-pitch" viewBox="0 0 900 600" fill="none" stroke="white" strokeWidth="2">
          <path d="M0 132h900" />
          <circle cx="450" cy="132" r="76" />
        </svg>
        <div className="flex h-14 pt-3">
          {back && <Link href={back.href} className="auth-back"><span aria-hidden="true">←</span> {back.label}</Link>}
        </div>
        <div className="auth-crest"><Crest size={76} /></div>
        <p className="eyebrow mt-9 truncate text-white/75">{eyebrow}</p>
        <h1 className={`mt-2 font-sport leading-[0.95] font-bold uppercase ${compact ? "text-4xl" : "text-5xl"}`}>{title}</h1>
        {subtitle && <p className="mt-3 text-sm text-white/80">{subtitle}</p>}
      </div>
      <div className="auth-sheet">{children}</div>
    </main>
  );
}
