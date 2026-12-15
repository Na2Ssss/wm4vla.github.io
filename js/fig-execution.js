// Figure 2. The timeline runs on the cursor's Web Animation. Only the cameras
// and model outputs use image textures. All type, nodes and wires stay live.
(() => {
  'use strict';
  const root = document.querySelector('#execution-replay .ep-motion');
  if (!root) return;
  const data = ep198Timeline;
  const asset = name => 'assets/ep198/media/' + name;
  const find = (selector, parent = root) => parent.querySelector(selector);
  const many = (selector, parent = root) => Array.from(parent.querySelectorAll(selector));
  const pad = (n, digits = 2) => String(n).padStart(digits, '0');
  const frameName = n => 'F' + pad(n, 3);
  const seconds = t => pad(Math.floor(t / 20)) + '.' + pad(t % 20 * 5) + ' s';
  const clamp = x => Math.max(0, Math.min(1, x));
  const mix = (a, b, p) => a + (b - a) * p;
  const ramp = (x, a, b) => {
    const t = clamp((x - a) / (b - a));
    return t * t * (3 - 2 * t);
  };
  function text(el, value) {
    if (el.textContent !== value) el.textContent = value;
  }
  const span = 898, tickMs = 25;
  const lengths = [80,80,80,144,80,80,120,120,80,208,208,144,80,80,80,144,80,80,80];
  const ends = [0];
  for (const length of lengths) ends.push(ends[ends.length - 1] + length);
  const finish = ends[19], total = finish + 64;
  const slot = n => n === 1 || n % 2 === 0 ? 0 : 1;
  function timeAt(i) {
    const ix = i >= finish ? 18 : ends.findIndex(v => v > i) - 1;
    const n = ix + 1, target = 16 * n, length = lengths[ix];
    const k = Math.min(length, i - ends[ix]), last = i >= finish;
    const step = k < length / 4 ? 32 * k / length : 8 + 8 * (k - length / 4) / (length * .75);
    const pos = last ? target + clamp((i - finish) / 5) : target - 16 + step;
    return {n, k, target, length, step, pos, last, origin:n - slot(n), h:step / 8 - 1};
  }

  // The original edit expands the final eight control steps of each chunk.
  const keyframes = [];
  function cursorKey(frame, x) {
    keyframes.push({offset:frame / total, transform:'translateX(' + x + 'px)'});
  }
  lengths.forEach((length, i) => {
    const x = slot(i + 1) * span;
    cursorKey(ends[i], x);
    cursorKey(ends[i] + length / 4, x + span / 2);
    cursorKey(ends[i + 1], x + span);
  });
  cursorKey(total, 2 * span);
  const cursor = find('.ep-cursor');
  const motion = cursor.animate(keyframes, {duration:total * tickMs, iterations:Infinity});
  motion.pause();
  motion.currentTime = 0;

  // Camera positions use the common coordinates of the original front view.
  const track = [[0,309,198,348],[49,309,198,348],[67,304,228,300],[90,307,262,232],
    [111,307,280,180],[140,315,280,180],[150,331,278,184],[160,344,264,190],
    [168,374,242,186],[183,396,242,172],[230,399,248,169],[242,391,241,187],
    [255,354,205,282],[272,328,189,346],[322,327,189,346]];
  function camera(t) {
    const j = Math.max(1, track.findIndex(v => v[0] >= t));
    const a = track[j-1], b = track[j], p = ramp(t, a[0], b[0]);
    return [mix(a[1],b[1],p), mix(a[2],b[2],p), mix(a[3],b[3],p)];
  }
  const sheets = new Map(), pending = new Map(), needs = [];
  for (let i=0; i<total; i++) needs.push(data.runs[i] || needs[i-1]);
  function load(page) {
    if (sheets.has(page)) return Promise.resolve();
    if (pending.has(page)) return pending.get(page);
    const image = new Image();
    image.src = asset(page + '.webp');
    const job = image.decode().then(() => sheets.set(page, image)).finally(() => pending.delete(page));
    pending.set(page, job);
    return job;
  }
  function preload(i) {
    const keep = new Set(needs[i]);
    for (let j=1; j<=38 && keep.size<9; j++) {
      for (const page of needs[(i+j)%total]) keep.add(page);
    }
    for (const page of sheets.keys()) if (!keep.has(page)) sheets.delete(page);
    for (const page of keep) {
      if (pending.size >= 4) break;
      if (!sheets.has(page)) load(page).catch(() => {});
    }
  }
  function texture(img, key, t, width, height) {
    const [page, size, ox, oy, ax, ay] = data.atlas[key];
    const [cx, cy, h] = camera(t);
    const w = Math.max(1.54 * h, h * width / height), cropH = w * height / width;
    const x = Math.max(0, Math.min(768-w, cx-w/2));
    const y = Math.max(0, Math.min(432-cropH, cy-cropH/2));
    const rx = ax * size / 768, ry = ay * size / 768;
    const sx = width / (w * rx), sy = height / (cropH * ry);
    if (img.dataset.page !== page) {
      img.src = sheets.get(page).src;
      img.dataset.page = page;
    }
    img.style.transform = 'matrix(' + [sx,0,0,sy,-(ox+x*rx)*sx,-(oy+y*ry)*sy].join(',') + ')';
  }
  function snapshot(box, key, t, w, h) {
    if (box.dataset.photo === key || (!key && box.dataset.empty === frameName(t))) return;
    const img = box.firstElementChild;
    img.hidden = !key;
    if (!key) {
      delete box.dataset.photo;
      box.dataset.empty = frameName(t);
      return;
    }
    delete box.dataset.empty;
    box.dataset.photo = key;
    texture(img, key, t, w, h);
  }
  function footage(box, pos, t) {
    const frame = Math.round(pos * 2e6) / 1e6, a = Math.floor(frame);
    const [base, next] = box.children;
    texture(base, a, t, 587, 269);
    next.hidden = a === frame;
    if (!next.hidden) {
      texture(next, a+1, t, 587, 269);
      next.style.opacity = frame - a;
    }
  }
  function svg(parent, tag, attrs) {
    const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
    parent.append(el);
    return el;
  }
  // Each signal has its own SVG path and point. The path stays in the DOM
  // while the blue action signal returns along the next chunk boundary.
  function link(parent, d, color, angle, begin, end) {
    const group = svg(parent,'g',{});
    const route = svg(group,'path',{d,'stroke-width':2.4});
    const length = route.getTotalLength();
    const tip = route.getPointAtLength(length);
    const head = svg(group,'path',{d:'M0 0L-12 6.5V-6.5Z',transform:'translate('+tip.x+' '+tip.y+') rotate('+angle+')'});
    const ink = svg(group,'path',{d,stroke:color,'stroke-width':4.6,pathLength:1,'stroke-dasharray':'1 1'});
    const dot = svg(group,'g',{fill:color});
    for (const [r, opacity] of [[16,.13],[10.6,.22],[7.3,1]]) svg(dot,'circle',{r,opacity});
    svg(dot,'circle',{r:3,fill:'white'});
    let previous;
    return (h, active) => {
      const p = ramp(h, begin, end), state = active ? p : -1;
      if (previous === state) return;
      previous = state;
      const stroke = p === 1 ? color : active ? '#7790a6' : '#c5d3df';
      route.setAttribute('stroke',stroke);
      route.setAttribute('stroke-width',p===1 ? 3.4 : 2.4);
      head.setAttribute('fill',stroke);
      const moving = p > 0 && p < 1;
      ink.style.display = dot.style.display = moving ? '' : 'none';
      if (moving) {
        ink.setAttribute('stroke-dashoffset',1-p);
        const pt = route.getPointAtLength(length*p);
        dot.setAttribute('transform','translate('+pt.x+' '+pt.y+')');
      }
    };
  }
  function bars(parent, count) {
    const cells = Array.from({length:count}, () => parent.appendChild(document.createElement('span')));
    const fills = [];
    return (progress, values) => {
      const lo = values && Math.min(...values), hi = values && Math.max(...values);
      cells.forEach((cell,k) => {
        const fill = clamp(progress*count-k);
        if (fill !== fills[k]) {
          cell.style.setProperty('--fill',100*fill+'%');
          fills[k]=fill;
        }
        if (values) {
          const height = 24.5 + 19*(values[k]-(lo+hi)/2)/Math.max(22,hi-lo);
          cell.style.height = height+'px';
        } else if (cell.style.height) cell.style.height = '';
      });
    };
  }
  function column(el, j) {
    const $ = s => find(s,el);
    const number = $('.ep-number'), heading = many('.ep-heading span',el), secondsEl = $('.ep-seconds');
    const photo = $('.ep-camera'), wait = $('.ep-wait'), progress = $('.ep-running');
    const observed = $('.ep-input'), label = $('.ep-label'), id = $('.ep-id');
    const predicted = $('.ep-result'), scan = $('.ep-scan'), solving = $('.ep-solving');
    const ready = $('.ep-ready'), lines = $('.ep-links');
    const execution = bars($('.ep-progress'),16), prefix = bars($('.ep-prefix .ep-bars'),8);
    const actions = bars($('.ep-action .ep-bars'),16);
    const green = '#08734f', blue = '#095ba9';
    const links = [
      link(lines,'M0 649H337',green,0,-.01,.095),
      link(lines,'M474 682V705',green,90,.07,.13),
      link(lines,'M0 919H636',blue,0,.38,.50),
      link(lines,'M474 861V886H636',green,0,.35,.49),
      link(lines,'M740 938V958',blue,90,.55,.66),
      link(lines,'M848 990H898V439',blue,-90,.86,1)
    ];
    for (const cy of [649,919]) svg(lines,'circle',{cx:0,cy,r:5.5,fill:'currentColor'});
    const labels = {
      current:['Robot','executing'], past:['Execution','complete'],
      forecast:['Predicted','start frame'], next:['Next','execution']
    };
    let previous;
    return s => {
      const n = s.origin + j, target = n*16;
      const current = n === s.n && !s.last, past = n < s.n || s.last;
      const h = past ? 1 : current ? s.h : -1;
      const state = current ? 'current' : past ? 'past' : s.h >= .455 ? 'forecast' : 'next';
      const now = past ? target : current ? s.pos : target-16;
      const change = n+'-'+state;
      if (!current && change === previous && !(s.last && n===19)) return;
      if (change !== previous) {
        previous = change;
        el.dataset.state = state;
        text(number,pad(n));
        text(heading[0],labels[state][0]);
        text(heading[1],labels[state][1]);
        photo.hidden = state === 'next';
        wait.hidden = !photo.hidden;
        if (state === 'forecast') {
          texture(photo.firstElementChild,(n-1)+'-02_forecast',now,587,269);
          photo.lastElementChild.hidden = true;
        }
      }
      const early = h >= -.25 && h < 0, solvingNow = current && h >= 0 && h < .49;
      el.toggleAttribute('data-seen',h>=0);
      el.toggleAttribute('data-early',early);
      el.toggleAttribute('data-solving',solvingNow);
      el.toggleAttribute('data-available',h>=.35);
      el.toggleAttribute('data-planning',current && h>=.49 && h<.86);
      el.toggleAttribute('data-planned',h>=.86);
      if (current || past) footage(photo, n===19 && s.last ? s.pos : now, now);
      const landing = current && n>1 && s.k<Math.min(19,s.length*.17) ? 1-ramp(s.k,3,19) : 0;
      const cue = current && h>=0 && h<.10;
      el.style.setProperty('--landing',landing);
      photo.style.setProperty('--glow',cue ? 1-ramp(h,0,.10) : landing);
      photo.style.setProperty('--signal',cue ? '#e9fff9' : '#10af7b');
      // The first handoff crosses the two-column page break.
      const crossing = current && n===2 && s.k<17;
      photo.toggleAttribute('data-crossing',crossing);
      photo.style.transform = crossing ? 'translateX('+span*(1-ramp(s.k,1,17))+'px)' : '';
      const amount = current ? s.step/16 : past ? 1 : 0;
      text(secondsEl,seconds(Math.floor(now+1e-7)));
      execution(amount);
      progress.style.width = (current ? 575*amount : 0)+'px';

      text(label,early ? 'Earlier' : 'Observation');
      text(id,frameName(target-(early?10:8)));
      snapshot(observed,h<-.25 ? null : n+(early?'-00_lag2':'-01_input'),target-8,263,119);
      prefix(h);
      const solverStep = Math.min(7,Math.floor(h*7/.29+1e-6));
      const output = solverStep===7 ? n+'-02_forecast' : n+'-solver/step_'+pad(solverStep);
      snapshot(predicted,h<.066 ? null : output,target,272,118);
      solving.style.setProperty('--done',100*ramp(h,0,.35)+'%');
      scan.hidden = !solvingNow || h>=.35;
      if (!scan.hidden) scan.style.left = 100*ramp(h,.09,.34)+'%';
      actions(ramp(h,.54,.86), h>=.54 ? data.rows[n-1].z : null);
      links.forEach(update=>update(h,n<=s.n));
      ready.style.opacity = current ? ramp(h,.958,1) : 0;
    };
  }

  const second = find('.ep-step').cloneNode(true);
  second.setAttribute('aria-label','Second action chunk');
  many('sub sub', second).forEach(index => text(index,'3'));
  find('.ep-columns').append(second);
  const columns = many('.ep-step').map(column), ticks = many('.ep-tick');
  const elapsed = find('.ep-elapsed'), future = find('.ep-future');
  const handoff = find('.ep-handoff'), tracer = find('.ep-tracer');
  let drawn = -1;
  function update(i) {
    const s = timeAt(i), x = slot(s.n) * span;
    ticks.forEach((el,j)=>{
      text(find('span',el),seconds((s.origin+j-1)*16));
      el.style.color = j===slot(s.n)+Number(s.last) ? 'var(--ink-blue)' : '';
    });
    cursor.style.color = s.h<0 ? 'var(--navy)' : s.h<.49 ? 'var(--sea)' : 'var(--ink-blue)';
    elapsed.style.width = x+span*s.step/16+'px';
    future.hidden = s.h<0;
    if (!future.hidden) {
      future.style.left = 10+x+span/2+'px';
      future.style.width = span*s.h/2+'px';
      future.style.color = cursor.style.color;
    }
    columns.forEach(show => show(s));
    handoff.hidden = !(x===0 && s.h>.345 && s.h<.455);
    if (!handoff.hidden) {
      const p = ramp(s.h,.345,.455);
      const w=mix(272,587,p), h=mix(118,269,p);
      handoff.style.width=w+'px';
      handoff.style.height=h+'px';
      handoff.style.transform='translate('+mix(401,1250,p)+'px,'+(mix(725,143,p)-92*Math.sin(Math.PI*p))+'px)';
      texture(handoff.firstElementChild,s.n+'-02_forecast',s.target,w,h);
    }
    tracer.hidden = s.k>=16 || s.n===1;
    if (!tracer.hidden) {
      tracer.style.left=x+59.5+'px';
      tracer.style.height=308*ramp(s.k,0,16)+'px';
      tracer.style.opacity=1-ramp(s.k,9,16);
    }
    drawn=i;
    root.dataset.tick=i;
    root.dataset.chunk=s.n;
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const retry = find('.ep-retry');
  let wanted=!reduced.matches, visible=false, started=false, buffering=false;
  let raf=0, token=0, music=null;
  function sound() {
    if (!music) return;
    if (motion.playState!=='running') return music.pause();
    const position = motion.currentTime % (total*tickMs) / 1000;
    if (Math.abs(music.currentTime-position)>.16) music.currentTime=position;
    if (music.paused) music.play().catch(()=>{music=null;});
  }
  function sync() {
    const play = wanted && visible && !document.hidden && !buffering && started && retry.hidden;
    if (play && motion.playState!=='running') motion.play();
    if (!play) {
      if (motion.playState!=='paused') motion.pause();
      cancelAnimationFrame(raf);
      raf=0;
    } else if (!raf) raf=requestAnimationFrame(advance);
    root.dataset.playing=String(play);
    sound();
  }
  function advance() {
    raf=0;
    const i = Math.floor(motion.currentTime/tickMs)%total;
    if (i!==drawn) present(i);
    if (motion.playState==='running' && !raf) raf=requestAnimationFrame(advance);
  }
  function present(i) {
    const revision=++token;
    if (needs[i].every(page=>sheets.has(page))) {
      update(i);
      if (buffering) {buffering=false;sync();}
      if (wanted) preload(i);
      return;
    }
    buffering=true;
    sync();
    motion.currentTime=i*tickMs;
    Promise.all(needs[i].map(load)).then(()=>{
      if (revision!==token) return;
      update(i);
      buffering=false;
      if (wanted) preload(i);
      sync();
    }).catch(err=>{
      if (revision!==token) return;
      console.error(err);
      retry.hidden=false;
      buffering=false;
      sync();
    });
  }
  function seek(i) {
    wanted=false;
    sync();
    motion.currentTime=i*tickMs;
    present(i);
  }
  function toggle() {
    wanted=!wanted;
    sync();
  }
  root.addEventListener('click',e=>{
    if (e.target!==retry && !String(window.getSelection())) toggle();
  });
  retry.onclick=()=>{retry.hidden=true;present(Math.floor(motion.currentTime/tickMs)%total);};
  root.addEventListener('keydown',e=>{
    if (e.ctrlKey || e.metaKey || e.altKey || e.target!==root) return;
    if (e.code==='Space' || e.key==='Enter') {e.preventDefault();if(!e.repeat)toggle();}
    if (['ArrowRight','ArrowLeft','Home','End'].includes(e.key)) {
      e.preventDefault();
      const d=(e.key==='ArrowRight'?1:-1)*(e.shiftKey?40:1);
      seek(e.key==='Home'?0:e.key==='End'?total-1:Math.max(0,Math.min(total-1,drawn+d)));
    }
    if (e.key.toLowerCase()==='m' && !e.repeat) {
      if (music) {music.pause();music=null;}
      else {music=new Audio(asset('score.mp3'));music.loop=true;sound();}
    }
    if (e.key.toLowerCase()==='f' && !e.repeat && document.fullscreenEnabled) {
      if (document.fullscreenElement) document.exitFullscreen();
      else root.requestFullscreen();
    }
  });
  function resize() {
    const bounds = root.getBoundingClientRect();
    root.style.setProperty('--scale',Math.min(bounds.width/1920,bounds.height/1080));
  }
  resize();
  new ResizeObserver(resize).observe(root);
  new IntersectionObserver(([entry],io)=>{
    if (!entry.isIntersecting) return;
    io.disconnect();
    started=true;
    present(0);
    sync();
  },{rootMargin:'500px 0px'}).observe(root);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting && entry.intersectionRatio>.15;
    sync();
  },{threshold:[0,.16]}).observe(root);
  reduced.addEventListener('change',()=>{wanted=!reduced.matches;sync();});
  document.addEventListener('visibilitychange',sync);
})();
