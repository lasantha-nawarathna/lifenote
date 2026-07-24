# Leafnote

A calm, light note-taking workspace inspired by the best parts of Evernote, Notion, and OneNote. Notes live in **notebooks**, notebooks live in colour-coded **categories**, and every note includes a created date, reminder date, and status.

## Features

- Colour-coded categories and nested notebooks
- Rich, distraction-free note editor
- Status, reminder, created date, and notebook metadata on every note
- Calendar view switchable between reminder and created dates
- Search, status filters, archive view, and responsive mobile layout
- PostgreSQL persistence with automatic schema setup and sample data
- Supabase PostgreSQL support through a server-only connection
- Browser local-storage fallback when the API is offline

## Run locally

Requirements: Node.js 20+, npm, Docker Desktop.

```bash
cp .env.example .env
docker compose up -d
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The API runs on port `3001`; PostgreSQL listens on host port `5433` (container port `5432`) to avoid conflicts with an existing local PostgreSQL installation.

To use Supabase instead of local Docker PostgreSQL, follow
[`database/SUPABASE.md`](database/SUPABASE.md).

## Production build

```bash
npm run build
npm start
```

The frontend build is written to `dist/`. Serve that folder with your preferred static host and route `/api` to the Node server.
