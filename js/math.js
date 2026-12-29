/* Mock math. Makes one "book" per play; the front end only plays books and never decides a result.
   Rules and weights are ported from the Asgardian Hammer example, on a 6×3 grid.
   The weights are prototype values for testing look and flow. They are NOT certified math.
   Pure JS, no DOM, so Node can run it too. */
(function (root) {
const TD = root.TD = root.TD || {}, C = TD.CONFIG, N = C.cols * C.rows;
const W = TD.WEIGHTS = {
  gems:   [[0, 4], [1, 10], [2, 16], [3, 18], [4, 16], [5, 12], [6, 9], [7, 6], [8, 4], [9, 2], [10, 2], [11, 1]],
  power:  [[1, 46], [3, 28], [6, 15], [9, 7], [12, 4]],
  keys:   [[0, 70], [1, 22], [2, 6], [3, 2]],
  box:    [[2, 40], [3, 30], [4, 20], [5, 10]],
  relics: [[1, 25], [2, 35], [3, 25], [4, 15]],
  relic:     [['scarab', 45], ['mask', 35], ['eagle', 20]],
  relicFeat: [['scarab', 38], ['mask', 30], ['eagle', 20], ['cup', 9], ['cauldron', 3]],
  scatters: [[0, 62], [1, 22], [2, 10], [3, 4], [4, 1.4], [5, .5], [6, .1]],
};
const r2 = n => Math.round(n * 100) / 100;
let rnd = Math.random;
const pick = w => { let r = rnd() * w.reduce((a, b) => a + b[1], 0); for (const [k, v] of w) if ((r -= v) < 0) return k; return w[0][0]; };
const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const cells = () => shuffle([...Array(N).keys()]);
const vaultMult = t => C.relics[t].vault ? 2 + (rnd() < .5 ? 1 : 0) : 1;

/* ---------- boards. `f` holds forced values from the test tools ---------- */
function gemList(powers, keys) { const at = cells(); return [...powers.map(p => ({ pos: at.pop(), power: p })), ...keys.map(m => ({ pos: at.pop(), key: true, mult: m }))]; }
const many = (n, fn) => [...Array(Math.max(0, n))].map(fn);
function baseBoard(f = {}) {
  const gems = gemList(f.powers || many(pick(W.gems), () => pick(W.power)), f.keys || many(pick(W.keys), () => pick(W.box)));
  const cols = shuffle([...Array(C.cols).keys()]), scatters = many(f.scatters ?? pick(W.scatters), (_, k) => Math.floor(rnd() * C.rows) * C.cols + cols[k]);
  const free = cells().filter(i => !scatters.includes(i));
  const relics = (f.relics || many(pick(W.relics), () => pick(W.relic))).map(t => ({ pos: free.pop(), relic: t, vaultMult: vaultMult(t) }));
  return { gems, relics, scatters, autoBox: 0 };
}
function featBoard(F, guaranteed, f) {
  const at = cells(), put = ts => ts.map(t => ({ pos: at.pop(), relic: t, vaultMult: vaultMult(t) }));
  if (f) return { gems: gemList(f.powers, f.keys), relics: put(f.relics), scatters: [], autoBox: F.autoBox ? 5 : 0 };
  if (guaranteed) return { gems: gemList(many(7, () => 12), []), relics: put(['scarab', 'mask', 'eagle', 'cup']), scatters: [], autoBox: F.autoBox ? pick(W.box) : 0 };
  const n = Math.min(13, pick(W.gems) + F.atk), k = Math.min(15 - n, pick(W.keys));
  return { gems: gemList(many(n, () => pick(W.power)), many(k, () => pick(W.box))), relics: put(many(Math.min(8, pick(W.relics) + F.tre), () => pick(W.relicFeat))), scatters: [], autoBox: F.autoBox ? pick(W.box) : 0 };
}

/* ---------- one round → events. Returns the round award in × bet ---------- */
function playBoard(o, ev, total, info) {
  ev.push({ type: 'reveal', ...info, gems: o.gems, relics: o.relics, scatters: o.scatters });
  const atk = o.gems.filter(g => !g.key).sort((a, b) => a.power - b.power || a.pos - b.pos), keys = o.gems.filter(g => g.key).sort((a, b) => a.pos - b.pos);
  const worth = t => r2(C.relics[t.relic].v * t.vaultMult);
  const queue = o.relics.map(t => ({ ...t, got: 0 })).sort((a, b) => worth(a) - worth(b) || a.pos - b.pos);
  ev.push({ type: 'power', total: atk.reduce((s, g) => s + g.power, 0) });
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
  const box = boxes.length ? Math.min(C.maxBox, boxes.reduce((a, b) => a + b, 0)) : 1, raw = r2((prize + cache) * box), amount = r2(Math.min(raw, C.maxWin - total));
  ev.push({ type: 'roundWin', prizes: r2(prize), cache, box, raw, amount, total: r2(total + amount) });
  if (amount < raw) ev.push({ type: 'maxWin', total: C.maxWin });
  return amount;
}

let nextId = 1;
function makeBook(mode, f) {
  const ev = []; let total = 0, ns = 0, F = Object.values(C.features).find(x => x.id === mode);
  if (!F) { const o = baseBoard(f); ns = o.scatters.length; total = r2(playBoard(o, ev, 0, { stage: 'base' })); F = ns >= 3 ? C.features[Math.min(6, ns)] : null; }
  if (F && total < C.maxWin) {
    const start = total, sure = Math.floor(rnd() * F.rounds);
    ev.push({ type: 'featureStart', feature: F.id, scatters: ns, bought: !ns, rounds: F.rounds });
    for (let r = 0; r < F.rounds && total < C.maxWin; r++) total = r2(total + playBoard(featBoard(F, r === sure, f && f.feature), ev, total, { stage: F.id, round: r + 1, rounds: F.rounds }));
    ev.push({ type: 'featureEnd', feature: F.id, amount: r2(total - start) });
  }
  ev.push({ type: 'finalWin', amount: total });
  return { id: nextId++, mode: mode || 'base', payoutMultiplier: total, events: ev.map((e, index) => ({ index, ...e })) };
}

/* ---------- forced results for the test tools ---------- */
const until = ok => { let b; for (let i = 0; i < 200000; i++) { b = makeBook('base', { scatters: rnd() < .8 ? 0 : 1 }); if (ok(b.payoutMultiplier, b)) return b; } return b; };
const woken = b => b.events.filter(e => e.type === 'charge').flatMap(e => e.hits).filter(h => h.woke).length;
const FORCE = {
  none:   ['No win',            () => until(p => p === 0)],
  small:  ['Small win',         () => until(p => p > 0 && p < 5)],
  big:    ['Big win',           () => until(p => p >= C.bigWin && p < C.megaWin)],
  mega:   ['Mega win',          () => until(p => p >= C.megaWin)],
  carry:  ['Power carries on',  () => until((p, b) => b.events.some(e => e.type === 'charge' && e.hits.length >= 2) && woken(b) >= 3)],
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
  FORCE,
  play({ mode = 'base', force, rng } = {}) { rnd = rng || Math.random; try { return force ? FORCE[force][1]() : makeBook(mode); } finally { rnd = Math.random; } },
};
if (typeof module !== 'undefined') module.exports = TD;
})(typeof window !== 'undefined' ? window : globalThis);
