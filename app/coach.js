// A little more than usual (1.0.28): looks at your own last three weeks and suggests today's minutes, one small step up.
// Everything stays on the phone. days[0] = minutes of yesterday, days[1] = the day before, ... (today is never part of "usual").
(() => {
  const tidy = (m) => (m < 15 ? Math.round(m) : Math.floor((m + 1) / 5) * 5);   // rounded down: the next step comes after about a week of the last one
  /** { usual, goal, why }: up = a step more, back = easier after a break, rest = yesterday was a lot, keep = already plenty, new = no habit yet */
  function plan(days) {
    const act = [], at = []; days.slice(0, 21).forEach((m, i) => { if (m >= 5) { act.push(m); at.push(i); } });
    if (act.length < 3) { const m = act.length ? Math.max(...act) : 0; return { usual: 0, goal: Math.max(10, Math.min(20, tidy(m))), why: 'new' }; }
    const last = act.slice(0, 7), mid = last.slice().sort((a, b) => a - b)[last.length >> 1];
    const usual = tidy(last.reduce((s, m) => s + Math.min(m, mid * 2), 0) / last.length);   // one very long day must not raise the bar
    if (at[0] >= 4) return { usual, goal: Math.max(10, Math.min(usual, tidy(usual * 0.75))), why: 'back' };
    if (days[0] >= 40 && days[0] >= usual * 1.6) return { usual, goal: Math.min(usual, 60), why: 'rest' };
    if (usual >= 60) return { usual, goal: 60, why: 'keep' };
    return { usual, goal: usual + (usual < 10 ? 2 : usual < 15 ? 3 : 5), why: 'up' };
  }
  window.Coach = { plan };
})();
