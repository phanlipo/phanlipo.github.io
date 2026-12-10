/* Fireplace: canvas scene (flames, embers, sparks, logs, lit brick wall) and crackling sound made with Web Audio.
   No DOM besides the canvas it is given; the page (index.html) owns settings, timer and controls.

   FireScene.create(canvas) → scene
     setSize(f)    flame size factor (0.7 small … 1.35 large)
     setSparks(on) sparks fly or not
     setFuel(f)    1 = full fire … 0 = only glowing embers (sleep timer); changes are eased
     flare()       a log was added: flames flare up for a few seconds, a burst of sparks
     fps(), quality()  for the diagnostics
   FireScene.sound() → sound
     start()       create/resume the AudioContext – only right after a tap (browser rule)
     setOn(on), setVolume(0…1), setFuel(f), flare()
     supported(), running()

   Drawing: the canvas is rendered at reduced resolution (soft flames, cheap on phones) and stretched by CSS.
   Flames are many particles drawn with additive blending ('lighter') from pre-rendered glow sprites whose colour
   runs from white-yellow (young, hot) to dark red (old); where they overlap the core turns bright by itself.
   The quality (pixel budget and particle count) drops when frames get slow. */
(function () {
  'use strict';
  const rand = (a, b) => a + Math.random() * (b - a);
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;   // −1 … 1, bell shaped

  // Flame colour over a particle's life (0 = born … 1 = gone)
  const STOPS = [[0, 255, 225, 150], [.12, 255, 190, 70], [.3, 255, 130, 25], [.55, 215, 65, 10], [.8, 120, 25, 6], [1, 40, 8, 3]];
  function lifeColor(t) {
    for (let i = 1; i < STOPS.length; i++) if (t <= STOPS[i][0]) {
      const a = STOPS[i - 1], b = STOPS[i], k = (t - a[0]) / (b[0] - a[0]);
      return [0, 1, 2].map(j => Math.round(a[j + 1] + (b[j + 1] - a[j + 1]) * k));
    }
    return STOPS[STOPS.length - 1].slice(1);
  }
  function makeSprite(rgb, size = 64) {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d'), r = size / 2, gr = g.createRadialGradient(r, r, 0, r, r, r);
    const [R, G, B] = rgb;
    gr.addColorStop(0, `rgba(${R},${G},${B},1)`);
    gr.addColorStop(.35, `rgba(${R},${G},${B},.55)`);
    gr.addColorStop(.7, `rgba(${R},${G},${B},.15)`);
    gr.addColorStop(1, `rgba(${R},${G},${B},0)`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return c;
  }
  const N_SPRITES = 24;
  let sprites = null, sparkSprite = null;
  function initSprites() {
    if (sprites) return;
    sprites = Array.from({ length: N_SPRITES }, (_, i) => makeSprite(lifeColor(i / (N_SPRITES - 1))));
    sparkSprite = makeSprite([255, 200, 90], 16);
  }
  // Smooth random value for flicker: sum of sines with random speeds
  function wobble(n = 4) {
    const w = Array.from({ length: n }, () => [rand(.7, 4.5), rand(0, 6.3), rand(.4, 1)]);
    const sum = w.reduce((s, x) => s + x[2], 0);
    return t => w.reduce((s, [f, p, a]) => s + a * Math.sin(t * f + p), 0) / sum;   // −1 … 1
  }

  function create(canvas) {
    initSprites();
    const ctx = canvas.getContext('2d', { alpha: false });
    let W = 0, H = 0, u = 1, cx = 0, baseY = 0;
    let budget = 420000;                  // pixels of the canvas; lowered when frames are slow
    let maxParticles = 700;
    let size = 1, sparksOn = true, fuelTarget = 1, fuel = 1, flareAmt = 0;
    let bgDark = null, bgLit = null, logsImg = null, glowImg = null, coalsImg = null;
    const flames = [], sparks = [];
    const flick = wobble(5), sway = wobble(3);
    let emitters = [];
    let last = 0, time = 0, spawnAcc = 0, sparkAcc = 0;
    let fpsAvg = 60, slowFrames = 0, fastFrames = 0, quality = 1;

    function off(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }

    /* ---------- Static layers, drawn again on resize ---------- */
    function layout() {
      const r = canvas.getBoundingClientRect();
      const cw = Math.max(1, r.width), ch = Math.max(1, r.height);
      const k = Math.min(1.5, Math.sqrt(budget / (cw * ch)));
      W = Math.max(64, Math.round(cw * k)); H = Math.max(64, Math.round(ch * k));
      canvas.width = W; canvas.height = H;
      u = Math.min(W * .95, H * .8) / 10;          // scene unit: the logs are about 7u wide
      cx = W / 2; baseY = H - Math.max(u * 1.6, H * .14, 64 * k + u * .75);   // logs stay above the bottom bar
      drawWall(); drawLogs(); drawCoals();
      // Flames rise from the top of the log pile, denser in the middle
      emitters = [];
      for (let i = 0; i < 40; i++) {
        const x = gauss() * 2.6;
        emitters.push({ x, y: -1.2 - (1 - Math.abs(x) / 2.6) * .55 + rand(-.15, .15), w: 1 - Math.abs(x) / 3.2 });
      }
    }
    function drawWall() {
      let g;
      [bgDark, g] = off(W, H);
      const [lit, lg] = off(W, H); bgLit = lit;
      // Brick firebox: back wall with rows of bricks, floor (hearth) below
      const bh = u * .55, bw = u * 1.35, floorY = baseY + u * .25;
      for (const [ctx2, light] of [[g, 0], [lg, 1]]) {
        ctx2.fillStyle = light ? '#4a2314' : '#080403';
        ctx2.fillRect(0, 0, W, H);
        let row = 0;
        for (let y = floorY - bh; y > -bh; y -= bh, row++) {
          for (let x = -(row % 2) * bw / 2; x < W; x += bw) {
            const v = ((Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1 + 1) % 1;   // stable per brick
            const L = light ? 22 + v * 12 : 4 + v * 3;
            ctx2.fillStyle = `hsl(${14 + v * 10} ${light ? 55 : 45}% ${L}%)`;
            ctx2.fillRect(x + u * .04, y + u * .04, bw - u * .08, bh - u * .08);
          }
        }
        if (!light) {
          const vg = ctx2.createLinearGradient(0, 0, 0, floorY);
          vg.addColorStop(0, 'rgba(0,0,0,.85)'); vg.addColorStop(.5, 'rgba(0,0,0,.3)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx2.fillStyle = vg; ctx2.fillRect(0, 0, W, floorY);
        }
        // hearth floor
        ctx2.fillStyle = light ? '#4a2a1c' : '#0a0504';
        ctx2.fillRect(0, floorY, W, H - floorY);
        // the lit layer fades out away from the fire
        if (light) {
          ctx2.globalCompositeOperation = 'destination-in';
          const rg = ctx2.createRadialGradient(cx, baseY - u, u * .5, cx, baseY - u, Math.max(W * .6, H * .7, u * 9));
          rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(.25, 'rgba(0,0,0,.6)'); rg.addColorStop(.6, 'rgba(0,0,0,.12)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
          ctx2.fillStyle = rg; ctx2.fillRect(0, 0, W, H);
          ctx2.globalCompositeOperation = 'source-over';
        }
      }
      // soft warm glow around the fire, added on top with 'lighter'
      let gg;
      [glowImg, gg] = off(W, H);
      const rg = gg.createRadialGradient(cx, baseY - u * 1.5, 0, cx, baseY - u * 1.5, Math.max(W, H) * .6);
      rg.addColorStop(0, 'rgba(255,120,30,.3)'); rg.addColorStop(.3, 'rgba(200,70,15,.1)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      gg.fillStyle = rg; gg.fillRect(0, 0, W, H);
    }
    function log(g, x, y, len, rad, ang, end) {
      g.save(); g.translate(x, y); g.rotate(ang);
      const lg = g.createLinearGradient(0, -rad, 0, rad);
      lg.addColorStop(0, '#5a3420'); lg.addColorStop(.45, '#2e1a0f'); lg.addColorStop(1, '#0d0704');
      g.fillStyle = lg;
      g.beginPath(); g.roundRect(-len / 2, -rad, len, rad * 2, rad * .5); g.fill();
      // bark lines
      g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = Math.max(1, rad * .07);
      for (let i = 0; i < 7; i++) {
        const yy = rand(-rad * .8, rad * .8), x0 = rand(-len / 2, len / 4);
        g.beginPath(); g.moveTo(x0, yy); g.lineTo(x0 + rand(len * .15, len * .4), yy + rand(-rad * .15, rad * .15)); g.stroke();
      }
      // cut end with rings
      if (end) {
        const ex = end * (len / 2 - rad * .3);
        g.fillStyle = '#7d5634'; g.beginPath(); g.ellipse(ex, 0, rad * .45, rad * .95, 0, 0, Math.PI * 2); g.fill();
        g.strokeStyle = 'rgba(60,35,18,.8)'; g.lineWidth = Math.max(1, rad * .06);
        for (const f of [.65, .35]) { g.beginPath(); g.ellipse(ex, 0, rad * .45 * f, rad * .95 * f, 0, 0, Math.PI * 2); g.stroke(); }
      }
      g.restore();
    }
    function drawLogs() {
      let g;
      [logsImg, g] = off(W, H);
      const y = baseY;
      log(g, cx, y - u * 1.15, u * 6.6, u * .5, 0, 1);                 // back log
      log(g, cx - u * 1.55, y - u * .55, u * 4.6, u * .55, .2, -1);      // front left, tilted
      log(g, cx + u * 1.55, y - u * .55, u * 4.6, u * .55, -.2, 1);      // front right, tilted
    }
    function drawCoals() {
      let g;
      [coalsImg, g] = off(W, H);
      // glowing ember bed under and between the logs (drawn with 'lighter', its alpha pulses)
      for (let i = 0; i < 90; i++) {
        const x = cx + gauss() * u * 3.4, y = baseY + rand(-u * .6, u * .15), r = rand(u * .15, u * .45);
        const rg = g.createRadialGradient(x, y, 0, x, y, r);
        const hot = Math.random();
        rg.addColorStop(0, hot > .7 ? 'rgba(255,190,80,.9)' : 'rgba(255,110,20,.8)');
        rg.addColorStop(1, 'rgba(120,20,0,0)');
        g.fillStyle = rg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
      }
      // glowing cracks along the logs
      g.strokeStyle = 'rgba(255,120,30,.7)'; g.lineCap = 'round';
      for (let i = 0; i < 26; i++) {
        const x = cx + rand(-3, 3) * u, y = baseY - rand(.3, 1.5) * u;
        g.lineWidth = rand(.03, .08) * u;
        g.beginPath(); g.moveTo(x, y); g.lineTo(x + rand(.2, .7) * u, y + rand(-.08, .08) * u); g.stroke();
      }
    }

    /* ---------- Particles ---------- */
    function spawnFlame(boost) {
      const e = emitters[(Math.random() * emitters.length) | 0];
      const s = size * (.75 + .25 * fuel);
      flames.push({
        x: cx + (e.x + rand(-.25, .25)) * u * (.8 + .2 * size),
        y: baseY + e.y * u,
        vx: rand(-.25, .25) * u,
        vy: -rand(2.6, 5) * u * s * (.45 + .55 * e.w) * (1 + boost * .4),
        r: rand(.32, .7) * u * (.7 + .3 * s) * (.6 + .4 * e.w),
        life: 0,
        max: rand(.45, 1.05) * (.7 + .3 * s) * (1 + boost * .35),
        seed: Math.random() * 100,
      });
    }
    function spawnSpark(burst) {
      const e = emitters[(Math.random() * emitters.length) | 0];
      sparks.push({
        x: cx + e.x * u, y: baseY + e.y * u - u * .4,
        vx: rand(-1, 1) * u * (burst ? 1.6 : .6), vy: -rand(2.5, 6) * u * (burst ? 1.3 : 1),
        life: 0, max: rand(.9, 2.6), seed: Math.random() * 100, r: rand(.07, .16) * u,
      });
    }
    function update(dt) {
      fuel += (fuelTarget - fuel) * Math.min(1, dt * 1.5);
      flareAmt = Math.max(0, flareAmt - dt * .3);
      const boost = flareAmt;
      // flames: spawn rate grows with size, fuel and a fresh log
      const rate = 520 * quality * (.35 + .65 * size) * Math.pow(fuel, 1.3) * (1 + boost * 1.2);
      spawnAcc += rate * dt;
      while (spawnAcc >= 1) { spawnAcc--; if (flames.length < maxParticles * (1 + boost)) spawnFlame(boost); }
      if (sparksOn && fuel > .05) {
        sparkAcc += dt * (1.8 * size * fuel + boost * 6);
        while (sparkAcc >= 1) { sparkAcc--; spawnSpark(false); }
      }
      const wind = sway(time * .5) * u * .35;
      for (let i = flames.length - 1; i >= 0; i--) {
        const p = flames[i];
        p.life += dt / p.max;
        if (p.life >= 1) { flames[i] = flames[flames.length - 1]; flames.pop(); continue; }
        // rising, tongues that sway and pull towards the middle as they climb
        p.vy -= u * 2.4 * dt;
        const lick = Math.sin(time * 5 + p.seed * .2 + (p.x - cx) / u * 1.7 + p.y / u * 1.1) * u * 2.2;
        p.vx += ((cx - p.x) * .7 * p.life + lick + wind) * dt;
        p.vx *= 1 - dt * 1.5;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const p = sparks[i];
        p.life += dt / p.max;
        if (p.life >= 1 || p.y < -10) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
        p.vy += u * .9 * dt;                                       // they slow down …
        p.vy = Math.min(p.vy, -u * .4);                            // … but keep drifting up with the hot air
        p.vx += Math.sin(time * 3 + p.seed) * u * 2 * dt + wind * dt;
        p.x += p.vx * dt; p.y += p.vy * dt;
      }
    }
    function draw() {
      const f = flick(time * 2.2) * .5 + flick(time * 7.3) * .25;     // −.75 … .75
      const light = clamp((.25 + .75 * fuel) * (.82 + .18 * f) * (1 + flareAmt * .35), 0, 1.3);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(bgDark, 0, 0);
      ctx.globalAlpha = clamp(light * .9, 0, 1); ctx.drawImage(bgLit, 0, 0);
      ctx.globalAlpha = 1;
      // embers behind the logs
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = clamp(.45 + .35 * fuel + .15 * f, 0, 1); ctx.drawImage(coalsImg, 0, 0);
      ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
      ctx.drawImage(logsImg, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      // glowing cracks on the logs, then flames
      ctx.globalAlpha = clamp(.35 + .3 * (1 - fuel) + .2 * f, 0, 1); ctx.drawImage(coalsImg, 0, 0);
      for (const p of flames) {
        const t = p.life, idx = Math.min(N_SPRITES - 1, (t * N_SPRITES) | 0);
        const r = p.r * (t < .15 ? .6 + t / .15 * .4 : 1 - (t - .15) * .75);
        ctx.globalAlpha = clamp((1 - t) * (t < .08 ? t / .08 : 1) * .34, 0, 1);
        ctx.drawImage(sprites[idx], p.x - r, p.y - r * 1.6, r * 2, r * 3.2);
      }
      for (const p of sparks) {
        const t = p.life, tw = .6 + .4 * Math.sin(time * 25 + p.seed);
        ctx.globalAlpha = clamp((1 - t) * tw, 0, 1);
        const r = p.r * 3;
        ctx.drawImage(sparkSprite, p.x - r, p.y - r, r * 2, r * 2);
      }
      ctx.globalAlpha = clamp(light * .8, 0, 1); ctx.drawImage(glowImg, 0, 0);
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    }
    // Lower the pixel budget and the particles when the device cannot keep up (and raise them slowly again)
    function adapt(dt) {
      fpsAvg += (1 / Math.max(dt, .001) - fpsAvg) * .05;
      if (fpsAvg < 40) { if (++slowFrames > 90) { slowFrames = 0; fastFrames = 0; setQuality(quality * .8); } }
      else if (fpsAvg > 57) { if (++fastFrames > 600 && quality < 1) { fastFrames = 0; setQuality(Math.min(1, quality * 1.15)); } }
      else { slowFrames = 0; fastFrames = 0; }
    }
    function setQuality(q) {
      quality = clamp(q, .35, 1);
      budget = 420000 * quality; maxParticles = Math.round(700 * quality);
      layout();
    }
    function frame(now) {
      const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60;
      last = now; time += dt;
      if (W) { update(dt); draw(); if (dt < .05) adapt(dt); }
      requestAnimationFrame(frame);
    }
    if ('ResizeObserver' in window) new ResizeObserver(() => layout()).observe(canvas);
    else addEventListener('resize', layout);
    layout();
    requestAnimationFrame(frame);
    return {
      setSize(f) { size = clamp(+f || 1, .5, 1.6); },
      setSparks(on) { sparksOn = !!on; if (!on) sparks.length = 0; },
      setFuel(f) { fuelTarget = clamp(+f, 0, 1); },
      flare() {
        flareAmt = 1;
        if (fuelTarget > 0 && fuel < .3) fuel = .3;
        if (sparksOn) for (let i = 0; i < 40; i++) spawnSpark(true);
      },
      fps: () => Math.round(fpsAvg),
      quality: () => +quality.toFixed(2),
    };
  }

  /* ---------- Sound: low rumble (brown noise) plus random crackles and pops (filtered noise bursts) ----------
     Crackles are scheduled ahead on the audio clock by a timer, so they keep going with the screen off. */
  function sound() {
    const AC = window.AudioContext || window.webkitAudioContext;
    let ac = null, master = null, rumble = null, noise = null, timer = 0, until = 0;
    let on = false, volume = .6, fuel = 1, flare = 0;
    const level = () => (on ? volume : 0) * (.15 + .85 * fuel);
    function apply() {
      if (!ac) return;
      master.gain.setTargetAtTime(level(), ac.currentTime, .4);
      if (on && ac.state === 'suspended') ac.resume().catch(() => {});
    }
    function build() {
      ac = new AC();
      master = ac.createGain(); master.gain.value = 0; master.connect(ac.destination);
      const n = ac.sampleRate * 2;
      noise = ac.createBuffer(1, n, ac.sampleRate);
      const brown = ac.createBuffer(1, n, ac.sampleRate);
      const d = noise.getChannelData(0), b = brown.getChannelData(0);
      let lastB = 0;
      for (let i = 0; i < n; i++) {
        const w = Math.random() * 2 - 1;
        d[i] = w;
        lastB = (lastB + .02 * w) / 1.02; b[i] = lastB * 3.5;
      }
      // fade the ends of the loop so it does not click
      for (let i = 0; i < 2000; i++) { const k = i / 2000; b[i] *= k; b[n - 1 - i] *= k; }
      const src = ac.createBufferSource(); src.buffer = brown; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420;
      rumble = ac.createGain(); rumble.gain.value = .55;
      src.connect(lp); lp.connect(rumble); rumble.connect(master); src.start();
    }
    function crackle(at, loud) {
      const src = ac.createBufferSource(); src.buffer = noise;
      const bp = ac.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = loud ? rand(700, 2200) : rand(1800, 7000); bp.Q.value = rand(.7, 3);
      const g = ac.createGain(), dur = loud ? rand(.04, .1) : rand(.006, .035), peak = loud ? rand(.8, 1.4) : rand(.12, .6);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(peak, at + .001);
      g.gain.exponentialRampToValueAtTime(.001, at + dur);
      src.connect(bp); bp.connect(g); g.connect(master);
      src.start(at, rand(0, 1.8), dur + .02);
    }
    function schedule() {
      if (!ac || !on || ac.state !== 'running') return;
      const now = ac.currentTime;
      if (until < now) until = now + .05;
      const end = now + 1.6;                         // timers run at most once a second in the background
      const rate = (2 + 9 * fuel) * (1 + flare * 2);
      while (until < end) {
        until += -Math.log(1 - Math.random()) / rate;
        if (fuel < .02 && Math.random() > .15) continue;
        const loud = Math.random() < .07;
        crackle(until, loud);
        // crackles often come in short clusters
        if (Math.random() < .3) for (let i = 1, k = (rand(2, 6)) | 0; i < k; i++) crackle(until + i * rand(.015, .05), false);
      }
      flare = Math.max(0, flare - .25);
    }
    return {
      supported: () => !!AC,
      running: () => !!(ac && ac.state === 'running'),
      start() {
        if (!AC) return;
        try {
          if (!ac) build();
          if (ac.state === 'suspended') ac.resume().catch(() => {});
          if (!timer) timer = setInterval(schedule, 250);
          apply();
        } catch (_) { /* no sound – the fire still burns */ }
      },
      setOn(v) { on = !!v; apply(); },
      setVolume(v) { volume = clamp(+v, 0, 1); apply(); },
      setFuel(f) { fuel = clamp(+f, 0, 1); apply(); },
      flare() {
        flare = 1;
        if (ac && on && ac.state === 'running') { const t = ac.currentTime; for (let i = 0; i < 6; i++) crackle(t + rand(0, .6), i < 2); }
      },
    };
  }

  window.FireScene = { create, sound };
})();
