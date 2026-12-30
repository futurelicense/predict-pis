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

- **Landing page** that runs four example payments through the real checks. The example payees are fictional.
- **Sign-in page** for choosing a name and role. There is no password: with no server, one would protect nothing.
- **Start simulation:** one button on the Overview runs the whole process by itself: payments arrive, are screened, reviewed and decided. Pause, step, change speed, export the result or remove the run. A run survives a reload (it comes back paused).
- Rules and a trained risk model side by side, with the reasons for each result.
- Payment batches from real award data with simulated errors, a live USAspending fetch, and CSV/JSON import.
- **Dashboard** that changes with your role: where every payment stands, what to review first, why payments are held, and what reviews found. Every number opens the payments behind it.
- Review workbench with separate analyst and approver personas. The Auditor persona is read-only.
- Versioned policy thresholds, audit log, benchmark, economic impact scenario and exports.
- Everything is saved in this browser's localStorage, up to 12,000 payments.

## Data

| Source | Used for | How |
|---|---|---|
| USAspending API | Real payees, amounts, dates, awards and agencies | Sample of 11,130 transactions, 2024 and 2025; optional live fetch |
| OFAC sanctions list | Name check on payees (organizations only) | Bundled copy, refresh with `npm run data:lists` |
| Federal Audit Clearinghouse | Prior audit findings, shown to reviewers only | Bundled copy |

Invoice numbers, authorizations, evidence states and **every error are simulated**. No public source labels single payments as improper. Nothing here is a statement about the organizations named.

## Risk model

Gradient-boosted trees, trained offline and run in the browser (`ml/`, model card in `ml/README.md`). Test on July to December 2025, a period not used in training: 3,212 payments, 208 with injected errors, both methods reviewing 128 payments.

| Method | Reviews that found an error | Errors found |
|---|---|---|
| Basic rules (duplicate, amount, eligibility) | 38.3% | 23.6% |
| Trained model | 89.1% | 54.8% |

"Find similar payee names" runs `all-MiniLM-L6-v2` from Hugging Face in the browser, on request. It is not in the score: it matched altered names 95.4% of the time, against 98.2% for the built-in text comparison.

## Suggested demo

1. Home page: press **Watch it run**, sign in, and the simulation starts. Try 2× or 5×.
2. Open a case from the live activity list and read its reasons.
3. Research lab: read the held-out result, then run your own benchmark.
4. Settings: switch role to try the manual review steps.

## Input contract

Download the CSV template from Payment batches. JSON import expects an array of objects with the same keys. Amounts are **USD**. Use only fictional IDs and `PAYEE-` / `INV-` tokens. Programs: Vendor payments, Public grants, Institutional awards. Evidence: Verified, Missing, Stale, Unavailable, Ineligible. Booleans: true/false in any case.

## Code

- `src/generator.ts` draws payments and injects errors; `src/features.ts` computes what the rules and model see; `src/model.ts` runs the model.
- `src/engine.ts` rules, screening, benchmark, import and export; `src/simulation.ts` the automatic run; `src/store.ts` localStorage.
- `src/main.tsx`, `src/Simulation.tsx`, `src/ui.tsx` screens.

Rebuild the data and model:

```bash
npm run data        # downloads the samples (a few minutes; resumes if interrupted)
npm run features    # labelled training files
python ml/train.py  # needs numpy and scikit-learn; writes ml/model.json and ml/metrics.json
npm test && npm run build && npm run standalone
```

## Limitations and next steps

This is a **frontend-only research demonstration**. It is not affiliated with or endorsed by the U.S. government. The benchmark uses simulated errors, and the model learned from the same kinds of error it is tested on, so real results would be lower. The automated approver in a simulation knows the injected answers. No funds move and no real savings are shown. Switching persona is not authentication, and the browser log is not a tamper-proof audit record. The demo does not by itself establish national importance, originality or USCIS eligibility.

A backend is required for real tenant authorization, approved source adapters, persistent evidence and immutable audit records, per-program policies, production access management, security and privacy review, external reconciliation, and independently validated risk models. Do not enter real taxpayer information, payment credentials, personal data or confidential records.

Primary policy reference links are provided in the portal and PRD. All financial impact projections are hypothetical.

## Verification

`npm test` runs the unit tests, including a check that the browser model matches the Python one. `tests/ui_smoke.py` drives the built app in Chrome.

## License

Code and risk model: [Apache License 2.0](LICENSE). The files in `data/snapshots/` come from U.S. government sources (USAspending, OFAC, Federal Audit Clearinghouse) and are not covered by it.
