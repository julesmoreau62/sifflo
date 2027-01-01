"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { previewFffSync, applyFffSync, type ApplyResult } from "@/actions/fff";
import { decodeHashPayload } from "@/lib/fff-bookmarklet";
import type { MatchChange, SyncPlan } from "@/lib/fff-sync";
import { FormError, Notice } from "@/components/ui-base";

const KEY = "sifflo_fff_releve";

const fmt = (iso: string) =>
  new Intl.DateTimeFormat("fr-FR", { timeZone: "Europe/Paris", weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
const STATUS = { scheduled: "à venir", postponed: "reporté", cancelled: "annulé", played: "joué" } as const;
const plural = (n: number, one: string, many: string) => `${n} ${n > 1 ? many : one}`;

export function FffSync({ href, clubUrl, teams }: { href: string; clubUrl: string; teams: string[] }) {
  const link = useRef<HTMLAnchorElement>(null);
  const [raw, setRaw] = useState<string | null>(null);
  const [plan, setPlan] = useState<SyncPlan | null>(null);
  const [done, setDone] = useState<ApplyResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  // React refuse les adresses « javascript: » : on la pose nous-mêmes sur le lien.
  useEffect(() => {
    link.current?.setAttribute("href", href);
  }, [href]);

  // Relevé arrivé dans l'ancre (ou gardé pour un rechargement de la page)
  useEffect(() => {
    start(async () => {
      let json: string | null = null;
      try {
        const fromHash = decodeHashPayload(location.hash);
        if (fromHash) {
          json = JSON.stringify(fromHash);
          sessionStorage.setItem(KEY, json);
          history.replaceState(null, "", location.pathname);
        } else json = sessionStorage.getItem(KEY);
      } catch {
        setError("Relevé illisible : refais-le depuis la page FFF du club.");
        return;
      }
      if (!json) return;
      setRaw(json);
      try {
        setPlan(await previewFffSync(json));
      } catch (e) {
        setError((e as Error).message);
      }
    });
  }, []);

  const apply = () =>
    start(async () => {
      if (!raw) return;
      setError(null);
      try {
        setDone(await applyFffSync(raw));
        sessionStorage.removeItem(KEY);
        setPlan(null);
        setRaw(null);
      } catch (e) {
        setError((e as Error).message);
      }
    });

  const forget = () => {
    sessionStorage.removeItem(KEY);
    setPlan(null);
    setRaw(null);
  };

  const copy = async () => {
    await navigator.clipboard.writeText(href);
    setCopied(true);
  };

  if (done) {
    const nothing = !done.added && !done.updated && !done.standings;
    return (
      <div className="space-y-3">
        <Notice>
          {nothing
            ? "Tout était déjà à jour."
            : `Mise à jour faite : ${[
                done.added && plural(done.added, "nouveau match", "nouveaux matchs"),
                done.updated && plural(done.updated, "match modifié", "matchs modifiés"),
                done.standings && plural(done.standings, "classement", "classements"),
              ]
                .filter(Boolean)
                .join(", ")}. Les équipes concernées sont prévenues.`}
        </Notice>
        <button className="btn-ghost w-full" onClick={() => setDone(null)}>
          Retour
        </button>
      </div>
    );
  }

  if (raw) {
    if (!plan) return pending ? <p className="text-sm text-muted">Comparaison avec le calendrier de Sifflo…</p> : <FormError error={error} />;
    return <Preview plan={plan} pending={pending} error={error} onApply={apply} onCancel={forget} />;
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Calendrier, horaires, reports, scores et classements de {teams.length > 1 ? `tes ${teams.length} équipes` : "ton équipe"} ({teams.join(", ")}),
        repris de la FFF en deux minutes. Rien n&apos;est modifié avant que tu valides l&apos;aperçu.
      </p>

      <section className="card space-y-2 py-3">
        <h2 className="font-semibold">1. Installe le bouton (une seule fois)</h2>
        <p className="text-sm text-muted">Sur ordinateur, fais glisser ce bouton dans la barre de favoris de ton navigateur.</p>
        <a
          ref={link}
          className="btn-accent inline-flex cursor-grab"
          onClick={(e) => {
            e.preventDefault();
            alert("Fais glisser ce bouton dans ta barre de favoris, puis clique dessus depuis la page FFF du club.");
          }}
        >
          ⚽ Relevé FFF Sifflo
        </a>
        <details className="text-sm text-muted">
          <summary className="cursor-pointer">Pas de barre de favoris ?</summary>
          <p className="mt-2">
            Ajoute n&apos;importe quelle page en favori, puis modifie ce favori : nomme-le « Relevé FFF Sifflo » et remplace son adresse par le
            code ci-dessous.
          </p>
          <button className="btn-ghost mt-2" onClick={copy}>
            {copied ? "Code copié" : "Copier le code du bouton"}
          </button>
        </details>
      </section>

      <section className="card space-y-2 py-3">
        <h2 className="font-semibold">2. Chaque semaine (le lundi soir, par exemple)</h2>
        <p className="text-sm text-muted">
          Connecte-toi à Sifflo, ouvre la page FFF du club, puis clique sur le favori « Relevé FFF Sifflo ». Une fenêtre parcourt les pages de
          chaque équipe (environ 20 secondes par équipe, laisse-la ouverte), puis Sifflo s&apos;ouvre avec l&apos;aperçu des changements.
        </p>
        <a className="btn-primary inline-flex" href={clubUrl} target="_blank" rel="noopener">
          Ouvrir la page FFF du club
        </a>
      </section>
      <FormError error={error} />
    </div>
  );
}

function Preview({ plan, pending, error, onApply, onCancel }: { plan: SyncPlan; pending: boolean; error: string | null; onApply: () => void; onCancel: () => void }) {
  const added = plan.changes.filter((c) => !c.matchId);
  // Un match reprogrammé (reporté → nouvelle date) n'apparaît qu'une fois, dans « Reports et reprogrammations »
  const time = plan.changes.filter((c) => c.matchId && c.timeChanged && !(c.statusChanged && c.status !== "played"));
  const status = plan.changes.filter((c) => c.matchId && c.statusChanged && c.status !== "played");
  const scores = plan.changes.filter((c) => c.matchId && c.scoreChanged);
  const nothing = !plan.changes.length && !plan.standings.length;
  const read = plan.read.reduce((n, r) => n + r.matches, 0);

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">
        Relevé lu : {plural(read, "match", "matchs")} pour {plural(plan.read.length, "équipe", "équipes")}
        {plan.read.some((r) => !r.matches) && ` (aucun match lu pour ${plan.read.filter((r) => !r.matches).map((r) => r.team).join(", ")})`}.
        {plan.unknown.length > 0 && ` ${plural(plan.unknown.length, "équipe ignorée", "équipes ignorées")} : pas à toi ou inconnue de Sifflo.`}
      </p>

      {nothing ? (
        <Notice>Tout est déjà à jour : rien à changer.</Notice>
      ) : (
        <>
          <Group title="Scores" list={scores} render={(c) => `${c.sf}–${c.sa}${c.before?.status === "played" ? ` (avant : ${c.before.sf}–${c.before.sa})` : ""}`} />
          <Group title="Horaires modifiés" list={time} render={(c) => `${fmt(c.before!.kickoff)} → ${fmt(c.kickoff)}`} />
          <Group
            title="Reports, annulations et reprogrammations"
            list={status}
            render={(c) => (c.status === "scheduled" ? `${STATUS[c.before!.status]} → ${fmt(c.kickoff)}` : `${STATUS[c.before!.status]} → ${STATUS[c.status]}`)}
          />
          <Group title="Nouveaux matchs" list={added} render={(c) => (c.status === "played" ? `${fmt(c.kickoff)} · ${c.sf}–${c.sa}` : `${fmt(c.kickoff)}${c.status !== "scheduled" ? ` · ${STATUS[c.status]}` : ""}`)} />
          {plan.standings.length > 0 && (
            <section className="space-y-1">
              <h2 className="h2">Classements</h2>
              {plan.standings.map((s) => {
                const us = s.rows.find((r) => r.is_club);
                return (
                  <details key={s.teamId} className="text-sm">
                    <summary className="cursor-pointer">
                      <b>{s.team}</b>
                      {us ? ` · ${us.position}e, ${us.points} pts` : ""} · {s.diff.length} ligne{s.diff.length > 1 ? "s" : ""} changée{s.diff.length > 1 ? "s" : ""}
                    </summary>
                    <ul className="mt-1 space-y-0.5 text-xs text-muted">
                      {s.diff.map((d) => (
                        <li key={d}>{d}</li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </section>
          )}
        </>
      )}

      <FormError error={error} />
      <div className="flex gap-2">
        {!nothing && (
          <button className="btn-primary flex-1" disabled={pending} onClick={onApply}>
            {pending ? "Mise à jour…" : "Appliquer ces changements"}
          </button>
        )}
        <button className="btn-ghost flex-1" disabled={pending} onClick={onCancel}>
          {nothing ? "Fermer" : "Annuler"}
        </button>
      </div>
      {!nothing && <p className="text-xs text-muted">Les équipes concernées reçoivent une seule notification pour les matchs à venir, et une par résultat de la semaine.</p>}
    </div>
  );
}

function Group({ title, list, render }: { title: string; list: MatchChange[]; render: (c: MatchChange) => string }) {
  if (!list.length) return null;
  return (
    <section className="space-y-1">
      <h2 className="h2">
        {title} ({list.length})
      </h2>
      <ul className="divide-y divide-line rounded-xl border border-line text-sm">
        {list.map((c) => (
          <li key={c.fffId} className="flex flex-wrap justify-between gap-x-3 px-3 py-1.5">
            <span className="font-semibold">
              {c.team} · {c.isHome ? "reçoit" : "à"} {c.opponent}
            </span>
            <span className="text-muted tabular-nums">{render(c)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
