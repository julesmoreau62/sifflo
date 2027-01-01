import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { fmtDateTime } from "@/lib/dates";

export const metadata = { title: "Journal" };

const KINDS: Record<string, string> = {
  "membre.statut": "Compte",
  "membre.dirigeant": "Dirigeant",
  "membre.bureau": "Bureau",
  encadrement: "Encadrement",
  rattachement: "Rattachement",
  cotisation: "Cotisation",
  relance: "Relance",
  tresorerie: "Trésorerie",
  terrain: "Terrain",
  annonce: "Annonce",
  reglages: "Réglages",
  saison: "Saison",
  chat: "Chat d'équipe",
};
const FILTERS = [
  { k: "", l: "Tout" },
  { k: "membre", l: "Comptes et rôles" },
  { k: "cotisation", l: "Cotisations et trésorerie" },
  { k: "club", l: "Club" },
];
const PAGE = 100;

export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; page?: string }> }) {
  await requireAdmin();
  const { type = "", page = "0" } = await searchParams;
  const n = Math.max(0, Number(page) || 0);
  const supabase = await createClient();

  let q = supabase.from("audit_log").select("id, at, actor_id, action, summary").order("at", { ascending: false }).range(n * PAGE, n * PAGE + PAGE);
  if (type === "membre") q = q.in("action", ["membre.statut", "membre.dirigeant", "membre.bureau", "encadrement", "rattachement"]);
  if (type === "cotisation") q = q.in("action", ["cotisation", "relance", "tresorerie"]);
  if (type === "club") q = q.in("action", ["terrain", "annonce", "reglages", "saison", "chat"]);
  const { data } = await q;
  const rows = (data ?? []).slice(0, PAGE);
  const ids = [...new Set(rows.map((r) => r.actor_id).filter(Boolean))] as string[];
  const { data: people } = ids.length ? await supabase.from("profiles").select("id, first_name, last_name").in("id", ids) : { data: [] };
  const who = new Map((people ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
  const href = (k: Record<string, string>) => `?${new URLSearchParams({ type, page: "0", ...k }).toString()}`;

  return (
    <main className="admin-wide">
      <Header title="Journal" subtitle="Actions sensibles, enregistrées par la base et non modifiables" back="/admin" />
      <div className="space-y-4 p-4 sm:px-7">
        <nav aria-label="Filtres" className="filter-bar">
          {FILTERS.map((f) => (
            <a key={f.k} href={href({ type: f.k })} aria-current={type === f.k ? "page" : undefined} className={`chip px-3 py-1.5 text-sm ${type === f.k ? "pill-on" : "border border-line bg-card text-muted"}`}>
              {f.l}
            </a>
          ))}
        </nav>
        {!rows.length ? (
          <Empty>Rien d&apos;enregistré pour l&apos;instant. Validations de comptes, rôles, cotisations, fermetures de terrain et annonces apparaîtront ici.</Empty>
        ) : (
          <div className="card overflow-x-auto !p-0">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Quand</th>
                  <th>Par</th>
                  <th>Type</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="align-top">
                    <td className="whitespace-nowrap text-muted tabular-nums">{fmtDateTime(r.at)}</td>
                    <td className="whitespace-nowrap">{r.actor_id ? who.get(r.actor_id) ?? "Compte supprimé" : "Système"}</td>
                    <td><span className="chip bg-surface text-muted">{KINDS[r.action] ?? r.action}</span></td>
                    <td>{r.summary}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex justify-between">
          {n > 0 ? <Link href={href({ page: String(n - 1) })} className="btn-ghost">← Plus récent</Link> : <span />}
          {(data ?? []).length > PAGE && <Link href={href({ page: String(n + 1) })} className="btn-ghost">Plus ancien →</Link>}
        </div>
      </div>
    </main>
  );
}
