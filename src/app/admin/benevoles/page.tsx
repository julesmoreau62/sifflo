import { requireAdmin } from "@/lib/auth";
import { Header } from "@/components/ui";
import { VolunteerSlots } from "@/components/VolunteerSlots";
import { createSlot } from "@/actions/volunteers";
import { SubmitButton } from "@/components/SubmitButton";

export const metadata = { title: "Bénévoles" };

export default async function Page() {
  const v = await requireAdmin();
  return (
    <main>
      <Header title="Créneaux bénévoles" back="/admin" />
      <div className="space-y-4 p-4">
        <form action={createSlot} className="card space-y-3">
          <h2 className="h2">Nouveaux créneaux</h2>
          <input
            className="input"
            name="titles"
            required
            defaultValue="Buvette, Table de marque"
            placeholder="Postes, séparés par des virgules"
          />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">
              Début
              <input className="input" type="datetime-local" name="starts_at" required />
            </label>
            <label className="text-xs text-muted">
              Fin
              <input className="input" type="time" name="ends_at" />
            </label>
          </div>
          <label className="flex items-center justify-between gap-2 text-sm">
            Personnes par poste
            <input className="input w-20" type="number" name="needed" min={1} max={50} defaultValue={2} />
          </label>
          <input className="input" name="notes" placeholder="Précision (ex. match des Seniors 1)" />
          <SubmitButton className="btn-primary w-full">Créer</SubmitButton>
        </form>
        <VolunteerSlots viewerId={v.profile.id} admin />
      </div>
    </main>
  );
}
