// Harness for map-view.spec.mjs and map-controls.spec.mjs: the template page with a canvas, map buttons, a popup and
// the shared map scripts (no tiles: nothing is loaded). Events are recorded in window.__ev.
const ELEMENTS = `<div id="wrap" style="position:relative;width:400px;height:300px">
  <canvas id="cv" tabindex="0" style="display:block;width:400px;height:300px;touch-action:none"></canvas>
  <div class="map-ctl"><button class="btn icon" id="btnIn">+</button><button class="btn icon" id="btnOut">-</button>
    <button class="btn icon" id="btnPop" aria-expanded="false" aria-controls="pop">L</button></div>
  <div class="menu-list map-pop" id="pop" role="group" aria-label="Layers" hidden>
    <button type="button" id="optA" aria-pressed="false">A</button><button type="button" id="optB" aria-pressed="true">B</button></div>
</div>`;

export async function mapPage(page) {
  await page.goto('/template/');
  await page.evaluate(html => document.body.insertAdjacentHTML('afterbegin', html), ELEMENTS);
  for (const src of ['../assets/shared/map-tiles.js', '../assets/shared/map-view.js', '../assets/shared/map-controls.js'])
    await page.addScriptTag({ url: src });
  await page.evaluate(() => {
    const ev = window.__ev = { view: [], tap: [], grab: [], drawn: [] };
    window.view = new MapView.View(document.getElementById('cv'), {
      z: 10, center: { lat: 50, lon: 8 }, minZ: 3, maxZ: 16,
      onView: o => ev.view.push(o.user),
      onTap: (p, o) => ev.tap.push({ lat: p.lat, lon: p.lon, x: o.x, y: o.y }),
      grab: (p, o) => (window.__grabbable && o.x > 300 ? {
        move: q => ev.grab.push('move'), end: (q, moved) => ev.grab.push('end ' + moved), cancel: () => ev.grab.push('cancel'),
      } : null),
      keys: { Enter: v => ev.tap.push('enter') },
    });
  });
}
export const ev = page => page.evaluate(() => window.__ev);

