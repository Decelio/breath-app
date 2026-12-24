// The water in the soil (1.0.32): what a quiet day does to the days in a row. No DOM; tested by tests/soil.test.js.
// 'ok' = looked after, 'dry' = not enough movement, 'rest' = ill, travelling, busy: does not count in either direction.
// Three good days save one drop (at most three; the first is a gift). A dry day drinks one drop and the number stays;
// with no water left the number goes three days back, never straight to zero.
(function () {
  const MAX = 3, EVERY = 3, BACK = 3;
  function run(days) { let n = 0, w = 1, c = 0, last = '', lost = 0;
    for (const d of days) { if (d === 'rest') continue; lost = 0;
      if (d === 'ok') { n++; if (w < MAX) { if (++c >= EVERY) { w++; c = 0; } } else c = 0; last = 'ok'; continue; }
      c = 0; if (w > 0) { w--; last = 'kept'; } else { lost = Math.min(BACK, n); n -= lost; last = n ? 'back' : 'over'; }
      if (!n) { w = 1; last = 'over'; } }
    return { n, w, c, last, lost }; }
  window.Soil = { run, MAX, EVERY, BACK };
})();
