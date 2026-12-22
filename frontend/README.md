# CreditWise frontend

React 19 + Vite + TypeScript + Tailwind CSS 4 + Lucide. Single page that talks to the FastAPI backend in the repository root.

## Run locally

Backend (terminal 1, repository root; the trained model is committed in `artifacts/model.joblib`):

```
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

Frontend (terminal 2):

```
cd frontend
npm install
npm run dev                          # http://localhost:5173
```

The API URL defaults to `http://127.0.0.1:8000`, so no env file is needed for local dev. To point at another backend,
create `frontend/.env.local` (git-ignored) with `VITE_API_BASE_URL=<url>`. `.env.example` documents the variable with a
placeholder value; Vite does not read it.

If you serve the frontend from an origin other than `localhost`/`127.0.0.1` on ports 5173, 3000, 5500 or 8080, add
that origin to the backend's `CREDITWISE_CORS_ORIGINS`.

## Deployment (Vercel)

The backend runs on Render at https://credit-wise-loan-approval-system-w8gq.onrender.com
(health: [`/api/v1/health`](https://credit-wise-loan-approval-system-w8gq.onrender.com/api/v1/health)). The frontend is live at https://credit-wise-loan-approval-system-pj.vercel.app. Full details,
including the Render side, are in the [root README](../readme.md#deployment).

| Vercel setting | Value |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment variable | `VITE_API_BASE_URL=https://credit-wise-loan-approval-system-w8gq.onrender.com` |

These settings are pinned in `vercel.json`, along with an SPA fallback to `index.html`.

- `VITE_API_BASE_URL` is baked in at build time and is public (it ends up in the JavaScript bundle). Redeploy after
  changing it. Never put secrets in `VITE_*` variables.
- The backend only accepts browser requests from origins listed in its `CREDITWISE_CORS_ORIGINS` (Render dashboard).
  It must contain the exact Vercel origin, currently `https://credit-wise-loan-approval-system-pj.vercel.app`.
- `npm ci` needs `package-lock.json` in sync with `package.json`: after changing dependencies, run `npm install` and
  commit the lockfile.
- The Render free plan sleeps when idle. Requests wait up to 60 s; after 4 s the app shows "Waking up the server…"
  and the header pill reads "Waking server…".

### Post-deploy smoke test

1. Open the backend health URL above; expect `{"status":"ok","model_loaded":true,...}` (up to a minute on a cold start).
2. Open https://credit-wise-loan-approval-system-pj.vercel.app. The header pill reads **API Online** (after **Waking server…** on a cold start).
3. Click the sun/moon theme toggle: the page switches between dark and light, and the choice survives a reload.
4. Click **Load Low-Risk**, then **Run risk analysis**: the result shows **APPROVED**, about 99.8%, model
   `lr-7045ee59-s42`.
5. Optionally **Load High-Risk** → **Run risk analysis**: expect **REJECTED**. DevTools should show no CORS errors.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run build` | Type-check (`tsc -b`) and production build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | oxlint |

## How it works

- On load it calls `GET /api/v1/health` (status pill, re-checked every 30 s) and `GET /api/v1/schema`.
- The form is rendered from the schema: field types, allowed values, and bounds all come from the API, and client-side
  messages match the backend's wording. Fields the backend adds later appear automatically under "Additional details".
- `src/lib/form.ts` only adds presentation (labels, icons, section grouping) and the two demo presets.
- Results come from `POST /api/v1/predict`. Loan-to-income and debt burden are computed in the browser from the inputs.
  The "Indicators to review" on a rejection are rule-of-thumb checks on the inputs, labelled as such in the UI; the API does
  not return per-feature explanations.
- Theme: saved choice in `localStorage` (`creditwise-theme`), otherwise the OS setting. An inline script in `index.html`
  applies it before first paint.

```
src/
  App.tsx                  page state: schema loading, validation, submission, result phases
  lib/api.ts               typed API client and error handling
  lib/form.ts              schema-driven form model, validation, presets
  lib/insights.ts          derived metrics, indicators, advice copy
  lib/theme.ts             light/dark theme hook
  components/              Header, Backdrop, form fields, sections, result panel, UI primitives
```
