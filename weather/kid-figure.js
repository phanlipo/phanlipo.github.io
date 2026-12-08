/* The child figure of the kids mode: one SVG with the clothes of Outfit.pick on top of each other and the weather
   behind it – own drawing (no emoji, no library) – window.KidFigure.svg({ items, sky, ground }).
   items: Outfit.ITEMS ids; sky: 'sun' | 'cloud' | 'rain' | 'snow' | 'storm' | 'night' | 'fog'; ground: 'grass' | 'snow'.
   Decorative (aria-hidden): the list of clothes next to it says the same. Fixed colours (a picture, not UI), they work on
   light and dark cards. viewBox 240 × 300; head at (120, 78), shoulders y 118, hips y 190, legs at x 104 and 136, soles at y 266. */
(function (root) {
  'use strict';
  const SKIN = '#f2c9a0', SKIN_EDGE = '#c99a6d', HAIR = '#7a4a24', LINE = '#3d3a4b';
  const SKY = { sun: '#8fd3ff', cloud: '#bccbd9', rain: '#93a5ba', snow: '#d3dde8', storm: '#5f6b7d', night: '#25335e', fog: '#cdd3da' };
  const GROUND = { grass: '#7cc36a', snow: '#f5f8fc', wet: '#6fa35e' };
  const E = (s, c) => `stroke="${c || LINE}" stroke-width="${s}" stroke-linejoin="round" stroke-linecap="round"`;

  /* ---------- scene ---------- */
  const cloud = (x, y, s, fill) => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 20a12 12 0 0 1 10-12 16 16 0 0 1 30-2 12 12 0 0 1 16 14z" fill="${fill}" ${E(1.5, '#8796a8')}/>`;
  function sun(x, y) {
    let rays = '';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
      rays += `<line x1="${(x + c * 22).toFixed(1)}" y1="${(y + s * 22).toFixed(1)}" x2="${(x + c * 31).toFixed(1)}" y2="${(y + s * 31).toFixed(1)}"/>`;
    }
    return `<g stroke="#f59f00" stroke-width="4" stroke-linecap="round">${rays}</g><circle cx="${x}" cy="${y}" r="17" fill="#ffd43b" stroke="#f59f00" stroke-width="2"/>`;
  }
  const drops = pts => `<g stroke="#2f6fb0" stroke-width="3" stroke-linecap="round">${pts.map(([x, y]) => `<line x1="${x}" y1="${y}" x2="${x - 4}" y2="${y + 10}"/>`).join('')}</g>`;
  const flakes = pts => `<g fill="#ffffff" stroke="#8fa9c4" stroke-width="1">${pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.5"/>`).join('')}</g>`;
  const RAIN_PTS = [[22, 70], [44, 100], [30, 140], [200, 74], [222, 108], [208, 150], [18, 190], [226, 196]];
  function scene(sky, ground) {
    let s = `<rect width="240" height="300" fill="${SKY[sky] || SKY.cloud}"/>`;
    if (sky === 'sun') s += sun(40, 42) + cloud(160, 26, 1, '#ffffff');
    else if (sky === 'night') s += `<path d="M206 22a20 20 0 1 0 12 34 16 16 0 0 1-12-34z" fill="#ffe8a3"/><g fill="#ffe8a3">${[[30, 30], [60, 60], [24, 110], [180, 90], [214, 130]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2"/>`).join('')}</g>`;
    else if (sky === 'fog') s += `<g stroke="#ffffff" stroke-width="6" stroke-linecap="round" opacity=".8"><line x1="10" y1="60" x2="90" y2="60"/><line x1="150" y1="44" x2="230" y2="44"/><line x1="20" y1="150" x2="70" y2="150"/><line x1="176" y1="160" x2="230" y2="160"/></g>`;
    else {
      const dark = sky === 'storm' ? '#8a94a3' : sky === 'rain' ? '#c5ced8' : '#e8edf2';
      s += cloud(4, 14, 1.15, dark) + cloud(150, 8, 1.3, dark);
      if (sky === 'rain' || sky === 'storm') s += drops(RAIN_PTS);
      if (sky === 'snow') s += flakes(RAIN_PTS.concat([[60, 40], [190, 40]]));
      if (sky === 'storm') s += `<path d="M196 50l-12 22h10l-6 18 18-26h-10l8-14z" fill="#ffd43b" stroke="#c99700" stroke-width="1.5" stroke-linejoin="round"/>`;
    }
    const g = GROUND[ground] || GROUND.grass;
    s += `<path d="M0 248q60-10 120-4t120 0v56h-240z" fill="${g}"/>`;
    if (ground === 'snow') s += `<path d="M0 248q60-10 120-4t120 0" fill="none" stroke="#c7d4e2" stroke-width="2"/>`;
    if (ground === 'wet') s += `<ellipse cx="190" cy="278" rx="30" ry="6" fill="#5a8fc0" opacity=".7"/><ellipse cx="44" cy="286" rx="22" ry="5" fill="#5a8fc0" opacity=".7"/>`;
    return s;
  }

  /* ---------- body parts ---------- */
  const ARM_L = [96, 124, 80, 182], ARM_R = [144, 124, 160, 182];
  const limb = ([x1, y1, x2, y2], w, c, edge) =>
    (edge ? `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${edge}" stroke-width="${w + 3}" stroke-linecap="round"/>` : '') +
    `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
  const part = (a, f) => [a[0], a[1], a[0] + (a[2] - a[0]) * f, a[1] + (a[3] - a[1]) * f];
  const arms = (w, c, f = 1, edge = LINE) => limb(part(ARM_L, f), w, c, edge) + limb(part(ARM_R, f), w, c, edge);
  const LEG_L = 104, LEG_R = 136;
  const legs = (y2, w, c, edge = LINE) => limb([LEG_L, 196, LEG_L, y2], w, c, edge) + limb([LEG_R, 196, LEG_R, y2], w, c, edge);
  // both feet: centred under the legs, the toes pointing outwards
  const feet = shoe => `<g transform="translate(${LEG_L} 0) scale(-1 1)">${shoe}</g><g transform="translate(${LEG_R} 0)">${shoe}</g>`;
  const torso = (top, bottom, flare, c) => `<path d="M${96 - 2} ${top}q24-6 52 0l${2 + flare} ${bottom - top}h${-56 - flare * 2 - 4}z" fill="${c}" ${E(2)}/>`;

  function body() {
    return legs(256, 16, SKIN, SKIN_EDGE) + arms(14, SKIN, 1, SKIN_EDGE) +
      `<circle cx="79" cy="188" r="8" fill="${SKIN}" stroke="${SKIN_EDGE}" stroke-width="1.5"/><circle cx="161" cy="188" r="8" fill="${SKIN}" stroke="${SKIN_EDGE}" stroke-width="1.5"/>` +
      `<rect x="112" y="104" width="16" height="16" fill="${SKIN}"/>` + torso(118, 196, 0, SKIN);
  }
  function head(sky) {
    const cold = sky === 'snow';
    return `<circle cx="120" cy="78" r="34" fill="${SKIN}" stroke="${SKIN_EDGE}" stroke-width="2"/>` +
      `<circle cx="86" cy="80" r="6" fill="${SKIN}" stroke="${SKIN_EDGE}" stroke-width="1.5"/><circle cx="154" cy="80" r="6" fill="${SKIN}" stroke="${SKIN_EDGE}" stroke-width="1.5"/>` +
      `<path d="M86 74c-2-26 18-38 36-36 20 1 34 14 32 36-6-10-14-15-22-16 2 5 1 8-2 10-6-7-18-11-30-6-6 3-10 7-14 12z" fill="${HAIR}"/>` +
      `<circle cx="107" cy="80" r="4" fill="${LINE}"/><circle cx="133" cy="80" r="4" fill="${LINE}"/>` +
      `<circle cx="108.5" cy="78.5" r="1.3" fill="#ffffff"/><circle cx="134.5" cy="78.5" r="1.3" fill="#ffffff"/>` +
      `<circle cx="100" cy="92" r="5" fill="${cold ? '#f08a8a' : '#f4a6a0'}" opacity=".7"/><circle cx="140" cy="92" r="5" fill="${cold ? '#f08a8a' : '#f4a6a0'}" opacity=".7"/>` +
      `<path d="M110 96q10 9 20 0" fill="none" ${E(3)}/>`;
  }

  /* ---------- clothes ---------- */
  const C = {
    tshirt: '#e8590c', sweater: '#7048e8', shorts: '#1971c2', trousers: '#364fc7', raintrousers: '#f08c00',
    jacket: '#2b8a3e', raincoat: '#fcc419', winterjacket: '#e03131', snowsuit: '#1c7ed6', beanie: '#c2255c', cap: '#1098ad',
    sunhat: '#f3d9a4', scarf: '#f76707', gloves: '#c2255c', sneakers: '#f1f3f5', rainboots: '#2f9e44', winterboots: '#8a5a2b',
  };
  const D = {
    shorts: () => `<path d="M94 188h52l2 30h-24l-4-12-4 12h-24z" fill="${C.shorts}" ${E(2)}/>`,
    trousers: () => legs(254, 19, C.trousers) + `<path d="M95 186h50l1 18h-52z" fill="${C.trousers}"/>`,
    tshirt: () => arms(18, C.tshirt, 0.42) + torso(116, 198, 2, C.tshirt) + `<path d="M112 116q8 8 16 0" fill="none" ${E(2)}/>`,
    sweater: () => arms(18, C.sweater) + torso(116, 200, 2, C.sweater) +
      `<path d="M112 116q8 8 16 0" fill="none" ${E(2)}/><path d="M92 196h56" ${E(3, '#5235c4')}/>`,
    raintrousers: () => legs(254, 22, C.raintrousers) + `<path d="M98 150h44l4 50h-52z" fill="${C.raintrousers}" ${E(2)}/>` +
      `<path d="M100 150l-2-32M140 150l2-32" ${E(5, C.raintrousers)}/><rect x="112" y="160" width="16" height="12" rx="2" fill="#ffa94d" ${E(1.5)}/>`,
    jacket: () => arms(20, C.jacket) + torso(114, 206, 4, C.jacket) +
      `<path d="M120 116v90" ${E(2)}/><path d="M106 114l14 10 14-10" fill="${C.jacket}" ${E(2)}/><rect x="100" y="170" width="12" height="9" rx="2" fill="#237032"/><rect x="128" y="170" width="12" height="9" rx="2" fill="#237032"/>`,
    raincoat: () => arms(21, C.raincoat) + torso(112, 220, 10, C.raincoat) +
      `<path d="M120 114v106" ${E(2)}/>` + [140, 162, 184, 206].map(y => `<circle cx="127" cy="${y}" r="3" fill="#e67700"/>`).join(''),
    winterjacket: () => arms(24, C.winterjacket) + torso(112, 210, 6, C.winterjacket) +
      `<g ${E(2, '#a61e1e')}><path d="M92 140h56M91 162h58M90 186h60"/></g><path d="M120 114v96" ${E(2)}/>` +
      `<path d="M100 112q20 12 40 0q2 8-4 10q-16 6-32 0q-6-2-4-10z" fill="#f8f0e3" ${E(1.5)}/>`,
    snowsuit: () => legs(252, 25, C.snowsuit) + arms(25, C.snowsuit) + torso(112, 208, 6, C.snowsuit) +
      `<path d="M120 114v94" ${E(2)}/><path d="M92 196h56" ${E(4, '#1864ab')}/>` +
      `<g ${E(2, '#1864ab')}><path d="M92 150h56M100 228h16M124 228h16"/></g>` +
      `<path d="M100 112q20 12 40 0q2 8-4 10q-16 6-32 0q-6-2-4-10z" fill="#e7f5ff" ${E(1.5)}/>`,
    scarf: () => `<path d="M100 108q20 12 40 0l2 12q-22 12-44 0z" fill="${C.scarf}" ${E(2)}/><path d="M128 116l6 40-12 2-2-38z" fill="${C.scarf}" ${E(2)}/>` +
      `<path d="M123 152l12-2M122 146l12-2" ${E(1.5, '#d9480f')}/>`,
    gloves: () => [79, 161].map(x => `<path d="M${x - 9} 182q0-6 9-6t9 6v10q0 8-9 8t-9-8z" fill="${C.gloves}" ${E(2)}/><ellipse cx="${x < 120 ? x + 9 : x - 9}" cy="186" rx="3.5" ry="5" fill="${C.gloves}" ${E(1.5)}/>`).join(''),
    // shoes: drawn for a right foot around the leg (x = 0, sole at y 266, toe to +x), mirrored for the left one
    sneakers: () => feet(`<path d="M-11 266V257Q-11 250-4 250H3Q8 250 10 255Q18 256 18 266Z" fill="${C.sneakers}" ${E(2)}/><path d="M-11 266H18" ${E(3, '#e8590c')}/><path d="M-2 252l3 4M2 251l3 4" ${E(1.5)}/>`),
    sandals: () => feet(`<ellipse cx="3" cy="261" rx="13" ry="5.5" fill="${SKIN}" stroke="${SKIN_EDGE}" stroke-width="1.5"/><path d="M-11 266H17" ${E(3.5, '#8a5a2b')}/><path d="M-4 258l6 5 7-5" fill="none" ${E(2.5, '#8a5a2b')}/>`),
    rainboots: () => feet(`<path d="M-12 232H12V255Q19 257 19 266H-12Z" fill="${C.rainboots}" ${E(2)}/><path d="M-12 239H12" ${E(1.5, '#237032')}/>`),
    winterboots: () => feet(`<path d="M-14 236H14V255Q21 257 21 266H-14Z" fill="${C.winterboots}" ${E(2)}/><rect x="-15" y="230" width="30" height="9" rx="4" fill="#f8f0e3" ${E(1.5)}/>`),
    hood: () => `<path d="M80 86c-4-34 16-54 40-54s44 20 40 54c-2 14-8 22-12 26h-56c-4-4-10-12-12-26z" fill="${C.raincoat}" ${E(2)}/>`,
    hoodRim: () => `<path d="M88 78c0-20 14-32 32-32s32 12 32 32" fill="none" ${E(5, '#f59f00')}/>`,
    beanie: () => `<path d="M85 70c0-24 16-36 35-36s35 12 35 36z" fill="${C.beanie}" ${E(2)}/><rect x="83" y="62" width="74" height="14" rx="6" fill="#e64980" ${E(2)}/>` +
      `<circle cx="120" cy="32" r="8" fill="#fcc2d7" ${E(1.5)}/>`,
    cap: () => `<path d="M87 66c0-22 15-32 33-32s33 10 33 32z" fill="${C.cap}" ${E(2)}/><path d="M148 64q22 0 30 6q-10 6-32 4z" fill="#0b7285" ${E(2)}/><circle cx="120" cy="35" r="3" fill="#0b7285"/>`,
    sunhat: () => `<ellipse cx="120" cy="62" rx="56" ry="11" fill="${C.sunhat}" ${E(2)}/><path d="M92 62c0-22 12-30 28-30s28 8 28 30z" fill="${C.sunhat}" ${E(2)}/>` +
      `<path d="M93 56h54" ${E(5, '#e8590c')}/>`,
    sunglasses: () => `<g fill="#212529" ${E(2)}><rect x="96" y="73" width="20" height="14" rx="6"/><rect x="124" y="73" width="20" height="14" rx="6"/></g><path d="M116 78h8M96 78l-10-2M144 78l10-2" ${E(2.5)}/>`,
    sunscreen: () => `<g transform="translate(196 212) rotate(12)"><rect x="-10" y="-4" width="20" height="34" rx="5" fill="#ffffff" ${E(2)}/><rect x="-5" y="-12" width="10" height="9" rx="2" fill="#f59f00" ${E(2)}/>` +
      `<circle cx="0" cy="13" r="5" fill="#ffd43b" stroke="#f59f00" stroke-width="1.5"/></g>`,
  };

  function svg({ items = [], sky = 'cloud', ground = 'grass' } = {}) {
    const has = id => items.includes(id);
    const hooded = has('raincoat');
    // back to front: scene, hood, body, clothes from the inside out, feet, hands, scarf, head, hats
    const layers = [scene(sky, ground), hooded ? D.hood() : '', body()];
    for (const id of ['shorts', 'trousers', 'tshirt', 'sweater', 'raintrousers', 'jacket', 'raincoat', 'winterjacket', 'snowsuit']) if (has(id)) layers.push(D[id]());
    if (!items.some(id => /boots|sneakers|sandals/.test(id))) layers.push(D.sneakers());
    for (const id of ['sneakers', 'sandals', 'rainboots', 'winterboots', 'gloves', 'scarf']) if (has(id)) layers.push(D[id]());
    layers.push(head(sky));
    if (hooded) layers.push(D.hoodRim());
    else for (const id of ['beanie', 'cap', 'sunhat']) if (has(id)) { layers.push(D[id]()); break; }
    if (has('sunglasses')) layers.push(D.sunglasses());
    if (has('sunscreen')) layers.push(D.sunscreen());
    return `<svg class="kid-figure" viewBox="0 0 240 300" aria-hidden="true" focusable="false">${layers.join('')}</svg>`;
  }
  root.KidFigure = { svg };
})(window);
