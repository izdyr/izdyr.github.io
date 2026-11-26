/* ==========================================================================
   Dorsa — script.js
   1. Helpers: easing set, spring, scroll loop
   2. Microphone (asked for once, at the start)
   3. Start screen
   4. Film: opening, photos, and the moment (07)
   5. Her name (touch)
   6. Bouquet
   7. Letter + hand-drawn decorations
   8. Candles
   9. Start
   ========================================================================== */

(() => {
  'use strict';

  /* ========================================================================
     1. Helpers
     ======================================================================== */

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const seg = (v, a, b) => clamp((v - a) / (b - a));
  // time-based smoothing: identical feel at 60Hz and 120Hz
  const approach = (cur, target, dt, tau) => cur + (target - cur) * (1 - Math.exp(-dt / tau));

  const motionQuery = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = motionQuery.matches;
  motionQuery.addEventListener?.('change', (e) => { reduced = e.matches; dirty = true; });

  // cubic-bezier as a function, so scroll-driven motion uses the same curves as CSS
  function bezier(x1, y1, x2, y2) {
    const cx = 3 * x1, bx = 3 * (x2 - x1) - cx, ax = 1 - cx - bx;
    const cy = 3 * y1, by = 3 * (y2 - y1) - cy, ay = 1 - cy - by;
    const sx = (t) => ((ax * t + bx) * t + cx) * t;
    const sy = (t) => ((ay * t + by) * t + cy) * t;
    const dx = (t) => (3 * ax * t + 2 * bx) * t + cx;
    return (x) => {
      if (x <= 0) return 0;
      if (x >= 1) return 1;
      let t = x;
      for (let i = 0; i < 6; i++) {
        const d = dx(t);
        if (Math.abs(d) < 1e-6) break;
        t -= (sx(t) - x) / d;
      }
      return sy(clamp(t));
    };
  }

  // One shared easing set (same values as the CSS tokens)
  const EASE = {
    out: bezier(0.22, 1, 0.36, 1),
    inOut: bezier(0.65, 0, 0.35, 1),
    play: bezier(0.34, 1.56, 0.64, 1),
  };

  // One shared spring, used for her name, the flowers and the gift tag
  const SPRING = { stiffness: 150, damping: 14 };
  function spring(s, target, dt) {
    // sub-step so the spring behaves the same at any frame rate
    const steps = Math.ceil(dt / (1 / 120));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      const a = -SPRING.stiffness * (s.x - target) - SPRING.damping * s.v;
      s.v += a * h;
      s.x += s.v * h;
    }
    return Math.abs(s.v) > 0.02 || Math.abs(s.x - target) > 0.02;
  }

  // Scroll state, read once per frame
  const parts = [];
  let scrollTop = window.scrollY;
  let lastScroll = scrollTop;
  let scrollVel = 0;          // px per second, smoothed
  let dirty = true;
  let last = performance.now();

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000));
    last = now;
    scrollTop = window.scrollY;
    const dy = scrollTop - lastScroll;
    lastScroll = scrollTop;
    if (dy !== 0) dirty = true;
    scrollVel = approach(scrollVel, dy / dt, dt, 0.05);
    if (Math.abs(scrollVel) < 1) scrollVel = 0;
    for (const p of parts) {
      try { p.tick(now, dt, dirty); } catch (err) { console.error(err); }
    }
    dirty = false;
    requestAnimationFrame(loop);
  }

  function measureAll() {
    for (const p of parts) {
      try { p.measure(); } catch (err) { console.error(err); }
    }
    dirty = true;
  }

  const docTop = (el) => el.getBoundingClientRect().top + window.scrollY;

  // smooth programmatic scroll (cancelled if she touches or scrolls herself)
  let glideId = 0;
  function glide(to, ms) {
    const from = window.scrollY;
    const id = ++glideId;
    if (reduced) { window.scrollTo(0, to); return; }
    const t0 = performance.now();
    const cancel = () => { glideId++; };
    window.addEventListener('wheel', cancel, { once: true, passive: true });
    window.addEventListener('touchstart', cancel, { once: true, passive: true });
    const step = (now) => {
      if (id !== glideId) return;
      const t = seg(now - t0, 0, ms);
      window.scrollTo(0, lerp(from, to, EASE.inOut(t)));
      if (t < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }


  /* ========================================================================
     2. Microphone
     Asked for once at the start, then switched off (so the orange dot goes
     away) and quietly picked up again at the candles. If an iPhone ever asks
     a second time, set KEEP_MIC_OPEN to true: the stream then stays open but
     is only listened to at the candles.
     ======================================================================== */

  const KEEP_MIC_OPEN = false;
  const AUDIO = { audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } };

  const MIC = {
    supported: !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia),
    granted: false,
    stream: null,
    ctx: null,
    // created during her tap on "Begin", so iOS lets it run later without another tap
    prepareAudio() {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC || this.ctx) return;
      try { this.ctx = new AC(); this.ctx.resume(); } catch (_) { this.ctx = null; }
    },
    async ask() {
      const stream = await navigator.mediaDevices.getUserMedia(AUDIO);
      this.granted = true;
      if (KEEP_MIC_OPEN) this.stream = stream;
      else stream.getTracks().forEach((t) => t.stop());
    },
    async acquire() {
      if (this.stream && this.stream.getAudioTracks().some((t) => t.readyState === 'live')) return this.stream;
      this.stream = await navigator.mediaDevices.getUserMedia(AUDIO);
      return this.stream;
    },
    release() {
      if (KEEP_MIC_OPEN || !this.stream) return;
      this.stream.getTracks().forEach((t) => t.stop());
      this.stream = null;
    },
  };
  // if iOS suspended audio, any tap brings it back
  document.addEventListener('touchend', () => { if (MIC.ctx && MIC.ctx.state !== 'running') MIC.ctx.resume(); }, { passive: true });
  document.addEventListener('pointerdown', () => { if (MIC.ctx && MIC.ctx.state !== 'running') MIC.ctx.resume(); }, { passive: true });


  /* ========================================================================
     3. Start screen
     ======================================================================== */

  function Gate(onOpen) {
    const gate = $('.gate');
    const html = document.documentElement;
    const start = $('.gate__panel--start', gate);
    const denied = $('.gate__panel--denied', gate);
    let busy = false;

    function open() {
      gate.classList.add('is-leaving');
      html.classList.remove('is-gated');
      onOpen();
      setTimeout(() => { gate.hidden = true; }, reduced ? 50 : 1150);
    }

    async function request(btn) {
      if (busy) return;
      busy = true;
      btn.setAttribute('aria-busy', 'true');
      MIC.prepareAudio();
      if (!MIC.supported) { open(); return; }
      try {
        await MIC.ask();
        open();
      } catch (err) {
        const name = err && err.name;
        if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') {
          start.hidden = true;
          denied.hidden = false;
          $('.gate__btn', denied).focus();
        } else {
          open(); // no microphone at all: carry on, holding the candles still works
        }
      } finally {
        busy = false;
        btn.removeAttribute('aria-busy');
      }
    }

    $$('.gate__btn', gate).forEach((btn) => btn.addEventListener('click', () => request(btn)));
    requestAnimationFrame(() => $('.gate__btn', start).focus({ preventScroll: true }));
  }


  /* ========================================================================
     4. Film: opening, photos, and the moment (07)
     Scroll is measured in screens. Each photo takes 1.15 screens; the 02 clip
     takes about 1.5x that; the moment takes 6.35 (hush, stillness, fade in,
     scrub + zoom, hold, open), the longest of all.
     ======================================================================== */

  const FILM = {
    // scroll (in screens) from one frame to the next; frame 2 is the 02 clip
    steps: [1.15, 1.15, 2.0, 1.15, 1.15],
    hush: [0, 0.8], beat: [0.8, 1.15], fade: [1.15, 1.75],
    scrub: [1.75, 4.55], hold: [4.55, 5.65], open: [5.65, 6.35],
  };
  const MOMENT = {
    w: 2048, h: 1080,
    from: { x: 1024, y: 540 },
    to: { x: 1022, y: 505 },     // centred on the two of you
    zoom: 1.95,                  // agreed: about 1.9–2.0x, never far enough to show the logo
    clipFrom: 0, clipTo: 4.0, clipHold: 4.5,   // seconds within videos/moment.mp4 (1.5s → 5.5s → 6.0s of 07)
  };
  // steady at first, then slower and slower
  const zoomEase = (t) => 1 - Math.pow(1 - t, 2.6);

  // A muted clip played by scroll: loaded fully into memory first, then its time
  // eases toward the scroll target (time-based) and the video seeks to follow.
  function Scrubber(video) {
    let ready = false, loading = false, t = 0, init = false;
    return {
      load() {
        if (loading || reduced || !video) return;
        loading = true;
        const src = video.dataset.src;
        video.addEventListener('loadeddata', () => {
          const p = video.play();
          const settle = () => { video.pause(); video.currentTime = t; ready = true; video.classList.add('is-ready'); dirty = true; };
          if (p && p.then) p.then(settle, settle); else settle();
        }, { once: true });
        fetch(src)
          .then((r) => { if (!r.ok) throw new Error(r.status); return r.blob(); })
          .then((b) => { video.src = URL.createObjectURL(b); video.load(); })
          .catch(() => { video.src = src; video.load(); });
      },
      step(target, dt, tau = 0.12) {
        if (!init) { t = target; init = true; }
        t = approach(t, target, dt, tau);
        return Math.abs(t - target) > 0.004;
      },
      show() {
        if (ready && !video.seeking && Math.abs(video.currentTime - t) > 1 / 90) video.currentTime = t;
      },
      reset() { init = false; },
      get time() { return t; },
    };
  }

  function Film() {
    const el = $('#film');
    const stage = $('.film__stage', el);
    const frames = $$('.frame', el);
    const N = frames.length;                 // hero + photos (07 is the moment)
    const media = frames.map((f) => $('.frame__media', f));
    const shade = frames.map((f) => $('.frame__shade', f));
    const imgs = frames.map((f) => $('.frame__img', f));
    const heroText = $('.hero-text', el);
    const progress = $('.film__progress', el);
    const bar = $('span', progress);
    const hush = $('.film__hush', el);
    const moment = $('.moment', el);
    const mMedia = $('.moment__media', moment);
    const mFinal = $('.moment__media--final', moment);
    const video = $('.moment__video', moment);
    const vignette = $('.moment__vignette', moment);
    const RUN = FILM.steps.reduce((a, b) => a + b, 0);   // screens before the moment
    const TOTAL = RUN + FILM.open[1];
    const momentClip = Scrubber(video);
    // clips inside the photo sequence (02)
    const clips = frames.map((f) => {
      const v = $('.frame__video', f);
      if (!v) return null;
      return { scrub: Scrubber(v), length: +f.dataset.clipLength || 0, poster: $('img.frame__img', f) };
    });
    // screens -> frame position (0..N-1), honouring each frame's own length
    const toF = (s) => {
      let acc = 0;
      for (let k = 0; k < FILM.steps.length; k++) {
        const len = FILM.steps[k];
        if (s < acc + len) return k + Math.max(0, s - acc) / len;
        acc += len;
      }
      return N - 1;
    };

    let top = 0, range = 1, W = 1, H = 1, active = true;
    const sm = { z: 1, v: 0, d: 0, init: false };

    function fit() {
      W = stage.clientWidth;
      H = stage.clientHeight;
      const wide = W > H;
      frames.forEach((f, k) => {
        f.style.setProperty('--pos', (wide ? f.dataset.posWide : f.dataset.pos) || '50% 50%');
        if (k === 0) return;
        // never blow a photo up: if covering the screen would enlarge it too much, show it whole
        const iw = +imgs[k].getAttribute('width');
        const ih = +imgs[k].getAttribute('height');
        f.classList.toggle('is-contain', Math.max(W / iw, H / ih) > 0.75);
      });
    }

    function load(k) {
      const img = imgs[k];
      if (img && img.dataset.srcset) {
        img.srcset = img.dataset.srcset;
        delete img.dataset.srcset;
      }
    }

    // where the clip sits on screen for a given zoom (z) and drift (d)
    function placeMoment(node, z, d) {
      const base = Math.max(W / MOMENT.w, 0.0001);
      const S = base * z;
      const k = seg(z, 1, MOMENT.zoom);
      const fx = lerp(MOMENT.from.x, MOMENT.to.x, k) + d * 8;
      const fy = lerp(MOMENT.from.y, MOMENT.to.y, k);
      let tx = W / 2 - fx * S;
      let ty = H / 2 - fy * S;
      tx = clamp(tx, W - MOMENT.w * S, 0);
      if (MOMENT.h * S > H) ty = clamp(ty, H - MOMENT.h * S, 0);
      node.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${S.toFixed(5)})`;
    }

    const io = new IntersectionObserver(([e]) => { active = e.isIntersecting; dirty = true; });
    io.observe(el);

    return {
      // as soon as she taps Begin: both clips, fully, so there's never a black frame
      startLoading() {
        clips.forEach((c) => c && c.scrub.load());
        momentClip.load();
      },
      measure() {
        top = docTop(el);
        range = Math.max(1, el.offsetHeight - stage.offsetHeight);
        fit();
        sm.init = false;
        momentClip.reset();
        clips.forEach((c) => {
          if (!c) return;
          c.scrub.reset();
          // reduced motion: a single still frame from the clip
          if (reduced && c.poster.dataset.still && !c.poster.src.endsWith(c.poster.dataset.still)) c.poster.src = c.poster.dataset.still;
        });
      },
      tick(now, dt, changed) {
        if (!active) return;
        const p = clamp((scrollTop - top) / range);
        const s = p * TOTAL;
        const f = toF(s);
        const m = s - RUN;                          // position within the moment (screens)

        /* ---- the moment (07) ---- */
        const hushIn = EASE.inOut(seg(m, ...FILM.hush));
        const hushOut = EASE.inOut(seg(m, ...FILM.fade));
        const hushO = hushIn * (1 - hushOut);
        const momentOn = m > FILM.hush[1] - 0.05;

        // scroll targets
        const scrubT = seg(m, ...FILM.scrub);
        const holdT = EASE.inOut(seg(m, ...FILM.hold));
        const openT = EASE.inOut(seg(m, ...FILM.open));
        const zT = 1 + (MOMENT.zoom - 1) * zoomEase(scrubT) + 0.03 * holdT;
        const tT = lerp(MOMENT.clipFrom, MOMENT.clipTo, scrubT) + (MOMENT.clipHold - MOMENT.clipTo) * holdT;
        const vT = zoomEase(scrubT) * (1 - openT);
        const dT = holdT;

        // ease toward them, time-based, so it never jumps
        if (!sm.init) { sm.z = zT; sm.v = vT; sm.d = dT; sm.init = true; }
        sm.z = approach(sm.z, zT, dt, 0.16);
        sm.v = approach(sm.v, vT, dt, 0.2);
        sm.d = approach(sm.d, dT, dt, 0.3);
        const tMoving = momentClip.step(tT, dt);
        const settling = tMoving || Math.abs(sm.z - zT) > 0.0005 || Math.abs(sm.v - vT) > 0.002;

        // clips in the sequence: time follows scroll from the moment the wipe begins, and
        // reaches its last frame while it still fills the screen (then holds as the next photo arrives)
        let clipMoving = false;
        clips.forEach((c, k) => {
          if (!c) return;
          const target = seg(f, k - 0.7, k + 0.4) * c.length;
          if (c.scrub.step(target, dt)) clipMoving = true;
        });

        if (!changed && !(momentOn && settling) && !clipMoving) return;

        hush.style.visibility = hushO > 0.001 ? 'visible' : 'hidden';
        hush.style.opacity = hushO.toFixed(3);
        moment.style.visibility = momentOn ? 'visible' : 'hidden';

        if (momentOn) {
          if (reduced) {
            // a slow crossfade from the full frame to the final framing, then the hold
            placeMoment(mMedia, 1, 0);
            placeMoment(mFinal, MOMENT.zoom, 0);
            const c = EASE.inOut(scrubT);
            mFinal.style.opacity = c.toFixed(3);
            vignette.style.opacity = (c * (1 - openT)).toFixed(3);
          } else {
            placeMoment(mMedia, sm.z, sm.d);
            mFinal.style.opacity = 0;
            vignette.style.opacity = sm.v.toFixed(3);
            momentClip.show();
          }
        }

        /* ---- opening + photos ---- */
        const reveal = frames.map((_, k) => (k === 0 ? 1 : EASE.inOut(seg(f, k - 1 + 0.3, k))));
        for (let k = 0; k < N; k++) {
          if (f > k - 2.6) load(k);
          if (clips[k] && f > k - 1.3 && f < k + 1.05) clips[k].scrub.show();
          const e = reveal[k];
          const covered = k < N - 1 ? reveal[k + 1] : 0;
          const show = e > 0 && covered < 1 && hushIn < 1;
          frames[k].style.visibility = show ? 'visible' : 'hidden';
          if (!show) continue;

          if (reduced) {
            frames[k].style.clipPath = 'none';
            frames[k].style.opacity = k === 0 ? 1 : e;
            media[k].style.transform = 'none';
            shade[k].style.opacity = 0;
            continue;
          }
          frames[k].style.opacity = 1;

          // the wipe: a gently tilted edge rising from below, tilt alternating photo to photo
          if (k > 0 && e < 1) {
            const T = 12;
            const Y = (1 - e) * (100 + T) - T / 2;
            const a = (k % 2 ? 1 : -1) * (T / 2);
            frames[k].style.clipPath = `polygon(0 ${Y + a}%, 100% ${Y - a}%, 100% 100%, 0 100%)`;
          } else {
            frames[k].style.clipPath = 'none';
          }

          // slow push-in across its whole time on screen, plus a little parallax;
          // the last photo slows right down as the room goes quiet
          let life = k === 0 ? seg(f, 0, 1) : seg(f, k - 0.7, k + 1);
          if (k === N - 1) life = seg(f, k - 0.7, k + 1) + 0.12 * EASE.out(seg(m, ...FILM.hush));
          let scale = 1 + 0.08 * life;
          let y = (1 - e) * 7 - covered * 7;
          if (k === 0) { scale = 1 - 0.05 * covered; y = -covered * 5; }
          media[k].style.transform = `translate3d(0, ${y.toFixed(3)}%, 0) scale(${scale.toFixed(4)})`;
          shade[k].style.opacity = (covered * 0.5).toFixed(3);
        }

        // her name lifts away as the first photo arrives
        const n = seg(f, 0.05, 0.75);
        heroText.style.opacity = (1 - n).toFixed(3);
        heroText.style.transform = reduced ? 'none' : `translate3d(0, ${(-n * 48).toFixed(2)}px, 0)`;
        // the progress line steps aside for the moment, and returns as it opens up
        progress.style.opacity = (1 - seg(m, 0, 0.6) + openT).toFixed(3);
        bar.style.transform = `scaleY(${p.toFixed(4)})`;
      },
    };
  }


  /* ========================================================================
     5. Her name: dragging a finger across it makes the letters lean
     ======================================================================== */

  function Name() {
    const name = $('.name');
    const letters = $$('.name__l', name);
    const st = letters.map(() => ({ x: 0, v: 0 }));
    let rects = [];
    let lastX = null, lastT = 0, moving = false;

    const measure = () => {
      rects = letters.map((l) => {
        const r = l.getBoundingClientRect();
        return { cx: r.left + r.width / 2, w: r.width };
      });
    };

    function move(e) {
      if (reduced) return;
      const now = performance.now();
      if (lastX === null) { lastX = e.clientX; lastT = now; measure(); return; }
      const vx = ((e.clientX - lastX) / Math.max(8, now - lastT)) * 1000;
      lastX = e.clientX;
      lastT = now;
      rects.forEach((r, i) => {
        const d = Math.abs(e.clientX - r.cx) / (r.w * 0.9);
        if (d < 1) st[i].v = clamp(st[i].v + vx * 0.05 * (1 - d), -420, 420);
      });
      moving = true;
    }
    const end = () => { lastX = null; };

    name.addEventListener('pointerdown', (e) => { lastX = null; move(e); }, { passive: true });
    name.addEventListener('pointermove', move, { passive: true });
    name.addEventListener('pointerleave', end, { passive: true });
    name.addEventListener('pointerup', end, { passive: true });
    name.addEventListener('pointercancel', end, { passive: true });

    return {
      measure() {},
      tick(now, dt) {
        if (!moving) return;
        let any = false;
        st.forEach((s, i) => {
          if (spring(s, 0, dt)) any = true;
          const x = clamp(s.x, -24, 24);
          letters[i].style.transform = `rotate(${x.toFixed(2)}deg) skewX(${(-x * 0.35).toFixed(2)}deg)`;
        });
        if (!any) {
          moving = false;
          letters.forEach((l, i) => { st[i].x = st[i].v = 0; l.style.transform = ''; });
        }
      },
    };
  }


  /* ========================================================================
     6. Bouquet
     ======================================================================== */

  // image: [width, height, stem anchor x, stem anchor y] (anchor as fraction of the image)
  const FLOWER = {
    'blossom':      [610, 1300, 0.40, 0.93],
    'gypsophila':   [309, 972, 0.40, 0.88],
    'roses':        [553, 698, 0.30, 0.86],
    'lily-white':   [649, 982, 0.50, 0.80],
    'lily-spotted': [615, 885, 0.49, 0.82],
    'lily-pink':    [699, 621, 0.48, 0.72],
  };

  // in arrival order; lilies last. h = height in bouquet units, rot = resting angle,
  // lift = distance above the tie for flowers without a stem, side = where it comes from
  const PIECES = [
    { im: 'blossom',      h: 1040, rot: -12, side: -1, z: 1 },
    { im: 'blossom',      h: 760,  rot: 27,  side: 1,  z: 1, mir: 1 },
    { im: 'gypsophila',   h: 900,  rot: -33, side: -1, z: 2 },
    { im: 'gypsophila',   h: 820,  rot: 20,  side: 1,  z: 2, mir: 1 },
    { im: 'roses',        h: 640,  rot: -44, side: -1, z: 3 },
    { im: 'roses',        h: 540,  rot: 36,  side: 1,  z: 4, mir: 1 },
    { im: 'lily-spotted', h: 560,  rot: 38,  side: 1,  z: 4, mir: 1 },
    { im: 'lily-white',   h: 1060, rot: -10, side: 0,  z: 5 },
    { im: 'lily-spotted', h: 780,  rot: 9,   side: 1,  z: 6 },
    { im: 'lily-pink',    h: 230,  rot: -30, side: -1, z: 7, mir: 1, lift: 540 },
    { im: 'lily-pink',    h: 330,  rot: 6,   side: 0,  z: 8, lift: 430 },
  ];
  const TIE = { x: 500, y: 880 };

  function Bouquet() {
    const el = $('#bouquet');
    const stage = $('.bouquet__stage', el);
    const arr = $('.bouquet__arr', el);
    const svg = $('.ribbon', arr);
    const knotGroup = $('.ribbon__knot-group', svg);
    const bands = $$('.ribbon__band', svg);
    const shadow = $('.ribbon__shadow', svg);
    const knot = $('.ribbon__knot', svg);
    const string = $('.ribbon__string', svg);
    const tag = $('.tag', stage);
    let top = 0, range = 1, k = 1, ox = 0, oy = 0, active = false;
    const tagSwing = { x: 0, v: 0 };

    knotGroup.setAttribute('transform', `translate(${TIE.x} ${TIE.y})`);

    const pieces = PIECES.map((p, i) => {
      const [iw, ih, fx, fy] = FLOWER[p.im];
      const h = p.h;
      const w = (h * iw) / ih;
      const img = new Image();
      img.className = 'bloom';
      img.alt = '';
      img.decoding = 'async';
      img.loading = 'lazy';
      img.width = Math.round(w);
      img.height = Math.round(h);
      img.src = `images/${p.im}.webp`;
      img.style.width = `${w}px`;
      img.style.height = `${h}px`;
      img.style.zIndex = p.z;
      const ax = fx * w, ay = fy * h;
      img.style.transformOrigin = `${ax}px ${ay}px`;
      arr.insertBefore(img, svg);
      const lift = p.lift || 0;
      const r = (p.rot * Math.PI) / 180;
      return {
        ...p, img, w, h, ax, ay, i,
        px: TIE.x + Math.sin(r) * lift,       // pivot (where the stem passes the tie)
        py: TIE.y - Math.cos(r) * lift,
        sway: { x: 0, v: 0 },
        phase: i * 1.7,
        flex: 0.6 + (h / 940) * 0.6,
        head: { x: (0.5 - fx) * w * (p.mir ? -1 : 1), y: (0.28 - fy) * h },
      };
    });
    const count = pieces.length;

    // pointer: flowers lean away from her finger; dragging across ruffles them
    let pLast = null;
    function touch(e, down) {
      if (reduced || !active) return;
      const rect = stage.getBoundingClientRect();
      const ux = (e.clientX - rect.left - ox) / k;
      const uy = (e.clientY - rect.top - oy) / k;
      const now = performance.now();
      let vx = 0;
      if (pLast && !down) vx = ((ux - pLast.x) / Math.max(8, now - pLast.t)) * 1000;
      pLast = { x: ux, t: now };
      for (const p of pieces) {
        const a = ((p.rot + p.sway.x) * Math.PI) / 180;
        const hx = p.px + p.head.x * Math.cos(a) - p.head.y * Math.sin(a);
        const hy = p.py + p.head.x * Math.sin(a) + p.head.y * Math.cos(a);
        const d = Math.hypot(hx - ux, hy - uy);
        const R = 300;
        if (d > R) continue;
        const f = 1 - d / R;
        const dir = Math.sign(hx - ux) || 1;
        p.sway.v = clamp(p.sway.v + dir * f * (down ? 70 : 10) + vx * 0.012 * f, -160, 160);
      }
      tagSwing.v += vx * 0.004;
    }
    stage.addEventListener('pointerdown', (e) => touch(e, true), { passive: true });
    stage.addEventListener('pointermove', (e) => touch(e, false), { passive: true });
    stage.addEventListener('pointerleave', () => { pLast = null; }, { passive: true });

    const io = new IntersectionObserver(([e]) => { active = e.isIntersecting; dirty = true; }, { rootMargin: '50% 0px' });
    io.observe(el);

    return {
      measure() {
        top = docTop(el);
        range = Math.max(1, el.offsetHeight - stage.offsetHeight);
        const W = stage.clientWidth, H = stage.clientHeight;
        const wide = W > H;
        // on a phone the bouquet fills most of the screen and may run past the edges
        k = wide ? Math.min((H * 0.98) / 1300, (W * 0.9) / 1000) : Math.min((W * 1.5) / 1000, (H * 1.02) / 1300);
        ox = (W - 1000 * k) / 2;
        oy = H * (wide ? 0.54 : 0.5) - 600 * k;
        arr.style.transform = `translate3d(${ox}px, ${oy}px, 0) scale(${k})`;
      },
      tick(now, dt, changed) {
        if (!active) return;
        const p = clamp((scrollTop - top) / range);
        const still = reduced;
        const pf = still ? 1 : seg(p, 0.02, 0.6);
        const pr = still ? 1 : seg(p, 0.6, 0.78);
        const pt = still ? 1 : seg(p, 0.78, 0.84);
        const t = now / 1000;
        const vel = clamp(scrollVel, -4000, 4000);
        let swaySum = 0;

        for (const pc of pieces) {
          const start = (pc.i / (count - 1)) * 0.74;
          const e = seg(pf, start, start + 0.26);
          const ke = EASE.play(e);
          let x = 0, y = 0, rot = pc.rot;
          if (!still) {
            const sx = pc.side === 0 ? 0 : pc.side * 680;
            const sy = pc.side === 0 ? 980 : 620;
            x = sx * (1 - ke);
            y = sy * (1 - ke);
            rot += (pc.side === 0 ? 10 : pc.side * 30) * (1 - ke);
            // alive: scroll speed sets it swaying, the spring brings it home
            pc.sway.v += vel * dt * 0.05 * pc.flex * (pc.i % 2 ? 1 : 0.8);
            spring(pc.sway, 0, dt);
            pc.sway.x = clamp(pc.sway.x, -14, 14);
            const idle = Math.sin(t * 0.8 + pc.phase) * 0.55 * pc.flex * e;
            rot += (pc.sway.x + idle) * e;
            swaySum += pc.sway.x;
          }
          const tx = pc.px - pc.ax + x;
          const ty = pc.py - pc.ay + y;
          pc.img.style.opacity = still ? 1 : seg(e, 0, 0.22).toFixed(3);
          pc.img.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotate(${rot.toFixed(2)}deg)${pc.mir ? ' scaleX(-1)' : ''}`;
        }

        // ribbon draws itself around the stems
        if (changed) {
          bands.forEach((b) => {
            const d = seg(pr, +b.dataset.from, +b.dataset.to);
            b.style.strokeDashoffset = (1 - EASE.inOut(d)).toFixed(4);
          });
          shadow.style.strokeDashoffset = (1 - EASE.inOut(seg(pr, 0, 0.36))).toFixed(4);
          knot.style.opacity = seg(pr, 0.6, 0.8).toFixed(3);
        }

        // the tag with her name hangs from the knot on a string, and swings with the flowers
        const W = stage.clientWidth;
        const tagX = ox + TIE.x * k + Math.min(52, W * 0.11);
        const tagY = oy + TIE.y * k + 56;
        if (!still) {
          tagSwing.v += -vel * dt * 0.03 - swaySum * dt * 0.6;
          spring(tagSwing, 0, dt);
        }
        const swing = clamp(tagSwing.x, -26, 26) + 14;
        const tShow = EASE.out(pt);
        tag.style.opacity = tShow.toFixed(3);
        tag.style.transform = `translate3d(${(tagX - 16).toFixed(1)}px, ${(tagY - 33 + (1 - tShow) * -14).toFixed(1)}px, 0) rotate(${swing.toFixed(2)}deg)`;
        string.setAttribute('x2', ((tagX - ox) / k - TIE.x).toFixed(1));
        string.setAttribute('y2', ((tagY - oy) / k - TIE.y).toFixed(1));
        string.style.opacity = tShow.toFixed(3);
      },
    };
  }


  /* ========================================================================
     7. Letter + hand-drawn decorations
     ======================================================================== */

  // small seeded random, so every stroke is slightly imperfect but stable
  const rand = (seed) => () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  function Decor() {
    const spans = $$('.deco');
    const paras = [...new Set(spans.map((s) => s.closest('p')))];
    const NS = 'http://www.w3.org/2000/svg';

    function path(svg, d, cls, ms, delay) {
      const p = document.createElementNS(NS, 'path');
      p.setAttribute('d', d);
      p.setAttribute('pathLength', '1');
      p.setAttribute('class', cls);
      p.style.setProperty('--d', `${Math.round(ms)}ms`);
      p.style.setProperty('--delay', `${Math.round(delay)}ms`);
      svg.appendChild(p);
      return p;
    }

    function build(p) {
      const old = $('.deco-ink', p);
      const wasDrawn = old && old.classList.contains('is-drawn');
      if (old) old.remove();
      const svg = document.createElementNS(NS, 'svg');
      svg.setAttribute('class', 'deco-ink');
      svg.setAttribute('aria-hidden', 'true');
      svg.setAttribute('width', p.offsetWidth);
      svg.setAttribute('height', p.offsetHeight);
      const pr = p.getBoundingClientRect();
      let delay = 350;
      $$('.deco', p).forEach((span, si) => {
        const type = span.dataset.deco;
        const rnd = rand(97 + si * 31 + span.textContent.length * 7);
        const rects = [...span.getClientRects()].filter((r) => r.width > 2);
        if (type === 'circle') {
          const r = rects[0];
          if (!r) return;
          const cx = r.left - pr.left + r.width / 2;
          const cy = r.top - pr.top + r.height * 0.55;
          const rx = r.width / 2 + 8, ry = r.height / 2 + 4;
          let d = '';
          const turns = 1.12;
          for (let i = 0; i <= 48; i++) {
            const a = -2.3 + (i / 48) * Math.PI * 2 * turns;
            const wob = 1 + (rnd() - 0.5) * 0.05 + (i / 48) * 0.06;
            const x = cx + Math.cos(a) * rx * wob;
            const y = cy + Math.sin(a) * ry * wob;
            d += `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)} `;
          }
          path(svg, d, 'ink-circle', 1100, delay);
          delay += 1100;
          return;
        }
        rects.forEach((r) => {
          const x0 = r.left - pr.left - 3;
          const x1 = r.right - pr.left + 3;
          const w = x1 - x0;
          if (type === 'hl') {
            const yc = r.top - pr.top + r.height * 0.58;
            const j = () => (rnd() - 0.5) * 2.2;
            // round marker ends sit just inside the words, never on neighbouring punctuation
            const cap = r.height * 0.31;
            const a0 = r.left - pr.left + cap * 0.55;
            const a1 = r.right - pr.left - cap * 0.55;
            const d = `M${a0.toFixed(1)} ${(yc + j()).toFixed(1)} C${(a0 + (a1 - a0) * 0.35).toFixed(1)} ${(yc - 1.2 + j()).toFixed(1)} ${(a0 + (a1 - a0) * 0.7).toFixed(1)} ${(yc + 1.2 + j()).toFixed(1)} ${a1.toFixed(1)} ${(yc + j()).toFixed(1)}`;
            const el = path(svg, d, 'ink-hl', 380 + w * 1.6, delay);
            el.style.strokeWidth = `${(r.height * 0.62).toFixed(1)}px`;
            delay += 260 + w * 1.4;
          } else if (type === 'ul') {
            const y = r.bottom - pr.top + 1;
            const steps = Math.max(2, Math.round(w / 13));
            let d = `M${x0.toFixed(1)} ${y.toFixed(1)}`;
            for (let i = 1; i <= steps; i++) {
              const x = x0 + (w * i) / steps;
              const xm = x0 + (w * (i - 0.5)) / steps;
              const ym = y + (i % 2 ? 1.6 : -1.6) + (rnd() - 0.5) * 0.9;
              d += ` Q${xm.toFixed(1)} ${ym.toFixed(1)} ${x.toFixed(1)} ${(y + (rnd() - 0.5) * 0.8).toFixed(1)}`;
            }
            path(svg, d, 'ink-ul', 420 + w * 1.7, delay);
            delay += 280 + w * 1.5;
          }
        });
      });
      p.appendChild(svg);
      if (wasDrawn) {
        $$('path', svg).forEach((x) => x.style.setProperty('--d', '1ms'));
        $$('path', svg).forEach((x) => x.style.setProperty('--delay', '0ms'));
        svg.classList.add('is-drawn');
      }
    }

    return {
      reveal(p) {
        const svg = $('.deco-ink', p);
        if (svg) requestAnimationFrame(() => svg.classList.add('is-drawn'));
      },
      measure() { paras.forEach(build); },
      tick() {},
    };
  }

  function Letter(decor) {
    const el = $('#letter');
    const stage = $('.letter__stage', el);
    const ghost = $('.env-ghost', stage);
    const envParts = ['.env-shadow', '.env-back', '.env-front'].map((s) => $(s, stage));
    const flap = $('.flap', stage);
    const seal = $('.seal', stage);
    const sheet = $('.sheet', stage);
    const inner = $('.sheet__inner', sheet);
    const salute = $('.salute', sheet);
    const lily = $('.pressed', sheet);
    const reading = $('.reading');
    let top = 0, range = 1, W = 1, H = 1, env = { x: 0, y: 0, w: 1, h: 1 }, active = false;

    // phases of the scroll (0..1 over the pinned stretch)
    const PH = { seal: [0, 0.07], flap: [0.05, 0.27], rise: [0.25, 0.45], grow: [0.43, 0.62], read: 0.635 };

    seal.addEventListener('click', () => {
      glide(top + range * PH.read, 2600);
    });

    const io = new IntersectionObserver(([e]) => { active = e.isIntersecting; dirty = true; }, { rootMargin: '20% 0px' });
    io.observe(el);

    // paragraphs fade up as she reaches them; their decorations are drawn in
    const pio = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        if (e.target.tagName === 'P') decor.reveal(e.target);
        pio.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.15 });
    $$('.reading__inner > p, .reading__inner > .press').forEach((p) => pio.observe(p));

    return {
      measure() {
        top = docTop(el);
        W = stage.clientWidth;
        H = stage.clientHeight;
        range = Math.max(1, el.offsetHeight - H);
        env = { x: ghost.offsetLeft, y: ghost.offsetTop, w: ghost.offsetWidth, h: ghost.offsetHeight };
        // the reading view continues exactly where the full-screen page leaves off
        const off = inner.offsetTop + salute.offsetTop + salute.offsetHeight + 28;
        const cut = Math.max(0, H - off);
        reading.style.marginTop = `${-cut}px`;
        reading.style.setProperty('--cut', `${cut}px`);
      },
      tick(now, dt, changed) {
        if (!changed || !active) return;
        const p = clamp((scrollTop - top) / range);

        if (reduced) {
          // simple crossfade: envelope out, page in
          const c = seg(p, 0.1, 0.5);
          sheet.style.transform = 'none';
          sheet.style.clipPath = 'none';
          sheet.style.opacity = c.toFixed(3);
          lily.style.transform = 'none';
          [...envParts, flap, seal].forEach((n) => { n.style.opacity = (1 - c).toFixed(3); n.style.transform = 'none'; });
          seal.style.pointerEvents = c > 0.5 ? 'none' : '';
          return;
        }
        sheet.style.opacity = 1;

        const sealT = EASE.out(seg(p, ...PH.seal));
        const flapT = EASE.inOut(seg(p, ...PH.flap));
        const riseT = EASE.inOut(seg(p, ...PH.rise));
        const growT = EASE.inOut(seg(p, ...PH.grow));

        // 1. the seal lifts away
        seal.style.opacity = (1 - sealT).toFixed(3);
        seal.style.transform = `translate3d(0, ${(-sealT * 34).toFixed(1)}px, 0) rotate(${(-sealT * 14).toFixed(1)}deg) scale(${(1 + sealT * 0.12).toFixed(3)})`;
        seal.style.pointerEvents = sealT > 0.3 ? 'none' : '';

        // 2. the flap opens in 3D
        const angle = flapT * 180;
        flap.style.transform = `perspective(1000px) rotateX(${angle.toFixed(2)}deg)`;
        flap.classList.toggle('is-open', angle > 90);

        // 3. the letter rises out, 4. then grows into the reading page
        const s0 = (env.w * 0.9) / W;
        const x0 = env.x + env.w * 0.05;
        const y0 = env.y + env.h * 0.07;
        const up = env.h * 0.92;
        const ry = y0 - up * riseT;
        const s = lerp(s0, 1, growT);
        const tx = lerp(x0, 0, growT);
        const ty = lerp(ry, 0, growT);
        sheet.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${s.toFixed(5)})`;
        // only the part above the envelope's pocket is visible until it grows
        const visibleBottom = lerp(env.y + env.h * 0.96, H + 2, growT);
        const cutLocal = Math.max(0, H - (visibleBottom - ty) / s);
        sheet.style.clipPath = flapT < 0.5 ? 'inset(0 0 100% 0)' : `inset(0 0 ${cutLocal.toFixed(1)}px 0)`;

        // the envelope falls away beneath the growing page
        const fall = growT;
        [...envParts, flap].forEach((n) => { n.style.opacity = (1 - fall).toFixed(3); });
        const drop = `translate3d(0, ${(fall * env.h * 0.7).toFixed(1)}px, 0)`;
        envParts.forEach((n) => { n.style.transform = drop; });
        flap.style.translate = `0 ${(fall * env.h * 0.7).toFixed(1)}px`;

        // the pressed lily slides out with the letter and comes to rest in the corner
        const l = EASE.out(seg(p, PH.rise[0] + 0.03, PH.grow[1]));
        lily.style.transform = `translate3d(${((1 - l) * -38).toFixed(1)}%, ${((1 - l) * 70).toFixed(1)}%, 0) rotate(${((1 - l) * 26).toFixed(1)}deg)`;
      },
    };
  }


  /* ========================================================================
     8. Candles
     ======================================================================== */

  // smooth 1D value noise, for natural flicker
  const noise = (() => {
    const r = new Float32Array(256).map(() => Math.random());
    return (x) => {
      const i = Math.floor(x), f = x - i;
      const a = r[i & 255], b = r[(i + 1) & 255];
      const u = f * f * (3 - 2 * f);
      return a + (b - a) * u - 0.5;
    };
  })();

  function Candles() {
    const el = $('#candles');
    const stage = $('.cake__stage', el);
    const cv = $('.cake__canvas', stage);
    const ctx = cv.getContext('2d');
    const holdEl = $('.cake__hold', stage);
    const ui = $('.cake__ui', stage);
    const hint = $('.cake__hint', stage);
    const after = $('.cake__after', stage);
    const dimEl = $('.dim');
    let W = 1, H = 1, dpr = 1, top = 0, vh = 1, visible = false;
    let candles = [];
    let state = 'lit';          // lit -> dark -> lights (-> relit -> lights ...)
    let outAt = 0, lightsAt = 0, lights = 0, shownAfter = false;
    let breath = 0, react = 0, holdOn = false, holdBreath = 0, progress = 0, meter = 0;
    let dimScroll = 0, lastDim = -1;
    let arrivedAt = 0, lastBreathAt = 0, hintOn = false;

    // microphone, listened to only here
    let mic = null;   // { an, src, buf, sr, base, calib, n }
    let micPending = false;
    let steady = 0, lastF = 0;

    const COLORS = [[232, 180, 168], [188, 207, 216]]; // blush, sea
    // how far her breath must build before each candle goes out: middle first, then outwards
    const ORDER = [8, 9, 7, 2, 14, 3, 10, 13, 1, 6, 15, 4, 11, 0, 16, 5, 12];

    function layout() {
      const rect = stage.getBoundingClientRect();
      W = rect.width;
      H = rect.height;
      dpr = Math.min(3, window.devicePixelRatio || 1);
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cw = Math.min(W * 0.9, 620);
      const cx = W / 2;
      const base = Math.min(H * 0.74, H - 170);
      const rows = [
        { n: 5, s: 0.8, y: base - cw * 0.17 },
        { n: 6, s: 0.9, y: base - cw * 0.085 },
        { n: 6, s: 1, y: base },
      ];
      const old = candles;
      candles = [];
      let idx = 0;
      rows.forEach((row, ri) => {
        const gap = (cw * row.s) / row.n;
        for (let i = 0; i < row.n; i++) {
          const x = cx + (i - (row.n - 1) / 2) * gap + (ri === 1 ? gap * 0.22 : ri === 0 ? -gap * 0.1 : 0);
          const prev = old[idx];
          candles.push({
            x,
            y: row.y,
            h: cw * 0.2 * row.s * (0.92 + ((idx * 37) % 10) / 60),
            w: cw * 0.044 * row.s,
            s: row.s,
            col: COLORS[idx % 2],
            seed: idx * 13.7,
            need: 0.05 + (ORDER.indexOf(idx) / (ORDER.length - 1)) * 0.93,
            flame: prev ? prev.flame : 1,
            out: prev ? prev.out : false,
            outAt: prev ? prev.outAt : 0,
            ignite: prev ? prev.ignite : 0,
            smoke: prev ? prev.smoke : [],
            drip: ((idx * 29) % 7) / 7,
            lean: (x - cx) / cw,
          });
          idx++;
        }
      });
      vh = window.innerHeight;
      this_meter.y = base + Math.min(46, cw * 0.09);
      this_meter.w = cw * 0.46;
      this_meter.x = cx;
    }
    const this_meter = { x: 0, y: 0, w: 0 };

    /* ---- input: press and hold (the quiet backup) ---- */
    const canBlow = () => (state === 'lit' || state === 'relit') && dimScroll > 0.55;
    holdEl.addEventListener('pointerdown', (e) => {
      holdOn = true;
      try { holdEl.setPointerCapture(e.pointerId); } catch (_) { /* fine */ }
    });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach((t) => holdEl.addEventListener(t, () => { holdOn = false; }));
    holdEl.addEventListener('contextmenu', (e) => e.preventDefault());
    holdEl.addEventListener('keydown', (e) => {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); holdOn = true; }
    });
    holdEl.addEventListener('keyup', (e) => {
      if (e.key === ' ' || e.key === 'Enter') holdOn = false;
    });
    holdEl.addEventListener('blur', () => { holdOn = false; });

    /* ---- input: microphone ---- */
    async function startMic() {
      if (mic || micPending || !MIC.granted || !MIC.ctx) return;
      micPending = true;
      try {
        const stream = await MIC.acquire();
        if (MIC.ctx.state !== 'running') { try { await MIC.ctx.resume(); } catch (_) { /* a tap will resume it */ } }
        const src = MIC.ctx.createMediaStreamSource(stream);
        const an = MIC.ctx.createAnalyser();
        an.fftSize = 2048;
        src.connect(an);
        mic = { an, src, buf: new Float32Array(an.fftSize), sr: MIC.ctx.sampleRate, base: 0, calib: 0, n: 0 };
      } catch (_) {
        mic = null; // holding still works
      } finally {
        micPending = false;
      }
    }
    function stopMic() {
      if (mic) { try { mic.src.disconnect(); } catch (_) { /* fine */ } }
      mic = null;
      MIC.release();
    }

    // pitch: normalised autocorrelation, first strong peak
    const nsdf = new Float32Array(400);
    function pitch(buf, sr) {
      const n = 1024;
      const minLag = Math.floor(sr / 2400), maxLag = Math.min(399, Math.ceil(sr / 240));
      let best = 0;
      for (let lag = minLag; lag <= maxLag; lag++) {
        let ac = 0, e = 0;
        for (let i = 0; i < n; i++) {
          const a = buf[i], b = buf[i + lag];
          ac += a * b;
          e += a * a + b * b;
        }
        const v = e > 0 ? (2 * ac) / e : 0;
        nsdf[lag] = v;
        if (v > best) best = v;
      }
      for (let lag = minLag + 1; lag < maxLag; lag++) {
        const v = nsdf[lag];
        if (v > best * 0.88 && v >= nsdf[lag - 1] && v >= nsdf[lag + 1]) return { clarity: v, f: sr / lag };
      }
      return { clarity: 0, f: 0 };
    }

    // returns [breath strength for blowing out, quick reaction for the flames]
    function listen(now, dt) {
      if (!mic) return [0, 0];
      mic.an.getFloatTimeDomainData(mic.buf);
      let sum = 0;
      for (let i = 0; i < mic.buf.length; i++) sum += mic.buf[i] * mic.buf[i];
      const rms = Math.sqrt(sum / mic.buf.length);

      // learn the room's quiet level for the first half second
      if (mic.calib < 0.5) {
        mic.calib += dt;
        mic.base = (mic.base * mic.n + rms) / (mic.n + 1);
        mic.n++;
        return [0, 0];
      }
      const base = Math.max(0.004, mic.base);

      // after the candles are out: a steady note on her flute relights them
      if (state === 'lights' && lights > 0.9) {
        const { clarity, f } = pitch(mic.buf, mic.sr);
        if (clarity > 0.86 && rms > base * 3 && f > 240) {
          steady = lastF && Math.abs(f - lastF) / lastF < 0.04 ? steady + dt : Math.max(0, steady - dt);
          lastF = f;
        } else {
          steady = Math.max(0, steady - dt * 2.5);
        }
        if (steady > 0.95) { steady = 0; relight(now); }
        return [0, 0];
      }
      // about 18% easier than before; even a small breath moves the flames
      return [clamp((rms - base * 1.85) / 0.085), clamp((rms - base * 1.3) / 0.05)];
    }

    function relight(now) {
      const order = candles.map((c, i) => i).sort((a, b) => candles[a].x - candles[b].x);
      order.forEach((ci, n) => {
        const c = candles[ci];
        c.out = false;
        c.ignite = now + n * 110;
        c.flame = 0;
      });
      progress = 0;
      state = 'relit';
    }

    function showHint(on) {
      if (on === hintOn) return;
      hintOn = on;
      if (on) hint.textContent = 'A little closer to the bottom of your phone.';
      hint.classList.toggle('is-on', on);
    }

    /* ---- drawing ---- */
    function drawCandle(c, now, amb, b) {
      const { x, y, h, w } = c;
      const t = now / 1000;
      const L = clamp(amb * 0.92 + c.flame * 0.55 * (1 - amb) + 0.12);

      ctx.fillStyle = `rgba(28,26,23,${(0.1 + amb * 0.08).toFixed(3)})`;
      ctx.beginPath();
      ctx.ellipse(x + w * 0.4, y + 2, w * 1.1, w * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // body, shaded like a cylinder
      const r = w / 2;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x - r, y);
      ctx.lineTo(x - r, y - h);
      ctx.ellipse(x, y - h, r, r * 0.32, 0, Math.PI, 0);
      ctx.lineTo(x + r, y);
      ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI);
      ctx.closePath();
      const wax = [246, 238, 226].map((v) => Math.round(v * L));
      const g = ctx.createLinearGradient(x - r, 0, x + r, 0);
      g.addColorStop(0, `rgb(${wax.map((v) => Math.round(v * 0.68)).join(',')})`);
      g.addColorStop(0.38, `rgb(${wax.join(',')})`);
      g.addColorStop(1, `rgb(${wax.map((v) => Math.round(v * 0.6)).join(',')})`);
      ctx.fillStyle = g;
      ctx.fill();
      ctx.clip();
      const col = c.col.map((v) => Math.round(v * L));
      ctx.strokeStyle = `rgba(${col.join(',')},0.62)`;
      ctx.lineWidth = w * 0.42;
      for (let k = -1; k < 5; k++) {
        const yy = y - h * (k / 4.2);
        ctx.beginPath();
        ctx.moveTo(x - r * 1.2, yy);
        ctx.lineTo(x + r * 1.2, yy - h * 0.16);
        ctx.stroke();
      }
      if (c.flame > 0.02) {
        const lg = ctx.createLinearGradient(0, y - h, 0, y - h * 0.4);
        lg.addColorStop(0, `rgba(255,190,120,${(0.45 * c.flame * (1 - amb * 0.7)).toFixed(3)})`);
        lg.addColorStop(1, 'rgba(255,190,120,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(x - r, y - h - r, w, h);
      }
      ctx.restore();

      ctx.fillStyle = `rgb(${wax.map((v) => Math.min(255, Math.round(v * 1.04))).join(',')})`;
      ctx.beginPath();
      ctx.ellipse(x, y - h, r * 0.86, r * 0.26, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(x - r * 0.5 + c.drip * r, y - h + h * 0.07, r * 0.2, h * 0.07, 0, 0, Math.PI * 2);
      ctx.fill();

      // wick
      const wy = y - h - h * 0.07;
      ctx.strokeStyle = c.flame > 0.05 ? 'rgb(60,40,30)' : 'rgb(40,34,30)';
      ctx.lineWidth = Math.max(1, w * 0.1);
      ctx.beginPath();
      ctx.moveTo(x, y - h);
      ctx.quadraticCurveTo(x + w * 0.08, y - h - h * 0.04, x + w * 0.02, wy);
      ctx.stroke();
      if (c.out && now - c.outAt < 1800) {
        ctx.fillStyle = `rgba(255,120,60,${(0.8 * (1 - (now - c.outAt) / 1800)).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(x + w * 0.02, wy, Math.max(1, w * 0.07), 0, Math.PI * 2);
        ctx.fill();
      }

      // flame
      if (c.flame > 0.01) {
        const jitter = reduced ? 0.3 : 1;
        const n1 = noise(t * 7 + c.seed) * jitter;
        const n2 = noise(t * 3.1 + c.seed * 2) * jitter;
        const be = b * (0.75 + 0.5 * ((c.seed * 7) % 1));
        const fh = h * 0.5 * c.flame * (1 - 0.5 * be) * (1 + n1 * 0.12);
        const fw = fh * 0.34 * (1 + be * 0.2);
        const tip = (n2 * 0.18 + (c.lean * 1.2 + 0.25) * be * 1.3) * fh;
        const fy = wy + fw * 0.1;

        const halo = ctx.createRadialGradient(x + tip * 0.3, fy - fh * 0.45, 0, x + tip * 0.3, fy - fh * 0.45, fh * 2.6);
        halo.addColorStop(0, `rgba(255,196,120,${(0.34 * c.flame * (1 - amb * 0.6)).toFixed(3)})`);
        halo.addColorStop(1, 'rgba(255,196,120,0)');
        ctx.fillStyle = halo;
        ctx.fillRect(x - fh * 2.8, fy - fh * 3.2, fh * 5.6, fh * 5.6);

        const tear = (sc) => {
          const fH = fh * sc, fW = fw * sc, tp = tip * sc;
          ctx.beginPath();
          ctx.moveTo(x, fy + fW * 0.4);
          ctx.bezierCurveTo(x - fW * 0.95, fy + fW * 0.35, x - fW * 0.62, fy - fH * 0.5, x + tp, fy - fH);
          ctx.bezierCurveTo(x + fW * 0.62 + tp * 0.25, fy - fH * 0.5, x + fW * 0.95, fy + fW * 0.35, x, fy + fW * 0.4);
          ctx.closePath();
        };
        const fg = ctx.createRadialGradient(x + tip * 0.15, fy - fh * 0.22, 0, x + tip * 0.15, fy - fh * 0.3, fh * 0.85);
        fg.addColorStop(0, 'rgba(255,250,235,1)');
        fg.addColorStop(0.3, 'rgba(255,232,165,0.96)');
        fg.addColorStop(0.62, 'rgba(255,168,72,0.82)');
        fg.addColorStop(1, 'rgba(240,110,40,0.05)');
        tear(1);
        ctx.fillStyle = fg;
        ctx.fill();
        tear(0.48);
        ctx.fillStyle = 'rgba(255,253,245,0.85)';
        ctx.fill();
        ctx.fillStyle = 'rgba(110,150,255,0.32)';
        ctx.beginPath();
        ctx.ellipse(x, fy + fw * 0.1, fw * 0.42, fw * 0.28, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // thin smoke curling up from each wick
    function drawSmoke(c, now, amb) {
      const keep = [];
      for (const s of c.smoke) {
        const LIFE = 2600, EMIT = 1500;
        if (now - s.t0 > EMIT + LIFE) continue;
        keep.push(s);
        const pts = [];
        for (let tb = s.t0; tb < Math.min(now, s.t0 + EMIT); tb += 28) {
          const a = (now - tb) / 1000;
          if (a * 1000 > LIFE) continue;
          const rise = (26 + 6 * Math.sin(s.seed)) * c.s;
          const py = s.y - rise * a - 5 * a * a;
          const curl = (2 + 9 * a) * c.s;
          const px = s.x + curl * Math.sin(a * 3.1 + s.seed + (tb - s.t0) * 0.004) + 6 * a * Math.sin(s.seed * 3);
          pts.push([px, py, a]);
        }
        const sh = Math.round(lerp(232, 120, amb));
        for (let i = 1; i < pts.length; i++) {
          const [x1, y1, a1] = pts[i - 1];
          const [x2, y2] = pts[i];
          const alpha = clamp(1 - a1 / (LIFE / 1000)) * clamp(a1 * 5) * 0.38;
          if (alpha < 0.01) continue;
          ctx.strokeStyle = `rgba(${sh},${sh - 4},${sh - 8},${alpha.toFixed(3)})`;
          ctx.lineWidth = 0.8 + a1 * 1.1;
          ctx.beginPath();
          ctx.moveTo(x1, y1);
          ctx.lineTo(x2, y2);
          ctx.stroke();
        }
      }
      c.smoke = keep;
    }

    // a faint line beneath the candles that fills as she blows
    function drawMeter(amb) {
      if (meter < 0.01) return;
      const { x, y, w } = this_meter;
      const a = meter * (1 - amb * 0.6);
      ctx.lineCap = 'round';
      ctx.lineWidth = 2;
      ctx.strokeStyle = `rgba(255,226,190,${(0.12 * a).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(x - w / 2, y);
      ctx.lineTo(x + w / 2, y);
      ctx.stroke();
      if (progress > 0.002) {
        const half = (w / 2) * clamp(progress);
        ctx.save();
        ctx.shadowColor = `rgba(255,180,110,${(0.9 * a).toFixed(3)})`;
        ctx.shadowBlur = 10;
        ctx.strokeStyle = `rgba(255,214,160,${(0.85 * a).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(x - half, y);
        ctx.lineTo(x + half, y);
        ctx.stroke();
        ctx.restore();
      }
    }

    function draw(now, amb, b) {
      ctx.clearRect(0, 0, W, H);
      const total = candles.reduce((s, c) => s + c.flame, 0) / candles.length;
      const cx = W / 2;
      const by = candles.length ? candles[candles.length - 1].y : H * 0.8;
      if (total > 0.01) {
        const R = Math.max(W, H) * 0.75;
        const g = ctx.createRadialGradient(cx, by - H * 0.12, 0, cx, by - H * 0.12, R);
        g.addColorStop(0, `rgba(255,170,95,${(0.3 * total * (1 - amb * 0.75)).toFixed(3)})`);
        g.addColorStop(0.45, `rgba(255,150,80,${(0.1 * total * (1 - amb * 0.75)).toFixed(3)})`);
        g.addColorStop(1, 'rgba(255,150,80,0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }
      for (const c of candles) drawCandle(c, now, amb, b);
      for (const c of candles) if (c.smoke.length) drawSmoke(c, now, amb);
      drawMeter(amb);
    }

    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (!visible) { stopMic(); holdOn = false; }
    }, { rootMargin: '10% 0px' });
    io.observe(el);

    return {
      measure() {
        top = docTop(el);
        layout();
      },
      tick(now, dt) {
        // the room dims as she arrives
        dimScroll = seg(scrollTop + vh - top, 0, vh * 0.85);
        if (state === 'lights' || state === 'relit') {
          lights = EASE.inOut(seg(now - lightsAt, 0, reduced ? 800 : 2600));
        }
        const dark = dimScroll * (1 - lights);
        if (Math.abs(dark - lastDim) > 0.001) {
          dimEl.style.opacity = dark.toFixed(3);
          lastDim = dark;
        }
        if (!visible) return;

        // pick the microphone back up, quietly, as she arrives
        if (dimScroll > 0.2) startMic();

        const [heard, quick] = listen(now, dt);
        const blowing = canBlow();
        const holdTarget = holdOn && blowing ? 0.86 + noise(now / 260) * 0.12 : 0;
        holdBreath = approach(holdBreath, holdTarget, dt, holdOn ? 0.45 : 0.18);
        const target = blowing ? Math.max(heard, holdBreath) : 0;
        breath = approach(breath, target, dt, target > breath ? 0.06 : 0.2);
        const reactTarget = blowing ? Math.max(quick, holdBreath) : 0;
        react = approach(react, reactTarget, dt, reactTarget > react ? 0.03 : 0.16);

        // breath builds across several short breaths, and drains only slowly
        if (blowing) {
          if (breath > 0.12) progress += (breath - 0.12) * 0.62 * dt;
          else progress = Math.max(0, progress - 0.035 * dt);
        }

        if (blowing && !arrivedAt) arrivedAt = now;
        if (react > 0.08 || holdOn) lastBreathAt = now;
        const quiet = now - Math.max(arrivedAt, lastBreathAt);
        showHint(!!mic && blowing && arrivedAt > 0 && quiet > 5000);

        let lit = 0;
        for (const c of candles) {
          if (c.ignite && now >= c.ignite) {
            c.flame = Math.min(1, c.flame + dt * 2.6);
            if (c.flame >= 1) c.ignite = 0;
          }
          if (!c.out && !c.ignite && progress >= c.need) {
            c.out = true;
            c.outAt = now;
            c.smoke.push({ t0: now, x: c.x + c.w * 0.02, y: c.y - c.h - c.h * 0.07, seed: c.seed });
          }
          if (c.out) c.flame = Math.max(0, c.flame - dt * 7);
          else if (!c.ignite) c.flame = approach(c.flame, 1, dt, 0.12);
          if (!c.out) lit++;
        }

        // the meter shows while she blows, and leaves when she's done
        const meterTarget = blowing && (progress > 0.004 || react > 0.05) ? 1 : 0;
        meter = approach(meter, meterTarget, dt, meterTarget ? 0.25 : 0.6);

        if (lit === 0 && (state === 'lit' || state === 'relit')) {
          if (state === 'lit') { state = 'dark'; outAt = now; }
          else state = 'lights';
          holdOn = false;
          showHint(false);
          ui.classList.add('is-gone');
        }
        if (state === 'dark' && now - outAt > 1100) {
          state = 'lights';
          lightsAt = now;
        }
        if (state === 'lights' && !shownAfter && lights > 0.55) {
          shownAfter = true;
          after.hidden = false;
          requestAnimationFrame(() => after.classList.add('is-in'));
        }

        const total = candles.reduce((s, c) => s + c.flame, 0) / candles.length;
        stage.style.setProperty('--light', (total * (1 - lights)).toFixed(3));
        draw(now, clamp(1 - dark), react);
      },
    };
  }


  /* ========================================================================
     9. Start
     ======================================================================== */

  function start() {
    let film = null;
    const decor = Decor();
    const makers = [() => (film = Film()), Name, Bouquet, () => Letter(decor), Candles];
    makers.forEach((make) => {
      try { parts.push(make()); } catch (err) { console.error(err); }
    });
    parts.push(decor);

    Gate(() => {
      measureAll();
      if (film) film.startLoading();
    });

    measureAll();
    let resizeTimer = 0;
    const onResize = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(measureAll, 120);
    };
    window.addEventListener('resize', onResize, { passive: true });
    window.addEventListener('orientationchange', onResize, { passive: true });
    window.addEventListener('load', measureAll, { once: true });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(measureAll);
    window.addEventListener('scroll', () => { dirty = true; }, { passive: true });
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
