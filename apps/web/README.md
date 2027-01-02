# Calendar for the web

Internal document revision: rev.1. External version: 0.1.0. Last edited: 2027-01-02T08:31:37+00:00.

A web app for phones and computers that shows what Calendar's engine can do. Its household is invented, it has no server, and it keeps nothing except the chosen look.

You need Node.js 24, `clang`, `wasm-ld`, and the [Codi](https://github.com/GoreeCloud/codi) compiler that `.github/workflows/core.yml` names.

```bash
npm ci
CODI=<path to codi> npm run engine   # builds the engine for the page
npm run dev                          # try it
npm run check && npm run build       # the finished page is in build/
npx playwright-core install chromium firefox webkit
npm test
```

| Where | What |
| --- | --- |
| `src/lib/calendar.svelte.ts` | Everything that the page shows, asked of the engine |
| `src/lib/dates.ts`, `events.ts` | Which days a view shows, and where an event stands |
| `src/lib/household.ts` | The invented household |
| `src/routes/+page.svelte`, `src/app.css` | The page and its look |
| `scripts/` | The engine, and the worker that lets the page work without a connection |
