/**
 * Boîte à outils du bureau (/admin/outils) : données fixes et calculs purs.
 * Rien ici ne lit ni n'écrit la base : tout tourne dans le navigateur, une fois la page ouverte.
 */

// ---------------------------------------------------------------------------
// Calendrier administratif : échéances qui reviennent chaque saison (indicatives)
// ---------------------------------------------------------------------------

export type Deadline = { id: string; month: number; title: string; detail: string; who: "Président" | "Trésorier" | "Secrétaire" | "Bureau" };

/** Mois de la saison dans l'ordre : juillet (7) à juin (6). */
export const SEASON_MONTHS = [7, 8, 9, 10, 11, 12, 1, 2, 3, 4, 5, 6];

export const MONTH_NAMES = ["", "Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"];

export const DEADLINES: Deadline[] = [
  { id: "licences-ouverture", month: 7, title: "Campagne des licences", detail: "Renouvellements et nouvelles licences dans Footclubs, demandes dématérialisées envoyées aux familles.", who: "Secrétaire" },
  { id: "assurance", month: 7, title: "Assurance du club", detail: "Vérifier le contrat (responsabilité civile, locaux, buvette, véhicules prêtés) avant la reprise.", who: "Président" },
  { id: "tarifs", month: 7, title: "Tarifs des cotisations", detail: "Fixer les tarifs par catégorie et la réduction fratrie, puis les saisir dans Dossiers › Tarifs.", who: "Trésorier" },
  { id: "engagements", month: 7, title: "Engagement des équipes", detail: "Engager les équipes au district pour la saison (dates fixées par le district).", who: "Secrétaire" },
  { id: "forum", month: 9, title: "Forum des associations", detail: "Stand, affiche avec QR code d'inscription, flyers. Souvent le premier week-end de septembre.", who: "Bureau" },
  { id: "pass-sport", month: 9, title: "Pass'Sport", detail: "Accepter les codes Pass'Sport des familles à l'inscription et suivre les remboursements (campagne de la rentrée).", who: "Trésorier" },
  { id: "honorabilite", month: 9, title: "Contrôle d'honorabilité", detail: "S'assurer que chaque éducateur bénévole auprès des mineurs a une licence dirigeant ou éducateur à jour (contrôle fait par la fédération).", who: "Secrétaire" },
  { id: "certificats", month: 10, title: "Dossiers de licence complets", detail: "Relancer les pièces de santé et cotisations manquantes avant les premiers matchs officiels.", who: "Secrétaire" },
  { id: "subvention-mairie", month: 11, title: "Subvention de la mairie", detail: "Dossier de demande de subvention municipale (calendrier propre à chaque commune, souvent en fin d'année).", who: "Président" },
  { id: "abandon-frais", month: 12, title: "Abandons de frais des bénévoles", detail: "Récupérer les notes de frais de l'année civile avant le 31 décembre et délivrer les reçus (si le club y a droit).", who: "Trésorier" },
  { id: "recus-fiscaux", month: 1, title: "Reçus des dons", detail: "Envoyer les reçus fiscaux des dons de l'année écoulée pour la déclaration de revenus (si le club y a droit).", who: "Trésorier" },
  { id: "arbitrage", month: 1, title: "Statut de l'arbitrage", detail: "Vérifier le nombre d'arbitres rattachés au club au regard des obligations du district.", who: "Secrétaire" },
  { id: "ans", month: 3, title: "Subvention ANS (PSF)", detail: "Campagne Projet sportif fédéral sur Le Compte Asso, ouverte au printemps : préparer le projet et le budget.", who: "Président" },
  { id: "stage-paques", month: 4, title: "Stage de Pâques", detail: "Créer l'événement dans l'appli, ouvrir les inscriptions et le lien de paiement.", who: "Bureau" },
  { id: "convocation-ag", month: 5, title: "Convoquer l'assemblée générale", detail: "Envoyer la convocation dans le délai prévu par les statuts (souvent 15 jours avant).", who: "Secrétaire" },
  { id: "comptes", month: 5, title: "Clôturer les comptes", detail: "Rapprocher la trésorerie avec la banque et préparer le rapport financier pour l'AG.", who: "Trésorier" },
  { id: "ag", month: 6, title: "Assemblée générale", detail: "Rapport moral, rapport financier, vote du budget et des cotisations, élection du bureau.", who: "Bureau" },
  { id: "prefecture", month: 6, title: "Déclarer le nouveau bureau", detail: "Tout changement de dirigeants se déclare au greffe des associations (en ligne) dans les 3 mois.", who: "Secrétaire" },
  { id: "passage-saison", month: 6, title: "Passage de saison", detail: "Dans Réglages du club : passer à la saison suivante (dossiers de licence remis à zéro).", who: "Président" },
];

// ---------------------------------------------------------------------------
// Frais kilométriques : barème forfaitaire des salariés (utilisé aussi pour les bénévoles depuis 2022)
// ---------------------------------------------------------------------------

