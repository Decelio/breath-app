const fs = require('fs'), path = require('path'); global.window = {}; new Function('window', fs.readFileSync(path.join(__dirname, '../www/coach.js'), 'utf8'))(window); const P = window.Coach.plan;
let bad = 0; const eq = (d, u, g, w, m) => { const r = P(d); if (r.usual !== u || r.goal !== g || r.why !== w) { bad++; console.log('FAIL ' + m, r); } };
eq([20, 19, 21, 0, 20, 22, 20, 18], 20, 25, 'up', "the owner's example: 20 becomes 25");
eq([25, 25, 20, 25, 20, 25, 25], 20, 25, 'up', 'not yet usual'); eq([25, 25, 25, 25, 25, 25, 25], 25, 30, 'up', 'next step after 25 has become usual');
eq([25, 20, 20, 20, 20, 20, 20], 20, 25, 'up', 'one good day does not raise it again');
eq([8, 9, 8], 8, 10, 'up', 'small steps for a small habit'); eq([12, 12, 12], 12, 15, 'up', '12 becomes 15');
eq([0, 20, 20, 120, 20, 20, 20, 20], 20, 25, 'up', 'a very long day counts at most double');
eq([0, 0, 0, 0, 40, 40, 40], 40, 30, 'back', 'easier after a break'); eq([75, 20, 20, 20, 20, 20, 20], 20, 20, 'rest', 'no more after a big day');
eq([80, 70, 75, 80, 60, 90, 70], 75, 60, 'keep', 'an hour is plenty'); eq([], 0, 10, 'new', 'new person'); eq([0, 14, 0], 0, 14, 'new', 'one walk so far');
// somebody who always does what is suggested: grows calmly and stops at an hour
let d = [20, 20, 20, 20, 20, 20, 20], first = null; for (let i = 1; i <= 120; i++) { const r = P(d); if (r.goal > 65 || r.goal < 20) { bad++; console.log('FAIL runaway', r); break; } d.unshift(r.goal); if (i === 28) first = r.goal; } if (!(first >= 30 && first <= 45)) { bad++; console.log('FAIL pace of growth, after 4 weeks:', first); } console.log('after 4 weeks of doing every suggestion: ' + first + ' min; after 17: ' + d[0]);
console.log(bad ? bad + ' problem(s)' : 'coach checks passed'); process.exit(bad ? 1 : 0);
