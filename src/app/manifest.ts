import type { MetadataRoute } from "next";
import { getClub } from "@/lib/club";

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const club = await getClub();
  return {
    name: club.name,
    short_name: club.name,
    description: `Matchs, convocations et vie du club · ${club.name}`,
    start_url: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    lang: "fr",
    // Pas de variante « maskable » : un écusson remplit l'image, Android en rognerait les bords.
    icons: [{ src: club.icon, sizes: "512x512", type: "image/png" }],
  };
}
