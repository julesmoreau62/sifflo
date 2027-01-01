// Commandes HelloAsso → lignes de paiement importées (helloasso_ingest). Fonctions pures, testées dans tests/helloasso.test.mjs.
// Montants HelloAsso en centimes. Une ligne = une part d'un paiement accepté pour un adhérent :
// un paiement en trois fois donne trois lignes, une commande pour deux enfants en donne deux par paiement.

export type HaOrder = {
  id: number;
  formSlug?: string;
  formType?: string;
  payer?: { firstName?: string; lastName?: string };
  items?: {
    id: number;
    type?: string;
    state?: string;
    user?: { firstName?: string; lastName?: string };
    customFields?: { name?: string; answer?: string }[];
  }[];
  payments?: { id: number; date?: string; state?: string; items?: { id: number; shareAmount?: number }[] }[];
};

export type HaLine = {
  payment_id: number;
  item_id: number;
  order_id: number;
  form_slug: string | null;
  amount: number;
  paid_on: string;
  beneficiary: string | null;
  payer: string | null;
  answers: string | null;
  names: string[];
};

/** Organisation et formulaire d'une adresse HelloAsso (https://www.helloasso.com/associations/<org>/adhesions/<form>). */
export function parseHelloAssoUrl(url: string | null | undefined): { org: string; form: string | null } | null {
  const m = /^https:\/\/(?:www\.)?helloasso(?:-sandbox)?\.com\/associations\/([a-z0-9-]+)(?:\/[a-z-]+\/([a-z0-9-]+))?/i.exec(url?.trim() ?? "");
  return m ? { org: m[1].toLowerCase(), form: m[2]?.toLowerCase() ?? null } : null;
}

// Paiements comptés : acceptés par HelloAsso. Les paiements saisis à la main dans HelloAsso (Registered)
// le sont souvent aussi dans Sifflo : on ne les reprend pas, pour ne pas les compter deux fois.
const PAID = new Set(["Authorized"]);
// Dons et options libres d'une commande d'adhésion : pas de la cotisation
const NOT_FEE = new Set(["Donation", "MonthlyDonation", "OfflineDonation", "Bonus"]);
// Questions du formulaire qui peuvent désigner le joueur (seules réponses gardées : pas de téléphone ni de santé)
const NAME_FIELD = /joueu|enfant|licenci|adh[ée]rent|\bnom\b|pr[ée]nom/i;

const fullName = (p?: { firstName?: string; lastName?: string }) =>
  [p?.firstName, p?.lastName].map((s) => s?.trim()).filter(Boolean).join(" ") || null;

/** Date de Paris (« 2026-09-15 ») d'une date HelloAsso. */
export function parisDay(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function orderLines(orders: HaOrder[], formSlug: string | null): HaLine[] {
  const lines: HaLine[] = [];
  for (const o of orders) {
    if (formSlug && o.formSlug?.toLowerCase() !== formSlug) continue;
    const items = new Map((o.items ?? []).map((i) => [i.id, i]));
    for (const p of o.payments ?? []) {
      if (!p.state || !PAID.has(p.state) || !p.date) continue;
      for (const share of p.items ?? []) {
        const item = items.get(share.id);
        const cents = share.shareAmount ?? 0;
        if (!item || cents <= 0 || (item.type && NOT_FEE.has(item.type))) continue;
        const beneficiary = fullName(item.user);
        const fields = (item.customFields ?? []).filter((f) => f.name && f.answer?.trim() && NAME_FIELD.test(f.name));
        lines.push({
          payment_id: p.id,
          item_id: item.id,
          order_id: o.id,
          form_slug: o.formSlug ?? null,
          amount: cents / 100,
          paid_on: parisDay(p.date),
          beneficiary,
          payer: fullName(o.payer),
          answers: fields.map((f) => `${f.name!.trim()} : ${f.answer!.trim()}`).join(" · ").slice(0, 1000) || null,
          names: [beneficiary, ...fields.map((f) => f.answer!.trim())].filter((n): n is string => !!n).slice(0, 10),
        });
      }
    }
  }
  return lines;
}

/** Début de la recherche : 1er juin de l'année où commence la saison (adhésions ouvertes avant l'été). */
export const seasonFrom = (season: string) => `${season.slice(0, 4)}-06-01T00:00:00Z`;
