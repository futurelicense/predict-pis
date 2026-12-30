"""Train, select and test the PREDICT-PI risk model.

Train: Jan 2024-Mar 2025. Validation (early stopping, calibration, threshold): Apr-Jun 2025.
Test (scored once, after every choice is fixed): Jul-Dec 2025.
Run: python ml/train.py   (needs numpy, scikit-learn; feature files from scripts/export_training.ts)
"""
import json
from pathlib import Path
import numpy as np
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, log_loss

ROOT = Path(__file__).resolve().parents[1]
def load(name):
    d = json.loads((ROOT / f'data/raw/{name}.features.json').read_text())
    a = np.array(d['rows'], float)
    return d['features'], a[:, :-1], a[:, -1].astype(int), d['meta']

F, Xtr, ytr, _ = load('train'); _, Xva, yva, Mva = load('valid'); _, Xte, yte, Mte = load('test')

best = None
for leaves in (7, 15, 31):
    for lr in (.05, .1):
        for iters in (60, 120, 200):
            m = HistGradientBoostingClassifier(max_leaf_nodes=leaves, learning_rate=lr, max_iter=iters, min_samples_leaf=40, l2_regularization=1.0, early_stopping=False, random_state=7).fit(Xtr, ytr)
            ap = average_precision_score(yva, m.predict_proba(Xva)[:, 1])
            if best is None or ap > best[0] + .001: best = (ap, m, dict(max_leaf_nodes=leaves, learning_rate=lr, max_iter=iters))
_, model, params = best
raw = lambda X: model.decision_function(X)
platt = LogisticRegression(C=1e6).fit(raw(Xva)[:, None], yva)
A, B = float(platt.coef_[0, 0]), float(platt.intercept_[0])
prob = lambda X: 1 / (1 + np.exp(-(A * raw(X) + B)))

rule = lambda M: np.array([m[4] for m in M], bool)
points = lambda M: np.array([m[5] for m in M], float) + np.array([m[2] for m in M], float) / 1e12
pva, pte = prob(Xva), prob(Xte)
# Threshold: the model may send no more payments to review than the rules do, measured on validation data.
thr = float(np.sort(pva)[::-1][rule(Mva).sum()])

def at(mask, y): return dict(reviews=int(mask.sum()), precision=float(y[mask].mean()) if mask.any() else 0., recall=float(y[mask].sum() / y.sum()))
def topk(s, k): m = np.zeros(len(s), bool); m[np.argsort(-s, kind='stable')[:k]] = True; return m
seeds = np.array([m[0] for m in Mte]); scen = np.array([m[1] for m in Mte]); improper = np.array([m[3] for m in Mte], float)
def report(sel):
    y, p, M = yte[sel], pte[sel], [m for m, s in zip(Mte, sel) if s]; r = rule(M); k = int(r.sum()); imp = improper[sel]
    out = dict(payments=int(sel.sum()), improper=int(y.sum()), prevalence=float(y.mean()), rules=at(r, y), model_same_reviews=at(topk(p, k), y))
    out['rules']['improper_value_share'] = float(imp[r].sum() / imp.sum()); out['model_same_reviews']['improper_value_share'] = float(imp[topk(p, k)].sum() / imp.sum())
    out['rules_points_pr_auc'] = float(average_precision_score(y, points(M))); out['model_pr_auc'] = float(average_precision_score(y, p))
    for f in (.02, .05, .10): out[f'top_{int(f*100)}pct'] = dict(points=at(topk(points(M), int(len(y) * f)), y), model=at(topk(p, int(len(y) * f)), y))
    return out

frozen = report(seeds == 31415)
others = [report(seeds == s) for s in sorted(set(seeds)) if s != 31415]
rng = np.random.default_rng(1); sel = np.flatnonzero(seeds == 31415); r_all = rule(Mte); diffs = []
for _ in range(1000):
    b = rng.choice(sel, len(sel)); y = yte[b]; r = r_all[b]; diffs.append(at(topk(pte[b], int(r.sum())), y)['recall'] - at(r, y)['recall'])
first = seeds == 31415; mk = np.zeros(len(yte), bool); mk[sel] = topk(pte[sel], int(r_all[sel].sum()))
by_scenario = {s: dict(count=int((first & (scen == s)).sum()), rules=float(r_all[first & (scen == s)].mean()), model=float(mk[first & (scen == s)].mean())) for s in sorted(set(scen))}
new = first & (Xte[:, F.index('Earlier payments to payee')] == 0)
lr = LogisticRegression(max_iter=2000).fit((Xtr - Xtr.mean(0)) / (Xtr.std(0) + 1e-9), ytr)
perm = {}
for i, f in enumerate(F):
    X = Xte[sel].copy(); X[:, i] = rng.permutation(X[:, i]); perm[f] = float(average_precision_score(yte[sel], pte[sel]) - average_precision_score(yte[sel], prob(X)))

trees = []
for (p,) in model._predictors:
    n = p.nodes; trees.append([[int(x['feature_idx']), round(float(x['num_threshold']), 6), int(x['left']), int(x['right']), round(float(x['value']), 6)] if not x['is_leaf'] else [-1, 0, 0, 0, round(float(x['value']), 6)] for x in n])
json.dump(dict(version='1.0', features=F, baseline=float(model._baseline_prediction.ravel()[0]), a=A, b=B, threshold=round(thr, 4), trees=trees), open(ROOT / 'ml/model.json', 'w'), separators=(',', ':'))
metrics = dict(model=dict(type='Histogram gradient boosting (scikit-learn)', params=params, trees=len(trees), threshold=thr), rows=dict(train=len(ytr), validation=len(yva)), test=frozen,
    recall_gain_95ci=[float(np.percentile(diffs, 2.5)), float(np.percentile(diffs, 97.5))], other_test_seeds=[dict(rules=o['rules'], model=o['model_same_reviews'], model_pr_auc=o['model_pr_auc']) for o in others],
    at_threshold=at(pte[sel] >= thr, yte[sel]), brier=float(brier_score_loss(yte[sel], pte[sel])), brier_always_base_rate=float(yte[sel].mean() * (1 - yte[sel].mean())), first_time_payees=dict(payments=int(new.sum()), model_pr_auc=float(average_precision_score(yte[new], pte[new])), points_pr_auc=float(average_precision_score(yte[new], points(Mte)[new]))),
    logistic_regression_pr_auc=float(average_precision_score(yte[sel], lr.decision_function((Xte[sel] - Xtr.mean(0)) / (Xtr.std(0) + 1e-9)))), by_scenario=by_scenario, permutation_importance=dict(sorted(perm.items(), key=lambda x: -x[1])))
(ROOT / 'ml/metrics.json').write_text(json.dumps(metrics, indent=1))
json.dump([dict(x=[round(float(v), 5) for v in Xte[i]], p=float(pte[i])) for i in sel[:200]], open(ROOT / 'tests/model-parity.json', 'w'), separators=(',', ':'))
print(json.dumps(metrics, indent=1))
