/* node tools/make-sample-books.js  — writes books/sample-books.json: every forced result plus one buy per bonus. */
const TD = require('../js/config.js'); require('../js/math.js'); const fs = require('fs'), path = require('path');
const out = [...Object.keys(TD.MockMath.FORCE).map(force => TD.MockMath.play({ force })), ...Object.values(TD.CONFIG.features).map(f => TD.MockMath.play({ mode: f.id }))].map((b, i) => ({ ...b, id: i + 1 }));
fs.writeFileSync(path.join(__dirname, '../books/sample-books.json'), '[\n' + out.map(b => JSON.stringify(b)).join(',\n') + '\n]\n'); console.log(out.length, 'books');
