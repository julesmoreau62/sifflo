import { getViewer } from "@/lib/auth";
import { getBenchLive } from "@/lib/bench";
import { BenchPillLink } from "./BenchPillLink";

/** Pastille « retour à la saisie » pendant un direct de mon équipe, sur toutes les pages. */
export async function BenchPill() {
  const live = await getBenchLive(await getViewer());
  if (!live.length) return null;
  return <BenchPillLink matches={live} />;
}
