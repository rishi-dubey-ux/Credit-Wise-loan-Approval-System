# CreditWise frontend

React 19 + Vite + TypeScript + Tailwind CSS 4 + Lucide. Single page that talks to the FastAPI backend in the repository root.

## Run

Backend (terminal 1, repository root):

```
pip install -r requirements.txt
python train.py                      # once per checkout; needs the CSV (CREDITWISE_DATA_PATH or data/train.csv)
uvicorn app.main:app --reload --port 8000
```

Frontend (terminal 2):

```
cd frontend
npm install
npm run dev                          # http://localhost:5173
```

The API URL defaults to `http://127.0.0.1:8000`. To change it, copy `.env.example` to `.env.local` and set `VITE_API_BASE_URL`.
If you serve the frontend from an origin other than localhost/127.0.0.1 on ports 5173, 3000, 5500 or 8080, add it to the backend's
`CREDITWISE_CORS_ORIGINS`.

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
