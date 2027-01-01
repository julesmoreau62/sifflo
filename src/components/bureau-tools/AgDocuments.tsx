"use client";

import { DEFAULT_AGENDA, DOCUMENT_KINDS, type DocumentKind } from "@/lib/bureau-tools";
import { Field, PrintBtn, Sheet, useStored, type ToolsClub } from "./shared";

type State = {
  kind: DocumentKind;
  type: "ordinaire" | "extraordinaire";
  date: string;
  time: string;
  place: string;
  agenda: string;
  signer: string;
  signerRole: string;
  volunteer: string;
  mission: string;
  period: string;
};

const INITIAL: State = {
  kind: "convocation",
  type: "ordinaire",
  date: "",
  time: "19:00",
  place: "",
  agenda: DEFAULT_AGENDA,
  signer: "",
  signerRole: "Président",
  volunteer: "",
  mission: "",
  period: "",
};

const blank = "………………………………";

/** Documents d'assemblée générale et attestation de bénévolat, remplis avec la fiche du club et imprimés en PDF. */
export function AgDocuments({ club, crest }: { club: ToolsClub; crest: React.ReactNode }) {
  const [s, setS] = useStored<State>("documents", { ...INITIAL, place: club.stadium });
  const patch = (p: Partial<State>) => setS((prev) => ({ ...prev, ...p }));

  const ag = `assemblée générale ${s.type}`;
  const when = s.date ? new Date(`${s.date}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric" }) : blank;
  const hour = s.time ? s.time.replace(":", " h ") : blank;
  const agenda = s.agenda.split("\n").map((l) => l.trim()).filter(Boolean);
  const isAg = s.kind !== "benevolat";

  return (
    <div className="space-y-5">
      <div className="no-print space-y-4">
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="Document">
          {DOCUMENT_KINDS.map((k) => (
            <button key={k.id} type="button" role="tab" aria-selected={s.kind === k.id} onClick={() => patch({ kind: k.id })} className={s.kind === k.id ? "chip pill-on px-3 py-1.5 text-sm" : "chip border border-line px-3 py-1.5 text-sm"}>
              {k.label}
            </button>
          ))}
        </div>
        <div className="card grid gap-4 sm:grid-cols-2">
          {isAg ? (
            <>
              <Field label="Assemblée">
                <select className="input" value={s.type} onChange={(e) => patch({ type: e.target.value as State["type"] })}>
                  <option value="ordinaire">ordinaire</option>
                  <option value="extraordinaire">extraordinaire</option>
                </select>
              </Field>
              <Field label="Lieu">
                <input className="input" value={s.place} onChange={(e) => patch({ place: e.target.value })} placeholder="Club-house du stade" />
              </Field>
              <Field label="Date">
                <input className="input" type="date" value={s.date} onChange={(e) => patch({ date: e.target.value })} />
              </Field>
              <Field label="Heure">
                <input className="input" type="time" value={s.time} onChange={(e) => patch({ time: e.target.value })} />
              </Field>
              {(s.kind === "convocation" || s.kind === "pv") && (
                <Field label="Ordre du jour (une ligne par point)" className="sm:col-span-2">
                  <textarea className="input min-h-36" value={s.agenda} onChange={(e) => patch({ agenda: e.target.value })} />
                </Field>
              )}
            </>
          ) : (
            <>
              <Field label="Bénévole">
                <input className="input" value={s.volunteer} onChange={(e) => patch({ volunteer: e.target.value })} placeholder="Prénom Nom" />
              </Field>
              <Field label="Période">
                <input className="input" value={s.period} onChange={(e) => patch({ period: e.target.value })} placeholder={`la saison ${club.season}`} />
              </Field>
              <Field label="Missions" className="sm:col-span-2">
                <textarea className="input min-h-24" value={s.mission} onChange={(e) => patch({ mission: e.target.value })} placeholder="Éducateur de l'équipe U11, tenue de la buvette les jours de match…" />
              </Field>
            </>
          )}
          <Field label="Signé par">
            <input className="input" value={s.signer} onChange={(e) => patch({ signer: e.target.value })} placeholder="Prénom Nom" />
          </Field>
          <Field label="Fonction">
            <input className="input" value={s.signerRole} onChange={(e) => patch({ signerRole: e.target.value })} />
          </Field>
        </div>
        <p className="text-sm text-muted">Vérifiez les délais et la majorité prévus par vos statuts. Le brouillon reste sur cet appareil.</p>
        <PrintBtn />
      </div>

      <Sheet>
        <div className="space-y-5 text-sm leading-relaxed">
          <header className="flex items-start gap-4">
            {crest}
            <div>
              <p className="font-sport text-xl font-bold uppercase">{club.name}</p>
              <p className="text-muted">{club.legalForm}</p>
              {club.address && <p className="text-muted">{club.address}</p>}
              {club.rna && <p className="text-muted">RNA {club.rna}</p>}
            </div>
          </header>

          {s.kind === "convocation" && (
            <>
              <h2 className="font-sport text-2xl font-bold uppercase">Convocation à l&apos;{ag}</h2>
              <p>Madame, Monsieur, cher membre,</p>
              <p>
                Vous êtes convoqué(e) à l&apos;{ag} du {club.name}, qui se tiendra le <b>{when}</b> à <b>{hour}</b>, {s.place ? <>à <b>{s.place}</b></> : blank}.
              </p>
              <p className="font-semibold">Ordre du jour :</p>
              <ol className="list-decimal space-y-1 pl-6">
                {agenda.map((a, i) => (
                  <li key={i}>{a}</li>
                ))}
              </ol>
              <p>
                Les candidatures au bureau sont à adresser au secrétariat avant l&apos;assemblée. Si vous ne pouvez pas être présent(e), vous pouvez vous faire représenter par un autre membre au moyen de la procuration jointe.
              </p>
              <Signature s={s} />
            </>
          )}

          {s.kind === "procuration" && (
            <>
              <h2 className="font-sport text-2xl font-bold uppercase">Procuration</h2>
              <p>
                Je soussigné(e) {blank}, membre du {club.name}, donne pouvoir à {blank}, membre de l&apos;association, de me représenter à l&apos;{ag} du <b>{when}</b>, prendre part aux délibérations et voter en mon nom sur l&apos;ensemble des questions inscrites à l&apos;ordre du jour.
              </p>
              <p>Pour un membre mineur : représenté(e) par son représentant légal {blank}.</p>
              <div className="grid grid-cols-2 gap-6 pt-4">
                <div>
                  <p>Fait à {blank}, le {blank}</p>
                  <p className="mt-1 text-muted">Signature précédée de « Bon pour pouvoir »</p>
                  <div className="mt-2 h-16 border-b border-line" />
                </div>
                <div>
                  <p>&nbsp;</p>
                  <p className="mt-1 text-muted">Signature du mandataire</p>
                  <div className="mt-2 h-16 border-b border-line" />
                </div>
              </div>
            </>
          )}

          {s.kind === "emargement" && (
            <>
              <h2 className="font-sport text-2xl font-bold uppercase">Feuille d&apos;émargement</h2>
              <p>
                {ag[0].toUpperCase() + ag.slice(1)} du <b>{when}</b> à {hour}
                {s.place && <>, {s.place}</>}
              </p>
              <table className="w-full border-collapse text-xs">
                <thead>
                  <tr className="text-left">
                    {["Nom et prénom", "Membre / représentant de", "Procuration de", "Signature"].map((h) => (
                      <th key={h} className="border border-line px-2 py-1.5 font-semibold">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: 22 }, (_, i) => (
                    <tr key={i} className="h-9">
                      {[0, 1, 2, 3].map((c) => (
                        <td key={c} className="border border-line" />
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p>Nombre de présents : …… · représentés : …… · total des voix : ……</p>
            </>
          )}

          {s.kind === "pv" && (
            <>
              <h2 className="font-sport text-2xl font-bold uppercase">Procès-verbal de l&apos;{ag}</h2>
              <p>
                Le <b>{when}</b> à {hour}, les membres du {club.name} se sont réunis en {ag}
                {s.place && <>, {s.place}</>}, sur convocation du bureau.
              </p>
              <p>
                Présents : …… · Représentés : …… · L&apos;assemblée est présidée par {s.signer || blank} ({s.signerRole.toLowerCase() || "président"}). Le quorum prévu par les statuts {"est atteint / n'est pas atteint"}.
              </p>
              {agenda.map((a, i) => (
                <div key={i} className="space-y-1">
                  <p className="font-semibold">
                    {i + 1}. {a}
                  </p>
                  <p className="text-muted">Résumé des échanges : ……………………………………………………………………………</p>
                  <p className="text-muted">Vote : pour …… · contre …… · abstention …… → adopté / rejeté</p>
                </div>
              ))}
              <p>L&apos;ordre du jour étant épuisé, la séance est levée à …… h ……</p>
              <div className="grid grid-cols-2 gap-6 pt-4">
                <div>
                  <p>Le président de séance</p>
                  <div className="mt-2 h-16 border-b border-line" />
                </div>
                <div>
                  <p>Le secrétaire de séance</p>
                  <div className="mt-2 h-16 border-b border-line" />
                </div>
              </div>
            </>
          )}

          {s.kind === "benevolat" && (
            <>
              <h2 className="font-sport text-2xl font-bold uppercase">Attestation de bénévolat</h2>
              <p>
                Je soussigné(e) {s.signer || blank}, {s.signerRole.toLowerCase() || "président"} du {club.name}, atteste que <b>{s.volunteer || blank}</b> s&apos;est engagé(e) bénévolement au sein du club pendant{" "}
                {s.period || `la saison ${club.season}`}.
              </p>
              {s.mission && (
                <>
                  <p className="font-semibold">Missions :</p>
                  <p className="whitespace-pre-line">{s.mission}</p>
                </>
              )}
              <p>Cette attestation est délivrée pour servir et valoir ce que de droit.</p>
              <Signature s={s} />
            </>
          )}
        </div>
      </Sheet>
    </div>
  );
}

function Signature({ s }: { s: State }) {
  return (
    <div className="pt-4">
      <p>Fait le {new Date().toLocaleDateString("fr-FR")}</p>
      <p className="mt-1">
        {s.signer || "………………"}, {s.signerRole || "Président"}
      </p>
      <div className="mt-2 h-16 w-56 border-b border-line" />
    </div>
  );
}
