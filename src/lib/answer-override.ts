// Parent et joueur (ado avec son compte) répondent tous les deux pour le même joueur : la dernière
// réponse compte. Quand l'un change la réponse de l'autre, celui dont la réponse est remplacée est prévenu.

import { createAdminClient } from "@/lib/supabase/server";
import { pushToUsers } from "@/lib/push";

export { overridesSomeoneElse } from "@/lib/answers";

export async function notifyOverride(opts: {
  clubId: string;
  previousAuthor: string;
  author: string;
  playerId: string;
  response: string;
  title: string;
  url: string;
}) {
  if (!process.env.SUPABASE_SECRET_KEY) return; // environnement sans notifications
  const admin = createAdminClient();
  const { data: p } = await admin.from("players").select("first_name").eq("id", opts.playerId).maybeSingle();
  const who = p?.first_name ?? "le joueur";
  await pushToUsers(opts.clubId, [opts.previousAuthor], {
    title: opts.title,
    body: `${opts.author} a changé la réponse pour ${who} : ${opts.response === "present" ? "présent" : "absent"}.`,
    url: opts.url,
  });
}
