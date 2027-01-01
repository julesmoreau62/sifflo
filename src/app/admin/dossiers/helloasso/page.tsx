import { requireBureau } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { siteUrl } from "@/lib/site-url";
import { Header, Empty } from "@/components/ui";
import { fmtEuros } from "@/lib/bureau";
import { parseHelloAssoUrl } from "@/lib/helloasso-lines";
import { ignoreHelloAsso } from "@/actions/helloasso";
import { AttachForm, HelloAssoSettingsForm, HelloAssoSyncButton } from "./HelloAssoForms";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "HelloAsso" };

type Line = {
  payment_id: number; item_id: number; order_id: number; amount: number; paid_on: string; beneficiary: string | null;
  payer: string | null; answers: string | null; ignored: boolean; player_id: string | null; player_name: string | null;
};
type Settings = { org_slug: string; form_slug: string | null; client_id: string; hook_token: string; last_sync_at: string | null; last_error: string | null };

const day = (ymd: string) => ymd.split("-").reverse().join("/");
const when = (iso: string) => new Date(iso).toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "short" });

export default async function Page() {
  const club = await getClub();
  await requireBureau("tresorier");
  const supabase = await createClient();
  const [{ data: settingsRows }, { data: lineRows }, { data: overview }] = await Promise.all([
    supabase.rpc("helloasso_settings"),
    supabase.rpc("helloasso_lines", { p_season: club.season }),
    supabase.rpc("licence_overview", { p_season: club.season }),
  ]);
  const s = (settingsRows as Settings[] | null)?.[0];
  const lines = (lineRows ?? []) as Line[];
  const fromUrl = parseHelloAssoUrl(club.feePaymentUrl);
  const players = ((overview ?? []) as { player_id: string; first_name: string; last_name: string; teams: string | null }[])
    .map((p) => ({ id: p.player_id, name: `${p.last_name} ${p.first_name}${p.teams ? ` (${p.teams})` : ""}` }));
  const toAttach = lines.filter((l) => !l.player_id && !l.ignored);
  const imported = lines.filter((l) => l.player_id);
  const ignored = lines.filter((l) => !l.player_id && l.ignored);
  const base = siteUrl();

  return (
    <main className="admin-wide">
      <Header title="HelloAsso" subtitle={`Paiements en ligne de la saison ${club.season}`} back="/admin/dossiers/tarifs" />
      <div className="space-y-4 p-4 sm:px-7">
        <p className="max-w-2xl text-xs text-muted">
          Les cotisations payées sur HelloAsso deviennent des versements « en ligne » dans les dossiers, sans ressaisie.
          Le joueur est reconnu par le nom de l&apos;adhérent (ou la réponse à une question « nom du joueur » du formulaire) ;
          sinon, le paiement attend ici que tu choisisses le joueur. Les paiements saisis à la main dans HelloAsso ne sont pas repris.
        </p>

        <HelloAssoSettingsForm s={{ org: s?.org_slug ?? fromUrl?.org ?? "", form: s?.form_slug ?? (s ? "" : fromUrl?.form ?? ""), clientId: s?.client_id ?? "", connected: !!s }} />

        {s && (
          <section className="card max-w-2xl space-y-3">
            <h2 className="font-semibold">Synchronisation</h2>
            <p className="text-sm">
              {s.last_sync_at ? `Dernière synchronisation : ${when(s.last_sync_at)}.` : "Pas encore synchronisé."}
              {" "}Une relecture a lieu aussi chaque jour.
            </p>
            {s.last_error && <p className="text-sm text-red-700">Dernière erreur : {s.last_error}</p>}
            <HelloAssoSyncButton />
            <div className="space-y-1 border-t pt-3">
              <p className="text-sm font-semibold">Import immédiat (conseillé)</p>
              <p className="text-xs text-muted">
                Dans HelloAsso, menu Mon compte › Intégrations et API, colle cette adresse comme « URL de notification » : chaque paiement
                est alors importé dans la minute. Garde-la pour toi : elle déclenche une relecture de tes paiements.
              </p>
              <input readOnly className="input font-mono text-xs" value={`${base}/api/helloasso/${s.hook_token}`} aria-label="Adresse de notification" />
            </div>
          </section>
        )}

        <section className="space-y-2">
          <h2 className="font-semibold">À rattacher ({toAttach.length})</h2>
          {!toAttach.length ? (
            <Empty>Aucun paiement en attente.</Empty>
          ) : (
            toAttach.map((l) => (
              <div key={`${l.payment_id}-${l.item_id}`} className="card max-w-2xl space-y-2">
                <p className="text-sm">
                  <b>{fmtEuros(Number(l.amount))}</b> le {day(l.paid_on)} · adhérent : {l.beneficiary ?? "non renseigné"}
                  {l.payer && l.payer !== l.beneficiary && ` · payé par ${l.payer}`}
                </p>
                {l.answers && <p className="text-xs text-muted">{l.answers}</p>}
                <AttachForm paymentId={l.payment_id} itemId={l.item_id} players={players} />
                <form action={ignoreHelloAsso}>
                  <input type="hidden" name="payment_id" value={l.payment_id} />
                  <input type="hidden" name="item_id" value={l.item_id} />
                  <input type="hidden" name="ignored" value="1" />
                  <SubmitButton className="text-link text-xs">Écarter (pas une cotisation)</SubmitButton>
                </form>
              </div>
            ))
          )}
        </section>

        <section className="space-y-2">
          <h2 className="font-semibold">Importés ({imported.length})</h2>
          {!imported.length ? (
            <Empty>Aucun paiement importé pour l&apos;instant.</Empty>
          ) : (
            <ul className="card max-w-2xl divide-y text-sm">
              {imported.map((l) => (
                <li key={`${l.payment_id}-${l.item_id}`} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{l.player_name}</span>
                  <span className="text-muted">{fmtEuros(Number(l.amount))} · {day(l.paid_on)} · commande {l.order_id}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {ignored.length > 0 && (
          <section className="space-y-2">
            <h2 className="font-semibold">Écartés ({ignored.length})</h2>
            <ul className="card max-w-2xl divide-y text-sm">
              {ignored.map((l) => (
                <li key={`${l.payment_id}-${l.item_id}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span>{l.beneficiary ?? "Adhérent non renseigné"} · {fmtEuros(Number(l.amount))} · {day(l.paid_on)}</span>
                  <form action={ignoreHelloAsso}>
                    <input type="hidden" name="payment_id" value={l.payment_id} />
                    <input type="hidden" name="item_id" value={l.item_id} />
                    <input type="hidden" name="ignored" value="0" />
                    <SubmitButton className="text-link text-xs">Remettre</SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </main>
  );
}
