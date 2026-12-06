// Barakat — seasonal pictures for the Asosiy header (hand-drawn SVG).
// Each scene is 220 × 170 and sits in the right corner of the red header.
window.BARAKAT_SCENES = (function () {
  const W = '#fff4e3';            // warm white (snow, steam)
  const G1 = '#1f6f4a', G2 = '#2f8f5f', G3 = '#5fb47a';
  const GOLD = '#f2bd4a', RED = '#d6403a', BLUE = '#3f8fd8';

  const moon = '<circle cx="186" cy="30" r="15" fill="' + W + '" opacity=".95"/><circle cx="194" cy="25" r="13" style="fill:var(--header)"/>';
  const stars = [[150, 18], [126, 40], [206, 64], [100, 22]].map(([x, y], i) =>
    '<path class="tw" style="animation-delay:' + i * 0.4 + 's" d="M' + x + ' ' + (y - 4) + 'l1.2 2.8 2.8 1.2-2.8 1.2-1.2 2.8-1.2-2.8-2.8-1.2 2.8-1.2z" fill="' + W + '"/>').join('');
  const hills = '<path d="M0 150 Q55 126 110 142 T220 132 V170 H0Z" fill="' + W + '" opacity=".55"/>' +
                '<path d="M0 160 Q70 140 140 156 T220 150 V170 H0Z" fill="' + W + '"/>';

  // decorated archa (fir tree)
  function tree(x, y) {
    const tiers = [[0, 34, 26], [20, 44, 30], [42, 56, 34]].map(([dy, w, h], i) =>
      '<path d="M' + x + ' ' + (y + dy) + ' L' + (x + w / 2) + ' ' + (y + dy + h) + ' L' + (x - w / 2) + ' ' + (y + dy + h) + 'Z" fill="' + (i % 2 ? G2 : G1) + '"/>' +
      '<path d="M' + (x - w / 2 + 3) + ' ' + (y + dy + h) + ' Q' + x + ' ' + (y + dy + h - 7) + ' ' + (x + w / 2 - 3) + ' ' + (y + dy + h) + '" fill="none" stroke="' + W + '" stroke-width="3" stroke-linecap="round"/>').join('');
    const balls = [[-8, 22, RED], [9, 28, GOLD], [-12, 48, BLUE], [6, 52, RED], [14, 66, GOLD], [-4, 70, BLUE], [-18, 86, GOLD], [2, 88, RED], [20, 92, BLUE]]
      .map(([dx, dy, c], i) => '<circle class="tw" style="animation-delay:' + (i % 3) * 0.5 + 's" cx="' + (x + dx) + '" cy="' + (y + dy) + '" r="3.4" fill="' + c + '"/>').join('');
    const star = '<path class="spin" style="transform-origin:' + x + 'px ' + (y - 3) + 'px" d="M' + x + ' ' + (y - 12) + ' l3 7 7.5 .6-5.7 4.9 1.8 7.3-6.6-4-6.6 4 1.8-7.3-5.7-4.9 7.5-.6z" fill="' + GOLD + '"/>';
    return '<rect x="' + (x - 5) + '" y="' + (y + 74) + '" width="10" height="12" fill="#7a4a2a"/>' + tiers + balls + star;
  }
  function gift(x, y, w, h, c, rib) {
    return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="2" fill="' + c + '"/>' +
      '<rect x="' + (x + w / 2 - 2.5) + '" y="' + y + '" width="5" height="' + h + '" fill="' + rib + '"/>' +
      '<rect x="' + x + '" y="' + (y + h / 3) + '" width="' + w + '" height="4" fill="' + rib + '"/>' +
      '<path d="M' + (x + w / 2) + ' ' + y + ' q-9 -10 -11 -2 q0 5 11 2 q9 -10 11 -2 q0 5 -11 2" fill="' + rib + '"/>';
  }
  function snowman(x, y) {
    return '<circle cx="' + x + '" cy="' + (y + 44) + '" r="22" fill="' + W + '"/><circle cx="' + x + '" cy="' + (y + 12) + '" r="15" fill="' + W + '"/>' +
      '<rect x="' + (x - 11) + '" y="' + (y - 14) + '" width="22" height="14" rx="2" fill="#3a2418"/><rect x="' + (x - 15) + '" y="' + (y - 2) + '" width="30" height="4" rx="2" fill="#3a2418"/>' +
      '<circle cx="' + (x - 5) + '" cy="' + (y + 9) + '" r="1.8" fill="#3a2418"/><circle cx="' + (x + 5) + '" cy="' + (y + 9) + '" r="1.8" fill="#3a2418"/>' +
      '<path d="M' + x + ' ' + (y + 13) + ' l10 3 -10 2z" fill="#e8822b"/>' +
      '<path d="M' + (x - 15) + ' ' + (y + 24) + ' q15 8 30 0 v6 q-15 8 -30 0z" fill="' + RED + '"/><rect x="' + (x + 6) + '" y="' + (y + 26) + '" width="6" height="16" rx="2" fill="' + RED + '"/>' +
      '<circle cx="' + x + '" cy="' + (y + 40) + '" r="2" fill="#3a2418"/><circle cx="' + x + '" cy="' + (y + 50) + '" r="2" fill="#3a2418"/>' +
      '<path d="M' + (x - 20) + ' ' + (y + 36) + ' l-16 -12 M' + (x + 20) + ' ' + (y + 36) + ' l16 -12" stroke="#7a4a2a" stroke-width="3" stroke-linecap="round"/>';
  }
  function tulip(x, y, c, s) {
    s = s || 1;
    return '<g class="sway" style="transform-origin:' + x + 'px ' + (y + 40 * s) + 'px">' +
      '<path d="M' + x + ' ' + (y + 40 * s) + ' V' + (y + 8 * s) + '" stroke="' + G2 + '" stroke-width="' + 3 * s + '"/>' +
      '<path d="M' + x + ' ' + (y + 30 * s) + ' q-12 -4 -12 -16 q10 4 12 12z" fill="' + G3 + '"/>' +
      '<path d="M' + (x - 9 * s) + ' ' + (y + 2 * s) + ' q0 14 9 14 q9 0 9 -14 l-4.5 5 -4.5 -7 -4.5 7z" fill="' + c + '"/></g>';
  }
  function bird(x, y, s) {
    return '<path class="fly" d="M' + x + ' ' + y + ' q' + 6 * s + ' -' + 6 * s + ' ' + 12 * s + ' 0 q' + 6 * s + ' -' + 6 * s + ' ' + 12 * s + ' 0" fill="none" stroke="#2a1a14" stroke-width="2.2" stroke-linecap="round"/>';
  }
  function blossom(x, y, r, c) {
    let p = '';
    for (let i = 0; i < 5; i++) { const a = i * 72 * Math.PI / 180; p += '<circle cx="' + (x + r * Math.cos(a)).toFixed(1) + '" cy="' + (y + r * Math.sin(a)).toFixed(1) + '" r="' + r + '" fill="' + c + '"/>'; }
    return '<g class="tw">' + p + '<circle cx="' + x + '" cy="' + y + '" r="' + r * 0.6 + '" fill="' + GOLD + '"/></g>';
  }
  function pomegranate(x, y, r) {
    return '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + RED + '"/>' +
      '<path d="M' + (x - 6) + ' ' + (y - r + 2) + ' l-2 -8 5 4 3 -7 3 7 5 -4 -2 8z" fill="#a8201c"/>' +
      '<ellipse cx="' + (x - r * 0.4) + '" cy="' + (y - r * 0.35) + '" rx="' + r * 0.18 + '" ry="' + r * 0.3 + '" fill="#fff" opacity=".45" transform="rotate(30 ' + (x - r * 0.4) + ' ' + (y - r * 0.35) + ')"/>';
  }
  function leaf(x, y, rot, c) {
    return '<path transform="rotate(' + rot + ' ' + x + ' ' + y + ')" d="M' + x + ' ' + y + ' q14 -12 28 0 q-14 12 -28 0z" fill="' + c + '"/>';
  }

  const S = {
    newyear: moon + stars + hills + tree(150, 32) +
      gift(176, 128, 26, 22, BLUE, GOLD) + gift(106, 132, 22, 18, GOLD, RED) + gift(196, 138, 18, 14, RED, W),

    winter: moon + stars + hills + snowman(160, 70) +
      '<path d="M40 150 l14 -26 14 26z" fill="' + G1 + '"/><path d="M45 138 q9 -5 18 0" stroke="' + W + '" stroke-width="3" fill="none"/>',

    navruz:
      '<circle cx="186" cy="34" r="20" fill="' + GOLD + '" opacity=".9"/>' + bird(110, 30, 1.1) + bird(140, 16, .8) +
      // sumalak qozon with steam
      '<path class="steam" d="M140 78 q-8 -12 0 -22 q8 -10 0 -22" fill="none" stroke="' + W + '" stroke-width="3" stroke-linecap="round" opacity=".8"/>' +
      '<path class="steam" style="animation-delay:.8s" d="M158 80 q-8 -12 0 -22 q8 -10 0 -22" fill="none" stroke="' + W + '" stroke-width="3" stroke-linecap="round" opacity=".7"/>' +
      '<ellipse cx="150" cy="92" rx="44" ry="10" fill="#6b3a1e"/>' +
      '<path d="M106 92 q0 46 44 46 q44 0 44 -46z" fill="#2b211c"/><ellipse cx="150" cy="92" rx="46" ry="9" fill="none" stroke="#4a3a30" stroke-width="5"/>' +
      '<path d="M112 106 q-12 0 -12 8 M188 106 q12 0 12 8" stroke="#2b211c" stroke-width="5" fill="none" stroke-linecap="round"/>' +
      '<path d="M98 150 q22 -6 44 0 q30 -8 78 0 V170 H98Z" fill="' + G2 + '"/>' +
      tulip(92, 112, RED) + tulip(206, 116, '#e8822b', .9) + tulip(80, 124, '#e85a8a', .8),

    spring:
      '<path d="M220 6 Q170 20 140 46 Q118 64 92 70" fill="none" stroke="#6b3a1e" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M170 22 Q178 46 168 70" fill="none" stroke="#6b3a1e" stroke-width="4" stroke-linecap="round"/>' +
      '<path d="M140 46 Q128 30 112 28" fill="none" stroke="#6b3a1e" stroke-width="3.5" stroke-linecap="round"/>' +
      blossom(196, 16, 5, '#fff') + blossom(156, 32, 6, '#ffd3de') + blossom(122, 58, 5, '#fff') + blossom(98, 68, 5.5, '#ffd3de') +
      blossom(172, 58, 5, '#fff') + blossom(112, 28, 4.5, '#ffd3de') + blossom(168, 74, 4.5, '#ffd3de') + blossom(136, 52, 4, '#fff') +
      leaf(144, 40, -30, G3) + leaf(108, 64, 20, G3) + leaf(180, 30, 60, G3) +
      bird(120, 104, 1) + bird(150, 120, .75),

    summer:
      '<g class="spin" style="transform-origin:180px 40px">' +
      [0, 45, 90, 135, 180, 225, 270, 315].map((a) => '<rect x="178" y="4" width="4" height="12" rx="2" fill="' + GOLD + '" transform="rotate(' + a + ' 180 40)"/>').join('') + '</g>' +
      '<circle cx="180" cy="40" r="18" fill="' + GOLD + '"/>' +
      // watermelon slice
      '<path d="M96 150 a46 46 0 0 1 92 0z" fill="' + G1 + '"/><path d="M101 150 a41 41 0 0 1 82 0z" fill="#e9f5d8"/><path d="M106 150 a36 36 0 0 1 72 0z" fill="#e8453c"/>' +
      [[124, 134], [142, 126], [160, 134], [134, 142], [152, 142]].map(([x, y]) => '<ellipse cx="' + x + '" cy="' + y + '" rx="2" ry="3.4" fill="#2a1a14"/>').join('') +
      // grapes
      '<path d="M206 92 v-10" stroke="#6b3a1e" stroke-width="3"/>' + leaf(206, 84, -150, G2) +
      [[200, 96], [212, 96], [194, 106], [206, 106], [218, 106], [200, 116], [212, 116], [206, 126]].map(([x, y]) => '<circle cx="' + x + '" cy="' + y + '" r="6" fill="#7b3fa0"/><circle cx="' + (x - 2) + '" cy="' + (y - 2) + '" r="1.6" fill="#fff" opacity=".5"/>').join(''),

    autumn:
      '<path d="M220 10 Q180 22 150 40 Q126 54 104 56" fill="none" stroke="#6b3a1e" stroke-width="6" stroke-linecap="round"/>' +
      '<path d="M170 30 Q172 50 164 66" fill="none" stroke="#6b3a1e" stroke-width="3.5"/><path d="M130 50 Q128 66 120 78" fill="none" stroke="#6b3a1e" stroke-width="3.5"/>' +
      leaf(196, 18, -20, '#e8822b') + leaf(150, 40, 30, GOLD) + leaf(112, 54, -10, '#c8502a') + leaf(180, 30, 70, G3) + leaf(136, 48, 120, '#e8822b') +
      '<g class="sway" style="transform-origin:164px 66px">' + pomegranate(164, 86, 18) + '</g>' +
      '<g class="sway" style="transform-origin:120px 78px;animation-delay:.7s">' + pomegranate(120, 94, 14) + '</g>' +
      '<path d="M90 162 q40 -10 130 -4 V170 H90Z" fill="#c8502a" opacity=".5"/>',

    hayit:
      '<circle cx="176" cy="40" r="22" fill="' + GOLD + '"/><circle cx="186" cy="33" r="19" style="fill:var(--header)"/>' + stars +
      '<path d="M120 0 v34" stroke="' + GOLD + '" stroke-width="2"/>' +
      '<g class="sway" style="transform-origin:120px 0px"><path d="M108 34 h24 l-4 8 h-16z" fill="' + GOLD + '"/>' +
      '<path d="M110 42 h20 q6 22 -10 34 q-16 -12 -10 -34z" fill="#e8822b"/><path d="M116 48 h8 q3 14 -4 20 q-7 -6 -4 -20z" fill="#fff4b8" class="tw"/>' +
      '<path d="M114 76 h12 l-6 10z" fill="' + GOLD + '"/></g>',
  };
  return S;
})();
