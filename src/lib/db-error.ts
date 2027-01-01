/** Message lisible pour une erreur de la base : les refus métier (raise exception) sont déjà en français. */
export function dbMessage(error: { code?: string; message: string } | null): string | undefined {
  if (!error) return undefined;
  if (error.code === "P0001") return error.message;
  if (error.code === "42501") return "Action non autorisée.";
  if (error.code === "23505") return "C'est déjà enregistré.";
  if (error.code === "23514") return "Valeur refusée : vérifie le formulaire.";
  console.error(error.code, error.message);
  return "Impossible d'enregistrer. Réessaie dans un instant.";
}
