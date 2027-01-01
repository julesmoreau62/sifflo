"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { markMessagesRead } from "@/actions/reads";

/**
 * Accusé de lecture : un message est marqué lu quand il est réellement passé à l'écran
 * (au moins à moitié visible pendant une seconde), pas dès l'ouverture de la page.
 * Les messages concernés portent l'attribut `data-unread-id`.
 */
export function MarkRead({ ids }: { ids: string[] }) {
  const router = useRouter();
  const key = ids.join(",");
  useEffect(() => {
    if (!key) return;
    const wanted = new Set(key.split(","));
    const timers = new Map<string, number>();
    const pending = new Set<string>();
    let flushTimer = 0;
    const flush = () => {
      flushTimer = 0;
      const list = [...pending];
      pending.clear();
      // Pastille « non lus » de la barre du bas à jour
      if (list.length) markMessagesRead(list).then(() => router.refresh(), () => {});
    };
    const seen = (id: string) => {
      if (!wanted.delete(id)) return;
      pending.add(id);
      if (!flushTimer) flushTimer = window.setTimeout(flush, 800);
    };

    // Sans IntersectionObserver (très vieux navigateur) : comportement d'avant, tout est lu
    if (typeof IntersectionObserver === "undefined") {
      wanted.forEach(seen);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.unreadId;
          if (!id) continue;
          if (e.isIntersecting) {
            if (!timers.has(id)) timers.set(id, window.setTimeout(() => { seen(id); observer.unobserve(e.target); }, 1000));
          } else {
            window.clearTimeout(timers.get(id));
            timers.delete(id);
          }
        }
      },
      { threshold: 0.5 },
    );
    document.querySelectorAll<HTMLElement>("[data-unread-id]").forEach((el) => {
      if (wanted.has(el.dataset.unreadId!)) observer.observe(el);
    });
    return () => {
      observer.disconnect();
      timers.forEach((t) => window.clearTimeout(t));
      if (flushTimer) {
        window.clearTimeout(flushTimer);
        flush();
      }
    };
  }, [key, router]);
  return null;
}
