"use client";

import { useState } from "react";
import { sendClubAnnouncement } from "@/actions/club";
import { SubmitButton } from "@/components/SubmitButton";

const TEMPLATES = [
  { label: "Terrains fermés", title: "Terrains fermés", body: "En raison des conditions météo, tous les entraînements de ce soir sont annulés." },
  { label: "Changement d'horaire", title: "Changement d'horaire", body: "Attention, les horaires du week-end ont changé. Consultez vos matchs dans l'appli." },
  { label: "Loto", title: "Loto du club", body: "Le loto du club aura lieu le … à … à la salle … Venez nombreux !" },
  { label: "Assemblée générale", title: "Assemblée générale", body: "L'assemblée générale du club se tiendra le … à … au club-house." },
  { label: "Licences", title: "Renouvellement des licences", body: "Pensez à compléter votre demande de licence avant le …" },
  { label: "Bénévoles", title: "Appel aux bénévoles", body: "Nous cherchons des bénévoles pour la buvette ce week-end. Contactez un dirigeant." },
];

export function AnnounceForm() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  return (
    <form
      action={sendClubAnnouncement}
      className="space-y-4"
      onSubmit={(e) => {
        if (!confirm("Envoyer cette annonce et une notification à tous les membres ?")) e.preventDefault();
      }}
    >
      <div className="flex flex-wrap gap-2">
        {TEMPLATES.map((t) => (
          <button
            type="button"
            key={t.label}
            className="chip border border-line bg-card px-3 py-1.5 text-sm"
            onClick={() => {
              setTitle(t.title);
              setBody(t.body);
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      <div className="card space-y-3">
        <input className="input" name="title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Titre" required />
        <textarea className="input" name="body" rows={5} value={body} onChange={(e) => setBody(e.target.value)} placeholder="Message" required />
        <SubmitButton className="btn-primary w-full">Envoyer à tout le club</SubmitButton>
      </div>
    </form>
  );
}
