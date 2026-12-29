/* node tools/tune-math.js  — works out the exact return of every mode, and the `rich` chances in js/math.js that give 96.70%.
   Rounding and the max win cap are left out here; check-math.js measures them by playing. */
const TD = require('../js/config.js'); require('../js/math.js');
const C = TD.CONFIG, W = TD.WEIGHTS, TARGET = .967, norm = w => { const t = w.reduce((a, b) => a + b[1], 0); return w.map(([k, v]) => [k, v / t]); }, mean = w => norm(w).reduce((a, [k, p]) => a + k * p, 0);
const TOP = 200, conv = pw => { const out = [[1]]; for (let n = 1; n <= 15; n++) { const a = Array(TOP).fill(0); out[n - 1].forEach((p, t) => { if (p) for (const [v, q] of pw) if (t + v < TOP) a[t + v] += p * q; }); out.push(a); } return out; };
/* expected prize for each amount of total power: only the total matters, because leftover power carries on */
function prizeByPower(types, counts) {
  const kinds = norm(types).flatMap(([t, p]) => { const r = C.relics[t]; return r.vault ? norm(W.vault).map(([m, q]) => [r.v * m, r.cost, p * q]) : [[r.v, r.cost, p]]; }).sort((a, b) => a[0] - b[0]);
  const out = Array(TOP).fill(0), hit = Array(TOP).fill(0), chance = Object.fromEntries(norm(counts)), max = Math.max(...counts.map(c => c[0]));
  const walk = (i, n, p, orders, need, prize, steps) => { if (n && i === kinds.length) { const w = (chance[n] || 0) * p * orders; if (w) { let at = 0; for (let t = 0; t < TOP; t++) { while (at < steps.length && steps[at][0] <= t) at++; if (at) { out[t] += w * steps[at - 1][1]; hit[t] += w; } } } return; } if (i === kinds.length) return;
    let q = p, o = orders, s = steps, a = need, b = prize; for (let k = 0; n + k <= max; k++) { if (k) { q *= kinds[i][2]; o = o * (n + k) / k; a += kinds[i][1]; b += kinds[i][0]; s = [...s, [a, b]]; } walk(i + 1, n + k, q, o, a, b, s); } };
  walk(0, 0, 1, 1, 0, 0, []); return { out, hit }; }
const boxAvg = (keys, auto) => { const open = Math.min(3, keys + (auto ? 1 : 0)); return open ? open * mean(W.box) : 1; };
function round(L, rel, atk, auto) { const T = conv(norm(L.power)); let e = 0, h = 0; for (const [k, pk] of norm(W.keys)) for (const [g, pg] of norm(L.gems)) { const n = atk ? Math.min(15 - k - atk, g) + atk : g; let v = 0; T[n].forEach((p, t) => { v += p * rel.out[t]; h += pk * pg * p * rel.hit[t]; }); e += pk * pg * v * boxAvg(k, auto); } return [e * mean(W.boost), h]; }
const solve = (q, l, want) => (want - q) / (l - q), show = (n, q, l, x, ret, hit) => console.log(n.padEnd(7), 'quiet', q.toFixed(3), 'rich', l.toFixed(3), '| needs rich', x.toFixed(5), '| now', W.rich[n], '| return now', (ret * 100).toFixed(2) + '%', '| hit', (hit * 100).toFixed(1) + '%');
const sc = Object.fromEntries(norm(W.scatters)), sure = ['scarab', 'mask', 'eagle'].reduce((a, t) => a + C.relics[t].v, 0) + C.relics.cup.v * mean(W.vault); let fromBonus = 0, fromBonusTarget = 0;
for (const [n, F] of Object.entries(C.features)) { const rel = prizeByPower(W.relicFeat, W.relics.map(([k, p]) => [Math.min(8, k + F.tre), p])), g = sure * (F.autoBox ? mean(W.box) : 1), [q, hq] = round(W.quiet, rel, F.atk, F.autoBox), [l, hl] = round(W.lush, rel, F.atk, F.autoBox), r = W.rich[F.id], now = g + (F.rounds - 1) * (q + r * (l - q));
  show(F.id, q, l, solve(q, l, (TARGET * F.price - g) / (F.rounds - 1)), now / F.price, hq + r * (hl - hq)); fromBonus += sc[n] * now; fromBonusTarget += sc[n] * TARGET * F.price; }
{ const rel = prizeByPower(W.relic, W.relics), [q, hq] = round(W.quiet, rel, 0, false), [l, hl] = round(W.lush, rel, 0, false), keys = norm(W.keys).reduce((a, [k, p]) => a + p * boxAvg(k), 0), cache = sc[2] * C.scatterCache * keys * mean(W.boost), r = W.rich.base;
  show('base', q, l, solve(q, l, TARGET - fromBonusTarget - cache), q + r * (l - q) + cache + fromBonus, hq + r * (hl - hq)); }
