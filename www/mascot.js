// Nafi — Breath's original mascot. A round green buddy whose sprout grows with your level.
// mood: happy | cheer | wave | wow | sleepy | calm ; level: 0..5
window.Nafi = function (mood, size, level) {
  mood = mood || 'happy'; size = size || 96; level = level || 0;
  const ink = '#1F2937', body = '#86EFAC', shade = '#4ADE80', dark = '#16A34A';
  let s = `<svg class="nafi" role="img" aria-label="Nafi" width="${size}" height="${size}" viewBox="0 0 120 120">`;
  // arms (behind body)
  if (mood === 'cheer') s += `<path d="M24 74 Q8 60 12 44" stroke="${shade}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M96 74 Q112 60 108 44" stroke="${shade}" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  if (mood === 'wave') s += `<path d="M96 74 Q114 62 110 46" stroke="${shade}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M24 80 Q12 86 14 96" stroke="${shade}" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  // sprout by level
  s += `<path d="M60 26 Q59 16 62 8" stroke="${dark}" stroke-width="4" stroke-linecap="round" fill="none"/>`;
  if (level === 0) s += `<circle cx="62" cy="9" r="5" fill="${shade}"/>`;
  if (level >= 1) s += `<path d="M62 13 Q75 1 88 7 Q77 20 62 13Z" fill="#22C55E"/>`;
  if (level >= 2) s += `<path d="M60 17 Q47 5 34 11 Q45 24 60 17Z" fill="#4ADE80"/>`;
  if (level >= 3) s += `<path d="M62 9 Q66 -2 76 -1 Q72 10 62 9Z" fill="#86EFAC" transform="translate(-2 3)"/>`;
  if (level >= 4) s += `<g transform="translate(62 6)"><circle r="4.5" cx="0" cy="-6" fill="#F9A8D4"/><circle r="4.5" cx="6" cy="0" fill="#F9A8D4"/><circle r="4.5" cx="0" cy="6" fill="#F9A8D4"/><circle r="4.5" cx="-6" cy="0" fill="#F9A8D4"/><circle r="3.6" fill="#FDE047"/></g>`;
  if (level >= 5) s += `<circle cx="30" cy="30" r="3" fill="#FDE047"/><circle cx="92" cy="26" r="2.5" fill="#C4B5FD"/><circle cx="100" cy="40" r="2" fill="#F9A8D4"/>`;
  // body
  s += `<path d="M60 24 C89 24 105 42 105 69 C105 95 87 109 60 109 C33 109 15 95 15 69 C15 42 31 24 60 24Z" fill="${body}"/>`;
  s += `<ellipse cx="60" cy="96" rx="34" ry="11" fill="${shade}" opacity=".45"/>`;
  s += `<ellipse cx="44" cy="44" rx="10" ry="6" fill="#fff" opacity=".45" transform="rotate(-25 44 44)"/>`;
  // eyes
  if (mood === 'sleepy' || mood === 'calm') {
    s += `<path d="M40 65 Q46 71 52 65" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M68 65 Q74 71 80 65" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  } else {
    const ry = mood === 'wow' ? 8.5 : 7.5;
    s += `<ellipse cx="46" cy="64" rx="6" ry="${ry}" fill="${ink}"/><ellipse cx="74" cy="64" rx="6" ry="${ry}" fill="${ink}"/><circle cx="48" cy="61" r="2.2" fill="#fff"/><circle cx="76" cy="61" r="2.2" fill="#fff"/>`;
  }
  // cheeks
  s += `<ellipse cx="35" cy="78" rx="7" ry="4.5" fill="#F9A8D4" opacity=".9"/><ellipse cx="85" cy="78" rx="7" ry="4.5" fill="#F9A8D4" opacity=".9"/>`;
  // mouth
  if (mood === 'cheer' || mood === 'wave') s += `<path d="M48 78 Q60 97 72 78Z" fill="#9D174D"/><ellipse cx="60" cy="87" rx="6" ry="3.5" fill="#F472B6"/>`;
  else if (mood === 'wow') s += `<ellipse cx="60" cy="84" rx="5" ry="6.5" fill="#9D174D"/>`;
  else if (mood === 'sleepy' || mood === 'calm') s += `<path d="M54 83 Q60 88 66 83" stroke="${ink}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  else s += `<path d="M50 80 Q60 91 70 80" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  if (mood === 'sleepy') s += `<text x="92" y="40" font-size="14" font-weight="800" fill="#7C3AED" font-family="Nunito,sans-serif">z</text><text x="101" y="28" font-size="10" font-weight="800" fill="#A78BFA" font-family="Nunito,sans-serif">z</text>`;
  return s + '</svg>';
};
