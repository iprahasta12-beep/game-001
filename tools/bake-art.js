/* node tools/bake-art.js  — packs assets/ and assets/spine/ into js/assets.js so the game opens by double-click.
   To swap art: replace a file (same name), then run this. Images can be .png, .webp or .jpg. */
const fs = require('fs'), path = require('path'), dir = path.join(__dirname, '../assets'), out = {}, when = {}, spine = {};
const TYPE = { '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg' };
for (const f of [...fs.readdirSync(dir), ...fs.readdirSync(path.join(dir, 'spine')).map(f => 'spine/' + f)]) {
  const { ext } = path.parse(f), name = f.slice(0, f.length - ext.length), p = path.join(dir, f), type = TYPE[ext.toLowerCase()];
  if (ext === '.json' || ext === '.atlas') { const s = spine[path.basename(name)] ||= {}; s[ext.slice(1)] = ext === '.json' ? JSON.parse(fs.readFileSync(p, 'utf8')) : fs.readFileSync(p, 'utf8'); continue; }
  if (!type) continue; const t = fs.statSync(p).mtimeMs;
  if (out[name]) { console.log(`Two files for "${name}": using the newer one.`); if (t < when[name]) continue; } when[name] = t; out[name] = `data:${type};base64,` + fs.readFileSync(p).toString('base64'); }
fs.writeFileSync(path.join(__dirname, '../js/assets.js'), '/* made by tools/bake-art.js */\nwindow.TD = window.TD || {};\nTD.ASSETS = ' + JSON.stringify(out) + ';\nTD.SPINE = ' + JSON.stringify(spine) + ';\n'); console.log('Packed', Object.keys(out).length, 'images and', Object.keys(spine).length, 'Spine symbols.');
