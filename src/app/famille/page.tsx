import Link from "next/link";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { getFamily, familyTabLabel, type FamilyPlayer } from "@/lib/family";
import { Header, Empty } from "@/components/ui";
import { Icon, type IconName } from "@/components/Icon";
import { PlayerAvatar } from "@/components/PlayerAvatar";
import { ConvocationResponse } from "@/components/HomeActions";
import { ActionForm } from "@/components/ActionForm";
import { claimLicenceItem } from "@/actions/licence-claims";
import { loadDiscipline } from "@/lib/sport-data";
import { loadPlayerNotes, PlayerNotesList } from "@/components/PlayerNotes";
import { CLAIM_LABELS, missingClaimItems, type ClaimItem, type HealthDoc } from "@/lib/licences";
import { fmtEuros } from "@/lib/bureau";
import { fmtDayShort, fmtTime } from "@/lib/dates";
import { isAdult } from "@/lib/player-card";
import { playerPhotoUrl } from "@/lib/player-photo";
import { cachedImage } from "@/lib/images";

export const metadata = { title: "Famille" };

type NextConvocation = {
  convocation_id: string;
  player_id: string;
  response: "pending" | "present" | "absent";
  convocations: { meet_at: string | null; meet_place: string | null; matches: { id: string; kickoff: string; opponent: string; is_home: boolean; teams: { short_name: string } | null } };
};

// « d'Inès », « de Léo »
const of = (name: string) => (/^[aeiouyhàâäéèêëîïôöùûü]/i.test(name) ? `d'${name}` : `de ${name}`);
const teamsOf = (p: FamilyPlayer) => (p.team_players ?? []).map((t) => t.teams).filter((t): t is { id: string; short_name: string } => !!t);

