/** Livre de trésorerie : recettes et dépenses hors cotisations (table ledger_entries, réservée au trésorier). */
export type LedgerDirection = "recette" | "depense";

export const LEDGER_CATEGORIES = {
  buvette: "Buvette",
  evenement: "Événement",
  partenariat: "Partenariat",
  subvention: "Subvention",
  don: "Don",
  arbitrage: "Arbitrage",
  engagement: "Engagements et licences",
  equipement: "Équipement",
  deplacement: "Déplacements",
  assurance: "Assurance",
  entretien: "Entretien",
  autre: "Autre",
} as const;
export type LedgerCategory = keyof typeof LEDGER_CATEGORIES;

export const LEDGER_METHODS = { especes: "Espèces", cheque: "Chèque", virement: "Virement", carte: "Carte", autre: "Autre" } as const;
export type LedgerMethod = keyof typeof LEDGER_METHODS;

export type LedgerEntry = {
  id: string;
  entry_date: string;
  direction: LedgerDirection;
  category: LedgerCategory;
  label: string;
  amount: number | string;
  method: LedgerMethod | null;
  note: string | null;
};

const cents = (n: number | string) => Math.round(Number(n) * 100);

/** Totaux du livre, et par catégorie (les plus gros mouvements d'abord). Calcul en centimes, sans erreur d'arrondi. */
export function ledgerTotals(entries: Pick<LedgerEntry, "direction" | "category" | "amount">[]) {
  let income = 0;
  let expense = 0;
  const by = new Map<LedgerCategory, { income: number; expense: number }>();
  for (const e of entries) {
    const c = cents(e.amount);
    const cur = by.get(e.category) ?? { income: 0, expense: 0 };
    if (e.direction === "recette") {
      income += c;
      cur.income += c;
    } else {
      expense += c;
      cur.expense += c;
    }
    by.set(e.category, cur);
  }
  const categories = [...by]
    .map(([category, v]) => ({ category, income: v.income / 100, expense: v.expense / 100, balance: (v.income - v.expense) / 100 }))
    .sort((a, b) => b.income + b.expense - (a.income + a.expense));
  return { income: income / 100, expense: expense / 100, balance: (income - expense) / 100, categories };
}
