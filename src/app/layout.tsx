import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Geist } from "next/font/google";
import { Suspense } from "react";
import { getClub } from "@/lib/club";
import { BottomNav } from "@/components/BottomNav";
import { RegisterSW } from "@/components/RegisterSW";
import { OfflineBanner } from "@/components/OfflineBanner";
import { BenchPill } from "@/components/live/BenchPill";
import { Toaster } from "@/components/Toaster";
import "./globals.css";

const geist = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const display = Barlow_Condensed({ variable: "--font-display", subsets: ["latin"], weight: ["600", "700", "800"], display: "swap" });

export async function generateMetadata(): Promise<Metadata> {
  const club = await getClub();
  return {
    title: { default: club.name, template: `%s · ${club.name}` },
    description: `L'application officielle du ${club.name} : matchs, convocations, vie du club.`,
    appleWebApp: { capable: true, title: club.name, statusBarStyle: "default" },
    icons: { icon: club.icon, apple: club.icon },
  };
}

/** Couleur presque blanche (blanc, crème) : invisible en fond de bouton sur l'appli blanche. */
function isNearWhite(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(m[1].slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.8;
}

// Appli blanche : barre d'état claire, la couleur du club reste dans le contenu
export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1, viewportFit: "cover" };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const club = await getClub();
  return (
    <html lang="fr" className={`${geist.variable} ${display.variable}`} data-accent-clair={isNearWhite(club.colors.accent) ? "" : undefined} style={{ "--club-primary": club.colors.primary, "--club-accent": club.colors.accent } as React.CSSProperties}>
      <body className="min-h-dvh antialiased">
        <a href="#contenu" className="skip-link">Aller au contenu</a>
        <OfflineBanner />
        <Suspense>
          <BottomNav />
        </Suspense>
        <div id="contenu" className="app-shell" tabIndex={-1}>
          {children}
        </div>
        <Suspense>
          <BenchPill />
        </Suspense>
        <Suspense>
          <RegisterSW />
        </Suspense>
        <Toaster />
      </body>
    </html>
  );
}
