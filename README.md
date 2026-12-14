# Serdar Plastik PlayStation FIFA 2027 Turnuvası

Fixture, standings, results and knockout-bracket app for two categories, employees (Çalışanlar: 24 players, 68 matches) and students (Öğrenciler: 16 players, 32 matches). The data was imported once from the Excel file. From then on, all management happens inside the app.

**Technologies:** TanStack Start (React 19), Tailwind CSS 4, shadcn/ui, Netlify Database (Postgres + Drizzle ORM), Netlify.

## Running locally
```bash
pnpm install
netlify dev --port 8889
```
Admin login requires the `ADMIN_PASSWORD` environment variable.

## Roadmap
See `PLAN.md`. The main remaining item is the `/rapor` import report page.
