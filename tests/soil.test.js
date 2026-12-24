const fs = require('fs'), path = require('path'); global.window = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../www/soil.js'), 'utf8'))(window); const R = (s) => window.Soil.run([...s].map((c) => ({ o: 'ok', d: 'dry', r: 'rest' })[c]));
let bad = 0; const eq = (s, n, w, last, m) => { const r = R(s); if (r.n !== n || r.w !== w || r.last !== last) { bad++; console.log('FAIL ' + m, s, r); } };
eq('', 0, 1, '', 'nothing yet'); eq('o', 1, 1, 'ok', 'first day'); eq('ooo', 3, 2, 'ok', 'three good days save a drop'); eq('oooooooooooo', 12, 3, 'ok', 'never more than three drops');
eq('od', 1, 0, 'kept', 'the first quiet day costs only the gift'); eq('ooooooooood', 10, 2, 'kept', 'the number stays'); eq('ooooooooooddd', 10, 0, 'kept', 'three quiet days in a row are survived');
eq('oooooooooodddd', 7, 0, 'back', 'then three days back, not zero'); eq('oooooooooodddddd', 1, 0, 'back', 'slowly less'); eq('ooooooooooddddddd', 0, 1, 'over', 'after a week it is over, and a new start has its gift');
eq('ooooorrrrrrrrrro', 6, 3, 'ok', 'rest changes nothing'); eq('odrd', 0, 1, 'over', 'rest does not water either');
const alt = R('od'.repeat(20)); if (alt.n > 4) { bad++; console.log('FAIL walking every other day must not grow for ever', alt); }
console.log(bad ? bad + ' problem(s)' : 'soil checks passed'); process.exit(bad ? 1 : 0);
