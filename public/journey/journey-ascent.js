/* Smart Green Building — Journey (prototype)
   Scroll-driven 3D: aerial establishing orbit over a stylized Cairo, then the
   tower builds/activates stage by stage while the camera ascends:
   01 structure rises · 02 facade closes · 03 interiors light up ·
   04 systems energize · 05 roof solar + hydrogen · 06 completed at dusk.
   Vendored Three.js only. Falls back to the existing posters/video layer
   when WebGL is unavailable; respects prefers-reduced-motion. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var caps = Array.prototype.slice.call(document.querySelectorAll('.cap'));
  var railBtns = Array.prototype.slice.call(document.querySelectorAll('.rail button'));
  var fbs = Array.prototype.slice.call(document.querySelectorAll('.fallback .fb'));
  var bar = document.querySelector('.progress i');
  var STAGES = 6;
  var rawP = 0, smoothP = 0, stage = -1;


  /* ---- film clip slots: Flow stage videos (media/clips/*.mp4) ----
     Files may not exist yet: any load error hides the card and the
     3D/poster scene carries the stage alone. Poster-first, lazy:
     a clip's src is only set when its stage first becomes active. */
  var STAGE_CLIPS = [
    { src: '../media/clips/construction.mp4', poster: 'media/facade-poster.webp', label: 'The build, timelapsed' },
    { src: '../media/clips/facade-rise.mp4',  poster: 'media/facade-poster.webp', label: 'Rising the facade' },
    { src: '../media/clips/lobby.mp4',        poster: 'media/lobby.webp',         label: 'Inside the lobby' },
    { src: '../media/clips/room.mp4',         poster: 'media/room-poster.webp',   label: 'A guest room, powered' },
    { src: '../media/clips/roof-plant.mp4',   poster: 'media/roof.webp',          label: 'Solar into hydrogen' },
    { src: '../media/clips/pool.mp4',         poster: 'media/hero-poster.webp',   label: 'Pool deck at dusk' }
  ];
  var clipCard = document.getElementById('clipCard');
  var clipVideo = clipCard ? clipCard.querySelector('video') : null;
  var clipTitle = clipCard ? clipCard.querySelector('.clip-t') : null;
  var clipState = {}; /* index -> 'ok' | 'dead' */
  var clipToken = 0;  /* bumped on every stage change: late load/error events
                         from a previous clip can never reveal, hide or
                         relabel the card for the current stage */
  function playClip() {
    if (!clipVideo || reduce || document.hidden) return;
    clipVideo.muted = true;
    var pr = clipVideo.play();
    if (pr && pr.catch) pr.catch(function () {
      /* autoplay can lose a race with load(); retry once frames exist */
      setTimeout(function () {
        if (clipCard.classList.contains('show') && clipVideo.paused) {
          var p2 = clipVideo.play(); if (p2 && p2.catch) p2.catch(function () {});
        }
      }, 650);
    });
  }
  /* Reveal is atomic: the label is (re)written from the same STAGE_CLIPS
     entry as the loaded src, in the same tick the card becomes visible. */
  function revealClip(i) {
    var clip = STAGE_CLIPS[i];
    if (!clip || i !== stage) return;
    if (clipTitle) clipTitle.textContent = clip.label;
    clipCard.dataset.clip = clip.src;
    clipCard.classList.add('show');
    playClip();
  }
  if (clipVideo) {
    clipVideo.muted = true;
    clipVideo.setAttribute('muted', '');
    clipVideo.setAttribute('playsinline', '');
    ['canplay', 'loadeddata', 'playing'].forEach(function (ev) {
      clipVideo.addEventListener(ev, function () {
        if (Number(clipVideo.dataset.token) !== clipToken) return; /* stale */
        var i = Number(clipVideo.dataset.stage);
        if (isNaN(i)) return;
        clipState[i] = 'ok';
        revealClip(i);
      });
    });
    clipVideo.addEventListener('error', function () {
      if (Number(clipVideo.dataset.token) !== clipToken) return; /* stale */
      var i = Number(clipVideo.dataset.stage);
      if (!isNaN(i)) clipState[i] = 'dead';
      clipCard.classList.remove('show');
    }, true);
  }
  function syncClip(i) {
    if (!clipCard || !clipVideo) return;
    var clip = STAGE_CLIPS[i];
    clipToken++;
    /* hide immediately on stage change: the previous stage's clip+label
       never linger over the new stage while the next clip loads */
    clipCard.classList.remove('show');
    if (!clip || clipState[i] === 'dead' || reduce) return;
    /* src, poster and label all come from this one config entry, set
       together before load() so they can never describe different clips */
    clipVideo.dataset.stage = String(i);
    clipVideo.dataset.token = String(clipToken);
    clipVideo.poster = clip.poster;
    if (clipTitle) clipTitle.textContent = clip.label;
    clipCard.dataset.clip = clip.src;
    if (clipVideo.getAttribute('src') !== clip.src) {
      clipVideo.preload = 'auto';
      clipVideo.src = clip.src;
      clipVideo.load();
    } else if (clipVideo.readyState >= 2) {
      clipState[i] = 'ok';
      revealClip(i); /* same clip already buffered: reveal now */
      return;
    }
    /* otherwise reveal only on canplay (token-checked above); a 404
       errors out and the card stays hidden, poster/3D carries the stage */
  }
  document.addEventListener('visibilitychange', function () {
    if (!clipVideo) return;
    if (document.hidden) clipVideo.pause();
    else if (clipCard.classList.contains('show')) playClip();
  });
  /* big serif chapter numerals + progress percentage */
  caps.forEach(function (c, k) { c.dataset.num = ('0' + (k + 1)).slice(-2); });
  var pctEl = document.querySelector('.progress-pct b');

  function readScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    rawP = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (bar) bar.style.width = (rawP * 100).toFixed(2) + '%';
    /* pad to two digits but let 100 stay "100" (slice(-2) clipped it to "00") */
    if (pctEl) pctEl.textContent = String(Math.round(rawP * 100)).padStart(2, '0');
    var i = Math.min(STAGES - 1, Math.round(rawP * (STAGES - 1)));
    if (i !== stage) {
      stage = i;
      caps.forEach(function (c, k) { c.classList.toggle('on', k === i); });
      railBtns.forEach(function (b, k) {
        b.classList.toggle('on', k === i);
        if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
      });
      fbs.forEach(function (f, k) {
        var show = k === i;
        f.classList.toggle('show', show);
        if (f.tagName === 'VIDEO') {
          if (show && !reduce && !document.body.classList.contains('webgl')) f.play().catch(function () {});
          else f.pause();
        }
      });
      syncClip(i);
    }
  }
  window.addEventListener('scroll', readScroll, { passive: true });
  window.addEventListener('resize', readScroll);
  railBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      var i = +btn.dataset.stop;
      var max = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo({ top: (i / (STAGES - 1)) * max, behavior: reduce ? 'auto' : 'smooth' });
    });
  });
  /* entrance curtain: skippable, never blocks (CSS also clears it) */
  function skipCurtain() { document.body.classList.add('entered'); }
  window.addEventListener('pointerdown', skipCurtain, { once: true });
  window.addEventListener('keydown', skipCurtain, { once: true });
  setTimeout(skipCurtain, 1400);
  readScroll();

  /* ---------------- 3D scene (progressive enhancement) ---------------- */
  var canvas = document.getElementById('scene');
  function fail() {
    document.body.classList.add('no-webgl');
    readScroll();
  }
  if (!canvas || !window.WebGLRenderingContext) { fail(); return; }

  import('three').then(function (THREE) {
    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    } catch (e) { fail(); return; }
    document.body.classList.add('webgl');
    fbs.forEach(function (f) { if (f.tagName === 'VIDEO') f.pause(); });

    var mobile = Math.min(window.innerWidth, window.innerHeight) < 760;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    /* real shadows ground the podium/plaza and the city blocks (no more
       floating golden base); one 2048 map over the tower + near city */
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x3a2413, 135, 400);
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);

    /* deterministic pseudo-random so the city/windows are stable */
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function clamp01(v) { return Math.min(1, Math.max(0, v)); }
    function smoother(t) { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); }
    /* dusk subscribers (city windows, streetlights): fn(duskT, s) */
    var duskHooks = [];

    /* ---- unique window-bay atlas --------------------------------------
       Every bay is painted from its own seeded RNG: curtain/blind type and
       width, mullions, silhouettes (plant/lamp/furniture), reflection
       streaks, grime and glass hue/tone all vary, so no cloned rhythm.
       Day and night atlases share the layout and the per-bay seed, so a
       window keeps its curtains when it lights up. The shader mixes the
       two by uAlive with a per-instance stagger threshold; per-instance
       aVar = (litLevel 0..~1.25, warmth, dayBrightness, flip). */
    function mulberry(a) {
      return function () {
        a |= 0; a = a + 0x6D2B79F5 | 0;
        var t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
      };
    }
    function paintBay(ctx, x, y, w, h, R, night, shutterP) {
      /* draw every random parameter first, in fixed order, so the day and
         night paintings of a bay consume the RNG identically */
      var hue = 190 + R() * 30, sat = 26 + R() * 28, li = 30 + R() * 24;
      if (R() < 0.18) li += 15; else if (R() < 0.16) li -= 11;
      var shutter = R() < shutterP, shutterHue = [95, 25, 210, 45][Math.floor(R() * 4)];
      var ct = R(); /* curtain: none/sheers/drapes/full/blinds/roller */
      var curtainW = 0.22 + R() * 0.3, blindH = 0.25 + R() * 0.55;
      var curtainTone = R(), mull = R(), sil = R(), silX = 0.2 + R() * 0.6;
      var streakA = 0.1 + R() * 0.3, streakX = R(), grime = R(), tv = R() < 0.1;
      var lampGlow = 0.5 + R() * 0.5;
      ctx.fillStyle = night ? '#100c08' : '#17120d'; ctx.fillRect(x, y, w, h);
      var sw = shutter ? w * 0.17 : 0;
      var gx = x + sw + w * 0.035, gw = w - sw * 2 - w * 0.07;
      var gy = y + h * 0.035, gh = h * 0.93;
      var g = ctx.createLinearGradient(gx, gy, gx + gw * 0.7, gy + gh);
      if (night) {
        g.addColorStop(0, 'hsl(' + (40 + curtainTone * 8) + ',72%,' + (66 + lampGlow * 14) + '%)');
        g.addColorStop(0.55, 'hsl(36,74%,58%)');
        g.addColorStop(1, 'hsl(30,70%,44%)');
      } else {
        g.addColorStop(0, 'hsl(' + hue + ',' + sat + '%,' + (li + 13) + '%)');
        g.addColorStop(0.5, 'hsl(' + (hue - 6) + ',' + sat + '%,' + li + '%)');
        g.addColorStop(1, 'hsl(' + (hue - 12) + ',' + (sat + 6) + '%,' + Math.max(9, li - 13) + '%)');
      }
      ctx.fillStyle = g; ctx.fillRect(gx, gy, gw, gh);
      /* interior depth: darker side wall + floor band */
      ctx.fillStyle = night ? 'rgba(90,45,12,0.35)' : 'rgba(12,20,26,0.28)';
      ctx.fillRect(gx + gw * 0.72, gy, gw * 0.28, gh);
      ctx.fillRect(gx, gy + gh * 0.86, gw, gh * 0.14);
      if (tv) { /* bright screen rectangle on the back wall */
        ctx.fillStyle = night ? 'rgba(255,246,225,0.92)' : 'rgba(30,44,54,0.5)';
        ctx.fillRect(gx + gw * 0.55, gy + gh * 0.3, gw * 0.34, gh * 0.24);
      }
      /* silhouettes against the glass */
      var silCol = night ? 'rgba(56,28,8,0.62)' : 'rgba(16,24,30,0.42)';
      ctx.fillStyle = silCol;
      var bx = gx + gw * silX, by = gy + gh;
      if (sil < 0.3) { /* plant */
        ctx.fillRect(bx - gw * 0.02, by - gh * 0.3, gw * 0.04, gh * 0.3);
        for (var lf = 0; lf < 7; lf++) {
          ctx.beginPath();
          ctx.ellipse(bx + Math.cos(lf * 2.4) * gw * 0.11, by - gh * (0.34 + (lf % 3) * 0.09),
            gw * 0.09, gh * 0.05, lf * 0.9, 0, 7);
          ctx.fill();
        }
        ctx.fillRect(bx - gw * 0.09, by - gh * 0.12, gw * 0.18, gh * 0.12);
      } else if (sil < 0.55) { /* lamp */
        if (night) {
          var rg = ctx.createRadialGradient(bx, by - gh * 0.52, 2, bx, by - gh * 0.52, gw * 0.55);
          rg.addColorStop(0, 'rgba(255,240,200,' + (0.55 + lampGlow * 0.4) + ')');
          rg.addColorStop(1, 'rgba(255,240,200,0)');
          ctx.fillStyle = rg; ctx.fillRect(gx, gy, gw, gh); ctx.fillStyle = silCol;
        }
        ctx.fillRect(bx - gw * 0.015, by - gh * 0.46, gw * 0.03, gh * 0.46);
        ctx.beginPath();
        ctx.moveTo(bx - gw * 0.13, by - gh * 0.46); ctx.lineTo(bx - gw * 0.07, by - gh * 0.62);
        ctx.lineTo(bx + gw * 0.07, by - gh * 0.62); ctx.lineTo(bx + gw * 0.13, by - gh * 0.46);
        ctx.closePath();
        ctx.fillStyle = night ? 'rgba(255,236,190,0.95)' : silCol; ctx.fill();
      } else if (sil < 0.82) { /* furniture, sometimes a seated figure */
        ctx.fillRect(gx + gw * 0.08, by - gh * 0.2, gw * 0.62, gh * 0.2);
        ctx.fillRect(gx + gw * 0.08, by - gh * 0.34, gw * 0.16, gh * 0.16);
        if (sil > 0.68) {
          ctx.beginPath(); ctx.arc(bx, by - gh * 0.42, gw * 0.075, 0, 7); ctx.fill();
          ctx.fillRect(bx - gw * 0.07, by - gh * 0.36, gw * 0.14, gh * 0.2);
        }
      }
      /* curtains / blinds */
      var sheer = night ? 'rgba(255,224,170,' : 'rgba(238,230,214,';
      function folds(cx, cw, alpha, dark) {
        ctx.fillStyle = (dark ? (night ? 'rgba(120,64,20,' : 'rgba(70,58,44,') : sheer) + alpha + ')';
        ctx.fillRect(cx, gy, cw, gh);
        ctx.fillStyle = 'rgba(40,30,20,0.16)';
        for (var fx = cx + 2; fx < cx + cw - 1; fx += Math.max(3, cw / 7)) ctx.fillRect(fx, gy, 1.4, gh);
      }
      if (ct < 0.16) { /* bare glass */ }
      else if (ct < 0.38) folds(gx, gw * curtainW, 0.5 + curtainTone * 0.3, curtainTone > 0.6);
      else if (ct < 0.56) folds(gx + gw * (1 - curtainW), gw * curtainW, 0.5 + curtainTone * 0.3, curtainTone > 0.6);
      else if (ct < 0.7) { folds(gx, gw * curtainW * 0.8, 0.62, true); folds(gx + gw * (1 - curtainW * 0.8), gw * curtainW * 0.8, 0.62, true); }
      else if (ct < 0.84) folds(gx, gw, 0.34 + curtainTone * 0.3, false); /* full sheer */
      else if (ct < 0.94) { /* venetian blinds, partly down */
        ctx.fillStyle = night ? 'rgba(255,214,150,0.5)' : 'rgba(226,222,210,0.72)';
        ctx.fillRect(gx, gy, gw, gh * blindH);
        ctx.fillStyle = 'rgba(50,42,32,0.35)';
        for (var sy = gy + 3; sy < gy + gh * blindH; sy += Math.max(3, h / 26)) ctx.fillRect(gx, sy, gw, 1.2);
      } else { /* roller blind */
        ctx.fillStyle = night ? 'rgba(255,206,140,0.66)' : 'rgba(214,204,184,0.88)';
        ctx.fillRect(gx, gy, gw, gh * blindH);
        ctx.fillStyle = 'rgba(60,48,34,0.6)';
        ctx.fillRect(gx, gy + gh * blindH - 2, gw, 2.5);
      }
      /* sky reflection streak (day) / faint sheen (night) */
      ctx.fillStyle = 'rgba(255,255,255,' + (night ? streakA * 0.25 : streakA) + ')';
      ctx.beginPath();
      var sx0 = gx + gw * streakX;
      ctx.moveTo(sx0, gy + gh); ctx.lineTo(sx0 + gw * 0.34, gy);
      ctx.lineTo(sx0 + gw * 0.52, gy); ctx.lineTo(sx0 + gw * 0.2, gy + gh);
      ctx.closePath(); ctx.fill();
      /* mullions */
      ctx.fillStyle = night ? 'rgba(24,16,10,0.85)' : 'rgba(26,20,14,0.8)';
      if (mull < 0.55) ctx.fillRect(gx + gw * 0.485, gy, gw * 0.03, gh);
      else if (mull < 0.75) ctx.fillRect(gx + gw * 0.31, gy, gw * 0.028, gh);
      if (mull > 0.6) ctx.fillRect(gx, gy + gh * 0.3, gw, gh * 0.026);
      /* grime at the sill */
      if (grime > 0.45) {
        ctx.fillStyle = 'rgba(30,24,16,' + (0.1 + grime * 0.16) + ')';
        ctx.fillRect(gx, gy + gh * 0.92, gw, gh * 0.08);
      }
      /* shutters (city bays) */
      if (shutter) {
        [x + w * 0.012, x + w - sw - w * 0.012].forEach(function (px) {
          ctx.fillStyle = 'hsl(' + shutterHue + ',18%,' + (night ? 20 : 34) + '%)';
          ctx.fillRect(px, gy, sw, gh);
          ctx.fillStyle = 'rgba(0,0,0,0.3)';
          for (var ly = gy + 3; ly < gy + gh - 2; ly += Math.max(3, h / 24)) ctx.fillRect(px + 1, ly, sw - 2, 1.2);
        });
      }
      /* frame highlight */
      ctx.strokeStyle = night ? 'rgba(255,190,120,0.25)' : 'rgba(255,244,220,0.28)';
      ctx.lineWidth = Math.max(1, w * 0.012);
      ctx.strokeRect(gx, gy, gw, gh);
    }
    function makeBayAtlas(cols, rows, cw, ch, seed, night, shutterP) {
      var c = document.createElement('canvas');
      c.width = cols * cw; c.height = rows * ch;
      var ctx = c.getContext('2d');
      for (var r = 0; r < rows; r++) for (var col = 0; col < cols; col++) {
        paintBay(ctx, col * cw, r * ch, cw, ch, mulberry(seed + (r * cols + col) * 101), night, shutterP);
      }
      var tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    }
    function windowMaterial(dayTex, nightTex, cols, rows) {
      return new THREE.ShaderMaterial({
        uniforms: {
          mapDay: { value: dayTex }, mapNight: { value: nightTex },
          uAlive: { value: 0 }, uCell: { value: new THREE.Vector2(1 / cols, 1 / rows) },
          fogColor: { value: new THREE.Color(0x3a2413) },
          fogNear: { value: 135 }, fogFar: { value: 400 }
        },
        fog: true,
        vertexShader: [
          'attribute vec2 aBay; attribute vec4 aVar;',
          'varying vec2 vUv; varying vec2 vBay; varying vec4 vVar;',
          '#include <fog_pars_vertex>',
          'void main(){',
          '  vUv = uv; vBay = aBay; vVar = aVar;',
          '  vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position, 1.0);',
          '  gl_Position = projectionMatrix * mvPosition;',
          '  #include <fog_vertex>',
          '}'
        ].join('\n'),
        fragmentShader: [
          'uniform sampler2D mapDay; uniform sampler2D mapNight;',
          'uniform float uAlive; uniform vec2 uCell;',
          'varying vec2 vUv; varying vec2 vBay; varying vec4 vVar;',
          '#include <fog_pars_fragment>',
          'void main(){',
          '  float u = vVar.w > 0.5 ? 1.0 - vUv.x : vUv.x;',
          '  vec2 auv = vec2((vBay.x + u) * uCell.x, 1.0 - (vBay.y + 1.0 - vUv.y) * uCell.y);',
          '  vec3 day = texture2D(mapDay, auv).rgb * vec3(0.95, 1.0, 1.06) * vVar.z;',
          '  vec3 nightTex = texture2D(mapNight, auv).rgb;',
          '  vec3 warm = mix(vec3(1.0, 0.50, 0.19), vec3(1.0, 0.84, 0.58), vVar.y);',
          '  vec3 lit = warm * (0.30 + nightTex * 1.25) * vVar.x;',
          '  vec3 dark = day * vec3(0.10, 0.14, 0.20) + vec3(0.020, 0.014, 0.008);',
          '  vec3 night = vVar.x > 0.01 ? lit : dark;',
          '  float thr = fract(vVar.y * 5.37 + vVar.z * 3.91 + vBay.x * 0.37 + vBay.y * 0.73);',
          '  float t = smoothstep(thr * 0.6, thr * 0.6 + 0.4, uAlive);',
          '  gl_FragColor = vec4(mix(day, night, t), 1.0);',
          '  #include <tonemapping_fragment>',
          '  #include <colorspace_fragment>',
          '  #include <fog_fragment>',
          '}'
        ].join('\n')
      });
    }
    /* attach per-instance bay + variation attributes to a plane geometry */
    function bayAttributes(geo, bays, vars) {
      geo.setAttribute('aBay', new THREE.InstancedBufferAttribute(new Float32Array(bays), 2));
      geo.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(vars), 4));
      return geo;
    }

    /* sky dome: dusk gradient, deepens at the end */
    var skyUni = { uDusk: { value: 0 } };
    var sky = new THREE.Mesh(
      new THREE.SphereGeometry(420, 24, 16),
      new THREE.ShaderMaterial({
        side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyUni,
        vertexShader: 'varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
        fragmentShader: [
          'varying vec3 vP; uniform float uDusk;',
          'void main(){',
          '  float h = normalize(vP).y;',
          '  vec3 horizon = mix(vec3(0.58,0.36,0.18), vec3(0.40,0.21,0.10), uDusk);',
          '  vec3 mid     = mix(vec3(0.30,0.20,0.13), vec3(0.15,0.09,0.07), uDusk);',
          '  vec3 top     = mix(vec3(0.11,0.08,0.07), vec3(0.035,0.03,0.035), uDusk);',
          '  vec3 c = h < 0.18 ? mix(horizon, mid, smoothstep(-0.02,0.18,h))',
          '                     : mix(mid, top, smoothstep(0.18,0.65,h));',
          '  gl_FragColor = vec4(c,1.0);',
          '}'
        ].join('\n')
      })
    );
    scene.add(sky);

    /* stars, fade in with dusk */
    var starGeo = new THREE.BufferGeometry();
    var starPos = [];
    for (var si = 0; si < (mobile ? 220 : 420); si++) {
      var th = rnd() * Math.PI * 2, ph = Math.acos(rnd() * 0.85);
      starPos.push(380 * Math.sin(ph) * Math.cos(th), 380 * Math.cos(ph) + 10, 380 * Math.sin(ph) * Math.sin(th));
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    var starMat = new THREE.PointsMaterial({ color: 0xffe9c4, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0, fog: false, depthWrite: false });
    scene.add(new THREE.Points(starGeo, starMat));

    /* lights: warm hemisphere lift early (stages 01-02 read as sunlit
       sandstone, not dark brown cubes), settling down as dusk falls */
    var hemi = new THREE.HemisphereLight(0xd9b47e, 0x4a3220, 1.3);
    scene.add(hemi);
    var amb = new THREE.AmbientLight(0xffe2b8, 0.32);
    scene.add(amb);
    var sun = new THREE.DirectionalLight(0xffc07d, 2.7);
    sun.position.set(-60, 42, 40);
    sun.castShadow = true;
    sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
    sun.shadow.camera.left = -62; sun.shadow.camera.right = 62;
    sun.shadow.camera.top = 62; sun.shadow.camera.bottom = -62;
    sun.shadow.camera.near = 10; sun.shadow.camera.far = 240;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.6;
    scene.add(sun);
    scene.add(sun.target);
    var lobbyLight = new THREE.PointLight(0xffb45e, 0, 42, 1.8);
    lobbyLight.position.set(0, 4, 14);
    scene.add(lobbyLight);
    var roofLight = new THREE.PointLight(0xffc98a, 0, 36, 1.8);
    roofLight.position.set(0, 46, 0);
    scene.add(roofLight);

    /* ground: painted city fabric instead of a brown void — block parcels
       in varied sandy/olive tones, an asphalt street grid (centres x=19+38k,
       z=17+38k, matching the building placement below) with sidewalks and
       lane dashes, and green courtyard patches. One 1024 canvas over the
       600-unit disc; canvas py maps to world -z (circle UV + flipY). */
    var gCan = document.createElement('canvas'); gCan.width = gCan.height = 1024;
    var gtx = gCan.getContext('2d');
    var GPX = 1024 / 600;
    function gX(wx) { return (wx + 300) * GPX; }
    function gY(wz) { return (300 - wz) * GPX; }
    var gR = mulberry(4242);
    gtx.fillStyle = '#4c3a24'; gtx.fillRect(0, 0, 1024, 1024);
    for (var bk = -8; bk < 8; bk++) for (var bj = -8; bj < 8; bj++) {
      var bx0 = 19 + bk * 38, bz0 = 17 + bj * 38; /* street centres */
      var tone = gR();
      gtx.fillStyle = tone < 0.14 ? 'hsl(95,26%,' + (20 + gR() * 7) + '%)'      /* green block */
        : 'hsl(' + (28 + gR() * 16) + ',' + (24 + gR() * 20) + '%,' + (24 + gR() * 13) + '%)';
      gtx.fillRect(gX(bx0 + 4), gY(bz0 + 34), 30 * GPX, 30 * GPX);
      /* parcel subdivision lines inside the block */
      gtx.strokeStyle = 'rgba(20,14,8,0.35)'; gtx.lineWidth = 1;
      for (var pl = 1; pl < 3; pl++) {
        gtx.beginPath();
        gtx.moveTo(gX(bx0 + 4 + pl * 10), gY(bz0 + 34)); gtx.lineTo(gX(bx0 + 4 + pl * 10), gY(bz0 + 4));
        gtx.moveTo(gX(bx0 + 4), gY(bz0 + 4 + pl * 10)); gtx.lineTo(gX(bx0 + 34), gY(bz0 + 4 + pl * 10));
        gtx.stroke();
      }
      if (gR() < 0.4) { /* courtyard green patch */
        gtx.fillStyle = 'hsla(100,30%,' + (18 + gR() * 8) + '%,0.8)';
        gtx.beginPath();
        gtx.ellipse(gX(bx0 + 10 + gR() * 18), gY(bz0 + 10 + gR() * 18),
          (3 + gR() * 5) * GPX, (2.5 + gR() * 4) * GPX, gR() * 3, 0, 7);
        gtx.fill();
      }
    }
    function drawStreet(vertical, c, width, avenue) {
      var wpx = width * GPX;
      gtx.fillStyle = avenue ? '#2e2a26' : '#38322b';
      if (vertical) gtx.fillRect(gX(c) - wpx / 2, 0, wpx, 1024);
      else gtx.fillRect(0, gY(c) - wpx / 2, 1024, wpx);
      /* sidewalk edges */
      gtx.fillStyle = 'rgba(214,192,150,0.5)';
      [-0.5, 0.5].forEach(function (e) {
        if (vertical) gtx.fillRect(gX(c) + e * wpx - 1, 0, 2, 1024);
        else gtx.fillRect(0, gY(c) + e * wpx - 1, 1024, 2);
      });
      /* lane dashes */
      gtx.fillStyle = avenue ? 'rgba(240,220,170,0.85)' : 'rgba(230,214,180,0.4)';
      for (var d = -296; d < 296; d += 7) {
        if (vertical) gtx.fillRect(gX(c) - 1, gY(d) - 2.2 * GPX, 2, 3.4 * GPX);
        else gtx.fillRect(gX(d), gY(c) - 1, 3.4 * GPX, 2);
      }
    }
    for (var sk = -8; sk <= 8; sk++) {
      drawStreet(true, 19 + sk * 38, sk === 0 ? 9.5 : 8, sk === 0);
      drawStreet(false, 17 + sk * 38, sk === 0 ? 9.5 : 8, sk === 0);
    }
    var groundTex = new THREE.CanvasTexture(gCan);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    groundTex.anisotropy = 4;
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(300, 48),
      new THREE.MeshStandardMaterial({ map: groundTex, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    /* streetlights along both avenues: instanced poles + heads, additive
       glow points that come up with dusk */
    var lampPts = [];
    for (var lz = -104; lz <= 104; lz += 13) {
      if (lz > -20 && lz < 24) continue; /* plaza frontage */
      lampPts.push([13.6, lz], [24.4, lz + 6.5]);
    }
    for (var lx2 = -104; lx2 <= 104; lx2 += 13) {
      if (Math.abs(lx2) < 27) continue;
      lampPts.push([lx2, 11.6], [lx2 + 6.5, 22.4]);
    }
    var poleMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.07, 0.09, 4.6, 6),
      new THREE.MeshStandardMaterial({ color: 0x4a4038, metalness: 0.5, roughness: 0.6 }),
      lampPts.length);
    var lampHeadMat = new THREE.MeshBasicMaterial({ color: 0x8a6a44, toneMapped: false });
    var headMesh = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 8), lampHeadMat, lampPts.length);
    var lampGlowPos = [];
    (function () {
      var m = new THREE.Matrix4();
      lampPts.forEach(function (p, i) {
        m.makeTranslation(p[0], 2.3, p[1]); poleMesh.setMatrixAt(i, m);
        m.makeTranslation(p[0], 4.68, p[1]); headMesh.setMatrixAt(i, m);
        lampGlowPos.push(p[0], 4.68, p[1]);
      });
    })();
    poleMesh.instanceMatrix.needsUpdate = true;
    headMesh.instanceMatrix.needsUpdate = true;
    scene.add(poleMesh); scene.add(headMesh);
    var lampGlowGeo = new THREE.BufferGeometry();
    lampGlowGeo.setAttribute('position', new THREE.Float32BufferAttribute(lampGlowPos, 3));
    var lampGlowMat = new THREE.PointsMaterial({
      color: 0xffc98a, size: 2.6, transparent: true, opacity: 0.1,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    scene.add(new THREE.Points(lampGlowGeo, lampGlowMat));
    var lampHeadBase = new THREE.Color(1.0, 0.72, 0.4);
    duskHooks.push(function (duskT) {
      lampGlowMat.opacity = 0.08 + 0.8 * duskT;
      lampHeadMat.color.copy(lampHeadBase).multiplyScalar(0.35 + 1.25 * duskT);
    });

    /* street trees: instanced trunks + varied canopies along the avenues
       and around the plaza, so the ground plane has a green rhythm */
    var treePts = [];
    for (var tz2 = -98; tz2 <= 98; tz2 += 11) {
      if (tz2 > -22 && tz2 < 26) continue;
      if (rnd() > 0.25) treePts.push([13.3, tz2 + rnd() * 4]);
      if (rnd() > 0.25) treePts.push([24.7, tz2 + 5 + rnd() * 4]);
    }
    for (var tx2 = -98; tx2 <= 98; tx2 += 11) {
      if (Math.abs(tx2) < 29) continue;
      if (rnd() > 0.25) treePts.push([tx2 + rnd() * 4, 11.3]);
      if (rnd() > 0.25) treePts.push([tx2 + 5 + rnd() * 4, 22.7]);
    }
    [[-25, 16], [25, 16], [-25, -13], [25, -13], [-15, 21.5], [15, 21.5]].forEach(function (p) { treePts.push(p); });
    var trunkMesh = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.11, 0.16, 1.9, 6),
      new THREE.MeshStandardMaterial({ color: 0x4d3822, roughness: 1 }), treePts.length);
    var canopyMesh = new THREE.InstancedMesh(
      new THREE.IcosahedronGeometry(1.35, 1),
      new THREE.MeshStandardMaterial({ roughness: 1 }), treePts.length);
    (function () {
      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
      treePts.forEach(function (p, i) {
        var sc = 0.8 + rnd() * 0.65;
        m.compose(new THREE.Vector3(p[0], 0.95, p[1]), q, new THREE.Vector3(1, 1, 1));
        trunkMesh.setMatrixAt(i, m);
        e.set(rnd() * 0.4, rnd() * Math.PI, rnd() * 0.4); q.setFromEuler(e);
        m.compose(new THREE.Vector3(p[0], 1.9 + 1.05 * sc, p[1]), q,
          new THREE.Vector3(sc, sc * (0.78 + rnd() * 0.3), sc));
        canopyMesh.setMatrixAt(i, m);
        col.setHSL(0.26 + rnd() * 0.06, 0.34 + rnd() * 0.2, 0.2 + rnd() * 0.1);
        canopyMesh.setColorAt(i, col);
        q.identity();
      });
    })();
    trunkMesh.instanceMatrix.needsUpdate = true;
    canopyMesh.instanceMatrix.needsUpdate = true;
    if (canopyMesh.instanceColor) canopyMesh.instanceColor.needsUpdate = true;
    canopyMesh.castShadow = true;
    scene.add(trunkMesh); scene.add(canopyMesh);

    /* stylized Cairo: sandstone blocks on the street grid with parapet
       rims, rooftop water tanks and stair bulkheads, facade-atlas walls,
       and unique-bay windows (shutters, curtains, AC units) that light
       warm at dusk; plus a hazier distant skyline ring */
    var facadeTex = (function () {
      var c = document.createElement('canvas'); c.width = 1024; c.height = 512;
      var ctx = c.getContext('2d');
      for (var r = 0; r < 2; r++) for (var colI = 0; colI < 4; colI++) {
        var R = mulberry(900 + (r * 4 + colI) * 77);
        var x0 = colI * 256, y0 = r * 256;
        var base = 216 + Math.floor(R() * 26);
        ctx.fillStyle = 'rgb(' + base + ',' + (base - 12) + ',' + (base - 34) + ')';
        ctx.fillRect(x0, y0, 256, 256);
        for (var n = 0; n < 260; n++) { /* plaster noise / patching */
          ctx.fillStyle = 'rgba(' + (120 + R() * 90) + ',' + (95 + R() * 70) + ',' + (60 + R() * 50) + ',' + (0.05 + R() * 0.1) + ')';
          ctx.fillRect(x0 + R() * 250, y0 + R() * 250, 3 + R() * 22, 2 + R() * 12);
        }
        var floors = 4 + Math.floor(R() * 3);
        for (var f = 1; f < floors; f++) { /* floor slab shadow lines */
          var fy = y0 + (f / floors) * 256;
          ctx.fillStyle = 'rgba(70,52,34,0.4)'; ctx.fillRect(x0, fy, 256, 2.4);
          ctx.fillStyle = 'rgba(255,246,226,0.35)'; ctx.fillRect(x0, fy + 2.4, 256, 1.6);
        }
        for (var s2 = 0; s2 < 7; s2++) { /* rain streaks from slab lines */
          var sx = x0 + R() * 248;
          ctx.fillStyle = 'rgba(66,50,34,' + (0.08 + R() * 0.14) + ')';
          ctx.fillRect(sx, y0 + R() * 120, 2 + R() * 4, 60 + R() * 150);
        }
        for (var v = 0; v < 4; v++) { /* vents / patched panels */
          ctx.fillStyle = 'rgba(90,72,50,0.5)';
          ctx.fillRect(x0 + 14 + R() * 220, y0 + 16 + R() * 210, 9 + R() * 8, 7 + R() * 6);
        }
        ctx.fillStyle = 'rgba(52,40,26,0.55)'; /* grimy base band */
        ctx.fillRect(x0, y0 + 238, 256, 18);
      }
      var tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = 4;
      return tex;
    })();

    function city(count, place, mat, detail) {
      var geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
      if (detail) {
        /* per-instance facade-atlas cell (4x2) via aUvOff */
        mat.map = facadeTex;
        mat.onBeforeCompile = function (sh) {
          sh.vertexShader = 'attribute vec2 aUvOff;\n' + sh.vertexShader.replace(
            '#include <uv_vertex>',
            '#include <uv_vertex>\n vMapUv = vMapUv * vec2(0.25, 0.5) + aUvOff;');
        };
        mat.customProgramCacheKey = function () { return 'cityFacade'; };
        var offs = new Float32Array(count * 2);
        for (var oi = 0; oi < count; oi++) {
          var cell = Math.floor(rnd() * 8);
          offs[oi * 2] = (cell % 4) * 0.25;
          offs[oi * 2 + 1] = 1 - (Math.floor(cell / 4) + 1) * 0.5;
        }
        geo.setAttribute('aUvOff', new THREE.InstancedBufferAttribute(offs, 2));
      }
      var mesh = new THREE.InstancedMesh(geo, mat, count);
      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      var col = new THREE.Color(), placed = 0, guard = 0, blocks = [];
      while (placed < count && guard++ < count * 40) {
        var b = place();
        if (!b) continue;
        if (detail) { /* keep blocks from intersecting each other */
          var clash = false;
          for (var bi3 = 0; bi3 < blocks.length; bi3++) {
            var o = blocks[bi3];
            if (Math.abs(o.x - b.x) < (o.w + b.w) / 2 + 1.6 &&
                Math.abs(o.z - b.z) < (o.d + b.d) / 2 + 1.6) { clash = true; break; }
          }
          if (clash) continue;
        }
        e.set(0, b.rot || 0, 0); q.setFromEuler(e);
        m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
        mesh.setMatrixAt(placed, m);
        /* sandstone / cream / terracotta / rose variation, desaturated */
        var pal = rnd();
        if (pal < 0.4) col.setHSL(0.085 + rnd() * 0.02, 0.20 + rnd() * 0.14, b.l + 0.06);
        else if (pal < 0.7) col.setHSL(0.055 + rnd() * 0.02, 0.30 + rnd() * 0.14, b.l);
        else if (pal < 0.88) col.setHSL(0.03 + rnd() * 0.018, 0.32 + rnd() * 0.14, b.l - 0.02);
        else col.setHSL(0.11 + rnd() * 0.02, 0.14 + rnd() * 0.10, b.l + 0.03);
        if (detail) col.offsetHSL(0, -0.02, 0.13); /* facade map multiplies down */
        mesh.setColorAt(placed, col);
        blocks.push(b);
        placed++;
      }
      mesh.count = placed;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.castShadow = !!detail;
      mesh.receiveShadow = !!detail;
      scene.add(mesh);
      if (!detail) return mesh;

      /* roof surface (inset, darker) + parapet rim walls on all 4 edges */
      var capMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ roughness: 1 }), placed);
      var rimMesh = new THREE.InstancedMesh(
        new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ roughness: 0.95 }), placed * 4);
      blocks.forEach(function (b, i) {
        m.compose(new THREE.Vector3(b.x, b.h + 0.07, b.z), new THREE.Quaternion(),
          new THREE.Vector3(Math.max(0.5, b.w - 0.24), 0.16, Math.max(0.5, b.d - 0.24)));
        capMesh.setMatrixAt(i, m);
        col.setHSL(0.07 + rnd() * 0.03, 0.2 + rnd() * 0.14, 0.24 + rnd() * 0.1);
        capMesh.setColorAt(i, col);
        col.setHSL(0.08 + rnd() * 0.03, 0.18 + rnd() * 0.14, 0.38 + rnd() * 0.14);
        var rimH = 0.42 + rnd() * 0.3, t = 0.22;
        [[b.x, b.z + b.d / 2 - t / 2, b.w, t], [b.x, b.z - b.d / 2 + t / 2, b.w, t],
         [b.x + b.w / 2 - t / 2, b.z, t, b.d], [b.x - b.w / 2 + t / 2, b.z, t, b.d]
        ].forEach(function (r2, k) {
          m.compose(new THREE.Vector3(r2[0], b.h + rimH / 2, r2[1]), new THREE.Quaternion(),
            new THREE.Vector3(r2[2], rimH, r2[3]));
          rimMesh.setMatrixAt(i * 4 + k, m);
          rimMesh.setColorAt(i * 4 + k, col);
        });
      });
      capMesh.instanceMatrix.needsUpdate = true;
      rimMesh.instanceMatrix.needsUpdate = true;
      if (capMesh.instanceColor) capMesh.instanceColor.needsUpdate = true;
      if (rimMesh.instanceColor) rimMesh.instanceColor.needsUpdate = true;
      capMesh.receiveShadow = true;
      rimMesh.castShadow = true; rimMesh.receiveShadow = true;
      scene.add(capMesh); scene.add(rimMesh);

      /* rooftop water tanks (Cairo signature) + stair bulkheads / plant
         boxes, instanced, on a subset of roofs */
      var tanks = [], bulkheads = [];
      blocks.forEach(function (b) {
        if (rnd() < 0.42) tanks.push({
          x: b.x + (rnd() - 0.5) * Math.max(1, b.w - 3.4), z: b.z + (rnd() - 0.5) * Math.max(1, b.d - 3.4),
          y: b.h + 0.15, s: 0.75 + rnd() * 0.8
        });
        if (rnd() < 0.55) bulkheads.push({
          x: b.x + (rnd() - 0.5) * Math.max(1, b.w - 4), z: b.z + (rnd() - 0.5) * Math.max(1, b.d - 4),
          y: b.h + 0.15, w: 1.8 + rnd() * 2.2, h: 1.1 + rnd() * 1.1, d: 1.6 + rnd() * 1.8
        });
        if (rnd() < 0.3) bulkheads.push({ /* small AC / vent box */
          x: b.x + (rnd() - 0.5) * Math.max(1, b.w - 2.6), z: b.z + (rnd() - 0.5) * Math.max(1, b.d - 2.6),
          y: b.h + 0.15, w: 0.9 + rnd() * 0.7, h: 0.55 + rnd() * 0.4, d: 0.9 + rnd() * 0.7
        });
      });
      var tankGeo = new THREE.CylinderGeometry(0.95, 0.95, 1.7, 14); tankGeo.translate(0, 0.85, 0);
      var tankMesh = new THREE.InstancedMesh(tankGeo,
        new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.15 }), Math.max(1, tanks.length));
      tanks.forEach(function (tk, i) {
        m.compose(new THREE.Vector3(tk.x, tk.y, tk.z), new THREE.Quaternion(),
          new THREE.Vector3(tk.s, tk.s * (0.85 + rnd() * 0.4), tk.s));
        tankMesh.setMatrixAt(i, m);
        var tp = rnd();
        if (tp < 0.45) col.setHSL(0.1, 0.08, 0.62 + rnd() * 0.18);        /* white/cream */
        else if (tp < 0.75) col.setHSL(0.58, 0.3, 0.3 + rnd() * 0.14);    /* blue plastic */
        else col.setHSL(0.05, 0.12, 0.16 + rnd() * 0.1);                  /* black */
        tankMesh.setColorAt(i, col);
      });
      tankMesh.count = tanks.length;
      tankMesh.instanceMatrix.needsUpdate = true;
      if (tankMesh.instanceColor) tankMesh.instanceColor.needsUpdate = true;
      tankMesh.castShadow = true;
      scene.add(tankMesh);
      var bulkMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1),
        new THREE.MeshStandardMaterial({ roughness: 0.95 }), Math.max(1, bulkheads.length));
      bulkheads.forEach(function (bh, i) {
        m.compose(new THREE.Vector3(bh.x, bh.y + bh.h / 2, bh.z), new THREE.Quaternion(),
          new THREE.Vector3(bh.w, bh.h, bh.d));
        bulkMesh.setMatrixAt(i, m);
        col.setHSL(0.07 + rnd() * 0.03, 0.16 + rnd() * 0.16, 0.3 + rnd() * 0.16);
        bulkMesh.setColorAt(i, col);
      });
      bulkMesh.count = bulkheads.length;
      bulkMesh.instanceMatrix.needsUpdate = true;
      if (bulkMesh.instanceColor) bulkMesh.instanceColor.needsUpdate = true;
      bulkMesh.castShadow = true; bulkMesh.receiveShadow = true;
      scene.add(bulkMesh);

      /* window grids on all four faces: unique bays from an 8x4 atlas
         (shutters/curtains/silhouettes), ~40% warm-lit at dusk with
         per-window brightness; wall AC units under a subset */
      var wins = [];
      blocks.forEach(function (b) {
        var rows = Math.max(1, Math.floor(b.h / 2.1));
        var colsX = Math.max(2, Math.floor(b.w / 2.3));
        var colsZ = Math.max(2, Math.floor(b.d / 2.3));
        for (var r = 0; r < rows; r++) {
          var wy = 1.1 + r * 2.1;
          if (wy > b.h - 0.6) break;
          for (var cx = 0; cx < colsX; cx++) {
            var wx = b.x - b.w / 2 + (cx + 0.5) * (b.w / colsX);
            if (rnd() > 0.22) wins.push({ x: wx, y: wy, z: b.z + b.d / 2 + 0.04, ry: 0 });
            if (rnd() > 0.22) wins.push({ x: wx, y: wy, z: b.z - b.d / 2 - 0.04, ry: Math.PI });
          }
          for (var cz = 0; cz < colsZ; cz++) {
            var wz = b.z - b.d / 2 + (cz + 0.5) * (b.d / colsZ);
            if (rnd() > 0.22) wins.push({ x: b.x + b.w / 2 + 0.04, y: wy, z: wz, ry: Math.PI / 2 });
            if (rnd() > 0.22) wins.push({ x: b.x - b.w / 2 - 0.04, y: wy, z: wz, ry: -Math.PI / 2 });
          }
        }
      });
      var cityDay = makeBayAtlas(8, 4, 64, 80, 3100, false, 0.42);
      var cityNight = makeBayAtlas(8, 4, 64, 80, 3100, true, 0.42);
      var cityWinMat = windowMaterial(cityDay, cityNight, 8, 4);
      duskHooks.push(function (duskT, s) {
        cityWinMat.uniforms.uAlive.value = smoother(clamp01((s - 3.1) / 1.7));
      });
      var bays = [], vars = [], acs = [];
      wins.forEach(function (w) {
        var cell = Math.floor(rnd() * 32);
        bays.push(cell % 8, Math.floor(cell / 8));
        vars.push(rnd() < 0.4 ? 0.4 + rnd() * 0.75 : 0, rnd(), 0.78 + rnd() * 0.34, rnd() < 0.5 ? 1 : 0);
        if (rnd() < 0.2) acs.push(w);
      });
      var winCity = new THREE.InstancedMesh(
        bayAttributes(new THREE.PlaneGeometry(1.05, 1.32), bays, vars),
        cityWinMat, wins.length);
      wins.forEach(function (w, i) {
        e.set(0, w.ry, 0); q.setFromEuler(e);
        m.compose(new THREE.Vector3(w.x, w.y, w.z), q, new THREE.Vector3(1, 1, 1));
        winCity.setMatrixAt(i, m);
      });
      winCity.instanceMatrix.needsUpdate = true;
      scene.add(winCity);
      var acMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(0.85, 0.58, 0.34),
        new THREE.MeshStandardMaterial({ roughness: 0.8, metalness: 0.2 }), Math.max(1, acs.length));
      acs.forEach(function (w, i) {
        e.set(0, w.ry, 0); q.setFromEuler(e);
        m.compose(new THREE.Vector3(w.x + Math.sin(w.ry) * 0.2, w.y - 0.98, w.z + Math.cos(w.ry) * 0.2),
          q, new THREE.Vector3(1, 1, 1));
        acMesh.setMatrixAt(i, m);
        col.setHSL(0.09, 0.1 + rnd() * 0.1, 0.48 + rnd() * 0.2);
        acMesh.setColorAt(i, col);
      });
      acMesh.count = acs.length;
      acMesh.instanceMatrix.needsUpdate = true;
      if (acMesh.instanceColor) acMesh.instanceColor.needsUpdate = true;
      scene.add(acMesh);
      return mesh;
    }
    city(mobile ? 150 : 240, function () {
      var x = (rnd() - 0.5) * 230, z = (rnd() - 0.5) * 230;
      if (Math.hypot(x, z) < 36) return null;
      /* centres stay inside a street-grid block (streets at 19+38k / 17+38k,
         8 wide), so buildings front streets instead of sitting on them */
      var mx = ((x - 19) % 38 + 38) % 38, mz = ((z - 17) % 38 + 38) % 38;
      if (mx < 11 || mx > 27 || mz < 11 || mz > 27) return null;
      var far = Math.hypot(x, z) / 160;
      return { x: x, z: z, w: 6 + rnd() * 9, d: 6 + rnd() * 9, h: 3 + rnd() * (7 + far * 12), l: 0.30 + rnd() * 0.16 };
    }, new THREE.MeshStandardMaterial({ roughness: 0.95 }), true);
    city(mobile ? 36 : 56, function () {
      var a = rnd() * Math.PI * 2, r = 150 + rnd() * 80;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, w: 12 + rnd() * 16, d: 12 + rnd() * 16, h: 20 + rnd() * 34, l: 0.20 + rnd() * 0.09, rot: rnd() * 0.6 };
    }, new THREE.MeshStandardMaterial({ roughness: 1 }), false);

    /* ---------------- the tower ---------------- */
    var FLOORS = 17, FH = 2.1, BASE = 5, TW = 18, TD = 12;
    var TOP = BASE + FLOORS * FH; /* 40.7 */
    var tower = new THREE.Group(); scene.add(tower);

    var steelMat = new THREE.MeshStandardMaterial({ color: 0xa37f4a, metalness: 0.6, roughness: 0.45 });
    var slabMat = new THREE.MeshStandardMaterial({ color: 0x6e5638, metalness: 0.2, roughness: 0.75 });
    var brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 0.8, roughness: 0.32, emissive: 0x6b4a14, emissiveIntensity: 0.18 });
    var stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a6f4d, metalness: 0.05, roughness: 0.85 });
    var stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x5d4832, metalness: 0.05, roughness: 0.9 });

    /* plaza the podium stands on: paved slab, entrance steps, planters and
       a soft contact-shadow pool, so the base is grounded, not floating */
    var plaza = new THREE.Mesh(new THREE.BoxGeometry(46, 0.36, 34),
      new THREE.MeshStandardMaterial({ color: 0x7d6547, metalness: 0.02, roughness: 0.95 }));
    plaza.position.set(0, 0.18, 2);
    plaza.receiveShadow = true; plaza.castShadow = false;
    tower.add(plaza);
    var plazaTrim = new THREE.Mesh(new THREE.BoxGeometry(46.4, 0.14, 34.4), stoneDarkMat);
    plazaTrim.position.set(0, 0.07, 2); plazaTrim.receiveShadow = true;
    tower.add(plazaTrim);
    /* paved plaza surface: stone tile grid, brass inlay border, medallion */
    var pavCan = document.createElement('canvas'); pavCan.width = 512; pavCan.height = 384;
    var ptx = pavCan.getContext('2d');
    var pR = mulberry(777);
    ptx.fillStyle = '#8a7050'; ptx.fillRect(0, 0, 512, 384);
    for (var py2 = 0; py2 < 12; py2++) for (var px2 = 0; px2 < 16; px2++) {
      ptx.fillStyle = 'hsl(' + (30 + pR() * 12) + ',' + (26 + pR() * 16) + '%,' + (38 + pR() * 14) + '%)';
      ptx.fillRect(px2 * 32 + 1, py2 * 32 + 1, 30, 30);
    }
    ptx.strokeStyle = 'rgba(201,160,90,0.85)'; ptx.lineWidth = 3;
    ptx.strokeRect(18, 18, 476, 348);
    ptx.lineWidth = 1.4; ptx.strokeRect(30, 30, 452, 324);
    ptx.beginPath(); ptx.arc(256, 192, 74, 0, 7); ptx.stroke();
    ptx.beginPath(); ptx.arc(256, 192, 56, 0, 7); ptx.stroke();
    var pavTex = new THREE.CanvasTexture(pavCan);
    pavTex.colorSpace = THREE.SRGBColorSpace;
    pavTex.anisotropy = 4;
    var paving = new THREE.Mesh(new THREE.PlaneGeometry(46, 34),
      new THREE.MeshStandardMaterial({ map: pavTex, roughness: 0.95 }));
    paving.rotation.x = -Math.PI / 2;
    paving.position.set(0, 0.37, 2);
    paving.receiveShadow = true;
    tower.add(paving);
    /* radial-gradient contact shadow (canvas texture) under the whole base */
    var aoCanvas = document.createElement('canvas'); aoCanvas.width = aoCanvas.height = 256;
    var aoCtx = aoCanvas.getContext('2d');
    var aoGrad = aoCtx.createRadialGradient(128, 128, 30, 128, 128, 128);
    aoGrad.addColorStop(0, 'rgba(8,4,2,0.62)');
    aoGrad.addColorStop(0.62, 'rgba(8,4,2,0.34)');
    aoGrad.addColorStop(1, 'rgba(8,4,2,0)');
    aoCtx.fillStyle = aoGrad; aoCtx.fillRect(0, 0, 256, 256);
    var contactAO = new THREE.Mesh(new THREE.PlaneGeometry(58, 44),
      new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(aoCanvas), transparent: true, depthWrite: false }));
    contactAO.rotation.x = -Math.PI / 2;
    contactAO.position.set(0, 0.39, 2);
    tower.add(contactAO);
    /* entrance steps up to the lobby */
    [[16, 0.18, 13.6], [15, 0.36, 12.9], [14, 0.54, 12.2]].forEach(function (s) {
      var step = new THREE.Mesh(new THREE.BoxGeometry(s[0], 0.18, 1.5), stoneMat);
      step.position.set(0, s[1], s[2]);
      step.castShadow = true; step.receiveShadow = true;
      tower.add(step);
    });
    /* planters with shrubs flanking the entrance and plaza corners */
    var shrubMat = new THREE.MeshStandardMaterial({ color: 0x3d5a2e, roughness: 1 });
    [[-11.5, 12.6], [11.5, 12.6], [-19, 14.5], [19, 14.5], [-19, -9.5], [19, -9.5]].forEach(function (p) {
      var planter = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.85, 1.7), stoneDarkMat);
      planter.position.set(p[0], 0.78, p[1]);
      planter.castShadow = true; planter.receiveShadow = true;
      tower.add(planter);
      for (var sh = -1; sh <= 1; sh++) {
        var shrub = new THREE.Mesh(new THREE.IcosahedronGeometry(0.85, 1), shrubMat);
        shrub.position.set(p[0] + sh * 1.45, 1.55, p[1]);
        shrub.scale.y = 0.72;
        shrub.castShadow = true;
        tower.add(shrub);
      }
    });

    /* podium: sandstone block on a darker plinth, stone cornice on top,
       lobby glazing as a mullioned band (not one glowing golden slab) */
    var plinth = new THREE.Mesh(new THREE.BoxGeometry(27.4, 0.7, 19.4), stoneDarkMat);
    plinth.position.y = 0.71; /* sits on the plaza (top y=0.36) */
    plinth.castShadow = true; plinth.receiveShadow = true;
    tower.add(plinth);
    var podium = new THREE.Mesh(
      new THREE.BoxGeometry(26, BASE - 0.36, 18),
      new THREE.MeshStandardMaterial({ color: 0x77603f, metalness: 0.08, roughness: 0.8 })
    );
    podium.position.y = (BASE + 0.36) / 2; /* plaza top (0.36) up to BASE */
    podium.castShadow = true; podium.receiveShadow = true;
    tower.add(podium);
    var cornice = new THREE.Mesh(new THREE.BoxGeometry(27, 0.4, 19), stoneMat);
    cornice.position.y = BASE + 0.2; /* podium roof terrace the tower rises through */
    cornice.castShadow = true; cornice.receiveShadow = true;
    tower.add(cornice);
    var lobbyGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb45e, transparent: true, opacity: 0, toneMapped: false });
    var lobbyGlow = new THREE.Mesh(new THREE.PlaneGeometry(20, 3.1), lobbyGlowMat);
    lobbyGlow.position.set(0, 2.55, 9.06); tower.add(lobbyGlow);
    var mullionMat = new THREE.MeshStandardMaterial({ color: 0x3a2c1c, metalness: 0.4, roughness: 0.6 });
    for (var mu = -5; mu <= 5; mu++) {
      var mullion = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.3, 0.1), mullionMat);
      mullion.position.set(mu * 2, 2.55, 9.12);
      tower.add(mullion);
    }
    var canopyMat = new THREE.MeshStandardMaterial({ color: 0x9a7a48, metalness: 0.55, roughness: 0.45 });
    var canopy = new THREE.Mesh(new THREE.BoxGeometry(14, 0.22, 3.4), canopyMat);
    canopy.position.set(0, 4.55, 10.4);
    canopy.castShadow = true;
    tower.add(canopy);
    [-6.4, 6.4].forEach(function (cx) {
      var post = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4.19, 10), canopyMat);
      post.position.set(cx, 2.46, 11.8); /* plaza (0.36) to canopy underside */
      post.castShadow = true;
      tower.add(post);
    });

    /* structure: one group per floor (slab + columns), rises in stage 01 */
    var slabGeo = new THREE.BoxGeometry(TW + 0.7, 0.18, TD + 0.7);
    var colGeo = new THREE.BoxGeometry(0.3, FH, 0.3);
    var floorGroups = [];
    for (var fi = 0; fi < FLOORS; fi++) {
      var g = new THREE.Group();
      g.position.y = BASE + fi * FH;
      var slab = new THREE.Mesh(slabGeo, slabMat); slab.position.y = FH;
      slab.castShadow = true; slab.receiveShadow = true; g.add(slab);
      [-8.8, -3, 3, 8.8].forEach(function (cx) {
        [-5.8, 5.8].forEach(function (cz) {
          var c = new THREE.Mesh(colGeo, steelMat);
          c.position.set(cx, FH / 2, cz);
          c.castShadow = true;
          g.add(c);
        });
      });
      tower.add(g); floorGroups.push(g);
    }

    /* facade: glass core + instanced windows + balcony slabs (stage 02) */
    var glassMat = new THREE.MeshStandardMaterial({
      color: 0x2c4e61, metalness: 0.15, roughness: 0.16, transparent: true, opacity: 0,
      emissive: 0x14303f, emissiveIntensity: 0.35
    });
    var glass = new THREE.Mesh(new THREE.BoxGeometry(TW - 0.4, FLOORS * FH, TD - 0.4), glassMat);
    glass.visible = false; tower.add(glass);

    var winData = [];
    for (var wf = 0; wf < FLOORS; wf++) {
      var wy = BASE + wf * FH + FH * 0.52;
      for (var wc = 0; wc < 9; wc++) {
        var wx = -8 + wc * 2;
        winData.push({ x: wx, y: wy, z: TD / 2 + 0.03, ry: 0, floor: wf, lit: rnd() < 0.62, warm: 0.55 + rnd() * 0.45, tone: rnd() });
        winData.push({ x: wx, y: wy, z: -TD / 2 - 0.03, ry: Math.PI, floor: wf, lit: rnd() < 0.5, warm: 0.55 + rnd() * 0.45, tone: rnd() });
      }
      for (var sc = 0; sc < 5; sc++) {
        var sz = -4 + sc * 2;
        winData.push({ x: TW / 2 + 0.03, y: wy, z: sz, ry: Math.PI / 2, floor: wf, lit: rnd() < 0.55, warm: 0.55 + rnd() * 0.45, tone: rnd() });
        winData.push({ x: -TW / 2 - 0.03, y: wy, z: sz, ry: -Math.PI / 2, floor: wf, lit: rnd() < 0.55, warm: 0.55 + rnd() * 0.45, tone: rnd() });
      }
    }
    /* unique-bay atlas: 16x8 = 128 individually painted bays (2048x1024,
       1024x512 on mobile), day + night versions sharing layout/seeds.
       Each window instance picks a bay (never repeating its left or
       below neighbour), a flip, a day brightness and a lit level/warmth,
       so neither the day facade nor the dusk finale has a cloned rhythm. */
    var bayCell = mobile ? 64 : 128;
    var towerDay = makeBayAtlas(16, 8, bayCell, bayCell, 5100, false, 0);
    var towerNight = makeBayAtlas(16, 8, bayCell, bayCell, 5100, true, 0);
    var winMat = windowMaterial(towerDay, towerNight, 16, 8);
    var perFloor = 28, bayOf = [], tBays = [], tVars = [];
    winData.forEach(function (w, i) {
      var cell = Math.floor(rnd() * 128), guard2 = 0;
      while (guard2++ < 8 && (cell === bayOf[i - 1] || cell === bayOf[i - perFloor])) {
        cell = (cell + 1 + Math.floor(rnd() * 31)) % 128;
      }
      bayOf[i] = cell;
      tBays.push(cell % 16, Math.floor(cell / 16));
      tVars.push(
        w.lit ? (w.tone < 0.16 ? 0.34 + rnd() * 0.2 : 0.62 + rnd() * 0.63) : 0,
        rnd(),                       /* warmth: deep amber -> pale gold */
        0.8 + rnd() * 0.36,          /* day glass brightness */
        rnd() < 0.5 ? 1 : 0);        /* horizontal flip doubles variety */
    });
    var winMesh = new THREE.InstancedMesh(
      bayAttributes(new THREE.PlaneGeometry(1.72, 1.86), tBays, tVars),
      winMat, winData.length);
    tower.add(winMesh);
    var lastFacadeT = -1;
    /* facadeT scales windows in floor by floor (stage 02); aliveT drives
       the shader's day->warm-lit mix (interiors stage 03, full at dusk) */
    function updateWindows(facadeT, aliveT) {
      winMat.uniforms.uAlive.value = aliveT;
      if (Math.abs(facadeT - lastFacadeT) <= 0.0005) return;
      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(),
          v = new THREE.Vector3(), s3 = new THREE.Vector3();
      for (var i = 0; i < winData.length; i++) {
        var w = winData[i];
        var local = smoother(facadeT * FLOORS - w.floor);
        e.set(0, w.ry, 0); q.setFromEuler(e);
        v.set(w.x, w.y, w.z); s3.set(1, Math.max(0.0001, local), 1);
        m.compose(v, q, s3);
        winMesh.setMatrixAt(i, m);
      }
      winMesh.instanceMatrix.needsUpdate = true;
      lastFacadeT = facadeT;
    }
    updateWindows(0, 0);
    var balconyGeo = new THREE.BoxGeometry(TW - 1, 0.12, 1.15);
    var balconies = [];
    for (var bi = 0; bi < FLOORS; bi++) {
      var bal = new THREE.Mesh(balconyGeo, slabMat);
      bal.position.set(0, BASE + bi * FH + 0.35, TD / 2 + 0.62);
      bal.castShadow = true;
      bal.visible = false; tower.add(bal); balconies.push(bal);
    }
    /* brass corner fins + crown */
    var finGeo = new THREE.BoxGeometry(0.22, FLOORS * FH, 0.22);
    var fins = [];
    [[-TW / 2, -TD / 2], [TW / 2, -TD / 2], [-TW / 2, TD / 2], [TW / 2, TD / 2]].forEach(function (p) {
      var fin = new THREE.Mesh(finGeo, brassMat);
      fin.position.set(p[0], BASE, p[1]); fin.visible = false;
      tower.add(fin); fins.push(fin);
    });
    var crown = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.5, 0.35, TD + 0.5), brassMat);
    crown.position.y = TOP + 0.18; crown.visible = false;
    crown.castShadow = true; crown.receiveShadow = true;
    tower.add(crown);

    /* electrical riser: glow spine + floor boards + travelling pulses (stage 04) */
    var riserMat = new THREE.MeshBasicMaterial({ color: 0xffc06a, transparent: true, opacity: 0, toneMapped: false });
    var riser = new THREE.Mesh(new THREE.BoxGeometry(0.2, FLOORS * FH, 0.2), riserMat);
    riser.position.set(-TW / 2 - 0.35, BASE + FLOORS * FH / 2, 0); tower.add(riser);
    var dotGeo = new THREE.SphereGeometry(0.17, 10, 10);
    var dots = [];
    for (var di = 0; di < FLOORS; di++) {
      var dot = new THREE.Mesh(dotGeo, riserMat);
      dot.position.set(-TW / 2 - 0.35, BASE + di * FH + FH / 2, 0);
      tower.add(dot); dots.push(dot);
    }
    var pulses = [];
    for (var pi = 0; pi < 3; pi++) {
      var pulse = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0xffe0a8, transparent: true, opacity: 0, toneMapped: false }));
      pulse.position.set(-TW / 2 - 0.35, BASE, 0); tower.add(pulse); pulses.push(pulse);
    }

    /* roof plant (stage 05): parapet + deck, PV rows on rails, two hydrogen
       bullet tanks on saddle supports with pipework, louvered electrolyzer /
       fuel-cell plant boxes. Everything sits on the deck (local y=0). */
    var roof = new THREE.Group(); roof.position.y = TOP + 0.36; tower.add(roof);
    var deck = new THREE.Mesh(new THREE.BoxGeometry(TW - 0.5, 0.14, TD - 0.5),
      new THREE.MeshStandardMaterial({ color: 0x4d3b28, roughness: 1 }));
    deck.position.y = -0.07; deck.receiveShadow = true;
    roof.add(deck);
    /* parapet walls with a stone coping, so plant reads as set back on a roof */
    [[0, -TD / 2 + 0.15, TW, 0.3], [0, TD / 2 - 0.15, TW, 0.3],
     [-TW / 2 + 0.15, 0, 0.3, TD], [TW / 2 - 0.15, 0, 0.3, TD]].forEach(function (p) {
      var wall = new THREE.Mesh(new THREE.BoxGeometry(p[2], 0.85, p[3]), stoneMat);
      wall.position.set(p[0], 0.42, p[1]);
      wall.castShadow = true; wall.receiveShadow = true;
      roof.add(wall);
      var coping = new THREE.Mesh(new THREE.BoxGeometry(p[2] + 0.12, 0.1, p[3] + 0.12), stoneDarkMat);
      coping.position.set(p[0], 0.9, p[1]);
      coping.castShadow = true;
      roof.add(coping);
    });
    var pvMat = new THREE.MeshStandardMaterial({
      color: 0x2a3d55, metalness: 0.6, roughness: 0.32,
      emissive: 0x8a5a1e, emissiveIntensity: 0
    });
    var pvGeo = new THREE.BoxGeometry(3.1, 0.09, 2.0);
    for (var px = 0; px < 3; px++) for (var pz = 0; pz < 3; pz++) {
      var panel = new THREE.Mesh(pvGeo, pvMat);
      panel.position.set(-6.4 + px * 3.5, 0.82, -3.4 + pz * 2.7);
      panel.rotation.x = -0.34;
      panel.castShadow = true;
      roof.add(panel);
      [-1.35, 1.35].forEach(function (lx) {
        var legF = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.5, 0.1), steelMat);
        legF.position.set(panel.position.x + lx, 0.25, panel.position.z - 0.72);
        roof.add(legF);
        var legB = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.12, 0.1), steelMat);
        legB.position.set(panel.position.x + lx, 0.56, panel.position.z + 0.72);
        roof.add(legB);
      });
    }
    /* hydrogen bullet tanks: muted sage-steel cylinders with dished ends,
       resting in saddle supports, piped together and to the plant boxes */
    var tankMat = new THREE.MeshStandardMaterial({ color: 0x9aa294, metalness: 0.55, roughness: 0.42 });
    var pipeMat = new THREE.MeshStandardMaterial({ color: 0x7d7466, metalness: 0.7, roughness: 0.38 });
    var ringMat = new THREE.MeshBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0, toneMapped: false });
    [-2.5, 1.5].forEach(function (tz) {
      var tank = new THREE.Group();
      tank.position.set(6.3, 1.02, tz);
      var shell = new THREE.Mesh(new THREE.CylinderGeometry(0.82, 0.82, 2.9, 24), tankMat);
      shell.rotation.x = Math.PI / 2; /* axis along z */
      shell.castShadow = true; shell.receiveShadow = true;
      tank.add(shell);
      [-1.45, 1.45].forEach(function (ez) {
        var capEnd = new THREE.Mesh(new THREE.SphereGeometry(0.82, 24, 12), tankMat);
        capEnd.scale.set(1, 1, 0.42);
        capEnd.position.z = ez;
        capEnd.castShadow = true;
        tank.add(capEnd);
      });
      var band = new THREE.Mesh(new THREE.TorusGeometry(0.845, 0.035, 8, 36), pipeMat);
      tank.add(band);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.03, 8, 36), ringMat);
      ring.position.z = 0.55;
      tank.add(ring);
      roof.add(tank);
      [-0.95, 0.95].forEach(function (sz) {
        var saddle = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.62, 0.34), stoneDarkMat);
        saddle.position.set(6.3, 0.31, tz + sz);
        saddle.castShadow = true; saddle.receiveShadow = true;
        roof.add(saddle);
      });
      var riserPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.55, 10), pipeMat);
      riserPipe.position.set(6.3, 2.05, tz);
      roof.add(riserPipe);
    });
    /* pipe run linking the tanks to the electrolyzer skid */
    var pipeRun = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 6.4, 10), pipeMat);
    pipeRun.rotation.x = Math.PI / 2;
    pipeRun.position.set(5.15, 0.42, 0.4);
    pipeRun.castShadow = true;
    roof.add(pipeRun);
    [-2.5, 1.5].forEach(function (tz) {
      var branch = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.25, 10), pipeMat);
      branch.rotation.z = Math.PI / 2;
      branch.position.set(5.72, 0.42, tz);
      roof.add(branch);
    });
    /* electrolyzer + fuel-cell plant boxes: muted enclosures, louvered
       fronts, roof vents and a plinth, sized like real rooftop plant */
    var skidMat = new THREE.MeshStandardMaterial({ color: 0x6d6252, metalness: 0.35, roughness: 0.6 });
    var louverMat = new THREE.MeshStandardMaterial({ color: 0x3d352a, metalness: 0.3, roughness: 0.7 });
    [[3.4, 4.35, 4.4, 1.55, 1.9], [-2.6, 4.45, 3.4, 1.3, 1.7]].forEach(function (b) {
      var skid = new THREE.Mesh(new THREE.BoxGeometry(b[2], b[3], b[4]), skidMat);
      skid.position.set(b[0], b[3] / 2 + 0.12, b[1]);
      skid.castShadow = true; skid.receiveShadow = true;
      roof.add(skid);
      var skidPlinth = new THREE.Mesh(new THREE.BoxGeometry(b[2] + 0.24, 0.14, b[4] + 0.24), stoneDarkMat);
      skidPlinth.position.set(b[0], 0.07, b[1]);
      skidPlinth.receiveShadow = true;
      roof.add(skidPlinth);
      for (var lv = 0; lv < 4; lv++) {
        var louver = new THREE.Mesh(new THREE.BoxGeometry(b[2] - 0.5, 0.09, 0.05), louverMat);
        louver.position.set(b[0], 0.45 + lv * 0.3, b[1] - b[4] / 2 - 0.03);
        roof.add(louver);
      }
      [-b[2] / 4, b[2] / 4].forEach(function (vx) {
        var vent = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.42, 14), pipeMat);
        vent.position.set(b[0] + vx, b[3] + 0.32, b[1]);
        vent.castShadow = true;
        roof.add(vent);
      });
    });
    roof.visible = false;

    /* construction crane: present early, fades as the building completes */
    var craneMats = [];
    function craneMat(color) {
      var mm = new THREE.MeshStandardMaterial({ color: color, metalness: 0.5, roughness: 0.5, transparent: true });
      craneMats.push(mm); return mm;
    }
    var crane = new THREE.Group(); crane.position.set(17, 0, -11); scene.add(crane);
    var mast = new THREE.Mesh(new THREE.BoxGeometry(1.1, 47, 1.1),
      new THREE.MeshBasicMaterial({ color: 0xc09a5c, wireframe: true, transparent: true, opacity: 0.85 }));
    craneMats.push(mast.material);
    mast.position.y = 23.5; crane.add(mast);
    var jib = new THREE.Group(); jib.position.y = 46.6; crane.add(jib);
    var jibArm = new THREE.Mesh(new THREE.BoxGeometry(30, 0.55, 0.55), craneMat(0xb08a4e));
    jibArm.position.x = -11; jibArm.castShadow = true; jib.add(jibArm);
    var counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 1.6), craneMat(0x6b543a));
    counter.position.set(5.5, -0.6, 0); jib.add(counter);
    var apex = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.4, 0.4), craneMat(0xb08a4e));
    apex.position.y = 2.2; jib.add(apex);
    /* tie bars from the apex to jib tip and counter-jib (real tower-crane
       geometry, replacing any stray dangling lines) */
    function bar(a, b, r, mat, parent) {
      var dir = new THREE.Vector3().subVectors(b, a);
      var len = dir.length();
      var mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
      mesh.position.copy(a).addScaledVector(dir, 0.5);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
      parent.add(mesh);
      return mesh;
    }
    var tieMat = craneMat(0xd8bc84);
    bar(new THREE.Vector3(0, 4.35, 0), new THREE.Vector3(-25.6, 0.3, 0), 0.045, tieMat, jib);
    bar(new THREE.Vector3(0, 4.35, 0), new THREE.Vector3(6.8, 0.3, 0), 0.045, tieMat, jib);
    /* trolley + short hoist cable (a real cylinder, not a 1px line) down to a
       hook block with a slung slab load, kept near the top of the frame */
    var trolley = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 0.9), craneMat(0x6b543a));
    trolley.position.set(-20, -0.5, 0); jib.add(trolley);
    var cableMat = craneMat(0xe6cf9e);
    var cable = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1, 6), cableMat);
    jib.add(cable);
    var hookGroup = new THREE.Group(); jib.add(hookGroup);
    var hookBlock = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.8, 0.4), craneMat(0x6b543a));
    hookGroup.add(hookBlock);
    var load = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.32, 2.2), craneMat(0x8a6f4d));
    load.position.y = -1.55; load.castShadow = true;
    hookGroup.add(load);
    var slingMat = craneMat(0xd8bc84);
    [[-1.5, -0.9], [1.5, -0.9], [-1.5, 0.9], [1.5, 0.9]].forEach(function (p) {
      bar(new THREE.Vector3(0, -0.35, 0), new THREE.Vector3(p[0], -1.4, p[1]), 0.03, slingMat, hookGroup);
    });

    /* welding sparks at the rising top floor (stage 01) */
    var SPARKS = mobile ? 50 : 90;
    var sparkGeo = new THREE.BufferGeometry();
    sparkGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(SPARKS * 3), 3));
    var sparkMat = new THREE.PointsMaterial({
      color: 0xffcf87, size: 0.32, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false
    });
    var sparks = new THREE.Points(sparkGeo, sparkMat);
    scene.add(sparks);

    /* camera keyframes: aerial orbit -> descend -> ascend -> dusk pull-back.
       Look points stay near mid-tower and fitCamera() below pulls the camera
       back as far as the current aspect/FOV needs, so the full tower (plaza
       base to crown/roof plant) is in frame at every stage, desktop and
       portrait mobile alike. */
    var KEYS = [
      { p: [64, 46, 78], l: [0, 15, 0] },   /* 01 aerial establishing */
      { p: [34, 15, 52], l: [0, 20, 0] },   /* 02 facade */
      { p: [-40, 26, 40], l: [0, 20.5, 0] },/* 03 interiors */
      { p: [-48, 32, -28], l: [0, 21, 0] }, /* 04 energized (riser side) */
      { p: [40, 57, 52], l: [0, 27, 0] },   /* 05 roof detail, pulled back to keep crown + upper floors */
      { p: [56, 36, 72], l: [0, 20, 0] }    /* 06 dusk pull-back (beyond fit distance) */
    ].map(function (k) {
      return { p: new THREE.Vector3(k.p[0], k.p[1], k.p[2]), l: new THREE.Vector3(k.l[0], k.l[1], k.l[2]) };
    });
    var camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

    /* exact framing fit: three stacked boxes matching the real silhouette
       (wide podium, narrower shaft, roof plant) projected into the current
       frustum. For each corner, solve the camera distance that keeps it
       inside 87% of the half-frustum (13% margin), allowing for a screen
       offset that keeps the tower clear of the caption: right on wide
       screens, up on portrait. Only ever pulls back, never pushes in. */
    var FRAME_BOXES = [
      { x: 13.9, y0: -0.6, y1: BASE + 0.6, z: 12.3 },  /* podium + canopy/steps */
      { x: 9.7, y0: BASE, y1: TOP + 0.4, z: 7.3 },     /* shaft, balconies, riser */
      { x: 9.1, y0: TOP, y1: TOP + 2.85, z: 6.1 }      /* crown + roof plant */
    ];
    var frameCorners = [];
    FRAME_BOXES.forEach(function (b) {
      [-b.x, b.x].forEach(function (cx) {
        [b.y0, b.y1].forEach(function (cy) {
          [-b.z, b.z].forEach(function (cz) {
            frameCorners.push(new THREE.Vector3(cx, cy, cz));
          });
        });
      });
    });
    var fitDir = new THREE.Vector3(), fitRight = new THREE.Vector3(),
        fitUp = new THREE.Vector3(), fitA = new THREE.Vector3(),
        WORLD_UP = new THREE.Vector3(0, 1, 0);
    function fitCamera() {
      var aspect = camera.aspect || 1;
      var tanV = Math.tan(camera.fov * Math.PI / 360);
      var tanH = tanV * aspect;
      var sx = aspect >= 1.05 ? 0.20 : 0;   /* tower right of the caption */
      var sy = aspect < 0.8 ? 0.13 : 0;     /* tower above the bottom caption */
      fitDir.subVectors(camPos, camLook);
      var dist = fitDir.length();
      fitDir.divideScalar(dist);
      fitRight.crossVectors(WORLD_UP, fitDir).normalize();
      fitUp.crossVectors(fitDir, fitRight);
      var need = dist, LIM = 0.87;
      for (var i = 0; i < frameCorners.length; i++) {
        fitA.subVectors(frameCorners[i], camLook);
        var aPar = fitA.dot(fitDir);
        var aR = fitA.dot(fitRight);
        var aU = fitA.dot(fitUp);
        /* NDC = (a + shift*tan*D) / (tan*(D - aPar)) must stay within
           ±LIM; solve both bounds for D (shift is applied at distance D,
           so it looms larger for corners nearer than the look plane) */
        need = Math.max(need,
          (aR + LIM * tanH * aPar) / (tanH * (LIM - sx)),
          (-aR + LIM * tanH * aPar) / (tanH * (LIM + sx)),
          (aU + LIM * tanV * aPar) / (tanV * (LIM - sy)),
          (-aU + LIM * tanV * aPar) / (tanV * (LIM + sy)));
      }
      camPos.copy(camLook).addScaledVector(fitDir, need);
      /* shift camera + look together: scene moves opposite on screen */
      camPos.addScaledVector(fitRight, -sx * tanH * need);
      camLook.addScaledVector(fitRight, -sx * tanH * need);
      camPos.addScaledVector(fitUp, -sy * tanV * need);
      camLook.addScaledVector(fitUp, -sy * tanV * need);
    }

    function applyStage(p, time) {
      var s = p * (STAGES - 1);
      var structureT = clamp01(s), facadeT = clamp01(s - 1), interiorT = clamp01(s - 2);
      var energyT = clamp01(s - 3), roofT = clamp01(s - 4), duskT = smoother(clamp01(s - 3.6));

      /* 01 structure rises floor by floor */
      var topBuilt = BASE;
      for (var i = 0; i < FLOORS; i++) {
        var local = smoother(structureT * FLOORS - i);
        var g = floorGroups[i];
        g.visible = local > 0.001;
        g.scale.y = Math.max(0.001, local);
        if (local > 0.5) topBuilt = BASE + (i + 1) * FH;
      }
      sparkMat.opacity = reduce ? 0 : 0.95 * clamp01(1.05 - s) * clamp01(s * 6 + 0.25);
      if (sparkMat.opacity > 0.01) {
        var arr = sparkGeo.attributes.position.array;
        for (var k = 0; k < SPARKS; k++) {
          arr[k * 3] = (Math.random() - 0.5) * TW;
          arr[k * 3 + 1] = topBuilt - Math.random() * 2.4;
          arr[k * 3 + 2] = (Math.random() - 0.5) * TD;
        }
        sparkGeo.attributes.position.needsUpdate = true;
      }

      /* 02 facade closes */
      glass.visible = facadeT > 0.01;
      glass.scale.y = Math.max(0.001, facadeT);
      glass.position.y = BASE + (FLOORS * FH * facadeT) / 2;
      glassMat.opacity = 0.25 + 0.68 * facadeT;
      balconies.forEach(function (bal, bi2) { bal.visible = facadeT * FLOORS > bi2 + 0.4; });
      fins.forEach(function (fin) {
        fin.visible = facadeT > 0.01;
        fin.scale.y = Math.max(0.001, facadeT);
        fin.position.y = BASE + (FLOORS * FH * facadeT) / 2;
      });
      crown.visible = facadeT > 0.92;

      /* 03 interiors light up; 06 dusk completes it: aliveT is 0 through
         the facade stage (cold blue-teal glass), ~0.5 at interiors, and
         1 at the finale, where ~56% of bays burn warm at varied levels
         and the rest fall to dark glass */
      var aliveT = clamp01(interiorT * 0.5 + duskT * 0.75);
      updateWindows(facadeT, aliveT);
      glassMat.emissiveIntensity = 0.35 - 0.22 * duskT;
      lobbyGlowMat.opacity = 0.52 * interiorT; /* warm glazing, not a golden slab */
      lobbyLight.intensity = 70 * interiorT;

      /* 04 systems energize */
      riserMat.opacity = 0.95 * energyT;
      dots.forEach(function (dot, di2) {
        var dl = clamp01(energyT * FLOORS - di2);
        dot.scale.setScalar(Math.max(0.001, dl));
      });
      pulses.forEach(function (pulse, pi2) {
        pulse.material.opacity = reduce ? 0 : 0.95 * energyT;
        var ph = (time * 0.14 + pi2 / 3) % 1;
        pulse.position.y = BASE + ph * FLOORS * FH;
      });

      /* 05 roof plant activates (installed once the facade closes) */
      roof.visible = facadeT > 0.9;
      pvMat.emissiveIntensity = 0.16 * roofT;
      ringMat.opacity = 0.85 * roofT;
      roofLight.intensity = 55 * roofT;

      /* crane works through structure/facade, then fades cleanly away
         before the interiors stage; depthWrite off while fading so the
         transparent parts don't sort against each other */
      var craneFade = 1 - clamp01((s - 2.15) / 0.8);
      crane.visible = craneFade > 0.01;
      if (crane.visible) {
        craneMats.forEach(function (mm) {
          mm.opacity = (mm === mast.material ? 0.85 : 1) * craneFade;
          mm.depthWrite = craneFade > 0.98;
        });
        jib.rotation.y = reduce ? 0.5 : 0.5 + Math.sin(time * 0.11) * 0.4;
        /* short, tidy hoist: load travels a few metres near the rising top */
        var hookY = reduce ? -7.5 : -6.5 - (Math.sin(time * 0.23) * 0.5 + 0.5) * 3.5;
        hookGroup.position.set(-20, hookY, 0);
        var cableLen = -0.75 - (hookY + 0.4);
        cable.scale.y = Math.max(0.1, cableLen);
        cable.position.set(-20, -0.75 - cableLen / 2, 0);
      }

      /* 06 dusk: sun and hemisphere settle, brass keeps a restrained glow */
      skyUni.uDusk.value = duskT;
      starMat.opacity = 0.85 * duskT;
      sun.intensity = 2.7 - 1.25 * duskT;
      hemi.intensity = 1.3 - 0.5 * duskT;
      amb.intensity = 0.32 - 0.14 * duskT;
      brassMat.emissiveIntensity = 0.18 + 0.3 * duskT;
      for (var dh = 0; dh < duskHooks.length; dh++) duskHooks[dh](duskT, s);

      /* camera: eased interpolation between keyframes + gentle idle orbit at the top */
      var seg = Math.min(STAGES - 2, Math.floor(s));
      var lt = smoother(s - seg);
      camPos.lerpVectors(KEYS[seg].p, KEYS[seg + 1].p, lt);
      camLook.lerpVectors(KEYS[seg].l, KEYS[seg + 1].l, lt);
      if (!reduce && p < 0.03) {
        var ang = Math.sin(time * 0.05) * 0.045 * (1 - p / 0.03);
        var ca = Math.cos(ang), sa = Math.sin(ang);
        var x0 = camPos.x, z0 = camPos.z;
        camPos.x = x0 * ca - z0 * sa; camPos.z = x0 * sa + z0 * ca;
      }
      fitCamera(); /* full tower in frame, whatever the aspect */
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }

    function resize() {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      /* FOV widens smoothly as the screen narrows (42° desktop -> 58°
         portrait); fitCamera() then sets the exact distance from the
         tower's bounding box, so framing holds at any aspect */
      camera.fov = camera.aspect >= 1.25 ? 42
        : camera.aspect <= 0.55 ? 58
        : 42 + (1.25 - camera.aspect) / 0.7 * 16;
      camera.updateProjectionMatrix();
    }
    window.addEventListener('resize', resize);
    resize();
    smoothP = rawP;

    var running = true, rafId = 0;
    function frame(now) {
      if (!running) return;
      rafId = requestAnimationFrame(frame);
      var time = now / 1000;
      if (reduce) smoothP = rawP;
      else smoothP += (rawP - smoothP) * 0.055; /* damped, buttery scroll */
      if (Math.abs(rawP - smoothP) < 0.00005) smoothP = rawP;
      applyStage(smoothP, time);
      renderer.render(scene, camera);
    }
    rafId = requestAnimationFrame(frame);
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { running = false; cancelAnimationFrame(rafId); }
      else if (!running) { running = true; rafId = requestAnimationFrame(frame); }
    });
  }).catch(fail);
})();
