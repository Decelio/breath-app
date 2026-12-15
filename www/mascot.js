// Nafi — Breath's original mascot: a glossy little cloud (a "breath of fresh air").
// mood: happy | cheer | wave | wow | sleepy | calm ; level: 0..5 adds leaves, a flower, a rainbow.
window.Nafi = function (mood, size, level, pack) {
  mood = mood || 'happy'; size = size || 96; level = level || 0;
  const ink = '#1E293B';
  const g = `<defs>
    <radialGradient id="nafiBody" gradientUnits="userSpaceOnUse" cx="46" cy="40" r="78"><stop offset="0" stop-color="#FFFFFF"/><stop offset=".55" stop-color="#E0F2FE"/><stop offset="1" stop-color="#93C5FD"/></radialGradient>
    <linearGradient id="nafiLeaf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#86EFAC"/><stop offset="1" stop-color="#16A34A"/></linearGradient>
  </defs>`;
  let s = `<svg class="nafi" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Nafi" width="${size}" height="${size}" viewBox="0 0 120 120">${g}`;
  if (level >= 5) s += `<path d="M14 92 A46 46 0 0 1 106 92" fill="none" stroke="#F472B6" stroke-width="5" opacity=".85"/><path d="M20 92 A40 40 0 0 1 100 92" fill="none" stroke="#FBBF24" stroke-width="5" opacity=".85"/><path d="M26 92 A34 34 0 0 1 94 92" fill="none" stroke="#34D399" stroke-width="5" opacity=".85"/>`;
  // arms
  if (mood === 'cheer') s += `<path d="M22 78 Q8 66 12 52" stroke="#93C5FD" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M98 78 Q112 66 108 52" stroke="#93C5FD" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  if (mood === 'walk') s += `<path d="M98 78 Q110 76 112 64" stroke="#93C5FD" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  if (pack) s += `<path d="M30 62 Q40 80 36 98" stroke="#1E40AF" stroke-width="6" stroke-linecap="round" fill="none"/>`;
  if (mood === 'wave') s += `<path d="M98 78 Q114 70 112 54" stroke="#93C5FD" stroke-width="9" stroke-linecap="round" fill="none"/>`;
  if (pack) s += `<rect x="6" y="58" width="26" height="34" rx="10" fill="#1D4ED8"/><rect x="9" y="64" width="20" height="14" rx="6" fill="#2563EB"/><path d="M14 71 q5 -7 10 0 q-5 6 -10 0z" fill="#86EFAC"/>`;
  if (mood === 'walk') s += `<ellipse cx="44" cy="104" rx="10" ry="6" fill="#93C5FD"/><ellipse cx="78" cy="102" rx="10" ry="6" fill="#93C5FD" transform="rotate(-18 78 102)"/>`;
  // body: puffy cloud made of overlapping round shapes sharing one gradient
  s += `<g fill="url(#nafiBody)"><circle cx="37" cy="62" r="21"/><circle cx="60" cy="50" r="27"/><circle cx="85" cy="62" r="20"/><rect x="18" y="60" width="86" height="40" rx="20"/></g>`;
  s += `<ellipse cx="48" cy="38" rx="12" ry="6" fill="#fff" opacity=".9" transform="rotate(-20 48 38)"/><circle cx="31" cy="52" r="4" fill="#fff" opacity=".9"/>`;
  // leaves / flower by level
  if (level >= 1) s += `<path d="M84 34 Q96 18 110 22 Q102 38 84 34Z" fill="url(#nafiLeaf)"/>`;
  if (level >= 2) s += `<path d="M82 36 Q78 20 88 10 Q96 24 82 36Z" fill="url(#nafiLeaf)"/>`;
  if (level >= 3) s += `<path d="M20 44 Q8 34 10 22 Q24 28 20 44Z" fill="url(#nafiLeaf)"/>`;
  if (level >= 4) s += `<g transform="translate(97 17)"><circle r="4.5" cy="-5" fill="#F9A8D4"/><circle r="4.5" cx="5" fill="#F9A8D4"/><circle r="4.5" cy="5" fill="#F9A8D4"/><circle r="4.5" cx="-5" fill="#F9A8D4"/><circle r="3.4" fill="#FDE047"/></g>`;
  if (level === 0) s += `<circle cx="96" cy="30" r="5" fill="#BAE6FD"/><circle cx="104" cy="20" r="3" fill="#BAE6FD"/>`;
  // eyes
  if (mood === 'sleepy' || mood === 'calm') {
    s += `<path d="M42 73 Q48 79 54 73" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/><path d="M66 73 Q72 79 78 73" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  } else {
    const ry = mood === 'wow' ? 8.5 : 7.5;
    s += `<ellipse cx="48" cy="72" rx="6" ry="${ry}" fill="${ink}"/><ellipse cx="72" cy="72" rx="6" ry="${ry}" fill="${ink}"/><circle cx="50.5" cy="68.5" r="2.4" fill="#fff"/><circle cx="74.5" cy="68.5" r="2.4" fill="#fff"/>`;
  }
  s += `<ellipse cx="36" cy="84" rx="7" ry="4.2" fill="#FDA4AF" opacity=".9"/><ellipse cx="84" cy="84" rx="7" ry="4.2" fill="#FDA4AF" opacity=".9"/>`;
  if (mood === 'cheer' || mood === 'wave') s += `<path d="M51 84 Q60 98 69 84Z" fill="#BE123C"/><ellipse cx="60" cy="91" rx="5" ry="3" fill="#FB7185"/>`;
  else if (mood === 'wow') s += `<ellipse cx="60" cy="89" rx="4.5" ry="5.5" fill="#BE123C"/>`;
  else if (mood === 'sleepy' || mood === 'calm') s += `<path d="M55 88 Q60 92 65 88" stroke="${ink}" stroke-width="3" stroke-linecap="round" fill="none"/>`;
  else s += `<path d="M52 86 Q60 95 68 86" stroke="${ink}" stroke-width="3.5" stroke-linecap="round" fill="none"/>`;
  if (mood === 'sleepy') s += `<text x="96" y="52" font-size="14" font-weight="800" fill="#7C3AED" font-family="Nunito,sans-serif">z</text><text x="105" y="40" font-size="10" font-weight="800" fill="#A78BFA" font-family="Nunito,sans-serif">z</text>`;
  return s + '</svg>';
};
