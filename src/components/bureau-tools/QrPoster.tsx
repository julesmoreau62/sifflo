"use client";

import { useMemo } from "react";
import qrcode from "qrcode-generator";
import { Field, PrintBtn, Sheet, useOrigin, useStored, type ToolsClub } from "./shared";

type State = { preset: string; custom: string; title: string; subtitle: string };

/** Le QR code est calculé dans le navigateur : aucune requête, ni chez Sifflo ni chez un service tiers. */
function qrPath(text: string) {
  const qr = qrcode(0, "M");
  // Octets UTF-8 (accents, émojis) plutôt que l'encodage par défaut de la bibliothèque
  qr.addData(String.fromCharCode(...new TextEncoder().encode(text)), "Byte");
  qr.make();
  const n = qr.getModuleCount();
  let d = "";
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`;
  return { n, d };
}

function QrSvg({ text, className }: { text: string; className?: string }) {
  const { n, d } = useMemo(() => qrPath(text), [text]);
  return (
    <svg viewBox={`-4 -4 ${n + 8} ${n + 8}`} className={className} role="img" aria-label={`QR code vers ${text}`} shapeRendering="crispEdges">
      <rect x={-4} y={-4} width={n + 8} height={n + 8} fill="#fff" />
      <path d={d} fill="#000" />
    </svg>
  );
}

/** Affiche A4 avec QR code : inscription, événements, bénévoles, paiement en ligne ou n'importe quel lien. */
export function QrPoster({ club, crest }: { club: ToolsClub; crest: React.ReactNode }) {
  const origin = useOrigin();
  const presets = [
    { id: "inscription", label: "Créer son compte", path: "/inscription", title: "Rejoignez l'appli du club", subtitle: "Matchs, convocations, entraînements : tout sur votre téléphone." },
    { id: "site", label: "Appli du club", path: "", title: `L'appli du ${club.shortName}`, subtitle: "Calendrier, résultats et vie du club." },
    { id: "evenements", label: "Événements", path: "/evenements", title: "Inscrivez-vous en ligne", subtitle: "Loto, stages, repas du club." },
    { id: "benevoles", label: "Bénévoles", path: "/benevoles", title: "Un coup de main ?", subtitle: "Buvette, table de marque : inscrivez-vous en un geste." },
    { id: "partenaires", label: "Partenaires", path: "/partenaires", title: "Nos partenaires", subtitle: "Ils soutiennent le club : soutenez-les !" },
    ...(club.feePaymentUrl ? [{ id: "paiement", label: "Paiement en ligne", path: club.feePaymentUrl, title: "Réglez votre cotisation en ligne", subtitle: "Paiement sécurisé, en plusieurs fois si besoin." }] : []),
    { id: "autre", label: "Autre lien", path: "", title: "", subtitle: "" },
  ];
  const [s, setS] = useStored<State>("affiche", { preset: "inscription", custom: "", title: presets[0].title, subtitle: presets[0].subtitle });
  const p = presets.find((x) => x.id === s.preset) ?? presets[0];
  const url = p.id === "autre" ? s.custom.trim() : p.path.startsWith("http") ? p.path : `${origin}${p.path}`;
  const valid = /^https?:\/\/\S+$/i.test(url);

  const choose = (id: string) => {
    const n = presets.find((x) => x.id === id) ?? presets[0];
    setS((prev) => ({ ...prev, preset: id, title: n.title || prev.title, subtitle: n.subtitle || prev.subtitle }));
  };

  const download = () => {
    const { n, d } = qrPath(url);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 ${n + 8} ${n + 8}" width="${(n + 8) * 10}" height="${(n + 8) * 10}" shape-rendering="crispEdges"><rect x="-4" y="-4" width="${n + 8}" height="${n + 8}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = `qr-${p.id}.svg`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  return (
    <div className="space-y-5">
      <div className="no-print space-y-4">
        <div className="flex flex-wrap gap-2">
          {presets.map((x) => (
            <button key={x.id} type="button" onClick={() => choose(x.id)} className={s.preset === x.id ? "chip pill-on px-3 py-1.5 text-sm" : "chip border border-line px-3 py-1.5 text-sm"}>
              {x.label}
            </button>
          ))}
        </div>
        <div className="card grid gap-4 sm:grid-cols-2">
          {p.id === "autre" && (
            <Field label="Lien (commence par https://)" className="sm:col-span-2">
              <input className="input" type="url" value={s.custom} onChange={(e) => setS((prev) => ({ ...prev, custom: e.target.value }))} placeholder="https://www.helloasso.com/…" />
            </Field>
          )}
          <Field label="Titre de l'affiche">
            <input className="input" value={s.title} onChange={(e) => setS((prev) => ({ ...prev, title: e.target.value }))} maxLength={60} />
          </Field>
          <Field label="Sous-titre">
            <input className="input" value={s.subtitle} onChange={(e) => setS((prev) => ({ ...prev, subtitle: e.target.value }))} maxLength={120} />
          </Field>
        </div>
        <p className="text-sm text-muted">
          Pour inviter les familles d&apos;une équipe précise, copiez le lien d&apos;invitation de <i>Gérer l&apos;équipe</i> dans « Autre lien ». Le QR code est fabriqué sur cet appareil.
        </p>
        <div className="flex flex-wrap gap-2">
          <PrintBtn label="Imprimer l'affiche" />
          {valid && (
            <button type="button" className="btn-ghost" onClick={download}>
              Télécharger le QR code (SVG)
            </button>
          )}
        </div>
      </div>

      <Sheet>
        <div className="qr-poster flex flex-col items-center gap-6 text-center">
          <div className="flex items-center gap-3">
            {crest}
            <p className="font-sport text-2xl font-bold uppercase">{club.name}</p>
          </div>
          <h2 className="font-sport text-4xl leading-tight font-extrabold uppercase sm:text-5xl" style={{ color: "var(--club-readable)" }}>
            {s.title || "Votre titre"}
          </h2>
          {s.subtitle && <p className="max-w-md text-lg">{s.subtitle}</p>}
          {valid ? (
            <QrSvg text={url} className="w-full max-w-[18rem] rounded-xl border-4 p-1 print:max-w-[11cm]" />
          ) : (
            <div className="flex aspect-square w-full max-w-[18rem] items-center justify-center rounded-xl border-2 border-dashed border-line p-6 text-sm text-muted">
              Saisissez un lien qui commence par https://
            </div>
          )}
          <p className="text-sm text-muted">Scannez avec l&apos;appareil photo de votre téléphone</p>
          {valid && <p className="text-xs break-all text-muted">{url.replace(/^https?:\/\//, "")}</p>}
        </div>
      </Sheet>
    </div>
  );
}
