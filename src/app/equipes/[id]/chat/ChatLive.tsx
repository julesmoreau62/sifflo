"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markTeamChatRead } from "@/actions/team-chat";

/** Rafraîchissement du chat toutes les 30 s tant qu'il est à l'écran (pas de temps réel en V1). */
const REFRESH_MS = 30_000;

/**
 * Chat affiché : marqué comme lu (pas lors d'un simple préchargement), descendu au dernier message
 * quand il en arrive un, et relu régulièrement tant que la page est visible.
 */
export function ChatLive({ teamId, last, follow }: { teamId: string; last: string | null; follow: boolean }) {
  const router = useRouter();

  useEffect(() => {
    markTeamChatRead(teamId).catch(() => {});
    if (follow) document.getElementById("chat-fin")?.scrollIntoView({ block: "end" });
  }, [teamId, last, follow]);

  useEffect(() => {
    if (!follow) return;
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const t = window.setInterval(tick, REFRESH_MS);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(t);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, follow]);

  return null;
}