export default async function Page({ searchParams }: { searchParams: Promise<{ enfant?: string }> }) {
  await requireActive();
  const [{ enfant }, family, club, supabase] = await Promise.all([searchParams, getFamily(), getClub(), createClient()]);
  const title = familyTabLabel(family) ?? "Famille";

  if (!family.length)
    return (
      <main>
        <Header title="Famille" subtitle="L'espace de tes enfants au club" />
        <div className="p-4">
          <Empty>Aucun joueur n&apos;est encore rattaché à ton compte. Un dirigeant fait le lien entre parents et enfants après validation.</Empty>
        </div>
      </main>
    );

  const kid = family.find((k) => k.id === enfant) ?? family[0];
  const ids = family.map((k) => k.id);
  const nowIso = new Date().toISOString();

  // Une seule vague : convocations à venir, dossiers et cotisations de tous (pour les pastilles), puis le détail de l'enfant choisi
  const [convRes, dossiers, fees, claimsRes, discipline, notes] = await Promise.all([
    supabase
      .from("convocation_players")
      .select("convocation_id, player_id, response, convocations!inner(meet_at, meet_place, matches!inner(id, kickoff, opponent, is_home, status, teams(short_name)))")
      .in("player_id", ids)
      .eq("convocations.published", true)
      .eq("convocations.matches.status", "scheduled")
      .gte("convocations.matches.kickoff", nowIso),
    Promise.all(ids.map(async (id) => {
      const { data } = await supabase.rpc("family_licence", { p_player: id, p_season: club.season });
      return [id, (data as { licence_ok: boolean; fee_paid: boolean; health: HealthDoc }[] | null)?.[0]] as const;
    })).then((rows) => new Map(rows)),
    Promise.all(ids.map(async (id) => {
      const { data } = await supabase.rpc("fee_certificate", { p_player: id, p_season: club.season });
      const c = (data as { total: number | string; expected: number | string | null }[] | null)?.[0];
      return [id, c ? { total: Number(c.total), expected: c.expected == null ? null : Number(c.expected) } : null] as const;
    })).then((rows) => new Map(rows)),
    supabase.from("licence_claims").select("player_id, item, claimed_at").eq("season", club.season).in("player_id", ids),
    loadDiscipline(supabase, [kid.id]),
    loadPlayerNotes([kid.id]),
  ]);
  const convocations = ((convRes.data ?? []) as unknown as NextConvocation[])
    .filter((c) => c.convocations?.matches)
    .sort((a, b) => Date.parse(a.convocations.matches.kickoff) - Date.parse(b.convocations.matches.kickoff));
  const claimed = new Map(((claimsRes.data ?? []) as { player_id: string; item: string; claimed_at: string }[]).map((c) => [`${c.player_id}|${c.item}`, c.claimed_at]));

  /** Ce qui reste à faire pour un joueur : réponses, droit à l'image, pièces du dossier, cotisation. */
  const todoOf = (p: FamilyPlayer) => {
    const inTeam = teamsOf(p).length > 0;
    const dossier = inTeam ? dossiers.get(p.id) : undefined;
    const missing = dossier ? missingClaimItems(dossier) : [];
    // Un mineur ne donne pas lui-même son droit à l'image : seul le parent y répond
    const consentAsked = !p.self || isAdult(p.birth_date);
    const fee = fees.get(p.id);
    const left = fee?.expected == null ? 0 : Math.max(0, fee.expected - fee.total);
    const pending = convocations.filter((c) => c.player_id === p.id && c.response === "pending");
    // Avancement du dossier de la saison : 3 pièces + le droit à l'image
    const steps = (dossier ? 3 : 0) + (consentAsked ? 1 : 0);
    const done = (dossier ? 3 - missing.length : 0) + (consentAsked && p.image_consent_at ? 1 : 0);
    return { dossier, missing, consentAsked, consentMissing: consentAsked && !p.image_consent_at, fee, left, pending, steps, done, count: pending.length + missing.length + Number(consentAsked && !p.image_consent_at) };
  };

  const t = todoOf(kid);
  const next = convocations.find((c) => c.player_id === kid.id);
  const d = discipline.get(kid.id);
  const warn = !d?.suspended && (d?.yellows ?? 0) >= 2;
  const kidNotes = notes.get(kid.id) ?? [];
  const who = kid.self ? "toi" : kid.first_name;
  const photo = kid.photo_path ? cachedImage(playerPhotoUrl(kid.photo_path)) : null;
  const pct = t.steps ? Math.round((100 * t.done) / t.steps) : 100;

  const shortcuts: { href: string; label: string; icon: IconName; hint: string }[] = [
    { href: `/progression?joueur=${kid.id}`, label: kid.self ? "Ma progression" : "Sa progression", icon: "chart", hint: "Saison, objectifs, ressenti" },
    { href: "/absences", label: "Prévenir d'une absence", icon: "calendar", hint: "Vacances, blessure…" },
    { href: "/echanges", label: "Écrire à l'éducateur", icon: "message", hint: "Échange privé" },
    { href: "/droit-image", label: "Droit à l'image", icon: "image", hint: kid.image_consent_at ? (kid.image_consent ? "Accordé" : "Refusé") : "À donner" },
  ];

  return (
    <main>
      <Header title={title} subtitle={family.some((k) => !k.self) ? "Une fiche par enfant : ce qu'il reste à faire, son prochain match, ses mots de l'éducateur." : `Saison ${club.season}`} />
      <div className="space-y-5 p-4">
        {family.length > 1 && (
          <nav aria-label="Choisir un joueur" className="family-switch">
            {family.map((k) => {
              const n = todoOf(k).count;
              return (
                <Link key={k.id} href={`/famille?enfant=${k.id}`} scroll={false} aria-current={k.id === kid.id ? "page" : undefined} className="family-switch-item">
                  <PlayerAvatar number={k.shirt_number} initial={k.first_name} size={34} />
                  <span>{k.self ? "Moi" : k.first_name}</span>
                  {n > 0 && <span className="family-switch-dot" aria-label={`${n} chose${n > 1 ? "s" : ""} à faire`}>{n}</span>}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Fiche de l'enfant : identité, équipes, avancement du dossier */}
        <section className="family-hero" aria-labelledby="kid-name">
          <div className="flex items-center gap-4">
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element -- photo déjà réduite à l'envoi
              <img src={photo} alt="" width={72} height={72} className="h-[72px] w-[72px] shrink-0 rounded-2xl object-cover ring-2 ring-white/30" />
            ) : (
              <PlayerAvatar number={kid.shirt_number} initial={kid.first_name} size={72} className="family-hero-avatar" />
            )}
            <div className="min-w-0">
              <p className="text-sm text-white/75">{kid.self ? "Mon espace joueur" : `Espace ${of(kid.first_name)}`}</p>
              <h2 id="kid-name" className="font-sport text-3xl leading-none font-bold uppercase">{kid.first_name} {kid.last_name}</h2>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {teamsOf(kid).map((tm) => <Link key={tm.id} href={`/equipes/${tm.id}`} className="chip bg-white/15 text-white">{tm.short_name}</Link>)}
              </div>
            </div>
          </div>
          {t.steps > 0 && (
            <div className="mt-5">
              <div className="flex items-baseline justify-between text-xs text-white/80">
                <span>Dossier de la saison {club.season}</span>
                <span className="font-semibold tabular-nums text-white">{t.done}/{t.steps}</span>
              </div>
              <div className="family-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label="Avancement du dossier">
                <span style={{ width: `${pct}%` }} />
              </div>
            </div>
          )}
        </section>

        {d?.suspended && (
          <p role="alert" className="card border-l-[3px] border-l-red-600 text-sm">
            <b>{kid.self ? "Tu es suspendu" : `${kid.first_name} est suspendu`} pour le prochain match</b> : {d.suspended}.{" "}
            <span className="text-xs text-muted">Indicatif : la sanction officielle est celle du district.</span>
          </p>
        )}
        {warn && (
          <p className="card border-l-[3px] border-l-amber-500 text-sm">
            {d!.yellows} avertissements en trois mois : au prochain, suspension d&apos;un match.
          </p>
        )}

        {/* À faire : la liste se vide au fil des réponses */}
        <section className="card space-y-3" aria-labelledby="todo-title">
          <h2 id="todo-title" className="h2">À faire pour {who}</h2>
          {t.count === 0 && t.left === 0 ? (
            <p className="flex items-center gap-2 text-sm text-emerald-700"><Icon name="check" className="h-5 w-5" /> Rien à faire, tout est à jour. Merci !</p>
          ) : (
            <ul className="rows space-y-3">
              {t.pending.map((c) => (
                <li key={c.convocation_id} className="space-y-2 rounded-xl border border-line p-3">
                  <Link href={`/matchs/${c.convocations.matches.id}#convocation`} className="block text-sm">
                    <span className="eyebrow block text-muted">Convocation à confirmer · {c.convocations.matches.teams?.short_name}</span>
                    <b>{c.convocations.matches.is_home ? "Contre" : "Chez"} {c.convocations.matches.opponent}</b> · {fmtDayShort(c.convocations.matches.kickoff)}
                    {c.convocations.meet_at && <> · RDV {fmtTime(c.convocations.meet_at)}</>}
                  </Link>
                  <ConvocationResponse matchId={c.convocations.matches.id} convocationId={c.convocation_id} playerId={kid.id} />
                </li>
              ))}
              {t.consentMissing && (
                <li className="flex items-center justify-between gap-3 rounded-xl border border-line p-3 text-sm">
                  <span>Droit à l&apos;image : ton accord pour les photos du club</span>
                  <Link href="/droit-image" className="btn-primary shrink-0 px-3 py-2 text-sm">Répondre</Link>
                </li>
              )}
              {t.dossier && (["licence", "sante", "cotisation"] as ClaimItem[]).filter((item) => t.missing.includes(item)).map((item) => {
                const at = claimed.get(`${kid.id}|${item}`);
                return (
                  <li key={item} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
                    <span>{CLAIM_LABELS[item]}</span>
                    {at ? (
                      <span className="text-xs text-muted">Signalé le {fmtDayShort(at)}, en cours de vérification</span>
                    ) : (
                      <ActionForm action={claimLicenceItem}>
                        <input type="hidden" name="player_id" value={kid.id} />
                        <input type="hidden" name="item" value={item} />
                        <button className="btn-ghost px-3 py-2 text-sm">C&apos;est fait</button>
                      </ActionForm>
                    )}
                  </li>
                );
              })}
              {t.left > 0 && (
                <li className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line p-3 text-sm">
                  <span>Cotisation : reste <b>{fmtEuros(t.left)}</b> sur {fmtEuros(t.fee!.expected!)}</span>
                  {club.feePaymentUrl && <a href={club.feePaymentUrl} target="_blank" rel="noopener noreferrer" className="btn-primary px-3 py-2 text-sm">Payer en ligne</a>}
                </li>
              )}
            </ul>
          )}
          {t.dossier && t.missing.length > 0 && (
            <p className="text-xs text-muted">« C&apos;est fait » prévient l&apos;encadrement, qui vérifie puis coche le dossier. La demande de licence se remplit avec le lien reçu de la FFF par e-mail.</p>
          )}
          {(t.fee?.total ?? 0) > 0 && (
            <Link href={`/attestation/${kid.id}`} className="text-link text-sm">Attestation de paiement <Icon name="arrow" className="h-3.5 w-3.5" /></Link>
          )}
        </section>

        {/* Prochain match où il est convoqué, avec sa réponse */}
        <section className="space-y-3" aria-labelledby="next-title">
          <div className="section-heading"><h2 id="next-title">Prochain match</h2><Link href="/matchs" className="text-link">Calendrier <Icon name="arrow" className="h-3.5 w-3.5" /></Link></div>
          {next ? (
            <Link href={`/matchs/${next.convocations.matches.id}`} className="card flex items-center gap-3">
              <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-club/10 text-club"><Icon name="calendar" /></span>
              <span className="min-w-0 flex-1">
                <span className="eyebrow block text-muted">{next.convocations.matches.teams?.short_name} · {next.convocations.matches.is_home ? "À domicile" : "À l'extérieur"}</span>
                <span className="mt-1 block truncate font-bold">{next.convocations.matches.is_home ? "Contre" : "Chez"} {next.convocations.matches.opponent}</span>
                <span className="mt-0.5 block text-sm text-muted first-letter:uppercase">{fmtDayShort(next.convocations.matches.kickoff)}{next.convocations.meet_at ? ` · Rendez-vous ${fmtTime(next.convocations.meet_at)}` : ""}</span>
              </span>
              <span className={`chip shrink-0 ${next.response === "present" ? "bg-green-100 text-green-800" : next.response === "absent" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-800"}`}>
                {next.response === "present" ? "Présent" : next.response === "absent" ? "Absent" : "À confirmer"}
              </span>
            </Link>
          ) : (
            <div className="soft-panel">
              <span aria-hidden="true" className="soft-panel-icon"><Icon name="calendar" /></span>
              <div><p className="font-bold">Pas de convocation pour l&apos;instant</p><p className="mt-0.5 text-sm text-muted">Tu seras prévenu dès que l&apos;éducateur publie la prochaine.</p></div>
            </div>
          )}
        </section>

        {kidNotes.length > 0 && (
          <section className="card space-y-2" aria-labelledby="notes-title">
            <h2 id="notes-title" className="h2">Les mots de l&apos;éducateur</h2>
            <PlayerNotesList notes={kidNotes} />
          </section>
        )}

        <section aria-label="Raccourcis" className="club-tiles">
          {shortcuts.map((s) => (
            <Link key={s.label} href={s.href} className="club-tile">
              <span aria-hidden="true" className="club-tile-icon"><Icon name={s.icon} /></span>
              <small>{s.hint}</small>
              <strong>{s.label}</strong>
            </Link>
          ))}
        </section>

        <p className="text-center text-xs text-muted">
          Visible seulement par {kid.self ? "toi" : `${kid.first_name}, ses parents`} et l&apos;encadrement. Un dirigeant gère les rattachements.
          {" "}<Link href="/profil#agenda" className="underline underline-offset-4">Mon agenda familial</Link>
        </p>
      </div>
    </main>
  );
}
