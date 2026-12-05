# PartsPantas

Fast parts, fast service — built with Next.js 15 (App Router), TypeScript, Tailwind CSS, Drizzle ORM (libsql), and the Telegram Bot API.

## Setup

1. Install dependencies:

   ```bash
   npm install
   ```

2. Create your local environment file:

   ```bash
   cp .env.example .env
   ```

   Then fill in the values. See [.env.example](.env.example) for the full list:

   | Variable | Purpose |
   | --- | --- |
   | `TELEGRAM_BOT_TOKEN` | Telegram bot token from [@BotFather](https://t.me/BotFather) |
   | `TELEGRAM_BOT_USERNAME` | Bot username (without the `@`) |
   | `TELEGRAM_WEBHOOK_SECRET` | Shared secret used to verify Telegram webhook requests |
   | `APP_PASSWORD` | Password for the app's login |
   | `SESSION_SECRET` | Secret used to sign session cookies |
   | `APP_URL` | Public base URL of the deployed app |
   | `DATABASE_URL` | `file:./data/app.db` for local SQLite, or a Turso connection URL |
   | `DATABASE_AUTH_TOKEN` | Turso auth token (leave empty for local SQLite) |

   By default the app uses a local SQLite file at `data/app.db`. Set `DATABASE_URL`
   (and `DATABASE_AUTH_TOKEN`) to point at Turso instead.

3. Create the database schema:

   ```bash
   npm run db:migrate
   ```

4. Seed the database (optional):

   ```bash
   npm run seed
   ```

## Development

```bash
npm run dev
```

Open http://localhost:3000 in your browser.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Production build |
| `npm run start` | Start the production server |
| `npm run lint` | Run ESLint |
| `npm run db:generate` | Generate Drizzle migration files |
| `npm run db:migrate` | Push the schema to the database (`drizzle-kit push`) |
| `npm run seed` | Seed the database |
| `npm run db:reset` | Reset the database (asks you to type `RESET` unless `--yes` is passed) |
| `npm run set-webhook` | Register the Telegram webhook |
| `npm run test` | Run tests (`tsx --test tests/*.test.ts`) |

## Resetting the database

```bash
npm run db:reset            # interactive: type RESET to confirm
npm run db:reset -- --yes   # skip the confirmation prompt
```

## Tech stack

- [Next.js 15](https://nextjs.org/) (App Router) + TypeScript
- [Tailwind CSS](https://tailwindcss.com/)
- [Drizzle ORM](https://orm.drizzle.team/) with [libsql](https://docs.turso.tech/) — local SQLite file at `data/app.db`, switchable to Turso via `DATABASE_URL` / `DATABASE_AUTH_TOKEN`
- [Telegram Bot API](https://core.telegram.org/bots/api) called with plain `fetch`
