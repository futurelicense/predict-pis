# PREDICT-PI | Product Requirements Document

**Predictive Risk Evaluation, Disbursement Integrity, Control and Taxpayer Protection Framework**

Version 1.0 • Proposed product specification • December 30, 2026

**Tagline:** Predict Risk. Prevent Loss. Protect Taxpayer Funds.

**Status:** Design proposal; no production deployment, institutional adoption, federal authorization, validated performance, or confirmed savings is claimed.

## 1. Executive summary

PREDICT-PI is a proposed interoperable decision-support framework and reference application for preventing improper payments before public funds are disbursed. It ingests proposed payment records, evaluates eligibility and payment-control evidence, identifies anomalies and duplicate exposure, prioritizes exceptions, records authorized review decisions, and measures payment integrity outcomes. Tax-reporting checks are a configurable supporting control, not a separate product mission.

The public-facing deliverable is a reproducible research prototype, a standards-oriented implementation toolkit and an aggregate public impact explorer. The operational application is private and role-restricted. It is not a government payment system, does not move money, and does not independently determine legal eligibility.

### Proposed endeavor

To develop and deploy a scalable, predictive payment integrity framework that prevents improper payments, strengthens financial accountability, and safeguards taxpayer funds across U.S. public financial systems.

### Product vision

Enable federal, state and local public financial institutions, public program administrators and their authorized partners to implement consistent, evidence-based pre-disbursement controls without replacing their existing financial systems.

### Initial target use case

Public-sector vendor invoice and grant disbursement review with a synthetic multi-program dataset. These workflows provide an initial, bounded context for testing duplicate, amount, authorization, eligibility and missing-evidence risks. Benefits, healthcare reimbursements, tax refunds and other specialized programs require separate policies, legal review, datasets and validation before adoption.

## 2. Problem definition and federal policy context

GAO reports approximately $186 billion in estimated improper payments across 64 programs and 15 federal agencies in fiscal year 2025, and approximately $3 trillion in cumulative estimates since FY 2003 [1]. These figures include payment errors and are not a measure of fraud alone, nor an estimate of losses that PREDICT-PI can prevent. GAO also identified shortcomings in reporting for programs with recurring significant payment errors [2].

Treasury's Do Not Pay (DNP) service already supports prepayment recipient and eligibility checks, bank-account verification and automated integration for eligible organizations [3]. PREDICT-PI complements, rather than duplicates or replaces, those authoritative services. Its proposed additional value is the policy-aware fusion of screening evidence, predictive risk prioritization, decision provenance, review workload optimization and reproducible performance benchmarking.

| Policy or source | Product response |
|---|---|
| Payment Integrity Information Act of 2019 [4] | Categorized risk assessment, corrective-action evidence, auditable measurement and reporting support; no claim of automatic statutory compliance. |
| Executive Order 14249, March 25, 2025 [5] | Pre-disbursement checks, verification provenance, controls over high-risk exceptions and secure authorized data exchange. |
| GAO 2025 Green Book [6] | Preventive control design, segregation of duties, monitoring, risk documentation and information-security controls. |
| Treasury Do Not Pay [3] | Adapter interface for authorized screening results, source timestamps and verification status; mock adapter in MVP. |

## 3. Product differentiation hypotheses

Existing capabilities vary by agency, program and provider. The following are design hypotheses to test through a documented landscape review and pilots, not claims that every incumbent lacks these functions.

| Gap or opportunity | PREDICT-PI capability | Evidence required |
|---|---|---|
| Evidence fragmented across payment, invoice and eligibility systems | Canonical payment/evidence schema and pluggable adapters | Demonstrate two-format mapping, provenance and reconciliation |
| Inconsistent program controls | Versioned policy packs with jurisdiction, effective dates and documented reviewers | Replay cases under different policy versions |
| Rule-only prioritization and review overload | Hybrid deterministic controls plus calibrated risk models when labels permit | Compare against existing rules; assess precision at fixed review capacity |
| Duplicate and linked payment exposure | Exact and approximate duplicate graph with human-reviewable matches | Labeled duplicate and legitimate installment tests |
| Missing evidence treated as a clean result | Explicit unknown/unavailable/stale/conflicting states | Fault-injection and missing-data tests |
| Limited explanation or decision traceability | Evidence-linked reason codes, decision history and tamper-evident audit records | Reproduce prior cases against original policy/model versions |
| Weak attribution of savings | Verified prevented amount, false holds, review cost and counterfactual estimates separated | Independent outcome reconciliation |
| Difficulty transferring preventive controls across institutions | Reference schema, deployment checklist, benchmark fixture and policy pack templates | Replicate in at least two distinct program configurations |

