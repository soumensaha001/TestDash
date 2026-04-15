# TestDash — Hackathon 2027 Complete Documentation

## Project Overview

TestDash is a self-contained testing dashboard for evaluating AI models, cloud microservice resilience, and REST APIs — all running locally via Docker Compose. It was built for a hackathon demonstration of end-to-end quality assurance tooling.

The project demonstrates three critical testing domains:

1. **AI Model Testing** — Evaluate an ML model for accuracy, explainability (SHAP), adversarial robustness, fairness, and data drift. Compare an unoptimized v1 model against an optimized v2 model to show the impact of improvements.
2. **Cloud Chaos Testing** — Discover running Docker containers, inject failure scenarios (kill, pause, CPU stress, memory stress, network latency, packet loss), and measure resilience metrics. Compare a fragile architecture against a resilient one.
3. **API Testing** — Load an OpenAPI 3.0 spec, auto-generate hundreds of test cases across positive / negative / edge / security categories, execute them, and review pass/fail results with root cause analysis.

A fourth section, **Systems Under Test (SUT) Explorer**, allows live interaction with all demo backends directly from the dashboard.

---

## Architecture

```
Browser (port 3000)
  └── React + Vite + Tailwind + Recharts frontend

Backend API (port 8000)
  └── FastAPI + uvicorn
      ├── /ai/*         → ai_evaluator.py  (sklearn, scipy, shap)
      ├── /cloud/*      → chaos_engine.py  (docker SDK)
      └── /apitesting/* → test_generator.py (httpx, pyyaml)

Systems Under Test
  ├── sample-model (port 8001)  — Titanic ML classifier (scikit-learn)
  ├── sample-api   (port 8002)  — Bookstore REST API (FastAPI in-memory)
  ├── svc-users    (port 8010)  — Microservice: user management
  ├── svc-orders   (port 8011)  — Microservice: order management
  └── svc-inventory(port 8012)  — Microservice: inventory management

Docker bridge network: testdash-net
```

All services communicate over the `testdash-net` Docker bridge network by service name. The backend container mounts `/var/run/docker.sock` to control containers for chaos experiments.

---

## Repository Structure

```
testing-dashboard/
├── docker-compose.yml           — Orchestrates all 7 services
├── .env.example                 — Environment variable template
├── README.md                    — Quick start guide
├── DOCUMENTATION.md             — This file
│
├── frontend/                    — React + Vite application
│   ├── Dockerfile               — Multi-stage: node build → nginx:alpine
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── index.html
│   └── src/
│       ├── main.jsx             — React root + BrowserRouter
│       ├── App.jsx              — Layout + Routes (/sut, /ai, /cloud, /api)
│       ├── index.css            — Tailwind + custom utility classes
│       ├── utils/
│       │   └── apiClient.js     — Axios client for backend API
│       ├── components/
│       │   └── Sidebar.jsx      — Left nav with 4 route links
│       └── pages/
│           ├── SUTExplorerPage.jsx   — Live interaction with demo systems
│           ├── AITestingPage.jsx     — AI model evaluation + comparison
│           ├── CloudTestingPage.jsx  — Chaos engineering + comparison
│           └── APITestingPage.jsx    — OpenAPI test generation + execution
│
├── backend/                     — FastAPI backend
│   ├── Dockerfile
│   ├── requirements.txt
│   └── app/
│       ├── main.py              — FastAPI app, CORS, router registration
│       ├── routers/
│       │   ├── ai_testing.py    — POST /ai/evaluate, GET /ai/defaults
│       │   ├── cloud_testing.py — GET /cloud/services, POST /cloud/chaos, etc.
│       │   └── api_testing.py   — parse/generate/execute endpoints
│       └── services/
│           ├── ai_evaluator.py  — Full ML evaluation pipeline
│           ├── chaos_engine.py  — Docker SDK + simulated profiles
│           └── test_generator.py — OpenAPI → test cases
│
├── sample-model/                — Titanic ML model server
│   ├── Dockerfile
│   ├── requirements.txt
│   └── server.py                — Original + versioned model endpoints
│
├── sample-api/                  — Bookstore REST API
│   ├── Dockerfile
│   ├── requirements.txt
│   └── server.py                — CRUD endpoints, seed data
│
└── microservices/
    ├── users/    server.py + Dockerfile     (port 8010)
    ├── orders/   server.py + Dockerfile     (port 8011)
    └── inventory/ server.py + Dockerfile   (port 8012)
```

