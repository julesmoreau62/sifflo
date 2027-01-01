# Contribuer à Sifflo

*English: issues and pull requests in English are welcome. The code, comments and interface are in French. See [how to contribute](https://sifflo.app/doc/#contribuer).*

Les corrections, les idées et surtout les **retours d'installation** sont les bienvenus.

## Signaler un problème

Ouvre un [ticket](https://github.com/julesmoreau62/sifflo/issues) avec l'étape du guide ou la page concernée, ce que tu attendais, et le message d'erreur.

**Un ticket est public.** N'y mets ni clé, ni mot de passe, ni capture montrant de vrais joueurs. Pour une faille de sécurité, suis [SECURITY.md](SECURITY.md).

## Proposer une modification

1. Pour un changement important, ouvre d'abord un ticket pour en parler.
2. Crée une copie du dépôt (*fork*) et une branche.
3. Prépare l'appli en local : [Travailler en local](https://sifflo.app/fr/doc/#local). Utilise une base d'essai, jamais celle d'un vrai club.
4. Vérifie ton travail :

   ```bash
   npx tsc --noEmit
   npx eslint src
   npm run test:db
   npm run test:sport
   npm run test:demo
   ```

5. Propose une *pull request* qui explique ce qui change et pourquoi.

## Règles du projet

- Interface, commentaires et messages de commit en français. L'appli tutoie.
- La sécurité reste dans la base : toute nouvelle table a ses règles d'accès et ses tests.
- Jamais de nom complet ni de date de naissance d'un mineur hors de l'encadrement.
- Une migration déjà publiée ne se modifie pas : ajoute un nouveau fichier.
- Pas de nom de club en dur, pas de clé ni de vraie donnée dans le dépôt.

Le détail est dans [AGENTS.md](AGENTS.md), que les assistants de code lisent aussi.

Ta contribution est publiée sous la même [licence MIT](LICENSE) que le projet.
