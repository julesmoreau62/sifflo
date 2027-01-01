// Service worker : notifications push et ouverture de l'appli sans réseau.
//
// - Fichiers de l'appli (/_next/static, icônes, écusson) : gardés en cache, servis sans réseau.
// - Pages : réseau d'abord ; si le réseau ne répond pas en 4 s ou pas du tout,
//   dernière version enregistrée, sinon la page « Hors connexion ».
// - Les pages enregistrées sont celles du compte connecté : le proxy envoie
//   l'identifiant du compte (en-tête x-sifflo-user) et le cache est vidé
//   dès qu'il change (déconnexion, autre compte).

const STATIC = "static-v1";
const PAGES = "pages-v2";
const META = "meta-v1";
const OFFLINE_URL = "/hors-ligne.html";
const NETWORK_TIMEOUT = 4000; // au-delà, la version enregistrée s'affiche (réseau du stade)
const MAX_PAGES = 40;
// Page ouverte par navigation interne : Next.js n'a reçu que les données de la page, pas la page complète.
// Le service worker la retélécharge pour la garder sans réseau, ce qui double le rendu serveur et les
// requêtes à la base : seulement pour les pages utiles au bord du terrain (OFFLINE_PAGES), au plus toutes
// les 2 h, et jamais quand le téléphone économise ses données. Une ouverture complète (lancement de
// l'appli, rechargement) enregistre toujours la page reçue, sans rien retélécharger.
const REFRESH_AFTER = 2 * 60 * 60 * 1000;
const OFFLINE_PAGES = /^\/($|matchs(\/[^/]+(\/convocation)?)?\/?$|equipes(\/[^/]+)?\/?$|entrainements\/[^/]+\/?$|evenements\/[^/]+\/?$|stade\/?$|club\/?$)/;

/** Réseau lent ou mode « économie de données » : on ne télécharge rien de plus que ce que la page demande. */
function saveData() {
  const c = self.navigator && self.navigator.connection;
  return !!c && (c.saveData === true || /(^|-)2g$/.test(c.effectiveType || ""));
}
const PRECACHE = [OFFLINE_URL, "/manifest.webmanifest"];

// Pages jamais enregistrées (liens à usage unique, fichiers générés, API)
const NO_CACHE = /^\/(auth|api|calendrier|visuels|mot-de-passe-oublie|nouveau-mot-de-passe)(\/|$)/;
const ASSET_IN_HTML = /\/_next\/static\/[^"'\s\\)]+\.(?:js|css|woff2)/g;
const STATIC_PATH = /^\/(_next\/static\/|icons\/|club\/.+\.\w+$)/;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => Promise.all(PRECACHE.map((u) => c.add(new Request(u, { cache: "reload" })).catch(() => {}))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  const keep = [STATIC, PAGES, META];
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !keep.includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// ---------------------------------------------------------------------------
// Compte connecté
// ---------------------------------------------------------------------------

async function currentUser() {
  const res = await (await caches.open(META)).match("/__user");
  return res ? res.text() : null;
}

/** Vide les pages enregistrées si la réponse vient d'un autre compte. */
async function checkUser(res) {
  const user = res.headers.get("x-sifflo-user");
  if (!user) return;
  const known = await currentUser();
  if (known === user) return;
  await caches.delete(PAGES);
  await (await caches.open(META)).put("/__user", new Response(user));
}

async function purgePages() {
  await caches.delete(PAGES);
  await caches.delete(META);
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

const pageKey = (url) => {
  const u = new URL(url);
  u.hash = "";
  return u.href;
};

async function storePage(url, res) {
  if (!res.ok || res.redirected || res.type !== "basic") return;
  if (!(res.headers.get("content-type") || "").includes("text/html")) return;
  if (!res.headers.get("x-sifflo-user")) return; // réponse qui n'est pas passée par le proxy
  const headers = new Headers(res.headers);
  headers.set("x-sw-cached-at", String(Date.now()));
  const html = await res.text();
  const copy = new Response(html, { status: res.status, headers });
  // Sans ses fichiers JS/CSS, la page enregistrée s'afficherait sans pouvoir fonctionner
  await cacheStaticUrls([...new Set(html.match(ASSET_IN_HTML) || [])]);
  const cache = await caches.open(PAGES);
  const key = pageKey(url);
  await cache.delete(key); // remet la page en fin de liste (la plus récente)
  await cache.put(key, copy);
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PAGES)).map((k) => cache.delete(k)));
}

async function cachedPage(url) {
  if (!(await currentUser())) return undefined;
  return (await caches.open(PAGES)).match(pageKey(url));
}

// Dernière page servie depuis le cache : l'appli l'affiche dans son bandeau.
let lastFromCache = null;

