import { getViewer } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { fmtDateTime } from "@/lib/dates";

const cell = (v: unknown) => {
  const s = String(v ?? "");
  // Neutralise les formules (=, +, -, @) à l'ouverture dans un tableur
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function GET(_: Request, ctx: { params: Promise<{ id: string }> }) {
  const v = await getViewer();
  if (!v || v.profile.status !== "active" || !v.profile.is_admin) return new Response("Non autorisé", { status: 403 });
  const { id } = await ctx.params;
  const supabase = await createClient();
  const [{ data: e }, { data: regs }] = await Promise.all([
    supabase.from("club_events").select("title").eq("id", id).maybeSingle(),
    supabase.from("event_registrations").select("*").eq("event_id", id).order("created_at"),
  ]);
  if (!e) return new Response("Introuvable", { status: 404 });

  const lines = [
    ["Nom", "E-mail", "Téléphone", "Participants", "Remarque", "Inscrit le"].map(cell).join(";"),
    ...(regs ?? []).map((r) => [r.name, r.email, r.phone, r.participants, r.notes, fmtDateTime(r.created_at)].map(cell).join(";")),
  ];
  const slug = e.title.normalize("NFD").replace(/[^\w]+/g, "-").toLowerCase();
  // BOM UTF-8 pour qu'Excel affiche bien les accents
  return new Response("﻿" + lines.join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="inscrits-${slug}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
