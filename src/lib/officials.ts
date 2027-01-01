export type OfficialRole = "referee" | "assistant" | "delegate";

export const OFFICIAL_ROLES: OfficialRole[] = ["referee", "assistant", "delegate"];

export const OFFICIAL_LABELS: Record<OfficialRole, string> = {
  referee: "Arbitre bénévole",
  assistant: "Arbitre assistant",
  delegate: "Délégué du club",
};
