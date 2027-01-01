# Sifflo · the app for amateur football clubs

**[Full documentation](https://sifflo.app/doc/)** · *Version française : [README.md](README.md).*

Sifflo is an installable web app (PWA) for amateur football (soccer) clubs: fixtures, squad call-ups, training, team messages, news, live scores and push notifications. It was built for French clubs, and runs on Next.js 16 and Supabase.

Each club installs Sifflo **for itself**, on its own accounts: one installation serves one club.

> **Want to be guided?** Give [GUIDE-IA.md](GUIDE-IA.md) to Claude Code, ChatGPT or another AI assistant. It is written in French for the assistant, which can answer you in your language.

> **The interface is in French only**, and so are the code comments, database messages and technical documentation. Dates use Paris time, and some features rely on French services (FFF, the French football federation, and HelloAsso payments).

<table>
<tr><td align="center"><img src=".github/images/matchs.jpg" width="220" alt="List of the club's upcoming matches"><br>Fixtures</td><td align="center"><img src=".github/images/direct.jpg" width="220" alt="Match in progress with scorers and reactions"><br>Live score</td><td align="center"><img src=".github/images/compo.jpg" width="220" alt="Players placed on the pitch in a 4-4-2"><br>Line-up</td></tr>
<tr><td align="center"><img src=".github/images/carte-joueur.jpg" width="220" alt="A player's statistics for the season"><br>Player card</td><td align="center"><img src=".github/images/dossiers.jpg" width="220" alt="Tracking of licences and payments"><br>Files and fees</td><td align="center"><img src=".github/images/planning.jpg" width="220" alt="The week's slots and conflicts to solve"><br>Pitch schedule</td></tr>
</table>

*The club, players and partners are made up. The interface is in French.*

## Features

- **Accounts approved by the club**, with combinable roles: club leader, coach, parent, player, supporter, treasurer and secretary.
- **Protection of minors enforced by the database**: shortened names, and dates of birth visible only to staff and parents.
- **Matches and training**: calendar, call-ups with replies and automatic reminders, absences, car sharing, line-ups, playing time, live score.
- **Club life**: messages, polls, news, events, volunteers, score predictions, partners, player cards (adults only).
- **Administration**: licence files, fees and payments, CSV exports, audit log, season rollover.
- **Patchy network**: pages already opened stay readable offline, and some actions are sent once the connection returns.

The [French README](README.md) has the full list.

## Self-hosting

This is the complete procedure in short form. The [French guide](AUTO-HEBERGEMENT.md) adds checks, backups and troubleshooting.

> **Not yet tested end to end.** The database steps, access rules and table restore were checked on a local PostgreSQL 17, and the build on a local machine. A full installation on new Supabase and Cloudflare accounts has not been done. Please report any step that fails.

You need Node.js 22.18+, a **new, empty** Supabase project, a Cloudflare account (ideally with a domain managed there), and an SMTP server. SMTP is required: Supabase's built-in email only reaches members of your Supabase team. Cloudflare's free plan should be enough to get started, but it has not been tested yet; the reference app ran on the Workers Paid plan ($5/month).

The examples use `app.myclub.org` as the app address. Without a domain, use `sifflo.<your-account>.workers.dev`; Cloudflare's shared cache has no effect there.

### 1. Get the code

Clone the repository, then run this in its folder:

```bash
npm ci
```

Put the club crest and a square 512 × 512 icon in `public/club/`. They will be served at `/club/crest.png` and `/club/icon-512.png`.

### 2. Set up the database

In the Supabase *SQL Editor*, run this **before any migration**. The migrations rely on default privileges that Supabase is phasing out for new projects. Row level security still controls who can see what.

```sql
alter default privileges for role postgres in schema public
  grant usage, select, update on sequences to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant select, insert, update, delete on tables to anon, authenticated, service_role;
alter default privileges for role postgres in schema public
  grant execute on functions to anon, authenticated, service_role;
```

Then apply **every** file in `supabase/migrations/`, in numerical order (there is no `0041`), **before creating any account or team**. Otherwise migration `0023` attaches that data to an automatically created club named "Mon club". Paste the files one by one into the *SQL Editor*, or use `psql` with the *Session pooler* address, without the password in it:

```bash
bash -c 'read -rp "Address: " URL; read -rsp "Password: " PGPASSWORD; echo; export PGPASSWORD
for f in supabase/migrations/*.sql; do
  echo "$f"; psql "$URL" -q -1 -v ON_ERROR_STOP=1 -f "$f" || exit 1
done'
```

If a file fails, it is rolled back and the script stops. Resume from that file: migrations cannot be replayed.

### 3. Set up authentication emails

In Supabase, under *Authentication*:

1. Enter your SMTP server and check the hourly sending limit.
2. Set *Site URL* to `https://app.myclub.org` and add `https://app.myclub.org/auth/confirm**` to *Redirect URLs*.
3. Replace the link in the *Reset Password* template:

   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">Choisir un nouveau mot de passe</a>
   ```

   and in the *Invite user* template:

   ```html
   <a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=invite">Choisir mon mot de passe</a>
   ```

### 4. Fill in the variables

```bash
node scripts/preparer-env.mjs
```

This creates `.env.production.local` with the notification keys and the daily task secret already generated. Do not regenerate them later: new notification keys unsubscribe every device. Fill in the empty lines, and never publish this file or the `.open-next/` folder, which contains a copy of its values:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | `sb_publishable_…` key |
| `SUPABASE_SECRET_KEY` | `sb_secret_…` key. **Secret**: it bypasses all access rules |
| `NEXT_PUBLIC_VAPID_PUBLIC_KEY` | public notification key |
| `VAPID_PRIVATE_KEY` | private notification key. **Secret** |
| `VAPID_SUBJECT` | `mailto:` followed by your contact address |
| `NEXT_PUBLIC_SITE_URL` | `https://app.myclub.org` |
| `CRON_SECRET` | daily task secret. **Secret** |

Check the file without displaying any value:

```bash
node scripts/preparer-env.mjs --verifier
```

### 5. Edit `wrangler.jsonc`

The file in the repository contains placeholder values. Change:

- `account_id`: your Cloudflare account;
- `placement.region`: your database region, such as `aws:eu-west-3` for Paris;
- `routes`: the app address, or remove the block if you have no domain.

```jsonc
"routes": [
  { "pattern": "app.myclub.org", "zone_name": "myclub.org", "custom_domain": true }
],
```

### 6. Deploy

```bash
npx wrangler login
```

```bash
npm run deploy
```

```bash
npx wrangler secret bulk .env.production.local
```

Until you create the club, the app answers with a message saying it does not exist yet ("le club n'est pas encore créé").

### 7. Create the club

```bash
node --env-file=.env.production.local scripts/creer-club.mjs --nom="US Exempleville" --court=USE --saison=2026-2027 --ecusson=/club/crest.png --icone=/club/icon-512.png --admin=president@example.org --siege="Club address" --rna=W000000000 --president="First Last" --contact=contact@example.org --hebergeur="First Last" --region="Union européenne (Paris, France)"
```

The person given in `--admin` receives an email to choose a password. Running the command again resends the invitation without changing the club. `--hebergeur` (who hosts the app) and `--region` fill in the legal pages; the region must follow "serveurs dans l'…" in the French sentence.

### Updating

Back up, get the new version, run `npm ci`, apply **only the new** migrations in order, then run `npm run deploy`. Nothing records the last migration applied, so note its number.

### Your responsibilities

You will be processing personal data, including data about minors. Review the privacy page, protect the keys and backups, and check the data protection rules that apply to you, such as GDPR.

## Development

```bash
npm run dev
```

Copy `.env.example` to `.env.local` and fill it in first. The app opens at http://localhost:3000. Use a separate Supabase project from your live one.

Before proposing a change, run:

```bash
npx tsc --noEmit
```

```bash
npx eslint src
```

```bash
npm run test:db
```

```bash
npm run test:sport
```

The [architecture overview](README.md#architecture) and [project rules](AGENTS.md) are in French.

## Contributing

Installation feedback, fixes and ideas: [CONTRIBUTING.md](CONTRIBUTING.md). Report vulnerabilities privately: [SECURITY.md](SECURITY.md).

## Credits

Sifflo's code was created entirely with AI, directed by [Jules Moreau](https://github.com/julesmoreau62): mostly [Mistral Vibe](https://github.com/mistral-vibe), with Claude (Anthropic) and Codex (OpenAI).

## License

The code is released under the [MIT License](LICENSE). The Barlow Condensed font (`public/fonts/`) keeps its own license, the SIL Open Font License 1.1.
