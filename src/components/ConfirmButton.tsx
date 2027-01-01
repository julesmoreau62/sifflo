"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useFormStatus } from "react-dom";

/** Durée d'appui pour confirmer : assez pour être délibéré, assez court pour ne pas agacer. */
const HOLD_MS = 900;

/**
 * Bouton qui confirme par un appui maintenu (doigt, souris, Entrée ou Espace) au lieu d'une boîte de dialogue :
 * une jauge se remplit sous le doigt et le formulaire part quand elle est pleine ; lâcher avant annule.
 * Un appui bref affiche la question (`message`) avec la consigne « Maintiens pour confirmer ».
 * Grisé pendant l'enregistrement.
 */
export function ConfirmButton({
  message,
  className,
  children,
}: {
  message: string;
  className?: string;
  children: React.ReactNode;
}) {
  const { pending } = useFormStatus();
  const descId = useId();
  const btn = useRef<HTMLButtonElement>(null);
  const timer = useRef<number | null>(null);
  const started = useRef(0);
  const [holding, setHolding] = useState(false);
  const [hint, setHint] = useState(false);

  const clear = () => {
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => clear, []);
  // La consigne s'efface d'elle-même
  useEffect(() => {
    if (!hint) return;
    const t = window.setTimeout(() => setHint(false), 2600);
    return () => window.clearTimeout(t);
  }, [hint]);

  const start = () => {
    if (pending || timer.current) return;
    started.current = Date.now();
    setHolding(true);
    setHint(false);
    timer.current = window.setTimeout(() => {
      timer.current = null;
      setHolding(false);
      navigator.vibrate?.(12);
      btn.current?.form?.requestSubmit();
    }, HOLD_MS);
  };
  const stop = () => {
    if (!timer.current) return;
    clear();
    setHolding(false);
    // Appui trop bref : on explique le geste
    if (Date.now() - started.current < HOLD_MS) setHint(true);
  };

  return (
    <span className="hold" data-holding={holding || undefined} style={{ "--hold": holding ? 1 : 0, "--hold-ms": `${HOLD_MS}ms` } as React.CSSProperties}>
      <button
        ref={btn}
        type="button"
        className={className}
        disabled={pending}
        aria-busy={pending || undefined}
        aria-describedby={descId}
        onPointerDown={(e) => { if (e.button === 0) { e.currentTarget.setPointerCapture?.(e.pointerId); start(); } }}
        onPointerUp={stop}
        onPointerCancel={stop}
        onContextMenu={(e) => e.preventDefault()}
        onKeyDown={(e) => { if ((e.key === "Enter" || e.key === " ") && !e.repeat) { e.preventDefault(); start(); } }}
        onKeyUp={(e) => { if (e.key === "Enter" || e.key === " ") stop(); }}
        onBlur={stop}
      >
        {children}
      </button>
      <span id={descId} className="sr-only">{message} Maintenir appuyé pour confirmer.</span>
      {hint && (
        <span role="status" className="hold-hint">
          {message} <strong className="font-semibold">Maintiens pour confirmer.</strong>
        </span>
      )}
    </span>
  );
}
