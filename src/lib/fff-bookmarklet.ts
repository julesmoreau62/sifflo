/**
 * Bouton favori « Relevé FFF » : le dirigeant ou l'éducateur le clique sur la page FFF de son club
 * (epreuves.fff.fr), comme une visite normale. Il ouvre une fenêtre qui parcourt, à rythme humain,
 * le calendrier (septembre → juin) et le classement de chaque équipe, puis ouvre Sifflo
 * (/admin/fff) avec le relevé dans l'ancre de l'adresse : rien ne transite par un serveur tiers,
 * et Sifflo montre l'aperçu avant d'écrire quoi que ce soit (src/lib/fff-sync.ts).
 *
 * Le code est une chaîne (et non une fonction convertie) pour échapper aux transformations du build.
 * Format des lignes : voir src/lib/fff-sync.ts.
 */

const SOURCE = String.raw`(async () => {
  const TEAMS = __TEAMS__, BASE = __BASE__, DEST = __DEST__;
  if (location.hostname !== "epreuves.fff.fr") {
    if (confirm("Ce bouton s'utilise sur le site de la FFF. Ouvrir la page FFF du club ?")) location.href = BASE;
    return;
  }
  if (window.__siffloFff) return;
  window.__siffloFff = true;
  const w = window.open("about:blank", "sifflo_fff", "width=1000,height=760");
  if (!w) { window.__siffloFff = false; alert("Autorise les fenêtres pop-up pour epreuves.fff.fr, puis reclique sur le bouton."); return; }
  const box = document.createElement("div");
  box.style.cssText = "position:fixed;z-index:2147483647;left:16px;right:16px;bottom:16px;max-width:460px;margin:auto;padding:14px 16px;border-radius:14px;background:#111;color:#fff;font:15px/1.4 system-ui,sans-serif;box-shadow:0 8px 30px rgba(0,0,0,.35)";
  document.body.appendChild(box);
  const say = (t) => { box.textContent = "Sifflo · " + t; };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const clean = (t) => (t || "").replace(/\s+/g, " ").trim();
  const open = async (url, ready) => {
    w.location.href = url;
    for (let i = 0; i < 100; i++) {
      await sleep(300);
      if (w.closed) throw new Error("Fenêtre fermée");
      try { const d = w.document; if (d.location.href.startsWith(url) && d.readyState === "complete" && ready(d)) return d; } catch (e) {}
    }
    return null;
  };
  const cal = {}, std = {}, errors = [];
  const MONTH = /(JANVIER|FÉVRIER|MARS|AVRIL|MAI|JUIN|JUILLET|AOÛT|SEPTEMBRE|OCTOBRE|NOVEMBRE|DÉCEMBRE)/i;
  try {
    for (let k = 0; k < TEAMS.length; k++) {
      const [code, name] = TEAMS[k];
      say("équipe " + (k + 1) + "/" + TEAMS.length + " · " + name + " · calendrier…");
      const d = await open(BASE + "/equipe/" + code + "/resultat-calendrier", (d) => d.querySelector("main .prev-button"));
      if (!d) { errors.push(name); continue; }
      const label = () => ((d.querySelector("main .prev-button") || {}).parentElement?.textContent.match(MONTH) || [""])[0].toUpperCase();
      const go = async (btn) => {
        const before = label();
        d.querySelector("main ." + btn)?.click();
        for (let i = 0; i < 40; i++) { await sleep(250); if (label() && label() !== before) break; }
        await sleep(900);
      };
      const read = () => [...d.querySelectorAll("main .info-score")].map((s) => {
        let c = s;
        while (c && !/\d{4} - \d{2}H\d{2}/i.test(c.textContent)) c = c.parentElement;
        const date = c ? clean((c.textContent.match(/(LUN|MAR|MER|JEU|VEN|SAM|DIM)\s+\d{2}\s+\S+\s+\d{4}\s+-\s+\d{2}H\d{2}/i) || [""])[0]) : "";
        const comp = c ? clean(c.querySelector('a[href*="/engagement/"]')?.textContent) : "";
        const side = (cls) => {
          const a = s.querySelector("." + cls + " a.team") || s.querySelector("." + cls);
          return [clean(a?.querySelector(".equipe-name")?.textContent || a?.textContent), (a?.getAttribute?.("href") || "").split("/equipe/")[1]?.split("/")[0] || ""];
        };
        const m = s.querySelector('a[href*="/competition/match/"]');
        const id = m ? (m.getAttribute("href").match(/match\/(\d+)/) || [])[1] || "" : "";
        const score = m ? [...m.querySelectorAll(".digit")].map((x) => x.textContent.trim()).join("-") : "";
        const txt = clean(m ? m.textContent : s.textContent);
        const flag = /report/i.test(txt) ? "R" : /annul/i.test(txt) ? "A" : "";
        return [id, date, comp, ...side("recevant"), ...side("visiteur"), score, flag].map((x) => String(x).replace(/\|/g, " ")).join("|");
      });
      const seen = new Set(), lines = [];
      const add = () => { for (const l of read()) { const id = l.split("|")[0]; if (id && !seen.has(id)) { seen.add(id); lines.push(l); } } };
      for (let i = 0; i < 12 && label() !== "SEPTEMBRE"; i++) await go("prev-button");
      for (let i = 0; i < 10; i++) {
        say("équipe " + (k + 1) + "/" + TEAMS.length + " · " + name + " · " + label().toLowerCase() + "…");
        add();
        if (label() === "JUIN") break;
        await go("next-button");
      }
      cal[code] = lines;
      say("équipe " + (k + 1) + "/" + TEAMS.length + " · " + name + " · classement…");
      const t = await open(BASE + "/equipe/" + code + "/classement", (d) => [...d.querySelectorAll("main table")].some((t) => /Bp\./.test(t.textContent)) || /aucun classement|pas de classement/i.test(d.body.textContent));
      const table = t && [...t.querySelectorAll("main table")].find((x) => /Bp\./.test(x.textContent));
      std[code] = table ? [...table.querySelectorAll("tr")].slice(1)
        .map((tr) => [...tr.querySelectorAll("td")].map((td) => clean(td.textContent)))
        .filter((r) => r.length >= 13)
        .map((r) => [r[0], r[2], r[4], r[5], r[6], r[7], r[10], r[11], r[3]].join("\t")) : [];
    }
  } catch (e) {
    window.__siffloFff = false;
    say("relevé interrompu (" + e.message + "). Reclique sur le bouton pour recommencer.");
    return;
  }
  const json = JSON.stringify({ v: 1, cal, std });
  const bytes = new TextEncoder().encode(json);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 8192) bin += String.fromCharCode(...bytes.subarray(i, i + 8192));
  const b64 = btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  say("relevé terminé" + (errors.length ? " (sans " + errors.join(", ") + ")" : "") + " : la suite se passe dans Sifflo.");
  w.location.href = DEST + "#fff=" + b64;
  w.focus();
  window.__siffloFff = false;
  setTimeout(() => box.remove(), 8000);
})();`;

/** Adresse `javascript:` du bouton favori, propre au club et aux équipes du compte. */
export function bookmarkletHref(opts: { teams: { code: string; name: string }[]; clubUrl: string; dest: string }) {
  const code = SOURCE.replace("__TEAMS__", JSON.stringify(opts.teams.map((t) => [t.code, t.name])))
    .replace("__BASE__", JSON.stringify(opts.clubUrl.replace(/\/+$/, "")))
    .replace("__DEST__", JSON.stringify(opts.dest))
    .replace(/^\s+/gm, "");
  return `javascript:${encodeURIComponent(code)}`;
}

/** Relevé contenu dans l'ancre « #fff=… » (base64url de l'UTF-8 du JSON). */
export function decodeHashPayload(hash: string): unknown {
  const m = hash.match(/[#&]fff=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  const b64 = m[1].replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64 + "=".repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes));
}