Core research contribution: a portable evidence-to-control architecture with a cost-sensitive review ranking and outcome verification loop. Novelty must be demonstrated against relevant research and existing systems, not inferred from the framework name.

## 4. Goals, objectives and boundaries

### Goals

- Detect likely improper payment candidates before release, while allowing timely payment of eligible recipients.
- Standardize risk evaluation and evidence capture across differing institutional policies.
- Improve investigator productivity through prioritized, interpretable cases.
- Quantify integrity performance, legitimate-payment friction, and net avoided loss.
- Disseminate reusable technical methods, benchmark data and implementation guidance.

### Out of scope for MVP

- Actual fund transfers, automatic rejection, beneficiary suspension, recovery, or enforcement.
- Access to Treasury, IRS, SSA, banking or other restricted systems without authorization.
- Official eligibility determinations, official tax filings or regulatory certifications.
- Production use of real personal information or taxpayer identification numbers.
- Unsupervised model decisions, cross-institution sharing of raw personal data, or public transaction-level case records.
- Generative AI as an eligibility or payment authority.

## 5. Target users and access

| Persona | Permissions and primary task |
|---|---|
| Public visitor / researcher | View methodology, synthetic demo, aggregate metrics, downloadable benchmark and documentation. No private-case access. |
| Institutional administrator | Configure organization/program, integrations and role assignments. Cannot bypass control or audit records. |
| Payment operations officer | Import and reconcile batches, resolve format issues, submit proposed payments for screening, see assigned program. |
| Risk analyst | Assess evidence and reason codes, request clarification, recommend disposition. Cannot independently authorize prohibited release. |
| Authorized control approver | Make review disposition, approve exceptions within delegated authority, document rationale; second approval for configured threshold. |
| Auditor / oversight reviewer | Read-only case, evidence, model/policy history and bounded exports; no amendment rights. |
| Model governance lead | Register, evaluate, approve and roll back model versions; cannot alter historical outcomes. |
| Program manager | See aggregate performance, deadlines, control coverage and cost outcomes. |

Role authorization is enforced server-side within tenant and program scope. Production identity management, MFA, access recertification and delegated authority are organization-specific.

## 6. User journeys and payment lifecycle

1. Administrator creates a program and publishes an approved policy pack, defining required evidence, controls, review thresholds and approval limits.
2. Operator uploads CSV/JSON payment proposals or uses a synthetic demo batch; schema validation captures errors separately.
3. Engine normalizes records, deduplicates ingestion using an idempotency key, checks completeness, and captures the source and freshness of evidence.
4. Rules evaluate amount, authorization, eligibility evidence, reconciliation, duplicate indicators and optional tax-reporting controls. Each emits pass, fail, unknown, not applicable or error.
5. The risk engine ranks exceptions using features available before payment, recording score, explanations, missingness and version.
6. Policy orchestration produces a recommendation: clear for routine authorized processing; manual review; request verification; or recommend hold pending authorized review.
7. Analyst opens a case, inspects evidence, compares similar payments, requests clarification, and submits a disposition.
8. Authorized approver reviews the recommendation and any required second approval; exceptions include mandatory rationale. The prototype exports an advisory decision, not a payment command.
9. Actual external payment status (when later authorized for integration) and verified outcomes are reconciled. Synthetic demo uses simulated status and ground truth.
10. Auditor reproduces the decision using the original evidence snapshot, policy and model version; aggregate outcomes feed governance review.

### State machine

Imported -> Validated / Invalid -> Screening -> Screened / Screening unavailable -> Clear recommendation / Review required / Verification required -> Assigned -> Under review -> Resolved (clear, corrected, confirmed improper, unresolved or approved exception) -> Authorized disposition recorded -> External status reconciled -> Outcome verified -> Closed.

A new evidentiary event can trigger rescreening as a new version. No historical review or disposition is silently overwritten. Technical errors and unavailable mandatory evidence never trigger automatic clearance.

## 7. Functional requirements

Priorities: P0 = MVP essential; P1 = pilot preparation; P2 = future scale.