/** Barème des automobiles, inchangé pour les revenus 2023, 2024 et 2025. À vérifier chaque année sur service-public.fr. */
export const KM_SCALE = [
  { cv: "3 CV et moins", a: 0.529, b: 0.316, c: 1065, d: 0.37 },
  { cv: "4 CV", a: 0.606, b: 0.34, c: 1330, d: 0.407 },
  { cv: "5 CV", a: 0.636, b: 0.357, c: 1395, d: 0.427 },
  { cv: "6 CV", a: 0.665, b: 0.374, c: 1457, d: 0.447 },
  { cv: "7 CV et plus", a: 0.697, b: 0.394, c: 1515, d: 0.47 },
] as const;

export const KM_SCALE_YEAR = "revenus 2025";

const round2 = (n: number) => Math.round(n * 100) / 100;

/** Montant des frais pour `km` kilomètres dans l'année, puissance `cv` (index de KM_SCALE). Électrique : +20 %. */
export function kmAllowance(km: number, cv: number, electric = false) {
  const s = KM_SCALE[Math.min(Math.max(Math.round(cv), 0), KM_SCALE.length - 1)];
  const d = Math.max(0, km || 0);
  const base = d <= 5000 ? d * s.a : d <= 20000 ? d * s.b + s.c : d * s.d;
  return round2(base * (electric ? 1.2 : 1));
}

/** Réduction d'impôt d'un don (abandon de frais compris) : 66 %, dans la limite de 20 % du revenu imposable. */
export function taxReduction(amount: number) {
  return round2(Math.max(0, amount) * 0.66);
}

// ---------------------------------------------------------------------------
// Simulateur de tarifs
// ---------------------------------------------------------------------------

export type FeeRow = { label: string; players: number; rate: number };

/** Total attendu pour la saison : somme des tarifs, moins la réduction des enfants concernés par la fratrie. */
export function simulateFees(rows: FeeRow[], siblings: number, discount: number) {
  const gross = rows.reduce((s, r) => s + Math.max(0, r.players || 0) * Math.max(0, r.rate || 0), 0);
  const players = rows.reduce((s, r) => s + Math.max(0, r.players || 0), 0);
  const reduction = Math.max(0, siblings || 0) * Math.max(0, discount || 0);
  const total = Math.max(0, gross - reduction);
  return { players, gross: round2(gross), reduction: round2(reduction), total: round2(total), average: players ? round2(total / players) : 0 };
}

// ---------------------------------------------------------------------------
// Budget d'un événement
// ---------------------------------------------------------------------------

export type EventBudget = { fixed: number; costPerHead: number; price: number; extraPerHead: number; people: number };

/** Résultat d'un événement et nombre de participants à partir duquel il ne perd plus d'argent (null : jamais). */
export function eventBudget(b: EventBudget) {
  const people = Math.max(0, b.people || 0);
  const margin = (b.price || 0) + (b.extraPerHead || 0) - (b.costPerHead || 0);
  const revenue = people * ((b.price || 0) + (b.extraPerHead || 0));
  const costs = (b.fixed || 0) + people * (b.costPerHead || 0);
  const breakEven = margin > 0 ? Math.ceil((b.fixed || 0) / margin) : null;
  return { revenue: round2(revenue), costs: round2(costs), result: round2(revenue - costs), margin: round2(margin), breakEven };
}

// ---------------------------------------------------------------------------
// Checklist du match à domicile
// ---------------------------------------------------------------------------

export const CHECKLIST: { title: string; items: { id: string; label: string }[] }[] = [
  {
    title: "La veille",
    items: [
      { id: "arbitre", label: "Arbitre et délégué confirmés (fiche du match)" },
      { id: "tablette", label: "Tablette de la feuille de match chargée, licences à jour" },
      { id: "benevoles", label: "Bénévoles buvette et table de marque prévenus" },
      { id: "terrain", label: "État du terrain vérifié (arrêté, gel, pluie)" },
      { id: "courses", label: "Courses de la buvette faites, monnaie prête" },
    ],
  },
  {
    title: "Avant le coup d'envoi",
    items: [
      { id: "cles", label: "Clés des vestiaires, de l'arbitre et du local" },
      { id: "vestiaires", label: "Vestiaires ouverts, propres, eau chaude" },
      { id: "ballons", label: "Ballons gonflés (match et échauffement)" },
      { id: "maillots", label: "Jeux de maillots, chasubles, brassard de capitaine" },
      { id: "secours", label: "Trousse de secours complète, glace, téléphone chargé" },
      { id: "defibrillateur", label: "Défibrillateur accessible et signalé" },
      { id: "filets", label: "Filets, poteaux de corner, traçage" },
      { id: "accueil", label: "Accueil de l'équipe adverse et de l'arbitre (boisson)" },
    ],
  },
  {
    title: "Après le match",
    items: [
      { id: "feuille", label: "Feuille de match clôturée et transmise" },
      { id: "score", label: "Score saisi dans l'appli (notification aux suiveurs)" },
      { id: "caisse", label: "Caisse de la buvette comptée et notée en trésorerie" },
      { id: "rangement", label: "Matériel rangé, vestiaires et local fermés" },
      { id: "photos", label: "Photos et résultat pour les réseaux (droit à l'image vérifié)" },
    ],
  },
];

