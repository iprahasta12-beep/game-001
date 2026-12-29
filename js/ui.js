/* Menus and the test panel (HTML dialogs over the canvas). */
(function () {
const TD = window.TD, C = TD.CONFIG, $ = (q, r = document) => r.querySelector(q), A = k => TD.ASSETS[k];
const F = Object.entries(C.features), relics = Object.values(C.relics), xf = v => TD.xf(v);
const dlg = document.createElement('dialog'); dlg.id = 'dlg'; document.body.append(dlg);
dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.x')) dlg.close(); });
dlg.addEventListener('close', () => { document.activeElement && document.activeElement.blur(); });
const click = () => TD.Snd.play('click');
function open(title, html, cls = '') { dlg.className = cls; dlg.innerHTML = `<div class="in"><header><h2>${title}</h2><button class="x" aria-label="Close">✕</button></header><div class="body">${html}</div></div>`; if (!dlg.open) dlg.showModal(); click(); return $('.body', dlg); }
let tt; function toast(s) { const t = $('#toast'); t.textContent = s; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 3200); }

/* ---------- player menus ---------- */
function buy() { const S = TD.S, b = open('Buy a bonus', F.map(([n, f]) => { const cost = f.price * TD.bet(); return `<div class="card" style="--c:#${f.glow.toString(16).padStart(6, '0')}"><img src="${A('scatter')}" alt=""><div><h3>${f.name}</h3><p>${f.desc}</p></div><button class="gold" data-f="${n}" ${TD.canPay(cost) ? '' : 'disabled'}>${TD.money(cost)}<small>${f.price}× bet</small></button></div>`; }).join('') + `<p class="dim">Prices follow your current bet of ${TD.money(TD.bet())}.</p>`);
  b.onclick = e => { const t = e.target.closest('[data-f]'); if (t && !S.busy) { dlg.close(); TD.stopAuto(); TD.buy(C.features[t.dataset.f]); } }; }
function auto() { let n = 25; const b = open('Autoplay', `<h3>Number of spins</h3><div class="seg" id="an">${[10, 25, 50, 100, 500].map(x => `<button data-n="${x}" aria-pressed="${x === n}">${x}</button>`).join('')}</div><label class="row"><span>Stop when a bonus starts</span><input type="checkbox" id="as" checked></label><button class="gold wide" id="ago">Start autoplay</button>`);
  $('#an').onclick = e => { const t = e.target.closest('[data-n]'); if (t) { n = +t.dataset.n; b.querySelectorAll('[data-n]').forEach(x => x.setAttribute('aria-pressed', x === t)); click(); } };
  $('#ago').onclick = () => { const s = $('#as').checked; dlg.close(); TD.startAuto(n, s); }; }
const seg = (id, list, now) => `<div class="seg" id="${id}">${list.map(([v, l]) => `<button data-v="${v}" aria-pressed="${v === now}">${l}</button>`).join('')}</div>`;
const onSeg = (id, fn) => { $('#' + id).onclick = e => { const t = e.target.closest('[data-v]'); if (!t) return; $('#' + id).querySelectorAll('[data-v]').forEach(x => x.setAttribute('aria-pressed', x === t)); fn(+t.dataset.v); }; };
const fig = (img, name, a, b = '') => `<figure><img src="${A(img)}" alt=""><figcaption>${name}<b>${a}</b>${b}</figcaption></figure>`;
const at1 = v => C.currency + v.toFixed(2), maxW = C.maxWin.toLocaleString('en-US'), vault = r => r.vault ? `${xf(r.v)}, then ×2 or ×3` : xf(r.v), names = l => l.slice(0, -1).join(', ') + ' and ' + l.at(-1);

function bets() { const S = TD.S, b = open('Choose your bet', seg('bl', C.bets.map((v, i) => [i, TD.money(v)]), S.bet), 'bets'); onSeg('bl', i => { TD.pickBet(i); click(); dlg.close(); }); }
function intro() { const b = open('Treasure Digger', `
  <div class="card"><img src="${A('gem3')}" alt=""><p>Gems on the top board add up to your POWER.</p></div>
  <div class="card"><img src="${A('relic3')}" alt=""><p>Power wakes the relics below. Every relic that wakes pays its prize.</p></div>
  <div class="card"><img src="${A('key')}" alt=""><p>Keys open boxes worth ×2 to ×5. A boost of ×1, ×2 or ×5 can lift the whole round.</p></div>
  <div class="card"><img src="${A('scatter')}" alt=""><p>3 or more scatters start a bonus. Win up to ${maxW}× your bet.</p></div>
  <label class="row"><span>Show this when the game opens</span><input type="checkbox" id="is" checked></label><button class="gold wide" id="ig">Play</button>`);
  $('#is').onchange = e => { TD.S.intro = e.target.checked; TD.save(); }; $('#ig').onclick = () => { TD.Snd.unlock(); click(); dlg.close(); }; $('#ig').focus(); }
function menu() { const S = TD.S, Snd = TD.Snd, row = (id, l, on) => `<label class="row"><span>${l}</span><input type="checkbox" id="${id}" ${on ? 'checked' : ''}></label>`;
  open('Settings', row('m1', 'Sound effects', Snd.sfx) + row('m2', 'Music', Snd.music) + row('m3', 'Space bar spins', S.space) + row('m4', 'Show intro screen', S.intro) + `<h3>Speed</h3>${seg('mv', [[0, 'Normal'], [1, 'Turbo'], [2, 'Super']], S.turbo)}<button class="line" id="mr">Game rules</button><button class="line" id="mt">Test tools</button>`);
  $('#m1').onchange = e => { Snd.sfx = e.target.checked; TD.save(); click(); }; $('#m2').onchange = e => { Snd.setMusic(e.target.checked); TD.save(); }; $('#m3').onchange = e => { S.space = e.target.checked; TD.save(); }; $('#m4').onchange = e => { S.intro = e.target.checked; TD.save(); };
  onSeg('mv', v => TD.setTurbo(v)); $('#mr').onclick = () => rules(); $('#mt').onclick = () => { dlg.close(); tools(true); }; }

/* Tap a symbol between rounds */
function symbol(d) { const show = (name, img, facts, text) => open(name, `<div class="sym"><img src="${A(img)}" alt=""><dl>${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>${text.map(t => `<p>${t}</p>`).join('')}`);
  if (d.scatter) return show('Scatter', 'scatter', [['2 scatters', xf(C.scatterCache)], ['3 or more', 'Starts a bonus']], ['The boost and the boxes multiply the 2-scatter prize.', 'Gems never charge a scatter. A bonus starts after the board pays.']);
  if (d.key) return show('Key', 'key', [['Opens', '1 multiplier box'], ['This key', '×' + d.mult]], ['Keys add no power. A key opens its box even if every relic stays asleep. Once all three boxes are open, extra keys award nothing.']);
  if (d.relic) { const r = C.relics[d.relic]; return show(r.name, r.art, [['Power needed', r.cost], ['Prize', vault(r)], [`At your ${TD.money(TD.bet())} bet`, r.vault ? `${TD.money(r.v * 2 * TD.bet())} or ${TD.money(r.v * 3 * TD.bet())}` : TD.money(r.v * TD.bet())], ['Appears in', r.vault ? 'Bonuses only' : 'Base game and bonuses']], ['It pays only when it gets all the power it needs. The prize is then multiplied by the boost and the boxes.', ...(r.vault ? ['When it wakes, it reveals ×2 or ×3 on its prize.'] : [])]); }
  const g = C.gems[d.power]; show(g.name, g.art, [['Power', d.power]], ['Gems charge relics from the weakest gem to the strongest, and from the lowest prize to the highest. Power a relic does not need carries on to the next one in the same round.', 'Its power is the same in every mode.']); }

/* Game rules: the eight sections of the official rules, in Treasure Digger names */
const R = C.relics, fx2 = n => F.find(f => +f[0] === n)[1];
const PAGES = [
  ['How to play', () => `<ol>
    <li>There are two boards, each with ${C.rows} rows and ${C.cols} columns. Base play can have up to 11 gems and 3 keys, with 1 to 4 relics plus scatters. Bonus rounds can have up to 15 gems and keys, and 8 relics.</li>
    <li>Gems on the top board add up to your power. Scatters are counted separately and are never charged.</li>
    <li>Relics are charged from the lowest prize to the highest. Relics with equal prizes go in board order, from top left to bottom right.</li>
    <li>Gems charge from weakest to strongest. Equal gems go in board order. When a relic wakes, unused power carries on to the next relic in the same round.</li>
    <li>Each relic that wakes pays its prize. Base spins and ordinary bonus rounds use a treasure boost of ×1, ×2 or ×5. The guaranteed vault round uses ×1.</li>
    <li>Each key opens one multiplier box, even if relics stay asleep. Boxes hold ×2 to ×5, add together up to ×${C.maxBox}, and multiply the round after the boost. With no open box the multiplier is ×1.</li>
    <li>Keys add no power, and gems cannot open boxes. Relics that stay asleep pay nothing. Boards, power, boost and boxes reset every round.</li></ol>
    <h3>Examples</h3><div class="eq"><img src="${A('gem2')}" alt="Emerald, 3 power"><i>+</i><img src="${A('gem2')}" alt="Emerald, 3 power"><i>=</i><img src="${A('relic2')}" alt="Jade Mask"><b>${xf(R.mask.v)}</b></div><p>Two Emeralds give 3 + 3 = 6 power, which wakes a Jade Mask.</p>
    <p>One Amber Drop has 12 power. It spends 2 on a Scarab, 2 on another Scarab and 6 on a Jade Mask. All three wake for ${xf(2 * R.scarab.v + R.mask.v)} before boost and boxes. The last 2 power goes into a Golden Eagle.</p>`],
  ['Gem power', () => `<div class="grid5">${Object.entries(C.gems).map(([p, g]) => fig(g.art, g.name, p + ' power')).join('')}${fig('key', 'Key', 'Opens 1 box')}</div><p>Gem power is the same in every mode.</p><p>Each key opens one box that is not already open, and adds no power. Keys have their own cells, so the extra gems in a bonus always fit. Once all boxes are open, extra keys award nothing.</p>`],
  ['Relic prizes', () => `<table><tr><th>Relic</th><th>Power</th><th>Prize</th><th>At ${at1(1)} bet</th></tr>${relics.map(r => `<tr><td><img class="ti" src="${A(r.art)}" alt="">${r.name}${r.vault ? '<small>Bonus only</small>' : ''}</td><td>${r.cost}</td><td>${vault(r)}</td><td>${r.vault ? `${at1(r.v * 2)} or ${at1(r.v * 3)}` : at1(r.v)}</td></tr>`).join('')}</table>
    <p>All prizes are multiples of your bet. They are the same however a bonus starts.</p><p>The ${names(relics.filter(r => r.vault).map(r => r.name))} are vault relics. When one wakes it reveals ×2 or ×3. ${relics.filter(r => r.vault).map(r => `The ${r.name} pays ${r.v * 2}× or ${r.v * 3}×`).join('. ')}, before boost and boxes. A vault that stays asleep pays nothing.</p>`],
  ['Boxes', () => `<p>Three boxes sit above the boards. Each key opens the next closed box, even if relics stay asleep.</p><p>Open boxes show ×2 to ×5. They add together and multiply everything won in the round after the boost, including the Twin Scatter Cache. The most is ×${C.maxBox}. With no open box it is ×1.</p>
    <h3>Example</h3><div class="eq"><b>×2</b><i>+</i><b>×3</b><i>+</i><b>×5</b><i>=</i><b>×10</b></div><p>A Golden Cup that reveals ×3 pays 66×. A ×5 boost makes it 330×. Boxes worth ×10 make it 3,300×.</p><p>All boxes close again before every round. In ${fx2(6).name}, box 1 opens by itself every round.</p>`],
  ['Scatters', () => `<div class="card"><img src="${A('scatter')}" alt=""><p>Up to five scatters land in different columns. A sixth can take any column that is left.</p></div><p>3 or more scatters start a bonus after the base board pays.</p>
    <table><tr><th>Scatters</th><th>Bonus</th><th>Rounds</th><th>Ordinary rounds get</th></tr>${F.map(([n, f]) => `<tr><td>${n}</td><td>${f.name}</td><td>${f.rounds}</td><td>+${f.atk} gem${f.atk > 1 ? 's' : ''}${f.tre ? `, +${f.tre} relic${f.tre > 1 ? 's' : ''}` : ''}${f.autoBox ? '. Box 1 opens in every round' : ''}</td></tr>`).join('')}</table>
    <h3>Twin Scatter Cache</h3><p>Exactly 2 scatters pay ${xf(C.scatterCache)}, multiplied by the boost and the boxes. They do not start a bonus.</p>`],
  ['Buy a bonus', () => `<p>Buying skips the base spin and starts the bonus at once. Bought and natural bonuses use the same prizes, rounds and odds.</p>
    <table><tr><th>Bonus</th><th>Price</th><th>At ${at1(1)} bet</th><th>Natural chance</th></tr>${F.map(([n, f]) => `<tr><td>${f.name}<small>${n} scatters</small></td><td>${f.price}×</td><td>${at1(f.price)}</td><td>1 in ${C.odds[n].toLocaleString('en-US')} spins</td></tr>`).join('')}</table><p>On average, a bonus starts once in 200 base spins.</p>
    <h3>Guaranteed vault round</h3><div class="eq"><b>7 ×</b><img src="${A('gem5')}" alt="Amber Drop"><i>and</i>${['relic1', 'relic2', 'relic3', 'relic4'].map(k => `<img src="${A(k)}" alt="">`).join('')}</div><p>Every bonus has one round with seven Amber Drops, a Scarab, a Jade Mask, a Golden Eagle and a Golden Cup. It uses a ×1 boost and has no extra symbols or keys. It can come at any point in the bonus.</p>
    <p>So a bonus always pays at least 52.20×, and ${fx2(6).name} at least 104.40×. A payout below the price is a loss. Profit is not guaranteed.</p>`],
  ['Payout', () => `<p class="hl">Round win = (relic prizes + Twin Scatter Cache) × boost × boxes</p><p>Base spins and ordinary bonus rounds each draw a boost of ×1, ×2 or ×5. With a ×5 boost and ×${C.maxBox} boxes, the total multiplier is ×${5 * C.maxBox}.</p>
    <p>All round wins are added together. The total is then rounded to the nearest 0.1× of the bet, and halves go up. A total of 1.24× pays 1.20×, and 1.25× pays 1.30×.</p><p>One play can pay at most ${maxW}×, including the base spin and every bonus round. The rounds can add up to more than that. The line under WIN shows the total and any change from rounding or the maximum win.</p>
    <h3>Game modes</h3><table><tr><th>Mode</th><th>Cost</th><th>RTP</th><th>Maximum win</th><th>Volatility</th></tr><tr><td>Base game</td><td>1×</td><td>96.70%</td><td>${xf(C.baseMaxWin)}</td><td>Low</td></tr>${F.map(([, f]) => `<tr><td>${f.name}</td><td>${f.price}×</td><td>96.70%</td><td>${xf(C.maxWin)}</td><td>Low</td></tr>`).join('')}</table>
    <h3>Game terms</h3><p>Malfunction voids all wins and plays. A consistent internet connection is required. If you are disconnected, reload the game to finish any uncompleted rounds. The expected return is calculated over many plays.</p><p>The game display is for illustrative purposes only and does not represent a physical device. Winnings are settled according to the amount received from the Remote Game Server, rather than events displayed in the web browser. TM and © 2026 Stake Engine.</p><p class="dim">This is a test build. It runs offline with its own test odds, which are not certified.</p>`],
  ['Controls', () => `<table>${[['Spin', 'Starts a round. During a round, it speeds up the animations.'], ['Bet − and +', 'Change the bet. Hold to change it faster. Tap the bet amount to choose from a list.'], ['Turbo', 'Switches between normal, turbo and super speed.'], ['Auto', 'Plays the number of rounds you choose. Press Spin to stop.'], ['Space bar', 'Starts a spin or speeds up the round. You can turn it off in the menu.'], ['Buy', 'Opens the bonuses you can buy.'], ['Menu', 'Sound, music, speed, space bar and intro screen.'], ['Info', 'Opens these rules.'], ['Any symbol', 'Tap it between rounds to see its power, prize and rules.']].map(([a, t]) => `<tr><th>${a}</th><td>${t}</td></tr>`).join('')}</table>`],
];
function rules(i = 0) { const b = open('Game rules', `<nav class="tabs" role="tablist">${PAGES.map(([n], k) => `<button role="tab" data-p="${k}">${n}</button>`).join('')}</nav><section id="rp" role="tabpanel"></section>`, 'rules');
  const show = k => { $('#rp').innerHTML = PAGES[k][1](); b.scrollTop = 0; b.querySelectorAll('[data-p]').forEach((t, j) => t.setAttribute('aria-selected', j === k)); }; $('.tabs').onclick = e => { const t = e.target.closest('[data-p]'); if (t) { show(+t.dataset.p); click(); } }; show(i); }

/* ---------- test panel ---------- */
let P;
function init() { P = $('#tools'); const S = TD.S, M = TD.MockMath;
  P.innerHTML = `<header><h2>Test tools</h2><button class="x" aria-label="Close test tools">✕</button></header><div class="body">
  <h3>Next result</h3><select id="tf" aria-label="Next result"><option value="">Random</option>${Object.entries(M.FORCE).map(([k, v]) => `<option value="${k}">${v[0]}</option>`).join('')}</select><label class="row"><span>Keep using this result</span><input type="checkbox" id="tk"></label><button class="gold wide" id="ts">Spin</button>
  <h3>Speed <output id="tvo">1×</output></h3><input type="range" id="tv" min="0" max="6" value="2" step="1" aria-label="Test speed"><h3>Balance</h3><div class="seg"><button data-b="100">+100</button><button data-b="1000">+1,000</button><button data-b="10000">+10,000</button><button data-b="0">Reset</button></div>
  <h3>Recent rounds</h3><div id="th"><p class="dim">Spin to see rounds here.</p></div>
  <h3>Results file</h3><p class="dim" id="tn"></p><input type="file" id="tfile" accept=".json,.jsonl,.txt" hidden><div class="seg"><button id="tload">Load books</button><button id="tmock">Use mock math</button><button id="tsave">Save last book</button></div>
  <h3>Mock numbers</h3><button class="line" id="tsim">Simulate 100,000 spins</button><pre id="tout" hidden></pre><details><summary>Last book</summary><pre id="tb">No round yet.</pre></details></div>`;
  const SP = [.25, .5, 1, 1.5, 2, 4, 8];
  $('#tf').onchange = e => { S.force = e.target.value; }; $('#ts').onclick = () => { TD.Snd.unlock(); if (innerWidth < 800) tools(false); $('#ts').blur(); TD.press(); };
  $('#tv').oninput = e => { S.testSpeed = SP[e.target.value]; $('#tvo').textContent = S.testSpeed + '×'; TD.speed(); };
  P.onclick = e => { const t = e.target.closest('button'); if (!t) return; if (t.classList.contains('x')) return tools(false); if (t.dataset.b) { +t.dataset.b ? TD.addBalance(+t.dataset.b) : TD.resetBalance(); click(); }
    if (t.dataset.r) { if (S.busy) return toast('Wait for the round to finish.'); if (innerWidth < 800) tools(false); TD.replay(S.history[+t.dataset.r]); } };
  $('#tload').onclick = () => $('#tfile').click(); $('#tfile').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const n = TD.Books.load(await f.text(), f.name); toast(`Loaded ${n} books from ${f.name}.`); } catch (x) { toast('That file could not be used. ' + x.message); } e.target.value = ''; sync(); };
  $('#tmock').onclick = () => { TD.Books.clear(); sync(); toast('Using mock math.'); };
  $('#tsave').onclick = () => { if (!S.book) return toast('Play a round first.'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify([S.book], null, 1)], { type: 'application/json' })); a.download = `book-${S.book.id}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
  $('#tsim').onclick = async e => { const b = e.currentTarget, N = 100000, o = $('#tout'); b.disabled = true; o.hidden = false; let s = 0, h = 0, ft = 0, mx = 0; for (let i = 0; i < N;) { for (let j = 0; j < 2000; j++, i++) { const k = M.play(), p = k.payoutMultiplier; s += p; h += p > 0; mx = Math.max(mx, p); ft += k.events.some(x => x.type === 'featureStart'); } o.textContent = `Running ${Math.round(i / N * 100)}%`; await new Promise(r => setTimeout(r)); }
    o.textContent = `Return (RTP) ${(s / N * 100).toFixed(1)}%\nHit rate     ${(h / N * 100).toFixed(1)}%\nBonus        1 in ${(N / ft).toFixed(1)} spins\nHighest win  ${xf(mx)}\n\nTest odds, not certified math.`; b.disabled = false; };
  $('#tab').onclick = () => tools(); sync(); }
function sync() { if (!P) return; const S = TD.S; $('#tf').value = S.force; $('#tn').textContent = TD.Books.loaded ? `Playing ${TD.Books.loaded.length} books from ${TD.Books.name}.` : 'Playing mock math.';
  if (S.history.length) $('#th').innerHTML = S.history.slice(0, 12).map((h, i) => { const b = h.book, r = b.events.filter(e => e.type === 'roundWin'), f = b.events.find(e => e.type === 'featureStart'), w = r[0], name = f ? Object.values(C.features).find(x => x.id === f.feature).name : 'Base'; return `<div class="hist"><div><b>${xf(b.payoutMultiplier)}</b> ${name}<small>${f ? r.length + ' rounds' : `(${w.prizes}${w.cache ? ' + ' + w.cache : ''}) × ${w.boost || 1} × ${w.box}`} at ${TD.money(h.bet)}</small></div><button data-r="${i}">Replay</button></div>`; }).join('');
  if (S.book) $('#tb').textContent = S.book.events.map(e => JSON.stringify(e)).join('\n'); }
function tools(on = P.hidden) { P.hidden = !on; $('#tab').hidden = on; document.body.classList.toggle('tools', on); if (on) sync(); }
TD.UI = { buy, auto, menu, rules, bets, intro, symbol, tools, toast, init, sync, keepForce: () => $('#tk').checked };
})();