| ID | Priority | Requirement | Acceptance criterion |
|---|---|---|---|
| FR-01 | P0 | Public product landing and demo | Methodology and synthetic-data disclosure visible; launch demo without any real PII; aggregate-only public views. |
| FR-02 | P0 | Organization and program workspace | Demonstrate separate tenants/programs; access tests reject cross-tenant reads and writes. |
| FR-03 | P0 | Batch ingestion and validation | CSV/JSON import, template and row-level errors; valid totals reconcile; repeated idempotent input does not create duplicate records. |
| FR-04 | P0 | Synthetic data generator | Seeded configurable volume, payment classes and injected known outcomes; export manifest and data dictionary. |
| FR-05 | P0 | Evidence normalization | Store source, status, retrieval time and freshness; distinguish absent, invalid, stale, conflicting and verified evidence. |
| FR-06 | P0 | Versioned policy pack | Edit draft, test against fixtures, authorized publish, rollback; historical decisions retain original version. |
| FR-07 | P0 | Preventive control suite | Test required evidence, amount mismatch, duplicate invoice, eligibility flag, authorization, changed destination token and optional tax field checks; reason and evidence returned per control. |
| FR-08 | P0 | Hybrid risk score | Deterministic baseline and optional experimental ML; score, feature contribution, confidence/coverage and model version visible; no invented probability. |
| FR-09 | P0 | Duplicate linkage | Exact match and candidate fuzzy match across same authorized scope; show supporting identifiers and distinguish installment/reissue/correction. |
| FR-10 | P0 | Decision orchestration | Policy overrides advisory score for mandatory controls; unknown routes to verification as applicable; never automatically reject or release funds. |
| FR-11 | P0 | Review queue | Sort by exposure, severity, deadline and priority; filter by program, control, reason, status and assignment. |
| FR-12 | P0 | Case management | Evidence, notes, assignments, action requests and reason-coded disposition; dual approval configurable; history preserved. |
| FR-13 | P0 | Audit trail | Record actor, event/time, object, prior/new state, model/policy versions and evidence hash; unauthorized edits denied. |
| FR-14 | P0 | Operational dashboard | Show amount screened, count screened, risk distribution, exceptions, verified prevented amounts and unresolved cases without double counting. |
| FR-15 | P0 | Research benchmark | Reproducible train/validation/test split and baseline comparison; export metric definitions, seed, version and limitations. |
| FR-16 | P0 | Impact simulator | Adoption, addressable share, incremental effectiveness and costs configurable; label assumptions and avoid treating model flags as savings. |
| FR-17 | P0 | Exports | CSV/JSON case summaries and aggregate report; scope and permissions applied; include timestamp and methodology. |
| FR-18 | P1 | Adapter framework | Mock DNP-like response schema, contract tests, retry/backoff and integration health; no live federal access claimed. |
| FR-19 | P1 | Optional tax support | Validate permitted tax-form presence and field formats under program pack; no real TIN or IRS lookup in demo; authorized tax specialist owns rules. |
| FR-20 | P1 | Outcome feedback and drift | Capture independent outcome labels, periodic performance/segment checks and rollback workflow; no autonomous retraining. |
| FR-21 | P1 | Configurable review SLAs | Notify assigned users of approaching deadlines and aging exceptions; measure unnecessary delays. |
| FR-22 | P1 | Integration gateway | Secure advisory decision export/API to institutional sandbox; external system remains authoritative. |
| FR-23 | P2 | Multi-institution benchmark | Aggregate, de-identified metrics with approved sharing agreements and small-cell suppression. |
| FR-24 | P2 | Additional program packs | Each program passes separate control, legal, accessibility, data and performance reviews. |

## 8. Predictive risk and control engine

### 8.1 Evidence and controls

Initial control catalog:

| Control | Example indicator | Required handling |
|---|---|---|
| C01 completeness | Missing mandatory invoice or eligibility evidence | Request verification |
| C02 duplicate | Same vendor token, invoice number, amount and program | Review; distinguish legitimate reissue or installment |
| C03 amount | Proposed amount exceeds authorized amount | Review against authoritative authorization |
| C04 eligibility | Authorized external evidence indicates unresolved eligibility | Human verification, never infer fraud |
| C05 payee verification | Payee token inconsistent or check stale | Verification |
| C06 destination change | Recent payment destination token change before disbursement | Verify through approved independent channels |
| C07 timing/anomaly | Unusual amount, frequency or transaction timing | Risk priority signal only |
| C08 documentation and tax | Required form missing or inconsistent, if applicable | Policy-specific review |
| C09 segregation of duties | Submitter is also restricted approver | Prevent unauthorized workflow action |
| C10 source availability | Mandatory verification service unavailable | Mark unavailable; route according to approved contingency policy |

