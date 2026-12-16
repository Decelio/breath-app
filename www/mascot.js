// Tiny Tree — Breath's mascot: a little sapling that grows with every step.
// mood: happy | cheer | wave | walk | wow | sleepy | calm ; level 0..5: the crown grows, then flowers,
// fruit, and at the top level a ladybug and a blue butterfly come to visit.
// (The function keeps its old name, Nafi, so the rest of the app doesn't change.)
window.Nafi = function (mood, size, level, pack) {
  mood = mood || 'happy'; size = size || 96; level = Math.max(0, Math.min(5, level || 0));
  const ink = '#1E293B', bark = '#A16207', barkD = '#78350F';
  const g = `<defs>
    <radialGradient id="ttCrown" gradientUnits="userSpaceOnUse" cx="48" cy="38" r="62"><stop offset="0" stop-color="#DCFCE7"/><stop offset=".45" stop-color="#4ADE80"/><stop offset="1" stop-color="#15803D"/></radialGradient>
    <linearGradient id="ttBark" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#CA8A04"/><stop offset="1" stop-color="#92400E"/></linearGradient>
  </defs>`;
  let s = `<svg class="nafi" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Tiny Tree" width="${size}" height="${size}" viewBox="0 0 120 120">${g}`;
  // a soft rainbow behind the tree at the top level
  if (level >= 5) s += `<g fill="none" stroke-width="4" opacity=".7"><path d="M10 96 A50 50 0 0 1 110 96" stroke="#F472B6"/><path d="M16 96 A44 44 0 0 1 104 96" stroke="#FBBF24"/><path d="M22 96 A38 38 0 0 1 98 96" stroke="#38BDF8"/></g>`;
  s += `<ellipse cx="60" cy="110" rx="26" ry="5" fill="#000" opacity=".1"/>`;
  // feet (little roots) — walking or standing
  if (mood === 'walk') s += `<path d="M54 104 q-8 4 -14 2" stroke="${barkD}" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M66 104 q9 -1 13 -7" stroke="${barkD}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
  else s += `<path d="M54 106 q-7 2 -11 0" stroke="${barkD}" stroke-width="4.5" stroke-linecap="round" fill="none"/><path d="M66 106 q7 2 11 0" stroke="${barkD}" stroke-width="4.5" stroke-linecap="round" fill="none"/>`;
  // trunk
  s += `<path d="M52 108 Q55 92 54 80 L66 80 Q65 92 68 108 Z" fill="url(#ttBark)"/><path d="M58 98 q2 -3 0 -6" stroke="${barkD}" stroke-width="1.6" fill="none" opacity=".6"/>`;
  // branch arms
  const arm = (d) => `<path d="${d}" stroke="${bark}" stroke-width="5" stroke-linecap="round" fill="none"/>`;
  const leafAt = (x, y, r) => `<path d="M${x} ${y} q6 -8 13 -4 q-5 8 -13 4z" fill="#4ADE80" transform="rotate(${r || 0} ${x} ${y})"/>`;
  if (pack) s += `<rect x="70" y="84" width="16" height="20" rx="6" fill="#1D4ED8"/><rect x="72" y="88" width="12" height="8" rx="3" fill="#2563EB"/><path d="M75 92 q3 -4 6 0 q-3 3 -6 0z" fill="#86EFAC"/>`;
  // crown: grows a little with each level
  const sc = (0.84 + level * 0.04).toFixed(3);
  s += `<g transform="translate(60 74) scale(${sc}) translate(-60 -74)">`;
  s += `<g fill="url(#ttCrown)"><circle cx="60" cy="50" r="30"/><circle cx="36" cy="60" r="19"/><circle cx="84" cy="60" r="19"/><circle cx="48" cy="30" r="16"/><circle cx="73" cy="31" r="15"/><ellipse cx="60" cy="72" rx="34" ry="12"/></g>`;
  s += `<ellipse cx="44" cy="30" rx="9" ry="5" fill="#fff" opacity=".55" transform="rotate(-25 44 30)"/><circle cx="29" cy="54" r="3" fill="#fff" opacity=".5"/>`;
  // a fresh sprout on top
  s += `<path d="M60 20 q1 -8 -2 -12" stroke="#15803D" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M58 9 q-9 -4 -12 3 q7 3 12 -3z" fill="#86EFAC"/>`;
  if (level >= 1) s += `<path d="M59 11 q8 -6 13 0 q-7 5 -13 0z" fill="#4ADE80"/>`;
  if (level >= 2) s += `<g fill="#22C55E" opacity=".9"><path d="M20 52 q-6 -9 1 -14 q5 7 -1 14z"/><path d="M100 52 q6 -9 -1 -14 q-5 7 1 14z"/></g>`;
  if (level >= 3) { const fl = (x, y) => `<g transform="translate(${x} ${y})"><circle r="3.2" cy="-3.4" fill="#F9A8D4"/><circle r="3.2" cx="3.4" fill="#F9A8D4"/><circle r="3.2" cy="3.4" fill="#F9A8D4"/><circle r="3.2" cx="-3.4" fill="#F9A8D4"/><circle r="2.4" fill="#FDE047"/></g>`;
    s += fl(33, 44) + fl(86, 45) + fl(70, 22); }
  if (level >= 4) s += `<g fill="#EF4444"><circle cx="28" cy="68" r="4"/><circle cx="92" cy="70" r="4"/><circle cx="46" cy="20" r="3.5"/></g><g fill="#fff" opacity=".7"><circle cx="27" cy="66.6" r="1.2"/><circle cx="91" cy="68.6" r="1.2"/></g>`;
  // face
  if (mood === 'sleepy' || mood === 'calm') {
    s += `<path d="M44 56 Q50 62 56 56" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M64 56 Q70 62 76 56" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  } else {
    const ry = mood === 'wow' ? 7.5 : 6.5;
    s += `<ellipse cx="50" cy="55" rx="5.2" ry="${ry}" fill="${ink}"/><ellipse cx="70" cy="55" rx="5.2" ry="${ry}" fill="${ink}"/><circle cx="52.2" cy="52" r="2.1" fill="#fff"/><circle cx="72.2" cy="52" r="2.1" fill="#fff"/>`;
  }
  s += `<ellipse cx="40" cy="66" rx="6" ry="3.6" fill="#FDA4AF" opacity=".9"/><ellipse cx="80" cy="66" rx="6" ry="3.6" fill="#FDA4AF" opacity=".9"/>`;
  if (mood === 'cheer' || mood === 'wave') s += `<path d="M52 66 Q60 79 68 66Z" fill="#BE123C"/><ellipse cx="60" cy="72.5" rx="4.4" ry="2.6" fill="#FB7185"/>`;
  else if (mood === 'wow') s += `<ellipse cx="60" cy="70" rx="4" ry="5" fill="#BE123C"/>`;
  else if (mood === 'sleepy' || mood === 'calm') s += `<path d="M55 69 Q60 73 65 69" stroke="${ink}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  else s += `<path d="M52 67 Q60 76 68 67" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  s += '</g>';
  // branch arms, in front of the crown
  if (mood === 'cheer') s += arm('M55 94 Q36 94 24 80') + arm('M65 94 Q84 94 96 80') + leafAt(22, 80, -130) + leafAt(98, 80, -50);
  else if (mood === 'wave') s += arm('M55 94 Q46 96 42 102') + arm('M65 94 Q86 92 97 78') + leafAt(98, 78, -55);
  else if (mood === 'walk') s += arm('M55 94 Q45 94 40 100') + arm('M65 93 Q80 92 90 86') + leafAt(91, 86, -30);
  else s += arm('M55 95 Q47 97 43 103') + arm('M65 95 Q73 97 77 103');
  // visitors at the top level: a ladybug on a branch and a blue butterfly
  if (level >= 5) s += `<g transform="translate(18 92)"><ellipse rx="6" ry="5" fill="#DC2626"/><path d="M0 -5 V5" stroke="#111" stroke-width="1"/><circle cx="-2.5" cy="-1" r="1.2" fill="#111"/><circle cx="2.5" cy="1.5" r="1.2" fill="#111"/><circle cx="-6" cy="-1" r="2.5" fill="#111"/></g>
    <g transform="translate(101 26) rotate(-12)"><path d="M0 0 C-9 -11 -15 -2 -9 4 C-13 9 -6 13 0 4 Z" fill="#3B82F6"/><path d="M0 0 C9 -11 15 -2 9 4 C13 9 6 13 0 4 Z" fill="#60A5FA"/><path d="M0 -3 V7" stroke="#1E3A8A" stroke-width="1.6" stroke-linecap="round"/></g>`;
  if (mood === 'sleepy') s += `<text x="94" y="40" font-size="14" font-weight="800" fill="#7C3AED" font-family="Nunito,sans-serif">z</text><text x="103" y="28" font-size="10" font-weight="800" fill="#A78BFA" font-family="Nunito,sans-serif">z</text>`;
  return s + '</svg>';
};
