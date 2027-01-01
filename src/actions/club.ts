"use server";

import { revalidatePath } from "next/cache";
import { forgetShared } from "@/lib/public-cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireActive, requireAdmin, requireStaff, canManageTeam } from "@/lib/auth";
import { pushToUsers, teamAudience, allActiveUsers } from "@/lib/push";
import { fmtDateTime } from "@/lib/dates";
import { getClub } from "@/lib/club";
import { str, check } from "@/lib/form";

// ---------- Suivre une équipe ----------

export async function toggleFollow(form: FormData) {
  const v = await requireActive();
  const supabase = await createClient();
  const teamId = str(form, "team_id");
  if (v.followedTeamIds.includes(teamId)) {
    check((await supabase.from("team_follows").delete().eq("user_id", v.profile.id).eq("team_id", teamId)).error);
  } else {
    check((await supabase.from("team_follows").insert({ user_id: v.profile.id, team_id: teamId })).error);
  }
  revalidatePath(`/equipes/${teamId}`);
  revalidatePath("/");
}

// ---------- Entraînements ----------

export async function setTrainingCancelled(form: FormData) {
  const club = await getClub();
  const v = await requireStaff();
  const supabase = await createClient();
  const id = str(form, "training_id");
  const cancelled = str(form, "cancelled") === "1";
  const { data: t } = await supabase.from("trainings").select("team_id, starts_at, teams(short_name)").eq("id", id).single();
  if (!t || !canManageTeam(v, t.team_id)) throw new Error("Non autorisé");
  const reason = str(form, "reason") || null;
  check((await supabase.from("trainings").update({ cancelled, cancel_reason: cancelled ? reason : null }).eq("id", id)).error);

  const short = (t.teams as unknown as { short_name: string } | null)?.short_name ?? "";
  after(async () => {
    const ids = await teamAudience(t.team_id, "all", false);
    await pushToUsers(club.id, ids, {
      title: cancelled ? `Entraînement annulé · ${short}` : `Entraînement maintenu · ${short}`,
      body: `${fmtDateTime(t.starts_at)}${cancelled && reason ? ` · ${reason}` : ""}`,
      url: `/equipes/${t.team_id}`,
    });
  });
  revalidatePath(`/equipes/${t.team_id}`);
}

// ---------- Messages ----------

export async function sendTeamMessage(form: FormData) {
  const club = await getClub();
  const v = await requireStaff();
  const teamId = str(form, "team_id");
  if (!canManageTeam(v, teamId)) throw new Error("Non autorisé");
  const audience = (str(form, "audience") || "all") as "all" | "parents" | "players";
  const title = str(form, "title");
  const body = str(form, "body");
  const supabase = await createClient();
  check((await supabase.from("messages").insert({ team_id: teamId, audience, title, body, author_id: v.profile.id })).error);
  const { data: team } = await supabase.from("teams").select("short_name").eq("id", teamId).single();

  after(async () => {
    const ids = (await teamAudience(teamId, audience, false)).filter((id) => id !== v.profile.id);
    await pushToUsers(club.id, ids, { title: `${team?.short_name ?? ""} · ${title}`, body: body.slice(0, 140), url: "/messages" });
  });
  revalidatePath(`/equipes/${teamId}`);
  revalidatePath("/messages");
}

export async function sendClubAnnouncement(form: FormData) {
  const club = await getClub();
  const v = await requireAdmin();
  const title = str(form, "title");
  const body = str(form, "body");
  const supabase = await createClient();
  check((await supabase.from("messages").insert({ team_id: null, audience: "all", title, body, author_id: v.profile.id })).error);
  after(async () => {
    await pushToUsers(club.id, await allActiveUsers(club.id), { title: `${club.name} · ${title}`, body: body.slice(0, 140), url: "/messages" });
  });
  revalidatePath("/messages");
  redirect("/messages");
}

export async function deleteMessage(form: FormData) {
  await requireActive();
  const supabase = await createClient();
  check((await supabase.from("messages").delete().eq("id", str(form, "id"))).error);
  revalidatePath("/messages");
}

// ---------- Actualités ----------

