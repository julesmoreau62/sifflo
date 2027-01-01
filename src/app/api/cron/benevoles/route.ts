import { createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";
import { familyOf, shortName } from "@/lib/notify";
import { fmtDay, fmtTime, isoToParisLocal, parisLocalToISO } from "@/lib/dates";
import { fixtureLabel } from "@/lib/matches";
import { OFFICIAL_LABELS, type OfficialRole } from "@/lib/officials";
import { syncAllHelloAsso } from "@/lib/helloasso";
import { recapMessage, mondayOf, type DigestRow } from "@/lib/engagement";
import { seasonStart } from "@/lib/sport-data";

/**
 * Rappel des bénévoles et des officiels du club (arbitre, assistant, délégué), la veille à 18 h (heure de Paris).
 * Appelé chaque jour par la tâche planifiée (worker.ts) avec le secret CRON_SECRET,
 * hors de toute visite : la route ne passe pas par le proxy.
 * Prolonge aussi le calendrier des séances d'entraînement (trois semaines à l'avance)
 * et relance une fois les familles des convoqués sans réponse (matchs du lendemain et du surlendemain).
 * Rappelle aussi aux joueurs du jeu des pronostics les matchs du lendemain qu'ils n'ont pas encore pronostiqués.
 * Relit enfin les paiements HelloAsso, si le club y est relié.
 * Le lundi, envoie le récap de la semaine (points, série, pronos, buts) aux comptes actifs du mois.
 * Efface enfin les messages des chats d'équipe de plus de 12 mois.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new Response("Non autorisé", { status: 401 });
  }

  // Demain, de 00:00 à 24:00 heure de Paris
  const today = isoToParisLocal(new Date().toISOString()).slice(0, 10);
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + 1);
  const tomorrow = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 1);
  const after = d.toISOString().slice(0, 10);
  d.setUTCDate(d.getUTCDate() + 1);
  const afterNext = d.toISOString().slice(0, 10);
  const from = parisLocalToISO(`${tomorrow}T00:00`);
  const to = parisLocalToISO(`${after}T00:00`);

  const admin = createAdminClient();
  const names = await clubNames(admin);
  // Séances des créneaux réguliers (idempotent). Une erreur ici ne bloque pas les rappels.
  const { error: trainingsError } = await admin.rpc("generate_trainings", { p_weeks: 3 });
  if (trainingsError) console.error("Génération des séances :", trainingsError.message);
  const { data: slots, error } = await admin
    .from("volunteer_slots")
    .select("id, club_id, title, starts_at, volunteer_signups(user_id)")
    .gte("starts_at", from)
    .lt("starts_at", to)
    .is("reminded_at", null);
  if (error) return Response.json({ error: error.message }, { status: 500 });

  let sent = 0;
  for (const s of (slots ?? []) as { id: string; club_id: string; title: string; starts_at: string; volunteer_signups: { user_id: string }[] }[]) {
    const users = s.volunteer_signups.map((x) => x.user_id);
    if (users.length) {
      await pushToUsers(s.club_id, users, {
        title: "Rappel bénévole · demain",
        body: `${s.title} à ${fmtTime(s.starts_at)}. Merci pour ton aide !`,
        url: "/benevoles",
      });
      sent += users.length;
    }
    await admin.from("volunteer_slots").update({ reminded_at: new Date().toISOString() }).eq("id", s.id);
  }
  // Officiels des matchs à domicile de demain
  const { data: officials, error: offError } = await admin
    .from("match_officials")
    .select("club_id, match_id, role, user_id, matches!inner(opponent, kickoff, kind, is_home, status, time_tbc, teams(short_name))")
    .is("reminded_at", null)
    .gte("matches.kickoff", from)
    .lt("matches.kickoff", to)
    .eq("matches.status", "scheduled");
  if (offError) return Response.json({ error: offError.message }, { status: 500 });
  for (const o of officials ?? []) {
    const m = o.matches as unknown as {
      opponent: string; kickoff: string; kind: string; is_home: boolean; time_tbc: boolean; teams: { short_name: string } | null;
    };
    const club = names.get(o.club_id);
    if (!club) continue;
    await pushToUsers(o.club_id, [o.user_id], {
      title: `Rappel · ${OFFICIAL_LABELS[o.role as OfficialRole]} demain`,
      body: `${m.teams?.short_name ?? ""} · ${fixtureLabel(m, club)}${m.time_tbc ? " (horaire à confirmer)" : ` à ${fmtTime(m.kickoff)}`}. Merci !`,
      url: `/matchs/${o.match_id}`,
    });
    await admin.from("match_officials").update({ reminded_at: new Date().toISOString() }).eq("match_id", o.match_id).eq("role", o.role);
  }

  // Tours de rôle des matchs de demain (maillots, goûter…) : la famille chargée, une fois par tâche.
  const duties = await remindDuties(admin, names, from, to);

  // Convocations sans réponse : matchs et plateaux de demain et après-demain, une seule relance par convoqué.
  const reminders = await remindConvocations(admin, names, new Date().toISOString(), parisLocalToISO(`${afterNext}T00:00`));

  // Pronostics du lendemain pas encore donnés (joueurs actifs du jeu seulement)
  const predictions = await remindPredictions(admin, from, to);

  // Paiements HelloAsso : relecture du jour, au cas où une notification se serait perdue
  const helloasso = await syncAllHelloAsso(admin);

  // Le lundi : récap de la semaine écoulée
  const recaps = mondayOf(today) === today ? await sendWeeklyRecaps(admin, today) : null;

  // Le lundi : rappel de la mise à jour FFF aux dirigeants, si le club est relié à la FFF
  const fff = mondayOf(today) === today ? await remindFffSync(admin) : null;

  // Chats d'équipe : messages de plus de 12 mois effacés (0053). Sans effet tant que la migration n'est pas appliquée.
  const { data: chatPurged } = await admin.rpc("purge_team_chat");

  return Response.json({
    slots: slots?.length ?? 0,
    sent,
    officials: officials?.length ?? 0,
    duties,
    trainings: !trainingsError,
    convocations: reminders,
    predictions,
    helloasso,
    recaps,
    fff,
    chatPurged: chatPurged ?? null,
  });
}

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Lundi : rappel aux dirigeants des clubs dont une équipe a un code FFF (page /admin/fff),
 * avec le nombre de matchs de la semaine passée encore sans score.
 */
async function remindFffSync(admin: Admin) {
  const { data: clubs } = await admin.from("clubs").select("id").eq("active", true).not("fff_club_url", "is", null);
  const now = Date.now();
  let notified = 0;
  for (const c of clubs ?? []) {
    const { count: teams } = await admin.from("teams").select("id", { count: "exact", head: true }).eq("club_id", c.id).not("fff_code", "is", null);
    if (!teams) continue;
    const [{ count: missing }, { data: leaders }] = await Promise.all([
      admin
        .from("matches")
        .select("id", { count: "exact", head: true })
        .eq("club_id", c.id)
        .eq("status", "scheduled")
        .not("fff_id", "is", null)
        .gte("kickoff", new Date(now - 8 * 86400e3).toISOString())
        .lt("kickoff", new Date(now - 3 * 3600e3).toISOString()),
      admin.from("club_members").select("user_id").eq("club_id", c.id).eq("is_admin", true).eq("status", "active"),
    ]);
    const users = (leaders ?? []).map((l) => l.user_id as string);
    if (!users.length) continue;
    await pushToUsers(c.id, users, {
      title: "Mise à jour FFF de la semaine",
      body: missing
        ? `${missing} score${missing > 1 ? "s" : ""} du week-end à reprendre, plus les horaires et reports : 2 minutes depuis la page FFF du club.`
        : "Horaires, reports et classements : 2 minutes depuis la page FFF du club.",
      url: "/admin/fff",
    });
    notified += users.length;
  }
  return { clubs: clubs?.length ?? 0, notified };
}

/** Noms de tous les clubs : la tâche planifiée tourne hors de toute requête de club. */
async function clubNames(admin: Admin) {
  const { data } = await admin.from("clubs").select("id, name, short_name");
  return new Map((data ?? []).map((c) => [c.id as string, { name: c.name as string, shortName: c.short_name as string }]));
}

/** Rappel des tours de rôle du lendemain à la famille de chaque joueur chargé d'une tâche. */
async function remindDuties(admin: Admin, names: Awaited<ReturnType<typeof clubNames>>, from: string, to: string) {
  const { data, error } = await admin
    .from("match_duties")
    .select("id, club_id, label, player_id, match_id, players(first_name, last_name), matches!inner(opponent, kickoff, kind, is_home, status, teams(short_name))")
    .is("reminded_at", null)
    .not("player_id", "is", null)
    .gte("matches.kickoff", from)
    .lt("matches.kickoff", to)
    .eq("matches.status", "scheduled");
  if (error) {
    console.error("Rappel des tours de rôle :", error.message);
    return { error: error.message };
  }
  for (const d of data ?? []) {
    const m = d.matches as unknown as { opponent: string; kickoff: string; kind: string; is_home: boolean; teams: { short_name: string } | null };
    const club = names.get(d.club_id);
    if (!club) continue;
    await pushToUsers(d.club_id, await familyOf([d.player_id as string]), {
      title: `Rappel · ${d.label} demain`,
      body: `${shortName(d.players as unknown as { first_name: string; last_name: string })} · ${m.teams?.short_name ?? ""} · ${fixtureLabel(m, club)}. Merci !`,
      url: `/matchs/${d.match_id}#tours`,
    });
    await admin.from("match_duties").update({ reminded_at: new Date().toISOString() }).eq("id", d.id);
  }
  return data?.length ?? 0;
}

/** Une notification par compte et par match, qui ne cite que ses enfants (ou lui-même) sans réponse. */
async function remindConvocations(admin: Admin, names: Awaited<ReturnType<typeof clubNames>>, from: string, to: string) {
  const { data: rows, error } = await admin.rpc("convocation_reminders", { p_from: from, p_to: to });
  if (error) {
    console.error("Relance des convocations :", error.message);
    return { error: error.message };
  }
  const list = (rows ?? []) as { club_id: string; user_id: string; match_id: string; player_name: string }[];
  if (!list.length) return { users: 0 };

  const { data: matches } = await admin
    .from("matches")
    .select("id, opponent, kickoff, kind, is_home, time_tbc, teams(short_name)")
    .in("id", [...new Set(list.map((r) => r.match_id))]);
  const byId = new Map((matches ?? []).map((m) => [m.id, m]));

  const groups = new Map<string, { clubId: string; user: string; matchId: string; names: string[] }>();
  for (const r of list) {
    const k = `${r.user_id}|${r.match_id}`;
    const g = groups.get(k) ?? { clubId: r.club_id, user: r.user_id, matchId: r.match_id, names: [] };
    if (!g.names.includes(r.player_name)) g.names.push(r.player_name);
    groups.set(k, g);
  }

  for (const g of groups.values()) {
    const m = byId.get(g.matchId) as
      | { opponent: string; kickoff: string; kind: string; is_home: boolean; time_tbc: boolean; teams: { short_name: string } | null }
      | undefined;
    const club = names.get(g.clubId);
    if (!m || !club) continue;
    const who = g.names.length > 1 ? `${g.names.slice(0, -1).join(", ")} et ${g.names.at(-1)}` : g.names[0];
    const when = `${fmtDay(m.kickoff)}${m.time_tbc ? "" : ` à ${fmtTime(m.kickoff)}`}`;
    await pushToUsers(g.clubId, [g.user], {
      title: `Convocation sans réponse · ${m.teams?.short_name ?? ""}`,
      body: `${who} : ${fixtureLabel(m, club)}, ${when}. Présent ou absent ? Réponds avant le coup d'envoi.`,
      url: `/matchs/${g.matchId}`,
    });
  }
  return { users: new Set(list.map((r) => r.user_id)).size, notifications: groups.size };
}

/**
 * Une notification par compte : « 3 matchs demain à pronostiquer ». Seulement ceux qui ont joué
 * dans les 45 derniers jours (on ne relance pas tout le club), avec les notifications de matchs activées.
 * La tâche tourne une fois par jour : pas besoin de mémoriser l'envoi.
 */
async function remindPredictions(admin: Admin, from: string, to: string) {
  const since = new Date(Date.now() - 45 * 86400e3).toISOString();
  const { data, error } = await admin.rpc("prediction_reminders", { p_from: from, p_to: to, p_active_since: since });
  if (error) {
    console.error("Rappel des pronostics :", error.message);
    return { error: error.message };
  }
  const rows = (data ?? []) as { club_id: string; user_id: string; matches: number }[];
  // Mêmes club et nombre de matchs = même message : un seul envoi groupé
  const groups = new Map<string, { clubId: string; n: number; users: string[] }>();
  for (const r of rows) {
    const k = `${r.club_id}|${r.matches}`;
    const g = groups.get(k) ?? { clubId: r.club_id, n: r.matches, users: [] };
    g.users.push(r.user_id);
    groups.set(k, g);
  }
  for (const g of groups.values()) {
    await pushToUsers(g.clubId, g.users, {
      title: "Pronostics · demain",
      body: g.n > 1 ? `${g.n} matchs du club demain : donne tes scores avant le coup d'envoi !` : "Un match du club demain : donne ton score avant le coup d'envoi !",
      url: "/pronostics",
    }, "matches");
  }
  return { users: rows.length };
}

/**
 * Récap du lundi (migration 0048) : une notification par compte actif dans le mois, seulement s'il y a
 * quelque chose à dire (recapMessage). Mémorisé dans weekly_recaps : jamais deux fois la même semaine.
 */
async function sendWeeklyRecaps(admin: Admin, today: string) {
  const day = 86400e3;
  const weekStart = new Date(new Date(`${today}T12:00:00Z`).getTime() - 7 * day).toISOString().slice(0, 10);
  const from = parisLocalToISO(`${weekStart}T00:00`);
  const to = parisLocalToISO(`${today}T00:00`);
  const { data: clubs } = await admin.from("clubs").select("season");
  const seasons = (clubs ?? []).map((c) => seasonStart(c.season as string)).sort();
  const since = seasons[0] ?? from;

  const rows: (DigestRow & { club_id: string; user_id: string })[] = [];
  for (let start = 0; ; start += 1000) {
    const { data, error } = await admin.rpc("engagement_digest", { p_since: since, p_from: from, p_to: to }).range(start, start + 999);
    if (error) {
      console.error("Récap du lundi :", error.message);
      return { error: error.message };
    }
    rows.push(...((data ?? []) as typeof rows));
    if ((data ?? []).length < 1000) break;
  }
  const { data: done } = await admin.from("weekly_recaps").select("club_id, user_id").eq("week", weekStart);
  const already = new Set((done ?? []).map((r) => `${r.club_id}|${r.user_id}`));

  // Messages identiques dans un même club : un seul envoi groupé
  const groups = new Map<string, { clubId: string; title: string; body: string; users: string[] }>();
  for (const r of rows) {
    if (already.has(`${r.club_id}|${r.user_id}`)) continue;
    const msg = recapMessage(r, today);
    if (!msg) continue;
    const k = `${r.club_id}|${msg.title}|${msg.body}`;
    const g = groups.get(k) ?? { clubId: r.club_id, ...msg, users: [] };
    g.users.push(r.user_id);
    groups.set(k, g);
  }
  let users = 0;
  for (const g of groups.values()) {
    await pushToUsers(g.clubId, g.users, { title: g.title, body: g.body, url: "/niveau" }, "matches");
    const { error } = await admin.from("weekly_recaps").upsert(
      g.users.map((u) => ({ club_id: g.clubId, user_id: u, week: weekStart })),
      { onConflict: "club_id,user_id,week", ignoreDuplicates: true },
    );
    if (error) console.error("Récap du lundi (mémoire) :", error.message);
    users += g.users.length;
  }
  return { users, notifications: groups.size };
}
