/**
 * Les filtres `.in()` voyagent dans l'adresse de la requête, limitée à 16 Ko chez Supabase : au-delà
 * d'environ 350 identifiants, la requête échoue (mesuré le 19 novembre 2026 : 300 passent, 400 non).
 * Pour une liste qui peut grandir avec le club (tous les membres, tous les joueurs), interroger par paquets.
 */
export const IN_BATCH = 150;

/** Découpe une liste en paquets de `size` éléments au plus. */
export function batches<T>(list: T[], size = IN_BATCH): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

type Result<R> = PromiseLike<{ data: R[] | null; error: { message: string } | null }>;

/** Lance la même requête pour chaque paquet d'identifiants et réunit les lignes. Première erreur renvoyée. */
export async function selectIn<T, R>(list: T[], run: (part: T[]) => Result<R>) {
  const results = await Promise.all(batches(list).map((part) => run(part)));
  const error = results.find((r) => r.error)?.error ?? null;
  return { data: results.flatMap((r) => r.data ?? []), error };
}
