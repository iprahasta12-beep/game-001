/* Test math. Makes one "book" per play; the front end only plays books and never decides a result.
   Rules follow the official rules PDF on a 6×3 grid. The PDF gives prices, prizes, bonus frequencies and the 96.70% return,
   but no symbol odds, so the odds below are our own, tuned to that return with tools/tune-math.js. They are NOT certified math.
   Pure JS, no DOM, so Node can run it too. */
(function (root) {
const TD = root.TD = root.TD || {}, C = TD.CONFIG, N = C.cols * C.rows;
const W = TD.WEIGHTS = {
  // A board is "quiet" or "rich". `rich` is the chance of a rich board in each mode, and it sets the return.
  rich:  { base: 0.03017, trail: 0.00655, temple: 0.06234, tomb: 0.15448, city: 0.12878 },
  quiet: { gems: [[0, 24], [1, 34], [2, 26], [3, 11], [4, 5]], power: [[1, 88], [3, 10], [6, 1.5], [9, 0.4], [12, 0.1]] },
  lush:  { gems: [[3, 18], [4, 18], [5, 16], [6, 14], [7, 12], [8, 9], [9, 6], [10, 4], [11, 3]], power: [[1, 40], [3, 28], [6, 17], [9, 9], [12, 6]] },
  keys:   [[0, 84], [1, 12], [2, 3], [3, 1]],
  box:    [[2, 40], [3, 30], [4, 20], [5, 10]],
  boost:  [[1, 83], [2, 13], [5, 4]],
  vault:  [[2, 97], [3, 3]],   // ×3 has to be rare: the guaranteed vault round alone is worth most of a 60× bonus
  relics: [[1, 25], [2, 35], [3, 25], [4, 15]],
  relic:     [['scarab', 45], ['mask', 35], ['eagle', 20]],
  relicFeat: [['scarab', 38], ['mask', 30], ['eagle', 20], ['cup', 9], ['cauldron', 3]],
  scatters: [[0, 76.5], [1, 20], [2, 3], ...[3, 4, 5, 6].map(n => [n, 100 / C.odds[n]])],   // in %
};
W.scatters[0][1] = 100 - W.scatters.slice(1).reduce((a, b) => a + b[1], 0);
const r2 = n => Math.round(n * 100) / 100;
let rnd = Math.random;
const pick = w => { let r = rnd() * w.reduce((a, b) => a + b[1], 0); for (const [k, v] of w) if ((r -= v) < 0) return k; return w[0][0]; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cells = () => shuffle([...Array(N).keys()]);
const vaultMult = t => C.relics[t].vault ? pick(W.vault) : 1;

/* ---------- boards. `f` holds forced values from the test tools ---------- */
function gemList(powers, keys) { const at = cells(); return [...powers.map(p => ({ pos: at.pop(), power: p })), ...keys.map(m => ({ pos: at.pop(), key: true, mult: m }))]; }
const many = (n, fn) => [...Array(Math.max(0, n))].map(fn);
const mood = mode => rnd() < W.rich[mode] ? W.lush : W.quiet;
function baseBoard(f = {}) {
  const L = f.lush ? W.lush : mood('base');
  const gems = gemList(f.powers || many(pick(L.gems), () => pick(L.power)), f.keys || many(pick(W.keys), () => pick(W.box)));
  const cols = shuffle([...Array(C.cols).keys()]), scatters = many(f.scatters ?? pick(W.scatters), (_, k) => Math.floor(rnd() * C.rows) * C.cols + cols[k]);
  const free = cells().filter(i => !scatters.includes(i));
  const relics = (f.relics || many(pick(W.relics), () => pick(W.relic))).map(t => ({ pos: free.pop(), relic: t, vaultMult: vaultMult(t) }));
  return { gems, relics, scatters, boost: f.boost || pick(W.boost), autoBox: 0 };
}
function featBoard(F, guaranteed, f) {
  const at = cells(), put = ts => ts.map(t => ({ pos: at.pop(), relic: t, vaultMult: vaultMult(t) }));
  if (f) return { gems: gemList(f.powers, f.keys), relics: put(f.relics), scatters: [], boost: f.boost || 1, autoBox: F.autoBox ? 5 : 0 };
  if (guaranteed) return { gems: gemList(many(7, () => 12), []), relics: put(['scarab', 'mask', 'eagle', 'cup']), scatters: [], boost: 1, autoBox: F.autoBox ? pick(W.box) : 0 };
  const L = mood(F.id), k = pick(W.keys), n = Math.min(15 - k - F.atk, pick(L.gems)) + F.atk;   // 15 gems and keys at most; keys and bonus gems always fit
  return { gems: gemList(many(n, () => pick(L.power)), many(k, () => pick(W.box))), relics: put(many(Math.min(8, pick(W.relics) + F.tre), () => pick(W.relicFeat))), scatters: [], boost: pick(W.boost), autoBox: F.autoBox ? pick(W.box) : 0 };
}

/* ---------- one round → events. Returns the raw round award in × bet ---------- */
function playBoard(o, ev, total, info) {
  ev.push({ type: 'reveal', ...info, gems: o.gems, relics: o.relics, scatters: o.scatters });
  const atk = o.gems.filter(g => !g.key).sort((a, b) => a.power - b.power || a.pos - b.pos), keys = o.gems.filter(g => g.key).sort((a, b) => a.pos - b.pos);
  const worth = t => r2(C.relics[t.relic].v * t.vaultMult);
  const queue = o.relics.map(t => ({ ...t, got: 0 })).sort((a, b) => worth(a) - worth(b) || a.pos - b.pos);
  ev.push({ type: 'power', total: atk.reduce((s, g) => s + g.power, 0) });
  ev.push({ type: 'boost', value: o.boost });
  const boxes = [], open = (value, pos) => { boxes.push(value); ev.push({ type: 'unlock', box: boxes.length - 1, value, pos, total: Math.min(C.maxBox, boxes.reduce((a, b) => a + b, 0)) }); };
  if (o.autoBox) open(o.autoBox, null);
  for (const k of keys) if (boxes.length < 3) open(k.mult, k.pos);
  let q = 0, prize = 0;
  for (const g of atk) {
    if (q >= queue.length) break;
    let left = g.power; const hits = [];
    while (left > 0 && q < queue.length) {
      const t = queue[q], cost = C.relics[t.relic].cost, use = Math.min(left, cost - t.got); t.got += use; left -= use;
      const woke = t.got >= cost; hits.push({ pos: t.pos, relic: t.relic, use, power: t.got, cost, woke, ...(woke ? { prize: worth(t), vaultMult: t.vaultMult } : {}) });
      if (woke) { prize += worth(t); q++; }
    }
    ev.push({ type: 'charge', pos: g.pos, gemPower: g.power, hits, left });
  }
  const cache = o.scatters.length === 2 ? C.scatterCache : 0;
  if (cache) ev.push({ type: 'scatterCache', positions: o.scatters, amount: cache });
  const box = boxes.length ? Math.min(C.maxBox, boxes.reduce((a, b) => a + b, 0)) : 1, raw = r2((prize + cache) * o.boost * box);
  ev.push({ type: 'roundWin', prizes: r2(prize), cache, boost: o.boost, box, amount: raw, total: r2(total + raw) });
  return raw;
}
/* All raw round awards are added first. Then the total is rounded to the nearest 0.1× (halves go up) and capped. */
const settle = raw => { const rounded = Math.floor(raw * 10 + .5 + 1e-7) / 10, amount = Math.min(rounded, C.maxWin); return { raw, rounding: r2(rounded - raw), overMax: r2(rounded - amount), amount }; };

let nextId = 1;
function makeBook(mode, f) {
  const ev = []; let total = 0, ns = 0, F = Object.values(C.features).find(x => x.id === mode);
  if (!F) { const o = baseBoard(f); ns = o.scatters.length; total = r2(playBoard(o, ev, 0, { stage: 'base' })); F = ns >= 3 ? C.features[Math.min(6, ns)] : null; }
  if (F) {
    const start = total, sure = Math.floor(rnd() * F.rounds);
    ev.push({ type: 'featureStart', feature: F.id, scatters: ns, bought: !ns, rounds: F.rounds });
    for (let r = 0; r < F.rounds; r++) total = r2(total + playBoard(featBoard(F, r === sure, f && f.feature), ev, total, { stage: F.id, round: r + 1, rounds: F.rounds }));
    ev.push({ type: 'featureEnd', feature: F.id, amount: r2(total - start) });
  }
  const end = settle(total); if (end.overMax) ev.push({ type: 'maxWin', total: C.maxWin });
  ev.push({ type: 'finalWin', ...end });
  return { id: nextId++, mode: mode || 'base', payoutMultiplier: end.amount, events: ev.map((e, index) => ({ index, ...e })) };
}

/* ---------- forced results for the test tools ---------- */
const until = (ok, lush = true) => { let b; for (let i = 0; i < 200000; i++) { b = makeBook('base', { lush, scatters: rnd() < .8 ? 0 : 1 }); if (ok(b.payoutMultiplier, b)) return b; } return b; };
const woken = b => b.events.filter(e => e.type === 'charge').flatMap(e => e.hits).filter(h => h.woke).length;
const FORCE = {
  none:   ['No win',            () => until(p => p === 0, false)],
  small:  ['Small win',         () => until(p => p > 0 && p < 5, false)],
  big:    ['Big win',           () => until(p => p >= C.bigWin && p < C.megaWin)],
  mega:   ['Mega win',          () => until(p => p >= C.megaWin)],
  carry:  ['Power carries on',  () => until((p, b) => b.events.some(e => e.type === 'charge' && e.hits.length >= 2) && woken(b) >= 3)],
  boost:  ['Treasure boost ×5', () => makeBook('base', { powers: [1, 3, 6], relics: ['scarab', 'mask'], boost: 5, scatters: 0, keys: [] })],
  keys:   ['All 3 boxes open',  () => makeBook('base', { powers: [1, 3, 3, 6], relics: ['scarab', 'mask'], keys: [2, 3, 5], scatters: 0 })],
  symbols:['Every gem and relic', () => makeBook('base', { powers: [1, 3, 6, 9, 12, 12, 12, 12, 9, 9], relics: ['scarab', 'mask', 'eagle', 'cup', 'cauldron'], keys: [2], scatters: 1 })],
  cache:  ['2 scatters',        () => makeBook('base', { scatters: 2 })],
  trail:  ['3 scatters',        () => makeBook('base', { scatters: 3 })],
  temple: ['4 scatters',        () => makeBook('base', { scatters: 4 })],
  tomb:   ['5 scatters',        () => makeBook('base', { scatters: 5 })],
  city:   ['6 scatters',        () => makeBook('base', { scatters: 6 })],
  max:    ['Max win',           () => makeBook('base', { scatters: 3, feature: { powers: [12, 12, 12, 12, 12, 12, 12, 12, 9], keys: [5, 5, 5], relics: ['cup', 'cauldron'] } })],
};
TD.MockMath = {
  FORCE, settle,
  play({ mode = 'base', force, rng } = {}) { rnd = rng || Math.random; try { return force ? FORCE[force][1]() : makeBook(mode); } finally { rnd = Math.random; } },
};
if (typeof module !== 'undefined') module.exports = TD;
})(typeof window !== 'undefined' ? window : globalThis);
