// Réponses aux convocations et aux séances : règles partagées, sans accès aux données.

type Previous = { response: string | null; responded_by: string | null } | null;

/** Vrai si la nouvelle réponse remplace celle d'une autre personne (parent, ado, encadrement) et la change. */
export const overridesSomeoneElse = (prev: Previous, me: string, response: string) =>
  !!prev?.responded_by && prev.responded_by !== me && prev.response !== response && response !== "pending";
