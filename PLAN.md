# Plan — Serdar Plastik PlayStation FIFA 2027 Tournament

1. ✅ Read the Excel file and check it (players, groups, pairings, dates, duplicate match numbers)
2. ✅ Netlify Database schema plus a seed migration holding all Excel data (100 matches, each with a unique `code`)
3. ✅ Shared logic: standings (3/1/0 points; ties broken by goal difference, then goals scored, then the Excel order) and automatic knockout pairings
4. ✅ Server functions for reading, admin login (`ADMIN_PASSWORD`) and editing matches, players and categories
5. ✅ UI: home page with category selection, plus category pages with Fixtures, Standings, Results, Bracket and Players tabs, and the edit dialogs
6. ⬜ **`/rapor` import report page**: build `src/routes/rapor.tsx` to show the output of `buildReport()` from `src/lib/report.ts`. The page is already linked from the header and home page.
7. ⬜ Set `ADMIN_PASSWORD` in the environment variables, then test the full flow (score entry, standings, knockout)
8. ⬜ Run typecheck and lint, then remove the template's example files
