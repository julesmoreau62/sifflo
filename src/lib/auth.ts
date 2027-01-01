import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type Profile = {
  id: string;
  first_name: string;
  last_name: string;
  phone: string | null;
  /** Statut dans le club de la requête ; « none » : compte existant, pas encore membre de ce club. */
  status: "pending" | "active" | "rejected" | "none";
  is_admin: boolean;
  /** Rôles de bureau dans le club de la requête (un dirigeant a déjà tous les droits). */
  roles: BureauRole[];
  request_note: string | null;
  notif_matches: boolean;
  notif_news: boolean;
};

export type BureauRole = "tresorier" | "secretaire";

export const BUREAU_LABELS: Record<BureauRole, string> = { tresorier: "Trésorier", secretaire: "Secrétaire" };

export type Viewer = {
  profile: Profile;
  staffTeamIds: string[];
  followedTeamIds: string[];
  /** équipes où j'ai un enfant ou où je joue */
  memberTeamIds: string[];
  /** mes enfants, et moi-même si je suis joueur (my_player_ids dans la base) */
  playerIds: string[];
};

type ViewerRow = {
  profile: Omit<Profile, "status" | "is_admin" | "roles" | "request_note"> | null;
  member: { status: Profile["status"]; is_admin: boolean; roles: string[] | null; request_note: string | null } | null;
  staff: string[];
  follows: string[];
  players: string[];
  member_teams: string[];
};

/**
 * Compte connecté en une requête (fonction my_viewer, migration 0045). Si la base ne la connaît pas
 * encore (code mis en ligne avant la migration), les six lectures d'avant prennent le relais.
 */
async function readViewer(supabase: Awaited<ReturnType<typeof createClient>>, userId: string): Promise<ViewerRow | null> {
  const { data, error } = await supabase.rpc("my_viewer");
  if (!error) return data as ViewerRow | null;

  const [{ data: base }, { data: member }, staff, follows, mine] = await Promise.all([
    supabase
      .from("profiles")
      .select("id, first_name, last_name, phone, notif_matches, notif_news")
      .eq("id", userId)
      .single(),
    supabase.from("club_members").select("status, is_admin, roles, request_note").eq("user_id", userId).maybeSingle(),
    supabase.from("team_staff").select("team_id").eq("user_id", userId),
    supabase.from("team_follows").select("team_id").eq("user_id", userId),
    supabase.rpc("my_player_ids"),
  ]);
  const players = ((mine.data as string[] | null) ?? []).map((r) =>
    typeof r === "string" ? r : (r as { my_player_ids: string }).my_player_ids,
  );
  let memberTeams: string[] = [];
  if (players.length) {
    const { data } = await supabase.from("team_players").select("team_id").in("player_id", players);
    memberTeams = [...new Set((data ?? []).map((r) => r.team_id))];
  }
  return {
    profile: base,
    member: member as ViewerRow["member"],
    staff: (staff.data ?? []).map((r) => r.team_id),
    follows: (follows.data ?? []).map((r) => r.team_id),
    players,
    member_teams: memberTeams,
  };
}

/** Utilisateur connecté (ou null), lu une seule fois par requête. */
export const getViewer = cache(async (): Promise<Viewer | null> => {
  const supabase = await createClient();
  // Vérification locale du jeton (voir src/proxy.ts) : pas d'appel réseau au serveur d'authentification.
  const { data: auth } = await supabase.auth.getClaims();
  const userId = auth?.claims.sub;
  if (!userId) return null;

  // La RLS ne renvoie rien de plus à un compte non validé.
  const row = await readViewer(supabase, userId);
  const base = row?.profile;
  if (!row || !base) return null;
  const member = row.member;
  const profile: Profile = {
    ...base,
    status: member?.status ?? "none",
    is_admin: member?.is_admin ?? false,
    roles: ((member?.roles as BureauRole[] | null) ?? []).filter((r) => r in BUREAU_LABELS),
    request_note: member?.request_note ?? null,
  };

  if (profile.status !== "active") {
    return { profile, staffTeamIds: [], followedTeamIds: [], memberTeamIds: [], playerIds: [] };
  }

  return {
    profile,
    staffTeamIds: row.staff,
    followedTeamIds: row.follows,
    memberTeamIds: [...new Set(row.member_teams)],
    playerIds: row.players,
  };
});

/** « Mes équipes » : celles que j'encadre, où j'ai un enfant / je joue, et que je suis. */
export function myTeamIds(v: Viewer | null) {
  if (!v) return [];
  return [...new Set([...v.staffTeamIds, ...v.memberTeamIds, ...v.followedTeamIds])];
}

export function canManageTeam(v: Viewer | null, teamId: string) {
  return !!v && v.profile.status === "active" && (v.profile.is_admin || v.staffTeamIds.includes(teamId));
}

/** Trésorier ou dirigeant (même règle que is_treasurer() dans la base). */
export function isTreasurer(v: Viewer | null) {
  return !!v && v.profile.status === "active" && (v.profile.is_admin || v.profile.roles.includes("tresorier"));
}

/** Secrétaire ou dirigeant (même règle que is_secretary() dans la base). */
export function isSecretary(v: Viewer | null) {
  return !!v && v.profile.status === "active" && (v.profile.is_admin || v.profile.roles.includes("secretaire"));
}

/** Accès à l'espace « Gérer » : dirigeant, éducateur ou membre du bureau. */
export function hasGestion(v: Viewer | null) {
  return !!v && v.profile.status === "active" && (v.profile.is_admin || v.staffTeamIds.length > 0 || v.profile.roles.length > 0);
}

export async function requireActive() {
  const v = await getViewer();
  if (!v) redirect("/connexion");
  if (v.profile.status !== "active") redirect("/en-attente");
  return v;
}

export async function requireAdmin() {
  const v = await requireActive();
  if (!v.profile.is_admin) redirect("/");
  return v;
}

export async function requireGestion() {
  const v = await requireActive();
  if (!hasGestion(v)) redirect("/");
  return v;
}

/** Bureau : un des rôles demandés (un dirigeant passe toujours). */
export async function requireBureau(...roles: BureauRole[]) {
  const v = await requireActive();
  if (!v.profile.is_admin && !roles.some((r) => v.profile.roles.includes(r))) redirect("/admin");
  return v;
}

export async function requireStaff() {
  const v = await requireActive();
  if (!v.profile.is_admin && v.staffTeamIds.length === 0) redirect("/");
  return v;
}
