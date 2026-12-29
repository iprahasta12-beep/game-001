/* node tools/check-math.js [spins]  — checks every book adds up, then prints mock numbers. */
const TD = require('../js/config.js'); require('../js/math.js');
const n = +process.argv[2] || 200000, C = TD.CONFIG, M = TD.MockMath; let bad = 0;
function verify(b) {
  const fail = m => { bad++; if (bad < 6) console.log('BAD', b.id, b.mode, m); }; let run = 0, board, wins, got, use;
  for (const e of b.events) {
    if (e.type === 'reveal') { board = e; wins = 0; got = {}; use = 0;
      const g = e.gems.map(x => x.pos), r = [...e.relics.map(x => x.pos), ...e.scatters];
      for (const s of [g, r]) if (new Set(s).size !== s.length || s.some(p => !(p >= 0 && p < C.cols * C.rows))) fail('cells overlap'); }
    if (e.type === 'reveal') { const base = e.stage === 'base', keys = e.gems.filter(g => g.key).length; if (keys > 3 || (base ? e.gems.length - keys > 11 || e.relics.length > 5 : e.gems.length > 15 || e.relics.length > 8)) fail('too many symbols'); }
    if (e.type === 'charge') { const g = board.gems.find(x => x.pos === e.pos); if (!g || g.power !== e.gemPower) fail('gem'); if (e.hits.reduce((s, h) => s + h.use, 0) + e.left !== e.gemPower) fail('power');
      for (const h of e.hits) { got[h.pos] = (got[h.pos] || 0) + h.use; if (got[h.pos] !== h.power || h.power > h.cost || h.woke !== (h.power === h.cost)) fail('cost'); if (h.woke) wins += h.prize; } }
    if (e.type === 'roundWin') { if (Math.abs(wins - e.prizes) > 1e-6 || Math.abs((e.prizes + e.cache) * e.boost * e.box - e.amount) > .006) fail('round'); run += e.amount; if (Math.abs(run - e.total) > 1e-6) fail('total'); }
  }
  const z = b.events.at(-1), want = Math.min(C.maxWin, Math.floor(run * 10 + .5 + 1e-7) / 10);
  if (z.type !== 'finalWin' || Math.abs(z.raw - run) > 1e-6 || Math.abs(z.raw + z.rounding - z.overMax - z.amount) > 1e-6 || z.amount !== b.payoutMultiplier || Math.abs(want - z.amount) > 1e-6) fail('payout');
}
for (const k in M.FORCE) for (let i = 0; i < 20; i++) { const b = M.play({ force: k }); verify(b); if (!i) console.log('force', k.padEnd(8), b.payoutMultiplier + '×'); }
const run = (mode, cost, n) => { let s = 0, h = 0, mx = 0, f = 0; for (let i = 0; i < n; i++) { const b = M.play({ mode }); verify(b); s += b.payoutMultiplier; h += b.payoutMultiplier > 0; mx = Math.max(mx, b.payoutMultiplier); f += b.events.some(e => e.type === 'featureStart'); }
  console.log(mode.padEnd(7), 'mock RTP', (100 * s / n / cost).toFixed(1) + '%', '| hit', (100 * h / n).toFixed(1) + '%', '| feature 1 in', (n / f).toFixed(1), '| max', mx + '×'); };
for (const [a, w] of [[1.24, 1.2], [1.25, 1.3], [5000.04, 5000], [6120, 5000]]) if (M.settle(a).amount !== w) { bad++; console.log('BAD settle', a); }
run('base', 1, n); for (const F of Object.values(C.features)) run(F.id, F.price, Math.ceil(n / 10));
console.log(bad ? bad + ' problems' : 'All books add up.'); process.exit(bad ? 1 : 0);
