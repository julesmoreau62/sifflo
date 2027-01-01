import { notFound } from "next/navigation";
import { requireActive } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getClub } from "@/lib/club";
import { Crest } from "@/components/ui";
import { PrintButton } from "@/components/PrintButton";
import { fmtDateOnly, parisToday } from "@/lib/dates";
import { SKILL_GROUPS, skillLevel, ALL_SKILLS } from "@/lib/progression";
import { loadSkills } from "@/lib/progression-data";

export const metadata = { title: "Diplôme de la saison" };

/** Diplôme de fin de saison à imprimer : compétences acquises du carnet. Famille du joueur et encadrement. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  await requireActive();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [club, supabase] = await Promise.all([getClub(), createClient()]);
  const { data } = await supabase.rpc("private_player_card", { p_player: id, p_since: new Date().toISOString() });
  const p = data as { first_name: string; last_name: string; teams: { name: string }[] } | null;
  if (!p) notFound();
  const acquired = (await loadSkills(supabase, [id])).get(id) ?? new Set<string>();
  const done = ALL_SKILLS.filter((s) => acquired.has(s.id));
  const level = skillLevel(done.length);

  return (
    <main className="attestation mx-auto max-w-2xl space-y-6 p-6 sm:p-10">
      <div className="no-print flex justify-end">
        <PrintButton />
      </div>
      <header className="flex flex-col items-center gap-3 text-center">
        <Crest size={88} />
        <p className="font-sport text-xl font-bold uppercase">{club.name}</p>
        <h1 className="font-sport text-4xl font-bold uppercase">Diplôme du footballeur</h1>
        <p className="text-sm text-muted">Saison {club.season}</p>
      </header>

      <p className="text-center text-lg leading-relaxed">
        Décerné à <b className="font-sport text-2xl uppercase">{p.first_name} {p.last_name}</b>
        {p.teams.length > 0 && <> ({p.teams.map((t) => t.name).join(", ")})</>}
        <br />
        {level.label === "En route" ? <>en route vers le <b>bronze</b></> : <>niveau <b>{level.label}</b></>}, pour {done.length} compétence{done.length > 1 ? "s" : ""} acquise{done.length > 1 ? "s" : ""} sur {ALL_SKILLS.length}.
      </p>

      <div className="grid gap-4 sm:grid-cols-3">
        {SKILL_GROUPS.map((g) => (
          <div key={g.title}>
            <div className="mb-1 font-sport text-lg font-bold uppercase">{g.title}</div>
            <ul className="space-y-1 text-sm">
              {g.skills.map((s) => (
                <li key={s.id} className={acquired.has(s.id) ? "" : "text-muted line-through decoration-transparent"}>
                  {acquired.has(s.id) ? "✓" : "○"} {s.label}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>

      <div className="flex justify-between pt-8 text-sm">
        <span>Le {fmtDateOnly(parisToday())}</span>
        <span>L&apos;éducateur : ____________________</span>
      </div>
    </main>
  );
}