export async function saveNews(form: FormData) {
  const club = await getClub();
  const v = await requireAdmin();
  const supabase = await createClient();
  const id = str(form, "id");
  const newsId = id || crypto.randomUUID();
  const row: { title: string; body: string; category: string | null; important: boolean; featured_at: string | null; image_url?: string | null } = {
    title: str(form, "title"),
    body: str(form, "body"),
    category: str(form, "category") || null,
    important: form.get("important") === "on",
    featured_at: form.get("featured") === "on" ? new Date().toISOString() : null,
  };
  if (form.get("remove_image") === "on") row.image_url = null;
  const photo = form.get("photo");
  let uploadedPath: string | null = null;
  if (photo instanceof File && photo.size > 0) {
    const formats: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
    const extension = formats[photo.type];
    if (!extension) throw new Error("Photo au format JPEG, PNG ou WebP uniquement");
    if (photo.size > 2 * 1024 * 1024) throw new Error("Photo trop lourde (2 Mo maximum)");
    uploadedPath = `${club.id}/${newsId}/${crypto.randomUUID()}.${extension}`;
    check((await supabase.storage.from("news").upload(uploadedPath, photo, { contentType: photo.type, cacheControl: "31536000" })).error);
    row.image_url = supabase.storage.from("news").getPublicUrl(uploadedPath).data.publicUrl;
  }
  const { data: previous } = id ? await supabase.from("news").select("image_url").eq("id", id).maybeSingle() : { data: null };
  const result = id
    ? await supabase.from("news").update(row).eq("id", id)
    : await supabase.from("news").insert({ id: newsId, ...row, author_id: v.profile.id });
  if (result.error) {
    if (uploadedPath) await supabase.storage.from("news").remove([uploadedPath]);
    check(result.error);
  }
  if (previous?.image_url && row.image_url !== undefined && row.image_url !== previous.image_url) {
    const prefix = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/news/`;
    if (previous.image_url.startsWith(prefix)) await supabase.storage.from("news").remove([previous.image_url.slice(prefix.length)]);
  }
  if (!id && row.important) {
    after(async () => {
      await pushToUsers(club.id, await allActiveUsers(club.id), { title: `${club.name} · ${row.title}`, body: row.body.slice(0, 140), url: `/actus/${newsId}` }, "news");
    });
  }
  await forgetShared("actus", `actus/${newsId}`); // cache partagé 60 s (src/lib/public-cache.ts)
  revalidatePath("/actus");
  revalidatePath("/");
  revalidatePath(`/actus/${newsId}`);
  redirect(`/actus/${newsId}`);
}

export async function deleteNews(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const id = str(form, "id");
  check((await supabase.from("news").delete().eq("id", id)).error);
  const folder = `${(await getClub()).id}/${id}`;
  const { data: files } = await supabase.storage.from("news").list(folder);
  if (files?.length) await supabase.storage.from("news").remove(files.map((file) => `${folder}/${file.name}`));
  await forgetShared("actus", `actus/${id}`); // cache partagé 60 s (src/lib/public-cache.ts)
  revalidatePath("/actus");
  revalidatePath(`/actus/${id}`);
  revalidatePath("/");
  redirect("/actus");
}

// ---------- Profil ----------

/** Préférences de notifications (Profil › Notifications), séparées des informations personnelles. */
export async function updateNotifications(form: FormData) {
  const v = await requireActive();
  const supabase = await createClient();
  check(
    (
      await supabase
        .from("profiles")
        .update({ notif_matches: form.get("notif_matches") === "on", notif_news: form.get("notif_news") === "on" })
        .eq("id", v.profile.id)
    ).error,
  );
  revalidatePath("/profil");
}

export async function updateProfile(form: FormData) {
  const v = await requireActive();
  const supabase = await createClient();
  check(
    (
      await supabase
        .from("profiles")
        .update({
          first_name: str(form, "first_name"),
          last_name: str(form, "last_name"),
          phone: str(form, "phone") || null,
        })
        .eq("id", v.profile.id)
    ).error,
  );
  revalidatePath("/profil");
}
