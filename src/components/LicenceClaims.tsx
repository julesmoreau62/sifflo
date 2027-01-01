import { createClient } from "@/lib/supabase/server";
import { ActionForm } from "@/components/ActionForm";
import { fmtDayShort } from "@/lib/dates";
import { CLAIM_LABELS, type ClaimItem } from "@/lib/licences";
import { dismissLicenceClaim } from "@/actions/licence-claims";

/**
 * Encadrement et bureau : pièces que les familles signalent faites, à vérifier puis cocher dans le dossier.
 * `players` : joueurs affichés sur la page (la base ne renvoie que les signalements qu'on peut lire).
 */
export async function LicenceClaims({ season, players, teamId }: { season: string; players: { id: string; name: string }[]; teamId?: string }) {
  if (!players.length) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("licence_claims")
    .select("player_id, item, claimed_at")
    .eq("season", season)
    .in("player_id", players.map((p) => p.id))
    .order("claimed_at");
  const claims = (data ?? []) as { player_id: string; item: ClaimItem; claimed_at: string }[];
  if (!claims.length) return null;
  const nameOf = new Map(players.map((p) => [p.id, p.name]));

  return (
    <section className="card space-y-2 border-accent">
      <h2 className="h2">Signalé par les familles</h2>
      <p className="text-xs text-muted">Vérifie la pièce, coche-la dans le dossier, puis retire le signalement.</p>
      <ul className="divide-y divide-line text-sm">
        {claims.map((c) => (
          <li key={`${c.player_id}-${c.item}`} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <span>
              <span className="font-semibold">{nameOf.get(c.player_id)}</span> · {CLAIM_LABELS[c.item]}
              <span className="text-xs text-muted"> · le {fmtDayShort(c.claimed_at)}</span>
            </span>
            <ActionForm action={dismissLicenceClaim}>
              <input type="hidden" name="player_id" value={c.player_id} />
              <input type="hidden" name="item" value={c.item} />
              {teamId && <input type="hidden" name="team_id" value={teamId} />}
              <button className="text-xs underline">Traité</button>
            </ActionForm>
          </li>
        ))}
      </ul>
    </section>
  );
}
