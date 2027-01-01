"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { toggleReaction } from "@/actions/reactions";
import { REACTIONS, type Reaction, type ReactionCount } from "@/lib/reactions";
import { buzz } from "@/lib/celebrate";

/**
 * Réactions sous un but du club. Le clic s'affiche tout de suite, la base confirme ensuite.
 * Sans compte validé, on montre les compteurs et un lien vers la connexion.
 */
export function GoalReactions({
  matchId,
  eventId,
  counts,
  canReact,
  alignRight,
}: {
  matchId: string;
  eventId: string;
  counts: ReactionCount[];
  canReact: boolean;
  alignRight: boolean;
}) {
  const [, startTransition] = useTransition();
  const [shown, toggle] = useOptimistic(counts, (state: ReactionCount[], key: Reaction) => {
    const cur = state.find((c) => c.reaction === key);
    if (!cur) return [...state, { reaction: key, total: 1, mine: true }];
    return state.map((c) =>
      c.reaction === key ? { ...c, mine: !c.mine, total: Math.max(0, c.total + (c.mine ? -1 : 1)) } : c,
    );
  });

  const visible = canReact ? REACTIONS : REACTIONS.filter((r) => shown.some((c) => c.reaction === r.key && c.total > 0));
  if (!visible.length && !canReact) return null;

  return (
    <div className={`mt-1 flex flex-wrap items-center gap-1 ${alignRight ? "justify-end" : ""}`}>
      {visible.map((r) => {
        const c = shown.find((x) => x.reaction === r.key);
        const total = c?.total ?? 0;
        const mine = !!c?.mine;
        const cls = `inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs tabular-nums ${
          mine ? "border-accent bg-accent/15 font-semibold" : "border-line"
        }`;
        if (!canReact) {
          return (
            <span key={r.key} className={cls} title={r.label}>
              {r.emoji} {total}
            </span>
          );
        }
        return (
          <button
            key={r.key}
            type="button"
            aria-pressed={mine}
            aria-label={`${r.label}${total ? ` (${total})` : ""}`}
            className={`${cls} reaction active:scale-95`}
            onClick={() =>
              startTransition(async () => {
                if (!mine) buzz(10);
                toggle(r.key);
                const form = new FormData();
                form.set("match_id", matchId);
                form.set("event_id", eventId);
                form.set("reaction", r.key);
                form.set("on", mine ? "0" : "1");
                await toggleReaction(form);
              })
            }
          >
            {/* Réaction ajoutée : l'emoji rebondit et une copie s'envole */}
            <span aria-hidden="true" className="reaction-emoji">{r.emoji}{mine && <span className="reaction-burst">{r.emoji}</span>}</span>
            {total > 0 && <span key={total} className="reaction-count">{total}</span>}
          </button>
        );
      })}
      {!canReact && (
        <Link href="/connexion" className="text-xs text-muted underline">
          Réagir
        </Link>
      )}
    </div>
  );
}
