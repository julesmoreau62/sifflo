import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Club } from "@/lib/club";

// Écussons déjà chargés, par adresse (data: URL), pour tous les clubs servis par ce processus.
const crests = new Map<string, string | null>();

const asDataUrl = (type: string, bytes: ArrayBuffer | Uint8Array) =>
  `data:${type};base64,${Buffer.from(bytes as ArrayBuffer).toString("base64")}`;

/** Fichier de public/ en octets : disque en Node, liaison ASSETS sur Cloudflare Workers (pas de disque). */
async function readPublicBytes(path: string): Promise<ArrayBuffer | null> {
  try {
    const file = readFileSync(join(process.cwd(), "public", path));
    return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
  } catch {
    // Cloudflare Workers
  }
  try {
    const { getCloudflareContext } = await import("@opennextjs/cloudflare");
    const { env } = await getCloudflareContext({ async: true });
    const res = await env.ASSETS.fetch(new URL(path, "https://assets.local"));
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

async function readPublic(path: string) {
  const bytes = await readPublicBytes(path);
  return bytes ? asDataUrl("image/png", bytes) : null;
}

// Police des affiches : Barlow Condensed (celle des titres de l'appli), deux graisses, chargées une fois par processus.
export const FONT = "Barlow Condensed";
const FONT_FILES = [
  { file: "fonts/BarlowCondensed-SemiBold.ttf", weight: 600 as const },
  { file: "fonts/BarlowCondensed-ExtraBold.ttf", weight: 800 as const },
];
let fonts: Promise<{ name: string; data: ArrayBuffer; weight: 600 | 800; style: "normal" }[]> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all(FONT_FILES.map(async (f) => ({ ...f, data: await readPublicBytes(f.file) }))).then((list) =>
    list.flatMap((f) => (f.data ? [{ name: FONT, data: f.data, weight: f.weight, style: "normal" as const }] : [])),
  ));

/** Charge l'écusson une fois. La variante réduite « -240 », si elle existe, allège le calcul de l'image. */
async function loadCrest(crest: string) {
  if (crests.has(crest)) return;
  let data: string | null = null;
  if (/^https?:/.test(crest)) {
    const res = await fetch(crest).catch(() => null);
    if (res?.ok) data = asDataUrl(res.headers.get("content-type") ?? "image/png", await res.arrayBuffer());
  } else {
    data = (await readPublic(crest.replace(/\.png$/, "-240.png"))) ?? (await readPublic(crest));
  }
  crests.set(crest, data);
}

// Visuels 1080 × 1920 aux couleurs du club (stories Instagram, Facebook, WhatsApp, TikTok).
export const STORY = { width: 1080, height: 1920 };

/** Mélange deux couleurs hexadécimales (t = part de la seconde). */
export function mix(a: string, b: string, t: number) {
  const rgb = (h: string) => {
    const x = h.replace("#", "");
    const full = x.length === 3 ? [...x].map((c) => c + c).join("") : x.padEnd(6, "0").slice(0, 6);
    return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16) || 0);
  };
  const [x, y] = [rgb(a), rgb(b)];
  return `rgb(${x.map((v, i) => Math.round(v + (y[i] - v) * t)).join(",")})`;
}

/** Teintes des affiches : fond profond tiré de la couleur du club, encre sombre pour écrire sur la couleur d'accent. */
export function palette(club: Club) {
  const P = club.colors.primary;
  const A = club.colors.accent;
  return { P, A, deep: mix(P, "#05080d", 0.62), night: mix(P, "#05080d", 0.88), ink: mix(P, "#05080d", 0.7), soft: "rgba(255,255,255,0.62)", glow: "rgba(255,255,255,0.13)" };
}

/** Coupe un texte trop long pour tenir sur une ligne. */
export const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);

export function Crest({ club, size = 160 }: { club: Club; size?: number }) {
  const { P, A } = palette(club);
  const src = crests.get(club.crest) ?? null;
  // eslint-disable-next-line @next/next/no-img-element -- rendu Satori
  if (src) return <img src={src} width={size} height={size} style={{ objectFit: "contain" }} alt="" />;
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: size,
        border: `${size / 18}px solid ${A}`,
        background: P,
        color: A,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontSize: size * 0.3,
        fontWeight: 800,
      }}
    >
      {club.shortName}
    </div>
  );
}

/** Pastille d'étiquette : pleine (couleur d'accent) ou en contour. */
export function Tag({ club, children, outline = false, size = 38 }: { club: Club; children: string; outline?: boolean; size?: number }) {
  const { A, ink } = palette(club);
  return (
    <div
      style={{
        display: "flex",
        padding: `${Math.round(size * 0.22)}px ${Math.round(size * 0.9)}px`,
        fontSize: size,
        fontWeight: 800,
        letterSpacing: size * 0.14,
        borderRadius: 999,
        background: outline ? "rgba(255,255,255,0.06)" : A,
        color: outline ? "white" : ink,
        border: `3px solid ${outline ? "rgba(255,255,255,0.45)" : A}`,
      }}
    >
      {children}
    </div>
  );
}

/**
 * Cadre commun : fond profond aux couleurs du club éclairé par un halo, liseré d'accent en haut,
 * écusson, nom du club et étiquette en tête, devise en pied. Les enfants occupent le reste de la hauteur.
 */
export function Frame({ club, kicker, children }: { club: Club; kicker: string; children: React.ReactNode }) {
  const { P, A, deep, night, soft, glow } = palette(club);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        position: "relative",
        background: `linear-gradient(170deg, ${P} 0%, ${deep} 48%, ${night} 100%)`,
        color: "white",
        padding: "0 80px 80px",
        fontFamily: `"${FONT}", sans-serif`,
        fontWeight: 600,
      }}
    >
      {/* Halo doux derrière le contenu : aucun trait ne passe sous les textes */}
      <div style={{ display: "flex", position: "absolute", left: 0, top: 0, width: 1080, height: 1920, background: `radial-gradient(circle at 50% 46%, ${glow} 0%, rgba(255,255,255,0) 58%)` }} />
      <div style={{ display: "flex", width: 1080, height: 16, background: A, flexShrink: 0 }} />
      <div style={{ display: "flex", marginTop: 72, flexShrink: 0 }}>
        <Crest club={club} size={176} />
      </div>
      <div style={{ marginTop: 22, fontSize: 66, fontWeight: 800, lineHeight: 1, letterSpacing: 2, flexShrink: 0 }}>{club.name.toUpperCase()}</div>
      <div style={{ display: "flex", marginTop: 24, flexShrink: 0 }}>
        <Tag club={club}>{kicker}</Tag>
      </div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flex: 1, width: "100%" }}>{children}</div>
      <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0 }}>
        <div style={{ display: "flex", width: 72, height: 6, borderRadius: 6, background: A }} />
        <div style={{ marginTop: 18, fontSize: 34, letterSpacing: 5, color: soft }}>{(club.motto || `Saison ${club.season}`).toUpperCase()}</div>
      </div>
    </div>
  );
}

export async function story(club: Club, node: React.ReactElement, filename: string) {
  const [, loaded] = await Promise.all([loadCrest(club.crest), loadFonts()]);
  return new ImageResponse(node, {
    ...STORY,
    // Sans les fichiers de police (public/fonts), l'image garde la police par défaut plutôt que d'échouer
    ...(loaded.length ? { fonts: loaded } : {}),
    headers: { "Content-Disposition": `inline; filename="${filename}"`, "Cache-Control": "no-store" },
  });
}
