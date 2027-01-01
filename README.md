# Sifflo · l'appli des clubs de foot amateur

**[Documentation complète](https://sifflo.app/fr/doc/)** · *English version: [README.en.md](README.en.md).*

Web app installable (PWA) pour un club de foot amateur : calendrier, convocations, entraînements, messages ciblés, annonces, actus, score en direct, notifications push. Next.js 16 + Supabase.

Chaque club installe Sifflo **pour lui**, sur ses propres comptes : son adresse, ses couleurs, ses données.

> **Tu préfères être guidé ?** Donne [GUIDE-IA.md](GUIDE-IA.md) à Claude Code, ChatGPT ou une autre IA : elle t'accompagne étape par étape.

<table>
<tr><td align="center"><img src=".github/images/matchs.jpg" width="220" alt="Liste des prochains matchs du club"><br>Calendrier</td><td align="center"><img src=".github/images/direct.jpg" width="220" alt="Match en cours avec buteurs et réactions"><br>Score en direct</td><td align="center"><img src=".github/images/compo.jpg" width="220" alt="Joueurs placés sur le terrain en 4-4-2"><br>Composition</td></tr>
<tr><td align="center"><img src=".github/images/carte-joueur.jpg" width="220" alt="Statistiques de la saison d'un joueur"><br>Carte de joueur</td><td align="center"><img src=".github/images/dossiers.jpg" width="220" alt="Suivi des licences et des paiements"><br>Dossiers et cotisations</td><td align="center"><img src=".github/images/planning.jpg" width="220" alt="Créneaux de la semaine et conflits à régler"><br>Planning des terrains</td></tr>
</table>

*Le club, les joueurs et les partenaires sont inventés.*

## V1 : l'essentiel

- **Comptes validés par un dirigeant**, rôles cumulables : dirigeant, éducateur, parent, joueur, supporter. Le premier dirigeant est désigné à l'installation.
- **Mineurs protégés** par la base elle-même (RLS) : effectifs, convocations et messages visibles de l'équipe seulement, noms abrégés « Lucas M. », date de naissance visible du staff et des parents seulement.
- **Calendrier** par équipe et « Mes équipes », horaire « À conf. », match reporté, annulé ou rétabli (avec notification), itinéraire (Maps, Waze, Plans), ajout au calendrier (.ics).
- **Convocations** : joueurs cochés, rendez-vous, message, brouillon puis publication avec notification. Le parent répond pour son enfant, le joueur pour lui-même. Compteurs présents/absents/en attente. Réponses closes au coup d'envoi. **Le rendez-vous suit le match** si l'horaire change. **Relance automatique** : la veille et l'avant-veille vers 18 h, les familles des convoqués sans réponse reçoivent une seule notification qui ne cite que leurs enfants (jamais dans les 6 h qui suivent la convocation, ni pour un match reporté ou annulé).
- **Absences à l'avance** : le parent prévient « absent du 15 au 30 novembre » (motif facultatif, visible de l'encadrement seulement). Les convocations de ces jours passent à « absent », y compris celles créées après ; l'éducateur est notifié et voit l'absence en préparant sa convocation.
- **Entraînements** générés automatiquement depuis les créneaux, trois semaines à l'avance. Annulation avec motif et notification.
- **Présence aux entraînements** : le parent répond « présent / absent » jusqu'au début de la séance (rappel sur l'accueil pour les séances des trois prochains jours, absences à l'avance prises en compte) ; l'éducateur est prévenu des absences et fait l'appel au bord du terrain. L'**assiduité** de la saison s'affiche dans *Gérer l'équipe*, pour l'encadrement seulement.
- **Covoiturage** sur la fiche de chaque match : un parent propose des places (départ, lieu, téléphone facultatif), un autre demande une place pour son enfant ou réserve directement. Un conducteur ne peut prendre qu'un enfant dont le parent a demandé une place. Notifications à chaque étape, entre membres de l'équipe uniquement, clos au coup d'envoi.
- **Droit à l'image** : le parent (ou le joueur majeur) accepte ou refuse depuis son profil, révocable à tout moment ; chaque décision est datée et historisée. Un mineur ne peut pas le donner lui-même. Rappel sur l'accueil tant qu'il n'y a pas de réponse, et liste des joueurs sans accord en haut de *Actualités* et *Visuels* pour qui publie des photos.
- **Import des effectifs** (*Gérer › Équipes › une équipe*, encadrement) : coller les colonnes d'un tableur ou de Footclubs (en-tête Nom, Prénom, Date de naissance, N°, Poste reconnu dans n'importe quel ordre) ou une liste libre « MARTIN Lucas 12/03/2014 ». Aperçu ligne par ligne avant l'import, noms en capitales remis en forme, dates jj/mm/aaaa lues. Un joueur déjà connu (même nom, dates compatibles) n'est pas recréé : ignoré s'il est déjà dans l'équipe, rattaché s'il vient d'une autre équipe que l'auteur encadre.
- **Dossiers de licence** (*Gérer › Équipes › Dossiers de licence*, encadrement seulement) : pour chaque joueur et pour la saison de `club.season`, licence validée, cotisation payée, questionnaire de santé ou certificat médical, avec une note. **Relance en un clic** : chaque famille reçoit une seule notification qui ne cite que ses enfants et les pièces manquantes (une relance par joueur et par jour au plus). La convocation signale les joueurs sans licence validée. Ni les parents ni les joueurs ne voient ces dossiers.
- **Messages d'équipe** à tous, aux parents ou aux joueurs. **Annonce à tout le club** avec modèles.
- **Accusés de lecture** : un message est « lu » quand il est vraiment passé à l'écran du destinataire dans *Messages*, au moins une seconde (pastille « Nouveau » sinon, et nombre de non-lus sur l'onglet Messages). L'auteur et l'encadrement de l'équipe (les dirigeants pour une annonce au club) voient « Lu par 12/18 », puis la liste des lus et non-lus avec l'heure, et **relancent uniquement ceux qui n'ont pas lu** (une relance toutes les 12 h au plus). Les autres membres ne voient pas qui a lu.
- **Sondages** (*Messages › Sondages*) : l'encadrement (pour son équipe, parents et/ou joueurs) ou un dirigeant (tout le club) pose une question avec des choix, un ou plusieurs choix possibles, un champ libre facultatif (« Lucas : M, Emma : 10 ans ») et une date de clôture. Modèles : date de la fête de fin de saison, taille de survêtement, choix d'un créneau. Chacun répond et peut changer d'avis tant que c'est ouvert ; les résultats agrégés sont visibles de tous les destinataires, le détail nominatif et la liste des personnes sans réponse de l'encadrement seulement, avec relance ciblée. Un sondage en attente apparaît dans « À toi de jouer » sur l'accueil.
- **Plateaux U7/U9/U11** : dans *Gérer › Matchs*, choisir « Plateau » (proposé d'office pour les équipes dont la catégorie contient « plateaux »). Lieu, début et fin, clubs présents en texte libre. Convocation, covoiturage, absences à l'avance, terrain impraticable, calendrier et visuel du week-end fonctionnent comme pour un match ; la base refuse le direct, le score, la chronologie et donc le vote de l'homme du match, et les plateaux n'entrent pas dans les statistiques. Pour un plateau **organisé chez nous**, l'encadrement saisit toutes les rencontres (y compris entre clubs invités) dans *Rencontres et classement* et obtient le classement pour les prix (3/1/0, puis différence de buts, puis buts marqués), visible de l'encadrement seulement.
- **Résultats** saisis par le staff, avec notification aux suiveurs.
- **Terrain impraticable** (*Gérer › Terrain impraticable*, dirigeants) : arrêté municipal, gel ou pluie, un dirigeant choisit la journée, garde cochés les matchs à domicile et les entraînements concernés, et les reporte ou annule en une fois. Chaque compte reçoit **une seule notification** qui ne liste que ses équipes ; un bandeau s'affiche sur l'accueil la veille et le jour même. « Rouvrir les terrains » rétablit ce que la fermeture avait annulé (sauf ce qui a été modifié entre-temps).
- **Actualités**, dont les « importantes » sont notifiées.
- **Accueil** : actions personnelles en attente (convocation, vote, bénévolat), prochain match de la S1 commun à tous, une actualité à la une puis la vie du club. L'équipe mise en avant se règle avec `home_team_short_name` dans la table `clubs`.
- **Tableau de bord** (*Gérer › Tableau de bord*) : taux de réponse aux convocations par équipe (14 prochains jours et 30 derniers jours) et matchs à venir avec des réponses manquantes, comptes en attente de validation (en rouge au-delà de 3 jours), dossiers de licence incomplets par équipe, bénévoles inscrits / prévus par événement ou match sur 60 jours, matchs à domicile sans arbitre ou délégué. Un éducateur y voit seulement ses équipes (convocations, licences, officiels) ; aucune nouvelle table, tout est lu avec les règles d'accès existantes.
- **Profil** : activation des notifications, préférences, suppression du compte (RGPD).

## Espace des familles

- **Agenda familial** (*Profil › Mon agenda*) : un lien d'abonnement privé par compte (`/calendrier/famille/<jeton>.ics`, table `calendar_feeds`, migration 0036) qui regroupe les matchs et entraînements des équipes de ses enfants (et des siennes s'il joue ou encadre). Dès qu'une convocation est publiée, l'événement commence à l'heure du rendez-vous, avec le lieu et le prénom des enfants convoqués (pas ceux qui ont répondu absent). « Changer de lien » coupe l'ancien ; le lien cesse aussi de marcher si le compte n'est plus validé.
- **Tours de rôle** (migration 0037) : lavage des maillots, goûter… match par match (`match_duties`). Dans *Gérer l'équipe*, « Répartir sur les prochains matchs » confie la tâche à chaque famille à son tour, dans l'ordre de l'effectif, en reprenant après la dernière famille chargée. Sur la fiche du match, l'encadrement ajoute ou réattribue une tâche ; une famille prend une tâche « à prendre » pour son enfant ou rend la sienne (l'encadrement est prévenu), jusqu'au coup d'envoi. Famille prévenue à l'attribution, rappel la veille (tâche planifiée). Noms abrégés pour les mineurs.
- **Échanges avec l'encadrement** (`/echanges`, migration 0038) : échanges privés à propos d'un joueur, entre ses parents (ou lui-même s'il est majeur) et les éducateurs de son équipe, personne d'autre (pas même un dirigeant qui n'encadre pas l'équipe). Un mineur n'y participe jamais, même avec son propre compte. Ouverts par la famille ou par l'éducateur, rien n'est modifiable après coup ; pastille « Nouveau » et notification sans le texte du message.
- **Chat d'équipe** (`/equipes/<id>/chat`, migration 0053) : pour les équipes seniors et vétérans, un fil où l'encadrement et les joueurs majeurs de l'effectif écrivent et répondent. **Jamais un mineur**, même avec son propre compte, ni un parent ou un dirigeant hors de l'équipe : c'est la base qui le vérifie. Chacun supprime ses messages, l'encadrement masque, tout membre signale ; les dirigeants examinent les messages signalés (*Gérer › Signalements*, seule lecture possible hors de l'équipe) et chaque décision va au journal. Notification sans le texte, au plus une par quart d'heure, coupable chat par chat. Messages effacés au bout de 12 mois ; règles publiques sur `/regles-du-chat`.
- **Dossier d'inscription vu par la famille** (*Profil*, migration 0039) : ce qui reste à faire pour la saison (licence, santé, cotisation), sans la note interne de l'encadrement (`family_licence()`). « C'est fait » signale une pièce (`licence_claims`) : l'encadrement du joueur et le secrétariat (ou le trésorier pour la cotisation) sont prévenus, la retrouvent en haut des dossiers, vérifient, cochent et retirent le signalement. La famille ne coche jamais le dossier elle-même. Le trésorier peut indiquer un **lien de paiement en ligne** (HelloAsso…, *Dossiers › Tarifs*) proposé aux familles qui ont un reste dû.

## Bureau et administration du club

- **Rôles de bureau** (*Gérer › Membres et accès*, dirigeants) : **trésorier** et **secrétaire**, cumulables, en plus de dirigeant (`club_members.roles`, migration 0031). Le trésorier gère les cotisations de tous les joueurs et lit le suivi des partenaires ; le secrétariat valide les comptes (sauf ceux des dirigeants), les licences et les pièces de santé de tous les joueurs. Ni l'un ni l'autre ne lit les dates de naissance : leur vue passe par `licence_overview()`.
- **Dossiers et cotisations** (*Gérer › Dossiers*) : tous les joueurs des effectifs de la saison, filtrables par équipe, « incomplets » ou « cotisation due ». Montant, mode (espèces, chèque, virement, carte, en ligne) et date de paiement, total encaissé, montants des partenariats. Chacun ne modifie que ses colonnes, vérifié par la base (`licence_guard`). Les éducateurs cochent toujours « cotisation payée » pour leurs équipes, sauf si le club le réserve au trésorier (*Réglages du club*).
- **Tarifs et reste dû** (*Gérer › Dossiers › Tarifs*, trésorier) : un tarif par équipe (le plus élevé si le joueur est dans plusieurs équipes), une réduction fratrie à partir du 2e enfant d'un même parent, et un montant convenu par joueur qui remplace le calcul (aide, exonération). La page Dossiers affiche pour chacun l'attendu, le payé et le reste dû, et les totaux du club (migration 0032).
- **Versements** (fiche *Versements* d'un joueur, trésorier) : paiement en plusieurs fois, un versement par chèque avec sa date d'encaissement ; espèces, virement, carte, en ligne, Pass'Sport, Coupons Sport. Le dossier se met à jour dans la base (total, « payée » quand l'attendu est atteint). Liste des chèques à encaisser sur la page Dossiers, export comptable des versements.
- **Attestation de paiement** (`/attestation/…`) : page imprimable (ou PDF depuis le navigateur) pour le comité d'entreprise ou la mutuelle, avec les versements, le total et le nom du trésorier. Les familles la trouvent dans leur profil, avec le reste dû ; le trésorier depuis la fiche du joueur. `fee_certificate()` ne la donne qu'à la famille du joueur et au trésorier.
- **Lien d'invitation par équipe** (*Gérer l'équipe*, encadrement ; *Membres et accès*, secrétariat) : un lien à partager aux familles. Le parent crée son compte (ou se connecte) et nomme son enfant ; la demande arrive au secrétariat, qui choisit le joueur dans l'effectif (le plus ressemblant est proposé) : compte validé et rattaché en un geste, avec notification. Le code est dans une table protégée (`team_invites`), renouvelable, et ne donne aucun accès à lui seul.
- **Réglages du club** (*Gérer › Réglages du club*, dirigeants) : nom, nom court, devise, couleurs avec aperçu, stade, équipe mise en avant sur l'accueil, règle des cotisations. Visibles partout sous une minute (fiche du club gardée en mémoire).
- **Passage de saison** (même page) : saison suivante uniquement, confirmée en recopiant son nom. Les dossiers de licence repartent de zéro (rangés par saison), matchs, statistiques et comptes ne bougent pas ; vider les effectifs et retirer l'encadrement est facultatif.
- **Exports CSV** (*Gérer › Exports*, pour Excel en français) : membres (dirigeants, secrétariat), dossiers et cotisations (bureau), partenaires (dirigeants, trésorier), bénévoles et journal (dirigeants). Droits vérifiés par la route puis par la base ; cellules protégées contre les formules.
- **Journal** (*Gérer › Journal*, dirigeants) : écrit par des déclencheurs de la base, ni modifiable ni effaçable depuis l'appli. Validation et refus de comptes, statut de dirigeant, rôles de bureau, arrivées et départs de l'encadrement, rattachements parent ou joueur, cotisations, terrains fermés et rouverts, annonces au club, réglages, passage de saison.
- **Chiffres de la saison** (*Gérer › Chiffres*, dirigeants) : comptes, licenciés, dossiers complets, joueurs suivis dans l'appli, cotisations et encaissé, matchs et victoires, bénévoles, puis le détail par équipe.
- **Affichage bureau** : sur grand écran (1024 px et plus), l'encadrement et le bureau ont une barre latérale avec les rubriques de *Gérer*, et les pages de gestion passent en pleine largeur (colonnes, formulaire d'ajout visible à côté de la liste, composition à côté du terrain).

## V2 : la vie du club

- **Score en direct** : direct lancé au bord du terrain, chrono automatique (durée des mi-temps par catégorie), but, penalty, CSC et cartons en deux touches, notification à chaque but, chronologie publique avec noms abrégés. **Réactions** (👏 🔥 💪 ❤️) sur les buts du club pour les comptes validés, compteurs visibles de tous. Boutons de secours : recaler le chrono, annuler le direct.
- **Composition** (*Composition* sur la fiche du match, encadrement seulement) : système de jeu (football à 11, à 8 ou à 5), titulaires placés sur un schéma du terrain, remplaçants. Le vivier proposé = les convoqués qui n'ont pas répondu « absent ». Pas de composition pour un plateau.
- **Changements et temps de jeu** : pendant le direct, « sort / entre » en deux gestes (minute prise au clic, bornée à la mi-temps en cours), changements volants autorisés, un carton rouge fait sortir. Le temps de jeu de chacun sur le match s'affiche au bord du terrain, et le cumul de la saison (minutes, matchs, titularisations, % des minutes possibles) dans *Gérer l'équipe*. Changements corrigeables après le match.
- **Suspensions** : d'après les cartons saisis en direct, la convocation signale les joueurs suspendus pour le prochain match (carton rouge, deux jaunes dans le même match, ou trois avertissements en trois mois) et ceux à deux avertissements. Une suspension est considérée purgée dès que l'équipe a rejoué. Indicatif : la sanction officielle reste celle du district.
- **Arbitre et délégué du club** (*Gérer le match*, matchs à domicile) : l'encadrement désigne l'arbitre bénévole, l'arbitre assistant et le délégué parmi les comptes validés. La personne est notifiée tout de suite, puis la veille vers 18 h (même tâche planifiée que les bénévoles). Les noms s'affichent sur la fiche du match pour les comptes validés.
- **Homme du match** : vote ouvert 24 h après la fin, un vote par compte, résultats en direct, puis « élu par les supporters ».
- **Pronostics** (fiche du match et `/pronostics`, migration 0033) : jusqu'au coup d'envoi, chaque membre validé donne son score (3 points le score exact, 1 point le bon résultat). Chacun ne lit que ses pronostics ; la tendance du match est publique en pourcentages, le classement de la saison (noms abrégés) est réservé aux membres. Pas de pronostic sur un plateau, un match reporté ou annulé, ni sur les matchs d'une équipe où l'on joue ou que l'on encadre (parents et dirigeants restent libres). La tendance reste cachée à un membre qui peut jouer tant qu'il n'a pas donné son score ; le délai de fermeture s'affiche dans les 48 dernières heures. `/pronostics` montre le top 10 (plus sa propre ligne), et l'historique « Mes pronostics » de la saison avec les points gagnés.
- **Classements** collés depuis le site du district (club surligné, montée et relégation en couleur), forme du moment, statistiques de la saison. Classements des joueurs de l’équipe sur la saison (buteurs, passeurs, hommes du match), top 5 avec podium or, argent, bronze, en noms abrégés ; le nom d’un majeur à carte publique mène à sa carte.
- **Événements** : loto, stage, repas… inscription en ligne **sans compte**, jauge contrôlée, lien de paiement HelloAsso, liste des inscrits exportable en CSV.
- **Bénévoles** : créneaux buvette, table de marque, etc., inscription en un geste, rappel la veille (recalé si l'horaire change).
- **Cartes de joueur** (`/joueurs/…`, publiques) : pour les **joueurs majeurs seulement**, une carte avec numéro, poste, photo et les stats de la saison (sélections, matchs joués, titularisations, minutes, % du temps de jeu, buts, passes décisives (passeur choisi en direct avec le buteur, facultatif), cartons, homme du match), puis la liste de ses matchs. Vignettes sur la page de l'équipe. Un mineur ou un joueur sans date de naissance n'a jamais de carte ni de photo. La photo demande le droit à l'image : elle est recadrée en 4:5 et réduite à 480 × 600 en WebP dans le navigateur (~40 Ko), et disparaît si le droit est retiré. Le joueur (depuis son profil) ou l'encadrement (*Gérer l'équipe*) ajoute la photo ou masque la carte, et remplit le profil (pied fort, année d'arrivée au club, présentation de 280 caractères). La carte montre aussi les badges de la carrière au club, en médailles bronze, argent ou or (paliers de matchs, de buts et de passes décisives, nombre de doublés et de triplés, cages inviolées, meilleure série de matchs avec un but, homme du match, fair-play, fidélité ; icônes recopiées de Tabler Icons, licence MIT, dans `src/lib/badge-icons.ts`), le parcours saison par saison, et se partage en image story 1080 × 1920 (`/visuels/joueur/…`). Séries en cours sur la saison, affichées sur la carte et l'image à partir d'une certaine longueur : marque depuis N matchs (ou décisif, but ou passe), invaincu depuis N matchs, clean sheets de suite ; seuls comptent les matchs qu'il a joués. Pour un gardien (titulaire à la place 0 de la composition) : matchs au but, clean sheets (aucun but encaissé par l'équipe, même s'il a été remplacé) et buts encaissés, repris dans l'image s'il a joué la moitié de ses matchs au but. Le joueur et son encadrement (pas les visiteurs) y voient aussi son assiduité aux entraînements de la saison, sur les séances où l'appel a été fait.
- **Espace privé du joueur** (page Profil, pour soi et ses enfants) : alerte de suspension pour le prochain match ou d'avertissements qui s'accumulent (règle indicative de `src/lib/discipline.ts`), et **mots de l'éducateur** (objectif, encouragement) écrits depuis *Gérer l'équipe*, lus seulement par le joueur, ses parents et l'encadrement (table `player_notes`, migration 0030). Le joueur et ses parents sont prévenus par notification, sans le texte.
- **Partenaires** : page par niveau, fiche par partenaire (activité, offre aux licenciés, coordonnées, réseaux, matchs présentés), suivi interne réservé aux dirigeants (interlocuteur, contrat, montant, notes), sponsor de la semaine sur l’accueil.
- **Visuels réseaux** : stories 1080 × 1920 « Résultat final » et « Programme du week-end » (découpé au-delà de 9 matchs).
- **Abonnement calendrier** par équipe (matchs et entraînements) ou pour tout le club.

## Sans réseau (bord du terrain)

- **Pages déjà ouvertes disponibles hors connexion** (`public/sw.js`) : réseau d'abord, version enregistrée si le réseau ne répond pas en 4 s, page « Pas de réseau » sinon. Un bandeau indique la date de la version affichée.
- **Cloisonnées par compte** : le proxy envoie l'identifiant du compte (`x-sifflo-user`) et le service worker vide ses pages s'il change ; la déconnexion et la suppression du compte les vident aussi.
- **Actions mises en attente** (`experimental.useOffline` de Next.js) : une réponse à une convocation ou un but saisi sans réseau part au retour de la connexion. Le direct envoie l'heure du clic, la minute reste donc juste, et bloque le bouton pendant l'attente pour éviter les doublons.
- À tester avec `npm run preview` (le worker, comme en ligne) : en mode développement, le service worker est retiré à chaque chargement.

## Mise en route

**Pour installer l'appli de son club** (Supabase, e-mails, variables, Cloudflare), deux façons :

- se faire guider par une IA : lui donner **[GUIDE-IA.md](GUIDE-IA.md)** ;
- suivre soi-même **[AUTO-HEBERGEMENT.md](AUTO-HEBERGEMENT.md)**.

Pour travailler en local avec une base déjà préparée, copier `.env.example` en `.env.local`, le remplir, puis lancer :

```bash
npm run dev
```

L'appli s'ouvre sur http://localhost:3000. Tant que le club n'est pas créé dans cette base, elle affiche un message qui le dit.

Ensuite, le dirigeant désigné va dans *Gérer* : créer les équipes, ajouter les joueurs et les créneaux, puis valider les comptes et rattacher les parents à leurs enfants.

## Données FFF

Le club met à jour son calendrier, ses résultats et ses classements dans *Gérer › Mise à jour FFF* : un bouton favori relève les pages de la FFF dans le navigateur du dirigeant, puis l'appli montre les changements avant de les enregistrer. Il faut d'abord renseigner `clubs.fff_club_url` et `teams.fff_code`.

## Créer le club

Une seule fois, à l'installation :

```bash
node --env-file=.env.production.local scripts/creer-club.mjs --nom="US Exempleville" --court=USE --saison=2026-2027 --ecusson=/club/ecusson.png --icone=/club/icone-512.png --admin=president@club.fr --siege="1 rue du Stade, 00000 Exempleville" --rna=W000000000 --president="Prénom Nom" --contact=contact@club.fr --hebergeur="Prénom Nom" --region="Union européenne (Paris, France)"
```

Le dirigeant reçoit une invitation s'il n'a pas encore de compte : le lien l'amène sur l'appli pour choisir son mot de passe. Relancer la commande ne modifie pas le club et renvoie l'invitation si elle n'a pas été acceptée. Le script signale les mentions légales manquantes et une adresse qui ne répond pas encore.

## Personnaliser

Tout se règle dans la table `clubs`, qui n'a qu'une ligne : nom, couleurs, stade, mentions légales, écusson (`crest_url`) et icône carrée 512 × 512 de l'appli installée (`icon_url`, à défaut l'écusson). Ce sont des adresses d'images : les fichiers peuvent être déposés dans `public/club/`.

## Tests

```bash
npm run test:db    # règles d'accès
npm run test:sport # logique pure (Node 22.18+)
```

`test:db` lance le schéma dans un Postgres embarqué (PGlite) et vérifie environ 900 règles d'accès et de sélection : parent, éducateur, supporter, compte en attente, anonyme. Les migrations de stockage (`0004`, `0007`, `0020`, `0022`, `0024`) sont propres à Supabase et ne sont pas exécutées par PGlite.

`test:sport` lance tous les fichiers de `tests/` : temps de jeu, changements volants, suspensions, calculs du tableau de bord, lecture des effectifs collés, cartes de joueur et majorité, et le prochain rendez-vous de l'accueil (prochain match de la S1, matchs reportés ou annulés, rassemblement, entraînement, absences et prénoms).

## Mise en ligne

Les notifications push exigent HTTPS. L'appli est hébergée sur **Cloudflare Workers**.

### Cloudflare Workers (adaptateur OpenNext)

Fichiers : `wrangler.jsonc` (worker, fichiers statiques, tâche planifiée), `open-next.config.ts`, `worker.ts` (worker généré + rappel des bénévoles).

Première mise en ligne : étapes 4 à 6 de [AUTO-HEBERGEMENT.md](AUTO-HEBERGEMENT.md). Ensuite, arrêter `npm run dev` (le build écrase `.next`), puis `npm run deploy`.

`npm run preview` construit et lance le worker en local (http://localhost:8787) ; `curl "http://localhost:8787/__scheduled?cron=0+17+*+*+*"` déclenche le rappel des bénévoles. Le résultat s'affiche dans les journaux du worker.

L'offre gratuite de Cloudflare devrait suffire pour démarrer, mais elle n'a pas encore été testée. L'appli de référence a tourné sur l'offre **Workers Paid** (5 $/mois) : 30 s de calcul par requête par défaut (jusqu'à 5 min si besoin, dans `wrangler.jsonc`), 30 millions de millisecondes de calcul incluses par mois. Depuis septembre 2026, Cloudflare ne limite plus la taille compressée du worker (3 Mo en gratuit, 10 Mo en payant auparavant) : seule compte la taille non compressée, 64 Mio au plus (l'appli fait environ 3 Mo compressé, à vérifier avec `npx wrangler deploy --dry-run`). Le `proxy.ts` de Next 16 tourne en mode Node, prise en charge marquée « expérimentale » par OpenNext : tester la connexion après chaque mise à jour de Next ou de l'adaptateur.

### Rappels quotidiens

Le rappel des bénévoles et des officiels, et la relance des convocations sans réponse, tournent chaque jour à 17 h UTC, soit 18 h l'hiver et 19 h l'été à Paris. Sur iPhone, les notifications ne fonctionnent que si l'appli a été ajoutée à l'écran d'accueil (iOS 16.4 ou plus).

## Architecture

| Élément | Choix |
|---|---|
| Framework | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4 |
| Rendu | Dynamique à chaque requête : `cacheComponents` désactivé, car chaque écran dépend de la session |
| Données | Supabase (Postgres + Auth + Storage), via `@supabase/ssr` |
| Sécurité | Règles d'accès **dans la base** (RLS + fonctions `security definer`), testées par `npm run test:db` |
| Écritures | Server Actions (`src/actions/*`), qui revalident les pages concernées |
| Notifications | Web Push (VAPID, `web-push`), envoyées après la réponse avec `after()` |
| Images | `next/og` (Satori) pour les stories 1080 × 1920 |
| Hébergement | Cloudflare Workers via OpenNext (`wrangler.jsonc`) |
| Tâche planifiée | Cron Cloudflare (`wrangler.jsonc` → `worker.ts`) → `/api/cron/benevoles` |

### Organisation du code

```
src/
  proxy.ts               message tant que le club n'est pas créé, rafraîchit la session Supabase (ex-« middleware »)
  app/                   pages (routes en français : /matchs, /equipes, /evenements…)
    admin/               espace dirigeant / éducateur
    api/cron/            tâches planifiées
    calendrier/[file]/   abonnement .ics (équipe ou club)
    visuels/             images des stories (routes GET)
  actions/               Server Actions, une par domaine (matchs, direct, événements…)
  components/            composants partagés (ui.tsx : Header, Crest, MatchCard…)
  lib/
    club.ts              getClub() : fiche du club (unique ligne de la table clubs)
    auth.ts              getViewer() : utilisateur, rôles, équipes ; requireActive/Admin/Staff
    supabase/server.ts   client utilisateur (RLS) et client admin (clé secrète)
    push.ts / notify.ts  envoi des notifications et calcul des destinataires
    dates.ts             heure de Paris ↔ UTC, formats français
    live.ts              minute de jeu du direct
    story.tsx            gabarit des visuels réseaux
supabase/
  migrations/            schéma SQL, à appliquer dans l'ordre
  tests/rls.test.mjs     tests des règles d'accès (PGlite)
scripts/                 création du club, préparation des clés
```

### Rôles et accès

- **Dirigeant** (`club_members.is_admin`) : tout le club.
- **Trésorier** et **secrétaire** (`club_members.roles`) : cotisations et partenariats pour l'un, validation des comptes, licences et santé pour l'autre, pour tous les joueurs du club.
- **Éducateur** (`team_staff`) : ses équipes (matchs, convocations, effectif, créneaux, messages, direct).
- **Parent** (`guardians`) et **joueur** (`players.user_id`) : les données de leurs équipes.
- **Supporter** : compte validé sans rattachement ; suit des équipes (`team_follows`).
- **Visiteur** : calendrier, résultats, actus, événements, partenaires.

Les mineurs (moins de 18 ans, ou sans date de naissance) apparaissent « Prénom N. » pour tous sauf l'encadrement, via les fonctions `team_roster`, `match_timeline`, `motm_*`.

### Variables d'environnement

Voir `.env.example`. `.env.local` n'est **jamais** commité (clé secrète Supabase, clés VAPID, `CRON_SECRET`).

## Contribuer

Retours d'installation, corrections et idées : [CONTRIBUTING.md](CONTRIBUTING.md). Une faille de sécurité se signale en privé : [SECURITY.md](SECURITY.md).

## Crédits

Le code de Sifflo a été entièrement créé avec des IA, dirigées par [Jules Moreau](https://github.com/julesmoreau62) : en majorité [Mistral Vibe](https://github.com/mistral-vibe), avec Claude (Anthropic) et Codex (OpenAI).

## Licence

Code sous licence [MIT](LICENSE). La police Barlow Condensed (`public/fonts/`) garde sa propre licence, la SIL Open Font License 1.1.