---

## Service Reference

### Frontend (port 3000)

Nginx serving the built React SPA. Proxies all `/ai/*`, `/cloud/*`, `/apitesting/*` requests to the backend at port 8000 (configured via `VITE_BACKEND_URL` environment variable, defaults to `http://localhost:8000`).

**Routes:**
- `/sut` (default) — Systems Under Test Explorer
- `/ai` — AI Model Testing
- `/cloud` — Cloud Chaos Testing
- `/api` — API Testing

### Backend (port 8000)

FastAPI application. Swagger UI at `http://localhost:8000/docs`.

**Endpoints:**

| Method | Path | Description |
|---|---|---|
| GET | /health | Service health check |
| GET | /ai/defaults | Returns default model + dataset URLs |
| POST | /ai/evaluate | Run full ML evaluation pipeline |
| GET | /cloud/services | List all project Docker containers |
| POST | /cloud/chaos | Fire a chaos experiment |
| GET | /cloud/status/{job_id} | Poll experiment status + live timeline |
| GET | /cloud/results/{job_id} | Get final experiment results |
| POST | /cloud/restore/{service} | Restart/unpause a container |
| GET | /apitesting/demo-spec-url | Returns sample API spec URL |
| POST | /apitesting/parse | Parse OpenAPI spec → endpoint tree |
| POST | /apitesting/generate | Generate all test cases from spec |
| POST | /apitesting/execute | Execute selected test IDs |
| POST | /apitesting/execute-all | Execute all generated tests |

### Sample Model (port 8001)

Titanic survival classifier. Trains a RandomForestClassifier on synthetic data at startup.

**Endpoints:**

| Method | Path | Description |
|---|---|---|
| GET | /health | Health check |
| GET | /schema | Feature names and types |
| GET | /dataset | Full dataset (features + labels + metadata) |
| POST | /predict | Predict survival for given feature vectors |
| GET | /feature-importance | Feature importances array |
| GET | /model-info | Model hyperparameters |
| GET | /models/{version}/schema | Versioned schema (version: bad or good) |
| GET | /models/{version}/dataset | Versioned dataset |
| POST | /models/{version}/predict | Versioned predict |
| GET | /models/{version}/feature-importance | Versioned feature importances |
| GET | /models/{version}/model-info | Versioned model metadata |

**Model Versions:**
- `bad` — 3 estimators, max_depth=2, trained on 30% label-noisy data. Produces ~62% accuracy, high fairness gap, poor robustness.
- `good` — 100 estimators, max_depth=6, clean labels. Produces ~80% accuracy, good fairness, high robustness.

**Feature Schema:**
```
Pclass    int   (1=1st class, 2=2nd, 3=3rd)
Sex       int   (0=male, 1=female)
Age       float (years, range 1–80)
SibSp     int   (siblings/spouses aboard)
Parch     int   (parents/children aboard)
Fare      float (ticket price, range 5–512)
Embarked  int   (0=Southampton, 1=Cherbourg, 2=Queenstown)
Target: Survived (0=No, 1=Yes)
Protected attribute: Sex (index 1)
```

### Sample API (port 8002)

Bookstore REST API. OpenAPI spec at `http://localhost:8002/openapi.json`. Swagger UI at `http://localhost:8002/docs`.

Seed data: George Orwell (1984, Animal Farm), J.K. Rowling (Harry Potter).

**Endpoint groups:**
- `GET/POST /books` — List and create books
- `GET/PUT/DELETE /books/{id}` — Get, update, delete a book
- `GET /books/search` — Filter by `q`, `genre`, `minPrice`, `maxPrice`
- `GET/POST /authors` — List and create authors
- `GET /authors/{id}` — Get author
- `GET /authors/{id}/books` — Books by author
- `GET/POST /orders` — List and create orders
- `GET /orders/{id}` — Get order
- `GET /orders/{id}/items` — Order line items
- `GET /health` — Health check

### Microservices

All three microservices expose `/health`, `/metrics` (random simulated metrics), and their domain CRUD endpoints.

| Service | Port | Endpoints |
|---|---|---|
| svc-users | 8010 | GET/POST /users, GET/DELETE /users/{id}, GET /users/{id}/profile |
| svc-orders | 8011 | GET/POST /orders, GET/DELETE /orders/{id}, GET /orders/{id}/items |
| svc-inventory | 8012 | GET/POST /inventory, GET/PUT/DELETE /inventory/{id} |

