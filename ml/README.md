---
license: other
library_name: custom
pipeline_tag: tabular-classification
tags: [tabular-classification, gradient-boosting, payment-integrity, simulated-labels]
---
# PREDICT-PI risk model 1.0

Ranks proposed public payments for human review. 200 gradient-boosted trees over 20 features, exported to `model.json` and run in the browser. It never approves, rejects or accuses.

**License: not chosen yet.** Set one before publishing.

## Use

```python
from predict import predict
predict(row)  # 20 numbers, in the order of "features" in model.json; returns a probability
```

Code, feature definitions and training script: https://github.com/futurelicense/predict-pis

## Data

Payees, amounts and dates: USAspending award transactions, 2024 and 2025. **Labels are simulated**: seven kinds of error, plus legitimate lookalikes such as recurring payments and reissued invoices, are injected by `src/generator.ts` in that repository.

| Split | Period | Payments |
|---|---|---|
| Train | Jan 2024 to Mar 2025 | 45,576 |
| Validation (model choice, calibration, threshold) | Apr to Jun 2025 | 4,308 |
| Test | Jul to Dec 2025 | 3,212 |

The training rows are six simulated draws from 6,905 real transactions.

## Test results

At 128 reviews each: precision 89.1% against 38.3% for the basic rules; recall 54.8% against 23.6% (gain 95% interval 25 to 38 points).

PR-AUC 0.81. For comparison, a weighted score that also uses the near-duplicate and split-purchase rules: 0.24; logistic regression: 0.57. Brier score 0.026 (always guessing the base rate: 0.061).

| Error | Count | Found by rules | Found by model |
|---|---|---|---|
| Split purchase | 58 | 0% | 52% |
| Disguised duplicate | 39 | 0% | 90% |
| Undetected overbilling | 34 | 0% | 18% |
| Diverted payment | 28 | 0% | 29% |
| Billed over authorization | 21 | 100% | 90% |
| Exact duplicate | 18 | 100% | 78% |
| Ineligible payee | 10 | 100% | 20% |

## Limits

- The model was trained and tested on errors from the same generator. This shows it can learn those patterns, not that it finds real improper payments.
- The basic rules cannot see four of the seven error kinds, which accounts for much of the gap.
- Weak on overbilling with no authorization mismatch, on diverted payments and on ineligible payees. Keep the rules alongside it.
- Not for real payment decisions without validation on real, adjudicated cases.
