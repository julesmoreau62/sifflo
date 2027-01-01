import { createClient } from "@/lib/supabase/server";
import { mapsUrl } from "@/components/PartnerCard";
import { PARTNER_LINK_KINDS, type PartnerLinkKind } from "@/lib/partner-stats";

/** Lien de la fiche partenaire : clic compté par la base (partner_link, migration 0052), puis redirection. */
export async function GET(request: Request, { params }: { params: Promise<{ id: string; kind: string }> }) {
  const { id, kind } = await params;
  const back = new URL(`/partenaires/${id}`, request.url);
  if (!/^[0-9a-f-]{36}$/i.test(id) || !PARTNER_LINK_KINDS.includes(kind as PartnerLinkKind)) return Response.redirect(new URL("/partenaires", request.url), 302);
  const supabase = await createClient();
  const { data } = await supabase.rpc("partner_link", { p_partner: id, p_kind: kind });
  let link: string | null = null;
  if (typeof data === "string") link = kind === "plan" ? mapsUrl(data) : /^https?:\/\//i.test(data) ? data : null;
  return new Response(null, { status: 302, headers: { location: link ?? back.toString(), "cache-control": "no-store" } });
}