Mandatory controls and authorization requirements take precedence over scores. Exemptions require a documented policy basis, expiry where applicable and appropriate approvals. A flag is a risk indicator, not a finding of fraud or ineligibility.

### 8.2 Scoring design

MVP baseline: a versioned weighted score from 0 to 100 derived from configurable control severity and pre-payment anomaly features. Keep evidence coverage separate from risk score. Example demo bands: 0–29 routine review path if mandatory controls pass; 30–69 manual review; 70–100 expedited review. Bands and weights are illustrative, configurable and not empirical probabilities.

Phase 2: compare regularized logistic regression and gradient-boosted trees trained on sufficiently representative, lawfully obtained historical adjudicated outcomes. An unsupervised anomaly score can augment prioritization when labels are scarce, but must not be interpreted as probability of improper payment. Consider duplicate-network features excluding restricted information and future data. Use calibrated probabilities only if held-out calibration is adequate.

Review ranking proposal: expected addressable exposure = calibrated probability of actionable improper payment × estimated improper component × estimated intervention effectiveness. If probability or effectiveness is unvalidated, use the ordinal score and exposure amount separately. Review staff also account for statutory deadlines, severity, evidence coverage and workload. Do not optimize only for dollars: legitimate-payment delay, fairness, program purpose and eligibility protections matter.

### 8.3 Explainability and governance

Each result includes control IDs, source timestamps, relevant feature values, direction of risk contribution, coverage gaps, model version, threshold and policy version. Show explanations as associations, not causal conclusions. No age, race, disability or other sensitive characteristics are used as direct model inputs without a documented lawful, necessary and independently reviewed purpose. Where authorized, protected or demographic fields may be used separately for fairness auditing.

Model registry: training data manifest, feature schema, evaluation cohort, source dates, intended use, prohibited use, metrics, calibration, segment checks, reviewer signoff, deployment status and rollback pointer. Review under a champion/challenger approach; maintain rules-only fallback if model is unavailable.

## 9. Data requirements and testing datasets

### 9.1 Canonical entities

| Entity | Minimum fields |
|---|---|
| Organization / Program | org_id, program_id, jurisdiction, program_type, currency, policy_version |
| Payment proposal | payment_id, batch_id, program_id, payee_token, invoice_token, proposed_amount_cents, authorized_amount_cents, currency, submitted_at, scheduled_date, category, idempotency_key |
| Authorization | authorization_id, payment_id, authorized_amount_cents, status, evidence_ref, verified_at |
| Evidence record | evidence_id, payment_id, source_type, source_reference_token, captured_at, as_of_date, status, confidence_if_validated, checksum, access_scope |
| Control result | control_id, payment_id, evidence_ids, result, severity, explanation_code, rule_version, evaluation_at |
| Risk assessment | assessment_id, payment_id, score, optional_calibrated_probability, risk_band, evidence_coverage, model_version, policy_version, explanation |
| Case / disposition | case_id, payment_id, owner, state, recommended_action, analyst_rationale, approver, approved_action, decision_at, version |
| Outcome | outcome_id, payment_id, external_status, label, verified_improper_amount_cents, confirmed_corrected_amount_cents, supporting_evidence_id, reviewer, outcome_at |
| Audit event | event_id, actor_id, org_id, object_id, time_utc, event_type, prior_hash, event_hash |
| Policy / model registry | version, approved_by, effective_from, source_manifest, config_hash, status |

Use integer cents or fixed-precision decimals, ISO currency, UTC timestamps, stable identifiers and tenant scoping. Never use model-generated labels as ground truth. Reconcile partial payments at line-item level where required. Keep raw sensitive fields out of public exports.

### 9.2 Data access tiers

- Public research: GAO aggregate estimates [1, 2] and authorized open government spending/award or procurement datasets where appropriate. Aggregate figures establish context, not transaction-level training labels. Award amounts are not necessarily disbursements.
- Synthetic benchmark: proposed 10,000 seeded payment proposals over three configured program scenarios with injected valid and improper outcomes, realistic legitimate exceptions, repeat invoices, partial corrections and missing evidence. Supply holdout labels only to evaluation workflow.
- Pilot: partner-authorized historical proposed payment and confirmed outcome records, applicable program rules, and verified screening responses. Agree permitted purpose, minimum fields, retention, sharing, access and outcome definition before receipt.
- Restricted connectors: DNP and any tax, identity or account sources require eligibility, signed agreements and applicable approvals. Mock only until authorized.

