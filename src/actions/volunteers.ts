"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireActive, requireAdmin } from "@/lib/auth";
import { parisLocalToISO } from "@/lib/dates";
import { str, check } from "@/lib/form";

const done = () => {
  revalidatePath("/");
  revalidatePath("/benevoles");
  revalidatePath("/admin/benevoles");
};

export async function createSlot(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  const start = str(form, "starts_at");
  const end = str(form, "ends_at"); // heure seule, même jour
  const starts = parisLocalToISO(start);
  const ends = end ? parisLocalToISO(`${start.split("T")[0]}T${end}`) : null;
  // Plusieurs postes d'un coup : « Buvette, Table de marque »
  const titles = str(form, "titles").split(",").map((t) => t.trim()).filter(Boolean);
  const needed = Math.min(50, Math.max(1, Number(form.get("needed") || 1)));
  check(
    (
      await supabase.from("volunteer_slots").insert(
        titles.map((title) => ({ title, starts_at: starts, ends_at: ends, needed, notes: str(form, "notes") || null })),
      )
    ).error,
  );
  done();
}

export async function deleteSlotV(form: FormData) {
  await requireAdmin();
  const supabase = await createClient();
  check((await supabase.from("volunteer_slots").delete().eq("id", str(form, "slot_id"))).error);
  done();
}

export async function signUpSlot(form: FormData) {
  await requireActive();
  const supabase = await createClient();
  const { error } = await supabase.rpc("volunteer_signup", { p_slot: str(form, "slot_id") });
  if (error) throw new Error(error.message);
  done();
}

export async function withdrawSlot(form: FormData) {
  const v = await requireActive();
  const supabase = await createClient();
  const userId = str(form, "user_id") || v.profile.id; // un dirigeant peut retirer quelqu'un
  check((await supabase.from("volunteer_signups").delete().eq("slot_id", str(form, "slot_id")).eq("user_id", userId)).error);
  done();
}
