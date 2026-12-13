# KrishiProfit AI

**Sell your harvested crop where you actually earn the most — highest net profit, not highest board price.**

A farmer enters what they harvested and how they will move it. The app prices every nearby regulated market, subtracts transport, loading, mandi commission/cess, weighing charges and in-transit wastage, then ranks markets by **estimated net profit**.

This build has two parts:

* **Frontend** — plain HTML/CSS/JavaScript, no npm, no build step.
* **Backend** — optional server in `server/`. It uses Node.js only. You need Node 22 or later. You do not need `npm install`.

The server runs the whole app from one address. It gives real prices, forecasts, road routes, accounts, SMS queue, IVR text and dealer tenders. Without the server, the app still works from `file://` in demo mode.

---

## Run it — commands for the whole project

You need Node.js 22 or later. Check with `node --version`.

**Step 1 — set up settings (first time only):**

```bash
cp .env.example .env
# then edit .env: set DATA_GOV_IN_KEY, KP_ADMIN_MOBILE, KP_ADMIN_PASSWORD
```

On Windows use `copy .env.example .env` instead of `cp`.

**Step 2 — start the server (this also serves the web page):**

```bash
node server/server.js
```

Then open **http://localhost:8080** in your browser (port is `KP_PORT` in `.env` if you changed it).

**Optional — fetch real prices automatically each day:** set `KP_AUTO_FETCH=1` in `.env`, or as admin press **Fetch real prices now** in the Account tab.

**Frontend only (no server, demo mode):** just open `index.html` in Chrome / Edge / Firefox.

All browser data (profile, saved settings, imported price rows) stays in `localStorage`. Server data stays in `data/krishiprofit.db` (SQLite file). The `.env` file holds secrets — never share it.

---

## Backend (`server/`)

One process serves the page and the API, so there is no CORS problem. The database is SQLite (Node built-in `node:sqlite`).

```
server/server.js   HTTP server, routes, auth, static files
server/db.js       database tables and audit log
server/prices.js   daily real-price pull from data.gov.in (Karnataka) + demo seed
server/predict.js  price forecast (trend + day-of-week + arrivals)
server/routing.js  OSRM road routes, with straight-line estimate fallback
server/sms.js      SMS queue and IVR text (msg91 / twilio, or queue only)
server/loadEnv.js  reads .env
```

| API route | What it does |
|---|---|
| `GET /api/health` | server status and price coverage |
| `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me` | accounts (farmer / dealer / admin) |
| `GET /api/prices`, `GET /api/prices/series` | latest prices and one market+crop time series |
| `POST /api/prices/import` (admin) | save an imported price file to the server |
| `POST /api/prices/fetch` (admin) | pull real prices from data.gov.in now |
| `GET /api/predict?crop=&market=&days=` | automatic future-price forecast with low/high range |
| `GET /api/predict/all?crop=` | forecasts for all markets of a crop |
| `POST /api/route`, `POST /api/routes` | real road distance and drive time |
| `POST /api/recommend` | ranked markets by net profit (server) |
| `POST /api/sms/queue`, `GET /api/sms/list`, `POST /api/sms/flush` | SMS queue; sending needs provider keys in `.env` |
| `GET /api/ivr/best?crop=&lang=` | spoken best-market text + SSML in English / Kannada / Hindi |
| `POST /api/dealers`, `GET /api/dealers` | dealer tenders (post needs dealer/admin login) |
| `POST /api/dealers/dispute`, `GET /api/dealers/disputes` | raise and list disputes |
| `GET /api/admin/overview`, `/users`, `/audit` | admin console data |

**Forecast honesty:** the server forecast is a statistical estimate from past prices. It is not a promise. The low/high range shows the uncertainty.

**Real prices honesty:** without `DATA_GOV_IN_KEY`, prices stay `DEMO`. The app says so. With a key, the server pulls Karnataka prices from data.gov.in resource `9ef84268-d588-465a-a308-a864a43d0070`.

**SMS honesty:** without provider keys, SMS goes to the queue only. The app does not claim a sent SMS.

---

## What is implemented

