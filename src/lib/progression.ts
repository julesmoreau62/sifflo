// Progression des joueurs (migration 0047) : logique pure, testée dans tests/progression.test.mjs.

/** Carnet de compétences : identifiants stockés dans player_skills.skill (ne pas les renommer). */
export const SKILL_GROUPS: { title: string; skills: { id: string; label: string }[] }[] = [
  {
    title: "Technique",
    skills: [
      { id: "conduite", label: "Conduire le ballon tête levée" },
      { id: "passe", label: "Passe courte précise des deux pieds" },
      { id: "controle", label: "Contrôle orienté" },
      { id: "frappe", label: "Frapper au but, pied d'appui bien placé" },
      { id: "pied-faible", label: "Utiliser son pied faible" },
      { id: "jeu-de-tete", label: "Jeu de tête" },
      { id: "dribble", label: "Éliminer un adversaire en un contre un" },
    ],
  },
  {
    title: "Jeu",
    skills: [
      { id: "demarquage", label: "Se démarquer, appeler le ballon" },
      { id: "replacement", label: "Se replacer à la perte du ballon" },
      { id: "couverture", label: "Couvrir un partenaire" },
      { id: "regles", label: "Connaître les règles du jeu" },
      { id: "poste", label: "Tenir son poste" },
    ],
  },
  {
    title: "Attitude",
    skills: [
      { id: "ponctualite", label: "Ponctuel aux entraînements et aux matchs" },
      { id: "respect", label: "Respect des partenaires, adversaires et arbitres" },
      { id: "encouragement", label: "Encourager ses coéquipiers" },
      { id: "materiel", label: "Prendre soin du matériel" },
    ],
  },
];

export const ALL_SKILLS = SKILL_GROUPS.flatMap((g) => g.skills);
export const SKILL_IDS = new Set(ALL_SKILLS.map((s) => s.id));

/** Postes proposés pour les préférences (trois au plus, dans l'ordre). */
export const POSITIONS = ["Gardien", "Défenseur central", "Latéral", "Milieu défensif", "Milieu", "Milieu offensif", "Ailier", "Attaquant"];

/** Niveau du diplôme de fin de saison d'après la part des compétences acquises. */
export function skillLevel(acquired: number, total = ALL_SKILLS.length) {
  const pct = total ? Math.round((100 * acquired) / total) : 0;
  const label = pct >= 85 ? "Or" : pct >= 60 ? "Argent" : pct >= 30 ? "Bronze" : "En route";
  return { pct, label };
}

export type Checkin = { rating: number; by_staff: boolean; created_at: string };

/** Dernière note d'un objectif et évolution depuis la précédente (points d'étape triés du plus ancien au plus récent). */
export function goalTrend(checkins: Checkin[]) {
  const sorted = [...checkins].sort((a, b) => a.created_at.localeCompare(b.created_at));
  const last = sorted.at(-1) ?? null;
  const prev = sorted.at(-2) ?? null;
  return { last: last?.rating ?? null, delta: last && prev ? last.rating - prev.rating : null, points: sorted.map((c) => c.rating) };
}

export type Feedback = { feeling: number; fatigue: number; pain: boolean; updated_at: string };

/**
 * Tendance des ressentis d'un joueur (les 5 plus récents) pour l'encadrement :
 * moyennes, et alerte si une douleur revient (2 fois sur les 3 derniers matchs) ou si la fatigue reste haute.
 */
export function feedbackSummary(rows: Feedback[]) {
  const recent = [...rows].sort((a, b) => b.updated_at.localeCompare(a.updated_at)).slice(0, 5);
  if (!recent.length) return null;
  const avg = (k: "feeling" | "fatigue") => Math.round((10 * recent.reduce((s, r) => s + r[k], 0)) / recent.length) / 10;
  const last3 = recent.slice(0, 3);
  const alerts: string[] = [];
  if (last3.filter((r) => r.pain).length >= 2) alerts.push("Douleur signalée plusieurs fois");
  else if (recent[0].pain) alerts.push("Douleur au dernier match");
  if (last3.length >= 3 && last3.every((r) => r.fatigue >= 4)) alerts.push("Très fatigué depuis 3 matchs");
  return { count: recent.length, feeling: avg("feeling"), fatigue: avg("fatigue"), alerts };
}

export const FEELINGS = ["", "Difficile", "Bof", "Correct", "Bien", "Super"];
export const FATIGUES = ["", "En forme", "Un peu fatigué", "Fatigué", "Très fatigué", "Épuisé"];
