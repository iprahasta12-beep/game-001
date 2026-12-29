/* Treasure Digger: board, round animation, HUD. Plays books from TD.Books.getBook(). PixiJS v8. */
(async function () {
const TD = window.TD, C = TD.CONFIG, { clamp, lerp, E, REDUCE, Clock, Snd, Fx, Books } = TD, P = PIXI;
const wait = ms => Clock.wait(ms), tween = (...a) => Clock.tween(...a), HEAD = 'Volkhov, Georgia, serif', UI = '"Open Sans", Arial, sans-serif';
const CREAM = 0xfbeedd, GOLD = 0xffc84a;
await Promise.all(['700 40px Volkhov', '700 40px "Open Sans"'].map(f => document.fonts.load(f).catch(() => {})));

const host = document.getElementById('game'), app = new P.Application();
await app.init({ resizeTo: host, preference: 'webgl', antialias: true, background: 0x001814, resolution: Math.min(devicePixelRatio || 1, 2), autoDensity: true });
host.appendChild(app.canvas); app.canvas.setAttribute('role', 'img'); app.canvas.setAttribute('aria-label', 'Treasure Digger game board. Press Space to spin.');

/* ---------- textures ---------- */
const T = {};
await Promise.all(Object.entries(TD.ASSETS).map(async ([k, src]) => { const im = new Image(); im.src = src; await im.decode(); T[k] = P.Texture.from({ resource: im, autoGenerateMipmaps: true }); }));
const paint = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; fn(c.getContext('2d')); return P.Texture.from(c); };
T.soft = paint(64, 64, g => { const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, '#fff'); r.addColorStop(.25, 'rgba(255,255,255,.65)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); });
T.ring = paint(128, 128, g => { g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 12; g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 4; g.stroke(); });
T.coin = paint(64, 64, g => { const r = g.createLinearGradient(10, 6, 54, 58); r.addColorStop(0, '#fff3b0'); r.addColorStop(.45, '#f6b92c'); r.addColorStop(1, '#a5610d'); g.fillStyle = '#6e3c05'; g.beginPath(); g.arc(32, 32, 31, 0, 7); g.fill(); g.fillStyle = r; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.strokeStyle = 'rgba(120,66,6,.75)'; g.lineWidth = 3; g.strokeRect(21, 21, 22, 22); g.strokeRect(28, 28, 8, 8); });
T.rays = paint(512, 512, g => { g.translate(256, 256); for (let i = 0; i < 16; i++) { g.rotate(Math.PI / 8); const r = g.createRadialGradient(0, 0, 20, 0, 0, 256); r.addColorStop(0, 'rgba(255,255,255,.75)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.beginPath(); g.moveTo(0, 0); g.lineTo(256, -24); g.lineTo(256, 24); g.fill(); } });

/* ---------- drawing helpers ---------- */
const box = (...kids) => { const c = new P.Container(); if (kids.length) c.addChild(...kids); return c; };
const spr = (tex, x = 0, y = 0) => { const s = new P.Sprite(T[tex]); s.anchor.set(.5); s.position.set(x, y); return s; };
const fit = (s, w, h = w) => { s.scale.set(Math.min(w / s.texture.width, h / s.texture.height)); return s; };
const goldFill = () => new P.FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xfff3b8 }, { offset: .5, color: 0xffc23a }, { offset: 1, color: 0xc97408 }], textureSpace: 'local' });
const GOLDF = goldFill();
function txt(s, size, { fill = CREAM, font = HEAD, stroke = 0, sc = 0x1a0e00, ls = 0, x = 0, y = 0, ax = .5, ay = .5, shadow = false } = {}) {
  const t = new P.Text({ text: s, resolution: 2, style: { fontFamily: font, fontWeight: '700', fontSize: size, fill, letterSpacing: ls, padding: 8, ...(stroke ? { stroke: { color: sc, width: stroke, join: 'round' } } : {}), ...(shadow ? { dropShadow: { color: 0x000000, alpha: .7, blur: 6, distance: 4, angle: 1.57 } } : {}) } });
  t.anchor.set(ax, ay); t.position.set(x, y); return t; }
const money = n => C.currency + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }), xf = v => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + '×';
const root = box(), bg = new P.Sprite(T.background), wash = spr('soft'), air = box(); bg.anchor.set(.5); wash.blendMode = 'add'; wash.alpha = 0;
app.stage.addChild(bg, wash, air, root);
const fx = new Fx(T), shakeC = box(), hud = box(), over = box(); root.addChild(shakeC, over); 
const at = (o, x = 0, y = 0) => shakeC.toLocal(new P.Point(x, y), o);
let shakeAmt = 0; const shake = n => { if (!REDUCE) shakeAmt = Math.max(shakeAmt, n); };

/* ---------- boards. Line positions are measured on the board art (board texture pixels) ---------- */
const GRID = {
  gem:   { cx: [142, 390, 639, 887, 1136, 1384, 1632].map(v => (v - 80) * .9294), ry: [182, 404, 612, 821].map(v => (v - 14) * .9294) },
  relic: { cx: [114, 367, 622, 877, 1131, 1387, 1641].map(v => (v - 40) * .8971), ry: [178, 398, 610, 826].map(v => (v - 8) * .8971) } };
class Board { constructor(kind) { const g = GRID[kind], b = spr('board_' + kind), w = b.texture.width, h = b.texture.height; this.kind = kind; this.w = w; this.h = h;
    this.cellW = g.cx[1] - g.cx[0]; this.cellH = 192; this.cells = box(); this.top = g.ry[0] - h / 2; this.gridH = g.ry[3] - g.ry[0];
    this.mask = new P.Graphics().rect(g.cx[0] - w / 2, this.top, g.cx[6] - g.cx[0], this.gridH).fill(0xffffff); this.mask.visible = false;
    this.view = box(b, this.cells, this.mask); this.sym = Array(18).fill(null); this.g = g; }
  pos(i) { const c = i % 6, r = Math.floor(i / 6), { cx, ry } = this.g; return { x: (cx[c] + cx[c + 1]) / 2 - this.w / 2, y: (ry[r] + ry[r + 1]) / 2 - this.h / 2 }; }
  put(i, s) { this.sym[i] = s; const p = this.pos(i); s.position.set(p.x, p.y); s.home = p; this.cells.addChild(s);
    s.eventMode = 'static'; s.cursor = 'pointer'; s.hitArea = new P.Rectangle(-this.cellW / 2, -96, this.cellW, 192); s.on('pointertap', () => { if (!S.busy) TD.UI.symbol(s.scatter ? { scatter: true } : s.data); }); return s; }   // tap a symbol between rounds for its details
  clip(on) { this.mask.visible = on; this.cells.mask = on ? this.mask : null; }
  async clear() { this.clip(true); const jobs = this.sym.map((s, i) => s && tween(240, k => { s.y = s.home.y + this.gridH * 1.15 * k; }, { ease: E.inQ, delay: (i % 6) * 35 + (2 - Math.floor(i / 6)) * 30 }).then(() => s.destroy({ children: true }))); await Promise.all(jobs); this.sym.fill(null); }
  async drop(list) { this.clip(true); await Promise.all(list.map(([i, s, kind]) => { this.put(i, s); const c = i % 6, r = Math.floor(i / 6), y = s.home.y, from = y - this.gridH * 1.2; s.y = from;
      return tween(330, k => { s.y = lerp(from, y, k); }, { ease: E.inQ, delay: c * 80 + (2 - r) * 55 }).then(() => { Snd.play(kind === 'scatter' ? 'scatter' : 'land', c); if (kind === 'scatter') { s.rig.land(); fx.ring(at(s), 150, 0x7ff5e0); fx.sparks(at(s), 14, 0x7ff5e0, .7); }
        return tween(230, k => { const q = Math.sin(k * Math.PI) * (1 - k * .5); s.art.scale.set(1 + q * .12, 1 - q * .17); s.y = y + q * 9; }, { ease: E.lin }); }); })); this.clip(false); }
}
const gemB = new Board('gem'), relB = new Board('relic');

/* ---------- Spine symbols: skeletons and atlases from assets/spine/ ---------- */
const SPINE_SIZE = { scarab: [834, 829], mask: [860, 979], eagle: [1101, 894], cup: [840, 905], cauldron: [938, 963], scatter: [1211, 1235] }, spineData = {};   // art size of each skeleton at rest
/* Relics get a grey twin of every solid part, drawn just above it, so glow and fire keep their full colour while the relic is still stone. */
function addStone(json, atlas, id) {
  const d = JSON.parse(JSON.stringify(json)), skin = d.skins[0].attachments; d.slots = d.slots.flatMap(s => { if (s.blend || !skin[s.name]) return [s]; const n = s.name + '__stone';
    skin[n] = Object.fromEntries(Object.entries(skin[s.name]).map(([k, a]) => [k, { ...a, path: 'stone/' + (a.path || k) }])); return [s, { ...s, name: n }]; });
  return [d, atlas.trim() + '\n\n' + atlas.trim().split('\n').map((l, i) => !i ? id + '_stone' : l.includes(':') ? l : 'stone/' + l).join('\n') + '\n']; }
function spineSym(id) { let data = spineData[id]; const stone = id !== 'scatter';
  if (!data) { let { json, atlas } = TD.SPINE[id]; if (stone) [json, atlas] = addStone(json, atlas, id); const a = new spine.TextureAtlas(atlas); a.pages.forEach((p, i) => p.setTexture(spine.SpineTexture.from(T['spine/' + id + (i ? '_stone' : '')].source))); data = spineData[id] = new spine.SkeletonJson(new spine.AtlasAttachmentLoader(a)).readSkeletonData(json); }
  const s = new spine.Spine({ skeletonData: data, autoUpdate: false }), grey = s.skeleton.slots.filter(x => x.data.name.endsWith('__stone')); s.setStone = a => grey.forEach(x => { x.pose.color.a = a; }); s.update(0); return s; }

/* ---------- symbols, in board pixels (cell ≈ 230 × 195) ---------- */
function plaque(text, w = 96, size = 42) { const g = new P.Graphics(), t = txt(text, size, { y: -1 }), c = box(g, t); c.t = t;
  c.set = (s, col = CREAM) => { t.text = s; t.style.fill = col; const W = Math.max(w, t.width + 26) / 2, H = size * .62, q = 11; g.clear().poly([-W + q, -H, W - q, -H, W, -H + q, W, H - q, W - q, H, -W + q, H, -W, H - q, -W, -H + q]).fill(0x140d02).stroke({ color: 0xe5a01e, width: 5 }); };
  c.set(text); return c; }
function gemSym(g) { const c = box(), info = g.key ? { art: 'key', color: 0xffd35a } : C.gems[g.power];
  c.glow = fit(spr('soft'), 300); c.glow.tint = info.color; c.glow.blendMode = 'add'; c.glow.alpha = 0;
  c.art = box(fit(spr(info.art, 0, -14), 180, 158)); c.tag = plaque(g.key ? '×' + g.mult : String(g.power), 100, 46); c.tag.y = 64; c.color = info.color; c.data = g; c.addChild(c.glow, c.art, c.tag); return c; }
function relicSym(r) { const R = C.relics[r.relic], c = box(); c.data = r; c.cost = R.cost; c.got = 0; c.phase = Math.random() * 6;
  c.glow = fit(spr('soft'), 330); c.glow.tint = 0xffd460; c.glow.blendMode = 'add'; c.glow.alpha = 0;
  const live = spineSym(r.relic), rig = box(live), [w, h] = SPINE_SIZE[r.relic]; rig.scale.set(Math.min(190 / w, 160 / h));   // grey stone that gains colour as power comes in
  let playing = 0; const play = () => { playing = 1.2; live.state.setAnimation(0, 'charge', false); }; c.play = play;
  const hold = box(rig); hold.y = -10; c.art = box(hold); c.k = 0; c.kNow = 0; c.energy = 0; c.charging = false;
  c.animate = (dt, now) => { c.kNow += (c.k - c.kNow) * Math.min(1, dt / 70); const goal = c.charging ? 1 : c.awake ? .12 : 0; c.energy += (goal - c.energy) * Math.min(1, dt / (goal > c.energy ? 60 : 420));
    playing -= dt / 1000; if (c.charging && playing <= 0 && !REDUCE) play();   // loops while gems feed it, then plays out
    live.setStone(c.awake ? Math.max(0, 1 - c.kNow * 1.02) : 1 - c.kNow * .85); live.update(dt / 1000);
    const f = c.awake ? 0 : Math.min(1, c.energy), g = 1 + .3 * Math.min(1, c.energy); hold.scale.set(g); hold.y = -10 - 14 * (g - 1);   // grow while charging, and move the power counter below so the art stays clear
    if (c.chip) { c.chip.position.set(lerp(-108 + c.chip.width / 2, 0, f), lerp(-72, 74, f)); c.tag.alpha = 1 - f; } };
  c.setFill = k => { c.k = k; }; c.animate(0, 0);
  c.tag = plaque(xf(R.v), 136, 44); c.tag.y = 70; c.chip = plaque('◆' + R.cost, 68, 40); c.chip.position.set(-72, -72); c.addChild(c.glow, c.art, c.tag, c.chip);
  c.setGot = n => { c.got = n; c.setFill(n / c.cost); c.chip.set(n ? `${n}/${c.cost}` : '◆' + c.cost, n ? 0x8dffb0 : CREAM); }; c.setGot(0); return c; }
function scatterRig(w, h, onEvent) { const c = box(), sp = spineSym('scatter'), [sw, sh] = SPINE_SIZE.scatter; sp.scale.set(Math.min(w / sw, h / sh)); c.addChild(sp); sp.state.setAnimation(0, 'wait', true).trackTime = Math.random() * 1.6;
  if (onEvent) sp.state.addListener({ event: (_, e) => onEvent(e.data.name) });
  const go = n => { sp.state.setAnimation(0, n, false); sp.state.addAnimation(0, 'wait', true, 0); }; c.land = () => go('land'); c.trigger = () => go('trigger'); c.animate = dt => sp.update(dt / 1000); c.animate(0); return c; }
function scatterSym() { const c = box(); c.scatter = true; c.phase = Math.random() * 6; c.glow = fit(spr('soft'), 340); c.glow.tint = 0x3fe8d8; c.glow.blendMode = 'add'; c.glow.alpha = 0; c.rig = scatterRig(214, 188, n => { if (n === 'sfx_needle_lock' && c.lead) Snd.play('key'); if (n === 'fx_burst') { const p = at(c); fx.sparks(p, 24, 0x7ff5e0, 1.1); fx.glow(p, 260, 0xffe9a0); if (c.lead) { Snd.play('box'); shake(8); } } }); c.art = box(c.rig); c.animate = (dt, now) => c.rig.animate(dt); c.addChild(c.glow, c.art); return c; }

/* ---------- top panel: power, treasure boost, multiplier boxes ---------- */
const LINE = { color: 0x9a9a9a, width: 4 }, DARK = { color: 0x00120f, alpha: .72 };
const panel = box(), PW = 1000, PH = 140;
panel.addChild(new P.Graphics().roundRect(-PW / 2, -PH / 2, PW, PH, 26).fill(DARK).stroke(LINE).moveTo(-215, -PH / 2 + 14).lineTo(-215, PH / 2 - 14).moveTo(10, -PH / 2 + 14).lineTo(10, PH / 2 - 14).stroke({ color: 0x777777, width: 3 }));
const powerT = txt('0', 66, { x: -358, y: 20 }), boostT = txt('×1', 58, { x: -102, y: 20, fill: 0x8c8a62 }), multL = txt('MULTIPLIER', 27, { x: 254, y: -45, ls: 2, fill: 0x8c8a62 });
panel.addChild(txt('POWER', 27, { x: -358, y: -45, ls: 2 }), txt('BOOST', 27, { x: -102, y: -45, ls: 2, fill: 0x8c8a62 }), powerT, boostT, multL);
const slots = [0, 1, 2].map(i => { const c = box(), g = new P.Graphics(), lock = new P.Graphics().roundRect(-14, -4, 28, 23, 4).fill(0x8c8a62).moveTo(-9, -4).lineTo(-9, -11).arc(0, -11, 9, Math.PI, 0).lineTo(9, -4).stroke({ color: 0x8c8a62, width: 5 }).circle(0, 6, 4).fill(0x00120f), t = txt('', 44, { fill: GOLDF });
  c.addChild(g, lock, t); c.position.set(116 + i * 138, 24); panel.addChild(c);
  c.set = v => { lock.visible = !v; t.text = v ? '×' + v : ''; g.clear().roundRect(-52, -33, 104, 66, 12).fill(v ? { color: 0x3a2500, alpha: .9 } : DARK).stroke({ color: v ? 0xffc23a : 0x8a8a8a, width: 4 }); }; c.set(0); return c; });
const pop = (o, s = 1.3, ms = 320) => tween(ms, k => o.scale.set(lerp(s, 1, k)), { ease: E.outC });
function setPower(n) { powerT.text = n; }
function setBoost(n) { boostT.text = '×' + n; boostT.style.fill = n > 1 ? GOLDF : 0x8c8a62; }
function resetPanel() { setPower(0); setBoost(1); slots.forEach(s => s.set(0)); multL.text = 'MULTIPLIER'; multL.style.fill = 0x8c8a62; }

/* ---------- header: game title in base play, bonus info in a bonus ---------- */
const title = box(txt(C.title, 76, { fill: goldFill(), stroke: 9, ls: 3, shadow: true })), featH = box(), featName = txt('', 60, { fill: goldFill(), stroke: 8, ls: 2, y: -34, shadow: true }), featL = txt('', 32, { x: -24, y: 38, ax: 1 }), featR = txt('', 32, { x: 24, y: 38, ax: 0, fill: 0xffd45a });
featH.addChild(new P.Graphics().rect(-1.5, 20, 3, 36).fill(0x9a9a9a), featName, featL, featR); featH.visible = false;

/* ---------- controls ---------- */
const btns = {};
function button(id, w, draw, on, r = 20) { const c = box(), g = new P.Graphics(), face = box(); c.addChild(g, face); c.w = w;
  c.paint = (active = false) => { g.clear(); (r === 'round' ? g.circle(0, 0, w / 2) : g.roundRect(-w / 2, -w / 2, w, w, r)).fill(active ? { color: 0x5a3b00, alpha: .9 } : DARK).stroke(active ? { color: 0xffc23a, width: 5 } : LINE); }; c.paint(); draw(face, c);
  c.eventMode = 'static'; c.cursor = 'pointer'; let down = 0; const to = s => { const a = c.scale.x / (c.base || 1); let t = 0; const id2 = ++down; const f = tk => { if (id2 !== down) return app.ticker.remove(f); t += tk.deltaMS / 90; c.scale.set((c.base || 1) * lerp(a, s, Math.min(1, t))); if (t >= 1) app.ticker.remove(f); }; app.ticker.add(f); };
  c.on('pointerover', () => { if (!c.off_) to(1.05); }).on('pointerout', () => to(1)).on('pointerdown', () => { if (!c.off_) to(.92); }).on('pointerup', () => to(1)).on('pointertap', () => { if (c.held) return void (c.held = false); if (!c.off_) { Snd.unlock(); on(); } });
  c.repeat = () => { let t; const stop = () => clearTimeout(t); c.on('pointerdown', () => { stop(); c.held = false; let ms = 200; const go = () => { if (c.off_) return; c.held = true; on(); ms = Math.max(70, ms * .85); t = setTimeout(go, ms); }; t = setTimeout(go, 420); }).on('pointerup', stop).on('pointerupoutside', stop).on('pointerout', stop).on('pointercancel', stop); return c; };   // hold a button to keep going
  c.enable = v => { c.off_ = !v; c.alpha = v ? 1 : .4; c.cursor = v ? 'pointer' : 'default'; }; btns[id] = c; hud.addChild(c); return c; }
const lab = (f, s, y = 0, size = 25) => { const t = txt(s, size, { font: UI, y, fill: 0xffffff }); f.addChild(t); return t; };
let spinIcon, stopIcon;
button('spin', 236, f => { const R = 62; spinIcon = new P.Graphics().arc(0, 0, R, .95, Math.PI * 2 - .3).stroke({ color: CREAM, width: 15, cap: 'round' }).poly([R - 34, -30, R + 26, -40, R + 10, 14]).fill(CREAM); stopIcon = new P.Graphics().roundRect(-38, -38, 76, 76, 12).fill(CREAM); stopIcon.visible = false; f.addChild(spinIcon, stopIcon); }, () => press(), 'round');
button('minus', 90, f => f.addChild(new P.Graphics().roundRect(-19, -3.5, 38, 7, 3).fill(0xffffff)), () => stepBet(-1), 'round').repeat();
button('plus', 90, f => f.addChild(new P.Graphics().roundRect(-19, -3.5, 38, 7, 3).roundRect(-3.5, -19, 7, 38, 3).fill(0xffffff)), () => stepBet(1), 'round').repeat();
button('buy', 122, f => lab(f, 'BUY', 0, 32), () => TD.UI.buy());
let autoLab, turboLab;
button('auto', 118, f => { f.addChild(new P.Graphics().arc(0, -17, 23, .9, Math.PI * 2 - .35).stroke({ color: 0xffffff, width: 5, cap: 'round' }).poly([10, -28, 32, -32, 26, -12]).fill(0xffffff).poly([-7, -27, 11, -17, -7, -7]).fill(0xffffff)); autoLab = lab(f, 'AUTO', 33, 24); }, () => auto.on ? stopAuto() : TD.UI.auto());
button('turbo', 118, f => { f.addChild(new P.Graphics().poly([8, -44, -17, -12, -3, -12, -9, 12, 17, -21, 3, -21]).fill(0xffffff)); turboLab = lab(f, 'TURBO', 33, 24); }, () => setTurbo((S.turbo + 1) % 3));
button('menu', 118, f => { f.addChild(new P.Graphics().roundRect(-24, -33, 48, 5, 2).roundRect(-24, -17, 48, 5, 2).roundRect(-24, -1, 48, 5, 2).fill(0xffffff)); lab(f, 'MENU', 33, 24); }, () => TD.UI.menu());
button('info', 104, f => f.addChild(new P.Graphics().circle(0, -24, 6.5).roundRect(-5.5, -9, 11, 38, 4).fill(0xffffff)), () => TD.UI.rules(), 'round');
const YEL = 0xffec1f, readout = (l, ax) => { const c = box(txt(l, 27, { font: UI, fill: YEL, ax, y: -24 })), v = txt('', 42, { font: UI, ax, y: 18, fill: 0xffffff }); c.addChild(v); c.v = v; hud.addChild(c); return c; };
const balR = readout('BALANCE', 0), winR = readout('WIN', .5), betR = readout('BET', 1), resT = txt('', 24, { font: UI, fill: 0xffd45a }); hud.addChild(resT);
betR.addChild(new P.Graphics().poly([-86, -29, -66, -29, -76, -18]).fill(YEL)); betR.hitArea = new P.Rectangle(-270, -52, 290, 116); betR.eventMode = 'static'; betR.cursor = 'pointer'; betR.on('pointertap', () => { if (!S.busy) { Snd.unlock(); TD.UI.bets(); } });   // tap the bet for a list

/* ---------- state ---------- */
const S = TD.S = { balance: C.startBalance, bet: C.bets.indexOf(C.startBet), turbo: 0, testSpeed: 1, busy: false, winShown: 0, book: null, history: [], space: true, intro: true, force: '', freeForce: true };
try { Object.assign(S, JSON.parse(localStorage.getItem('treasure-digger') || '{}')); } catch (e) {}
if (!C.bets[S.bet]) S.bet = C.bets.indexOf(C.startBet); if (!(S.turbo in C.speeds)) S.turbo = 0; if (typeof S.sfx === 'boolean') Snd.sfx = S.sfx; if (typeof S.mus === 'boolean') Snd.music = S.mus;
const save = () => { try { localStorage.setItem('treasure-digger', JSON.stringify({ bet: S.bet, turbo: S.turbo, space: S.space, intro: S.intro, sfx: Snd.sfx, mus: Snd.music })); } catch (e) {} };
const auto = { on: false, left: 0, stopFeat: true }, bet = () => C.bets[S.bet], cents = n => Math.round(n * 100) / 100;
let rushing = false; const speed = () => { Clock.speed = (rushing ? Math.max(C.rushSpeed, C.speeds[S.turbo]) : C.speeds[S.turbo]) * S.testSpeed; };
const setBal = () => { balR.v.text = money(S.balance); };
function setBet() { betR.v.text = money(bet()); btns.minus.enable(!S.busy && S.bet > 0); btns.plus.enable(!S.busy && S.bet < C.bets.length - 1); }
function stepBet(d) { if (S.busy) return; S.bet = clamp(S.bet + d, 0, C.bets.length - 1); Snd.play('click'); setBet(); save(); }
function pickBet(i) { if (S.busy) return; S.bet = i; setBet(); pop(betR.v, 1.25); save(); }
function setTurbo(l) { S.turbo = l; speed(); turboLab.text = l ? '×' + C.speeds[l] : 'TURBO'; btns.turbo.paint(l > 0); Snd.play('click'); save(); }
function lock(on) { S.busy = on; btns.buy.enable(!on); btns.menu.enable(!on || auto.on); gemB.cells.eventMode = relB.cells.eventMode = on ? 'none' : 'passive'; setBet(); }
function stopAuto() { auto.on = false; auto.left = 0; autoLab.text = 'AUTO'; btns.auto.paint(false); stopIcon.visible = false; spinIcon.visible = true; btns.menu.enable(!S.busy); }
function startAuto(n, stopFeat) { auto.on = true; auto.left = n; auto.stopFeat = stopFeat; autoLab.text = n; btns.auto.paint(true); stopIcon.visible = true; spinIcon.visible = false; if (!S.busy) spin(); }
let winJob = 0; function countWin(to, ms = 450) { const id = ++winJob, from = S.winShown; S.winShown = to; return tween(ms, k => { if (id === winJob) winR.v.text = money(lerp(from, to, k)); }, { ease: E.outQ }); }
function zeroWin() { winJob++; S.winShown = 0; winR.v.text = money(0); resT.text = ''; }

/* ---------- floating text ---------- */
async function popText(p, s, { size = 54, fill = GOLDF, rise = 70, ms = 1000 } = {}) { const t = txt(s, size, { fill, stroke: 9, x: p.x, y: p.y }); top.addChild(t); const lim = LAY.W / 2 - 0; const half = t.width / 2 + 10; t.x = clamp(t.x, half, LAY.W - half);
  await tween(ms, (_, k) => { t.scale.set(k < .2 ? lerp(.4, 1.15, k / .2) : lerp(1.15, 1, clamp((k - .2) / .15))); t.y = p.y - rise * E.outC(k); t.alpha = clamp((1 - k) * 4); }, { ease: E.lin }); t.destroy(); }

/* ---------- a gem streams its energy into the relic. Leftover power streams on to the next one ---------- */
const FLY = 430;
function stream(from, to, n, ms, tint, size) {   // n comets leave over ms, each with a short tail
  if (REDUCE) n = Math.ceil(n / 3); let sent = 0;
  return tween(ms, k => { while (sent < n * k) { sent++; const a = Math.random() * 6.283, x = from.x + Math.cos(a) * 26, y = from.y + Math.sin(a) * 26, end = { x: to.x + (Math.random() - .5) * 50, y: to.y + (Math.random() - .5) * 44 }, arc = 20 + Math.random() * 130, life = FLY * (.9 + Math.random() * .25);
    for (let j = 0; j < 4; j++) fx.spawn({ tex: 'spark', x, y, to: end, arc, life, delay: j * 20, size: j ? size * (1.3 - j * .2) : size * .6, tint: j ? tint : 0xffffff, keep: true, done: j || sent % 3 ? null : () => fx.sparks(end, 2, tint, .4) }); } }, { ease: E.lin }); }
async function chargeGem(e) {
  const g = gemB.sym[e.pos], tint = g.color, big = clamp(e.gemPower / 12, .1, 1); let left = e.gemPower; g.parent.addChild(g);
  await tween(230, k => { g.art.scale.set(1 + .22 * k); g.glow.alpha = k; g.art.rotation = Math.sin(k * 14) * .06; }); fx.ring(at(g), 150, tint); g.art.rotation = 0;
  for (const [i, h] of e.hits.entries()) {
    const r = relB.sym[h.pos], to = at(r, 0, -10), from = at(g, 0, -14), ms = clamp(h.use * 60, 200, 640), start = h.power - h.use, l0 = left, p0 = R.power; let shown = 0;
    Snd.play('fly'); stream(from, to, clamp(h.use * 4, 16, 34), ms, tint, 58 + big * 26); await wait(FLY * .9);
    r.charging = true; relB.cells.addChild(r); Snd.play('hit', e.gemPower); shake(2 + big * 6); pop(powerT, 1.18, ms); fx.glow(to, 170 + big * 90, tint, 420); fx.ring(to, 140, tint); popText({ x: to.x - 40, y: to.y - 20 }, '+' + h.use, { size: 44, fill: 0xffffff, ms: 750, rise: 50 });
    await tween(ms, (k, t) => { const n = Math.round(h.use * k), q = Math.sin(t * 25) * (1 - t); r.art.scale.set(1 + q * .07, 1 - q * .07); if (n === shown) return; shown = n; r.setGot(start + n); r.glow.alpha = .75 * (start + n) / h.cost; left = l0 - n; g.tag.set(String(left)); R.power = p0 - n; setPower(R.power); Snd.play('tick', n); }, { ease: E.lin });
    r.art.scale.set(1); r.charging = false; if (h.woke) { const w = wake(r, h); if (i < e.hits.length - 1) await wait(220); else await w; } }
  await tween(170, k => { g.art.scale.set(lerp(1.22, 1, k)); g.glow.alpha = 1 - k; g.art.alpha = g.tag.alpha = lerp(1, .16, k); }); g.tag.set(String(e.gemPower));
}
async function wake(r, h) { const p = at(r), v = h.prize; r.awake = true;
  if (h.vaultMult > 1) { popText({ x: p.x, y: p.y - 60 }, 'PRIZE ×' + h.vaultMult, { size: 62, ms: 1200 }); fx.ring(p, 260, 0xffd460, 700); r.tag.set(xf(v)); shake(12); }
  Snd.play('wake'); fx.glow(p, 330, 0xffe08a, 700); fx.sparks(p, 26, 0xffd460, 1.2); fx.coins(p, Math.round(6 + Math.min(24, Math.sqrt(v) * 4)), .8); r.chip.visible = false; r.setFill(1);
  tween(520, k => { r.art.scale.set(lerp(1.42, 1, k)); }, { ease: E.elastic }); if (h.vaultMult <= 1) popText({ x: p.x, y: p.y - 56 }, xf(v), { size: 50, ms: 900 });
  R.run = cents(R.run + v); countWin((R.base + R.run) * bet(), 400); fx.coinsTo(p, at(winR.v), Math.round(4 + Math.min(10, Math.sqrt(v) * 2))); await wait(480); }

/* ---------- events ---------- */
let R = { power: 0, run: 0, base: 0 };
const EV = {
  async reveal(e, b) { R = { power: 0, run: 0, base: R.base, featStart: R.featStart }; resetPanel();
    if (e.round) { featL.text = `ROUND ${e.round} / ${e.rounds}`; pop(featL, 1.25); }
    await Promise.all([gemB.clear(), relB.clear()]);
    const gems = e.gems.map(g => [g.pos, gemSym(g)]), rel = [...e.relics.map(r => [r.pos, relicSym(r)]), ...e.scatters.map(i => [i, scatterSym(), 'scatter'])];
    await Promise.all([gemB.drop(gems), wait(140).then(() => relB.drop(rel))]); await wait(130); },
  async power(e) { R.power = 0; setPower(0); if (!e.total) return;   // each gem sends its number up to POWER, weakest first
    const g = gemB.sym.filter(s => s && !s.data.key).sort((a, b) => a.data.power - b.data.power || a.home.y - b.home.y || a.home.x - b.home.x), gap = Math.min(170, 1100 / g.length), to = at(powerT);
    await Promise.all(g.map(async (s, i) => { await wait(i * gap); const from = at(s, 0, -14), n = s.data.power, t = txt('+' + n, 56, { fill: 0xffffff, stroke: 9, x: from.x, y: from.y }); top.addChild(t);
      tween(360, (_, k) => { const q = Math.sin(k * Math.PI); s.art.scale.set(1 + q * .2); s.glow.alpha = q; }, { ease: E.lin }); fx.sparks(from, 6, s.color, .5); let last = 0;
      await tween(460, (k, q) => { t.position.set(lerp(from.x, to.x, k), lerp(from.y, to.y, k)); t.scale.set(1 + Math.sin(q * Math.PI) * .25 - q * .2); if (q - last > .06) { last = q; fx.spawn({ x: t.x, y: t.y, size: 46, grow: -.5, life: 300, tint: s.color }); } }, { ease: E.inQ });
      t.destroy(); R.power += n; setPower(R.power); pop(powerT, 1.3, 200); fx.sparks(to, 7, s.color, .6); Snd.play('count', Math.min(40, R.power)); }));
    R.power = e.total; setPower(e.total); await wait(180); },
  async boost(e) { setBoost(e.value); if (e.value > 1) { pop(boostT, 1.8, 450); Snd.play('box'); const p = at(boostT); fx.sparks(p, 22, GOLD); fx.glow(p, 200, GOLD); fx.ring(p, 180, GOLD); await wait(450); } },
  async unlock(e) { const s = slots[e.box], to = at(s); if (e.pos !== null && e.pos !== undefined) { const k = gemB.sym[e.pos], from = at(k), z = gemB.view.scale.x, f = gemSym(k.data); f.position.copyFrom(from); f.scale.set(z); top.addChild(f); k.art.alpha = .16; k.tag.alpha = .16; Snd.play('key');
      await tween(240, q => { f.scale.set(z * (1 + .5 * q)); f.glow.alpha = q; f.art.rotation = Math.sin(q * 12) * .15; }); let last = 0;
      await tween(480, (q, t) => { f.position.set(lerp(from.x, to.x, q), lerp(from.y, to.y, q) - Math.sin(t * Math.PI) * 60); f.scale.set(z * lerp(1.5, .7, q)); f.art.rotation = q * Math.PI * 2; if (t - last > .05) { last = t; fx.spawn({ x: f.x, y: f.y, size: 70, grow: -.5, life: 320, tint: GOLD }); } }, { ease: E.io }); f.destroy({ children: true }); }
    s.set(e.value); pop(s, 1.5, 420); Snd.play('box'); fx.sparks(to, 22, GOLD); fx.ring(to, 130, GOLD); multL.text = 'MULTIPLIER ×' + e.total; multL.style.fill = CREAM; await wait(240); },
  charge: chargeGem,
  async scatterCache(e) { e.positions.forEach(i => { const p = at(relB.sym[i]); relB.sym[i].lead = i === e.positions[0]; relB.sym[i].rig.trigger(); relB.cells.addChild(relB.sym[i]); tween(260, k => relB.sym[i].art.scale.set(1 + .22 * k), { ease: E.back }); fx.ring(p, 200, 0x7ff5e0, 600); fx.sparks(p, 20, 0x7ff5e0); fx.coinsTo(p, at(winR.v), 5); }); Snd.play('win'); R.run = cents(R.run + e.amount); countWin((R.base + R.run) * bet()); await Promise.all([wait(1900), popText(at(relB.view, 0, 40), `2 SCATTERS PAY ${xf(e.amount)}`, { size: 60, ms: 1700 })]); await Promise.all(e.positions.map(i => { const s = relB.sym[i]; return tween(200, k => s.art.scale.set(1.22 - .22 * k)); })); },
  async roundWin(e) { if (e.amount && !REDUCE) relB.sym.forEach(s => { if (s && s.awake) s.play(); }); const up = e.boost || 1, m = up * e.box; if (e.amount > 0 && m > 1) { const c = at(relB.view, 0, 40); Snd.play('win'); popText(c, `${xf(cents(e.prizes + e.cache))}${up > 1 ? ' ×' + up : ''}${e.box > 1 ? ' ×' + e.box : ''} = ${xf(e.amount)}`, { size: 62, ms: 1400, rise: 40 }); if (up > 1) pop(boostT, 1.6); if (e.box > 1) slots.forEach(s => pop(s, 1.3)); await wait(520); fx.coinsTo(c, at(winR.v), 16); }
    R.base = e.total; await countWin(e.total * bet(), e.amount ? 500 : 1); if (S.stage !== 'base') { featR.text = `BONUS WIN ${xf(cents(e.total - R.featStart))}`; if (e.amount) pop(featR, 1.25); }
    if (e.amount === 0) { Snd.play('lose'); await wait(160); } else if (e.amount >= C.bigWin) await banner(e.amount * bet(), e.amount); else { pop(winR.v, 1.25); await wait(260); } },
  async maxWin() { shake(20); await popText(at(relB.view), `MAX WIN ${C.maxWin.toLocaleString('en-US')}×`, { size: 96, ms: 1800 }); },
  async featureStart(e) { const F = Object.values(C.features).find(f => f.id === e.feature); let led = false; if (!e.bought) { relB.sym.forEach(s => { if (s && s.scatter) { const p = at(s); s.lead = !led; led = true; s.rig.trigger(); relB.cells.addChild(s); fx.ring(p, 260, 0x7ff5e0, 800); fx.sparks(p, 26, 0x7ff5e0); tween(380, k => s.art.scale.set(1 + .32 * k), { ease: E.back }); } }); Snd.play('scatter'); await wait(2000); }
    await featureCard(F, e); S.stage = F.id; R.featStart = R.base; mood(F); title.visible = false; featH.visible = true; featName.text = F.name.toUpperCase(); featL.text = `ROUND 0 / ${e.rounds}`; featR.text = `BONUS WIN ${xf(0)}`; shake(10); },
  async featureEnd(e) { if (e.amount > 0) await banner(e.amount * bet(), e.amount, 'BONUS WIN'); S.stage = 'base'; mood(null); featH.visible = false; title.visible = true; },
  async finalWin(e, b) { const pay = b.payoutMultiplier, raw = e.raw ?? R.base, parts = [`TOTAL ${xf(raw)}`];   // raw total, then what rounding or the win limit changed
    if (e.rounding) parts.push(`ROUNDING ${e.rounding > 0 ? '+' : '−'}${xf(Math.abs(e.rounding))}`); if (e.overMax) parts.push(`MAX WIN −${xf(e.overMax)}`); if (parts.length > 1) parts.push(`PAID ${xf(pay)}`);
    if (raw > 0) resT.text = parts.join('   '); if (Math.abs(S.winShown - pay * bet()) > .001) await countWin(pay * bet(), 700); },
};

/* ---------- full-screen moments ---------- */
let skip = null;
function curtain(alpha) { const g = new P.Graphics().rect(-4000, -4000, 9000, 9000).fill({ color: 0x000a08, alpha }); g.eventMode = 'static'; g.on('pointertap', () => skip && skip()); return g; }
const hold = (ms, minMs = 350) => new Promise(res => { let done = false; const go = () => { if (done) return; done = true; skip = null; clearTimeout(t); res(); }; const t = setTimeout(go, ms / Math.max(.2, S.testSpeed)); setTimeout(() => { if (!done) skip = go; }, minMs); });
async function featureCard(F, e) { Snd.play('feature'); const c = box(), W = LAY.W, H = LAY.H, rays = spr('rays'), art = scatterRig(360, 360); art.y = -230; art.trigger(); rays.scale.set(2.6); rays.blendMode = 'add'; rays.tint = F.glow; rays.alpha = .5; rays.y = -230;
  c.addChild(rays, art, txt(F.name.toUpperCase(), 96, { fill: goldFill(), stroke: 12, y: 20, shadow: true }), txt(F.desc, 38, { y: 112 }), txt(e.bought ? 'Bonus bought' : `${e.scatters} scatters`, 32, { y: 172, fill: 0xffd45a }), txt('TAP TO START', 28, { font: UI, y: 270, fill: 0xffffff })); c.position.set(W / 2, H / 2 + 60);
  const cu = curtain(.86), all = box(cu, c); over.addChild(all); const spinR = t => { rays.rotation += .004; art.animate(t.deltaMS * S.testSpeed); }; app.ticker.add(spinR); if (LAY.W > LAY.H) c.scale.set(.95);
  const s = c.scale.x; await tween(420, k => { all.alpha = clamp(k * 2); c.scale.set(s * lerp(.6, 1, k)); }, { ease: E.back }); await hold(3400); await tween(240, k => { all.alpha = 1 - k; }); app.ticker.remove(spinR); all.destroy({ children: true }); }
async function banner(amount, x, name) { const c = box(), rays = spr('rays'), rays2 = spr('rays'), head = txt(name || 'BIG WIN', 150, { fill: goldFill(), stroke: 18, y: -90, shadow: true }), num = txt(money(0), 104, { stroke: 14, y: 80, fill: 0xffffff, shadow: true }), mul = txt('', 44, { y: 170, fill: 0xffd45a, stroke: 8 });
  const tint = name ? 0x7dffcf : 0xffc23a; for (const r of [rays, rays2]) { r.blendMode = 'add'; r.tint = tint; r.alpha = .5; r.scale.set(3); } c.addChild(rays, rays2, head, num, mul); c.position.set(LAY.W / 2, LAY.H * .46); head.scale.set(Math.min(1, 960 / head.width));
  const cu = curtain(.78), all = box(cu, c); over.addChild(all); const coins = new Fx(T); all.addChildAt(coins.view, 1); let clock = 0, stop = false;
  const tick = t => { rays.rotation += .005; rays2.rotation -= .004; clock += t.deltaMS; if (!stop && clock > 70) { clock = 0; coins.coins({ x: LAY.W * (.15 + Math.random() * .7), y: LAY.H * .8 }, 3, 1.9); } coins.step(t.deltaMS / Clock.speed); }; app.ticker.add(tick);
  Snd.play('big'); shake(16); const hs = head.scale.x, old = Clock.speed; await tween(420, k => { all.alpha = clamp(k * 2); c.scale.set(lerp(.3, 1, k)); }, { ease: E.back });
  let mega = !!name, last = 0; const t0 = performance.now(), dur = clamp(900 + x * 22, 1200, 4200) / Math.max(.2, Math.min(3, Clock.speed / (rushing ? C.rushSpeed : 1)));
  await new Promise(res => { let ff = false; skip = () => { ff = true; }; const f = () => { const k = ff ? 1 : clamp((performance.now() - t0) / dur), v = amount * E.outQ(k); num.text = money(v); mul.text = xf(cents(x * E.outQ(k))); if (num.width > 980) num.scale.set(980 / num.width * num.scale.x);
    if (!mega && x * E.outQ(k) >= C.megaWin) { mega = true; head.text = 'MEGA WIN'; for (const r of [rays, rays2]) r.tint = 0xff7a3a; Snd.play('big'); shake(24); coins.coins({ x: LAY.W / 2, y: LAY.H * .5 }, 50, 2); tween(600, q => head.scale.set(hs * lerp(1.7, 1, q)), { ease: E.elastic }); }
    if (performance.now() - last > 90 && k < 1) { last = performance.now(); Snd.play('coin'); } if (k >= 1) { app.ticker.remove(f); res(); } }; app.ticker.add(f); });
  skip = null; tween(400, k => num.scale.set(num.scale.x * lerp(1.02, 1, k))); await hold(auto.on ? 1100 : 1700, 150); stop = true; await tween(260, k => { all.alpha = 1 - k; }); app.ticker.remove(tick); all.destroy({ children: true }); }

/* ---------- background mood + fireflies ---------- */
let moodFrom = 0xffffff, moodTo = 0xffffff, flyTint = 0xc8ff9a; const mixC = (a, b, k) => [16, 8, 0].reduce((o, s) => o | Math.round(lerp(a >> s & 255, b >> s & 255, k)) << s, 0);
function mood(F) { moodFrom = bg.tint; moodTo = F ? F.tint : 0xffffff; flyTint = F ? F.glow : 0xc8ff9a; const w0 = wash.alpha, w1 = F ? .34 : 0; if (F) wash.tint = F.glow; tween(900, k => { bg.tint = mixC(moodFrom, moodTo, k); wash.alpha = lerp(w0, w1, k); }); flies.forEach(f => { f.s.tint = flyTint; }); }
const flies = [...Array(REDUCE ? 10 : 34)].map(() => { const s = spr('soft'); s.blendMode = 'add'; s.tint = flyTint; air.addChild(s); return { s, x: Math.random(), y: Math.random(), z: .4 + Math.random(), p: Math.random() * 9 }; });

/* ---------- playing a book ---------- */
async function playBook(b) { R = { power: 0, run: 0, base: 0 }; S.stage = 'base'; S.book = b; zeroWin(); for (const e of b.events) if (EV[e.type]) await EV[e.type](e, b); }
const canPay = cost => S.balance + 1e-9 >= cost;
async function run(mode, cost, given) { if (S.busy) return; if (!given && !canPay(cost)) { stopAuto(); TD.UI.toast('Not enough balance. Add more in Test tools.'); let i = 0; pop(balR.v, 1.25); return; }
  lock(true); rushing = false; speed(); Snd.play('spin'); if (!given) { S.balance = cents(S.balance - cost); setBal(); }
  tween(700, k => { spinIcon.rotation = k * Math.PI * 2; }, { ease: E.io });
  let b = given, stake = bet(); try { b = b || await Books.getBook({ mode, force: S.force }); if (!given && !TD.UI.keepForce()) { S.force = ''; TD.UI.sync(); }
    await playBook(b); if (!given) { S.balance = cents(S.balance + b.payoutMultiplier * stake); setBal(); if (b.payoutMultiplier) pop(balR.v, 1.15); S.history.unshift({ book: b, bet: stake, cost }); S.history.length = Math.min(50, S.history.length); } }
  catch (err) { console.error(err); if (!given) { S.balance = cents(S.balance + cost); setBal(); } reset(); stopAuto(); TD.UI.toast('This book could not be played. The bet was returned. ' + err.message); }
  rushing = false; speed(); const feat = b && b.events.some(e => e.type === 'featureStart'); lock(false); TD.UI.sync();
  if (auto.on && !given) { auto.left--; autoLab.text = auto.left; if (auto.left <= 0 || (feat && auto.stopFeat)) stopAuto(); else { await wait(300); if (auto.on && !S.busy) spin(); } } }
function reset() { Clock.jobs.clear(); over.removeChildren().forEach(c => c.destroy({ children: true })); top.removeChildren().forEach(c => c.destroy({ children: true })); for (const b of [gemB, relB]) { b.clip(false); b.cells.removeChildren().forEach(c => c.destroy({ children: true })); b.sym.fill(null); } skip = null; mood(null); featH.visible = false; title.visible = true; resetPanel(); }
const spin = () => run('base', bet());
function press() { if (skip) return skip(); if (over.children.length) return; if (auto.on) return stopAuto(); if (S.busy) { rushing = true; speed(); return; } spin(); }

/* ---------- layout: one 1080×1920 stage ---------- */
const top = box(); shakeC.addChild(gemB.view, relB.view, panel, title, featH, hud, top, fx.view);
const LAY = { W: 1080, H: 1920 };
 const put = (o, x, y, s = 1) => { o.position.set(x, y); o.base = s; o.scale.set(s); };
put(title, 540, 124); put(featH, 540, 122); put(panel, 540, 306, .98); put(gemB.view, 540, 660, 1000 / gemB.w); put(relB.view, 540, 1200, 1000 / relB.w);
put(btns.spin, 516, 1616); put(btns.minus, 330, 1616); put(btns.plus, 702, 1616); put(btns.buy, 118, 1550); put(btns.info, 118, 1684); put(btns.auto, 926, 1550); put(btns.turbo, 858, 1684); put(btns.menu, 994, 1684); put(balR, 44, 1822); put(winR, 540, 1822); put(betR, 1036, 1822); put(resT, 540, 1890);
function layout() { const w = app.screen.width, h = app.screen.height, k = Math.min(w / LAY.W, h / LAY.H); root.scale.set(k); root.position.set((w - LAY.W * k) / 2, (h - LAY.H * k) / 2);
  const z = Math.max(w / bg.texture.width, h / bg.texture.height) * 1.02; bg.scale.set(z); bg.position.set(w / 2, bg.texture.height * z / 2); wash.position.set(w / 2, h * .45); wash.width = w * 2; wash.height = h * 1.9; }   // background keeps its top edge, so the temple stays in view
new ResizeObserver(() => app.queueResize()).observe(host);   // also follows the test panel opening
let lw = 0, lh = 0;
app.ticker.add(t => { const dt = Math.min(100, t.deltaMS), now = performance.now() / 1000; if (app.screen.width !== lw || app.screen.height !== lh) { lw = app.screen.width; lh = app.screen.height; layout(); }
  Clock.step(dt); fx.step(dt); shakeAmt *= .86 ** (dt / 16.7); shakeC.position.set((Math.random() - .5) * shakeAmt, (Math.random() - .5) * shakeAmt);
  for (const f of flies) { f.y -= dt * .000012 * f.z; if (f.y < -.05) { f.y = 1.05; f.x = Math.random(); } f.s.position.set((f.x + Math.sin(now * .4 * f.z + f.p) * .03) * lw, f.y * lh); f.s.scale.set((.16 + .1 * Math.sin(now + f.p)) * f.z); f.s.alpha = .25 + .35 * Math.sin(now * 1.7 * f.z + f.p) ** 2; }
  for (const s of relB.sym) if (s && !s.destroyed && s.glow) { if (s.animate) { s.animate(dt * Clock.speed, now); } if (s.awake) s.glow.alpha = .5 + .22 * Math.sin(now * 3 + s.phase); else if (s.scatter) s.glow.alpha = .22 + .16 * Math.sin(now * 2.4 + s.phase); } });

/* ---------- first frame ---------- */
[[0, 1], [2, 6], [4, 12], [7, 3], [8, 9], [15, 1], [17, 3]].forEach(([i, p]) => gemB.put(i, gemSym({ power: p }))); gemB.put(10, gemSym({ key: true, mult: 3 }));
[[0, 'scarab'], [2, 'eagle'], [7, 'mask'], [9, 'cup'], [11, 'cauldron'], [15, 'scarab']].forEach(([i, t]) => relB.put(i, relicSym({ relic: t }))); relB.put(4, scatterSym());
addEventListener('keydown', e => { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]') || /INPUT|SELECT|TEXTAREA|BUTTON|SUMMARY/.test(document.activeElement.tagName)) return; const k = e.key.toLowerCase();
  if (e.code === 'Space') { e.preventDefault(); if (S.space) { Snd.unlock(); press(); } } else if (k === 't') setTurbo((S.turbo + 1) % 3); else if (k === 'd') TD.UI.tools(); else if (k === 'm') { Snd.sfx = !Snd.sfx; save(); TD.UI.toast(Snd.sfx ? 'Sound on' : 'Sound off'); } });
addEventListener('pointerdown', () => Snd.unlock());
Object.assign(TD, { _relics: () => relB.sym.filter(s => s && s.animate && !s.scatter), app, money, xf, bet, save, setBal, setTurbo, startAuto, stopAuto, speed, press, canPay, pickBet,
  buy: F => run(F.id, cents(F.price * bet())), replay: h => run(null, 0, h.book), addBalance: n => { S.balance = cents(S.balance + n); setBal(); pop(balR.v, 1.3); }, resetBalance: () => { S.balance = C.startBalance; setBal(); } });
turboLab.text = S.turbo ? '×' + C.speeds[S.turbo] : 'TURBO'; btns.turbo.paint(S.turbo > 0); speed(); resetPanel(); setBal(); zeroWin(); setBet(); TD.UI.init(); document.getElementById('load').remove(); TD.ready = true; if (S.intro) TD.UI.intro();
})().catch(e => { console.error(e); document.getElementById('load').textContent = 'The game could not start: ' + e.message; });
