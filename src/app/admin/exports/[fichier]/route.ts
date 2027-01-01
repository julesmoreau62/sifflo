import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { toCsv } from "@/lib/csv";
import { EXPORTS } from "@/lib/exports";
import { FEE_METHODS, feeBalance, type DossierRow, type FeeMethod } from "@/lib/bureau";
import { HEALTH_LABELS } from "@/lib/licences";
import { LEDGER_CATEGORIES, LEDGER_METHODS, type LedgerEntry } from "@/lib/ledger";
import { BUREAU_LABELS, type BureauRole } from "@/lib/auth";

const STATUS = { pending: "en attente", active: "validé", rejected: "refusé" } as const;
const paris = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" }) : "";
const day = (ymd: string | null) => (ymd ? ymd.split("-").reverse().join("/") : "");

/** Téléchargement d'un export CSV. Les droits sont vérifiés ici puis, ligne par ligne, par la base. */
export async function GET(_req: Request, { params }: { params: Promise<{ fichier: string }> }) {
  const { fichier } = await params;
  const file = EXPORTS.find((f) => f.slug === fichier);
  const v = await getViewer();
  if (!file) return new Response("Export inconnu", { status: 404 });
  if (!v || v.profile.status !== "active" || !file.allowed(v)) return new Response("Accès refusé", { status: 403 });

  const club = await getClub();
  const supabase = await createClient();
  let csv: string;

  if (fichier === "membres") {
    const [{ data: members }, { data: staff }, { data: teams }] = await Promise.all([
      supabase.from("club_members").select("status, is_admin, roles, created_at, profiles(id, first_name, last_name, phone)").order("created_at"),
      supabase.from("team_staff").select("team_id, user_id"),
      supabase.from("teams").select("id, short_name"),
    ]);
    const team = new Map((teams ?? []).map((t) => [t.id, t.short_name]));
    type M = { status: keyof typeof STATUS; is_admin: boolean; roles: BureauRole[]; created_at: string; profiles: { id: string; first_name: string; last_name: string; phone: string | null } | null };
    csv = toCsv(
      ["Nom", "Prénom", "Téléphone", "Statut", "Dirigeant", "Bureau", "Éducateur de", "Inscrit le"],
      ((members ?? []) as unknown as M[])
        .filter((m) => m.profiles)
        .sort((a, b) => a.profiles!.last_name.localeCompare(b.profiles!.last_name, "fr"))
        .map((m) => [
          m.profiles!.last_name,
          m.profiles!.first_name,
          m.profiles!.phone,
          STATUS[m.status],
          m.is_admin,
          (m.roles ?? []).map((r) => BUREAU_LABELS[r]).join(", "),
          (staff ?? []).filter((s) => s.user_id === m.profiles!.id).map((s) => team.get(s.team_id)).join(", "),
          paris(m.created_at),
        ]),
    );
  } else if (fichier === "dossiers") {
    const { data } = await supabase.rpc("licence_overview", { p_season: club.season });
    csv = toCsv(
      ["Nom", "Prénom", "Équipes", "Licence validée", "Santé", "Cotisation payée", "Attendu (€)", "Payé (€)", "Reste dû (€)", "Dernier mode", "Dernier paiement", "Note"],
      ((data ?? []) as DossierRow[]).map((r) => {
        const b = feeBalance(r);
        return [
          r.last_name, r.first_name, r.teams, r.licence_ok, HEALTH_LABELS[r.health], r.fee_paid,
          b.expected, b.paid, b.left, r.fee_method ? FEE_METHODS[r.fee_method] : null, day(r.fee_paid_on), r.note,
        ];
      }),
    );
  } else if (fichier === "versements") {
    const [{ data: pays }, { data: overview }] = await Promise.all([
      supabase.from("fee_payments").select("player_id, amount, method, paid_on, cash_on, cashed, note").eq("season", club.season).order("paid_on"),
      supabase.rpc("licence_overview", { p_season: club.season }),
    ]);
    const who = new Map(((overview ?? []) as DossierRow[]).map((r) => [r.player_id, r]));
    csv = toCsv(
      ["Date", "Nom", "Prénom", "Équipes", "Montant (€)", "Mode", "Encaissé", "Encaissement prévu", "Note"],
      (pays ?? []).map((p) => {
        const r = who.get(p.player_id);
        return [day(p.paid_on), r?.last_name, r?.first_name, r?.teams, Number(p.amount), FEE_METHODS[p.method as FeeMethod], p.cashed, day(p.cash_on), p.note];
      }),
    );
  } else if (fichier === "tresorerie") {
    const { data: entries } = await supabase
      .from("ledger_entries")
      .select("entry_date, direction, category, label, amount, method, note")
      .eq("season", club.season)
      .order("entry_date");
    csv = toCsv(
      ["Date", "Sens", "Catégorie", "Libellé", "Recette (€)", "Dépense (€)", "Mode", "Note"],
      ((entries ?? []) as Omit<LedgerEntry, "id">[]).map((e) => [
        day(e.entry_date), e.direction === "recette" ? "Recette" : "Dépense", LEDGER_CATEGORIES[e.category], e.label,
        e.direction === "recette" ? Number(e.amount) : null, e.direction === "depense" ? Number(e.amount) : null,
        e.method ? LEDGER_METHODS[e.method] : null, e.note,
      ]),
    );
  } else if (fichier === "partenaires") {
    const [{ data: partners }, { data: priv }] = await Promise.all([
      supabase.from("partners").select("id, name, tier, phone, email, website, address").order("name"),
      supabase.from("partner_private").select("*"),
    ]);
    csv = toCsv(
      ["Partenaire", "Niveau", "Téléphone", "E-mail", "Site", "Adresse", "Interlocuteur", "Fonction", "Tél. interlocuteur", "E-mail interlocuteur", "Montant (€)", "Début", "Fin", "Notes"],
      (partners ?? []).map((p) => {
        const x = (priv ?? []).find((r) => r.partner_id === p.id);
        return [p.name, p.tier, p.phone, p.email, p.website, p.address, x?.contact_name, x?.contact_role, x?.contact_phone, x?.contact_email,
          x?.amount == null ? null : Number(x.amount), day(x?.contract_start ?? null), day(x?.contract_end ?? null), x?.notes];
      }),
    );
  } else if (fichier === "benevoles") {
    const since = `${club.season.slice(0, 4)}-07-01T00:00:00Z`;
    const { data: slots } = await supabase
      .from("volunteer_slots")
      .select("id, title, starts_at, needed, volunteer_signups(profiles(first_name, last_name))")
      .gte("starts_at", since)
      .order("starts_at");
    type S = { title: string; starts_at: string; needed: number; volunteer_signups: { profiles: { first_name: string; last_name: string } | null }[] };
    csv = toCsv(
      ["Créneau", "Date", "Besoin", "Inscrits", "Noms"],
      ((slots ?? []) as unknown as S[]).map((s) => {
        const names = s.volunteer_signups.map((g) => g.profiles && `${g.profiles.first_name} ${g.profiles.last_name}`).filter(Boolean);
        return [s.title, paris(s.starts_at), s.needed, names.length, names.join(", ")];
      }),
    );
  } else {
    const { data } = await supabase.from("audit_log").select("at, actor_id, action, summary").order("at", { ascending: false }).limit(5000);
    const ids = [...new Set((data ?? []).map((r) => r.actor_id).filter(Boolean))] as string[];
    const { data: people } = ids.length ? await supabase.from("profiles").select("id, first_name, last_name").in("id", ids) : { data: [] };
    const who = new Map((people ?? []).map((p) => [p.id, `${p.first_name} ${p.last_name}`]));
    csv = toCsv(
      ["Date", "Par", "Type", "Action"],
      (data ?? []).map((r) => [paris(r.at), r.actor_id ? who.get(r.actor_id) ?? "" : "Système", r.action, r.summary]),
    );
  }

  const name = `${club.slug}-${fichier}-${club.season}.csv`;
  return new Response(csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="${name}"`,
      "cache-control": "private, no-store",
    },
  });
}
