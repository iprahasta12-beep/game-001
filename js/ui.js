/* Menus and messages, drawn inside the game canvas on top of the board. The test tools at the end are an HTML panel outside it. */
(function () {
const TD = window.TD, C = TD.CONFIG, F = Object.entries(C.features), relics = Object.values(C.relics), xf = v => TD.xf(v), P = PIXI;
const INK = 0xfbeedd, DIM = 0xa3bdb3, GOLD = 0xffc84a, LINE = 0x4d6b62, CARD = 0x072a24, BTN = 0x0b2b25, UIF = '"Open Sans", Arial, sans-serif', HEAD = 'Volkhov, Georgia, serif';
const PW = 1000, PAD = 46, CW = PW - PAD * 2, HEADH = 124, MAXH = 1700;   // panel sizes on the 1080×1920 stage
let G, layer, cur = null, toastC = null, toastT = 0, moved = false;
const click = () => TD.Snd.play('click');

/* ---------- small drawing kit ---------- */
function text(s, size = 38, { fill = INK, bold = false, head = false, w = 0, align = 'left' } = {}) {
  return new P.Text({ text: String(s), resolution: 1.5, style: { fontFamily: head ? HEAD : UIF, fontWeight: head || bold ? '700' : '400', fontSize: size, fill, lineHeight: Math.round(size * 1.38), align, padding: 4, ...(w ? { wordWrap: true, wordWrapWidth: w, breakWords: true } : {}) } }); }
const pic = (name, w, h = w) => { const s = new P.Sprite(G.T[name]); s.anchor.set(.5); s.scale.set(Math.min(w / s.texture.width, h / s.texture.height)); return s; };
const goldG = () => new P.FillGradient({ type: 'linear', start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, colorStops: [{ offset: 0, color: 0xffd96b }, { offset: 1, color: 0xd98a12 }], textureSpace: 'local' });
function tappable(c, on) { c.eventMode = 'static'; c.cursor = 'pointer'; c.on('pointertap', () => { if (!moved && !c.off_) on(); }); c.on('pointerover', () => { if (!c.off_) c.alpha = .86; }).on('pointerout', () => { if (!c.off_) c.alpha = 1; }); return c; }
function btn(label, w, h, on, { gold = false, sub = '', sel = false, size = 36, off = false } = {}) {
  const c = new P.Container(), g = new P.Graphics(), t = text(label, size, { bold: true, align: 'center' }); t.anchor.set(.5); t.position.set(w / 2, sub ? h * .36 : h / 2); c.addChild(g, t);
  let s = null; if (sub) { s = text(sub, 27, { bold: true }); s.anchor.set(.5); s.position.set(w / 2, h * .73); c.addChild(s); } if (t.width > w - 20) t.scale.set((w - 20) / t.width);
  c.set = v => { g.clear().roundRect(2, 2, w - 4, h - 4, 18).fill(gold ? goldG() : v ? 0x3a2a06 : BTN).stroke({ color: gold ? 0xffe9a6 : v ? GOLD : LINE, width: v || gold ? 4 : 3 }); t.style.fill = gold ? 0x2a1600 : v ? GOLD : INK; if (s) s.style.fill = t.style.fill; }; c.set(sel);
  c.label = v => { t.scale.set(1); t.text = v; if (t.width > w - 20) t.scale.set((w - 20) / t.width); }; c.enable = v => { c.off_ = !v; c.alpha = v ? 1 : .4; c.cursor = v ? 'pointer' : 'default'; }; tappable(c, on); c.enable(!off); return c; }

/* A column that things are added to from top to bottom */
function column(w = CW) { const c = new P.Container(), f = { c, w, y: 0,
  add(o, h, gap = 22) { o.y += f.y; c.addChild(o); f.y += h + gap; return o; },
  p(s, o = {}) { const t = text(s, o.size || 38, { w, ...o }); return f.add(t, t.height, o.gap ?? 22); },
  dim(s) { return f.p(s, { size: 33, fill: DIM }); },
  h(s) { if (f.y) f.y += 14; const t = text(s, 42, { head: true, w }); return f.add(t, t.height, 14); },
  btn(l, on, o = {}) { const h = o.h || 104; return f.add(btn(l, w, h, on, { size: 40, ...o }), h, o.gap ?? 20); },
  seg(list, now, on, cols = list.length, size = 34) { const gap = 14, bw = (w - gap * (cols - 1)) / cols, h = 92, box = new P.Container(); const bs = list.map(([v, l], i) => { const b = btn(l, bw, h, () => { if (now !== undefined) bs.forEach(x => x.set(x === b)); on(v); }, { sel: now !== undefined && v === now, size }); b.position.set((i % cols) * (bw + gap), Math.floor(i / cols) * (h + gap)); box.addChild(b); return b; });
    const rows = Math.ceil(list.length / cols); return f.add(box, rows * h + (rows - 1) * gap, 24); },
  toggle(l, on, fn) { const box = new P.Container(), g = new P.Graphics(), t = text(l, 38, { bold: true, w: w - 170 }), H = Math.max(92, t.height + 20); t.y = (H - t.height) / 2; box.hitArea = new P.Rectangle(0, 0, w, H);
    const draw = () => g.clear().roundRect(w - 122, H / 2 - 32, 118, 64, 32).fill(on ? 0x8a5a08 : 0x001410).stroke({ color: on ? GOLD : LINE, width: 4 }).circle(on ? w - 36 : w - 90, H / 2, 23).fill(on ? 0xffe9a6 : DIM); draw(); box.addChild(t, g); tappable(box, () => { on = !on; draw(); fn(on); }); return f.add(box, H, 6); },
  card({ art, title, body, right, color = GOLD }) { const box = new P.Container(), g = new P.Graphics(), rw = right ? 236 : 0, tw = w - 170 - rw - (right ? 40 : 24), t = title ? text(title, 40, { head: true, w: tw }) : null, b = text(body, title ? 32 : 36, { w: tw, fill: title ? DIM : INK }), th = (t ? t.height + 4 : 0) + b.height, H = Math.max(156, th + 44);
    g.roundRect(0, 0, w, H, 20).fill(CARD).stroke({ color: LINE, width: 3 }).roundRect(0, 14, 9, H - 28, 4).fill(color); const im = pic(art, 116, 116); im.position.set(86, H / 2); let y = (H - th) / 2; box.addChild(g, im); if (t) { t.position.set(166, y); y += t.height + 4; box.addChild(t); } b.position.set(166, y); box.addChild(b);
    if (right) { right.position.set(w - rw - 20, (H - 116) / 2); box.addChild(right); } return f.add(box, H, 18); },
  table(cols, rows, head = true) { const box = new P.Container(), line = new P.Graphics(); box.addChild(line); let y = 0, gap = 16; const xs = cols.map((_, i) => cols.slice(0, i).reduce((a, b) => a + b, 0) * w);
    rows.forEach((r, ri) => { let h = 0; const cells = r.map((v, i) => { const o = typeof v === 'object' ? v : { t: v }, cw = cols[i] * w - gap, cell = new P.Container(), left = o.art ? 82 : 0; const t = text(o.t, 32, { w: cw - left, bold: (head && !ri) || o.b, fill: o.gold || (head && !ri) ? GOLD : INK }); t.x = left; cell.addChild(t); let ch = t.height; if (o.sub) { const s = text(o.sub, 27, { w: cw - left, fill: DIM }); s.position.set(left, ch); cell.addChild(s); ch += s.height; } if (o.art) { const a = pic(o.art, 70, 64); a.position.set(36, Math.max(64, ch) / 2); if (ch < 64) { cell.children.forEach(k => { k.y += (64 - ch) / 2; }); ch = 64; } cell.addChild(a); } cell.x = xs[i]; cell.h = ch; h = Math.max(h, ch); box.addChild(cell); return cell; });
      cells.forEach(k => { k.y = y + 14 + (h - k.h) / 2; }); y += h + 28; line.rect(0, y - 1, w, 2).fill(LINE); }); return f.add(box, y, 26); },
  list(items) { items.forEach((s, i) => { const box = new P.Container(), n = text(i + 1 + '.', 38, { bold: true, fill: GOLD }), t = text(s, 38, { w: w - 62 }); t.x = 62; box.addChild(n, t); f.add(box, t.height, 16); }); f.y += 8; },
  eq(items) { const box = new P.Container(), g = new P.Graphics(); box.addChild(g); let x = 26, y = 20; for (const it of items) { const o = it.art ? pic(it.art, 84, 76) : text(it.b || it.t, it.b ? 42 : 36, { bold: true, fill: it.b ? GOLD : DIM }), ow = it.art ? 84 : o.width; if (x + ow > w - 26) { x = 26; y += 92; } if (it.art) o.position.set(x + 42, y + 40); else { o.anchor.set(0, .5); o.position.set(x, y + 40); } box.addChild(o); x += ow + 22; }
    const H = y + 100; g.roundRect(0, 0, w, H, 20).fill(CARD).stroke({ color: LINE, width: 3 }); return f.add(box, H); },
  grid(items, cols = 3) { const box = new P.Container(), cw = w / cols, ch = 246; items.forEach(([art, name, sub], i) => { const x = (i % cols + .5) * cw, y = Math.floor(i / cols) * ch, a = pic(art, 160, 128), n = text(name, 32), b = text(sub, 32, { bold: true, fill: GOLD }); a.position.set(x, y + 66); n.anchor.set(.5, 0); n.position.set(x, y + 138); b.anchor.set(.5, 0); b.position.set(x, y + 180); box.addChild(a, n, b); }); return f.add(box, Math.ceil(items.length / cols) * ch, 10); } };
  return f; }

/* ---------- the panel: dimmed board, gold frame, title, close button and a body that scrolls when it is long ---------- */
function open(name, build, { tall = false, tabs = null, primary = null } = {}) {
  close(true); click(); const all = new P.Container(), shade = new P.Graphics().rect(-4000, -4000, 9000, 9000).fill({ color: 0x000c0a, alpha: .78 }), panel = new P.Container(), frame = new P.Graphics(), view = new P.Container(), mask = new P.Graphics(), bar = new P.Graphics();
  shade.eventMode = 'static'; shade.on('pointertap', () => { if (!moved) close(); }); panel.eventMode = 'static'; panel.addChild(frame, view, mask, bar); view.mask = mask; all.addChild(shade, panel); layer.addChildAt(all, 0);
  const t = text(name, 54, { head: true, fill: GOLD }); t.anchor.set(0, .5); t.position.set(PAD, HEADH / 2 + 4); const x = new P.Container(); x.addChild(new P.Graphics().circle(0, 0, 40).fill(BTN).stroke({ color: LINE, width: 3 }).moveTo(-14, -14).lineTo(14, 14).moveTo(14, -14).lineTo(-14, 14).stroke({ color: INK, width: 6, cap: 'round' })); x.position.set(PW - 70, HEADH / 2 + 4); x.hitArea = new P.Circle(0, 0, 58); tappable(x, () => { click(); close(); }); panel.addChild(t, x);
  let top = HEADH + 26; if (tabs) { const c = column(); tabs(c); c.c.position.set(PAD, top); panel.addChild(c.c); top += c.y; }
  const me = cur = { name, all, panel, primary, y: 0, v: 0, max: 0, viewH: 0, body: null,
    scroll(y) { me.y = Math.max(0, Math.min(me.max, y)); view.y = top - me.y; bar.clear(); if (me.max > 0) { const h = Math.max(70, me.viewH * me.viewH / (me.viewH + me.max)); bar.roundRect(PW - 24, top + (me.viewH - h) * me.y / me.max, 8, h, 4).fill({ color: GOLD, alpha: .65 }); } },
    fill(b, keep = false) { const old = me.y; view.removeChildren().forEach(c => c.destroy({ children: true })); const f = column(); b(f, me); view.addChild(f.c); const room = MAXH - top - 40; me.viewH = tall ? room : Math.min(room, f.y); me.max = Math.max(0, f.y - me.viewH); const H = top + me.viewH + 34;
      frame.clear().roundRect(0, 0, PW, H, 40).fill(0x04211c).stroke({ color: 0x6e3c05, width: 16 }).roundRect(0, 0, PW, H, 40).stroke({ color: 0xe5a01e, width: 8 }).roundRect(14, 14, PW - 28, H - 28, 28).stroke({ color: 0x1f6b5e, width: 3 }).rect(PAD, HEADH + 6, CW, 3).fill(LINE); mask.clear().rect(PAD - 8, top - 4, CW + 16, me.viewH + 8).fill(0xffffff); view.x = PAD;
      panel.pivot.set(PW / 2, H / 2); panel.position.set(540, 960); me.v = 0; me.scroll(keep ? old : 0); } };
  let last = null, startY = 0; panel.on('pointerdown', e => { last = root(e); startY = last; moved = false; me.v = 0; }); shade.on('pointerdown', () => { moved = false; });
  panel.on('globalpointermove', e => { if (last === null) return; const y = root(e); if (Math.abs(y - startY) > 14) moved = true; if (moved && me.max) { me.v = last - y; me.scroll(me.y + me.v); } last = y; }); const up = () => { last = null; }; panel.on('pointerup', up).on('pointerupoutside', up).on('pointercancel', up);
  all.eventMode = 'static'; all.on('wheel', e => { me.v = 0; me.scroll(me.y + e.deltaY / G.root.scale.y); });
  me.dragging = () => last !== null; me.fill(build); me.t = TD.REDUCE ? 1 : 0; pose(me); return me; }
const root = e => G.root.toLocal(e.global).y;
function pose(m) { const k = 1 - (1 - m.t) ** 3; m.all.alpha = k; m.panel.scale.set(.94 + .06 * k); }
function close(quiet) { if (!cur) return; const m = cur; cur = null; if (m.onClose) m.onClose(); m.all.destroy({ children: true }); moved = false; }
function tick(t) { if (cur) { if (cur.t < 1) { cur.t = Math.min(1, cur.t + t.deltaMS / 170); pose(cur); } if (!cur.dragging() && Math.abs(cur.v) > .4) { cur.scroll(cur.y + cur.v * t.deltaMS / 16.7); cur.v *= .94 ** (t.deltaMS / 16.7); } }
  if (toastC) { toastT -= t.deltaMS; const a = Math.min(1, toastT / 200, (toastC.life - toastT) / 160); toastC.alpha = Math.max(0, a); if (toastT <= 0) { toastC.destroy({ children: true }); toastC = null; } } }
function toast(s) { if (!layer) return; if (toastC) toastC.destroy({ children: true }); const t = text(s, 36, { w: 860, align: 'center' }), c = toastC = new P.Container(), w = t.width + 80, h = t.height + 48; t.position.set(-t.width / 2, -t.height / 2); c.addChild(new P.Graphics().roundRect(-w / 2, -h / 2, w, h, 24).fill(0x04211c).stroke({ color: GOLD, width: 4 }), t); c.position.set(540, 1880 - h / 2); c.eventMode = 'none'; c.alpha = 0; c.text = s; c.life = toastT = 3200 + Math.min(4000, s.length * 25); layer.addChild(c); }

/* ---------- player menus ---------- */
function buy() { open('Buy a bonus', f => { F.forEach(([n, x]) => { const cost = x.price * TD.bet(); f.card({ art: 'scatter', title: x.name, body: x.desc, color: x.glow, right: btn(TD.money(cost), 236, 116, () => { if (TD.S.busy) return; close(); TD.stopAuto(); TD.buy(C.features[n]); }, { gold: true, sub: `${x.price}× bet`, off: !TD.canPay(cost) }) }); }); f.dim(`Prices follow your current bet of ${TD.money(TD.bet())}.`); }); }
function auto() { let n = 25, stop = true; const go = () => { close(); TD.startAuto(n, stop); }; open('Autoplay', f => { f.h('Number of spins'); f.seg([10, 25, 50, 100, 500].map(x => [x, x]), n, v => { n = v; click(); }); f.toggle('Stop when a bonus starts', stop, v => { stop = v; click(); }); f.y += 10; f.btn('Start autoplay', go, { gold: true }); }, { primary: go }); }
function bets() { open('Choose your bet', f => f.seg(C.bets.map((v, i) => [i, TD.money(v)]), TD.S.bet, i => { TD.pickBet(i); click(); close(); }, 3, 38)); }
const at1 = v => C.currency + v.toFixed(2), maxW = C.maxWin.toLocaleString('en-US'), vault = r => r.vault ? `${xf(r.v)}, then ×2 or ×3` : xf(r.v), names = l => l.slice(0, -1).join(', ') + ' and ' + l.at(-1);
function intro() { const go = () => { TD.Snd.unlock(); click(); close(); }; open('Treasure Digger', f => {
    f.card({ art: 'gem3', body: 'Gems on the top board add up to your POWER.' }); f.card({ art: 'relic3', body: 'Power wakes the relics below. Every relic that wakes pays its prize.' });
    f.card({ art: 'key', body: 'Keys open boxes worth ×2 to ×5. A boost of ×1, ×2 or ×5 can lift the whole round.' }); f.card({ art: 'scatter', body: `3 or more scatters start a bonus. Win up to ${maxW}× your bet.` });
    f.toggle('Show this when the game opens', TD.S.intro, v => { TD.S.intro = v; TD.save(); }); f.y += 10; f.btn('Play', go, { gold: true }); }, { primary: go }); }
function menu() { const S = TD.S, Snd = TD.Snd; open('Settings', f => { f.toggle('Sound effects', Snd.sfx, v => { Snd.sfx = v; TD.save(); click(); }); f.toggle('Music', Snd.music, v => { Snd.setMusic(v); TD.save(); }); f.toggle('Space bar spins', S.space, v => { S.space = v; TD.save(); }); f.toggle('Show intro screen', S.intro, v => { S.intro = v; TD.save(); });
    f.h('Speed'); f.seg([[0, 'Normal'], [1, 'Turbo'], [2, 'Super']], S.turbo, v => TD.setTurbo(v)); f.btn('Game rules', () => rules()); f.btn('Test tools', () => { close(); tools(true); }); }); }

/* Tap a symbol between rounds */
function symbol(d) { const show = (name, art, facts, lines) => open(name, f => { const box = new P.Container(), a = pic(art, 260, 240); a.position.set(140, 130); box.addChild(a); const c = column(CW - 310); c.table([.52, .48], facts.map(([k, v]) => [k, { t: v, gold: true, b: true }]), false); c.c.x = 310; box.addChild(c.c); f.add(box, Math.max(260, c.y), 16); lines.forEach(t => f.p(t)); });
  if (d.scatter) return show('Scatter', 'scatter', [['2 scatters', xf(C.scatterCache)], ['3 or more', 'Starts a bonus']], ['The boost and the boxes multiply the 2-scatter prize.', 'Gems never charge a scatter. A bonus starts after the board pays.']);
  if (d.key) return show('Key', 'key', [['Opens', '1 multiplier box'], ['This key', '×' + d.mult]], ['Keys add no power. A key opens its box even if every relic stays asleep. Once all three boxes are open, extra keys award nothing.']);
  if (d.relic) { const r = C.relics[d.relic]; return show(r.name, r.art, [['Power needed', r.cost], ['Prize', vault(r)], [`At your ${TD.money(TD.bet())} bet`, r.vault ? `${TD.money(r.v * 2 * TD.bet())} or ${TD.money(r.v * 3 * TD.bet())}` : TD.money(r.v * TD.bet())], ['Appears in', r.vault ? 'Bonuses only' : 'Base game and bonuses']], ['It pays only when it gets all the power it needs. The prize is then multiplied by the boost and the boxes.', ...(r.vault ? ['When it wakes, it reveals ×2 or ×3 on its prize.'] : [])]); }
  const g = C.gems[d.power]; show(g.name, g.art, [['Power', d.power]], ['Gems charge relics from the weakest gem to the strongest, and from the lowest prize to the highest. Power a relic does not need carries on to the next one in the same round.', 'Its power is the same in every mode.']); }

/* Game rules: the eight sections of the official rules, in Treasure Digger names */
const R = C.relics, fx2 = n => F.find(f => +f[0] === n)[1], art = a => ({ art: a }), B = b => ({ b }), I = t => ({ t });
const PAGES = [
  ['How to play', f => { f.list([
    `There are two boards, each with ${C.rows} rows and ${C.cols} columns. Base play can have up to 11 gems and 3 keys, with 1 to 4 relics plus scatters. Bonus rounds can have up to 15 gems and keys, and 8 relics.`,
    'Gems on the top board add up to your power. Scatters are counted separately and are never charged.',
    'Relics are charged from the lowest prize to the highest. Relics with equal prizes go in board order, from top left to bottom right.',
    'Gems charge from weakest to strongest. Equal gems go in board order. When a relic wakes, unused power carries on to the next relic in the same round.',
    'Each relic that wakes pays its prize. Base spins and ordinary bonus rounds use a treasure boost of ×1, ×2 or ×5. The guaranteed vault round uses ×1.',
    `Each key opens one multiplier box, even if relics stay asleep. Boxes hold ×2 to ×5, add together up to ×${C.maxBox}, and multiply the round after the boost. With no open box the multiplier is ×1.`,
    'Keys add no power, and gems cannot open boxes. Relics that stay asleep pay nothing. Boards, power, boost and boxes reset every round.']);
    f.h('Examples'); f.eq([art('gem2'), I('+'), art('gem2'), I('='), art('relic2'), B(xf(R.mask.v))]); f.p('Two Emeralds give 3 + 3 = 6 power, which wakes a Jade Mask.');
    f.p(`One Amber Drop has 12 power. It spends 2 on a Scarab, 2 on another Scarab and 6 on a Jade Mask. All three wake for ${xf(2 * R.scarab.v + R.mask.v)} before boost and boxes. The last 2 power goes into a Golden Eagle.`); }],
  ['Gem power', f => { f.grid([...Object.entries(C.gems).map(([p, g]) => [g.art, g.name, p + ' power']), ['key', 'Key', 'Opens 1 box']]); f.p('Gem power is the same in every mode.'); f.p('Each key opens one box that is not already open, and adds no power. Keys have their own cells, so the extra gems in a bonus always fit. Once all boxes are open, extra keys award nothing.'); }],
  ['Relic prizes', f => { f.table([.4, .13, .23, .24], [['Relic', 'Power', 'Prize', `At ${at1(1)} bet`], ...relics.map(r => [{ t: r.name, art: r.art, sub: r.vault ? 'Bonus only' : '' }, r.cost, vault(r), r.vault ? `${at1(r.v * 2)} or ${at1(r.v * 3)}` : at1(r.v)])]);
    f.p('All prizes are multiples of your bet. They are the same however a bonus starts.'); f.p(`The ${names(relics.filter(r => r.vault).map(r => r.name))} are vault relics. When one wakes it reveals ×2 or ×3. ${relics.filter(r => r.vault).map(r => `The ${r.name} pays ${r.v * 2}× or ${r.v * 3}×`).join('. ')}, before boost and boxes. A vault that stays asleep pays nothing.`); }],
  ['Boxes', f => { f.p('Three boxes sit above the boards. Each key opens the next closed box, even if relics stay asleep.'); f.p(`Open boxes show ×2 to ×5. They add together and multiply everything won in the round after the boost, including the Twin Scatter Cache. The most is ×${C.maxBox}. With no open box it is ×1.`);
    f.h('Example'); f.eq([B('×2'), I('+'), B('×3'), I('+'), B('×5'), I('='), B('×10')]); f.p('A Golden Cup that reveals ×3 pays 66×. A ×5 boost makes it 330×. Boxes worth ×10 make it 3,300×.'); f.p(`All boxes close again before every round. In ${fx2(6).name}, box 1 opens by itself every round.`); }],
  ['Scatters', f => { f.card({ art: 'scatter', body: 'Up to five scatters land in different columns. A sixth can take any column that is left.' }); f.p('3 or more scatters start a bonus after the base board pays.');
    f.table([.17, .28, .16, .39], [['Scatters', 'Bonus', 'Rounds', 'Ordinary rounds get'], ...F.map(([n, x]) => [n, x.name, x.rounds, `+${x.atk} gem${x.atk > 1 ? 's' : ''}${x.tre ? `, +${x.tre} relic${x.tre > 1 ? 's' : ''}` : ''}${x.autoBox ? '. Box 1 opens in every round' : ''}`])]);
    f.h('Twin Scatter Cache'); f.p(`Exactly 2 scatters pay ${xf(C.scatterCache)}, multiplied by the boost and the boxes. They do not start a bonus.`); }],
  ['Buy a bonus', f => { f.p('Buying skips the base spin and starts the bonus at once. Bought and natural bonuses use the same prizes, rounds and odds.');
    f.table([.33, .15, .23, .29], [['Bonus', 'Price', `At ${at1(1)} bet`, 'Natural chance'], ...F.map(([n, x]) => [{ t: x.name, sub: `${n} scatters` }, x.price + '×', at1(x.price), `1 in ${C.odds[n].toLocaleString('en-US')} spins`])]); f.p('On average, a bonus starts once in 200 base spins.');
    f.h('Guaranteed vault round'); f.eq([B('7 ×'), art('gem5'), I('and'), ...['relic1', 'relic2', 'relic3', 'relic4'].map(art)]); f.p('Every bonus has one round with seven Amber Drops, a Scarab, a Jade Mask, a Golden Eagle and a Golden Cup. It uses a ×1 boost and has no extra symbols or keys. It can come at any point in the bonus.');
    f.p(`So a bonus always pays at least 52.20×, and ${fx2(6).name} at least 104.40×. A payout below the price is a loss. Profit is not guaranteed.`); }],
  ['Payout', f => { f.p('Round win = (relic prizes + Twin Scatter Cache) × boost × boxes', { fill: GOLD, bold: true }); f.p(`Base spins and ordinary bonus rounds each draw a boost of ×1, ×2 or ×5. With a ×5 boost and ×${C.maxBox} boxes, the total multiplier is ×${5 * C.maxBox}.`);
    f.p('All round wins are added together. The total is then rounded to the nearest 0.1× of the bet, and halves go up. A total of 1.24× pays 1.20×, and 1.25× pays 1.30×.'); f.p(`One play can pay at most ${maxW}×, including the base spin and every bonus round. The rounds can add up to more than that. The line under WIN shows the total and any change from rounding or the maximum win.`);
    f.h('Game modes'); f.table([.29, .11, .17, .22, .21], [['Mode', 'Cost', 'RTP', 'Max win', 'Volatility'], ['Base game', '1×', '96.70%', xf(C.baseMaxWin), 'Low'], ...F.map(([, x]) => [x.name, x.price + '×', '96.70%', xf(C.maxWin), 'Low'])]);
    f.h('Game terms'); f.p('Malfunction voids all wins and plays. A consistent internet connection is required. If you are disconnected, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays.');
    f.p('The game display is for illustrative purposes only and does not represent a physical device. Winnings are settled according to the amount received from the Remote Game Server, rather than events displayed in the web browser. TM and © 2026 Stake Engine.'); f.dim('This is a test build. It runs offline with its own test odds, which are not certified.'); }],
  ['Controls', f => f.table([.26, .74], [['Spin', 'Starts a round. During a round, it speeds up the animations.'], ['Bet − and +', 'Change the bet. Hold to change it faster. Tap the bet amount to choose from a list.'], ['Turbo', 'Switches between normal, turbo and super speed.'], ['Auto', 'Plays the number of rounds you choose. Press Spin to stop.'], ['Space bar', 'Starts a spin or speeds up the round. You can turn it off in the menu.'], ['Buy', 'Opens the bonuses you can buy.'], ['Menu', 'Sound, music, speed, space bar and intro screen.'], ['Info', 'Opens these rules.'], ['Any symbol', 'Tap it between rounds to see its power, prize and rules.']].map(([a, t]) => [{ t: a, b: true, gold: true }, t]), false)],
];
function rules(i = 0) { const m = open('Game rules', PAGES[i][1], { tall: true, tabs: c => c.seg(PAGES.map(([n], k) => [k, n]), i, k => { m.fill(PAGES[k][1]); click(); }, 4, 30) }); }

/* ---------- test tools: an HTML panel outside the canvas, not part of the game itself ---------- */
const $ = (q, r = document) => r.querySelector(q);
let side;
function initTools() { side = $('#tools'); const S = TD.S, M = TD.MockMath;
  side.innerHTML = `<header><h2>Test tools</h2><button class="x" aria-label="Close test tools">✕</button></header><div class="body">
  <h3>Next result</h3><select id="tf" aria-label="Next result"><option value="">Random</option>${Object.entries(M.FORCE).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select><label class="row"><span>Keep using this result</span><input type="checkbox" id="tk"></label><button class="gold wide" id="ts">Spin</button>
  <h3>Speed <output id="tvo">1×</output></h3><input type="range" id="tv" min="0" max="6" value="2" step="1" aria-label="Test speed"><h3>Balance</h3><div class="seg"><button data-b="100">+100</button><button data-b="1000">+1,000</button><button data-b="10000">+10,000</button><button data-b="0">Reset</button></div>
  <h3>Recent rounds</h3><div id="th"><p class="dim">Spin to see rounds here.</p></div>
  <h3>Results file</h3><p class="dim" id="tn"></p><input type="file" id="tfile" accept=".json,.jsonl,.txt" hidden><div class="seg"><button id="tload">Load books</button><button id="tmock">Use mock math</button><button id="tsave">Save last book</button></div>
  <h3>Mock numbers</h3><button class="line" id="tsim">Simulate 100,000 spins</button><pre id="tout" hidden></pre><details><summary>Last book</summary><pre id="tb">No round yet.</pre></details></div>`;
  const SP = [.25, .5, 1, 1.5, 2, 4, 8];
  $('#tf').onchange = e => { S.force = e.target.value; }; $('#ts').onclick = () => { TD.Snd.unlock(); if (innerWidth < 800) tools(false); $('#ts').blur(); close(true); TD.press(); };
  $('#tv').oninput = e => { S.testSpeed = SP[e.target.value]; $('#tvo').textContent = S.testSpeed + '×'; TD.speed(); };
  side.onclick = e => { const t = e.target.closest('button'); if (!t) return; if (t.classList.contains('x')) return tools(false); if (t.dataset.b) { +t.dataset.b ? TD.addBalance(+t.dataset.b) : TD.resetBalance(); click(); }
    if (t.dataset.r) { if (S.busy) return toast('Wait for the round to finish.'); if (innerWidth < 800) tools(false); close(true); TD.replay(S.history[+t.dataset.r]); } };
  $('#tload').onclick = () => $('#tfile').click(); $('#tfile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const n = TD.Books.load(await f.text(), f.name); toast(`Loaded ${n} books from ${f.name}.`); } catch (x) { toast('That file could not be used. ' + x.message); } e.target.value = ''; sync(); };
  $('#tmock').onclick = () => { TD.Books.clear(); sync(); toast('Using mock math.'); };
  $('#tsave').onclick = () => { if (!S.book) return toast('Play a round first.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify([S.book], null, 1)], { type: 'application/json' })); a.download = `book-${S.book.id}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('#tsim').onclick = async e => { const b = e.currentTarget, N = 100000, o = $('#tout'); b.disabled = true; o.hidden = false; let s = 0, h = 0, ft = 0, mx = 0; for (let i = 0; i < N;) { for (let j = 0; j < 2000; j++, i++) { const k = M.play(), p = k.payoutMultiplier; s += p; h += p > 0; mx = Math.max(mx, p); ft += k.events.some(x => x.type === 'featureStart'); } o.textContent = `Running ${Math.round(i / N * 100)}%`; await new Promise(r => setTimeout(r)); }
    o.textContent = `Return (RTP) ${(s / N * 100).toFixed(1)}%\nHit rate     ${(h / N * 100).toFixed(1)}%\nBonus        1 in ${(N / ft).toFixed(1)} spins\nHighest win  ${xf(mx)}\n\nTest odds, not certified math.`; b.disabled = false; };
  $('#tab').onclick = () => tools(); sync(); }
function sync() { if (!side) return; const S = TD.S; $('#tf').value = S.force; $('#tn').textContent = TD.Books.loaded ? `Playing ${TD.Books.loaded.length} books from ${TD.Books.name}.` : 'Playing mock math.';
  if (S.history.length) $('#th').innerHTML = S.history.slice(0, 12).map((h, i) => { const b = h.book, r = b.events.filter(e => e.type === 'roundWin'), f = b.events.find(e => e.type === 'featureStart'), w = r[0], name = f ? Object.values(C.features).find(x => x.id === f.feature).name : 'Base'; return `<div class="hist"><div><b>${xf(b.payoutMultiplier)}</b> ${name}<small>${f ? r.length + ' rounds' : `(${w.prizes}${w.cache ? ' + ' + w.cache : ''}) × ${w.boost || 1} × ${w.box}`} at ${TD.money(h.bet)}</small></div><button data-r="${i}">Replay</button></div>`; }).join('');
  if (S.book) $('#tb').textContent = S.book.events.map(e => JSON.stringify(e)).join('\n'); }
function tools(on = side.hidden) { side.hidden = !on; $('#tab').hidden = on; document.body.classList.toggle('tools', on); if (on) sync(); }
/* ---------- start ---------- */
function init() { G = TD.G; layer = new P.Container(); G.root.addChild(layer); G.app.ticker.add(tick);
  initTools(); }
/* keys while a panel is open: Esc closes, Enter or Space presses the main button, arrows scroll */
function key(e) { if (!cur) return false; const k = e.key; if (k === 'Escape') { click(); close(); } else if ((k === 'Enter' || e.code === 'Space') && cur.primary) cur.primary(); else if (k === 'ArrowDown') cur.scroll(cur.y + 140); else if (k === 'ArrowUp') cur.scroll(cur.y - 140); else if (k === 'PageDown') cur.scroll(cur.y + cur.viewH * .9); else if (k === 'PageUp') cur.scroll(cur.y - cur.viewH * .9); else return true; e.preventDefault(); return true; }
TD.UI = { buy, auto, menu, rules, bets, intro, symbol, tools, toast, init, sync, key, close, isOpen: () => !!cur, _cur: () => cur, _toast: () => toastC && toastC.text, keepForce: () => $('#tk').checked };
})();
