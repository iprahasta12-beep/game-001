/* Small helpers: game clock + tweens, sound, particles, and where results come from. */
(function () {
const TD = window.TD;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k;
const E = {
  lin: k => k, inQ: k => k * k, outQ: k => 1 - (1 - k) * (1 - k), inC: k => k ** 3, outC: k => 1 - (1 - k) ** 3, io: k => k < .5 ? 2 * k * k : 1 - (2 - 2 * k) ** 2 / 2,
  back: k => 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2, elastic: k => k <= 0 ? 0 : k >= 1 ? 1 : 2 ** (-9 * k) * Math.sin((k * 8 - .75) * 2.094) + 1,
};
const REDUCE = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- clock: every game wait and tween runs on game time, so a speed change applies mid-animation ---------- */
const Clock = { speed: 1, jobs: new Set(),
  tween(ms, fn, { ease = E.outC, delay = 0 } = {}) { return new Promise(res => { this.jobs.add({ t: -delay, ms: Math.max(1, ms), fn, ease, res }); if (!delay) fn(ease(0), 0); }); },
  wait(ms) { return new Promise(res => this.jobs.add({ t: 0, ms, res })); },
  step(dt) { dt *= this.speed; for (const j of [...this.jobs]) { j.t += dt; if (j.t < 0) continue; const k = Math.min(1, j.t / j.ms); if (j.fn) j.fn(j.ease(k), k); if (k >= 1) { this.jobs.delete(j); j.res(); } } } };

/* ---------- sound: WebAudio synth, no audio files ---------- */
const Snd = { sfx: true, music: false, ctx: null, mus: null,
  ac() { if (!this.ctx) try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return null; } return this.ctx; },
  unlock() { const a = this.ac(); if (a && a.state === 'suspended') a.resume(); this.setMusic(this.music); },
  tone(f, d, type = 'sine', vol = .12, when = 0, slide = 1) { const a = this.ctx; if (!a || a.state !== 'running' || !this.sfx) return; const t = a.currentTime + when, o = a.createOscillator(), g = a.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (slide !== 1) o.frequency.exponentialRampToValueAtTime(Math.max(30, f * slide), t + d);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(a.destination); o.start(t); o.stop(t + d + .02); },
  noise(d, vol = .1, freq = 1200, when = 0) { const a = this.ctx; if (!a || a.state !== 'running' || !this.sfx) return; const n = Math.floor(a.sampleRate * d), b = a.createBuffer(1, n, a.sampleRate), x = b.getChannelData(0); for (let i = 0; i < n; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 2;
    const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; g.gain.value = vol; s.connect(f).connect(g).connect(a.destination); s.start(a.currentTime + when); },
  play(n, v = 0) { const T = (...a) => this.tone(...a), arp = (fs, gap, d, vol) => fs.forEach((f, i) => T(f, d, 'triangle', vol, i * gap));
    switch (n) {
      case 'click': T(720, .05, 'triangle', .06); break;
      case 'spin': this.noise(.35, .12, 700); T(180, .3, 'sine', .12, 0, 2); break;
      case 'land': T(150 + v * 10, .1, 'sine', .16, 0, .5); this.noise(.06, .06, 2200); break;
      case 'scatter': arp([659, 988, 1319], .05, .4, .1); break;
      case 'count': T(330 + v * 9, .05, 'triangle', .05); break;
      case 'fly': this.noise(.3, .07, 1800); T(380, .3, 'sine', .07, 0, 2.2); break;
      case 'hit': T(120 + v * 4, .22, 'sine', .28, 0, .4); T(900 + v * 30, .16, 'triangle', .06); this.noise(.1, .1, 900); break;
      case 'tick': T(520 + v * 28, .06, 'triangle', .06); break;
      case 'wake': arp([523, 784, 1047, 1319], .055, .32, .1); T(98, .5, 'sine', .2); break;
      case 'key': T(1200, .08, 'square', .03); T(1700, .3, 'triangle', .07, .06); break;
      case 'box': arp([587, 880, 1175], .05, .35, .1); this.noise(.08, .1, 3000); break;
      case 'win': arp([523, 659, 784, 1047], .07, .3, .1); break;
      case 'big': arp([392, 523, 659, 784, 1047, 1319, 1568], .09, .5, .12); T(65, 1, 'sine', .25); break;
      case 'coin': T(1900 + Math.random() * 500, .07, 'triangle', .035); break;
      case 'lose': T(220, .2, 'sine', .06, 0, .7); break;
      case 'gate': this.noise(.6, .3, 160); this.noise(.5, .16, 420, .05); T(58, .7, 'sine', .3, 0, .7); arp([294, 440, 587], .08, .7, .07); break;
      case 'whoosh': this.noise(.9, .22, 700); this.noise(.6, .2, 1900, .25); T(110, .9, 'sine', .16, 0, 4); break;
      case 'arrive': T(55, 1.1, 'sine', .32, 0, .6); this.noise(.5, .14, 3500); arp([392, 587, 784, 1175], .05, 1, .09); break;
      case 'feature': [98, 98, 131, 147].forEach((f, i) => { T(f, .4, 'sine', .3, i * .22, .6); this.noise(.12, .12, 500, i * .22); }); arp([392, 494, 587, 784], .22, .7, .09); break;
    } },
  setMusic(on) { this.music = on; const a = this.ctx; if (!a) return; if (!on || this.mus) { if (!on && this.mus) { clearInterval(this.mus.timer); this.mus.out.disconnect(); this.mus = null; } return; }
    const out = a.createGain(); out.gain.value = .09; out.connect(a.destination); const scale = [220, 261.6, 293.7, 329.6, 392, 440]; let k = 0, next = a.currentTime + .1;   // soft drum pulse + pan flute notes
    const note = (f, t, d, v, type) => { const o = a.createOscillator(), g = a.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (type === 'sine' && f < 120) o.frequency.exponentialRampToValueAtTime(f * .5, t + d); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g).connect(out); o.start(t); o.stop(t + d + .05); };
    const sched = () => { if (next < a.currentTime) next = a.currentTime + .05; while (next < a.currentTime + .6) { if (k % 8 === 0 || k % 8 === 3 || k % 8 === 6) note(k % 8 ? 90 : 70, next, .3, .9, 'sine'); if (k % 4 === 2 && Math.random() < .7) note(scale[Math.floor(Math.random() * 6)], next, 1.1, .3, 'triangle'); if (k % 32 === 0) [110, 164.8].forEach(f => note(f, next, 7, .22, 'triangle')); next += .27; k++; } };
    sched(); this.mus = { out, timer: setInterval(sched, 200) }; } };

/* ---------- particles: one pool of sprites ---------- */
class Fx { constructor(tex) { this.tex = tex; this.view = new PIXI.Container(); this.add = new PIXI.Container(); this.view.addChild(this.add); this.live = []; this.pool = []; }
  spawn(p) { if (this.live.length > 900) return; const s = this.pool.pop() || new PIXI.Sprite(); s.texture = this.tex[p.tex || 'soft']; s.anchor.set(.5); s.tint = p.tint ?? 0xffffff; s.blendMode = p.solid ? 'normal' : 'add'; s.alpha = 0; s.rotation = p.rot || 0; (p.solid ? this.view : this.add).addChild(s); this.live.push({ vx: 0, vy: 0, g: 0, t: -(p.delay || 0), size: 20, grow: 0, ...p, s }); }
  step(dt) { dt *= Math.min(Clock.speed, 6); const f = dt / 16.7; this.live = this.live.filter(p => { p.t += dt; if (p.t < 0) return true; const k = p.t / p.life, s = p.s;
      if (k >= 1) { p.done && p.done(); s.removeFromParent(); this.pool.push(s); return false; }
      if (p.to) { const e = E.io(k); s.position.set(lerp(p.x, p.to.x, e), lerp(p.y, p.to.y, e) - Math.sin(k * Math.PI) * (p.arc || 0)); } else { p.vy += p.g * f; p.x += p.vx * f; p.y += p.vy * f; s.position.set(p.x, p.y); }
      const z = p.size * (1 + p.grow * E.outC(k)), sc = z / s.texture.width; s.scale.set(p.tex === 'coin' ? sc * Math.max(.18, Math.abs(Math.cos(p.t / 90 + (p.spin || 0)))) : sc, sc);
      if (p.vr) s.rotation += p.vr * f; s.alpha = (p.alpha ?? 1) * (p.solid || p.keep ? clamp((1 - k) * 4) : (1 - k) * clamp(k * 10)); return true; }); }
  sparks(at, n, tint, v = 1) { if (REDUCE) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, u = (2 + Math.random() * 8) * v; this.spawn({ x: at.x, y: at.y, vx: Math.cos(a) * u, vy: Math.sin(a) * u - 2, g: .22, size: 10 + Math.random() * 18, life: 350 + Math.random() * 450, tint: Math.random() < .3 ? 0xffffff : tint }); } }
  glow(at, size, tint, life = 500) { this.spawn({ x: at.x, y: at.y, size: size * .5, grow: 1.2, life, tint }); }
  ring(at, size, tint, life = 450) { this.spawn({ tex: 'ring', x: at.x, y: at.y, size: size * .3, grow: 3, life, tint }); }
  coins(at, n, up = 1) { if (REDUCE) n = Math.ceil(n / 4); for (let i = 0; i < n; i++) this.spawn({ tex: 'coin', solid: true, x: at.x, y: at.y, vx: (Math.random() - .5) * 13 * up, vy: -(5 + Math.random() * 10) * up, g: .45, size: 22 + Math.random() * 18, life: 900 + Math.random() * 600, spin: Math.random() * 6 }); }
  coinsTo(from, to, n) { for (let i = 0; i < n; i++) this.spawn({ tex: 'coin', solid: true, x: from.x + (Math.random() - .5) * 50, y: from.y + (Math.random() - .5) * 40, to: { x: to.x + (Math.random() - .5) * 40, y: to.y }, arc: 60 + Math.random() * 120, delay: i * 40, size: 24 + Math.random() * 10, life: 560 + Math.random() * 160, spin: Math.random() * 6, done: () => i % 3 || Snd.play('coin') }); }
}

