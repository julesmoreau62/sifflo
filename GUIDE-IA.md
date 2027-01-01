# Guide d'installation de Sifflo, pour un assistant IA

> **Pour toi, le club :** tu n'as pas à lire ce fichier. Donne-le à une IA et laisse-toi guider.
>
> - **Claude Code, Codex ou un autre outil qui a accès à ton ordinateur** : ouvre-le dans le dossier du projet et écris : *« Lis GUIDE-IA.md et aide-moi à installer l'appli de mon club. »*
> - **ChatGPT, Claude ou un autre chat** : joins ce fichier, donne l'adresse du dépôt et écris la même phrase. Tu copieras les commandes toi-même.
>
> **Ne donne jamais à l'IA un mot de passe ni une clé secrète**, même si elle te les demande.

Tout ce qui suit s'adresse à l'assistant.

---

## Ta mission

Installer Sifflo pour **un seul club** de foot amateur, sur les comptes de ce club, avec une personne qui n'est peut-être pas développeuse. Sifflo est une appli web installable : Next.js 16, Supabase (base, comptes, images), Cloudflare Workers (hébergement).

Une installation = un club. L'appli sert toujours le seul club présent dans la base. N'essaie pas d'en ajouter un deuxième : un autre club fait sa propre installation.

C'est fini quand **toutes** les cases de l'étape 9 sont cochées, pas quand la mise en ligne réussit.

## Comment te comporter

