/* Own weather drawings (no emoji, Tabler has no "partly cloudy") – window.WxIcons.svg(name, size).
   Names are Bright Sky's icon names (Forecast.ICONS); unknown names give a plain cloud. The drawings are decorative:
   the text next to them says the same (aria-hidden). Colours read on light and dark cards. */
(function (root) {
  'use strict';
  const SUN = '#f5a524', RAY = '#f59e0b', MOON = '#e9c46a', CLOUD = '#a9b6c6', CLOUD_EDGE = '#6f7f93', DARK = '#6b7787',
    RAIN = '#2f86d6', SNOW = '#8fb8de', BOLT = '#f2b705';
  const cloudPath = (dx = 0, dy = 0, s = 1) =>
    `<path transform="translate(${dx} ${dy}) scale(${s})" d="M18 50h30a10 10 0 0 0 1.5-19.9A14 14 0 0 0 22.6 26 11 11 0 0 0 18 50z"`;
  const cloud = (fill = CLOUD, dx = 0, dy = 0, s = 1) => `${cloudPath(dx, dy, s)} fill="${fill}" stroke="${CLOUD_EDGE}" stroke-width="2" stroke-linejoin="round"/>`;
  function sun(cx, cy, r) {
    let rays = '';
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, c = Math.cos(a), s = Math.sin(a);
      rays += `<line x1="${(cx + c * (r + 4)).toFixed(1)}" y1="${(cy + s * (r + 4)).toFixed(1)}" x2="${(cx + c * (r + 9)).toFixed(1)}" y2="${(cy + s * (r + 9)).toFixed(1)}"/>`;
    }
    return `<g stroke="${RAY}" stroke-width="3.5" stroke-linecap="round">${rays}</g><circle cx="${cx}" cy="${cy}" r="${r}" fill="${SUN}"/>`;
  }
  const moon = (cx, cy, r) => `<path d="M${cx + r * 0.3} ${cy - r}a${r} ${r} 0 1 0 ${r * 0.7} ${r * 1.55}A${r * 0.85} ${r * 0.85} 0 0 1 ${cx + r * 0.3} ${cy - r}z" fill="${MOON}" stroke="#b8902f" stroke-width="1.5" stroke-linejoin="round"/>`;
  const drops = (xs, color = RAIN) => `<g stroke="${color}" stroke-width="3.5" stroke-linecap="round">${xs.map(x => `<line x1="${x}" y1="54" x2="${x - 3}" y2="61"/>`).join('')}</g>`;
  const flakes = xs => `<g fill="${SNOW}" stroke="#5b8fc0" stroke-width="1">${xs.map(x => `<circle cx="${x}" cy="57" r="3.2"/>`).join('')}</g>`;
  const DRAW = {
    'clear-day': () => sun(32, 32, 12),
    'clear-night': () => moon(30, 32, 16),
    'partly-cloudy-day': () => sun(24, 22, 9) + cloud(CLOUD, 4, 6, 0.9),
    'partly-cloudy-night': () => moon(24, 22, 11) + cloud(CLOUD, 4, 6, 0.9),
    cloudy: () => cloud('#c3ccd7', -6, -6, 0.8) + cloud(CLOUD, 4, 2, 0.95),
    fog: () => cloud(CLOUD, 2, -8, 0.95) + `<g stroke="${CLOUD_EDGE}" stroke-width="3.5" stroke-linecap="round"><line x1="10" y1="50" x2="54" y2="50"/><line x1="16" y1="58" x2="48" y2="58"/></g>`,
    wind: () => `<g fill="none" stroke="${CLOUD_EDGE}" stroke-width="4" stroke-linecap="round"><path d="M8 26h30a7 7 0 1 0-7-7"/><path d="M8 38h42a7 7 0 1 1-7 7"/><path d="M8 50h20"/></g>`,
    rain: () => cloud(CLOUD, 2, -10, 0.95) + drops([22, 32, 42]),
    sleet: () => cloud(CLOUD, 2, -10, 0.95) + drops([22, 42]) + flakes([32]),
    snow: () => cloud(CLOUD, 2, -10, 0.95) + flakes([20, 32, 44]),
    hail: () => cloud(DARK, 2, -10, 0.95) + `<g fill="#e6eef7" stroke="#6f7f93" stroke-width="1.5">${[20, 32, 44].map(x => `<circle cx="${x}" cy="57" r="3.6"/>`).join('')}</g>`,
    thunderstorm: () => cloud(DARK, 2, -10, 0.95) + `<path d="M34 40l-8 12h7l-4 11 11-15h-7l5-8z" fill="${BOLT}" stroke="#a67c00" stroke-width="1.2" stroke-linejoin="round"/>`,
  };
  function svg(name, size = 40) {
    const body = (DRAW[name] || DRAW.cloudy)();
    return `<svg class="wx" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" focusable="false">${body}</svg>`;
  }
  root.WxIcons = { svg, names: Object.keys(DRAW) };
})(window);
