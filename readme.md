# CreditWise Loan Approval System

Manual loan approval is slow and inconsistent. CreditWise is a machine-learning system that scores a loan application and
returns an approval decision with its probability, served by a FastAPI backend and a React web app.

- **Backend:** FastAPI + a scikit-learn pipeline (logistic regression), deployed on **Render**
- **Frontend:** React + Vite + Tailwind CSS in `frontend/`, deployed on **Vercel**
- **Live app:** https://credit-wise-loan-approval-system-pj.vercel.app
- **Live API:** https://credit-wise-loan-approval-system-w8gq.onrender.com ([health](https://credit-wise-loan-approval-system-w8gq.onrender.com/api/v1/health), [docs](https://credit-wise-loan-approval-system-w8gq.onrender.com/docs)); see [Deployment](#deployment)
- **Exploration:** `CreditWiseLoanApproval.ipynb` (EDA and an early model comparison; not used in production)

---

## Architecture

```
Browser ──► Vercel (frontend/, static build)
              │  fetch, CORS
              ▼
           Render (FastAPI: app/)  ──loads──►  artifacts/model.joblib  (committed, 7.9 KB)

Local only:  data/train.csv  ──python train.py──►  artifacts/model.joblib + artifacts/metrics.json
```

| Path | What it is | In Git? |
|---|---|---|
| `app/` | FastAPI app: `/api/v1/health`, `/api/v1/schema`, `/api/v1/predict` | Yes |
| `app/features.py` | Single source of truth for model inputs (used by training and the API) | Yes |
| `train.py` | Trains the pipeline and writes `artifacts/` | Yes |
| `artifacts/model.joblib` | Fitted pipeline + metadata (feature list, training ranges, data hash). No training rows. | **Yes**, deployed as-is |
| `artifacts/metrics.json` | Evaluation metrics of the last local training run | No (git-ignored) |
| `data/train.csv` | Raw training data (1,000 applicant rows) | **No**, git-ignored, kept private |
| `frontend/` | React app ([details](frontend/README.md)) | Yes |
| `render.yaml` | Render Blueprint for the backend | Yes |
| `frontend/vercel.json` | Vercel build settings + SPA fallback | Yes |
| `tests/` | pytest suite for the API and CORS config | Yes |

Render never sees the training data: it installs dependencies and loads the committed `artifacts/model.joblib`.

---

## Model