function fromCache(url, res) {
  lastFromCache = { url: pageKey(url), cachedAt: Number(res.headers.get("x-sw-cached-at")) || null, at: Date.now() };
  return res;
}

async function handleNavigation(event) {
  const { request } = event;
  const url = request.url;
  const cacheable = !NO_CACHE.test(new URL(url).pathname);

  // La page s'affiche dès que le réseau répond ; l'enregistrement se fait à côté.
  const network = fetch(request).then((res) => {
    const copy = cacheable ? res.clone() : null;
    event.waitUntil(checkUser(res).then(() => copy && storePage(url, copy)).catch(() => {}));
    return res;
  });
  network.catch(() => {});

  const cached = cacheable ? await cachedPage(url) : undefined;
  if (cached) {
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NETWORK_TIMEOUT));
    try {
      const res = await Promise.race([network, timeout]);
      if (res) return res;
    } catch {
      // réseau coupé : version enregistrée
    }
    return fromCache(url, cached);
  }

  try {
    return await network;
  } catch {
    const offline = await caches.match(OFFLINE_URL);
    return offline || new Response("Hors connexion", { status: 503, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
}

// ---------------------------------------------------------------------------
// Fichiers de l'appli
// ---------------------------------------------------------------------------

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const res = await fetch(request);
  if (res.ok && res.type === "basic") cache.put(request, res.clone()).catch(() => {});
  return res;
}

/** Fichiers déjà chargés par la page avant que le service worker ne la contrôle. */
async function cacheStaticUrls(urls) {
  const cache = await caches.open(STATIC);
  await Promise.all(
    urls.map(async (u) => {
      const url = new URL(u, self.location.origin);
      if (url.origin !== self.location.origin || !STATIC_PATH.test(url.pathname)) return;
      if (await cache.match(url.href)) return;
      const res = await fetch(url.href).catch(() => null);
      if (res && res.ok) await cache.put(url.href, res);
    }),
  );
}

/** Page visitée sans rechargement (navigation interne) : copie enregistrée en arrière-plan. */
async function refreshPage(u) {
  const url = new URL(u, self.location.origin);
  if (url.origin !== self.location.origin || NO_CACHE.test(url.pathname)) return;
  if (!OFFLINE_PAGES.test(url.pathname) || saveData()) return;
  const cached = await cachedPage(url.href);
  const age = cached ? Date.now() - Number(cached.headers.get("x-sw-cached-at") || 0) : Infinity;
  if (age < REFRESH_AFTER) return;
  const res = await fetch(url.href, { credentials: "same-origin" }).catch(() => null);
  if (!res) return;
  await checkUser(res);
  await storePage(url.href, res);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(handleNavigation(event));
  } else if (STATIC_PATH.test(url.pathname)) {
    event.respondWith(cacheFirst(request));
  }
  // Le reste (données des pages, actions) passe par le réseau : Next.js le relance au retour de la connexion.
});

self.addEventListener("message", (event) => {
  const data = event.data || {};
  if (data.type === "static") event.waitUntil(cacheStaticUrls(data.urls || []));
  else if (data.type === "visited") event.waitUntil(refreshPage(data.url));
  else if (data.type === "purge") event.waitUntil(purgePages());
  else if (data.type === "status" && event.ports[0]) {
    const hit = lastFromCache && lastFromCache.url === pageKey(data.url) && Date.now() - lastFromCache.at < 60000;
    event.ports[0].postMessage(hit ? { fromCache: true, cachedAt: lastFromCache.cachedAt } : { fromCache: false });
  }
});

// ---------------------------------------------------------------------------
// Notifications
// ---------------------------------------------------------------------------

self.addEventListener("push", (event) => {
  let data = { title: "Notification", body: "", url: "/" };
  try {
    data = { ...data, ...event.data.json() };
  } catch {
    if (event.data) data.body = event.data.text();
  }
  event.waitUntil(
    self.registration.showNotification(data.title, {
      body: data.body,
      icon: "/icone",
      badge: "/icone",
      data: { url: data.url || "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(openFromNotification(url));
});

/**
 * Ouvre la page de la notification dans la fenêtre de l'appli si elle est ouverte, sinon dans une nouvelle.
 * navigate() manque sur certains navigateurs et échoue sur une fenêtre que le service worker ne contrôle
 * pas encore : la page reçoit alors l'adresse et s'y rend elle-même (src/components/RegisterSW.tsx).
 */
async function openFromNotification(url) {
  const list = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const win = list.find((c) => "focus" in c);
  if (!win) return self.clients.openWindow(url);
  try {
    await win.focus();
  } catch {
    // fenêtre déjà au premier plan
  }
  if (typeof win.navigate === "function") {
    try {
      if (await win.navigate(url)) return;
    } catch {
      // fenêtre non contrôlée : on passe par la page
    }
  }
  win.postMessage({ type: "open", url });
}
