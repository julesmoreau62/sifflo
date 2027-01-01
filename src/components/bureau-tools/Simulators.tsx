"use client";

import { eventBudget, simulateFees } from "@/lib/bureau-tools";
import { eur, Field, num, Stat, useStored } from "./shared";

type Row = { id: string; label: string; players: string; rate: string };

const ROWS: Row[] = [
  { id: "r1", label: "École de foot (U7 à U11)", players: "", rate: "" },
  { id: "r2", label: "Jeunes (U13 à U18)", players: "", rate: "" },
  { id: "r3", label: "Seniors", players: "", rate: "" },
];

/** Essayer des tarifs avant de les saisir dans Dossiers › Tarifs : rien n'est enregistré dans la base. */
export function FeeSimulator() {
  const [rows, setRows] = useStored<Row[]>("tarifs:lignes", ROWS);
  const [siblings, setSiblings] = useStored("tarifs:fratrie", "");
  const [discount, setDiscount] = useStored("tarifs:reduction", "");
  const r = simulateFees(
    rows.map((x) => ({ label: x.label, players: num(x.players), rate: num(x.rate) })),
    num(siblings),
    num(discount),
  );
  const setRow = (id: string, p: Partial<Row>) => setRows((prev) => prev.map((x) => (x.id === id ? { ...x, ...p } : x)));

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Essayez des tarifs avant de les enregistrer. Les effectifs par équipe sont sur la page Dossiers ; ici, rien n&apos;est lu ni enregistré dans l&apos;appli.
      </p>
      <div className="card space-y-3">
        <div className="hidden grid-cols-[1fr_6rem_6rem_auto] gap-2 text-xs font-semibold text-muted sm:grid">
          <span>Catégorie</span>
          <span>Joueurs</span>
          <span>Tarif (€)</span>
          <span />
        </div>
        {rows.map((x) => (
          <div key={x.id} className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_6rem_6rem_auto]">
            <input className="input col-span-2 sm:col-span-1" value={x.label} onChange={(e) => setRow(x.id, { label: e.target.value })} aria-label="Catégorie" />
            <input className="input" inputMode="numeric" value={x.players} onChange={(e) => setRow(x.id, { players: e.target.value })} placeholder="Joueurs" aria-label="Nombre de joueurs" />
            <input className="input" inputMode="decimal" value={x.rate} onChange={(e) => setRow(x.id, { rate: e.target.value })} placeholder="Tarif €" aria-label="Tarif" />
            <button type="button" className="col-span-2 justify-self-start text-xs text-muted underline sm:col-span-1 sm:self-center" onClick={() => setRows((prev) => prev.filter((y) => y.id !== x.id))}>
              Retirer
            </button>
          </div>
        ))}
        <button type="button" className="btn-ghost" onClick={() => setRows((prev) => [...prev, { id: `r${Date.now()}`, label: "Autre catégorie", players: "", rate: "" }])}>
          Ajouter une catégorie
        </button>
      </div>
      <div className="card grid gap-4 sm:grid-cols-2">
        <Field label="Enfants concernés par la réduction fratrie (2e enfant et suivants)">
          <input className="input" inputMode="numeric" value={siblings} onChange={(e) => setSiblings(e.target.value)} placeholder="0" />
        </Field>
        <Field label="Réduction par enfant (€)">
          <input className="input" inputMode="decimal" value={discount} onChange={(e) => setDiscount(e.target.value)} placeholder="0" />
        </Field>
      </div>
      <div className="card divide-y divide-line !py-1">
        <Stat label="Joueurs" value={String(r.players)} />
        <Stat label="Total des tarifs" value={eur(r.gross)} />
        <Stat label="Réductions fratrie" value={r.reduction ? `− ${eur(r.reduction)}` : eur(0)} />
        <Stat label="Attendu pour la saison" value={eur(r.total)} strong />
        <Stat label="Moyenne par joueur" value={eur(r.average)} />
      </div>
    </div>
  );
}

type Budget = { fixed: string; costPerHead: string; price: string; extraPerHead: string; people: string };

const BUDGET: Budget = { fixed: "", costPerHead: "", price: "", extraPerHead: "", people: "" };

/** Budget d'un loto, repas ou tournoi : résultat attendu et nombre de participants pour rentrer dans ses frais. */
export function EventBudgetTool() {
  const [b, setB] = useStored<Budget>("budget", BUDGET);
  const patch = (p: Partial<Budget>) => setB((prev) => ({ ...prev, ...p }));
  const r = eventBudget({ fixed: num(b.fixed), costPerHead: num(b.costPerHead), price: num(b.price), extraPerHead: num(b.extraPerHead), people: num(b.people) });

  const fields: { key: keyof Budget; label: string; hint: string }[] = [
    { key: "fixed", label: "Frais fixes (€)", hint: "Salle, lots, sono, affiches, SACEM…" },
    { key: "costPerHead", label: "Coût par participant (€)", hint: "Repas, cadeau, carton de loto…" },
    { key: "price", label: "Prix d'entrée (€)", hint: "Ce que paie chaque participant" },
    { key: "extraPerHead", label: "Marge buvette par participant (€)", hint: "Ce que rapporte en moyenne la buvette, par personne" },
    { key: "people", label: "Participants attendus", hint: "Votre estimation" },
  ];

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">Pour décider d&apos;un prix ou d&apos;une jauge avant de créer l&apos;événement. Rien n&apos;est enregistré dans l&apos;appli.</p>
      <div className="card grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.key} label={f.label}>
            <input className="input" inputMode="decimal" value={b[f.key]} onChange={(e) => patch({ [f.key]: e.target.value })} placeholder="0" />
            <span className="mt-1 block text-xs text-muted">{f.hint}</span>
          </Field>
        ))}
      </div>
      <div className="card divide-y divide-line !py-1">
        <Stat label="Recettes" value={eur(r.revenue)} />
        <Stat label="Dépenses" value={eur(r.costs)} />
        <Stat label={r.result >= 0 ? "Bénéfice" : "Perte"} value={eur(Math.abs(r.result))} strong />
        <Stat label="Rentable à partir de" value={r.breakEven == null ? "jamais : le prix ne couvre pas le coût par personne" : `${r.breakEven} participant${r.breakEven > 1 ? "s" : ""}`} />
      </div>
      <button type="button" className="btn-ghost" onClick={() => setB(BUDGET)}>
        Effacer
      </button>
    </div>
  );
}
