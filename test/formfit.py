# python3 test/formfit.py quick /tmp/dq1 ... : fits which formation features win, from test/formdata.js output
import json, sys, numpy as np
mode = sys.argv[1]; n, D, blocked = (8, 3, {25, 26, 37, 38}) if mode == 'quick' else (10, 4, {41, 42, 46, 53, 57, 58})
K = 'commander chief cuirassier hussar grenadier gunner rifleman sapper courier agent barrel drum'.split()
open_ = [(n * n - n * D - n + c) not in blocked for c in range(n)]  # is the square ahead of the front row free
def feats(s):
    f = {}
    def add(k, v=1): f[k] = f.get(k, 0) + v
    d = s.index('drum'); r, c = divmod(d, n); side = 0
    for a, b in ((1, 0), (-1, 0), (0, 1), (0, -1)):
        y, x = r + a, c + b
        if 0 <= y < D and 0 <= x < n and s[y * n + x] != 'barrel': side += 1; add('by:' + s[y * n + x])
    add('open', side)
    for i, k in enumerate(s):
        y, x = divmod(i, n); add(f'{k}:{y}')
        if y == 0: add(f'{k}:{"lane" if open_[x] else "shut"}')
    add(f'drumcol:{c}')
    return f
rows = [json.loads(l) for p in sys.argv[2:] for l in open(p) if l.endswith(']\n')]
flip = lambda s: [s[i - i % n + n - 1 - i % n] for i in range(len(s))]
A = [feats(a) for a, b, w in rows]; B = [feats(flip(b)) for a, b, w in rows]; y = np.array([w for *_, w in rows], float)
names = sorted({k for f in A + B for k in f}); ix = {k: i for i, k in enumerate(names)}
X = np.zeros((len(rows), len(names) + 1)); X[:, -1] = 1
for i, (a, b) in enumerate(zip(A, B)):
    for k, v in a.items(): X[i, ix[k]] += v
    for k, v in b.items(): X[i, ix[k]] -= v
def fit(X, y, lam=12):
    w = np.zeros(X.shape[1]); R = np.eye(len(w)) * lam; R[-1, -1] = 0.01
    for _ in range(12):
        p = 1 / (1 + np.exp(-X @ w)); H = (X * (p * (1 - p))[:, None]).T @ X + R; w += np.linalg.solve(H, X.T @ (y - p) - R @ w)
    return w
cut = len(y) * 4 // 5; w = fit(X[:cut], y[:cut]); t = X[cut:] @ w
print('games', len(y), 'held-out right', round(float(((t > 0) == (y[cut:] > .5)).mean()), 3), file=sys.stderr)
w = fit(X, y); order = np.argsort(-np.abs(w[:-1]))
print(' '.join(f'{names[i]}={w[i]:.2f}' for i in order[:24]), file=sys.stderr)
print(json.dumps({names[i]: round(float(w[i]), 2) for i in range(len(names)) if abs(w[i]) >= 0.02}))
