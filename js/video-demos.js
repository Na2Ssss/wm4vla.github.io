// Rollout video and synchronized, action-conditioned horizon playback.
(function () {
  const { $, $$, reduced, enhanceSeg } = window.WM;
  const asset = name => 'assets/rollouts/' + name;
  const saveData = navigator.connection && navigator.connection.saveData;
  const autostart = !reduced && !saveData;

  function player(box, rate, draw) {
    const video = $('video', box), play = $('.film-toggle', box);
    const speed = $('.film-speed', box), seek = $('.film-position', box);
    const elapsed = $('.film-time', box), expand = $('.film-expand', box);
    const status = $('.film-status', box);
    const pauseIcon = $('#vfPlay .i-pause'), playIcon = $('#vfPlay .i-play');
    if (play.id !== 'vfPlay') play.append(playIcon.cloneNode(true), pauseIcon.cloneNode(true));
    let visible = false, wanted = autostart, name, enabled = true, active = false;
    let request = 0, raf = 0, scrubbing = false, pending = null;
    const time = t => box.id === 'hFilm' ? t.toFixed(2) + 's' : Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0');

    function paint() {
      const pos = video.duration ? video.currentTime / video.duration : 0;
      if (!scrubbing) seek.value = Math.round(pos * 1000);
      seek.style.setProperty('--done', 100 * pos + '%');
      elapsed.textContent = time(video.currentTime) + ' / ' + time(video.duration || 0);
      seek.setAttribute('aria-valuetext', elapsed.textContent);
    }
    function frame() {
      paint();
      if (draw && !video.requestVideoFrameCallback) draw(video.currentTime);
      if (!video.paused) raf = requestAnimationFrame(frame);
    }
    function button() {
      const playing = !video.paused;
      play.dataset.state = playing ? 'playing' : 'paused';
      play.title = playing ? 'Pause' : 'Play';
      play.setAttribute('aria-label', play.title);
      cancelAnimationFrame(raf);
      frame();
    }
    function sync() {
      const token = ++request;
      if (!enabled || !visible || document.hidden || !name) { video.pause(); return; }
      if (!active && (!saveData || wanted || pending !== null)) {
        status.hidden = true;
        active = true;
        video.preload = 'auto';
        video.src = asset(name + '.mp4');
        video.defaultPlaybackRate = video.playbackRate = rate;
      }
      if (!wanted || scrubbing) { video.pause(); return; }
      video.play().catch(err => {
        if (request !== token || err.name === 'AbortError') return;
        wanted = false;
        button();
      });
    }
    function load(next) {
      if (name === next) return;
      video.pause();
      pending = null;
      if (name) wanted = autostart;
      name = next;
      active = false;
      status.hidden = true;

      if (video.hasAttribute('src')) { video.removeAttribute('src'); video.load(); }
      sync();
    }
    function toggle() { wanted = video.paused; sync(); }
    play.onclick = toggle;
    $('.film-surface', box).onclick = toggle;
    video.addEventListener('play', button);
    video.addEventListener('pause', button);
    video.addEventListener('loadedmetadata', () => { video.playbackRate = rate; paint(); });
    video.addEventListener('error', () => {
      status.hidden = false; wanted = active = false; video.pause(); button();
    });
    if (draw && video.requestVideoFrameCallback) {
      const present = (_, meta) => { draw(meta.mediaTime); video.requestVideoFrameCallback(present); };
      video.requestVideoFrameCallback(present);
    }
    video.addEventListener('seeked', () => { paint(); if (draw) draw(video.currentTime); });
    video.addEventListener('loadeddata', () => { status.hidden = true; if (draw) draw(video.currentTime); });
    seek.onpointerdown = () => { scrubbing = true; sync(); };
    function release() { if (scrubbing) { scrubbing = false; sync(); } }
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    seek.oninput = () => {
      if (video.readyState < 1) return;
      video.currentTime = Math.min(video.duration - .001, video.duration * seek.valueAsNumber / 1000);
      paint();
    };
    speed.value = String(rate);
    speed.onchange = () => { rate = +speed.value; video.playbackRate = rate; };
    function updateFullscreen() {
      const on = document.fullscreenElement === box || box.classList.contains('film-pop');
      expand.title = on ? 'Exit full screen' : 'Full screen';
      expand.setAttribute('aria-label', expand.title);
      expand.setAttribute('aria-pressed', String(on));
    }
    expand.onclick = async () => {
      if (document.fullscreenElement === box) await document.exitFullscreen();
      else if (box.classList.contains('film-pop')) box.classList.remove('film-pop');
      else {
        try { await box.requestFullscreen(); }
        catch { box.classList.add('film-pop'); }
      }
      updateFullscreen();
    };
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { box.classList.remove('film-pop'); updateFullscreen(); }
    });
    document.addEventListener('fullscreenchange', updateFullscreen);
    document.addEventListener('visibilitychange', sync);
    new IntersectionObserver(entries => {
      visible = entries[entries.length - 1].isIntersecting;
      sync();
    }).observe(box);
    button();
    updateFullscreen();

    function seekTo(seconds) {
      if (video.readyState < 1) { pending = seconds; sync(); return; }
      video.currentTime = Math.min(video.duration - .001, seconds);
      paint();
    }
    video.addEventListener('loadedmetadata', () => {
      if (pending !== null) { seekTo(pending); pending = null; }
    });
    return { load, seek: seekTo, freeze() { wanted = false; sync(); } };
  }
  window.WM.clipPlayer = player;
  window.WM.clipAsset = asset;

  // Every decoded frame contains all six inputs, all six forecasts and one
  // recording of the same target. Changing h never seeks or restarts playback.
  const pair = $('#hFilm'), source = $('#hSource'), forecast = $('#hForecast');
  const movie = $('video', pair), swap = $('#hActual'), poster = new Image();
  const thumb = {};
  let h = 3, tick = 0, actual = false, pixels;
  function crop(canvas, id) {
    const w = 384, ht = 256;
    canvas.getContext('2d', {alpha:false}).drawImage(pixels, (id % 5) * w, Math.floor(id / 5) * ht, w, ht, 0, 0, canvas.width, canvas.height);
  }
  function update() {
    if (!pixels || (pixels === movie && movie.readyState < 2)) return;
    crop(source, actual ? 12 : h - 1);
    crop(forecast, h + 5);
    if (thumb.src) crop(thumb.src, h - 1);
    if (thumb.tgt) crop(thumb.tgt, h + 5);
    $('#hInputId').textContent = 'F' + (120 + tick - (actual ? 0 : h));
    $('#hOutputId').textContent = 'F' + (120 + tick);
    pair.dataset.frame = 120 + tick;
    pair.dataset.h = h;
  }
  function label() {
    $('#hInputName').textContent = actual ? 'Ground truth' : 'Input';
    $('#hInputT').textContent = actual ? 't' : 't − ' + h;
    swap.textContent = actual ? 'Show input' : 'Show ground truth';
    swap.setAttribute('aria-pressed', String(actual));
    update();
  }
  swap.onclick = () => { actual = !actual; label(); };
  const clip = player(pair, .5, t => {
    if (movie.readyState < 2 || movie.seeking) return;
    pixels = movie;
    tick = Math.max(0, Math.min(59, Math.floor(t * 20 + .0001)));
    update();
  });
  poster.onload = () => { if (!pixels) { pixels = poster; update(); } };
  poster.src = asset('horizons.webp');
  clip.load('horizons');
  window.WM.horizonClip = {
    select(k) { h = k; label(); },
    thumbnail(group, role, x, y, width, height, clipId) {
      const holder = window.WM.svg('foreignObject', {x, y, width, height, 'clip-path':'url(#' + clipId + ')'});
      const canvas = document.createElement('canvas');
      canvas.width = 192; canvas.height = 128;
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'display:block;width:100%;height:100%;object-fit:cover';
      holder.appendChild(canvas);
      group.appendChild(holder);
      thumb[role] = canvas;
      update();
    }
  };
})();
