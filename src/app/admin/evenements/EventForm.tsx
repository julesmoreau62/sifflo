import { saveEvent } from "@/actions/events";
import { isoToParisLocal } from "@/lib/dates";
import { SubmitButton } from "@/components/SubmitButton";

type E = {
  id?: string;
  title?: string;
  description?: string;
  category?: string | null;
  starts_at?: string;
  ends_at?: string | null;
  place?: string | null;
  price?: string | null;
  capacity?: number | null;
  payment_url?: string | null;
  registration_open?: boolean;
};

const CATEGORIES = ["Loto", "Stage", "Repas", "Tournoi", "Vide-grenier", "Soirée", "Assemblée générale", "Autre"];

export function EventForm({ e = {} }: { e?: E }) {
  return (
    <form action={saveEvent} className="card space-y-3">
      {e.id && <input type="hidden" name="id" value={e.id} />}
      <input className="input" name="title" defaultValue={e.title} placeholder="Titre (ex. Loto du club)" required />
      <select className="input" name="category" defaultValue={e.category ?? ""}>
        <option value="">Catégorie</option>
        {CATEGORIES.map((c) => (
          <option key={c}>{c}</option>
        ))}
      </select>
      <div className="grid grid-cols-2 gap-2">
        <label className="text-xs text-muted">
          Début
          <input className="input" type="datetime-local" name="starts_at" defaultValue={e.starts_at ? isoToParisLocal(e.starts_at) : ""} required />
        </label>
        <label className="text-xs text-muted">
          Fin (facultatif)
          <input className="input" type="datetime-local" name="ends_at" defaultValue={e.ends_at ? isoToParisLocal(e.ends_at) : ""} />
        </label>
      </div>
      <input className="input" name="place" defaultValue={e.place ?? ""} placeholder="Lieu (adresse pour l'itinéraire)" />
      <div className="grid grid-cols-2 gap-2">
        <input className="input" name="price" defaultValue={e.price ?? ""} placeholder="Tarif (ex. 5 € le carton)" />
        <input className="input" name="capacity" type="number" min={1} defaultValue={e.capacity ?? ""} placeholder="Places (vide = illimité)" />
      </div>
      <input className="input" name="payment_url" type="url" defaultValue={e.payment_url ?? ""} placeholder="Lien de paiement HelloAsso (facultatif)" />
      <textarea className="input" name="description" rows={5} defaultValue={e.description} placeholder="Description, programme…" />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="registration_open" defaultChecked={e.registration_open ?? true} /> Inscriptions ouvertes
      </label>
      {!e.id && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="notify" /> Prévenir tout le club par notification
        </label>
      )}
      <SubmitButton className="btn-primary w-full">{e.id ? "Enregistrer" : "Créer l'événement"}</SubmitButton>
    </form>
  );
}