| | |
|---|---|
| Model | Logistic regression inside one scikit-learn `Pipeline` (median/mode imputation, scaling, one-hot encoding) |
| Data | 1,000 rows; 50 without a label are dropped; 760 train / 190 test, stratified, seed 42 |
| Inputs | 18 applicant fields (income, credit score, debt-to-income, loan details, employment, etc.) |
| Version | `lr-7045ee59-s42` (first 8 chars of the training data's SHA-256 + seed) |

Held-out test results (`artifacts/metrics.json`):

| Accuracy | Precision | Recall | F1 | ROC AUC |
|---|---|---|---|---|
| 0.884 | 0.852 | 0.767 | 0.807 | 0.921 |

Training is reproducible: the same CSV and seed produce a byte-identical `model.joblib`.

### Known limitations

- **Gender and Marital_Status are model inputs.** Using them in credit decisions is a fairness and regulatory risk in
  many jurisdictions. They are kept for parity with the original dataset; remove them from `app/features.py` and
  retrain before any real-world use.
- **The 0.5 decision threshold is not tuned.** Only ~31% of training applications were approved, and the threshold has
  not been chosen against business costs of false approvals vs. false rejections.
- **Small dataset.** 950 labeled rows; the API flags inputs outside the training range as less reliable predictions.
- **No per-decision explanations.** The API returns a probability, not reasons. The "indicators to review" shown in the
  frontend on rejections are rule-of-thumb checks on the inputs, labeled as such.
- **Notebook vs. production.** The notebook is exploratory and has known preprocessing issues (it imputes missing
  labels and keeps `Applicant_ID` as a feature). The deployed model comes from `train.py`, which fixes both.

---

## Run locally

Requires Python 3.11 and Node.js 20.19+ or 22.12+ (required by Vite).

**Backend** (repository root, PowerShell):

```powershell
py -3.11 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

API docs: http://127.0.0.1:8000/docs

**Frontend** (second terminal):

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173. The frontend calls `http://127.0.0.1:8000` by default.

**Tests:** `.\.venv\Scripts\python.exe -m pytest` (backend) and `npm run build` in `frontend/` (type-check + build).

---

## Update the model

The training CSV is private and never committed. To retrain:

```powershell
# 1. Point at the data (or place it at data/train.csv)
$env:CREDITWISE_DATA_PATH = "C:\path\to\loan_approval_data.csv"

# 2. Train: writes artifacts/model.joblib and artifacts/metrics.json, prints metrics
.\.venv\Scripts\python.exe train.py

# 3. Check the API still passes
.\.venv\Scripts\python.exe -m pytest

# 4. Commit only the model and push; Render redeploys automatically
git add artifacts/model.joblib
git commit -m "model: retrain on <describe data change>"
git push origin main
```

Notes:

- `.gitignore` allows exactly `artifacts/model.joblib`; `metrics.json` and the CSV stay ignored.
- `model.joblib` only loads with the scikit-learn version pinned in `requirements.txt` (`1.9.1`). If you change that
  pin, retrain and commit the model in the same commit.
- If you add, remove or rename an input in `app/features.py`, retrain: the API refuses to load a model whose feature
  list doesn't match (`/api/v1/health` then returns 503).

---

## Deployment

| | Backend (Render) | Frontend (Vercel) |
|---|---|---|
| URL | https://credit-wise-loan-approval-system-w8gq.onrender.com | https://credit-wise-loan-approval-system-pj.vercel.app |
| Config file | `render.yaml` (repo root) | `frontend/vercel.json` |
| Root directory | Repo root | `frontend` |
| Install / build | `pip install -r requirements.txt` | `npm ci`, then `npm run build` |
| Start / output | `uvicorn app.main:app --host 0.0.0.0 --port $PORT` | Static files in `dist` |
| Health check | [`/api/v1/health`](https://credit-wise-loan-approval-system-w8gq.onrender.com/api/v1/health) | n/a |
| Environment | `PYTHON_VERSION=3.11.9`, `CREDITWISE_CORS_ORIGINS` | `VITE_API_BASE_URL` |

No secrets are stored in the repo. `.env`, `.env.local` and other `.env.*` files are git-ignored; only `.env.example`
files with placeholder values are committed. Set real values in the Render and Vercel dashboards.

### Backend (Render)

In Render choose **New → Blueprint** and select this repo; it reads `render.yaml`. Or create a **Web Service**
manually with the build, start and health-check values from the table above (runtime: Python).

| Variable | Value | Notes |
|---|---|---|
| `PYTHON_VERSION` | `3.11.9` | Set in `render.yaml`. Render's default Python is newer than the tested pins. |
| `CREDITWISE_CORS_ORIGINS` | `https://credit-wise-loan-approval-system-pj.vercel.app` | **Required** for the deployed frontend. Comma- or space-separated list of exact origins. Trailing slashes, paths and quotes are normalized. |
| `CREDITWISE_CORS_ORIGIN_REGEX` | `^https://<your-project>-[a-z0-9-]+\.vercel\.app$` | Optional. Allows Vercel preview deployments. |
| `CREDITWISE_MODEL_PATH` | `artifacts/model.joblib` | Optional; this is the default. |

CORS behavior:

- If `CREDITWISE_CORS_ORIGINS` is unset, only local dev origins are allowed (`localhost` and `127.0.0.1` on ports
  5173, 3000, 5500 and 8080), so a deployed Vercel site is blocked.
- Once it is set, it **replaces** those defaults. To also call the Render API from a local frontend, list that origin
  too, e.g. `https://credit-wise-loan-approval-system-pj.vercel.app,http://localhost:5173`.
- The startup log prints the effective list: `CORS allowed origins: [...]`. Check it first when the browser reports a
  CORS error.

Other behavior:

- The model is loaded from the committed `artifacts/model.joblib`; Render never needs the training data.
- `/api/v1/health` returns `200 {"status":"ok","model_loaded":true,...}`, or `503` if the model failed to load, so a
  broken model fails the deploy's health check instead of serving errors.
- Pushes to `main` redeploy the backend, except commits that only touch `frontend/`, Markdown files or the notebook
  (`buildFilter` in `render.yaml`).
- **Free-tier cold start:** the free plan sleeps after a period of inactivity, and the first request afterwards can
  take up to about a minute. The frontend allows for this (see below).

### Frontend (Vercel)

Import the repo in Vercel with:

| Setting | Value |
|---|---|
| Root Directory | `frontend` |
| Framework Preset | Vite |
| Install Command | `npm ci` |
| Build Command | `npm run build` |
| Output Directory | `dist` |
| Environment variable | `VITE_API_BASE_URL=https://credit-wise-loan-approval-system-w8gq.onrender.com` |

The build settings are also pinned in `frontend/vercel.json`, which adds an SPA fallback to `index.html`.

- `VITE_API_BASE_URL` is **baked in at build time**. After changing it, redeploy, or the site keeps calling the old URL
  (or `http://127.0.0.1:8000` if it was never set). It ends up in the public JavaScript bundle, so it must only ever
  hold a public URL.
- `npm ci` requires `frontend/package-lock.json` to match `package.json`. After changing dependencies, run
  `npm install` and commit the updated lockfile.
- Cold-start handling: API requests time out after **60 seconds**. If a request takes more than **4 seconds**, the app
  shows **"Waking up the server…"** and the header pill reads **"Waking server…"**. The pill re-checks
  `/api/v1/health` every 30 seconds.

### First deployment order

1. Deploy the backend on Render and copy its URL.
2. Deploy the frontend on Vercel with `VITE_API_BASE_URL` set to that URL, and copy the Vercel URL.
3. In Render, set `CREDITWISE_CORS_ORIGINS` to the Vercel URL and save; Render redeploys the service.
4. Run the smoke test below.

### Post-deploy smoke test

1. **API:** open https://credit-wise-loan-approval-system-w8gq.onrender.com/api/v1/health. Expect
   `{"status":"ok","model_loaded":true,"model_version":"lr-7045ee59-s42"}`. The first request after idle can take up
   to a minute.
2. **API Online:** open https://credit-wise-loan-approval-system-pj.vercel.app. The header pill should turn green and read **API Online**; on a cold start it
   shows **Waking server…** first. If it reads **API Offline**, see Troubleshooting.
3. **Theme toggle:** click the sun/moon button in the header. The page switches between dark and light mode, and the
   choice survives a page reload.
4. **Approved flow:** click **Load Low-Risk** (Approved preset), then **Run risk analysis**. After the analysis steps,
   the result panel shows **APPROVED** with an approval probability of about 99.8% and model version
   `lr-7045ee59-s42`.
5. **Optional rejected flow:** click **Load High-Risk**, then **Run risk analysis**. Expect **REJECTED**.
6. **Console:** browser DevTools should show no CORS or network errors.

#### Last run: 2026-12-22 (all passed)

Headless Chrome against https://credit-wise-loan-approval-system-pj.vercel.app, deployed from commit `2fa45b0`:

| Check | Result |
|---|---|
| Header status pill | **API Online** after 2.6 s (backend already awake) |
| Theme toggle | Dark → light → dark; light background `rgb(245, 247, 252)` applied |
| Load Low-Risk → Run risk analysis | **APPROVED**, approval probability **99.8%**, model `lr-7045ee59-s42` |
| API calls | `GET /api/v1/schema` 200, `GET /api/v1/health` 200, `OPTIONS /api/v1/predict` 200, `POST /api/v1/predict` 200 |
| CORS | Every API response returned `Access-Control-Allow-Origin: https://credit-wise-loan-approval-system-pj.vercel.app` |
| Console / network | 0 console errors, 0 failed requests |

### Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Browser console: CORS error; header shows **API Offline** | Vercel origin missing from `CREDITWISE_CORS_ORIGINS` | Add the exact Vercel URL in Render; check the `CORS allowed origins` startup log line |
| Deployed site calls `127.0.0.1:8000` | `VITE_API_BASE_URL` unset at build time | Set it in Vercel and redeploy |
| Vercel build: `npm ci` fails with "package.json and package-lock.json ... are in sync" | Lockfile out of date | Run `npm install` in `frontend/`, commit `package-lock.json` |
| Header shows **Model Unavailable**; health returns 503 | `model.joblib` missing, scikit-learn version mismatch, or feature list changed | Retrain locally, commit `artifacts/model.joblib`, push |
| First load shows **Waking up the server…** | Render free instance was asleep | Expected; wait up to a minute |
| Render deploy fails its health check | Model failed to load, or wrong Health Check Path | Health Check Path must be `/api/v1/health` |

---

## API

| Method | Path | Purpose |
|---|---|---|
| GET | `/api/v1/health` | Liveness + model status (`200` / `503`) |
| GET | `/api/v1/schema` | Field types, allowed values and ranges (the frontend builds its form from this) |
| POST | `/api/v1/predict` | Score an application; returns `approved`, `probability`, `threshold`, `model_version`, `warnings` |

Error responses use `{"error": {"code", "message", "fields": [{"field", "message"}]}}` (the health check's 503 instead
returns its normal status body with `"model_loaded": false`). Interactive docs: `/docs`.

---

## Author

**Rishi Dubey**
B.Tech ECE, NIT Patna