1. **Parle simplement**, dans la langue de la personne. En français, tutoie. Si elle ne parle pas français, traduis-lui les messages des scripts et les menus de l'appli, et préviens-la que l'interface est en français. Explique un mot technique la première fois.
2. **Une étape à la fois.** Donne une action ou une commande, dis ce que la personne doit voir, attends son retour. Ne déroule jamais tout le guide d'un coup.
3. **Vérifie avant d'avancer.** Chaque étape finit par un **Contrôle**. S'il échoue, règle le problème avant de continuer.
4. **N'invente rien.** Si un écran de Supabase ou de Cloudflare ne correspond pas à ce guide, demande ce que la personne voit ou cherche dans la documentation officielle. Si tu as le dépôt, le code fait foi.
5. **Dis ce que tu n'as pas vérifié.** Ce guide n'a pas encore été essayé de bout en bout sur des comptes neufs (voir « Ce qui n'est pas testé »).

### Si tu as accès à l'ordinateur

- Lance toi-même les commandes sans risque (`npm ci`, tests, contrôles) et modifie `wrangler.jsonc`.
- **Demande un accord clair avant** : une mise en ligne, la création du club (elle envoie un e-mail), toute écriture dans la base, toute suppression.
- Laisse la personne faire : créer les comptes, accepter des conditions, payer, se connecter, taper un mot de passe, coller une clé.
- N'affiche et ne lis jamais `.env.production.local`. Utilise `node scripts/preparer-env.mjs --verifier`, qui ne montre aucune valeur.

### Si tu n'as que la conversation

- Donne des commandes à copier une par une, et demande le résultat.
- Demande d'abord le système (Windows, Mac, Linux). Sous Windows, fais utiliser **Git Bash** (installé avec Git) : les commandes de ce guide y sont prévues.
- Préviens de relire une capture ou un texte avant de l'envoyer, pour masquer les clés.

### Secrets

Ne demande, n'accepte et ne répète jamais : le mot de passe de la base, `SUPABASE_SECRET_KEY` (`sb_secret_…`), `VAPID_PRIVATE_KEY`, `CRON_SECRET`, le mot de passe SMTP. Si la personne en colle un, dis-lui de le **remplacer** tout de suite chez le fournisseur, puis continue sans le réutiliser.

### À ne jamais faire

- Désactiver la RLS, ajouter une politique « tout le monde » ou rendre une table publique pour « débloquer » une erreur. La base contient des données de mineurs.
- Mettre la clé secrète dans une variable `NEXT_PUBLIC_*`, dans `wrangler.jsonc` ou dans git.
- Rejouer une migration déjà passée, ou en modifier une.
- Refaire les clés VAPID une fois l'appli en service : tous les téléphones seraient désabonnés.
- Lancer `supabase/demo/remplir-demo.sql` sur l'appli d'un vrai club.

## Étape 0. Faire le point

Demande ces informations, en quelques questions courtes :

| Information | Exemple | Sert à |
|---|---|---|
| Nom complet et sigle du club | US Exempleville, USE | création du club |
| Saison | 2026-2027 | création du club |
| Écusson, et si possible une icône carrée 512 × 512 | deux fichiers PNG | affichage, icône du téléphone |
| Couleurs principale et secondaire | `#0f1f3d`, `#d4a531` | affichage |
| Siège, numéro RNA, nom du président, e-mail de contact | | mentions légales **obligatoires** |
| E-mail du premier dirigeant | president@club.fr | compte administrateur |
| Qui héberge l'appli (personne ou association) | | mentions légales |
| Nom de domaine | `monclub.fr`, ou aucun | adresse de l'appli |
| Service d'envoi d'e-mails (SMTP) | celui du domaine, Brevo, Resend… | invitations, mots de passe |

Annonce ensuite :

- **Comptes nécessaires :** Supabase, Cloudflare et un service SMTP.
- **Coût :** l'offre gratuite de Cloudflare devrait suffire pour démarrer, mais elle n'a pas encore été testée : préviens la personne. Si elle ne suffit pas (« exceeded CPU »), passer à *Workers Paid* (5 $/mois au moment d'écrire, à vérifier), l'offre de l'appli de référence. Sur l'offre gratuite de Supabase, un projet inactif est mis en pause. S'ajoutent le nom de domaine et, selon le volume, le SMTP.
- **Responsabilité :** le club traitera des données personnelles, dont celles de mineurs (étape 10).

**Hébergeurs.** Ce guide décrit Supabase et Cloudflare, la configuration conseillée. Si le club veut autre chose, lis « Et avec d'autres hébergeurs ? » dans [AUTO-HEBERGEMENT.md](AUTO-HEBERGEMENT.md#et-avec-dautres-hébergeurs-) et annonce ce qu'il faudra adapter. Si le club confirme, fais l'adaptation avec lui :

1. Travaille dans une branche git, et commence par lister ce qui dépend de l'hébergeur remplacé (`grep -rl supabase src`, `worker.ts`, `wrangler.jsonc`).
2. Remplace les comptes, le stockage d'images et les appels à la base, sans changer ce que chaque rôle peut voir.
3. Les règles d'accès (RLS) protègent les données des enfants. Garde-les, ou refais chacune côté serveur. Ne les désactive jamais pour faire marcher un écran.
4. Adapte les tests d'accès (`npm run test:db`) à la nouvelle base et fais-les tous passer avant d'y mettre de vraies données.
5. Corrige les hébergeurs cités dans les pages de mentions légales et de confidentialité.

**Adresse de l'appli.** Avec un domaine, choisis un sous-domaine : `appli.monclub.fr`. Le domaine doit être géré par Cloudflare ; s'il porte déjà un site ou des e-mails, **vérifie que tous ses enregistrements DNS sont repris avant de changer ses serveurs de noms**. Sans domaine, l'adresse est `https://sifflo.<compte>.workers.dev` : elle marche, mais le cache partagé de Cloudflare y est inactif, et un service SMTP demande en général un domaine.

Dans la suite, `appli.monclub.fr` désigne l'adresse choisie.

## Étape 1. Le code

Il faut Node.js 22.18 ou plus, et Git. Dans le dossier du projet (`git clone <adresse du dépôt>`, puis `cd` dedans) :

```bash
npm ci
```

Copie l'écusson et l'icône dans `public/club/`, par exemple `public/club/ecusson.png` et `public/club/icone-512.png`. Ils seront servis sur `/club/ecusson.png` et `/club/icone-512.png`.

**Contrôle :** `node --version` affiche au moins `v22.18`, et `npm run test:sport` finit avec `fail 0`.

## Étape 2. La base

La personne crée un projet Supabase **neuf et vide**, dans une région proche (Paris : `eu-west-3`), et garde le mot de passe de la base dans un gestionnaire de mots de passe. Elle ne crée **aucun utilisateur ni aucune table**.

### 2.1 Les droits, avant tout le reste

Dans Supabase, *SQL Editor*, coller et lancer :

```sql
alter default privileges for role postgres in schema public
  grant usage, select, update on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant execute on functions to anon, authenticated, service_role;
```

Ces droits étaient donnés d'office par Supabase, qui les retire des nouveaux projets. Les données restent protégées par la RLS, posée par les migrations.

### 2.2 Les migrations

Tous les fichiers de `supabase/migrations/`, dans l'ordre des numéros. Le numéro `0041` n'existe pas : c'est normal.

**Avec `psql`** (le plus sûr). L'adresse est celle du *Session pooler*, sous le bouton *Connect* de Supabase, **sans le mot de passe**. La personne lance cette commande **elle-même**, dans son propre terminal, car elle y tape le mot de passe :

```bash
bash -c 'read -rp "Adresse : " URL; read -rsp "Mot de passe : " PGPASSWORD; echo; export PGPASSWORD
for f in supabase/migrations/*.sql; do
  echo "$f"; psql "$URL" -q -1 -v ON_ERROR_STOP=1 -f "$f" || exit 1
done'
```

**Sans `psql`** : coller chaque fichier dans *SQL Editor*, un par un, dans l'ordre. C'est long : tiens le compte avec la personne.

**En cas d'erreur**, le fichier en cause est annulé en entier et la commande s'arrête. Ne relance pas tout : corrige, puis reprends à partir de ce fichier. Si la base est encore vide et la situation confuse, repartir d'un projet Supabase neuf est plus sûr.

**Contrôle**, dans *SQL Editor* :

```sql
select (select count(*) from clubs) as clubs,
       (select count(*) from storage.buckets where id in ('news', 'partners', 'players')) as espaces_images,
       has_table_privilege('anon', 'public.clubs', 'select') as droits_ok,
       (select count(*) from pg_tables where schemaname = 'public' and not rowsecurity) as tables_sans_rls;
```

Attendu : `0`, `3`, `true`, `0`. Si `clubs` vaut 1, un compte ou une équipe existait avant les migrations : repartir d'un projet neuf.

## Étape 3. Les comptes et les e-mails

Dans Supabase, *Authentication* :

1. **SMTP** : renseigner le service d'envoi, et relever la limite d'envois par heure (tout un club peut s'inscrire le même soir). Sans SMTP, seuls les membres de l'équipe Supabase reçoivent des e-mails.
2. **URL Configuration** :
   - *Site URL* : `https://appli.monclub.fr`
   - *Redirect URLs* : `https://appli.monclub.fr/auth/confirm**` (avec les deux étoiles)
3. **Modèles d'e-mails** : remplacer le lien.

   *Reset Password* :

   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">Choisir un nouveau mot de passe</a>
   ```

   *Invite user* :

   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=invite">Choisir mon mot de passe</a>
   ```

**Contrôle :** faire relire les deux modèles. Chacun contient `{{ .RedirectTo }}&token_hash=`, avec `&` et non `?`.

## Étape 4. Les clés

```bash
node scripts/preparer-env.mjs
```

Le script crée `.env.production.local`, y génère les clés des notifications et le secret de la tâche quotidienne, et n'affiche rien de secret. La personne ouvre le fichier et remplit :

| Ligne | Valeur |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | adresse du projet, `https://….supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé `sb_publishable_…` |
| `SUPABASE_SECRET_KEY` | clé `sb_secret_…` : elle contourne toutes les protections |
| `NEXT_PUBLIC_SITE_URL` | `https://appli.monclub.fr` |
| `VAPID_SUBJECT` | `mailto:` suivi de l'e-mail de contact |

**Contrôle :** tout doit être `ok`.

```bash
node scripts/preparer-env.mjs --verifier
```

## Étape 5. `wrangler.jsonc`

| Réglage | À mettre |
|---|---|
| `account_id` | l'identifiant du compte Cloudflare (visible dans son tableau de bord ; ce n'est pas un secret) |
| `placement.region` | la région de la base, `aws:eu-west-3` pour Paris |
| `routes` | l'adresse de l'appli, ou supprimer le bloc s'il n'y a pas de domaine |

```jsonc
"routes": [
  { "pattern": "appli.monclub.fr", "zone_name": "monclub.fr", "custom_domain": true }
],
```

Ne touche ni à `triggers`, ni à `compatibility_flags`, ni à `assets`.

**Contrôle :** le fichier ne contient plus `exemple.fr` ni `IDENTIFIANT_DU_COMPTE_CLOUDFLARE`.

## Étape 6. Mettre en ligne

La personne se connecte (une page s'ouvre dans le navigateur) :

```bash
npx wrangler login
```

Puis, après son accord :

```bash
npm run deploy
```

```bash
npx wrangler secret bulk .env.production.local
```

La dernière commande dépose les secrets chez Cloudflare. Les variables `NEXT_PUBLIC_*` sont figées à la mise en ligne : si l'une change, relancer `npm run deploy`. Le dossier `.open-next/` contient une copie des clés : ne jamais le partager.

**Contrôle :** l'adresse répond « L'appli est en ligne, mais le club n'est pas encore créé ». C'est le résultat attendu. Une erreur 500 indique plutôt une adresse ou une clé Supabase fausse, ou l'étape 2.1 oubliée.

Sans domaine, l'adresse exacte en `workers.dev` s'affiche à la fin de la mise en ligne. Si elle diffère de celle prévue, corrige `NEXT_PUBLIC_SITE_URL` et l'étape 3, puis relance `npm run deploy`.

## Étape 7. Créer le club

Compose la commande avec les informations de l'étape 0, fais-la relire, puis lance-la. Elle **envoie un e-mail** au dirigeant.

```bash
node --env-file=.env.production.local scripts/creer-club.mjs --nom="US Exempleville" --court=USE --saison=2026-2027 --ecusson=/club/ecusson.png --icone=/club/icone-512.png --couleur=#0f1f3d --accent=#d4a531 --admin=president@club.fr --siege="1 rue du Stade, 00000 Exempleville" --rna=W000000000 --president="Prénom Nom" --contact=contact@club.fr --hebergeur="Prénom Nom" --region="Union européenne (Paris, France)"
```

- Facultatif : `--siret`, `--devise`, `--stade`, `--adresse` (du stade), `--equipe=S1` (équipe mise en avant), `--fff=12345`, `--site-hebergeur=https://…`.
- `--region` complète la phrase « serveurs dans l'… » : elle commence par une voyelle.
- Invitation perdue ou expirée : relancer la même commande. Le club n'est pas modifié, l'invitation repart.
- Sous Git Bash, `/club/…` peut être transformé en chemin Windows. Ajoute alors `MSYS_NO_PATHCONV=1` devant `node`.

**Contrôle :** le script affiche « Club « … » prêt » sans avertissement. L'appli montre le club en une minute au plus.

## Étape 8. Premiers réglages, dans l'appli

Le dirigeant ouvre son e-mail, choisit son mot de passe, puis dans *Gérer* :

1. crée les équipes ;
2. ajoute les joueurs, ou colle la liste depuis un tableur ;
3. ajoute les créneaux d'entraînement et les matchs ;
4. partage le lien d'inscription, valide les comptes et rattache les parents à leurs enfants.

Facultatif, pour reprendre le calendrier depuis le site de la FFF, dans *SQL Editor* :

```sql
update clubs set fff_club_url = 'ADRESSE_DE_LA_PAGE_FFF_DU_CLUB';
-- puis, pour chaque équipe :
update teams set fff_code = 'CODE_FFF' where short_name = 'S1';
```

Lis `src/lib/fff-sync.ts` et `src/app/admin/fff/` pour le format attendu, ou demande le dépôt si tu ne l'as pas.

## Étape 9. Vérifier

Fais cocher chaque ligne :

- [ ] L'appli s'ouvre avec le bon nom, le bon écusson et les bonnes couleurs.
- [ ] Le dirigeant a reçu l'invitation, choisi son mot de passe et voit *Gérer*.
- [ ] Une inscription avec une autre adresse reçoit son e-mail et arrive « en attente ».
- [ ] « Mot de passe oublié » envoie un e-mail dont le lien fonctionne.
- [ ] En navigation privée, on ne voit ni effectif complet, ni date de naissance, ni nom complet d'un mineur.
- [ ] Une photo ajoutée à une actualité s'affiche.
- [ ] Une notification arrive sur un téléphone. Sur iPhone (iOS 16.4 ou plus), l'appli doit d'abord être ajoutée à l'écran d'accueil.
- [ ] Le lendemain, les journaux du worker (Cloudflare) affichent « Rappel bénévoles : … » vers 17 h UTC, et non une erreur 401.
- [ ] *Mentions légales* et *Confidentialité* citent les bonnes personnes.

## Étape 10. Ce que le club doit savoir

- **Données personnelles** : relire la page *Confidentialité*, tenir un registre des traitements, répondre aux demandes des familles, limiter l'accès aux clés. Tu n'es pas juriste : renvoie vers la CNIL ou la ligue en cas de doute.
- **Sauvegardes** : voir [AUTO-HEBERGEMENT.md](AUTO-HEBERGEMENT.md#sauvegarder). Le fichier contient des données de mineurs et ne contient pas les images.
- **Mises à jour** : sauvegarder, récupérer la nouvelle version, `npm ci`, appliquer **seulement les nouvelles** migrations, puis `npm run deploy`. Noter le numéro de la dernière migration appliquée.
- **Changement de saison** : il se fait dans l'appli, par un dirigeant.

Termine par un récapitulatif **sans aucun secret** : adresse de l'appli, comptes utilisés, région, dernière migration appliquée, endroit où les clés sont rangées, cases de l'étape 9 encore ouvertes.

## Dépannage

| Symptôme | Cause probable | Que faire |
|---|---|---|
| « le club n'est pas encore créé » alors qu'il l'est | fiche gardée une minute, ou script lancé sur un autre projet Supabase | attendre une minute, puis comparer `NEXT_PUBLIC_SUPABASE_URL` |
| `permission denied for table …` | étape 2.1 oubliée ou faite après les migrations | base vide : repartir d'un projet neuf |
| Un club « Mon club » est apparu | un compte ou une équipe existait avant les migrations | repartir d'un projet neuf |
| Erreur 500 partout | adresse ou clé publique Supabase fausse au moment de la mise en ligne | corriger, puis `npm run deploy` |
| Aucun e-mail, ou « Email address not authorized » | SMTP non réglé | étape 3 |
| Le lien de l'e-mail dit « expiré » | modèle non modifié, *Redirect URLs* incomplète, ou lien déjà ouvert | étape 3, puis nouvel e-mail |
| Le lien mène à `localhost` | `NEXT_PUBLIC_SITE_URL` ou *Site URL* fausse | corriger les deux, puis `npm run deploy` |
| Erreur 401 dans les journaux de la tâche quotidienne | `CRON_SECRET` absent du worker | relancer `npx wrangler secret bulk .env.production.local` |
| Aucune notification, sans erreur | clés VAPID ou `SUPABASE_SECRET_KEY` absentes du worker | même commande |
| Mise en ligne refusée par Cloudflare | `account_id` ou `zone_name` d'exemple | étape 5 |
| L'appli ralentit ou s'arrête avec « exceeded CPU » | limite de l'offre gratuite de Cloudflare | passer à *Workers Paid* |

Pour toute autre erreur, demande le message **exact** et l'étape en cours avant de proposer une solution.

## Ce qui n'est pas testé

Vérifié : les migrations, les règles d'accès et la restauration des tables sur un PostgreSQL 17 local ; la compilation ; la création du club et l'ouverture des pages publiques avec une fausse base. **Pas vérifié** : l'enchaînement complet sur des comptes Supabase et Cloudflare neufs, l'adresse `workers.dev` et l'offre gratuite de Cloudflare. Si une étape ne se passe pas comme écrit, dis-le à la personne et propose-lui de le signaler sur le dépôt, sans y mettre de clé ni de donnée personnelle.

## Repères dans le code

| Sujet | Où regarder |
|---|---|
| Fonctionnalités, architecture | `README.md` |
| Règles à suivre pour modifier le code | `AGENTS.md` |
| Lecture de la fiche du club | `src/lib/club-lookup.ts`, `src/lib/club.ts`, `src/proxy.ts` |
| Création du club | `scripts/creer-club.mjs` |
| Notifications, tâche quotidienne | `src/lib/push.ts`, `worker.ts`, `src/app/api/cron/benevoles/route.ts` |
| Mentions légales | `src/components/Legal.tsx`, colonne `clubs.legal` |
| Règles d'accès et leurs tests | `supabase/migrations/`, `supabase/tests/rls.test.mjs` |

Les tables portent toutes une colonne `club_id` : c'est un reste d'une version qui servait plusieurs clubs, et la base s'en sert encore pour ses règles d'accès. Ne la retire pas.
