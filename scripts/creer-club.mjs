// Crée LE club de cette installation et désigne son premier dirigeant (invité par e-mail s'il n'a pas encore de compte).
// Usage :
//   node --env-file=.env.production.local scripts/creer-club.mjs --nom="US Exempleville" --court=USE --saison=2026-2027 \
//     --ecusson=https://…/ecusson.png --icone=https://…/icone-512.png --admin=president@club.fr \
//     --siege="1 rue du Stade, 00000 Exempleville" --rna=W000000000 --president="Prénom Nom" --contact=contact@club.fr \
//     --hebergeur="Prénom Nom" --region="Union européenne (Paris, France)"
// Facultatif : --siret --devise --equipe=S1 --couleur=#0f1f3d --accent=#d4a531 --stade --adresse --fff=12345
//   --site-hebergeur=https://…
// Le lien d'invitation mène à NEXT_PUBLIC_SITE_URL.
// Relancer la commande ne modifie pas le club : l'invitation est renvoyée si elle n'a pas été acceptée.
import { resolve4 } from "node:dns/promises";
import { parseArgs } from "node:util";
import { createClient } from "@supabase/supabase-js";

const { values: a } = parseArgs({
  options: Object.fromEntries(
    [
      "nom", "court", "saison", "ecusson", "icone", "admin", "devise", "equipe", "couleur", "accent",
      "stade", "adresse", "fff", "siege", "rna", "siret", "president", "contact", "hebergeur", "site-hebergeur", "region",
    ].map((k) => [k, { type: "string" }]),
  ),
});

for (const k of ["nom", "court", "saison", "ecusson", "admin"]) {
  if (!a[k]) {
    console.error(`Paramètre manquant : --${k}`);
    process.exit(1);
  }
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
if (!url || !key) {
  console.error("NEXT_PUBLIC_SUPABASE_URL et SUPABASE_SECRET_KEY sont nécessaires (--env-file=.env.local).");
  process.exit(1);
}
const admin = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

// Le lien de l'invitation ramène le dirigeant sur l'appli.
const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL ?? "").trim().replace(/\/$/, "");
if (!/^(https:\/\/[^/]+|http:\/\/localhost(:\d+)?)$/.test(siteUrl)) {
  console.error("NEXT_PUBLIC_SITE_URL doit contenir l'adresse de l'appli, par exemple https://appli.monclub.fr (sans chemin).");
  process.exit(1);
}

// Identifiant court tiré du nom (sert aux noms des fichiers exportés) : « US Exempleville » → us-exempleville
const short = a.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40).replace(/^-+|-+$/g, "");
const slug = short.length < 2 || ["www", "app", "api", "admin", "static"].includes(short) ? "mon-club" : short;

// Valeurs affichées dans les mentions légales et la confidentialité (clés lues par src/lib/club-lookup.ts)
const legalFields = { address: a.siege, rna: a.rna, siret: a.siret, publisher: a.president, contactEmail: a.contact, developer: a.hebergeur, developerUrl: a["site-hebergeur"], databaseRegion: a.region };
const legal = Object.fromEntries(Object.entries(legalFields).filter(([, v]) => v));
if (Object.keys(legal).length) legal.updatedAt = new Date().toISOString().slice(0, 10);

const row = {
  slug,
  name: a.nom,
  short_name: a.court,
  season: a.saison,
  crest_url: a.ecusson,
  icon_url: a.icone ?? null,
  motto: a.devise ?? "",
  home_team_short_name: a.equipe ?? null,
  stadium_name: a.stade ?? "",
  stadium_address: a.adresse ?? "",
  fff_club_number: a.fff ? Number(a.fff) : null,
  legal,
  ...(a.couleur ? { primary_color: a.couleur } : {}),
  ...(a.accent ? { accent_color: a.accent } : {}),
};

/** Club déjà créé par un lancement précédent, ou nouveau club. */
async function findOrCreateClub() {
  const { data: existing, error: readError } = await admin.from("clubs").select("id, slug, name").order("created_at").limit(1).maybeSingle();
  if (readError) throw readError;
  if (existing) {
    console.log(`Le club « ${existing.name} » existe déjà : fiche inchangée, reprise à l'étape du dirigeant.`);
    return existing;
  }
  const { data, error } = await admin.from("clubs").insert(row).select("id, slug, name").single();
  if (error) throw error;
  return data;
}

let club;
try {
  club = await findOrCreateClub();
} catch (e) {
  console.error("Création du club impossible :", e.message);
  process.exit(1);
}

/** Compte existant pour cette adresse, cherché page par page. */
async function findUser(email) {
  for (let page = 1; ; page++) {
    const { data, error: e } = await admin.auth.admin.listUsers({ page, perPage: 200 });
    if (e) throw e;
    const u = data.users.find((x) => x.email?.toLowerCase() === email.toLowerCase());
    if (u || data.users.length < 200) return u ?? null;
  }
}

let user = await findUser(a.admin);
const invited = !user?.email_confirmed_at;
if (invited) {
  const { data, error: e } = await admin.auth.admin.inviteUserByEmail(a.admin, {
    redirectTo: `${siteUrl}/auth/confirm?next=/nouveau-mot-de-passe`,
  });
  if (e) {
    console.error(`Club « ${club.name} » prêt, mais l'invitation a échoué :`, e.message);
    process.exit(1);
  }
  user = data.user;
}

const { error: memberError } = await admin
  .from("club_members")
  .upsert({ club_id: club.id, user_id: user.id, status: "active", is_admin: true });
if (memberError) {
  console.error(`Club « ${club.name} » prêt, mais le dirigeant n'a pas pu être désigné :`, memberError.message);
  process.exit(1);
}

console.log(`Club « ${club.name} » prêt (${club.id}) : ${siteUrl}`);
console.log(
  invited
    ? `Invitation envoyée à ${a.admin} : son lien mène à ${siteUrl} pour choisir un mot de passe.`
    : `${a.admin} a déjà un compte : connexion sur ${siteUrl} avec son mot de passe habituel.`,
);

const missing = [
  ["--siege", a.siege],
  ["--rna", a.rna],
  ["--president", a.president],
  ["--contact", a.contact],
  ["--hebergeur", a.hebergeur],
  ["--region", a.region],
].filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.warn(`Attention : mentions légales incomplètes sur le site public (${missing.join(", ")}).`);
}

const host = new URL(siteUrl).hostname;
if (host !== "localhost") {
  await resolve4(host).catch(() => {
    console.warn(`Attention : ${host} ne répond pas encore. Vérifier l'adresse dans wrangler.jsonc, puis relancer npm run deploy.`);
  });
}