### 9.3 Synthetic scenarios

Include duplicate invoices, incorrect amounts, ineligible payees explicitly flagged by simulated evidence, changed destination, missing documents, stale source, interrupted screening, legitimate recurring payments, authorized split payments, corrections and transfers. Vary prevalence and missingness; deliberately include near-match legitimate controls. Outputs clearly marked SIMULATED.

## 10. UX and proposed application map

Public site: Home; Framework; Interactive Demo; Research & Methodology; Impact Explorer; Implementation Toolkit; Privacy & Limitations.

Private workspace:
- Dashboard: screened payments, value, outstanding reviews, verified corrections, processing time, risk distribution and trend charts; date/program filters.
- Payment batches: upload template, validation results, batch reconciliation and screening progress.
- Payment register: IDs, amount, evidence coverage, risk band, reason codes and status.
- Case workbench: payment details, linked evidence timeline, similar records, control results, analyst notes, review disposition and approvals.
- Control library: rule text, severity, test fixtures, policy version and publishing workflow.
- Research lab: benchmark generator, baseline evaluation, performance curves, confusion matrix, calibration and subgroup checks.
- Impact simulator: editable assumptions, low/base/high scenarios and gross/net avoided loss.
- Audit and reports: immutable decision history, verified outcomes and scoped exports.
- Settings: organization, roles, mock integrations and data retention.

Accessibility: responsive desktop-first workflow, keyboard navigation, readable contrast, text alongside risk color, semantic headings and accessible table/filter controls. Target WCAG 2.2 AA for relevant interfaces, subject to independent testing.

## 11. System architecture and API

Reference architecture (recommended, not mandated):

Payment imports / authorized source adapters -> ingestion and normalization -> evidence store -> versioned control engine -> optional predictive risk service -> policy orchestration -> case/approval workflow -> advisory export -> outcome reconciliation -> audit and metrics -> aggregate publication.

MVP stack: Python FastAPI or Flask for API, PostgreSQL for durable prototype or SQLite for isolated local demonstration, scikit-learn for research models, React/TypeScript or server-rendered responsive templates, containerized deployment, unit and integration tests. Keep rules as validated JSON/YAML configuration rather than hard-coded program rules. Public demo runs in isolated synthetic tenant with no real data access.

| API (proposed) | Purpose |
|---|---|
| POST /api/v1/batches | Create import with idempotency key |
| GET /api/v1/batches/{id} | Validation and reconciliation status |
| POST /api/v1/batches/{id}/screen | Start advisory screening job |
| GET /api/v1/payments/{id}/assessment | Control results, evidence coverage and risk |
| GET /api/v1/cases | Scope-filtered review queue |
| POST /api/v1/cases/{id}/actions | Authorized review state transition with rationale/version |
| POST /api/v1/cases/{id}/outcomes | Authorized evidence-backed reconciliation |
| GET /api/v1/policies | Versioned program rules |
| POST /api/v1/policies/{id}/publish | Authorized publication after fixture checks |
| GET /api/v1/metrics | Program/date-scoped aggregate metrics |
| POST /api/v1/simulations | Calculate hypothetical impact |
| GET /api/v1/audit/events | Role-scoped audit events |

All modification requests require role/tenant check, validated schema and audit event. Return stable error codes, correlation IDs and explicit unsupported/unavailable source states; use optimistic locking for review state changes. No endpoint executes disbursement.

## 12. Nonfunctional requirements

| Area | MVP target / approach |
|---|---|
| Security | TLS in hosted deployments, least privilege, role/tenant isolation, secrets outside repo, input validation, secure session handling and dependency scanning. |
| Privacy | Synthetic-only public demo; minimize pilot data; pseudonymize identifiers; purpose-based access, configurable retention and redacted exports. |
| Reliability | Retry safely, idempotent import, backup/restore test, queue recovery and explicit degraded-mode state. |
| Auditability | Append-only application audit history with integrity hashes; production requires independent storage/retention controls and review. Hashes alone are not tamper-proof. |
| Performance | Proposed reference test: screen 10,000 synthetic records in <= 120 seconds and interactive read requests p95 <= 2 seconds on a documented test environment; revise after baseline. |
| Availability | Pilot targets defined by partner SLA; no production availability commitment in MVP. |
| Portability | Containerized reproducible setup, schema versioning, adapter contracts and export formats. |
| Accessibility | Keyboard/manual testing and automated checks; remediate critical issues before public release. |
| Regulatory readiness | Map applicable controls with partner counsel/security; production may require agency-specific security authorization, privacy assessment, records rules and procurement approvals. No certification claim. |