// ---------------------------------------------------------------------------
// Messages à copier (WhatsApp, Facebook, e-mail)
// ---------------------------------------------------------------------------

export type MessageTemplate = { id: string; title: string; fields: { key: string; label: string; placeholder: string }[]; text: string };

export const MESSAGE_TEMPLATES: MessageTemplate[] = [
  {
    id: "benevoles",
    title: "Appel aux bénévoles",
    fields: [
      { key: "quoi", label: "Pour quoi", placeholder: "la buvette du tournoi" },
      { key: "quand", label: "Quand", placeholder: "samedi 14 juin de 9 h à 18 h" },
    ],
    text: "Bonjour à tous 👋\n\nLe {club} a besoin de bras pour {quoi}, {quand}. Même une heure, ça aide !\n\nInscrivez-vous en un geste dans l'appli, rubrique Bénévoles : {lien}/benevoles\n\nMerci d'avance 💪",
  },
  {
    id: "cotisation",
    title: "Rappel de cotisation",
    fields: [{ key: "date", label: "Avant le", placeholder: "31 octobre" }],
    text: "Bonjour,\n\nPetit rappel du {club} : la cotisation de la saison {saison} est à régler avant le {date}. Paiement en plusieurs fois possible, Pass'Sport accepté.\n\nLe reste à payer est visible dans l'appli, page Profil : {lien}/profil\n\nMerci à tous !",
  },
  {
    id: "annulation",
    title: "Match ou entraînement annulé",
    fields: [
      { key: "quoi", label: "Quoi", placeholder: "Tous les matchs à domicile" },
      { key: "quand", label: "Quand", placeholder: "ce week-end" },
      { key: "raison", label: "Raison", placeholder: "arrêté municipal (terrain gelé)" },
    ],
    text: "⚠️ {quoi} du {club} sont annulés {quand} : {raison}.\n\nLes nouvelles dates seront dans l'appli : {lien}/matchs",
  },
  {
    id: "inscription",
    title: "Inscriptions de la saison",
    fields: [{ key: "permanence", label: "Permanences", placeholder: "les mercredis de 14 h à 18 h au stade" }],
    text: "⚽ Les inscriptions au {club} pour la saison {saison} sont ouvertes !\n\nPermanences {permanence}. Créez votre compte famille sur l'appli du club pour suivre matchs, convocations et entraînements : {lien}/inscription\n\nÀ très vite au stade !",
  },
  {
    id: "evenement",
    title: "Annonce d'un événement",
    fields: [
      { key: "quoi", label: "Événement", placeholder: "Le grand loto du club" },
      { key: "quand", label: "Quand", placeholder: "samedi 8 février à 19 h" },
      { key: "ou", label: "Où", placeholder: "à la salle des fêtes" },
    ],
    text: "🎉 {quoi}, {quand} {ou} !\n\nInfos et inscription en ligne sur l'appli du {club} : {lien}/evenements\n\nVenez nombreux, parlez-en autour de vous !",
  },
  {
    id: "merci",
    title: "Merci aux bénévoles",
    fields: [{ key: "quoi", label: "Après", placeholder: "le tournoi de ce week-end" }],
    text: "Un immense merci à tous les bénévoles qui ont rendu possible {quoi} ❤️\n\nSans vous, pas de {club}. À la prochaine !",
  },
];

/** Remplace les {clés} par leur valeur ; une clé sans valeur reste visible entre crochets, pour qu'on la remarque. */
export function fillTemplate(text: string, vars: Record<string, string>) {
  return text.replace(/\{(\w+)\}/g, (_, k: string) => (vars[k]?.trim() ? vars[k].trim() : `[${k}]`));
}

// ---------------------------------------------------------------------------
// Documents d'AG
// ---------------------------------------------------------------------------

export const DEFAULT_AGENDA = [
  "Rapport moral du président",
  "Rapport d'activité de la saison",
  "Rapport financier et approbation des comptes",
  "Vote du budget prévisionnel et des cotisations",
  "Élection des membres du bureau",
  "Questions diverses",
].join("\n");

export const DOCUMENT_KINDS = [
  { id: "convocation", label: "Convocation à l'AG" },
  { id: "procuration", label: "Procuration" },
  { id: "emargement", label: "Feuille d'émargement" },
  { id: "pv", label: "Procès-verbal (trame)" },
  { id: "benevolat", label: "Attestation de bénévolat" },
] as const;

export type DocumentKind = (typeof DOCUMENT_KINDS)[number]["id"];
