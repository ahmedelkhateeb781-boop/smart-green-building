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

  function readScroll() {
    var max = document.documentElement.scrollHeight - window.innerHeight;
    rawP = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
    if (bar) bar.style.width = (rawP * 100).toFixed(2) + '%';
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
    renderer.toneMappingExposure = 1.12;

    var scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x2a1a0e, 110, 340);
    var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 600);

    /* deterministic pseudo-random so the city/windows are stable */
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    function clamp01(v) { return Math.min(1, Math.max(0, v)); }
    function smoother(t) { t = clamp01(t); return t * t * t * (t * (t * 6 - 15) + 10); }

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
          '  vec3 horizon = mix(vec3(0.48,0.29,0.14), vec3(0.36,0.19,0.09), uDusk);',
          '  vec3 mid     = mix(vec3(0.23,0.15,0.10), vec3(0.13,0.08,0.06), uDusk);',
          '  vec3 top     = mix(vec3(0.08,0.06,0.05), vec3(0.03,0.025,0.03), uDusk);',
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

    /* lights */
    scene.add(new THREE.HemisphereLight(0x8a6a44, 0x1a1008, 0.85));
    scene.add(new THREE.AmbientLight(0xffe2b8, 0.22));
    var sun = new THREE.DirectionalLight(0xffb36b, 2.4);
    sun.position.set(-60, 34, 40);
    scene.add(sun);
    var lobbyLight = new THREE.PointLight(0xffb45e, 0, 42, 1.8);
    lobbyLight.position.set(0, 4, 14);
    scene.add(lobbyLight);
    var roofLight = new THREE.PointLight(0xffc98a, 0, 36, 1.8);
    roofLight.position.set(0, 46, 0);
    scene.add(roofLight);

    /* ground, streets, street lights */
    var ground = new THREE.Mesh(
      new THREE.CircleGeometry(300, 40),
      new THREE.MeshStandardMaterial({ color: 0x1e140b, roughness: 1 })
    );
    ground.rotation.x = -Math.PI / 2;
    scene.add(ground);
    var streetMat = new THREE.MeshStandardMaterial({ color: 0x2b1d11, roughness: 0.9 });
    [[0, 17, 260, 9], [19, 0, 9, 260], [0, -20, 260, 8]].forEach(function (s) {
      var st = new THREE.Mesh(new THREE.PlaneGeometry(s[2], s[3]), streetMat);
      st.rotation.x = -Math.PI / 2; st.position.set(s[0], 0.02, s[1]);
      scene.add(st);
    });
    var lampGeo = new THREE.BufferGeometry(), lampPos = [];
    for (var lx = -90; lx <= 90; lx += 12) { lampPos.push(lx, 0.6, 12.8, lx + 6, 0.6, 21.2); }
    lampGeo.setAttribute('position', new THREE.Float32BufferAttribute(lampPos, 3));
    scene.add(new THREE.Points(lampGeo, new THREE.PointsMaterial({ color: 0xffc98a, size: 0.55, transparent: true, opacity: 0.85 })));

    /* stylized Cairo: instanced low blocks + distant skyline silhouettes */
    function city(count, place, mat) {
      var geo = new THREE.BoxGeometry(1, 1, 1); geo.translate(0, 0.5, 0);
      var mesh = new THREE.InstancedMesh(geo, mat, count);
      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
      var col = new THREE.Color(), placed = 0, guard = 0;
      while (placed < count && guard++ < count * 30) {
        var b = place();
        if (!b) continue;
        e.set(0, b.rot || 0, 0); q.setFromEuler(e);
        m.compose(new THREE.Vector3(b.x, 0, b.z), q, new THREE.Vector3(b.w, b.h, b.d));
        mesh.setMatrixAt(placed, m);
        col.setHSL(0.07 + rnd() * 0.03, 0.32 + rnd() * 0.2, b.l);
        mesh.setColorAt(placed, col);
        placed++;
      }
      mesh.count = placed;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      scene.add(mesh);
      return mesh;
    }
    city(mobile ? 150 : 240, function () {
      var x = (rnd() - 0.5) * 230, z = (rnd() - 0.5) * 230;
      if (Math.hypot(x, z) < 34 || Math.abs(z - 17) < 8 || Math.abs(x - 19) < 8) return null;
      var far = Math.hypot(x, z) / 160;
      return { x: x, z: z, w: 6 + rnd() * 9, d: 6 + rnd() * 9, h: 3 + rnd() * (7 + far * 12), l: 0.10 + rnd() * 0.10 };
    }, new THREE.MeshStandardMaterial({ roughness: 0.95 }));
    city(mobile ? 36 : 56, function () {
      var a = rnd() * Math.PI * 2, r = 150 + rnd() * 80;
      return { x: Math.cos(a) * r, z: Math.sin(a) * r, w: 12 + rnd() * 16, d: 12 + rnd() * 16, h: 20 + rnd() * 34, l: 0.055 + rnd() * 0.04, rot: rnd() * 0.6 };
    }, new THREE.MeshStandardMaterial({ roughness: 1 }));

    /* ---------------- the tower ---------------- */
    var FLOORS = 17, FH = 2.1, BASE = 5, TW = 18, TD = 12;
    var TOP = BASE + FLOORS * FH; /* 40.7 */
    var tower = new THREE.Group(); scene.add(tower);

    var steelMat = new THREE.MeshStandardMaterial({ color: 0x8a6a3d, metalness: 0.65, roughness: 0.42 });
    var slabMat = new THREE.MeshStandardMaterial({ color: 0x4a3823, metalness: 0.25, roughness: 0.7 });
    var brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a05a, metalness: 0.8, roughness: 0.32, emissive: 0x6b4a14, emissiveIntensity: 0.25 });

    /* podium + lobby glow */
    var podium = new THREE.Mesh(
      new THREE.BoxGeometry(26, BASE, 18),
      new THREE.MeshStandardMaterial({ color: 0x33241a, metalness: 0.3, roughness: 0.55 })
    );
    podium.position.y = BASE / 2; tower.add(podium);
    var lobbyGlowMat = new THREE.MeshBasicMaterial({ color: 0xffb45e, transparent: true, opacity: 0, toneMapped: false });
    var lobbyGlow = new THREE.Mesh(new THREE.PlaneGeometry(22, 3.6), lobbyGlowMat);
    lobbyGlow.position.set(0, 2.4, 9.06); tower.add(lobbyGlow);
    var canopy = new THREE.Mesh(new THREE.BoxGeometry(14, 0.22, 3.4), brassMat);
    canopy.position.set(0, 4.4, 10.4); tower.add(canopy);

    /* structure: one group per floor (slab + columns), rises in stage 01 */
    var slabGeo = new THREE.BoxGeometry(TW + 0.7, 0.18, TD + 0.7);
    var colGeo = new THREE.BoxGeometry(0.3, FH, 0.3);
    var floorGroups = [];
    for (var fi = 0; fi < FLOORS; fi++) {
      var g = new THREE.Group();
      g.position.y = BASE + fi * FH;
      var slab = new THREE.Mesh(slabGeo, slabMat); slab.position.y = FH; g.add(slab);
      [-8.8, -3, 3, 8.8].forEach(function (cx) {
        [-5.8, 5.8].forEach(function (cz) {
          var c = new THREE.Mesh(colGeo, steelMat);
          c.position.set(cx, FH / 2, cz); g.add(c);
        });
      });
      tower.add(g); floorGroups.push(g);
    }

    /* facade: glass core + instanced windows + balcony slabs (stage 02) */
    var glassMat = new THREE.MeshStandardMaterial({
      color: 0x3a2817, metalness: 0.55, roughness: 0.28, transparent: true, opacity: 0
    });
    var glass = new THREE.Mesh(new THREE.BoxGeometry(TW - 0.4, FLOORS * FH, TD - 0.4), glassMat);
    glass.visible = false; tower.add(glass);

    var winData = [];
    for (var wf = 0; wf < FLOORS; wf++) {
      var wy = BASE + wf * FH + FH * 0.52;
      for (var wc = 0; wc < 9; wc++) {
        var wx = -8 + wc * 2;
        winData.push({ x: wx, y: wy, z: TD / 2 + 0.03, ry: 0, floor: wf, lit: rnd() < 0.62, warm: 0.75 + rnd() * 0.45 });
        winData.push({ x: wx, y: wy, z: -TD / 2 - 0.03, ry: Math.PI, floor: wf, lit: rnd() < 0.5, warm: 0.75 + rnd() * 0.45 });
      }
      for (var sc = 0; sc < 5; sc++) {
        var sz = -4 + sc * 2;
        winData.push({ x: TW / 2 + 0.03, y: wy, z: sz, ry: Math.PI / 2, floor: wf, lit: rnd() < 0.55, warm: 0.75 + rnd() * 0.45 });
        winData.push({ x: -TW / 2 - 0.03, y: wy, z: sz, ry: -Math.PI / 2, floor: wf, lit: rnd() < 0.55, warm: 0.75 + rnd() * 0.45 });
      }
    }
    var winMesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(1.3, 1.4),
      new THREE.MeshBasicMaterial({ toneMapped: false }),
      winData.length
    );
    tower.add(winMesh);
    var darkWin = new THREE.Color(0x2e2115), litWin = new THREE.Color();
    var lastFacadeT = -1, lastInteriorT = -1;
    function updateWindows(facadeT, interiorT) {
      var m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s3 = new THREE.Vector3();
      var doScale = Math.abs(facadeT - lastFacadeT) > 0.0005;
      var doColor = Math.abs(interiorT - lastInteriorT) > 0.0005;
      if (!doScale && !doColor) return;
      for (var i = 0; i < winData.length; i++) {
        var w = winData[i];
        if (doScale) {
          var local = smoother(facadeT * FLOORS - w.floor);
          e.set(0, w.ry, 0); q.setFromEuler(e);
          v.set(w.x, w.y, w.z); s3.set(1, Math.max(0.0001, local), 1);
          m.compose(v, q, s3);
          winMesh.setMatrixAt(i, m);
        }
        if (doColor) {
          if (w.lit) {
            litWin.setRGB(1.0 * w.warm, 0.66 * w.warm, 0.32 * w.warm);
            winMesh.setColorAt(i, darkWin.clone().lerp(litWin, interiorT));
          } else {
            winMesh.setColorAt(i, darkWin);
          }
        }
      }
      if (doScale) winMesh.instanceMatrix.needsUpdate = true;
      if (doColor && winMesh.instanceColor) winMesh.instanceColor.needsUpdate = true;
      lastFacadeT = facadeT; lastInteriorT = interiorT;
    }
    updateWindows(0, 0);

    var balconyGeo = new THREE.BoxGeometry(TW - 1, 0.12, 1.15);
    var balconies = [];
    for (var bi = 0; bi < FLOORS; bi++) {
      var bal = new THREE.Mesh(balconyGeo, slabMat);
      bal.position.set(0, BASE + bi * FH + 0.35, TD / 2 + 0.62);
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
    crown.position.y = TOP + 0.18; crown.visible = false; tower.add(crown);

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

    /* roof plant: PV array, hydrogen tanks, electrolyzer + fuel cell (stage 05) */
    var roof = new THREE.Group(); roof.position.y = TOP; tower.add(roof);
    var pvMat = new THREE.MeshStandardMaterial({
      color: 0x22344a, metalness: 0.65, roughness: 0.3,
      emissive: 0xb06a1e, emissiveIntensity: 0
    });
    var pvGeo = new THREE.BoxGeometry(3.1, 0.09, 2.0);
    for (var px = 0; px < 4; px++) for (var pz = 0; pz < 3; pz++) {
      var panel = new THREE.Mesh(pvGeo, pvMat);
      panel.position.set(-6.6 + px * 3.5, 0.75, -3.6 + pz * 2.6);
      panel.rotation.x = -0.36;
      roof.add(panel);
      var leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.7, 0.12), steelMat);
      leg.position.set(panel.position.x, 0.35, panel.position.z + 0.5);
      roof.add(leg);
    }
    var tankMat = new THREE.MeshStandardMaterial({ color: 0xe8dcc4, metalness: 0.35, roughness: 0.4 });
    var ringMat = new THREE.MeshBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0, toneMapped: false });
    [2.6, 5.2].forEach(function (tz) {
      var tank = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.4, 20), tankMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(5.6, 1.25, tz - 3.9);
      roof.add(tank);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(1.12, 0.05, 8, 32), ringMat);
      ring.rotation.y = Math.PI / 2;
      ring.position.copy(tank.position);
      roof.add(ring);
    });
    var skidMat = new THREE.MeshStandardMaterial({ color: 0x54402a, metalness: 0.4, roughness: 0.55 });
    [[5.6, 3.4, 3.4, 1.6, 1.8], [1.8, 4.2, 2.4, 1.3, 1.5]].forEach(function (b) {
      var skid = new THREE.Mesh(new THREE.BoxGeometry(b[2], b[3], b[4]), skidMat);
      skid.position.set(b[0], b[3] / 2, b[1]);
      roof.add(skid);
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
      new THREE.MeshBasicMaterial({ color: 0xa8824e, wireframe: true, transparent: true, opacity: 0.85 }));
    craneMats.push(mast.material);
    mast.position.y = 23.5; crane.add(mast);
    var jib = new THREE.Group(); jib.position.y = 46.6; crane.add(jib);
    var jibArm = new THREE.Mesh(new THREE.BoxGeometry(30, 0.55, 0.55), craneMat(0xb08a4e));
    jibArm.position.x = -11; jib.add(jibArm);
    var counter = new THREE.Mesh(new THREE.BoxGeometry(3.2, 2.2, 1.6), craneMat(0x6b543a));
    counter.position.set(5.5, -0.6, 0); jib.add(counter);
    var apex = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.4, 0.4), craneMat(0xb08a4e));
    apex.position.y = 2.2; jib.add(apex);
    var hook = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.35, 1.8), craneMat(0x8a6a3d));
    jib.add(hook);
    var cableGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
    var cableMat = new THREE.LineBasicMaterial({ color: 0xd8bc84, transparent: true, opacity: 0.9 });
    craneMats.push(cableMat);
    var cable = new THREE.Line(cableGeo, cableMat); jib.add(cable);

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

    /* camera keyframes: aerial orbit -> descend -> ascend -> dusk pull-back */
    var KEYS = [
      { p: [64, 46, 78], l: [0, 11, 0] },   /* 01 aerial establishing */
      { p: [29, 11, 39], l: [0, 19, 0] },   /* 02 facade */
      { p: [-31, 23, 31], l: [0, 20, 0] },  /* 03 interiors */
      { p: [-36, 29, -21], l: [0, 22, 0] }, /* 04 energized (riser side) */
      { p: [23, 52, 27], l: [0, TOP - 1, 0] }, /* 05 roof */
      { p: [50, 37, 66], l: [0, 19, 0] }    /* 06 dusk */
    ].map(function (k) {
      return { p: new THREE.Vector3(k.p[0], k.p[1], k.p[2]), l: new THREE.Vector3(k.l[0], k.l[1], k.l[2]) };
    });
    var camPos = new THREE.Vector3(), camLook = new THREE.Vector3();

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

      /* 03 interiors light up */
      updateWindows(facadeT, interiorT);
      lobbyGlowMat.opacity = 0.88 * interiorT;
      lobbyLight.intensity = 90 * interiorT;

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

      /* 05 roof plant activates */
      roof.visible = structureT > 0.96;
      pvMat.emissiveIntensity = 0.5 * roofT;
      ringMat.opacity = 0.9 * roofT;
      roofLight.intensity = 70 * roofT;

      /* crane works early, fades out as the building completes */
      var craneFade = 1 - clamp01((s - 3.1) / 1.1);
      crane.visible = craneFade > 0.01;
      if (crane.visible) {
        craneMats.forEach(function (mm) { mm.opacity = (mm === mast.material ? 0.85 : 1) * craneFade; });
        jib.rotation.y = reduce ? 0.5 : 0.5 + Math.sin(time * 0.11) * 0.55;
        var hookY = reduce ? -14 : -12 - (Math.sin(time * 0.23) * 0.5 + 0.5) * 16;
        hook.position.set(-23, hookY, 0);
        var cp = cableGeo.attributes.position.array;
        cp[0] = -23; cp[1] = 0; cp[2] = 0; cp[3] = -23; cp[4] = hookY + 0.2; cp[5] = 0;
        cableGeo.attributes.position.needsUpdate = true;
      }

      /* 06 dusk */
      skyUni.uDusk.value = duskT;
      starMat.opacity = 0.85 * duskT;
      sun.intensity = 2.4 - 1.15 * duskT;
      brassMat.emissiveIntensity = 0.25 + 0.75 * duskT;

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
      camera.position.copy(camPos);
      camera.lookAt(camLook);
    }

    function resize() {
      var w = window.innerWidth, h = window.innerHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      /* pull back on narrow screens so the tower still fits */
      camera.fov = camera.aspect < 0.8 ? 58 : 42;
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