Seed data in each service covers 3–5 items. All use in-memory dicts (no persistence across restarts).

---

## How to Run

### Prerequisites
- Docker Desktop running
- At least 4 GB RAM allocated to Docker
- Ports 3000, 8000–8002, 8010–8012 not in use

### Start all services
```bash
cd testing-dashboard
docker compose up --build
```

### Access points
| Service | URL |
|---|---|
| Dashboard | http://localhost:3000 |
| Backend API docs | http://localhost:8000/docs |
| ML Model API | http://localhost:8001/docs |
| Bookstore API | http://localhost:8002/docs |
| Users service | http://localhost:8010/docs |
| Orders service | http://localhost:8011/docs |
| Inventory service | http://localhost:8012/docs |

### Stop
```bash
docker compose down
```

### Rebuild a single service
```bash
docker compose up --build backend
docker compose up --build sample-model
```

---

## Feature Deep-Dive

### AI Model Evaluation Pipeline

Located in `backend/app/services/ai_evaluator.py`.

When `POST /ai/evaluate` is called with a `model_url`, the evaluator:

1. Fetches `{model_url}/dataset` — gets features matrix (X), labels (y), class names, protected attribute info
2. Sends all rows to `{model_url}/predict` to get predictions + probabilities
3. Computes:
   - **Accuracy, Precision, Recall, F1 (weighted)** via sklearn
   - **AUC-ROC** via sklearn roc_auc_score
   - **Confusion matrix** via sklearn
   - **ROC curve** sampled to 50 (FPR, TPR) points
   - **Per-class metrics** (precision, recall per class)
   - **SHAP/Feature importance** — fetched from `{model_url}/feature-importance`
   - **Adversarial robustness** — perturbs features at 3 noise levels (σ×0.1, σ×0.5, σ×1.0) using Gaussian noise, re-evaluates accuracy at each level, computes robustness_score = mean remaining accuracy
   - **Fairness** — groups data by protected attribute (Sex), computes per-group accuracy, demographic parity gap, equalized odds gap
   - **Data drift** — KS-test comparing first half vs second half of dataset per feature, flags features with p < 0.05
   - **Suggestions** — rule-based: accuracy < 0.85 → suggest more data; AUC < 0.80 → class balancing; adversarial drop > 0.10 → adversarial training; drifted features → retrain; high fairness gap → fairness constraints

### Before/After AI Comparison Mode

The AI Testing page has a "Model Version" selector:
- **Original** — calls the default model URL as entered
- **v1 Unoptimized** — appends `/models/bad` to the base URL, evaluates the poorly-trained model
- **v2 Optimized** — appends `/models/good`, evaluates the well-trained model
- **Compare Both** — runs v1 and v2 evaluations in parallel, then renders a delta comparison table showing the improvement across all metrics

Delta table metrics: Accuracy, F1, AUC-ROC, Precision, Recall, Robustness, Fairness Gap, Suggestion count. Green arrows = improvement, red arrows = regression.

### Chaos Engineering

Located in `backend/app/services/chaos_engine.py`.

The chaos engine uses the Python `docker` SDK (via a mounted `/var/run/docker.sock`) to list and control containers. It uses `COMPOSE_PROJECT` environment variable to filter only project containers.

**Experiment types:**

| Experiment | Mechanism | Recovery |
|---|---|---|
| kill | `container.kill()` (SIGKILL) | Docker's restart policy |
| pause | `container.pause()` | `container.unpause()` after duration |
| cpu_stress | `yes > /dev/null` × 4 in background via exec_run | Kill background jobs |
| memory_stress | `python3 -c "bytearray(150MB)"` via exec_run | Process exits |
| network_latency | `tc qdisc add ... netem delay 2000ms` via exec_run | `tc qdisc del` |
| packet_loss | `tc qdisc add ... netem loss 50%` via exec_run | `tc qdisc del` |

Each experiment runs in a background thread. Status and timeline events are stored in the `JOBS` in-memory dict and polled by the frontend every 2 seconds.

**Simulated profiles** (for demo/comparison without real side-effects):
- `fragile` — Simulates an unprotected system: MTTR = 45s, availability = 87%, produces 6 remediation suggestions, cascading failure events in timeline
- `resilient` — Simulates a hardened system with circuit breakers and restart policies: MTTR = 3.2s, availability = 99.5%, minimal suggestions

When profile = `compare`, both profiles fire simultaneously in separate threads, and the frontend polls both job IDs in parallel then renders a side-by-side comparison.

