/** Réactions possibles sur un but du club (mêmes clés que la contrainte de `goal_reactions`). */
export const REACTIONS = [
  { key: "clap", emoji: "👏", label: "Bravo" },
  { key: "fire", emoji: "🔥", label: "Magnifique" },
  { key: "muscle", emoji: "💪", label: "Allez" },
  { key: "heart", emoji: "❤️", label: "Fier" },
] as const;

export type Reaction = (typeof REACTIONS)[number]["key"];

export type ReactionCount = { reaction: Reaction; total: number; mine: boolean };

export const isClubGoal = (e: { side: string; kind: string }) =>
  e.side === "club" && (e.kind === "goal" || e.kind === "penalty_goal" || e.kind === "own_goal");
