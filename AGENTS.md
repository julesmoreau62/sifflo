# Sifflo · consignes pour les agents

Sifflo : appli PWA pour un club de foot amateur, installée par le club pour lui-même. Next.js 16 + Supabase.

**Si la personne veut installer ou mettre en ligne l'appli de son club, suivre [GUIDE-IA.md](GUIDE-IA.md).** La suite concerne les modifications du code. Lire `README.md` (fonctionnalités, architecture) avant de modifier.

## Langue

- Interface, messages d'erreur, notifications, commentaires et messages de commit : **en français**.
- Routes en français (`/matchs`, `/equipes`, `/evenements`, `/benevoles`…).
- **Tutoiement partout** dans l'appli (écrans, erreurs, notifications, espace Gérer). Restent au « vous » : pages légales, attestation de paiement, bilan partenaire, documents imprimés de la boîte à outils, et les modèles de textes que les dirigeants envoient (annonces, sondages, partage du lien d'invitation).

## Commandes

```bash
npm run dev        # serveur local (http://localhost:3000)
npx tsc --noEmit   # types
npx eslint src     # lint
npm run test:db    # environ 900 tests des règles d'accès (PGlite, sans réseau)
npm run test:sport # logique pure : tout le dossier tests/ (temps de jeu, suspensions, tableau de bord, accueil…)
npx next build     # build de production (écrase .next : arrêter `npm run dev` avant)
npm run preview    # build Cloudflare + worker local (http://localhost:8787), écrase aussi .next
npm run deploy     # build + mise en ligne sur Cloudflare Workers
```

Avant de considérer une tâche finie : types, lint et `test:db` doivent passer.

## Règles du projet

- **Une installation = un club**, l'unique ligne de la table `clubs`. La base garde pourtant le cloisonnement par `club_id` d'une ancienne version à plusieurs clubs, et ses règles d'accès en dépendent : ne pas le retirer. Toute nouvelle table porte `club_id` (`default current_club_id()`), une politique restrictive `club_scope` et des clés étrangères composites `(club_id, x)` : `test:db` échoue sinon. L'appli envoie le club (`getClub()`) dans l'en-tête `x-club-id`. L'en-tête n'accorde aucun droit, il choisit le club où ceux du compte sont évalués. Une fonction `security definer` contourne la RLS : elle doit filtrer par club elle-même, et se tester dans `rls.test.mjs`. Statut, rôle de dirigeant et rôles de bureau (`roles` : trésorier, secrétaire ; `is_treasurer()`, `is_secretary()`, `isTreasurer`/`isSecretary` côté app) sont dans `club_members`, jamais dans `profiles`. Les actions sensibles s'inscrivent dans `audit_log` par des déclencheurs : toute nouvelle action sensible y ajoute le sien.
- **La sécurité est dans la base.** Toute nouvelle table a la RLS activée et des politiques. Les accès sensibles passent par des fonctions `security definer` avec `set search_path = public`. Ne jamais contourner la RLS côté app pour « simplifier ».
- **Mineurs** : ne jamais exposer `players.birth_date` ni le nom complet d'un mineur hors encadrement. Réutiliser `team_roster`, `match_timeline`, `motm_candidates` (noms abrégés).
- **Client admin** (`createAdminClient`, clé secrète) : réservé à l'envoi des notifications, à la tâche planifiée, à la suppression de compte, et à la synchronisation HelloAsso (`src/lib/helloasso.ts`, seule à lire la clé secrète du club). Jamais dans un composant client. Il contourne le cloisonnement : toujours filtrer par club ou par identifiant.
- **Migrations** : une nouvelle migration = un nouveau fichier `supabase/migrations/000N_nom.sql` (ne pas modifier les anciennes, déjà appliquées en production), puis ajouter le fichier et des tests dans `supabase/tests/rls.test.mjs`. Les fichiers qui touchent `storage.*` ne sont pas chargés par PGlite.
- **Dates** : stockées en UTC (`timestamptz`), saisies et affichées en heure de Paris via `src/lib/dates.ts` (`parisLocalToISO`, `isoToParisLocal`, `fmt*`). Ne pas utiliser `new Date(string local)` côté serveur.
- **Écritures** : Server Actions dans `src/actions/`, qui commencent par `requireActive/requireStaff/requireAdmin` (ou `requireBureau`/`requireGestion` pour le bureau) puis `canManageTeam` si besoin, et finissent par `revalidatePath`. Lecture des champs et erreurs de la base : `src/lib/form.ts` (`str`, `opt`, `check`), ne pas les recopier.
- **Majorité** : `isAdult` (`src/lib/player-card.ts`), même règle que `is_minor()` dans la base. Pas d'autre calcul d'âge.
- **Notifications** : passer par `pushToUsers(club.id, …)` / `notifyTeamAndFollowers`, jamais d'envoi bloquant (elles tournent dans `after()`).
- **Personnalisation du club** : uniquement la table `clubs`, lue par `getClub()` (`src/lib/club.ts`, composants serveur seulement ; les composants navigateur reçoivent le nom en propriété et importent `ui-base`). Pas de nom de club en dur.
- **Stockage** : chemins `<club_id>/…` pour `news` et `partners` (les règles lisent le club dans le chemin).
- **Création du club** : `scripts/creer-club.mjs`, une fois par installation. Adresse de l'appli : `NEXT_PUBLIC_SITE_URL`, lue par `siteUrl()` (`src/lib/site-url.ts`).
- **Rendu** : `cacheComponents` est volontairement désactivé (`next.config.ts`) ; ne pas le réactiver sans revoir toutes les pages (session lue partout).
- **Images Satori** (`src/lib/story.tsx`, `src/app/visuels/`) : chaque `div` à plusieurs enfants doit avoir `display: flex` ; regrouper les morceaux de texte dans une seule chaîne. Police Barlow Condensed (600 et 800) lue dans `public/fonts/` ; cadre, palette et étiquettes communs dans `story.tsx` (`Frame`, `palette`, `Tag`, `clip`).
- **Hébergement Cloudflare** (OpenNext, `wrangler.jsonc`, `worker.ts`) : pas de disque à l'exécution (lire `public/` via la liaison `ASSETS`, voir `src/lib/story.tsx`), offre **Workers Paid** : 30 s de calcul par requête, worker limité à 64 Mio non compressé (plus de limite sur la taille compressée depuis septembre 2026).
- **Secrets** : `.env.local` n'est jamais commité ni affiché. Modèle : `.env.example`.
- **Score en direct** : pendant un direct, la page n'est rechargée que si l'empreinte de `src/lib/live-version.ts` change. Toute nouvelle donnée affichée en direct doit entrer dans cette empreinte.
- **Listes longues** : un filtre `.in()` passe dans l'adresse de la requête, limitée à 16 Ko chez Supabase. Passer par `selectIn` / `batches` (`src/lib/batch.ts`).
- **Cache partagé** (`src/lib/public-cache.ts`) : n'y mettre que des lectures publiques, identiques pour tous les visiteurs du club.

## Données FFF

Mise à jour faite par le club dans *Gérer › Mise à jour FFF* (bouton favori qui relève les pages dans le navigateur du dirigeant, aperçu puis écriture avec ses droits). Code : `src/lib/fff-bookmarklet.ts`, `src/lib/fff-sync.ts`, `src/actions/fff.ts`. Le flux de données du site FFF refuse les appels directs : ne pas tenter de le contourner.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
