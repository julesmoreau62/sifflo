import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { Header, Empty } from "@/components/ui";
import { ActionForm } from "@/components/ActionForm";
import { setImageConsent } from "@/actions/consent";
import { fmtDayShort } from "@/lib/dates";
import { isAdult } from "@/lib/player-card";
import { getClub } from "@/lib/club";

export const metadata = { title: "Droit à l'image" };

type Player = {
  id: string;
  first_name: string;
  last_name: string;
  birth_date: string | null;
  user_id: string | null;
  image_consent: boolean;
  image_consent_at: string | null;
};

export default async function Page() {
  const club = await getClub();
  const v = await requireActive();
  const supabase = await createClient();
  const { data: g } = await supabase.from("guardians").select("player_id").eq("user_id", v.profile.id);
  const childIds = (g ?? []).map((r) => r.player_id);
  const { data } = await supabase
    .from("players")
    .select("id, first_name, last_name, birth_date, user_id, image_consent, image_consent_at")
    .or(`user_id.eq.${v.profile.id}${childIds.length ? `,id.in.(${childIds.join(",")})` : ""}`)
    .order("first_name");
  const players = ((data ?? []) as Player[]).filter((p) => p.user_id === v.profile.id || childIds.includes(p.id));

  return (
    <main>
      <Header
        title="Droit à l'image"
        subtitle="Photos et vidéos prises lors des matchs, entraînements et événements du club."
        back="/famille"
      />
      <div className="space-y-4 p-4">
        <section className="card space-y-2 text-sm leading-relaxed">
          <p>
            Le {club.name} publie parfois des photos et vidéos : actualités de l&apos;appli, stories et pages du club sur
            les réseaux sociaux, affiches des événements.
          </p>
          <p>
            <b>Ton accord est indispensable</b> pour qu&apos;un joueur y apparaisse de façon reconnaissable. Sans
            accord, l&apos;encadrement veille à ne pas le montrer. Tu peux changer d&apos;avis à tout moment ici :
            le retrait vaut pour les publications suivantes, et tu peux demander au club de retirer une photo déjà
            publiée.
          </p>
          <p className="text-xs text-muted">Aucune photo n&apos;est vendue ni utilisée à des fins commerciales.</p>
        </section>

        {!players.length && (
          <Empty>Aucun joueur n&apos;est rattaché à ton compte. Un dirigeant fait le lien entre parents et enfants.</Empty>
        )}

        {players.map((p) => {
          const self = p.user_id === v.profile.id;
          const blocked = self && !isAdult(p.birth_date) && !childIds.includes(p.id);
          return (
            <section key={p.id} className="card space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div className="font-semibold">
                  {p.first_name} {p.last_name} {self && <span className="text-muted">(moi)</span>}
                </div>
                <span
                  className={`chip ${
                    p.image_consent
                      ? "bg-emerald-100 text-emerald-800"
                      : p.image_consent_at
                        ? "bg-red-100 text-red-700"
                        : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {p.image_consent ? "Accordé" : p.image_consent_at ? "Refusé" : "À compléter"}
                </span>
              </div>
              {p.image_consent_at && (
                <p className="text-xs text-muted">Dernière réponse le {fmtDayShort(p.image_consent_at)}.</p>
              )}
              {blocked ? (
                <p className="text-sm text-muted">Tu es mineur : c&apos;est ton parent qui répond depuis son compte.</p>
              ) : (
                <ActionForm action={setImageConsent} className="grid grid-cols-2 gap-2">
                  <input type="hidden" name="player_id" value={p.id} />
                  <button
                    name="consent"
                    value="1"
                    className={p.image_consent ? "btn bg-emerald-600 text-white" : "btn-ghost"}
                  >
                    J&apos;accepte
                  </button>
                  <button
                    name="consent"
                    value="0"
                    className={!p.image_consent && p.image_consent_at ? "btn bg-red-600 text-white" : "btn-ghost"}
                  >
                    Je refuse
                  </button>
                </ActionForm>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
