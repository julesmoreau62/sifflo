# Héberger sa propre copie de Sifflo

Ce guide s'adresse à un club qui veut installer Sifflo **pour lui**, sur ses propres comptes Supabase et Cloudflare. Une installation sert un seul club. Il faut être à l'aise avec un terminal. Pour modifier le code, voir plutôt l'[architecture](README.md#architecture) et les [règles du projet](AGENTS.md).

> **Tu préfères être guidé ?** Donne [GUIDE-IA.md](GUIDE-IA.md) à Claude Code, ChatGPT ou une autre IA : elle t'accompagne étape par étape.

> **Guide pas encore essayé de bout en bout.** Les étapes de base de données, les règles d'accès et la restauration des tables ont été vérifiées sur un PostgreSQL 17 local, et la compilation sur un poste. Une installation complète sur des comptes Supabase et Cloudflare neufs n'a pas été faite. Si une étape coince, signale-le.

*English version: [README.en.md](README.en.md#self-hosting).*

## Ce qu'il faut

| Élément | Détail |
|---|---|
| Node.js | 22.18 ou plus |
| Supabase | un projet neuf et vide (base, comptes, images). Sur l'offre gratuite, un projet inactif est mis en pause |
| Cloudflare | un compte, et de préférence un nom de domaine géré par Cloudflare. L'offre gratuite devrait suffire pour démarrer, mais elle n'a pas encore été testée ; l'appli de référence a tourné sur l'offre **Workers Paid** (5 $/mois) |
| Serveur d'e-mails (SMTP) | obligatoire : sans lui, Supabase n'écrit qu'aux membres de ton équipe Supabase, et ni les familles ni les dirigeants ne reçoivent leurs liens |
| `psql` | facultatif, pour appliquer les migrations en une commande |

Dans la suite, remplace `appli.monclub.fr` par l'adresse choisie pour l'appli. Sans nom de domaine, c'est `sifflo.<ton-compte>.workers.dev` : l'appli y fonctionne sans le cache partagé de Cloudflare.

### Et avec d'autres hébergeurs ?

Supabase et Cloudflare sont la configuration conseillée, la seule que ce guide décrit.

- **Supabase sur ton propre serveur** : Supabase est open source. Les migrations et l'appli devraient s'y utiliser telles quelles, mais cela n'a pas été essayé.
- **Une autre base que Supabase** : il faut adapter le code. L'appli s'appuie sur ses comptes, son stockage d'images, son API et ses règles d'accès (RLS).
- **Un autre hébergeur que Cloudflare** : l'appli est en Next.js, mais la mise en ligne, le cache partagé et la tâche quotidienne (`worker.ts`) sont à remplacer.

Une IA peut faire cette adaptation avec toi : [GUIDE-IA.md](GUIDE-IA.md) lui donne la marche à suivre. Avant d'y mettre de vraies données, les tests d'accès doivent tous passer sur la nouvelle base.

Dans tous ces cas, corrige aussi les hébergeurs cités dans `src/app/mentions-legales/page.tsx` et `src/app/confidentialite/page.tsx`.

## 1. Récupérer le code

Clone le dépôt, puis dans son dossier :

```bash
npm ci
```

Copie l'écusson du club et une icône carrée de 512 × 512 pixels dans `public/club/` : ils seront servis sur `/club/ecusson.png` et `/club/icone-512.png`.

## 2. Préparer la base

Crée un projet Supabase, de préférence dans une région proche de tes utilisateurs (Paris : `eu-west-3`).

### 2.1 Droits par défaut, avant toute migration

Les migrations comptent sur les droits que Supabase donnait d'office aux nouvelles tables. Supabase est en train de les retirer des nouveaux projets. Sans eux, l'appli ne peut lire aucune table du club (`permission denied for table …`). Dans *SQL Editor*, lance donc **d'abord** :

```sql
alter default privileges for role postgres in schema public
  grant usage, select, update on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant execute on functions to anon, authenticated, service_role;
```

Cela n'ouvre pas les données : les règles d'accès (RLS) de chaque table, posées par les migrations, décident toujours qui voit quoi. En revanche, toute table que tu ajouterais toi-même doit avoir la RLS activée.

### 2.2 Appliquer les migrations

Applique **tous** les fichiers de `supabase/migrations/`, dans l'ordre des numéros (il n'y a pas de `0041`, c'est normal), **avant de créer le moindre compte ou la moindre équipe**. (Si la base contient déjà un compte ou une équipe, la migration `0023` les rattache à un club créé d'office, « Mon club ».)

