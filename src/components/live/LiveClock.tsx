"use client";

import { useEffect, useState } from "react";
import { liveLabel, type LiveState } from "@/lib/live";

/** Minute de jeu qui avance toute seule. */
export function LiveClock({ state, initial }: { state: LiveState; initial: string }) {
  const [label, setLabel] = useState(initial);
  useEffect(() => {
    const tick = () => setLabel(liveLabel(state));
    const id = setInterval(tick, 10_000);
    const raf = requestAnimationFrame(tick);
    return () => {
      clearInterval(id);
      cancelAnimationFrame(raf);
    };
  }, [state]);
  return <span className="tabular-nums">{label}</span>;
}
