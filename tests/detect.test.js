// From Android's start and stop signals to walks and rides (www/app/08-detect.js), also when signals are lost. Run: node tests/detect.test.js
const s = require('fs').readFileSync(require('path').join(__dirname, '../www/app/08-detect.js'), 'utf8'), f = new Function(s.slice(s.indexOf('const AUTO_SPEED'), s.indexOf('// A route recorded in the background')) + 'return { autoSegments, autoPieces };')();
const T = 1798106400000, m = 6e4, e = (k, on, x) => ({ k, e: on, t: T + x * m }), say = (r) => r.found.map((g) => `${g.kind}${Math.round((g.ts - T) / m)}-${Math.round((g.ts - T) / m + g.secs / 60)}`).join(' '); let bad = 0;
const is = (name, ev, want, acts, seen) => { const got = say(f.autoSegments(ev, seen || 0, acts || [])); if (got !== want) { bad++; console.log(`FAIL ${name}: ${got || 'nothing'} instead of ${want || 'nothing'}`); } };
is('a ride', [e('bike', 1, 345), e('bike', 0, 381)], 'bike345-381');
is('the end of a walk was lost, a ride later', [e('walk', 1, 0), e('walk', 1, 340), e('bike', 1, 345), e('bike', 0, 381)], 'walk340-345 bike345-381');
is('the end of a walk came after the ride', [e('walk', 1, 330), e('bike', 1, 345), e('bike', 0, 381), e('walk', 0, 383)], 'walk330-345 bike345-381');
is('the end of a ride was lost', [e('bike', 1, 345), e('walk', 1, 382), e('walk', 0, 400)], 'bike345-382 walk382-400');
is('the end was lost, the next ride a day later', [e('bike', 1, 345), e('bike', 1, 1700), e('bike', 0, 1730)], 'bike1700-1730');
is('asked again in the middle of a walk', [e('walk', 1, 0), e('walk', 1, 12), e('walk', 0, 30)], 'walk0-30');
is('a false step inside a ride', [e('bike', 1, 0), e('walk', 1, 10), e('walk', 0, 12), e('bike', 0, 36)], 'bike0-36');
is('a guessed walk lies over the ride', [e('bike', 1, 345), e('bike', 0, 381)], 'bike345-381', [{ id: 'x', kind: 'walk', auto: true, ts: T, secs: 383 * 60, end: T + 383 * m }]);
is('recorded by hand already', [e('bike', 1, 345), e('bike', 0, 381)], '', [{ id: 'x', kind: 'bike', ts: T + 346 * m, secs: 34 * 60, end: T + 380 * m }]);
is('a short walk by hand at its end', [e('bike', 1, 345), e('bike', 0, 381)], 'bike345-376', [{ id: 'x', kind: 'walk', ts: T + 376 * m, secs: 600, end: T + 386 * m }]);
is('taken in already', [e('bike', 1, 345), e('bike', 0, 381)], '', [{ id: 'a' + (T + 345 * m), kind: 'bike', auto: true, ts: T + 345 * m, secs: 36 * 60, end: T + 381 * m }]);
is('a car', [e('vehicle', 1, 0), e('vehicle', 0, 40)], ''); is('nothing', [], ''); is('four minutes', [e('walk', 1, 0), e('walk', 0, 4)], '');
let r = f.autoSegments([e('walk', 1, 0), e('walk', 0, 20), e('bike', 1, 25)], 0, []); if (!(r.seen < T + 25 * m) || say(r) !== 'walk0-20') { bad++; console.log('FAIL a ride still going is forgotten'); }
r = f.autoPieces([e('bike', 0, 381)], 0); if (r.lost.length !== 1) { bad++; console.log('FAIL a lost start is not told'); }
// chaos: whatever is lost, no piece is longer than what lay between, none overlap, nothing breaks
let x = 7; const rnd = () => (x = (x * 1103515245 + 12345) % 2147483648) / 2147483648;
for (let n = 0; n < 3000; n++) { let t = 0; const ev = []; for (let i = 0; i < 12; i++) { const k = ['walk', 'bike', 'run', 'vehicle'][Math.floor(rnd() * 4)], d = 2 + rnd() * 50; if (rnd() > .2) ev.push(e(k, 1, t)); if (rnd() > .2) ev.push(e(k, 0, t + d)); t += d + rnd() * 90; }
  const L = f.autoSegments(ev, 0, []).found.sort((a, b) => a.ts - b.ts); for (let i = 1; i < L.length; i++) if (L[i].ts < L[i - 1].ts + L[i - 1].secs * 1000 - 1) { bad++; console.log('FAIL overlap', n, say({ found: L })); break; } if (bad > 5) break; }
console.log(bad ? bad + ' detection check(s) failed' : 'detection checks passed'); if (bad) process.exit(1);
require('./detect-pull.test.js');   // the same with the recorded routes; it ends the run