## 13. Metrics and validation

### Operational metrics

- Payment coverage: screened unique proposals / eligible submitted proposals.
- Control coverage: evaluated required controls / applicable required controls, with unknown and unavailable reported separately.
- Review yield: verified actionable improper cases / adjudicated reviewed cases.
- Precision, recall, PR-AUC and FPR on independently labeled holdout data; report confidence intervals, prevalence and cohort.
- Precision@K and recall at fixed review workload; compare exact rules-only baseline.
- Calibration: reliability plot and Brier score for any stated probabilities.
- Legitimate-payment friction: false-positive review rate, median and p95 review time, unnecessary hold rate and deadline breaches.
- Verified avoided amount: confirmed improper amount not released because of a documented intervention, net of duplicates, legitimate adjustments and reversals; distinguish blocked, corrected, recovered and unresolved.
- Net impact: verified attributable avoided losses minus incremental review, deployment and ongoing operating costs, with attribution limitations.

### Experimental design

Use group-aware and time-aware splits when pilot data supports them (avoid repeated vendor/invoice leakage). Fit on training only; choose thresholds on validation; freeze final holdout. Compare manual/rules-only process, rules plus predictive ranking and optional alternative model at matched review capacity. Report errors by program, payment size and lawful audit segment. Evaluate performance under source outages, distribution shift and changing base rates. Do not extrapolate synthetic performance to real programs.

### Proposed MVP gates

- All P0 functional tests pass, including mandatory-control unknown routing, role isolation, approvals, duplicate import, audit replay and reconciliation.
- At least 10,000 deterministic synthetic test records and documented reproducible runs.
- Every injected mandatory control fixture produces the expected result and explanation; legitimate recurring and corrected/reissued records are not automatically rejected.
- Benchmark publishes baseline and challenger metrics; any claimed lift is measured on a frozen holdout and not presented as real-world results.
- All public screens explicitly identify simulated data; zero real PII in demo or repository.
- No unresolved critical security or accessibility defects identified during defined test scope.

Pilot objective (hypothesis, not promise): measurable improvement in precision at matched review capacity or verified avoided loss versus existing workflow, without unacceptable deterioration of legitimate payment timeliness. Partners agree numerical noninferiority and fairness criteria before test; if gates fail, retain rules-only or redesign.

## 14. Economic impact simulator

Context baseline: GAO FY2025 estimate of $186 billion [1]. Use program-specific, verified addressable exposure when available.

Illustrative formula:
Gross incremental avoided amount = baseline estimated improper payments × addressable fraction × coverage of addressable population × incremental prevention effectiveness.
Net estimated benefit = gross avoided amount minus deployment, integration, operating and incremental review costs.

Example for a hypothetical institutional portfolio, not a real estimate:
- Estimated annual improper exposure: $10,000,000.
- Addressable share: 40%; coverage: 50%; incremental effectiveness: 20%.
- Gross scenario: $400,000.
- Illustrative annualized incremental costs: $150,000.
- Net scenario: $250,000.

Display ranges, assumption provenance, uncertainty and sensitivity. Do not treat underpayments, unknown findings, all fraud, historical recoveries, or flags as preventable overpayments. Use comparative evidence to support incremental attribution; national projection is not actual savings.

## 15. Roadmap and deliverables

| Stage | Proposed timing | Milestone and gate |
|---|---|---|
| Discovery | Weeks 1–2 | Requirements, landscape review, policy and control mapping, data-access plan |
| MVP | Weeks 3–6 | Public demo, synthetic generator, ingestion, controls, scoring, queue, audit dashboard and exports |
| Research validation | Weeks 7–9 | Reproducible baseline/challenger benchmark, limitations report, security/accessibility tests |
| Pilot preparation | Weeks 10–12 | Adapter contracts, implementation toolkit, independent review, partner protocol and privacy/security checklist |
| Controlled pilot | Months 4–6, contingent on approvals | Authorized data, shadow-mode screening, comparative measurement, no automatic action |
| Adoption and dissemination | Months 7–12, contingent on evidence | Publish revised method, independent findings and reference implementation; pursue program-specific deployment agreements |

