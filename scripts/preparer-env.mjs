// Prépare .env.production.local : clés des notifications et secret de la tâche quotidienne générés sur place.
// N'affiche jamais une valeur : utilisable par un assistant IA sans lui montrer les clés.
//   node scripts/preparer-env.mjs              crée le fichier (refuse s'il existe déjà)
//   node scripts/preparer-env.mjs --verifier   dit quelles variables sont remplies et signale les inversions
import { randomBytes } from "node:crypto";
import { existsSync, writeFileSync } from "node:fs";
import { loadEnvFile } from "node:process";
import webpush from "web-push";

const FILE = ".env.production.local";
const CHECKS = {
  NEXT_PUBLIC_SUPABASE_URL: [/^https:\/\/[^/\s]+$/, "https://….supabase.co ou l'adresse de ton propre Supabase, sans rien après"],
  NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: [/^(sb_publishable_|eyJ)\S+$/, "commence par sb_publishable_ (ou eyJ sur un Supabase installé soi-même)"],
  SUPABASE_SECRET_KEY: [/^(sb_secret_|eyJ)\S+$/, "commence par sb_secret_ (ou eyJ sur un Supabase installé soi-même)"],
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: [/^[\w-]{80,}$/, "générée par ce script"],
  VAPID_PRIVATE_KEY: [/^[\w-]{40,50}$/, "générée par ce script"],
  VAPID_SUBJECT: [/^mailto:(?!contact@example\.com)\S+@\S+\.\S+$/, "mailto: suivi de l'adresse de contact du club"],
  NEXT_PUBLIC_SITE_URL: [/^https:\/\/[^/\s]+$/, "https://… sans barre oblique à la fin"],
  CRON_SECRET: [/^\S{32,}$/, "généré par ce script"],
};

if (process.argv.includes("--verifier")) {
  if (!existsSync(FILE)) {
    console.error(`${FILE} n'existe pas : lancer d'abord « node scripts/preparer-env.mjs ».`);
    process.exit(1);
  }
  for (const k of Object.keys(CHECKS)) delete process.env[k]; // le fichier fait foi, pas le terminal
  loadEnvFile(FILE);
  let bad = 0;
  for (const [name, [format, help]] of Object.entries(CHECKS)) {
    const value = process.env[name] ?? "";
    const state = !value ? "VIDE" : format.test(value) ? "ok" : "FORMAT INATTENDU";
    if (state !== "ok") bad++;
    console.log(`${state.padEnd(17)} ${name}${state === "ok" ? "" : ` (${help})`}`);
  }
  process.exit(bad ? 1 : 0);
}

if (existsSync(FILE)) {
  console.error(`${FILE} existe déjà : rien n'a été changé (refaire les clés désabonnerait tous les téléphones).`);
  process.exit(1);
}
const vapid = webpush.generateVAPIDKeys();
writeFileSync(FILE, `# NE JAMAIS PUBLIER NI COLLER DANS UNE CONVERSATION
# À remplir : Supabase > Project Settings > API Keys
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
SUPABASE_SECRET_KEY=

# À remplir : adresse de l'appli (https://appli.monclub.fr) et adresse de contact du club
NEXT_PUBLIC_SITE_URL=
VAPID_SUBJECT=mailto:contact@example.com

# Générés : ne plus les changer
NEXT_PUBLIC_VAPID_PUBLIC_KEY=${vapid.publicKey}
VAPID_PRIVATE_KEY=${vapid.privateKey}
CRON_SECRET=${randomBytes(32).toString("hex")}
`, { mode: 0o600 });
console.log(`${FILE} créé. Ouvre-le et remplis les lignes vides, puis : node scripts/preparer-env.mjs --verifier`);
