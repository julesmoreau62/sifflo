"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { buzz } from "@/lib/celebrate";

/**
 * Grands moments (niveau atteint, nouveau badge, score exact) : un écran plein qui interrompt le parcours
 * une seule fois, comme les paliers de série. Rien ne s'affiche deux fois : ce qui a été vu est noté
 * dans le téléphone (localStorage). À la première visite, on note sans fêter (pas de fête « rattrapée »).
 */

type Moment = { eyebrow: string; title: string; detail?: string; icon: React.ReactNode; href?: string; hrefLabel?: string };

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* navigation privée */ } };

// Confettis : positions tirées de l'index (pas de hasard au rendu), couleurs du club
const PIECES = Array.from({ length: 30 }, (_, i) => ({
  x: ((i * 37) % 100) - 50,
  delay: (i % 6) * 70,
  spin: ((i * 53) % 360) - 180,
  drift: ((i * 29) % 60) - 30,
  color: ["var(--club-accent)", "var(--club-primary)", "#ffffff", "#f5c542"][i % 4],
  wide: i % 3 === 0,
}));

function Overlay({ moment, onClose }: { moment: Moment; onClose: () => void }) {
  useEffect(() => {
    buzz([20, 60, 30, 60, 50]);
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return createPortal(
    <div className="celebration" role="dialog" aria-modal="true" aria-labelledby="celebration-title" onClick={onClose}>
      <div aria-hidden="true" className="celebration-confetti">
        {PIECES.map((p, i) => (
          <span key={i} style={{ "--x": `${p.x}vw`, "--drift": `${p.drift}vw`, "--spin": `${p.spin}deg`, "--delay": `${p.delay}ms`, background: p.color, width: p.wide ? 12 : 7, height: p.wide ? 6 : 12 } as React.CSSProperties} />
        ))}
      </div>
      <div className="celebration-card" onClick={(e) => e.stopPropagation()}>
        <div className="celebration-badge">
          <span aria-hidden="true" className="celebration-rays" />
          <span className="celebration-icon">{moment.icon}</span>
        </div>
        <p className="eyebrow mt-6 text-white/70">{moment.eyebrow}</p>
        <h2 id="celebration-title" className="mt-2 font-sport text-4xl leading-none font-bold uppercase">{moment.title}</h2>
        {moment.detail && <p className="mt-3 text-sm text-white/80">{moment.detail}</p>}
        <div className="mt-6 grid gap-2">
          {moment.href && <Link href={moment.href} onClick={onClose} className="btn-accent w-full">{moment.hrefLabel ?? "Voir"}</Link>}
          <button type="button" onClick={onClose} className="btn w-full bg-white/10 text-white" autoFocus>Continuer</button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/** Fête affichée une seule fois par téléphone (ex. score exact sur un match). */
export function CelebrateOnce({ id, ...moment }: Moment & { id: string }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const key = `sifflo:fete:${id}`;
    if (read(key)) return;
    // Après l'arrivée de la page : la fête ne masque pas le chargement. Notée « vue » quand elle s'affiche
    const t = setTimeout(() => { write(key, "1"); setShow(true); }, 450);
    return () => clearTimeout(t);
  }, [id]);
  return show ? <Overlay moment={moment} onClose={() => setShow(false)} /> : null;
}

/** Passage de niveau : comparé au dernier niveau vu sur ce téléphone. */
export function LevelWatcher({ userId, index, name, icon, next }: { userId: string; index: number; name: string; icon: string; next: string | null }) {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const key = `sifflo:niveau:${userId}`;
    const seen = read(key);
    // Première visite ou niveau déjà vu : on note sans fêter
    if (seen == null || Number(seen) >= index) { write(key, String(index)); return; }
    const t = setTimeout(() => { write(key, String(index)); setShow(true); }, 650);
    return () => clearTimeout(t);
  }, [userId, index]);
  if (!show) return null;
  return (
    <Overlay
      onClose={() => setShow(false)}
      moment={{
        eyebrow: "Nouveau niveau",
        title: name,
        detail: next ? `Prochain palier : ${next}. Chaque réponse, prono ou coup de main compte.` : "Le plus haut niveau de la saison. Respect.",
        icon: <span className="text-6xl leading-none">{icon}</span>,
        href: "/niveau",
        hrefLabel: "Voir ma progression",
      }}
    />
  );
}

export type BadgeMoment = { key: string; label: string; detail: string; tierName: string; icon: React.ReactNode };

/** Nouveaux badges d'un joueur : le premier jamais vu est fêté, les autres sont notés en même temps. */
export function BadgeWatcher({ playerId, who, badges }: { playerId: string; who: string; badges: BadgeMoment[] }) {
  const [fresh, setFresh] = useState<BadgeMoment[]>([]);
  const keys = badges.map((b) => b.key).join("|");
  useEffect(() => {
    const key = `sifflo:badges:${playerId}`;
    const seenRaw = read(key);
    const seen = new Set((seenRaw ?? "").split("|"));
    const list = badges.filter((b) => !seen.has(b.key));
    if (seenRaw == null || !list.length) { write(key, keys); return; }
    const t = setTimeout(() => { write(key, keys); setFresh(list); }, 650);
    return () => clearTimeout(t);
    // badges suit keys : même liste, même clé
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playerId, keys]);
  const b = fresh[0];
  if (!b) return null;
  return (
    <Overlay
      onClose={() => setFresh([])}
      moment={{
        eyebrow: `Badge ${b.tierName} · ${who}`,
        title: b.label,
        detail: b.detail + (fresh.length > 1 ? ` · et ${fresh.length - 1} autre${fresh.length > 2 ? "s" : ""} badge${fresh.length > 2 ? "s" : ""} !` : ""),
        icon: b.icon,
      }}
    />
  );
}