- **Avec `psql`** : copie l'adresse *Session pooler* donnée par le bouton *Connect* de Supabase, sans y mettre le mot de passe. Le script le demande une fois, sans l'afficher.

  ```bash
  bash -c 'read -rp "Adresse : " URL; read -rsp "Mot de passe : " PGPASSWORD; echo; export PGPASSWORD
  for f in supabase/migrations/*.sql; do
    echo "$f"; psql "$URL" -q -1 -v ON_ERROR_STOP=1 -f "$f" || exit 1
  done'
  ```

  En cas d'erreur, le script s'arrête et le fichier en cause est annulé en entier. Corrige, puis reprends **à partir de ce fichier** : les migrations ne se rejouent pas.
- **Sans `psql`** : colle chaque fichier dans *SQL Editor* et lance *Run*, un par un.

Contrôle, dans *SQL Editor* :

```sql
select (select count(*) from clubs) as clubs,
       (select count(*) from storage.buckets where id in ('news', 'partners', 'players')) as espaces_images,
       has_table_privilege('anon', 'public.clubs', 'select') as droits_ok;
```

Résultat attendu : `0`, `3`, `true`.

## 3. Régler les comptes et les e-mails

Dans *Authentication* de Supabase :

1. **SMTP** : renseigne ton serveur d'e-mails, puis vérifie la limite d'envois par heure (un club entier peut s'inscrire le même soir).
2. **URL Configuration** :
   - *Site URL* : `https://appli.monclub.fr`
   - *Redirect URLs* : `https://appli.monclub.fr/auth/confirm**` (les deux étoiles finales comptent).
3. **Modèles d'e-mails** : remplace le lien de ces deux modèles.

   *Reset Password* :

   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">Choisir un nouveau mot de passe</a>
   ```

   *Invite user* :

   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=invite">Choisir mon mot de passe</a>
   ```

## 4. Remplir les variables

```bash
node scripts/preparer-env.mjs
```

Le script crée `.env.production.local` à la racine du projet, avec les clés des notifications et le secret de la tâche quotidienne déjà générés. Ne les refais plus ensuite : changer les clés des notifications désabonne tous les téléphones. Remplis les lignes vides :

| Variable | Valeur | Secrète |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | adresse du projet Supabase | non |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | clé `sb_publishable_…` | non |
| `SUPABASE_SECRET_KEY` | clé `sb_secret_…`. Elle contourne toutes les règles d'accès | **oui** |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | clé publique des notifications | non |
| `VAPID_PRIVATE_KEY` | clé privée des notifications | **oui** |
| `VAPID_SUBJECT` | `mailto:` suivi de ton adresse de contact | non |
| `NEXT_PUBLIC_SITE_URL` | `https://appli.monclub.fr` | non |
| `CRON_SECRET` | secret de la tâche quotidienne | **oui** |

Vérifie sans rien afficher de secret :

```bash
node scripts/preparer-env.mjs --verifier
```

- Ce fichier est ignoré par git : ne le publie jamais. Le build recopie ces valeurs dans `.open-next/`, à ne pas partager non plus.
- `HELLOASSO_API_URL` ne sert qu'aux essais avec le site de test de HelloAsso. Les clés HelloAsso du club se saisissent dans l'appli.

## 5. Adapter `wrangler.jsonc`

Le fichier du dépôt contient des valeurs d'exemple. Change :

| Réglage | À mettre |
|---|---|
| `account_id` | l'identifiant de **ton** compte Cloudflare |
| `placement.region` | la région de ta base, par exemple `aws:eu-west-3` pour Paris |
| `routes` | l'adresse de l'appli, ou rien : supprime le bloc si tu n'as pas de domaine |

Cloudflare règle le DNS tout seul :

```jsonc
"routes": [
  { "pattern": "appli.monclub.fr", "zone_name": "monclub.fr", "custom_domain": true }
],
```

Garde la tâche planifiée (`triggers.crons`) : elle envoie les rappels, crée les séances d'entraînement et efface les vieux messages des chats.

## 6. Mettre en ligne

```bash
npx wrangler login
```

```bash
npm run deploy
```

```bash
npx wrangler secret bulk .env.production.local
```

La dernière commande dépose les secrets dans Cloudflare. Elle est indispensable : sans `CRON_SECRET`, la tâche quotidienne est refusée. Les variables `NEXT_PUBLIC_*` sont figées au moment du build : si tu en changes une, relance `npm run deploy`.

À ce stade, l'appli répond « le club n'est pas encore créé » : c'est normal.

## 7. Créer le club

```bash
node --env-file=.env.production.local scripts/creer-club.mjs --nom="US Exempleville" --court=USE --saison=2026-2027 --ecusson=/club/ecusson.png --icone=/club/icone-512.png --admin=president@club.fr --siege="1 rue du Stade, 00000 Exempleville" --rna=W000000000 --president="Prénom Nom" --contact=contact@club.fr --hebergeur="Prénom Nom" --region="Union européenne (Paris, France)"
```

- Le dirigeant désigné reçoit un e-mail pour choisir son mot de passe. Lien expiré ? Relance la même commande : elle renvoie l'invitation sans modifier le club.
- `--hebergeur` et `--region` complètent les pages *Mentions légales* et *Confidentialité*. La région s'insère après « serveurs dans l'… » : commence-la par une voyelle.
- Les autres options (couleurs, stade, SIRET…) sont décrites en tête de `scripts/creer-club.mjs`.

Pour corriger ensuite les mentions légales, passe par *SQL Editor* :

```sql
update clubs
set legal = legal || '{
  "developer": "Nom de la personne ou de la structure qui héberge",
  "developerUrl": "https://monclub.fr",
  "databaseRegion": "Union européenne (Paris, France)"
}'::jsonb;
```

## 8. Vérifier

- [ ] L'appli s'ouvre avec son nom, son écusson et ses couleurs.
- [ ] Le dirigeant a reçu l'invitation, choisi son mot de passe et voit *Gérer*.
- [ ] Une inscription avec une autre adresse reçoit son e-mail et arrive « en attente ».
- [ ] « Mot de passe oublié » envoie un lien qui fonctionne.
- [ ] Un visiteur non connecté ne voit ni effectif complet ni date de naissance.
- [ ] Une notification arrive sur un téléphone. Sur iPhone (iOS 16.4 ou plus), l'appli doit d'abord être ajoutée à l'écran d'accueil.
- [ ] Après 17 h UTC, les journaux du worker affichent « Rappel bénévoles : … » et non une erreur 401.
- [ ] Les mentions légales citent les bonnes personnes.

Ensuite, le dirigeant crée les équipes, ajoute les joueurs, valide les comptes et rattache les parents à leurs enfants.

## Essayer en local

Copie `.env.example` en `.env.local`, remplis-le, crée le club avec `--env-file=.env.local`, puis :

```bash
npm run dev
```

Le club s'ouvre sur http://localhost:3000. Utilise un **autre** projet Supabase que celui en ligne : en local aussi, tu écris dans la base indiquée.

## Mettre à jour

1. Fais une sauvegarde.
2. Récupère la nouvelle version, puis `npm ci`.
3. Applique **seulement les nouvelles** migrations, dans l'ordre. Note le dernier numéro appliqué : rien ne le retient à ta place.
4. `npm run deploy`. Tes changements dans `wrangler.jsonc` sont à conserver lors de la fusion.

## Sauvegarder

```bash
pg_dump "ADRESSE_SESSION_POOLER" -Fc --no-owner --no-privileges -n public -n auth -n storage -f sifflo.dump
```

- `pg_dump` doit être au moins de la même version que la base.
- Ce fichier ne contient **pas** les images : récupère à part les espaces `news`, `partners` et `players` du stockage.
- Il contient des données de mineurs : garde-le chiffré.
- Essaie une restauration sur un projet vide avant d'en avoir besoin.

## Tes responsabilités

En hébergeant Sifflo, tu traites des données personnelles, dont celles de mineurs. À toi notamment de relire la page *Confidentialité*, de tenir le registre des traitements, de répondre aux demandes des familles et de limiter l'accès aux clés. En cas de fuite de `SUPABASE_SECRET_KEY`, révoque-la aussitôt dans Supabase, mets à jour `.env.production.local`, puis refais l'étape 6.

## En cas de problème

| Symptôme | Cause probable |
|---|---|
| « le club n'est pas encore créé » | étape 7 à faire, ou faite il y a moins d'une minute |
| `permission denied for table …` | l'étape 2.1 a été faite après les migrations, ou pas du tout. Le plus sûr sur une base sans données : repartir d'un projet neuf |
| Un club « Mon club » est apparu | un compte ou une équipe existait avant les migrations : repartir d'un projet neuf |
| Aucun e-mail, ou « Email address not authorized » | SMTP non réglé (étape 3) |
| Le lien reçu ne mène pas à l'appli | `NEXT_PUBLIC_SITE_URL`, modèles d'e-mails ou *Redirect URLs* (étape 3) |
| Pas de rappels, erreur 401 dans les journaux | `CRON_SECRET` absent du worker (étape 6) |
| Pas de notifications, sans erreur | clés VAPID ou `SUPABASE_SECRET_KEY` manquantes |
| Déploiement refusé par Cloudflare | `account_id` ou `zone_name` d'exemple encore dans `wrangler.jsonc` |
