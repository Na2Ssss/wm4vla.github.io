// The poster is the first frame. Load the muted loop only when it can play.
(function () {
  const hero = document.getElementById('top');
  const video = document.getElementById('heroVideo');
  const toggle = document.getElementById('heroToggle');
  if (!hero || !video || !toggle) return;

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const saveData = navigator.connection && navigator.connection.saveData;
  let wanted = !reduced.matches && !saveData && !/fig-[a-z]+=/.test(location.hash);
  let visible = !('IntersectionObserver' in window);
  let request = 0;

  function update() {
    hero.dataset.motion = wanted ? 'playing' : 'paused';
    toggle.setAttribute('aria-label', wanted ? 'Pause the cover video' : 'Play the cover video');
  }

  function sync() {
    const current = ++request;
    update();
    if (!wanted || !visible || document.hidden) {
      video.pause();
      return;
    }
    if (!video.hasAttribute('src')) {
      video.muted = true;
      video.src = matchMedia('(max-width: 999px)').matches ? video.dataset.small : video.dataset.large;
    }
    video.play().catch(() => {
      if (current !== request) return;
      wanted = false;
      update();
    });
  }

  toggle.hidden = false;
  toggle.addEventListener('click', () => { wanted = !wanted; sync(); });
  video.addEventListener('error', () => {
    wanted = false;
    update();
    video.removeAttribute('src');
    video.load();
    toggle.hidden = true;
  });
  reduced.addEventListener('change', () => { wanted = !reduced.matches && !saveData; sync(); });
  document.addEventListener('visibilitychange', sync);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    }).observe(video);
  }
  sync();
})();