/* ---------- where results come from. Swap getBook() for a server call when the real math is ready ---------- */
const Books = { loaded: null, at: {}, name: '',
  async getBook({ mode, force }) {
    if (this.loaded && !force) { const set = this.loaded.filter(b => (b.mode || 'base') === mode); if (set.length) { const i = this.at[mode] || 0; this.at[mode] = i + 1; return set[i % set.length]; } }
    return TD.MockMath.play({ mode, force }); },
  load(text, name) { let d; try { d = JSON.parse(text); } catch (e) { d = text.trim().split(/\r?\n/).map(l => JSON.parse(l)); }
    d = Array.isArray(d) ? d : d.books || [d]; const known = ['reveal', 'power', 'boost', 'unlock', 'charge', 'scatterCache', 'roundWin', 'maxWin', 'featureStart', 'featureEnd', 'finalWin'];
    d.forEach((b, i) => { if (typeof b.payoutMultiplier !== 'number' || !Array.isArray(b.events) || !b.events.some(e => e.type === 'reveal')) throw Error(`Book ${i + 1} needs payoutMultiplier and events with a reveal.`); const x = b.events.find(e => !known.includes(e.type)); if (x) throw Error(`Book ${i + 1} has an unknown event type: ${x.type}`);
      const N = TD.CONFIG.cols * TD.CONFIG.rows, at = p => Number.isInteger(p) && p >= 0 && p < N;
      b.events.forEach(e => { if (e.type === 'reveal' && !(Array.isArray(e.gems) && Array.isArray(e.relics) && Array.isArray(e.scatters) && e.gems.every(g => at(g.pos) && (g.key || TD.CONFIG.gems[g.power])) && e.relics.every(r => at(r.pos) && TD.CONFIG.relics[r.relic]) && e.scatters.every(at))) throw Error(`Book ${i + 1} has a reveal with an unknown symbol or cell.`); }); });
    if (!d.length) throw Error('The file has no books.'); this.loaded = d; this.at = {}; this.name = name; return d.length; },
  clear() { this.loaded = null; this.name = ''; } };
Object.assign(TD, { clamp, lerp, E, REDUCE, Clock, Snd, Fx, Books });
})();
