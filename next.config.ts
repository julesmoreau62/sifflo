import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Rendu classique à chaque requête : chaque écran dépend de la session.
  experimental: {
    // Logos des partenaires jusqu'à 2 Mo (+ marge du multipart)
    serverActions: { bodySizeLimit: "2.2mb" },
    // Hors connexion : navigations et actions mises en attente puis relancées au retour du réseau
    // (bandeau : src/components/OfflineBanner.tsx ; pages enregistrées : public/sw.js)
    useOffline: true,
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