// 5-Slot Visual Shepard Infinite Horizon Stream for #heroLogoSvg and #navLogoSvg:
// Exact partition-of-unity raised-cosine window (sum of weights === 3.50000000 everywhere),
// zero dead plateau, unbroken crystal stream, and 100% self-similar 5-slot handoff at 120Hz/60Hz.
(function () {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const hero = document.getElementById('top');
  const heroSvg = document.getElementById('heroLogoSvg');
  const navSvg = document.getElementById('navLogoSvg');
  if (!heroSvg && !navSvg) return;

  const S = 40.57 / 56.2;
  const to420 = (pts) => pts.map(([x, y]) => [(x - 511.5) * S + 210, (y - 511.5) * S + 210]);
  const V1 = to420([[255.4, 379.7], [569.7, 476.3], [518.3, 793.6], [255.6, 674.3]]);
  const V2 = to420([[369.5, 300.1], [664.8, 411.5], [653.5, 722.9], [358.2, 611.5]]);
  const V3 = [2, 3, 0, 1].map((i) => [420 - V1[i][0], 420 - V1[i][1]]);
  const mean = (v) => v.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]);
  const M1 = mean(V1), M2 = mean(V2), M3 = mean(V3);
  const STEP = [M3[0] - M2[0], M3[1] - M2[1]];
  const makeExt = (ve, me, sgn) => {
    const cx = me[0] + sgn * 0.92 * STEP[0], cy = me[1] + sgn * 0.92 * STEP[1];
    return ve.map(([x, y]) => [cx + (x - me[0]) * 0.72, cy + (y - me[1]) * 0.72]);
  };

  const UK = [0.0, 1.5, 2.5, 3.5, 5.0];
  const KV = [makeExt(V1, M1, -1), V1, V2, V3, makeExt(V3, M3, 1)];
  const KR = [40.57 * 0.72, 40.57, 44.76, 40.57, 40.57 * 0.72];
  const KC = [[64, 138, 204], [188, 218, 240], [108, 168, 210], [38, 104, 168], [18, 68, 130]];
  const UOV = [0.5, 2.0, 3.0, 4.5];
  const KOV = [[76, 140, 194], [66, 127, 175], [27, 84, 143], [15, 56, 108]];

  function buildNUS(uk, vals) {
    const n = uk.length - 1;
    const slope = (k) => {
      if (k === 0) return (vals[1] - vals[0]) / (uk[1] - uk[0]);
      if (k === n) return (vals[n] - vals[n - 1]) / (uk[n] - uk[n - 1]);
      const h0 = uk[k] - uk[k - 1], h1 = uk[k + 1] - uk[k];
      const s0 = (vals[k] - vals[k - 1]) / h0, s1 = (vals[k + 1] - vals[k]) / h1;
      return (h1 * s0 + h0 * s1) / (h0 + h1);
    };
    const segs = [];
    for (let i = 0; i < n; i++) {
      const h = uk[i + 1] - uk[i], p0 = vals[i], p1 = vals[i + 1];
      const m0 = slope(i) * h, m1 = slope(i + 1) * h;
      segs.push({ u0: uk[i], invH: 1 / h, c: [2 * p0 + m0 - 2 * p1 + m1, -3 * p0 - 2 * m0 + 3 * p1 - m1, m0, p0] });
    }
    return segs;
  }
  function evalNUS(segs, u) {
    const n = segs.length;
    let i = n - 1;
    for (let s = 0; s < n - 1; s++) { if (u < segs[s + 1].u0) { i = s; break; } }
    const seg = segs[i], t = Math.max(0, Math.min(1, (u - seg.u0) * seg.invH)), c = seg.c;
    return ((c[0] * t + c[1]) * t + c[2]) * t + c[3];
  }

  const SX = [0, 1, 2, 3].map((vi) => buildNUS(UK, KV.map((v) => v[vi][0])));
  const SY = [0, 1, 2, 3].map((vi) => buildNUS(UK, KV.map((v) => v[vi][1])));
  const SR = buildNUS(UK, KR);
  const SC = [0, 1, 2].map((ci) => buildNUS(UK, KC.map((c) => c[ci])));
  const SOV = [0, 1, 2].map((ci) => buildNUS(UOV, KOV.map((c) => c[ci])));

  function quadD(v, r) {
    let out = '';
    for (let i = 0; i < 4; i++) {
      const p0 = v[(i + 3) & 3], p1 = v[i], p2 = v[(i + 1) & 3];
      let u1x = p0[0] - p1[0], u1y = p0[1] - p1[1], u2x = p2[0] - p1[0], u2y = p2[1] - p1[1];
      const L1 = Math.hypot(u1x, u1y), L2 = Math.hypot(u2x, u2y);
      u1x /= L1; u1y /= L1; u2x /= L2; u2y /= L2;
      const hth = 0.5 * Math.acos(Math.max(-0.999, Math.min(0.999, u1x * u2x + u1y * u2y)));
      const tanH = Math.tan(hth);
      const d = Math.min(r / tanH, 0.48 * L1, 0.48 * L2), reff = (d * tanH).toFixed(2);
      out += `${i ? ' L' : 'M'} ${(p1[0] + u1x * d).toFixed(2)} ${(p1[1] + u1y * d).toFixed(2)} A ${reff} ${reff} 0 0 1 ${(p1[0] + u2x * d).toFixed(2)} ${(p1[1] + u2y * d).toFixed(2)}`;
    }
    return out + ' Z';
  }
  const rgbHex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, '0')).join('');
  function shepardW(u) {
    if (u <= 0 || u >= 5) return 0;
    if (u < 1.5) { const s = Math.sin(0.5 * Math.PI * (u / 1.5)); return s * s; }
    if (u > 3.5) { const s = Math.sin(0.5 * Math.PI * ((5 - u) / 1.5)); return s * s; }
    return 1;
  }

  const tmpV = [[0, 0], [0, 0], [0, 0], [0, 0]];
  const slotsData = [{}, {}, {}, {}, {}];
  function evalShepard(q) {
    for (let k = 0; k < 5; k++) {
      const u = k + 1 - q;
      for (let vi = 0; vi < 4; vi++) {
        tmpV[vi][0] = evalNUS(SX[vi], u);
        tmpV[vi][1] = evalNUS(SY[vi], u);
      }
      const s = slotsData[k];
      s.d = quadD(tmpV, evalNUS(SR, u));
      s.c = rgbHex(evalNUS(SC[0], u), evalNUS(SC[1], u), evalNUS(SC[2], u));
      s.a = shepardW(u).toFixed(4);
      s.ov = k >= 1 ? rgbHex(evalNUS(SOV[0], u - 0.5), evalNUS(SOV[1], u - 0.5), evalNUS(SOV[2], u - 0.5)) : '';
    }
    return slotsData;
  }

  function bindShepardSvg(svg) {
    if (!svg) return null;
    return [0, 1, 2, 3, 4].map((k) => {
      const g = svg.querySelector(`[data-slot="${k}"]`);
      return {
        clip: svg.querySelector(`[data-clip="${k}"]`),
        g,
        base: g.querySelector('[data-part="base"]'),
        rim: g.querySelector('[data-part="rim"]'),
        gov: g.querySelector('[data-part="gov"]'),
        ov: g.querySelector('[data-part="ov"]'),
        gc2: g.querySelector('[data-part="gc2"]'),
        gc1: g.querySelector('[data-part="gc1"]'),
        core: g.querySelector('[data-part="core"]'),
      };
    });
  }

  function applyShepard(bind, sd) {
    for (let k = 0; k < 5; k++) {
      const b = bind[k], s = sd[k];
      b.clip.setAttribute('d', s.d);
      b.g.setAttribute('opacity', s.a);
      b.base.setAttribute('d', s.d);
      b.base.setAttribute('fill', s.c);
      b.rim.setAttribute('d', s.d);
      if (k >= 1) {
        b.gov.setAttribute('opacity', sd[k - 1].a);
        b.ov.setAttribute('d', s.d);
        b.ov.setAttribute('fill', s.ov);
      }
      if (k >= 2) {
        b.gc2.setAttribute('opacity', sd[k - 2].a);
        b.gc1.setAttribute('opacity', sd[k - 1].a);
        b.core.setAttribute('d', s.d);
      }
    }
  }

  const heroBind = bindShepardSvg(heroSvg);
  const navBind = bindShepardSvg(navSvg);
  let heroVis = true, clock = 0, last = 0;
  if (hero && typeof IntersectionObserver === 'function') {
    new IntersectionObserver(([e]) => { heroVis = e.isIntersecting; }).observe(hero);
  }

  function loop(now) {
    const dt = last ? Math.min(now - last, 64) / 1000 : 0;
    last = now;
    const paused = hero && hero.dataset.motion === 'paused';
    if (!document.hidden && !paused && (navBind || (heroBind && heroVis))) {
      clock += dt;
      // Start at phase 0.5 (exact canonical 3-card focal pose) and flow with constant Shepard angular velocity
      const sd = evalShepard((0.5 + clock * 0.48) % 1);
      if (heroBind && heroVis) applyShepard(heroBind, sd);
      if (navBind) applyShepard(navBind, sd);
    }
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
})();