| Area | Status |
|---|---|
| Farmer registration (name, mobile, village, taluk, district, state, language, farm location, land size) | ✅ device-local profile |
| Crop catalogue: 20 crops, varieties with price factors, grades A/B/C | ✅ |
| Quantity in kg / quintal / tonne, normalised to quintals | ✅ |
| Farm location by district centre or GPS / manual lat-lng | ✅ (GPS needs a secure context) |
| Nearby market discovery from 22 Karnataka APMC markets with coordinates | ✅ |
| Distance: haversine × road factor (default 1.25) + drive-time estimate | ✅ |
| Transport by vehicle type (capacity, ₹/km, number of trips) or farmer-supplied quote | ✅ |
| Mandi commission, cess, loading, unloading, weighing, wastage | ✅ configurable |
| Net profit, net per quintal, break-even modal price | ✅ |
| Ranked recommendation with "why this market" explanation | ✅ |
| Turn-by-turn navigation hand-off to Google Maps | ✅ |
| Price board with min/max/modal, arrivals, observation date, source, confidence | ✅ |
| CSV import with automatic column mapping (AGMARKNET / data.gov.in headers) | ✅ |
| Optional live data.gov.in connector (own API key) with explicit error reporting | ✅ |
| Lightweight price trend forecast (least squares over recent observations) | ✅ documented as a statistical baseline, not machine learning |
| Kannada / Hindi interface for the farmer-facing labels | ✅ en / kn / hi in `js/i18n.js` |
| Accounts, roles, admin console, SMS/IVR, dealer features | ✅ in backend (`server/`); see Backend section |

---

## How the recommendation is calculated

All money in ₹, all prices **per quintal (100 kg)** — the Indian mandi convention.

```
qtyQtl        = quantity in kg / 100
factor        = gradeFactor(A=1.00, B=0.92, C=0.82) × varietyFactor(crop variety)
expectedPrice = priceUsedForPlanning × factor          ← quality-adjusted
saleValue     = qtyQtl × expectedPrice

trips         = ceil(qtyQtl / vehicleCapacity)
roadKm        = greatCircleKm × 1.25                    ← road factor
transport     = trips × roadKm × (returnTrip ? 2 : 1) × ratePerKm
loading       = qtyQtl × (loading + unloading per qtl)
commission    = saleValue × commissionPct / 100
cess          = saleValue × cessPct / 100
wastage       = saleValue × wastagePct / 100
other         = qtyQtl × miscPerQtl

netProfit     = saleValue − (transport + loading + commission + cess + wastage + other)
netPerQtl     = netProfit / qtyQtl
breakEven     = fixedCosts / (qtyQtl × factor × (1 − (commission + cess + wastage)/100))
```

`priceUsedForPlanning` is the **latest observation** for that market+crop, or — when at least three observations exist and the selling date is in the future — the **trend forecast** (least-squares slope over the last up to 8 observations, projected to the selling date, clamped to ±12 % of the last price). The forecast only ever extrapolates observed prices; it does not invent them.

Defaults (editable under **Advanced**): commission 1.5 %, cess 0.5 %, loading 15 ₹/qtl, unloading 15 ₹/qtl, wastage 1 %, weighing/other 5 ₹/qtl, return leg billed, road factor 1.25, average speed 35 km/h.

The single best-net-profit market is recommended. Ranking is strictly by net profit; distance only breaks ties.

---

## Data sources — what was found, and what this build does with it

| Source | Access reality | Used here |
|---|---|---|
| **AGMARKNET** (Directorate of Marketing & Inspection) — daily min/max/modal prices and arrivals for 3,000+ regulated markets | Public portal publishes daily and monthly report pages / downloads (HTML, PDF, Excel). No documented, free REST API for third parties. | Manual download → save as CSV → import panel. Column names are already recognised. |
| **data.gov.in (OGD India)** — mirrors the AGMARKNET daily price feed | JSON/XML/CSV API, auth via personal `api-key` query parameter, rate-limited per key, refreshed daily. Resource used: `9ef84268-d588-465a-a308-a864a43d0070` ("Current daily price of various commodities from various markets"). Licence: Government Open Data Licence – India, attribution required. | Optional in-app connector (paste your key). Browser CORS frequently blocks it from `file://` pages, so the panel prints the exact failure and points to CSV import. In production call it from a server and cache daily. |
| **eNAM** (National Agriculture Market) | Pan-India electronic trading portal; no open public API for third-party apps — access is partner/onboarding based. Trade data published as dashboards. | Not integrated. Treat eNAM values as auction results, not board rates. |
| **Karnataka State Agricultural Marketing Board / state APMC bulletins** | Daily commodity-wise price sheets per district and market, usually PDF/Excel. The authoritative source for local market names and codes. | Market registry in `js/markets.js` follows Karnataka APMC naming; bulletins can be converted to CSV and imported. |
| **Market administrator / FPO / trader uploads** | Day sheets collected at the gate. | First-class CSV import path; rows tagged source `IMPORT`, confidence *medium*. |

