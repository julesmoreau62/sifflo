import { createClient } from "@/lib/supabase/server";
import type { Viewer } from "@/lib/auth";
import { ActionForm } from "@/components/ActionForm";
import { fmtTime, isoToParisLocal, nowMs } from "@/lib/dates";
import {
  saveCarpoolOffer,
  deleteCarpoolOffer,
  requestCarpoolSeat,
  cancelCarpoolRequest,
  joinCarpool,
  leaveCarpool,
} from "@/actions/carpool";

type Offer = {
  id: string;
  driver_id: string;
  seats: number;
  departs_at: string | null;
  meet_place: string | null;
  phone: string | null;
  notes: string | null;
  carpool_passengers: { player_id: string }[];
};
type RosterRow = { player_id: string; display_name: string; is_mine: boolean };

/** Covoiturage d'un match, réservé aux membres de l'équipe (la RLS ne renvoie rien aux autres). */
export async function Carpool({
  match,
  viewer,
  staff,
}: {
  match: { id: string; team_id: string; kickoff: string; status: string; is_home: boolean };
  viewer: Viewer;
  staff: boolean;
}) {
  const supabase = await createClient();
  const [{ data: offersData }, { data: requestsData }, { data: rosterData }] = await Promise.all([
    supabase
      .from("carpool_offers")
      .select("id, driver_id, seats, departs_at, meet_place, phone, notes, carpool_passengers(player_id)")
      .eq("match_id", match.id)
      .order("created_at"),
    supabase.from("carpool_requests").select("player_id").eq("match_id", match.id).order("created_at"),
    supabase.rpc("team_roster", { p_team: match.team_id }),
  ]);
  const offers = (offersData ?? []) as Offer[];
  const requested = new Set((requestsData ?? []).map((r) => r.player_id));
  const roster = (rosterData ?? []) as RosterRow[];
  const { data: drivers } = offers.length
    ? await supabase.rpc("display_names", { p_ids: offers.map((o) => o.driver_id) })
    : { data: [] };
  const driverName = (id: string) =>
    id === viewer.profile.id ? "Toi" : ((drivers ?? []) as { id: string; display_name: string }[]).find((d) => d.id === id)?.display_name ?? "Un parent";
  const nameOf = (id: string) => roster.find((r) => r.player_id === id)?.display_name ?? "Joueur";

  const open = match.status === "scheduled" && new Date(match.kickoff).getTime() > nowMs();
  const seated = new Set(offers.flatMap((o) => o.carpool_passengers.map((p) => p.player_id)));
  const mine = roster.filter((r) => r.is_mine);
  const myOffer = offers.find((o) => o.driver_id === viewer.profile.id);
  const waiting = [...requested];

  if (!open && !offers.length) return null;

  return (
    <section id="covoiturage" className="card scroll-mt-4 space-y-4">
      <div>
        <h2 className="h2">Covoiturage</h2>
        <p className="text-sm text-muted">
          {open
            ? match.is_home
              ? "Besoin d'un trajet jusqu'au stade ? Propose ou demande une place."
              : "Match à l'extérieur : partage les trajets entre familles."
            : "Le covoiturage est clos pour ce match."}
        </p>
      </div>

      {!offers.length && <p className="text-sm text-muted">Aucune voiture proposée pour l&apos;instant.</p>}

      {offers.map((o) => {
        const free = o.seats - o.carpool_passengers.length;
        const isDriver = o.driver_id === viewer.profile.id;
        const canBook = mine.filter((p) => !seated.has(p.player_id));
        return (
          <div key={o.id} className="space-y-2 rounded-xl bg-surface p-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold">🚗 {driverName(o.driver_id)}</div>
                <div className="text-sm text-muted">
                  {o.departs_at ? `Départ ${fmtTime(o.departs_at)}` : "Heure de départ à voir"}
                  {o.meet_place ? ` · ${o.meet_place}` : ""}
                </div>
              </div>
              <span className={`chip ${free > 0 ? "bg-emerald-100 text-emerald-800" : "bg-line text-muted"}`}>
                {free > 0 ? `${free} place${free > 1 ? "s" : ""}` : "Complet"}
              </span>
            </div>
            {o.notes && <p className="text-sm">{o.notes}</p>}
            {o.phone && !isDriver && (
              <a href={`tel:${o.phone.replace(/\s/g, "")}`} className="text-sm underline">
                Appeler · {o.phone}
              </a>
            )}

            {!!o.carpool_passengers.length && (
              <ul className="divide-y divide-line text-sm">
                {o.carpool_passengers.map((p) => {
                  const canRemove = open && (isDriver || staff || mine.some((m) => m.player_id === p.player_id));
                  return (
                    <li key={p.player_id} className="flex items-center justify-between py-1.5">
                      <span>{nameOf(p.player_id)}</span>
                      {canRemove && (
                        <ActionForm action={leaveCarpool}>
                          <input type="hidden" name="offer_id" value={o.id} />
                          <input type="hidden" name="player_id" value={p.player_id} />
                          <button className="text-xs text-red-600 underline">Retirer</button>
                        </ActionForm>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {open && free > 0 && !isDriver && canBook.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {canBook.map((p) => (
                  <ActionForm key={p.player_id} action={joinCarpool} className="flex flex-wrap gap-2">
                    <input type="hidden" name="offer_id" value={o.id} />
                    <input type="hidden" name="player_id" value={p.player_id} />
                    <button className="btn-primary text-sm">Réserver pour {p.display_name.split(" ")[0]}</button>
                  </ActionForm>
                ))}
              </div>
            )}

            {open && isDriver && free > 0 && waiting.length > 0 && (
              <div className="space-y-1">
                <p className="text-xs text-muted">Ils cherchent une place :</p>
                <div className="flex flex-wrap gap-2">
                  {waiting.map((pid) => (
                    <ActionForm key={pid} action={joinCarpool} className="flex flex-wrap gap-2">
                      <input type="hidden" name="offer_id" value={o.id} />
                      <input type="hidden" name="player_id" value={pid} />
                      <button className="btn-ghost text-sm">Je prends {nameOf(pid)}</button>
                    </ActionForm>
                  ))}
                </div>
              </div>
            )}

            {(isDriver || staff) && (
              <ActionForm action={deleteCarpoolOffer} className="text-right">
                <input type="hidden" name="offer_id" value={o.id} />
                <button className="text-xs text-red-600 underline">
                  {isDriver ? "Retirer ma proposition" : "Supprimer cette proposition"}
                </button>
              </ActionForm>
            )}
          </div>
        );
      })}

      {open && waiting.length > 0 && (
        <p className="text-sm">
          <span className="font-semibold">Cherchent une place :</span> {waiting.map(nameOf).join(", ")}
        </p>
      )}

      {open &&
        mine
          .filter((p) => !seated.has(p.player_id))
          .map((p) => (
            <ActionForm
              key={p.player_id}
              action={requested.has(p.player_id) ? cancelCarpoolRequest : requestCarpoolSeat}
              className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3"
            >
              <input type="hidden" name="match_id" value={match.id} />
              <input type="hidden" name="player_id" value={p.player_id} />
              <span className="text-sm">
                {requested.has(p.player_id)
                  ? `Place demandée pour ${p.display_name.split(" ")[0]} : les conducteurs sont prévenus.`
                  : `${p.display_name.split(" ")[0]} n'a pas encore de voiture.`}
              </span>
              <button className={requested.has(p.player_id) ? "btn-ghost text-sm" : "btn-accent text-sm"}>
                {requested.has(p.player_id) ? "Annuler la demande" : "Je cherche une place"}
              </button>
            </ActionForm>
          ))}

      {open && (
        <details className="group rounded-xl border border-line p-3">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-semibold [&::-webkit-details-marker]:hidden">
            {myOffer ? "Modifier ma proposition" : "Je propose des places"}
            <span aria-hidden="true" className="text-lg leading-none text-muted transition-transform group-open:rotate-45">+</span>
          </summary>
          <ActionForm action={saveCarpoolOffer} className="mt-3 grid grid-cols-2 gap-2">
            <input type="hidden" name="match_id" value={match.id} />
            <label className="text-xs text-muted">
              Places libres
              <input
                className="input mt-1"
                type="number"
                name="seats"
                min={1}
                max={8}
                defaultValue={myOffer?.seats ?? 2}
                required
              />
            </label>
            <label className="text-xs text-muted">
              Départ
              <input
                className="input mt-1"
                type="datetime-local"
                name="departs_at"
                defaultValue={isoToParisLocal(myOffer?.departs_at ?? new Date(new Date(match.kickoff).getTime() - 3600e3).toISOString())}
              />
            </label>
            <input
              className="input col-span-2"
              name="meet_place"
              maxLength={120}
              placeholder="Lieu de départ (parking du stade…)"
              defaultValue={myOffer?.meet_place ?? ""}
            />
            <input
              className="input col-span-2"
              name="phone"
              type="tel"
              autoComplete="tel"
              maxLength={20}
              placeholder="Téléphone (facultatif, visible de l'équipe)"
              defaultValue={myOffer?.phone ?? ""}
            />
            <input
              className="input col-span-2"
              name="notes"
              maxLength={200}
              placeholder="Précision (rehausseur dispo, retour aussi…)"
              defaultValue={myOffer?.notes ?? ""}
            />
            <button className="btn-primary col-span-2">{myOffer ? "Enregistrer" : "Proposer mes places"}</button>
          </ActionForm>
          <p className="mt-2 text-xs text-muted">
            Ta proposition et ton téléphone ne sont visibles que de l&apos;encadrement et des familles de l&apos;équipe.
          </p>
        </details>
      )}
    </section>
  );
}
