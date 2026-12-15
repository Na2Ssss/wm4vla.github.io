// Chapter 2, Part B. Skip-Dynamics DiT.
// One SVG plate drawn from a single coordinate table, so every connector is straight by construction:
//   1) a time axis where the source frame o_{t-h} jumps directly to the forecast at t, the h - 1 frames
//      in between stay empty, and the committed actions a_1..a_h sit in the intervals the jump spans
//   2) the DiT block of the paper: Video Latent -> (Scale & Shift -> Self-Attention -> Scale & Shift ->
//      Cross-Attention -> Scale & Shift -> FFN) x N -> Video Latent, with residual rails, the horizon
//      spine into the three Scale & Shift layers and the action tokens entering Cross-Attention.
// The side panel reads every number from #tab-mixed, #tab-action and #tab-horizon.
(function () {
  const { $, $$, el, svg, row, pin, onVisible, reduced, clamp, easeOutExpo, tween, enhanceSeg } = window.WM;
  const root = $('#dit');
  if (!root) return;

  const D = 6;

  /* ---------- Coordinate tables. Two fixed layouts keep type legible on every screen. ---------- */
  const LAYOUT = {
    wide: {
      W: 680, x0: 52, pitch: 96, fw: 84, fh: 60, arcY: 62, arcBase: 18, arcK: 5, axisGap: 18, tickDy: 24, mathDy: 43, stripH: 198, gap: 22,
      colX: 40, colW: 276, rail: 58, opX: 80, opW: 216, spine: 344, cX: 396, cW: 240,
      tok: 14, tokGap: 6, encH: 38, chipY: 112, chipH: 32, chipTwo: false, slotH: 30, slotGap: 6, capW: 34, capH: 17, ah: 6.5,
      fs: { tick: 10.5, math: 13.5, arc: 12.5, op: 13, ss: 11, enc: 13, f: 12.5, lat: 12, slot: 13, pad: 8, bit: 9.5, chip: 12, cap: 11.5, capA: 11.5, rep: 10.5 },
      blockTag: 'DiT Block ×N',
    },
    narrow: {
      W: 340, x0: 29, pitch: 47, fw: 42, fh: 30, arcY: 50, arcBase: 14, arcK: 3.4, axisGap: 14, tickDy: 19, mathDy: 35, stripH: 142, gap: 18,
      colX: 6, colW: 160, rail: 17, opX: 30, opW: 126, spine: 181, cX: 198, cW: 136,
      tok: 11, tokGap: 4, encH: 34, chipY: 108, chipH: 40, chipTwo: true, slotH: 26, slotGap: 2, capW: 21, capH: 13, ah: 5.5,
      fs: { tick: 8.5, math: 11, arc: 10.5, op: 11, ss: 9.5, enc: 11, f: 10, lat: 10.5, slot: 10.5, pad: 6.5, bit: 8, chip: 10, cap: 9.5, capA: 9, rep: 9 },
      blockTag: '×N',
    },
  };
  // Vertical rhythm of the block, shared by both layouts and measured from the top of the block area.
  const SUB = [50, 158, 266];                // residual branch of each sublayer
  const SS_T = 10, SS_H = 22, OP_T = 40, OP_H = 34, PLUS = 90;
  const BLOCK_TOP = 40, BLOCK_BOT = 377, OUT_Y = 408, BLOCK_H = 422;
  const OPS = ['Self-Attention', 'Cross-Attention', 'FFN'];

  /* ---------- SVG helpers ---------- */
  const add = (p, tag, attrs) => { const n = svg(tag, attrs); p.appendChild(n); return n; };
  function text(p, x, y, str, cls, fs, anchor) {
    const t = add(p, 'text', { x, y, class: cls, 'font-size': fs, 'text-anchor': anchor || 'middle' });
    t.textContent = str;
    return t;
  }
  // Math typesetting inside SVG text. "_x" or "_{..}" sets a subscript, "~" overlines the next
  // character and backticks switch to upright mono.
  function setMath(t, spec, fs) {
    while (t.firstChild) t.removeChild(t.firstChild);
    let i = 0, shifted = false, roman = false;
    const push = (s, sub, over) => {
      const sp = svg('tspan', {});
      const want = !!sub;
      if (want !== shifted) { sp.setAttribute('dy', ((want ? 0.26 : -0.26) * fs).toFixed(2)); shifted = want; }
      if (sub) sp.setAttribute('font-size', (fs * 0.7).toFixed(2));
      const cls = (roman ? 'dit-rm' : '') + (over ? ' dit-ov' : '');
      if (cls.trim()) sp.setAttribute('class', cls.trim());
      sp.textContent = s;
      t.appendChild(sp);
    };
    let buf = '';
    const flush = () => { if (buf) { push(buf, false, false); buf = ''; } };
    while (i < spec.length) {
      const c = spec[i];
      if (c === '`') { flush(); roman = !roman; i++; }
      else if (c === '_') {
        flush();
        if (spec[i + 1] === '{') { const j = spec.indexOf('}', i); push(spec.slice(i + 2, j), true, false); i = j + 1; }
        else { push(spec[i + 1], true, false); i += 2; }
      } else if (c === '~') { flush(); push(spec[i + 1], false, true); i += 2; }
      else { buf += c; i++; }
    }
    flush();
    if (shifted) push('​', false, false);
  }
  function math(p, x, y, spec, fs, anchor, cls) {
    const t = add(p, 'text', { x, y, class: 'dit-m' + (cls ? ' ' + cls : ''), 'font-size': fs, 'text-anchor': anchor || 'middle' });
    setMath(t, spec, fs);
    return t;
  }
  function arrow(p, x, y, dir, cls, s) {
    const w = s * 0.56;
    const d = dir === 'down' ? `M${x} ${y}l${-w} ${-s}h${2 * w}z`
      : dir === 'up' ? `M${x} ${y}l${-w} ${s}h${2 * w}z`
        : dir === 'left' ? `M${x} ${y}l${s} ${-w}v${2 * w}z`
          : `M${x} ${y}l${-s} ${-w}v${2 * w}z`;
    return add(p, 'path', { d, class: 'dit-ah ' + cls });
  }

  /* ---------- State ---------- */
  const plate = $('#ditPlate', root), svgEl = $('#ditSvg', root);
  const segEl = $('#ditH', root), btns = $$('#ditH [data-h]', root);
  const seg = enhanceSeg(segEl, () => btns.find((b) => b.getAttribute('aria-pressed') === 'true'));
  let h = 3, hf = 3, mode = '', L = null, R = null;
  let cancelH = null, cancelNum = null, pulseTimers = [], pulseCancels = [];

  /* ---------- Build the plate for the active layout ---------- */
  function build() {
    while (svgEl.firstChild) svgEl.removeChild(svgEl.firstChild);
    const F = L.fs, W = L.W;
    const fTop = L.arcY + 4, axisY = fTop + L.fh + L.axisGap, tickY = axisY + L.tickDy, mathY = axisY + L.mathDy;
    const Y0 = L.stripH + L.gap, H = Y0 + BLOCK_H;
    const tx = (k) => L.x0 + L.pitch * k;          // tick k = 0..6 stands for step t - 6 + k
    svgEl.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svgEl.dataset.layout = mode;

    const defs = add(svgEl, 'defs', {});
    const clip = (id, x, y, w, hh, r) => { const c = add(defs, 'clipPath', { id }); add(c, 'rect', { x, y, width: w, height: hh, rx: r }); };
    const fr = L.fw > 60 ? 6 : 4;
    clip('ditClipS', -L.fw / 2, fTop, L.fw, L.fh, fr);
    clip('ditClipT', tx(6) - L.fw / 2, fTop, L.fw, L.fh, fr);

    /* --- 1. Time axis --- */
    const gStrip = add(svgEl, 'g', { class: 'dit-strip' });
    add(gStrip, 'line', { x1: tx(0) - L.pitch * 0.32, y1: axisY, x2: tx(6) + L.pitch * 0.2, y2: axisY, class: 'dit-axis' });
    const ghosts = [], ticks = [], tickLbl = [], caps = [];
    for (let k = 0; k <= 6; k++) {
      ticks.push(add(gStrip, 'circle', { cx: tx(k), cy: axisY, r: L.fw > 60 ? 2.4 : 2, class: 'dit-tick' }));
      tickLbl.push(text(gStrip, tx(k), tickY, k === 6 ? 't' : `t−${6 - k}`, 'dit-mono dit-tick-l', F.tick));
      if (k >= 1 && k <= 5) {
        const gw = L.fw * 0.86, gh = L.fh * 0.86;
        ghosts[k] = add(gStrip, 'rect', { x: tx(k) - gw / 2, y: fTop + (L.fh - gh) / 2, width: gw, height: gh, rx: fr, class: 'dit-ghost' });
      }
    }
    for (let i = 0; i < 6; i++) {
      const g = add(gStrip, 'g', { class: 'dit-cap' });
      g.style.transformOrigin = `${tx(i) + L.pitch / 2}px ${axisY}px`;
      add(g, 'rect', { x: tx(i) + L.pitch / 2 - L.capW / 2, y: axisY - L.capH / 2, width: L.capW, height: L.capH, rx: L.capH / 2 });
      const t = math(g, tx(i) + L.pitch / 2, axisY + F.capA * 0.31, 'a_1', F.capA);
      caps.push({ g, t });
    }
    // Forecast plane at t.
    const gT = add(gStrip, 'g', { class: 'dit-tgt' });
    add(gT, 'rect', { x: tx(6) - L.fw / 2 - 3.5, y: fTop - 3.5, width: L.fw + 7, height: L.fh + 7, rx: fr + 3.5, class: 'dit-tgt-halo' });
    window.WM.horizonClip.thumbnail(gT, 'tgt', tx(6) - L.fw / 2, fTop, L.fw, L.fh, 'ditClipT');
    add(gT, 'rect', { x: tx(6) - L.fw / 2, y: fTop, width: L.fw, height: L.fh, rx: fr, class: 'dit-tgt-edge' });
    add(gT, 'rect', { x: tx(6) - L.fw / 2, y: fTop, width: L.fw, height: L.fh, rx: fr, class: 'dit-tgt-flash' });
    math(gStrip, tx(6), mathY, 'ô_t', F.math, 'middle', 'is-blue');
    // Source plane at t - h. The group glides along the axis.
    const gS = add(gStrip, 'g', { class: 'dit-src' });
    window.WM.horizonClip.thumbnail(gS, 'src', -L.fw / 2, fTop, L.fw, L.fh, 'ditClipS');
    add(gS, 'rect', { x: -L.fw / 2, y: fTop, width: L.fw, height: L.fh, rx: fr, class: 'dit-src-edge' });
    math(gS, 0, mathY, 'o_{t−h}', F.math);
    // The jump.
    const arc = add(gStrip, 'path', { class: 'dit-arc' });
    const arcPulse = add(gStrip, 'path', { class: 'dit-pulse is-blue', pathLength: 1 });
    const arcHead = arrow(gStrip, tx(6), fTop - 0.5, 'down', 'is-blue', L.ah);
    const arcLbl = math(gStrip, 0, 0, 'h` = 3`', F.arc, 'middle', 'dit-arc-l');
    // Click a step to place the source there.
    for (let k = 0; k <= 5; k++) {
      const hit = add(gStrip, 'rect', { x: tx(k) - L.pitch / 2, y: fTop - 4, width: L.pitch, height: mathY - fTop + 12, class: 'dit-hit' });
      hit.addEventListener('click', () => select(6 - k));
    }

    /* --- 2. DiT block --- */
    const gB = add(svgEl, 'g', { class: 'dit-block', transform: `translate(0 ${Y0})` });
    const gUnder = add(gB, 'g', {}), gLines = add(gB, 'g', {}), gPulse = add(gB, 'g', { class: 'dit-pulses' }), gBox = add(gB, 'g', {});
    const cx = L.opX + L.opW / 2, opR = L.opX + L.opW;
    const eCx = L.cX + L.cW / 2;
    const ssCy = SUB.map((y) => y + SS_T + SS_H / 2), opCy = SUB.map((y) => y + OP_T + OP_H / 2), plusY = SUB.map((y) => y + PLUS);
    const yCa = opCy[1];

    add(gUnder, 'rect', { x: L.colX, y: BLOCK_TOP, width: L.colW, height: BLOCK_BOT - BLOCK_TOP, rx: L.colW > 200 ? 20 : 15, class: 'dit-shell' });
    text(gUnder, L.colX + L.colW - (L.colW > 200 ? 16 : 9), BLOCK_TOP + (L.colW > 200 ? 16.5 : 14.5), L.blockTag, 'dit-lbl dit-rep', F.rep, 'end');

    // Trunk and residual rails.
    add(gLines, 'line', { x1: cx, y1: 9 + L.tok / 2 + 4, x2: cx, y2: OUT_Y - L.tok / 2 - 5 - L.ah, class: 'dit-trunk' });
    arrow(gLines, cx, BLOCK_TOP, 'down', 'is-ink', L.ah);
    arrow(gLines, cx, OUT_Y - L.tok / 2 - 4, 'down', 'is-ink', L.ah);
    const rr = L.colW > 200 ? 9 : 7;
    SUB.forEach((ys, i) => {
      add(gLines, 'path', { d: `M${cx} ${ys}H${L.rail + rr}Q${L.rail} ${ys} ${L.rail} ${ys + rr}V${plusY[i] - rr}Q${L.rail} ${plusY[i]} ${L.rail + rr} ${plusY[i]}H${cx - 7 - L.ah}`, class: 'dit-rail' });
      arrow(gLines, cx - 7, plusY[i], 'right', 'is-rail', L.ah);
      add(gLines, 'circle', { cx, cy: ys, r: 2.2, class: 'dit-node' });
    });

    // Horizon spine: one straight run into the first Scale & Shift and two orthogonal taps.
    add(gLines, 'line', { x1: L.cX, y1: ssCy[0], x2: opR + L.ah, y2: ssCy[0], class: 'dit-hline' });
    add(gLines, 'line', { x1: L.spine, y1: ssCy[0], x2: L.spine, y2: ssCy[2], class: 'dit-hline' });
    [1, 2].forEach((i) => add(gLines, 'line', { x1: L.spine, y1: ssCy[i], x2: opR + L.ah, y2: ssCy[i], class: 'dit-hline' }));
    ssCy.forEach((y) => arrow(gLines, opR + 1, y, 'left', 'is-steel', L.ah));
    add(gLines, 'circle', { cx: L.spine, cy: ssCy[0], r: 2.4, class: 'dit-hnode' });
    add(gLines, 'circle', { cx: L.spine, cy: ssCy[1], r: 2.4, class: 'dit-hnode' });
    const chipTop = L.chipY, encBot = ssCy[0] + L.encH / 2;
    add(gLines, 'line', { x1: eCx, y1: chipTop, x2: eCx, y2: encBot + L.ah, class: 'dit-hline' });
    arrow(gLines, eCx, encBot + 1, 'up', 'is-steel', L.ah);

    // Action tokens: a single straight horizontal line into Cross-Attention. It bridges the spine.
    const slotTop = 262, aEncBot = yCa + L.encH / 2;
    add(gLines, 'line', { x1: L.spine - 5, y1: yCa, x2: L.spine + 5, y2: yCa, class: 'dit-bridge' });
    add(gLines, 'line', { x1: L.cX, y1: yCa, x2: opR + L.ah, y2: yCa, class: 'dit-aline' });
    arrow(gLines, opR + 1, yCa, 'left', 'is-stone', L.ah);
    add(gLines, 'line', { x1: eCx, y1: slotTop - 4, x2: eCx, y2: aEncBot + L.ah, class: 'dit-aline' });
    arrow(gLines, eCx, aEncBot + 1, 'up', 'is-stone', L.ah);
    if (L.cX - L.spine > 40) math(gLines, (L.spine + L.cX) / 2 + 2, yCa - 6, 'C_{t,h}', F.f * 0.94, 'middle', 'is-stone');

    // Pulse traces. They run under the boxes so light appears to pass through each stage.
    const pTrunk = add(gPulse, 'path', { d: `M${cx} 16V${OUT_Y - 8}`, class: 'dit-pulse is-ink', pathLength: 1 });
    const pHor = ssCy.map((y) => add(gPulse, 'path', { d: `M${eCx} ${chipTop}V${ssCy[0]}H${L.spine}V${y}H${opR + 2}`, class: 'dit-pulse is-blue', pathLength: 1 }));
    const pAct = add(gPulse, 'path', { d: `M${eCx} ${slotTop}V${yCa}H${opR + 2}`, class: 'dit-pulse is-stone', pathLength: 1 });

    // Video latents.
    const toks = (y, cls) => {
      const total = 4 * L.tok + 3 * L.tokGap, g = add(gBox, 'g', { class: 'dit-toks ' + cls });
      for (let i = 0; i < 4; i++) add(g, 'rect', { x: cx - total / 2 + i * (L.tok + L.tokGap), y: y - L.tok / 2, width: L.tok, height: L.tok, rx: L.tok * 0.27 });
      text(g, cx + total / 2 + (L.colW > 200 ? 12 : 8), y + F.lat * 0.35, 'Video Latent', 'dit-lbl', F.lat, 'start');
      return g;
    };
    toks(9, 'is-in');
    const tokOut = toks(OUT_Y, 'is-out');

    // Layers.
    const ssEls = [], opEls = [];
    SUB.forEach((ys, i) => {
      const s = add(gBox, 'g', { class: 'dit-ss' });
      add(s, 'rect', { x: L.opX, y: ys + SS_T, width: L.opW, height: SS_H, rx: SS_H / 2 });
      text(s, cx, ssCy[i] + F.ss * 0.35, 'Scale & Shift', 'dit-ss-t', F.ss);
      ssEls.push(s);
      const o = add(gBox, 'g', { class: 'dit-op' + (i === 1 ? ' is-ca' : '') });
      add(o, 'rect', { x: L.opX, y: ys + OP_T, width: L.opW, height: OP_H, rx: 9 });
      text(o, cx, opCy[i] + F.op * 0.35, OPS[i], 'dit-op-t', F.op);
      opEls.push(o);
      const p = add(gBox, 'g', { class: 'dit-plus' });
      add(p, 'circle', { cx, cy: plusY[i], r: 7 });
      add(p, 'path', { d: `M${cx - 3.4} ${plusY[i]}h6.8M${cx} ${plusY[i] - 3.4}v6.8` });
    });

    // Horizon branch.
    const gHe = add(gBox, 'g', { class: 'dit-enc is-hor' });
    add(gHe, 'rect', { x: L.cX, y: ssCy[0] - L.encH / 2, width: L.cW, height: L.encH, rx: 10 });
    text(gHe, eCx, ssCy[0] + F.enc * 0.35, 'Horizon Encoder', 'dit-enc-t', F.enc);
    const gHc = add(gBox, 'g', { class: 'dit-chip' });
    add(gHc, 'rect', { x: L.cX, y: chipTop, width: L.cW, height: L.chipH, rx: L.chipTwo ? 10 : L.chipH / 2 });
    let hTxt, hbTxt;
    if (L.chipTwo) {
      hTxt = math(gHc, eCx, chipTop + 16, '`Horizon `h` = 3`', F.chip);
      hbTxt = math(gHc, eCx, chipTop + 31.5, '~h` = `(h − 1)/5` = 0.4`', F.chip);
    } else {
      hTxt = math(gHc, L.cX + 16, chipTop + L.chipH / 2 + F.chip * 0.35, '`Horizon `h` = 3`', F.chip, 'start');
      hbTxt = math(gHc, L.cX + L.cW - 16, chipTop + L.chipH / 2 + F.chip * 0.35, '~h` = `(h − 1)/5` = 0.4`', F.chip, 'end');
    }

    // Action branch.
    const gAe = add(gBox, 'g', { class: 'dit-enc is-act' });
    add(gAe, 'rect', { x: L.cX, y: yCa - L.encH / 2, width: L.cW, height: L.encH, rx: 10 });
    text(gAe, eCx, yCa + F.enc * 0.35, 'Action Encoder', 'dit-enc-t', F.enc);
    const sw = (L.cW - 5 * L.slotGap) / 6, slots = [];
    for (let j = 0; j < D; j++) {
      const x = L.cX + j * (sw + L.slotGap);
      const g = add(gBox, 'g', { class: 'dit-slot', role: 'button', tabindex: 0, 'aria-label': `Set the forecast horizon to ${j + 1}` });
      add(g, 'rect', { x, y: slotTop, width: sw, height: L.slotH, rx: sw > 30 ? 7 : 5 });
      const t = math(g, x + sw / 2, slotTop + L.slotH / 2 + F.slot * 0.33, 'a_1', F.slot);
      const pad = text(g, x + sw / 2, slotTop + L.slotH / 2 + F.pad * 0.36, 'PAD', 'dit-mono dit-pad', F.pad);
      const bit = text(gBox, x + sw / 2, slotTop + L.slotH + (L.chipTwo ? 11.5 : 13), '1', 'dit-mono dit-bit', F.bit);
      g.addEventListener('click', () => select(j + 1));
      g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); select(j + 1); } });
      slots.push({ g, t, pad, bit, j });
    }
    math(gBox, eCx, slotTop + L.slotH + (L.chipTwo ? 29 : 33), '`Masked Action `M_{t,h}', F.cap, 'middle', 'dit-cap-l');

    R = { tx, fTop, axisY, gS, arc, arcPulse, arcHead, arcLbl, ghosts, ticks, tickLbl, caps, slots, hTxt, hbTxt, ssEls, opEls, tokOut, gT, pTrunk, pHor, pAct, F };
    apply();
    paint(hf);
  }

  /* ---------- Continuous part: the source glides and the arc stretches with it ---------- */
  function paint(v) {
    if (!R) return;
    const xs = R.tx(6 - v), xt = R.tx(6), y = L.arcY, c = L.arcBase + L.arcK * v;
    R.gS.setAttribute('transform', `translate(${xs.toFixed(2)} 0)`);
    const d = `M${xs.toFixed(2)} ${y}C${xs.toFixed(2)} ${(y - c).toFixed(2)} ${xt} ${(y - c).toFixed(2)} ${xt} ${y - 3}`;
    R.arc.setAttribute('d', d);
    R.arcPulse.setAttribute('d', d);
    const half = L.fs.arc * 2.1, mid = clamp((xs + xt) / 2, half + 2, L.W - half - 2);
    R.arcLbl.setAttribute('x', mid.toFixed(2));
    R.arcLbl.setAttribute('y', (y - 0.75 * c - 6).toFixed(2));
  }

  /* ---------- Discrete part ---------- */
  function apply() {
    if (!R) return;
    const s = 6 - h;                                // tick index of the source
    R.ghosts.forEach((g, k) => { if (g) g.classList.toggle('on', k > s && k < 6); });
    R.ticks.forEach((t, k) => t.classList.toggle('on', k >= s));
    R.tickLbl.forEach((t, k) => { t.classList.toggle('on', k >= s); t.classList.toggle('is-end', k === s || k === 6); });
    R.caps.forEach((c, i) => {
      const on = i >= s;
      c.g.classList.toggle('on', on);
      if (on) setMath(c.t, `a_${i - s + 1}`, R.F.capA);
    });
    R.slots.forEach((sl) => {
      const on = sl.j < h;
      sl.g.classList.toggle('on', on);
      sl.g.setAttribute('aria-pressed', String(sl.j + 1 === h));
      if (on) setMath(sl.t, `a_${sl.j + 1}`, R.F.slot);
      sl.bit.textContent = on ? '1' : '0';
      sl.bit.classList.toggle('on', on);
    });
    setMath(R.arcLbl, `h\` = ${h}\``, R.F.arc);
    setMath(R.hTxt, `\`Horizon \`h\` = ${h}\``, R.F.chip);
    setMath(R.hbTxt, `~h\` = \`(h − 1)/5\` = ${((h - 1) / (D - 1)).toFixed(1)}\``, R.F.chip);
  }

  /* ---------- Light pulse: the jump, then both conditions, then the latent through the block ---------- */
  function sweep(path, dur, delay, len) {
    const n = len || 0.22;
    path.setAttribute('stroke-dasharray', `${n} ${1 + n * 2}`);
    pulseTimers.push(setTimeout(() => {
      path.classList.add('go');
      const stop = tween(dur, (u) => {
        const k = u * u * (3 - 2 * u);
        path.setAttribute('stroke-dashoffset', (n - (1 + n) * k).toFixed(4));
        path.style.opacity = Math.min(1, Math.sin(Math.PI * u) * 1.6).toFixed(3);
      }, () => path.classList.remove('go'));
      pulseCancels.push(stop);
    }, delay));
  }
  function lit(node, delay, hold) {
    pulseTimers.push(setTimeout(() => {
      node.classList.add('lit');
      pulseTimers.push(setTimeout(() => node.classList.remove('lit'), hold || 620));
    }, delay));
  }
  function stopPulse() {
    pulseTimers.forEach(clearTimeout); pulseTimers = [];
    pulseCancels.forEach((c) => c()); pulseCancels = [];
    if (R) $$('.dit-pulse', svgEl).forEach((p) => { p.classList.remove('go'); p.style.opacity = 0; });
    $$('.lit', svgEl).forEach((n) => n.classList.remove('lit'));
  }
  function pulse() {
    if (reduced || !R || document.hidden) return;
    stopPulse();
    sweep(R.arcPulse, 820, 0, 0.26);
    lit(R.gT, 700, 700);
    R.pHor.forEach((p, i) => { sweep(p, 900, 420, 0.2); lit(R.ssEls[i], 1150 + i * 70); });
    sweep(R.pAct, 900, 420, 0.24);
    lit(R.opEls[1], 1180);
    sweep(R.pTrunk, 1250, 1150, 0.16);
    lit(R.tokOut, 2250, 700);
  }

  /* ---------- Side panel: verbatim readouts and three 6-horizon profiles ---------- */
  const at = (t, k) => row(t, `0|h=${k}`);
  const sections = $$('.dit-ab', root);
  const all = [];
  sections.forEach((s) => { for (let k = 1; k <= D; k++) { const r = at(s.dataset.t, k); if (r) all.push(r.num[0], r.num[1]); } });
  const yLo = all.length ? Math.floor(Math.min.apply(null, all)) : 0, yHi = all.length ? Math.ceil(Math.max.apply(null, all)) : 1;
  const PW = 360, PH = 60, px = (k) => 30 + (k - 1) * 60, py = (v) => 8 + (yHi - v) / (yHi - yLo) * (PH - 16);
  const profs = sections.map((s) => {
    const id = s.dataset.t, data = [];
    for (let k = 1; k <= D; k++) data.push(at(id, k));
    const heads = $$(`#${id} thead tr:nth-child(2) th`).map((th) => th.textContent.trim());
    const names = [heads[0] || 'Ours', heads[1] || 'Ablated'];
    const holder = $('.dit-prof', s);
    const g = svg('svg', { viewBox: `0 0 ${PW} ${PH}`, class: 'dit-prof-svg', 'aria-hidden': 'true' });
    holder.appendChild(g);
    const line = (i) => data.map((r, k) => `${k ? 'L' : 'M'}${px(k + 1)} ${py(r.num[i]).toFixed(2)}`).join('');
    add(g, 'line', { x1: 22, y1: PH - 4, x2: PW - 22, y2: PH - 4, class: 'dit-prof-base' });
    text(g, 2, py(yHi) + 3.2, String(yHi), 'dit-mono dit-prof-y', 9, 'start');
    text(g, 2, py(yLo) + 3.2, String(yLo), 'dit-mono dit-prof-y', 9, 'start');
    add(g, 'path', { d: line(0) + data.slice().reverse().map((r, k) => `L${px(D - k)} ${py(r.num[1]).toFixed(2)}`).join('') + 'Z', class: 'dit-prof-gap' });
    const mark = add(g, 'line', { class: 'dit-prof-mark' });
    add(g, 'path', { d: line(1), class: 'dit-prof-b' });
    add(g, 'path', { d: line(0), class: 'dit-prof-a' });
    const dotsB = data.map((r, k) => add(g, 'circle', { cx: px(k + 1), cy: py(r.num[1]), r: 2.6, class: 'dit-prof-db' }));
    const dotsA = data.map((r, k) => add(g, 'circle', { cx: px(k + 1), cy: py(r.num[0]), r: 3, class: 'dit-prof-da' }));
    const xs = el('div', { class: 'dit-prof-x', role: 'group', 'aria-label': 'Forecast horizon' });
    const tip = el('div', { class: 'dit-tip', 'aria-hidden': 'true' });
    const cols = data.map((r, k) => {
      const b = el('button', { type: 'button', 'aria-label': `Horizon ${k + 1}. ${names[0]} ${r.text[0]} dB. ${names[1]} ${r.text[1]} dB.` }, `<span>${k + 1}</span>`);
      const show = () => {
        tip.innerHTML = `<i>h = ${k + 1}</i><b>${r.text[0]}</b><span>${r.text[1]}</span><em>+${(r.num[0] - r.num[1]).toFixed(2)} dB</em>`;
        tip.style.left = `${(k + 0.5) / D * 100}%`;
        tip.dataset.edge = k === 0 ? 'l' : k === D - 1 ? 'r' : '';
        tip.classList.add('on');
      };
      const hide = () => tip.classList.remove('on');
      b.addEventListener('pointerenter', show); b.addEventListener('focus', show);
      b.addEventListener('pointerleave', hide); b.addEventListener('blur', hide);
      b.addEventListener('click', () => select(k + 1));
      xs.appendChild(b);
      return b;
    });
    holder.appendChild(xs); holder.appendChild(tip);
    const tbl = $('.dit-ab-t', s);
    tbl.innerHTML =
      `<div role="row" class="is-head"><span role="columnheader"></span><span role="columnheader">PSNR</span><span role="columnheader">SSIM</span></div>` +
      `<div role="row" class="is-a"><span role="rowheader"><i></i>${names[0]}</span><span role="cell" class="num"></span><span role="cell" class="num"></span></div>` +
      `<div role="row" class="is-b"><span role="rowheader"><i></i>${names[1]}</span><span role="cell" class="num"></span><span role="cell" class="num"></span></div>`;
    const cells = $$('[role="cell"]', tbl);
    return { data, mark, dotsA, dotsB, cols, cells, delta: $('.dit-ab-d b', s), gain: (k) => data[k - 1].num[0] - data[k - 1].num[1] };
  });

  const outPsnr = $('#ditPsnr'), outSsim = $('#ditSsim');
  const cur = { psnr: NaN, ssim: NaN, g: profs.map(() => NaN) };
  function readouts(animate) {
    const base = at('tab-mixed', h);
    $('#ditHNow').textContent = h;
    $('#ditLgH').textContent = h;
    $('#ditLgHs').textContent = h === 1 ? 'step' : 'steps';
    $('#ditLgSkip').innerHTML = h === 1 ? 'No intermediate frame skipped' : `<b class="num">${h - 1}</b> intermediate ${h === 2 ? 'frame' : 'frames'} skipped`;
    $('#ditLgAct').innerHTML = h === 1 ? 'a<sub>1</sub>' : h === 2 ? 'a<sub>1</sub>, a<sub>2</sub>' : `a<sub>1</sub> … a<sub>${h}</sub>`;
    profs.forEach((p) => {
      const r = p.data[h - 1];
      p.cells[0].textContent = r.text[0]; p.cells[1].textContent = r.text[2];
      p.cells[2].textContent = r.text[1]; p.cells[3].textContent = r.text[3];
      p.mark.setAttribute('x1', px(h)); p.mark.setAttribute('x2', px(h));
      p.mark.setAttribute('y1', py(r.num[0])); p.mark.setAttribute('y2', py(r.num[1]));
      p.dotsA.forEach((d, k) => { d.classList.toggle('on', k === h - 1); d.setAttribute('r', k === h - 1 ? 5 : 3); });
      p.dotsB.forEach((d, k) => { d.classList.toggle('on', k === h - 1); d.setAttribute('r', k === h - 1 ? 4.2 : 2.6); });
      p.cols.forEach((b, k) => b.setAttribute('aria-pressed', String(k === h - 1)));
    });
    const tgt = { psnr: base ? base.num[0] : NaN, ssim: base ? base.num[2] : NaN, g: profs.map((p) => p.gain(h)) };
    const final = () => {
      cur.psnr = tgt.psnr; cur.ssim = tgt.ssim; cur.g = tgt.g.slice();
      if (base) { outPsnr.textContent = base.text[0]; outSsim.textContent = base.text[2]; }
      profs.forEach((p, i) => { p.delta.textContent = `+${tgt.g[i].toFixed(2)}`; });
    };
    if (cancelNum) { cancelNum(); cancelNum = null; }
    if (!animate || reduced || !Number.isFinite(cur.psnr)) { final(); return; }
    const from = { psnr: cur.psnr, ssim: cur.ssim, g: cur.g.slice() };
    cancelNum = tween(420, (u) => {
      const k = easeOutExpo(u);
      cur.psnr = from.psnr + (tgt.psnr - from.psnr) * k;
      cur.ssim = from.ssim + (tgt.ssim - from.ssim) * k;
      outPsnr.textContent = cur.psnr.toFixed(4);
      outSsim.textContent = cur.ssim.toFixed(4);
      profs.forEach((p, i) => { cur.g[i] = from.g[i] + (tgt.g[i] - from.g[i]) * k; p.delta.textContent = `+${cur.g[i].toFixed(2)}`; });
    }, () => { cancelNum = null; final(); });
  }

  /* ---------- Selection ---------- */
  function select(next, instant) {
    next = clamp(Math.round(next), 1, D);
    if (next === h && !instant) return;
    h = next;
    root.dataset.h = h;
    window.WM.horizonClip.select(h);
    btns.forEach((b) => b.setAttribute('aria-pressed', String(+b.dataset.h === h)));
    seg.sync(!!instant);
    apply();
    readouts(!instant);
    if (cancelH) { cancelH(); cancelH = null; }
    if (instant || reduced) { hf = h; paint(hf); return; }
    const from = hf;
    cancelH = tween(620, (u) => { hf = from + (h - from) * easeOutExpo(u); paint(hf); }, () => { cancelH = null; hf = h; paint(hf); });
    pulse();
  }
  btns.forEach((b) => b.addEventListener('click', () => select(+b.dataset.h)));

  /* ---------- Layout, visibility and idle rhythm ---------- */
  function fit() {
    const w = plate.clientWidth;
    if (!w) return;
    const next = w >= 540 ? 'wide' : 'narrow';
    if (next === mode) return;
    stopPulse();
    mode = next; L = LAYOUT[mode];
    build();
  }
  let fitRaf = 0;
  const queueFit = () => { if (!fitRaf) fitRaf = requestAnimationFrame(() => { fitRaf = 0; fit(); }); };
  if (typeof ResizeObserver === 'function') new ResizeObserver(queueFit).observe(plate);
  else addEventListener('resize', queueFit, { passive: true });

  const p = pin('dit');
  if (p) h = clamp(Math.round(+p) || 3, 1, D);
  hf = h;
  fit();
  if (!R) { mode = 'wide'; L = LAYOUT.wide; build(); }
  select(h, true);

  let seen = false;
  if (!reduced) {
    onVisible(plate, () => setTimeout(pulse, 500));
    if (typeof IntersectionObserver === 'function') {
      new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.3 }).observe(plate);
    }
    setInterval(() => { if (seen && !document.hidden && !cancelH) pulse(); }, 9000);
  }
})();
