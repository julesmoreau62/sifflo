// Format iCalendar, commun au fichier d'un match et aux abonnements calendrier.

/** Date UTC au format « 20261107T140000Z ». */
export const icsDate = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** Texte d'un champ : antislash, point-virgule, virgule et saut de ligne échappés. */
export const esc = (s: string) => s.replace(/[\\;,]/g, (c) => "\\" + c).replace(/\n/g, "\\n");
