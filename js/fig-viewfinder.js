// Both cameras share a single video timebase. Each pane displays one half of a decoded frame.
(function () {
  const { $, $$, el, row, pin, smoothstep, enhanceSeg, clipPlayer, clipAsset } = window.WM;
  const card = $('#vf');
  if (!card) return;
  const plans = {
    sync:  { marks: [0, 4.6, 8.8, 14.8], note: 'The arm pauses between action chunks while the ball keeps moving.' },
    async: { marks: [0, 3.5, 6.8, 9.9], note: 'The arm keeps moving, but the ball slips past the fingertips.' },
    rtc:   { marks: [0, 4.2, 8.4, 13.6], note: 'The gripper closes and lifts while the ball stays on the conveyor.' },
    wm:    { marks: [0, 209/30, 391/30, 581/30], note: 'The gripper lifts the ball off the conveyor and releases it into the bowl.' },
  };
  const methods = {
    sync: ['Sync', 'Robot stalls during inference', ''],
    async: ['NaiveAsync', 'Continuous motion on a stale observation', 'planned from a stale observation'],
    rtc: ['RTC', 'Aligned action boundary, stale observation', 'committed prefix known, observation stale'],
    wm: ['WM4VLA', 'World-model forecasting precedes VLA inference', 'Forecast at t']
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
      drawWM();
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
  // One row per handoff in wm.mp4. Both cameras share the same 30 fps clock.
  // [input frame, target frame, frames per slow-motion step, hold length]
  const edits = [
    [3, 15, 2, 4],
    [27, 39, 2, 4],
    [51, 63, 2, 4],
    [75, 87, 2, 4],
    [99, 111, 2, 4],
    [123, 135, 2, 4],
    [147, 159, 2, 4],
    [169, 182, 2, 4],
    [193, 205, 3, 8],
    [219, 231, 3, 8],
    [243, 255, 3, 8],
    [267, 279, 2, 4],
    [291, 303, 2, 4],
    [315, 327, 3, 8],
    [337, 349, 3, 8],
    [361, 373, 2, 4],
    [385, 397, 2, 4],
    [410, 423, 2, 4],
    [433, 445, 2, 4],
    [457, 469, 2, 4],
  ];
  // Recover the recording clock from the edit, so the camera and forecast
  // timestamps stay comparable while the playback scrubber tracks the MP4.
  const originalFrames = [];
  function appendUntil(stop, copies) {
    const first = originalFrames.length ? originalFrames[originalFrames.length-1]+1 : 0;
    for (let f=first; f<stop; f++) {
      for (let i=0; i<copies; i++) originalFrames.push(f);
    }
  }
  const cues = edits.map(([source, target, copies, hold]) => {
    appendUntil(source, 1);
    const wm = originalFrames.length;
    appendUntil(target, copies);
    const landing = originalFrames.length;
    appendUntil(target+1, hold);
    // Illustrative planning begins after three source frames. Fade out
    // across the first three frames after the hold.
    return {source, target, wm, vla:wm+3*copies, landing, end:originalFrames.length+3};
  });
  appendUntil(484, 1);
  function inspectAtPlayhead(){
    if (mode!=='wm') return;
    player.freeze();
    selectedView=0;
    inspecting=cue>=0 ? cue : cues.reduce((a,c,i)=>Math.abs(c.landing-activeFrame)<Math.abs(cues[a].landing-activeFrame)?i:a,0);
    renderCompare();
    compare.showModal();
  }
  const tileW = 544, tileH = 392;
  const previews = $$('.vf-ahead', controls);
  const compare = $('#vfCompare', controls);
  const roles = ['front','wrist'];
  const maps = {};
  let cue = -1, activeFrame = 0, inspecting = -1, selectedView = 0;
  function getMap(kind,view) {
    const id = kind + '-' + roles[view];
    if (!maps[id]) {
      const sheet = new Image();
      maps[id] = sheet;
      sheet.onload = () => {
        if (mode==='wm' && kind==='prediction') paintCues(activeFrame, true);
        if (compare.open) renderCompare();
      };
      sheet.onerror = () => {
        if (compare.open) $('#vfDetailTime').textContent='Frame unavailable';
      };
      sheet.src = clipAsset(id+'.webp');
    }
    return maps[id];
  }
  function paintTile(canvas,sheet,index) {
    if (!sheet.naturalWidth) return false;
    canvas.getContext('2d',{alpha:false}).drawImage(sheet,
      (index%4)*tileW, Math.floor(index/4)*tileH,tileW,tileH,0,0,tileW,tileH);
    return true;
  }
  const clamp01=x=>Math.min(1,Math.max(0,x));
  const phaseName={run:'Executing',wm:'WM forecasting',vla:'VLA planning',handoff:'Action handoff'};
  let progress=0, arcProgress=0, pointX=0, landing=0, sourceFrame=0;
  function paintCues(frame,force=false) {
    if (mode!=='wm') {
      previews.forEach(b=>b.hidden=true);
      cue=-1;
      delete strip.dataset.phase;
      delete card.dataset.phase;
      return;
    }
    activeFrame=frame;
    sourceFrame=originalFrames[frame];
    const next=cues.findIndex(c=>frame<c.end);
    const c=cues[next];
    const startOfGap=next>0?cues[next-1].end:0;
    const phase=(!c || frame<c.wm)?'run':frame<c.vla?'wm':frame<c.landing?'vla':'handoff';
    const index=(phase==='vla'||phase==='handoff')?next:-1;
    const changed=index!==cue;
    cue=index;
    strip.dataset.phase=card.dataset.phase=phase;
    const header=phaseName[phase];
    if ($('#vfStripK').textContent!==header) $('#vfStripK').textContent=header;
    progress=phase==='wm'?(frame-c.wm)/(c.vla-c.wm):phase==='vla'?(frame-c.vla)/(c.landing-c.vla):0;
    arcProgress=phase==='wm'?progress*.27:phase==='vla' ? .27+progress*.73:phase==='handoff'?1:0;
    landing=phase==='handoff'?(frame-c.landing)/(c.end-c.landing):0;
    if (!c) pointX=.72+.28*clamp01((frame-cues[cues.length-1].end+3)/(originalFrames.length-cues[cues.length-1].end+3));
    else if(phase==='run') pointX=.22*clamp01((frame-startOfGap)/(c.wm-startOfGap));
    else pointX=.22+arcProgress*.50;
    strip.style.setProperty('--wmDone', (phase==='wm'?progress*100:phase==='run'?0:100)+'%');
    strip.style.setProperty('--vlaDone', (phase==='vla'?progress*100:phase==='handoff'?100:0)+'%');
    if (index<0) {previews.forEach(b=>b.hidden=true);return}
    const time=(c.target/30).toFixed(2)+' s';
    const opacity=reducedMotion?1:Math.min(.52+.24*(frame-c.vla),1,clamp01((c.end-frame)/4));
    previews.forEach((button,view)=>{
      button.style.opacity=opacity;
      button.style.transform='translateY('+((1-opacity)*-7)+'px)';
      $('i',button).style.transform='scaleX('+(phase==='handoff'?1:progress)+')';
      if (!changed && !force) return;
      button.hidden=!paintTile($('canvas',button),getMap('prediction',view),index);
      button.dataset.request=String(index+1);
      $('b',button).textContent=time;
      button.setAttribute('aria-label','Compare '+roles[view]+' forecast with recording at '+time);
    });
  }
  const reducedMotion=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function drawWM() {
    const x=cW*pointX, y=79, radius=5;
    const hit=strip.dataset.phase==='handoff';
    ctx.fillStyle=hit?'#00836d':'#0071e3';
    ctx.beginPath();ctx.arc(x,y,radius+1,0,Math.PI*2);ctx.fill();
    ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke();
    if(hit){
      ctx.beginPath();ctx.arc(x,y,7+9*landing,0,Math.PI*2);
      ctx.strokeStyle='rgba(0,131,109,'+(1-landing)+')';ctx.stroke();
    }
    if(arcProgress>0 && arcProgress<1){
      const angle=Math.PI*(1-arcProgress);
      const px=cW*(.47+.25*Math.cos(angle)), py=38-30*Math.sin(angle);
      if(arcProgress<.36 || arcProgress>.64){
        ctx.fillStyle='#0071e3';ctx.beginPath();ctx.arc(px,py,4,0,Math.PI*2);ctx.fill();
      }
    }
  }
  function renderCompare() {
    const target=cues[inspecting].target;
    $('#vfForecastSource').textContent='WM forecast from '+(cues[inspecting].source/30).toFixed(2)+' s';
    const title=selectedView===0 ? 'Front camera' : 'Wrist camera';
    $('#vfDetailTime').textContent=title+'  ·  '+(target/30).toFixed(2)+' s';
    $('#vfDetailIndex').textContent=(inspecting+1)+' / '+cues.length;
    $('#vfPrev').disabled=inspecting===0;
    $('#vfNext').disabled=inspecting===cues.length-1;
    $$('#vfCompare [data-camera]').forEach((button,i)=>button.setAttribute('aria-pressed',String(i===selectedView)));
    const canvases=$$('canvas',compare);
    ['prediction','reference'].forEach((kind,i)=>{
      const tile=canvases[i];
      tile.style.visibility=paintTile(tile,getMap(kind,selectedView),inspecting)?'visible':'hidden';
    });
  }
  function stepDetail(delta) {
    inspecting=Math.max(0,Math.min(cues.length-1,inspecting+delta));
    renderCompare();
  }
  previews.forEach((button,view)=>button.addEventListener('click',ev=>{
    ev.stopPropagation();
    if (cue<0 || mode!=='wm') return;
    player.freeze();
    selectedView=view;
    inspecting=cue;
    renderCompare();
    compare.showModal();
  }));
  $$('#vfCompare [data-camera]').forEach((button,i)=>button.onclick=()=>{
    selectedView=i;renderCompare();
  });
  $('#vfPrev').onclick=()=>stepDetail(-1);
  $('#vfNext').onclick=()=>stepDetail(1);
  $('#vfClose').onclick=()=>compare.close();
  compare.addEventListener('click',ev=>{if(ev.target===compare) compare.close()});
  compare.addEventListener('keydown',ev=>{
    if (ev.key==='ArrowLeft'||ev.key==='ArrowRight') {
      ev.preventDefault();stepDetail(ev.key==='ArrowLeft'?-1:1);
    }
  });

  function drawPair(src) {
    const w = (src.videoWidth || src.naturalWidth) / 2, h = src.videoHeight || src.naturalHeight;
    if (!w || !h) return;
    panels.forEach((canvas,i) => {
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      canvas.getContext('2d',{alpha:false}).drawImage(src,w*i,0,w,h,0,0,w,h);
    });
  }
  function position(t) {
    paintCues(Math.min(originalFrames.length-1,Math.max(0,Math.floor(t*30+.002))));
    const plan = plans[mode];
    const i = plan.marks.reduce((last,mark,j) => t + .001 >= mark ? j : last, 0);
    if (i !== stage) {
      stage = i;
      buttons.forEach((b,j) => {
        if (i===j) b.setAttribute('aria-current','step');
        else b.removeAttribute('aria-current');
      });
    }
    leftMeta.textContent = rightMeta.textContent = mode==='wm' ? (sourceFrame/30).toFixed(2)+' s' : t.toFixed(1) + ' s';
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
    const mine = ++generation, plan = plans[mode];
    card.dataset.mode=strip.dataset.mode=mode;
    modes.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.mode===mode)));
    seg.sync(initial);
    const [method,title,arc] = methods[mode], rec = row('tab-real','0|'+method);
    if (rec) $('#vfRec').textContent = (rec.text[0].match(/\d+\/\d+/)||[''])[0] + ' · ' + rec.text[1] + ' s';
    $('#vfStripK').textContent=title;
    $('#vfArc').textContent=arc;
    $('#vfVerdict').textContent=plan.note;
    const source=$('#vfSource');
    source.textContent=mode==='wm' ? 'Offline WM · VLA timing illustrated' : 'Synchronized views · 30 fps';
    if(mode==='wm'){
      const inspect=el('button',{type:'button',id:'vfInspect','aria-haspopup':'dialog'},'Compare frames ↗');
      inspect.onclick=inspectAtPlayhead;
      source.appendChild(inspect);
      roles.forEach((_,view)=>getMap('prediction',view));
    }
    panels[0].setAttribute('aria-label', 'Front camera recording');
    panels[1].setAttribute('aria-label', 'Wrist camera recording');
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
