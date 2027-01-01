"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireAdmin } from "@/lib/auth";
import { pushToUsers, allActiveUsers } from "@/lib/push";
import { parisLocalToISO, fmtDateTime } from "@/lib/dates";
import { getClub } from "@/lib/club";
import { str, opt, check } from "@/lib/form";

export async function saveEvent(form: FormData) {
  const club = await getClub();
  await requireAdmin();
  const supabase = await createClient();
  const id = str(form, "id");
  const payment = opt(form, "payment_url");
  if (payment && !/^https:\/\//i.test(payment)) throw new Error("Le lien de paiement doit commencer par https://");
  const row = {
    title: str(form, "title"),
    description: str(form, "description"),
    category: opt(form, "category"),
    starts_at: parisLocalToISO(str(form, "starts_at")),
    ends_at: str(form, "ends_at") ? parisLocalToISO(str(form, "ends_at")) : null,
    place: opt(form, "place"),
    price: opt(form, "price"),
    capacity: form.get("capacity") ? Number(form.get("capacity")) : null,
    payment_url: payment,
    registration_open: form.get("registration_open") === "on",
  };
  let eventId = id;
  if (id) {
    check((await supabase.from("club_events").update(row).eq("id", id)).error);
  } else {
    eventId = crypto.randomUUID();
    check((await supabase.from("club_events").insert({ id: eventId, ...row })).error);
    if (form.get("notify") === "on") {
      after(async () => {
        await pushToUsers(club.id, await allActiveUsers(club.id),
          { title: `${club.name} · ${row.title}`, body: `${fmtDateTime(row.starts_at)}${row.place ? ` · ${row.place}` : ""}. Inscriptions ouvertes.`, url: `/evenements/${eventId}` },
          "news",
        );
      });
    }
  }
  revalidatePath("/evenements");
  revalidatePath("/");
  redirect(`/admin/evenements/${eventId}`);
}

export async function deleteClubEvent(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  check((await supabase.from("club_events").delete().eq("id", str(form, "id"))).error);
  revalidatePath("/evenements");
  redirect("/admin/evenements");
}

export async function deleteRegistration(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  check((await supabase.from("event_registrations").delete().eq("id", str(form, "registration_id"))).error);
  revalidatePath(`/admin/evenements/${str(form, "event_id")}`);
}

export type RegState = { error?: string; ok?: boolean; paymentUrl?: string | null } | undefined;

/** Inscription publique, sans compte. La base contrôle la jauge et les dates. */
export async function registerToEvent(_: RegState, form: FormData): Promise<RegState> {
  if (str(form, "website")) return { ok: true }; // champ piège anti-robots
  if (!form.get("consent")) return { error: "Merci d'accepter l'utilisation de tes coordonnées." };
  const supabase = await createClient();
  const eventId = str(form, "event_id");
  const { error } = await supabase.rpc("register_event", {
    p_event: eventId,
    p_name: str(form, "name"),
    p_email: str(form, "email"),
    p_phone: str(form, "phone"),
    p_participants: Number(form.get("participants") || 1),
    p_notes: str(form, "notes"),
  });
  if (error) {
    const msg = error.message.includes("check constraint") ? "Vérifie ton nom et ton e-mail." : error.message;
    return { error: msg };
  }
  const { data: ev } = await supabase.from("club_events").select("payment_url").eq("id", eventId).single();
  revalidatePath(`/evenements/${eventId}`);
  return { ok: true, paymentUrl: ev?.payment_url ?? null };
}
