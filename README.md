# PREDICT-PI

**Predictive Risk Evaluation, Disbursement Integrity, Control and Taxpayer Protection Framework**

Predict Risk. Prevent Loss. Protect Taxpayer Funds.

A working React + TypeScript research frontend for preventive public payment integrity, designed from the PREDICT-PI PRD.

## Quick start

**No setup preview:** open `preview.html` in a modern desktop browser. It is a self-contained build. Browser storage support for local files varies.

**Developer mode:** Node 22+ recommended (Node 24 used for tests).

```bash
npm ci
npm run dev
```

Open the URL printed by Vite. To build a production static bundle:

```bash
npm run build
npm run preview
```

Deploy the contents of `dist/` to a static hosting service. Routing uses hashes, so no server rewrite is required. The included built files are ready to host. For a standalone HTML after a new build: `python scripts/standalone.py`.

## Features

- Public portal, methodology page, reference resources and launchable workspace.
- Dashboard with payment value, coverage, open review exposure, and simulated prevented amount.
- Synthetic batch generator (1–10,000 records), CSV/JSON import, validations, idempotent IDs and batch screening.
- Searchable and filterable payment register and exception workbench.
- Evidence-linked risk score, eight controls, mandatory unknown-evidence routing, and human review recommendation.
- Separate analyst and approver demo personas. Simulated disposition, amount correction and recorded local audit events. No actual payment execution.
- Administrator policy configuration, publish/rollback-as-new-version and historical configuration export.
- Synthetic benchmark comparing exact controls to broader hybrid controls, with confusion matrix, precision, recall and false-positive rate.
- Interactive economic impact scenario and exports.
- CSV/JSON reports, browser-local persistence, responsive layout and reset.

## Suggested demo

1. Open Overview; seeded sample has 120 screened proposals.
2. Open Payment batches, generate 250 proposals and select Screen all.
3. Open Review workbench; inspect an exception and enter a rationale as Risk analyst.
4. Submit recommendation; in Settings change persona to Approver.
5. Reopen the submitted case and record a supported simulated disposition.
6. Open Control library (switch to Administrator to publish changes), then Research lab to run a seeded benchmark, and Impact simulator to vary assumptions.
7. Export a payment report or audit JSON, then open Public portal.

## Input contract

Download the CSV template from Payment batches. JSON import expects an array of objects with the same keys. Amounts in imports are **USD**, converted internally to integer cents. Use only fictional IDs and tokenized payees/invoices. Supported programs: Vendor payments, Public grants, Institutional awards. Evidence states: Verified, Missing, Stale, Unavailable, Ineligible. Boolean fields: true/false.

```json
[
  {"id":"DEMO-01","program":"Vendor payments","payee":"PAYEE-101","invoice":"INV-101","amount":12500,"authorized":12000,"date":"2026-12-30","evidence":"Verified","changed":false,"tax":true,"anomaly":false}
]
```

## Architecture

- `src/engine.ts`: typed contracts, synthetic fixtures, rule-based screening, CSV parser, benchmark and economic scenario functions.
- `src/main.tsx`: React screens, state transitions, local storage, review and policy workflows.
- `src/styles.css`: responsive visual design.
- `tests/engine.test.ts`: six unit tests; run `npm test` with Node 22.18+ or Node 24.
- `tests/ui_smoke.py`: optional Playwright smoke test (Python playwright and Chromium required), using a served build or self-contained preview. Set `CHROMIUM_PATH` and `PREDICT_PI_URL` as needed.
- `PRD.md`: full reference product requirements.

## Limitations and next steps

This is a **frontend-only synthetic-data research demonstration**. It is not affiliated with or endorsed by the U.S. government. The weighted screening is not a trained or calibrated predictive ML model, and benchmark results are artificial. No live Treasury, banking, IRS or identity integrations exist. No real funds are moved or actual savings established. Browser-local role switching is not authentication; state and history can be edited in the browser and are not a secure immutable audit system. The public demo does not establish national importance, originality or USCIS eligibility by itself.

A backend is required for real tenant authorization, approved source adapters, persistent evidence and immutable audit records, per-program policies, production access management, security and privacy review, external reconciliation, and independently validated risk models. Do not enter real taxpayer information, payment credentials, personal data or confidential records.

Primary policy reference links are provided in the portal and PRD. All financial impact projections are hypothetical.

## Verification

The production build and engine unit suite were tested in the development environment. The optional browser smoke test covers batch generation, screening, analyst/approver flow, benchmark, impact calculation, export, public portal and mobile layout.