Proposed team: framework architect/product owner, domain subject-matter expert, software engineer, data scientist, security/privacy reviewer, independent evaluator and pilot institution representatives. Availability, budget and partner authorization are unresolved dependencies. Timeline is illustrative.

## 16. Research and public dissemination

Release a public technical specification, versioned code repository (license selected after IP review), synthetic benchmark/data dictionary, model card, test results, API schema, policy templates, deployment playbook, video demo and reproducible economic simulator. Never publish confidential data or identify participants without authorization.

Institutional outreach: public-sector finance departments, state and local program administrators, public procurement and grant offices, audit/risk professionals, university/public policy researchers and relevant associations. Seek documented technical feedback and pilot interest, not endorsements without substantive evaluation.

Recommended research title: Development and Validation of PREDICT-PI: An Interoperable Predictive Payment Integrity Framework for Improper Payment Prevention and Taxpayer Fund Protection in U.S. Public Financial Systems.

## 17. EB-2 NIW evidence readiness

USCIS assesses the individual's specific endeavor and prospective broader impact, their positioning to advance it and whether a waiver is beneficial on balance [7]. This PRD is only a planning artifact and cannot establish eligibility by itself.

| Dhanasar prong | Practical evidence to develop |
|---|---|
| 1: Substantial merit and national importance | Documented public payment problem, federal policy mapping, landscape comparison, transparent realistic impact model, reusable cross-program architecture, independent assessments and evidence of replication potential. |
| 2: Well positioned | Relevant qualifications and actual contributions, dated code history, functional prototype, research methods, independent validation, measurable test results, permissions, pilot agreements and concrete execution plan. |
| 3: On balance, benefit of waiver | Substantiated reasons why cross-institution collaboration and dissemination can advance the endeavor, credible public benefits, documented institutional interest and evidence that the applicant personally contributes to the work. |

Do not claim completed deployment, publications, federal affiliation, official approval, independent review or real savings without evidence. An immigration attorney should evaluate the complete case and individual circumstances. Framework naming and technical novelty require trademark/name and literature checks before asserting exclusivity.

## 18. Decisions and open questions

- Initial scope selected: vendor invoice and grant payment screening for synthetic demonstration.
- Default product design: public education and benchmark, private decision-support workspace; no money movement.
- No real integrations assumed at MVP; confirm authorization, source coverage and pilot program ownership.
- Determine program-specific tax control requirements and legal applicability.
- Confirm actual operator roles, review authority, appeal/correction procedures, service deadlines, approved thresholds, labeled outcome availability, security obligations and retention policy.
- Select license, hosting, budget, development stack and partner-specific pilot governance.
- Approve PRD only after payments SME and engineering review; validate performance and policy mapping before real use.

## 19. Primary sources

[1] U.S. Government Accountability Office, *Payment Integrity: Agencies' Estimated Improper Payments Increased to $186 Billion in Fiscal Year 2025*, GAO-26-108694, April 27, 2026. https://www.gao.gov/products/gao-26-108694

[2] U.S. Government Accountability Office, *Improper Payments: Agency Actions Needed to Help Save Taxpayer Dollars*, GAO-26-108044, June 4, 2026. https://www.gao.gov/products/gao-26-108044

[3] U.S. Treasury, Bureau of the Fiscal Service, *About Do Not Pay*. https://fiscal.treasury.gov/payment-integrity/do-not-pay-dnp/about

[4] Payment Integrity Information Act of 2019, Public Law 116-117, enacted March 2, 2020. https://www.govinfo.gov/app/details/PLAW-116publ117

[5] Executive Order 14249, *Protecting America's Bank Account Against Fraud, Waste, and Abuse*, March 25, 2025. https://www.whitehouse.gov/presidential-actions/2025/03/protecting-americas-bank-account-against-fraud-waste-and-abuse/

[6] U.S. Government Accountability Office, *Standards for Internal Control in the Federal Government*, 2025 Revision, GAO-25-107721. https://www.gao.gov/products/gao-25-107721

[7] USCIS Policy Manual, Volume 6, Part F, Chapter 5, Advanced Degree or Exceptional Ability; National Interest Waiver guidance. https://www.uscis.gov/policy-manual/volume-6-part-f-chapter-5

