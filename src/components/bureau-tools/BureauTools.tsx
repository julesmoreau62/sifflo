"use client";

import { useSyncExternalStore } from "react";
import { AdminCalendar } from "./AdminCalendar";
import { AgDocuments } from "./AgDocuments";
import { HomeChecklist } from "./HomeChecklist";
import { Memo } from "./Memo";
import { Messages } from "./Messages";
import { Mileage } from "./Mileage";
import { QrPoster } from "./QrPoster";
import { EventBudgetTool, FeeSimulator } from "./Simulators";
import type { ToolsClub } from "./shared";

const TOOLS = [
  { id: "calendrier", label: "Calendrier", desc: "Échéances de la saison" },
  { id: "documents", label: "Documents d'AG", desc: "Convocation, procuration, PV" },
  { id: "kilometres", label: "Frais km", desc: "Note ou abandon de frais" },
  { id: "checklist", label: "Match à domicile", desc: "Checklist du jour J" },
  { id: "affiche", label: "Affiche QR", desc: "Inscriptions, événements" },
  { id: "messages", label: "Messages", desc: "À coller dans WhatsApp" },
  { id: "tarifs", label: "Simulateur de tarifs", desc: "Avant de les enregistrer" },
  { id: "budget", label: "Budget d'événement", desc: "Loto, repas, tournoi" },
  { id: "memo", label: "Aide-mémoire", desc: "Accident, buvette, RGPD" },
] as const;

type ToolId = (typeof TOOLS)[number]["id"];

function subscribe(cb: () => void) {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
}

/**
 * Boîte à outils du bureau. L'outil choisi est dans l'ancre de l'adresse (#documents…) :
 * passer d'un outil à l'autre ne recharge rien et ne demande rien au serveur.
 */
export function BureauTools({ club, crest }: { club: ToolsClub; crest: React.ReactNode }) {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash.slice(1), () => "");
  const current: ToolId = TOOLS.some((t) => t.id === hash) ? (hash as ToolId) : "calendrier";
  const tool = TOOLS.find((t) => t.id === current)!;

  return (
    <div className="space-y-5 lg:grid lg:grid-cols-[15rem_1fr] lg:items-start lg:gap-6 lg:space-y-0">
      <nav aria-label="Outils" className="no-print -mx-4 overflow-x-auto px-4 lg:sticky lg:top-4 lg:mx-0 lg:overflow-visible lg:px-0">
        <ul className="flex gap-2 lg:card lg:flex-col lg:gap-0 lg:divide-y lg:divide-line lg:!py-1">
          {TOOLS.map((t) => (
            <li key={t.id} className="shrink-0">
              <a
                href={`#${t.id}`}
                aria-current={t.id === current ? "page" : undefined}
                className={
                  t.id === current
                    ? "chip pill-on px-3 py-2 text-sm lg:flex lg:w-full lg:flex-col lg:items-start lg:rounded-xl lg:px-3 lg:py-2.5"
                    : "chip border border-line px-3 py-2 text-sm lg:flex lg:w-full lg:flex-col lg:items-start lg:rounded-xl lg:border-0 lg:px-3 lg:py-2.5"
                }
              >
                <span>{t.label}</span>
                <span className="hidden text-xs font-normal opacity-75 lg:block">{t.desc}</span>
              </a>
            </li>
          ))}
        </ul>
      </nav>
      <section aria-labelledby="outil-titre" className="min-w-0">
        <h2 id="outil-titre" className="no-print mb-3 font-sport text-2xl font-bold uppercase">
          {tool.label}
        </h2>
        {current === "calendrier" && <AdminCalendar club={club} />}
        {current === "documents" && <AgDocuments club={club} crest={crest} />}
        {current === "kilometres" && <Mileage club={club} />}
        {current === "checklist" && <HomeChecklist />}
        {current === "affiche" && <QrPoster club={club} crest={crest} />}
        {current === "messages" && <Messages club={club} />}
        {current === "tarifs" && <FeeSimulator />}
        {current === "budget" && <EventBudgetTool />}
        {current === "memo" && <Memo />}
      </section>
    </div>
  );
}
