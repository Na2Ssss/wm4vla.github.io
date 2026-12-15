// Both panes come from the same decoded video frame. Each DJI offset follows
// the spacing of the original comparison stills. It is not a latency estimate.
(function () {
  const { $, $$, el, svg, row, pin, reduced, smoothstep, enhanceSeg, clipPlayer, clipAsset } = window.WM;
  const card = $('#vf');
  if (!card) return;
  const plans = {
    sync:  { marks: [0, 2.6, 5.2, 7.8], origin: 3.1, delta: 2.6, note: 'Sync pauses while the ball keeps moving.' },
    async: { marks: [0, 3, 5.9, 9], origin: .5, delta: 3, note: 'The robot keeps moving, but the ball has already passed the planned grasp point.' },
    rtc:   { marks: [0, 2.6, 5.2, 7.8], origin: .5, delta: 2.6, note: 'The action boundary is aligned, but the visual observation is still stale.' },
    wm:    { marks: [0, 1.1, 2.6, 4.6], note: 'Compare the world model’s forecast with the recorded frame at the same instant.' },
  };
  const methods = {
    sync: ['Sync', 'Robot stalls during inference', ''],
    async: ['NaiveAsync', 'Continuous motion on a stale observation', 'planned from a stale observation'],
    rtc: ['RTC', 'Aligned action boundary, stale observation', 'committed prefix known, observation stale'],
    wm: ['WM4VLA', 'World-model forecasting precedes VLA inference', 'forecast ô at horizon h']
  };
  const strip = $('#vfStrip'), controls = $('#vfPair'), video = $('video', controls);
  const screens = [$('#vfL'), $('#vfR')];
  const panels = screens.map(s => $('canvas',s));
  const modes = $$('.vf-bar button[data-mode]',card), buttons = $$('.vf-steps [data-step]',card);
  const seg = enhanceSeg($('.vf-bar .seg',card), () => modes.find(b => b.getAttribute('aria-pressed') === 'true'));
  const leftMeta = $('#vfLMeta'), rightMeta = $('#vfRMeta');
  let mode, stage = -1, generation = 0, fxClock = 0;
  const track = $('.as-track', strip);
  const fxCanvas = el('canvas', { class: 'as-fx', 'aria-hidden': 'true' });
  if (track) track.appendChild(fxCanvas);
  const ctx = fxCanvas.getContext ? fxCanvas.getContext('2d') : null;

  let cW = 0, cH = 0, dpr = 1;

  function resizeFx() {
    if (!track || !ctx) return;
    cW = track.clientWidth; cH = track.clientHeight;
    if (!cW || !cH) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    fxCanvas.width = Math.round(cW * dpr);
    fxCanvas.height = Math.round(cH * dpr);
    drawFx();
  }

  function quadPt(x0, y0, cx, cy, x1, y1, u) {
    const a = 1 - u;
    return [a * a * x0 + 2 * a * u * cx + u * u * x1, a * a * y0 + 2 * a * u * cy + u * u * y1];
  }

  function drawFx() {
    if (!ctx || !cW || !cH) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cW, cH);
    const xObs = cW * 0.22, xExec = cW * 0.72, yRail = 79;
    const t = fxClock;

    if (mode === 'wm') {
      // Luminous Horizon Blue photon comet arcing cleanly from observation time to execution boundary.
      const cycle = (t * 0.56) % 1;
      const u = smoothstep(cycle / 0.66);
      const alive = cycle < 0.74 ? Math.min(1, cycle / 0.06, (0.74 - cycle) / 0.1) : 0;
      const yBase = 39, yCtrl = -22, xMid = (xObs + xExec) * 0.5;
      if (alive > 0.01) {
        ctx.lineCap = 'round';
        const N = 18, tail = 0.32;
        for (let i = 0; i < N; i++) {
          const a = Math.max(0, u - tail * (1 - i / N));
          const b = Math.max(0, u - tail * (1 - (i + 1) / N));
          if (b <= a) continue;
          const [x1, y1] = quadPt(xObs, yBase, xMid, yCtrl, xExec, yBase, a);
          const [x2, y2] = quadPt(xObs, yBase, xMid, yCtrl, xExec, yBase, b);
          const w = (i + 1) / N;
          ctx.strokeStyle = `rgba(0, 113, 227, ${(0.72 * w * w * alive).toFixed(3)})`;
          ctx.lineWidth = 1.4 + 2.2 * w;
          ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
        }
        const [hx, hy] = quadPt(xObs, yBase, xMid, yCtrl, xExec, yBase, u);
        const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 11);
        g.addColorStop(0, `rgba(255, 255, 255, ${(0.95 * alive).toFixed(3)})`);
        g.addColorStop(0.32, `rgba(0, 113, 227, ${(0.85 * alive).toFixed(3)})`);
        g.addColorStop(1, 'rgba(0, 113, 227, 0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(hx, hy, 11, 0, Math.PI * 2); ctx.fill();
      }
      // Crisp landing ripple ring at the execution boundary dot.
      if (cycle > 0.60 && cycle < 0.98) {
        const lf = (cycle - 0.60) / 0.38;
        const alpha = Math.sin(lf * Math.PI) * 0.55;
        ctx.strokeStyle = `rgba(0, 113, 227, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.arc(xExec, yRail, 6 + 14 * smoothstep(lf), 0, Math.PI * 2); ctx.stroke();
      }
      // Smooth laminar blue wave gliding continuously along the robot-motion rail.
      const rx = ((t * 0.32) % 1) * cW;
      const rg = ctx.createLinearGradient(rx - 52, yRail, rx + 52, yRail);
      rg.addColorStop(0, 'rgba(0, 113, 227, 0)');
      rg.addColorStop(0.5, 'rgba(0, 113, 227, 0.72)');
      rg.addColorStop(1, 'rgba(0, 113, 227, 0)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(Math.max(0, rx - 52), yRail); ctx.lineTo(Math.min(cW, rx + 52), yRail); ctx.stroke();
    } else if (mode === 'sync') {
      // Robot pauses at observation time while a warm terracotta stall ring pulses at xObs.
      const pulse = (t * 0.72) % 1;
      const alpha = Math.sin(pulse * Math.PI) * 0.55;
      ctx.strokeStyle = `rgba(176, 86, 43, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(xObs, yRail, 6 + 13 * smoothstep(pulse), 0, Math.PI * 2); ctx.stroke();
      // Drifting time caret showing the physical world moving on while the arm waits.
      const dx = xObs + ((t * 0.45) % 1) * (xExec - xObs);
      const g = ctx.createRadialGradient(dx, 55, 0, dx, 55, 9);
      g.addColorStop(0, 'rgba(176, 86, 43, 0.52)');
      g.addColorStop(1, 'rgba(176, 86, 43, 0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(dx, 55, 9, 0, Math.PI * 2); ctx.fill();
    } else {
      // Async / RTC: muted stale echo lagging from observation time while robot motion continues.
      const u = smoothstep(((t * 0.44) % 1));
      const yBase = 39, yCtrl = -22, xMid = (xObs + xExec) * 0.5;
      const [hx, hy] = quadPt(xObs, yBase, xMid, yCtrl, xExec, yBase, u);
      const a = Math.sin(u * Math.PI) * 0.58;
      ctx.fillStyle = `rgba(142, 142, 147, ${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(hx, hy, 3.6, 0, Math.PI * 2); ctx.fill();
      if (mode === 'rtc' && u > 0.86) {
        const lf = (u - 0.86) / 0.14;
        ctx.strokeStyle = `rgba(110, 110, 115, ${(Math.sin(lf * Math.PI) * 0.45).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(xExec, yRail, 5 + 9 * lf, 0, Math.PI * 2); ctx.stroke();
      }
      const rx = ((t * 0.30) % 1) * cW;
      const rg = ctx.createLinearGradient(rx - 44, yRail, rx + 44, yRail);
      rg.addColorStop(0, 'rgba(142, 142, 147, 0)');
      rg.addColorStop(0.5, 'rgba(142, 142, 147, 0.55)');
      rg.addColorStop(1, 'rgba(142, 142, 147, 0)');
      ctx.strokeStyle = rg;
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(Math.max(0, rx - 44), yRail); ctx.lineTo(Math.min(cW, rx + 44), yRail); ctx.stroke();
    }
  }
  function drawPair(src) {
    const w = (src.videoWidth || src.naturalWidth) / 2, h = src.videoHeight || src.naturalHeight;
    if (!w || !h) return;
    panels.forEach((canvas,i) => {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      canvas.getContext('2d',{alpha:false}).drawImage(src,w*i,0,w,h,0,0,w,h);
    });
  }
  function position(t) {
    const plan = plans[mode];
    const i = plan.marks.reduce((last,mark,j) => t + .001 >= mark ? j : last, 0);
    if (i !== stage) {
      stage = i;
      buttons.forEach((b,j) => {
        if (i===j) b.setAttribute('aria-current','step');
        else b.removeAttribute('aria-current');
      });
    }
    if (mode==='wm') {
      const n = Math.max(0,Math.min(139,Math.round(20*t))) + 64;
      leftMeta.textContent = rightMeta.textContent = 'F' + n;
    } else {
      leftMeta.textContent = (plan.origin + t).toFixed(1) + ' s';
      rightMeta.textContent = (plan.origin + t + plan.delta).toFixed(1) + ' s';
    }
    // The schedule is an explanatory animation that follows the playhead.
    fxClock = t + .23;
    drawFx();
  }
  const player = clipPlayer(controls,1,t=>{
    if (!mode || video.readyState < 2 || video.seeking) return;
    drawPair(video);
    position(t);
  });
  function setMode(next, initial=false) {
    if (!plans[next] || next===mode) return;
    mode=next;
    const mine = ++generation, isWM = mode==='wm', plan = plans[mode];
    card.dataset.mode=strip.dataset.mode=mode;
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    seg.sync(initial);
    const [method,title,arc] = methods[mode], rec = row('tab-real','0|'+method);
    if (rec) $('#vfRec').textContent = (rec.text[0].match(/\d+\/\d+/)||[''])[0] + ' · ' + rec.text[1] + ' s';
    $('#vfStripK').textContent=title;
    $('#vfArc').textContent=arc;
    $('#vfVerdict').textContent=plan.note;
    $('#vfSource').textContent=isWM ? 'EP121 · Offline forecast and recording' : 'Timing illustration · Sampled camera times, not measured latency';
    $('#vfLeftCaption').textContent=isWM ? 'World model forecast' : 'Earlier camera view';
    $('#vfRightCaption').textContent=isWM ? 'Ground truth' : 'Later camera view';
    $('#vfLTag').textContent=isWM ? 'Forecast' : mode==='sync' ? 'Captured' : 'Stale observation';
    $('#vfRTag').textContent=isWM ? 'Recorded' : 'Execution';
    screens[0].dataset.look=isWM ? 'forecast' : 'stale';
    panels[0].setAttribute('aria-label',isWM ? 'Predicted front camera frame' : 'Earlier view from the '+method+' recording');
    panels[1].setAttribute('aria-label',isWM ? 'Recorded front camera frame' : 'Later view from the '+method+' recording');
    const image = new Image();
    image.onload = () => { if (generation===mine && video.readyState<2) drawPair(image); };
    image.src = clipAsset(mode+'.webp');
    player.load(mode);
    position(0);
  }
  function jump(index) {
    player.seek(plans[mode].marks[index]);
  }
  modes.forEach(b=>b.addEventListener('click',()=>setMode(b.dataset.mode)));
  buttons.forEach((b,i)=>b.addEventListener('click',()=>jump(i)));
  if ('ResizeObserver' in window) new ResizeObserver(resizeFx).observe(track);
  else window.addEventListener('resize', resizeFx);
  const pinned = pin('vf');
  const [first, k] = (pinned||'wm,1').split(',');
  setMode(plans[first] ? first : 'wm',true);
  if (pinned) { player.freeze(); jump(Math.max(0,Math.min(3,(Number(k)||1)-1))); }
  resizeFx();
})();
