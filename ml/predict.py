"""Score feature rows with model.json. No dependencies.  from predict import predict; predict([...20 values...])"""
import json, math
from pathlib import Path
MODEL = json.loads(Path(__file__).with_name('model.json').read_text())
def predict(x):
    total = MODEL['baseline']
    for tree in MODEL['trees']:
        i = 0
        while tree[i][0] >= 0:
            feature, threshold, left, right, _ = tree[i]
            i = left if x[feature] <= threshold else right
        total += tree[i][4]
    return 1 / (1 + math.exp(-(MODEL['a'] * total + MODEL['b'])))
