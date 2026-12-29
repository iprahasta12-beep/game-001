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
function menu() { const S = TD.S, Snd = TD.Snd, b = open('Menu', `<label class="row"><span>Sound effects</span><input type="checkbox" id="m1" ${Snd.sfx ? 'checked' : ''}></label><label class="row"><span>Music</span><input type="checkbox" id="m2" ${Snd.music ? 'checked' : ''}></label><label class="row"><span>Space bar spins</span><input type="checkbox" id="m3" ${S.space ? 'checked' : ''}></label><button class="line" id="mr">Game rules</button><button class="line" id="mt">Test tools</button>`);
  $('#m1').onchange = e => { Snd.sfx = e.target.checked; TD.save(); click(); }; $('#m2').onchange = e => { Snd.setMusic(e.target.checked); TD.save(); }; $('#m3').onchange = e => { S.space = e.target.checked; TD.save(); }; $('#mr').onclick = rules; $('#mt').onclick = () => { dlg.close(); tools(true); }; }
function rules() { open('Game rules', `
  <h3>How a round plays</h3><ol><li>Gems land on the top board and sleeping relics land on the bottom board.</li><li>Power starts at 0. Every gem adds its number to it.</li><li>Gems charge the relics one at a time, weakest gem first and lowest prize first. Power a relic does not need carries on to the next relic.</li><li>A relic wakes and pays when it has all the power it needs. Relics still asleep pay nothing.</li></ol>
  <h3>Gems</h3><div class="grid5">${Object.entries(C.gems).map(([p, g]) => `<figure><img src="${A(g.art)}" alt=""><figcaption>${g.name}<b>${p} power</b></figcaption></figure>`).join('')}</div>
  <h3>Relics</h3><div class="grid5">${relics.map(r => `<figure><img src="${A(r.art)}" alt=""><figcaption>${r.name}<b>${xf(r.v)}</b>${r.cost} power${r.vault ? '<br>bonus only' : ''}</figcaption></figure>`).join('')}</div><p>The ${relics.filter(r => r.vault).map(r => r.name).join(' and ')} also reveal ×2 or ×3 on their prize when they wake.</p>
  <h3>Multipliers</h3><div class="card"><img src="${A('key')}" alt=""><p>Each key opens one of three boxes. Boxes hold ×2 to ×5 and add together, up to ×${C.maxBox}.</p></div><p class="hl">Round win = relic prizes × boxes</p>
  <h3>Scatters and bonuses</h3><p>Exactly 2 scatters pay ${xf(C.scatterCache)}, multiplied by the boxes. 3 or more start a bonus.</p><table><tr><th>Scatters</th><th>Bonus</th><th>What you get</th></tr>${F.map(([n, f]) => `<tr><td>${n}</td><td>${f.name}</td><td>${f.desc}</td></tr>`).join('')}</table><p>Every bonus has one guaranteed round with seven Amber Drops against a Scarab, Jade Mask, Golden Eagle and Golden Cup.</p><p>The most one play can pay is ${C.maxWin.toLocaleString('en-US')}× the bet.</p><p class="dim">Test build. Results use mock odds, not certified math.</p>`); }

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
    o.textContent = `Mock RTP     ${(s / N * 100).toFixed(1)}%\nHit rate     ${(h / N * 100).toFixed(1)}%\nBonus        1 in ${(N / ft).toFixed(1)} spins\nHighest win  ${xf(mx)}\n\nPrototype odds, not certified math.`; b.disabled = false; };
  $('#tab').onclick = () => tools(); sync(); }
function sync() { if (!P) return; const S = TD.S; $('#tf').value = S.force; $('#tn').textContent = TD.Books.loaded ? `Playing ${TD.Books.loaded.length} books from ${TD.Books.name}.` : 'Playing mock math.';
  if (S.history.length) $('#th').innerHTML = S.history.slice(0, 12).map((h, i) => { const b = h.book, r = b.events.filter(e => e.type === 'roundWin'), f = b.events.find(e => e.type === 'featureStart'), w = r[0], name = f ? Object.values(C.features).find(x => x.id === f.feature).name : 'Base'; return `<div class="hist"><div><b>${xf(b.payoutMultiplier)}</b> ${name}<small>${f ? r.length + ' rounds' : `(${w.prizes}${w.cache ? ' + ' + w.cache : ''}) × ${w.box}`} at ${TD.money(h.bet)}</small></div><button data-r="${i}">Replay</button></div>`; }).join('');
  if (S.book) $('#tb').textContent = S.book.events.map(e => JSON.stringify(e)).join('\n'); }
function tools(on = P.hidden) { P.hidden = !on; $('#tab').hidden = on; document.body.classList.toggle('tools', on); if (on) sync(); }
TD.UI = { buy, auto, menu, rules, tools, toast, init, sync, keepForce: () => $('#tk').checked };
})();