### Demo data policy (important)

* The app ships with **synthetic demo prices**: a fixed per-crop reference value × a per-market factor × a seeded random walk over the last 7 days, generated in `js/markets.js` (`buildDemo`).
* Those rows are labelled `DEMO` in the price board, on the recommendation card, and in the confidence legend. Every page also carries a permanent **DEMO DATA** banner.
* Demo prices are **not** real rates and must never be presented as such. Replace them by importing a real price file or by using the live connector.
* The demo generator is deterministic: the same market+crop always produces the same series, so screenshots and training sessions stay stable.
* As soon as real observations exist for a market+crop, those become the only series used for that market — demo rows are dropped for analysis rather than blended with real prices.
* Data freshness is always shown, and observations older than 3 days are flagged as low confidence.

---

## CSV import

Export any mandi sheet as CSV and drop it on the **Data** tab. Headers are matched case- and separator-insensitively, so the usual AGMARKNET spellings work as-is:

```
State, District, Market, Commodity, Variety, Arrival_Date,
Min_Price, Max_Price, Modal_Price, Arrivals, Unit
```

* Dates: `DD/MM/YYYY`, `YYYY-MM-DD`, `DD-MM-YYYY` are understood (Indian day-first convention for ambiguous dates).
* Units: `₹/quintal` assumed; `₹/kg` is multiplied by 100; `₹/tonne` by 10.
* Required: market, commodity/crop, arrival date, and at least one price (modal, or min+max to average).
* Unknown crops and unknown markets are **rejected with a per-row reason** instead of being guessed. A market can be created automatically only when the file also carries latitude/longitude.
* Re-importing the same market+crop+date overwrites the row; imported rows are capped at 6,000 per browser.
* `data/sample-market-prices.csv` is a format template — its numbers are illustrative only.

---

## Project layout

```
index.html                     app shell, seven views (dashboard, sell, prices, data, account, predict, dealer)
styles.css                     mobile-first farmer UI (large tap targets, 46px inputs)
js/i18n.js                     English / Kannada / Hindi dictionaries + DOM translator
js/geo.js                      haversine, road-distance factor, drive time, SVG projection
js/crops.js                    crops, varieties + price factors, grades, vehicles, districts
js/markets.js                  market registry, DEMO generator, observations, trend forecast
js/profit.js                   net-profit engine, break-even, ranking
js/store.js                    localStorage wrapper (memory fallback) + session token
js/csv.js                      RFC-4180 parser, header alias map, date/unit normalisation
js/live.js                     data.gov.in connector with honest CORS/timeout handling
js/server.js                   backend client (inert on file://)
js/app.js                      views, forms, ranking table, SVG map, import, profile, server screens
data/sample-market-prices.csv  import template (illustrative numbers)
server/                        backend (see Backend section above)
.env.example                   backend settings template — copy to .env
```

---

## Known limits / next steps

* **Single-consistent price, no auction dynamics.** Modal price is treated as achievable for the graded lot. Real auctions vary by lot, moisture and buyer turnout; the UI states this.
* **Server route is real; fallback is an estimate.** With the backend, distances come from OSRM road routes. Without it, straight-line × road factor is used and labelled as an estimate.
* **Forecast is a baseline.** Least-squares trend on the frontend; trend + day-of-week + arrivals on the server. It is an estimate, not a promise.
* **Device-only mode has no accounts or sync.** Opened from `file://`, each browser holds its own data. With the backend, accounts and sync work through the server.
* **Not a payments or trading system.** It recommends a market and hands off navigation; it does not transact.
* **Language coverage is partial** — the farmer-facing labels are translated, generated sentences are English-first.

The backend now provides: server-side ETL (data.gov.in), a routing service (OSRM), accounts/roles with an audit log, SMS queue + IVR text, dealer tenders/disputes and server forecasts. Remaining production work: self-hosted OSRM, SMS provider keys, backups, and a versioned ML model.

---

## Disclaimer

Estimates only. Net profit depends on the actual auction price, moisture content, grading at the gate and local charges. Confirm rates with the market before transporting.