### API Test Generator

Located in `backend/app/services/test_generator.py`.

Parses OpenAPI 3.0 YAML or JSON specs. For each endpoint + HTTP method, generates:

**Positive tests:** Valid requests for each required + optional parameter combination using realistic example values (derived from field name patterns: email, id, isbn, year, price, etc.).

**Negative tests:**
- Missing each required field individually → expect 4xx
- Wrong type per field (string where int expected, etc.) → expect 4xx
- Invalid enum values → expect 4xx

**Edge tests:**
- Empty string, 0, -1 for numeric fields
- Very long strings (1000 chars), unicode, emoji
- Null for optional nullable fields
- Minimum and maximum int values

**Security tests:**
- SQL injection: `' OR 1=1--`, `'; DROP TABLE books;--`
- XSS: `<script>alert(1)</script>`, `"><img src=x onerror=alert(1)>`
- Path traversal: `../../etc/passwd`

Each test case has: `id, endpoint, method, type, description, request_body, query_params, expected_status, actual_status, response_time_ms, passed, root_cause`.

Execution uses `httpx` async client. Root cause is derived from status code + response content (e.g., "Validation error: price must be > 0", "Resource not found").

---

## Demo Script (Hackathon Presentation)

### Step 1 — Show the Systems Under Test (~2 min)
1. Open `http://localhost:3000` — lands on SUT Explorer
2. Click "AI Model" tab — adjust sliders, click "Predict Survival" → show RadialBar probability
3. Click "Bookstore API" tab — browse books, search, add/delete
4. Click "Microservices" tab — show topology map with live health indicators, open metrics panel

**Message:** "These are all real running services we can interact with. Now let's test them."

### Step 2 — AI Model Testing: Before/After (~3 min)
1. Navigate to "AI Testing"
2. Click "Use Demo Model" to fill the URL
3. Select "v1 Unoptimized" → click "Run Evaluation" → show results:
   - Accuracy ~62%, red metrics, many suggestions
   - SHAP: Age/Fare dominate (Sex underweighted due to noise)
   - Fairness: large demographic parity gap
   - Suggestions: 4–5 high-priority cards
4. Select "Compare Both" → click "Run Comparison"
   - Delta table appears: +18% accuracy, lower fairness gap, fewer suggestions
   - Click "View v2 Optimized Details" to show improved metrics and cleaner SHAP

**Message:** "Our testing caught the issues, we fixed the model, and we can prove improvement."

### Step 3 — Cloud Chaos Testing: Before/After (~3 min)
1. Navigate to "Cloud Chaos"
2. Select any service (e.g., svc-users)
3. Select "Fragile v1" profile → select "Kill Container" → click "Fire Chaos!"
   - Watch timeline: cascading failures, MTTR = 45s, availability = 87%
   - 6 suggestions shown
4. Select "Resilient v2" profile → "Kill Container" → "Fire Chaos!"
   - Watch timeline: circuit breaker opens, auto-restart, MTTR = 3.2s
5. Select "Compare Both" → "Fire Comparison!"
   - Side-by-side timelines, Before vs After comparison table

**Message:** "Our testing revealed the weakness, we applied the fixes, and re-ran to confirm the improvement."

### Step 4 — API Testing (~2 min)
1. Navigate to "API Testing"
2. Click "Use Demo API" → spec loads, 75–80 test cases generated
3. Filter by "security" → show SQL injection + XSS tests
4. Click "Run All" → watch progress bar
5. Most pass; security tests pass because FastAPI validates input
6. Show any failures with root cause

**Message:** "Fully automated test coverage from just an API spec — no code needed."

---

## Environment Variables

| Variable | Default | Used By | Description |
|---|---|---|---|
| `SAMPLE_MODEL_URL` | `http://sample-model:8001` | backend | Internal URL to the ML model service |
| `SAMPLE_API_URL` | `http://sample-api:8002` | backend | Internal URL to the Bookstore API |
| `COMPOSE_PROJECT` | `testing-dashboard` | backend | Docker Compose project name for container filtering |
| `VITE_BACKEND_URL` | `http://localhost:8000` | frontend | Browser-accessible backend URL |
| `SERVICE_NAME` | service-specific | microservices | Service name reported in /health and /metrics |

---

## Key Libraries

### Backend `requirements.txt`
```
fastapi
uvicorn[standard]
httpx
python-multipart
scikit-learn
numpy
pandas
scipy
shap
docker
pyyaml
jsonschema
requests
```

### Sample Model `requirements.txt`
```
fastapi
uvicorn
scikit-learn
pandas
numpy
joblib
```

### Frontend `package.json`
```
react, react-dom, react-router-dom
recharts
axios
lucide-react
tailwindcss, postcss, autoprefixer
```

---

## Potential Issues and Fixes

| Issue | Cause | Fix |
|---|---|---|
| No services listed on Cloud page | Docker socket not mounted | Ensure `volumes: - /var/run/docker.sock:/var/run/docker.sock` in docker-compose.yml for backend |
| tc netem commands fail | iproute2 not installed in container | The engine auto-installs it via `apt-get install -y iproute2` before running tc |
| SHAP evaluation fails | shap not installed or model too large | The evaluator falls back to using `feature-importance` endpoint as SHAP approximation |
| Frontend shows CORS errors | Backend CORS not configured | All services have `allow_origins=["*"]` — verify VITE_BACKEND_URL matches actual backend port |
| API test positive cases fail | author_id uses placeholder | Expected: positive tests with placeholder IDs return 404, which the generator reports as root_cause. Real test suites would chain IDs between requests. |
| model evaluation: shape mismatch | Model expects 7 features | Ensure input has exactly 7 values: [Pclass, Sex, Age, SibSp, Parch, Fare, Embarked] |

---

## Future Enhancements

### AI Testing
- **Live model endpoint support** — accept any deployed ML model that implements the `/predict` + `/dataset` interface
- **SHAP explanations per prediction** — waterfall charts for individual predictions from SUT Explorer
- **Model registry** — store and compare evaluation runs over time with a PostgreSQL backend
- **Bias mitigation recommendations** — suggest specific reweighting or resampling strategies based on fairness analysis
- **Automated regression alerts** — compare new evaluation against a stored baseline and flag regressions

### Cloud Chaos
- **Real Pumba integration** — replace tc-in-container with Pumba sidecar for proper network emulation without requiring root in the application container
- **Kubernetes support** — add a Kubernetes chaos mode using the Python kubernetes client for pod-level chaos
- **Automated steady-state hypothesis** — define SLOs (availability > 99%, MTTR < 10s) and auto-pass/fail experiments against them
- **Cascade failure graph** — visualize inter-service dependencies and show which downstream services are affected
- **Chaos schedule** — run experiments on a cron schedule with email/Slack notification

### API Testing
- **AI-powered test data** — use an LLM to generate semantically meaningful test values (e.g., valid ISBNs, realistic prices)
- **Stateful test sequences** — chain requests, using IDs returned from POST responses in subsequent GET/DELETE calls
- **OpenAPI 3.1 support** — update the parser for the newer spec format
- **Fuzzing** — integrate Schemathesis or Hypothesis for property-based API fuzzing
- **Contract testing** — compare producer spec against consumer expectations using Pact
- **Performance baseline** — compute P50/P95/P99 response times across all endpoints

### General
- **Authentication** — JWT-based auth layer for team deployments
- **Persistent storage** — PostgreSQL for run history, test results, and trend analysis
- **Export** — Download evaluation reports as PDF or JSON
- **Webhooks** — Fire events to Slack/Teams when tests complete or regressions are detected
- **CI/CD integration** — GitHub Action / GitLab CI job that runs evaluations and fails the build on regression

---

## File Quick Reference

| File | Purpose |
|---|---|
| `docker-compose.yml` | Service orchestration, network, volumes, ports |
| `backend/app/main.py` | FastAPI app entrypoint |
| `backend/app/services/ai_evaluator.py` | ML evaluation logic |
| `backend/app/services/chaos_engine.py` | Docker chaos + simulated profiles |
| `backend/app/services/test_generator.py` | OpenAPI → test cases |
| `sample-model/server.py` | ML model server (original + versioned) |
| `sample-api/server.py` | Bookstore CRUD API |
| `frontend/src/pages/AITestingPage.jsx` | AI eval UI + compare mode |
| `frontend/src/pages/CloudTestingPage.jsx` | Chaos UI + profile comparison |
| `frontend/src/pages/APITestingPage.jsx` | API test UI |
| `frontend/src/pages/SUTExplorerPage.jsx` | Live SUT interaction |
| `frontend/src/utils/apiClient.js` | Axios API client |

---

*Last updated: Hackathon 2027 — TestDash v1.0*
