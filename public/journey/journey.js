/* Smart Green Building — scroll journey, v2.
   Tower, floors and figures come from twin-data.js (the project's own numbers).
   Everything here is procedural: no downloaded textures, no CDN, no paid assets. */
import * as THREE from 'three';
import { FLOORS, DIMS, KPIS, EMS_PARAMS } from '../twin/twin-data.js';

const canvas = document.getElementById('scene');
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const isPhone = innerWidth < 760;

/* seeded noise so every reload builds the same city */
let seed = 20261209;
const rnd = () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const rr = (a, b) => a + (b - a) * rnd();

const renderer = new THREE.WebGLRenderer({ canvas, antialias: !isPhone, powerPreference: 'high-performance', stencil: false });
renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isPhone ? 1.4 : 1.7));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x2b3448, 0.0026);

const camera = new THREE.PerspectiveCamera(isPhone ? 62 : 46, innerWidth / innerHeight, 0.15, 2400);

/* ---------- dusk sky: gradient + low sun + a few stars ---------- */
const SUN_DIR = new THREE.Vector3(-0.52, 0.115, -0.62).normalize();

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: {
    uTop: { value: new THREE.Color(0x0a1226) },
    uMid: { value: new THREE.Color(0x25344f) },
    uHorizon: { value: new THREE.Color(0xd08a5e) },
    uGround: { value: new THREE.Color(0x0b0f16) },
    uSunDir: { value: SUN_DIR.clone() },
    uSunCol: { value: new THREE.Color(0xffd2a1) }
  },
  vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: [
    'uniform vec3 uTop, uMid, uHorizon, uGround, uSunCol; uniform vec3 uSunDir; varying vec3 vDir;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'void main(){',
    '  vec3 d = normalize(vDir);',
    '  float h = d.y;',
    '  vec3 col = mix(uHorizon, uMid, smoothstep(0.0, 0.30, h));',
    '  col = mix(col, uTop, smoothstep(0.22, 0.85, h));',
    '  col = mix(uGround, col, smoothstep(-0.22, 0.02, h));',
    '  float sd = max(dot(d, uSunDir), 0.0);',
    '  col += uSunCol * pow(sd, 900.0) * 5.0;',
    '  col += uSunCol * pow(sd, 9.0) * 0.32;',
    '  col += uSunCol * pow(sd, 2.0) * 0.06;',
    '  if (h > 0.18) {',
    '    vec2 g = floor(d.xz * 190.0 / (h + 0.45));',
    '    float s = hash(g);',
    '    float star = smoothstep(0.9975, 1.0, s) * smoothstep(0.18, 0.75, h);',
    '    col += vec3(0.85, 0.92, 1.0) * star * (0.35 + 0.65 * hash(g + 7.3));',
    '  }',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n')
});
const skyDome = new THREE.Mesh(new THREE.SphereGeometry(1500, 40, 24), skyMat);
skyDome.frustumCulled = false;
scene.add(skyDome);

/* environment for the glass: an equirectangular dusk painted in code */
function envTexture() {
  const W = 1024, H = 512;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const sky = g.createLinearGradient(0, 0, 0, H * 0.52);
  sky.addColorStop(0.00, '#0a1226');
  sky.addColorStop(0.45, '#25344f');
  sky.addColorStop(0.80, '#8a6a58');
  sky.addColorStop(1.00, '#e8a878');
  g.fillStyle = sky; g.fillRect(0, 0, W, H * 0.52);
  const gr = g.createLinearGradient(0, H * 0.52, 0, H);
  gr.addColorStop(0, '#3a3630');
  gr.addColorStop(0.3, '#22262d');
  gr.addColorStop(1, '#141a20');
  g.fillStyle = gr; g.fillRect(0, H * 0.52, W, H * 0.48);
  /* warm sun glow on the horizon, roughly where the sun sits */
  const sunU = (0.5 + Math.atan2(SUN_DIR.z, SUN_DIR.x) / (Math.PI * 2)) * W;
  const sg = g.createRadialGradient(sunU, H * 0.5, 4, sunU, H * 0.5, 260);
  sg.addColorStop(0, 'rgba(255,225,190,1)');
  sg.addColorStop(0.25, 'rgba(255,180,120,0.55)');
  sg.addColorStop(1, 'rgba(255,150,90,0)');
  g.fillStyle = sg; g.fillRect(0, 0, W, H);
  /* a band of city light along the horizon */
  for (let i = 0; i < 1400; i++) {
    const x = Math.random() * W, y = H * 0.5 + Math.pow(Math.random(), 1.6) * H * 0.45;
    const w = 1 + Math.random() * 3, h = 1 + Math.random() * 3;
    g.fillStyle = Math.random() < 0.7 ? 'rgba(255,196,130,0.85)' : 'rgba(190,220,255,0.7)';
    g.fillRect(x, y, w, h);
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
scene.environment = envTexture();

/* ---------- lights ---------- */
const sun = new THREE.DirectionalLight(0xffc79a, 2.6);
sun.position.copy(SUN_DIR).multiplyScalar(320);
sun.castShadow = true;
sun.shadow.mapSize.set(isPhone ? 1024 : 2048, isPhone ? 1024 : 2048);
sun.shadow.camera.near = 40;
sun.shadow.camera.far = 640;
sun.shadow.camera.left = -105;
sun.shadow.camera.right = 105;
sun.shadow.camera.top = 105;
sun.shadow.camera.bottom = -105;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.05;
scene.add(sun);
scene.add(new THREE.HemisphereLight(0x5d7cae, 0x0c1218, 0.95));
const bounce = new THREE.DirectionalLight(0x9fc0ea, 0.55);
bounce.position.set(80, 30, 90);
scene.add(bounce);
const rim = new THREE.DirectionalLight(0x9dc4ff, 0.7);
rim.position.set(-140, 90, 60);
scene.add(rim);

/* ---------- ground: city blocks, roads, kerbs ---------- */
function groundTexture() {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d');
  g.fillStyle = '#0d1117'; g.fillRect(0, 0, S, S);
  const blk = S / 2;
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
    g.fillStyle = i === j ? '#171d26' : '#151b23';
    g.fillRect(i * blk + 14, j * blk + 14, blk - 28, blk - 28);
    g.fillStyle = 'rgba(255,255,255,0.012)';
    for (let k = 0; k < 26; k++) g.fillRect(i * blk + 16 + Math.random() * (blk - 34), j * blk + 16 + Math.random() * (blk - 34), 10 + Math.random() * 26, 6 + Math.random() * 14);
  }
  g.strokeStyle = 'rgba(205,220,240,0.34)'; g.lineWidth = 1.4; g.setLineDash([9, 13]);
  g.beginPath();
  g.moveTo(blk / 2, 0); g.lineTo(blk / 2, S);
  g.moveTo(blk * 1.5, 0); g.lineTo(blk * 1.5, S);
  g.moveTo(0, blk / 2); g.lineTo(S, blk / 2);
  g.moveTo(0, blk * 1.5); g.lineTo(S, blk * 1.5);
  g.stroke();
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
const gTex = groundTexture();
gTex.repeat.set(9, 9);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800),
  new THREE.MeshStandardMaterial({ map: gTex, color: 0x7f8b99, roughness: 1, metalness: 0.02, envMapIntensity: 0.25 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.06;
ground.receiveShadow = true;
scene.add(ground);

/* the plot the building sits on */
const plot = new THREE.Mesh(new THREE.BoxGeometry(66, 0.22, 50),
  new THREE.MeshStandardMaterial({ color: 0x232b34, roughness: 0.95, metalness: 0.02, envMapIntensity: 0.2 }));
plot.receiveShadow = true;

/* ---------- window textures for the city ---------- */
function buildingTexture(cols, rows, lit) {
  const CW = 16, CH = 22, W = cols * CW, H = rows * CH;
  const base = document.createElement('canvas'); base.width = W; base.height = H;
  const emi = document.createElement('canvas'); emi.width = W; emi.height = H;
  const g = base.getContext('2d'), e = emi.getContext('2d');
  g.fillStyle = '#141a22'; g.fillRect(0, 0, W, H);
  e.fillStyle = '#000000'; e.fillRect(0, 0, W, H);
  for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
    const x = i * CW + 3, y = j * CH + 4, w = CW - 6, h = CH - 9;
    const on = Math.random() < lit;
    if (on) {
      const warm = Math.random() < 0.72;
      g.fillStyle = warm ? '#e9c79a' : '#c9dbf0';
      g.fillRect(x, y, w, h);
      e.fillStyle = warm ? '#ffc078' : '#bcd6ff';
      e.globalAlpha = 0.55 + Math.random() * 0.45;
      e.fillRect(x, y, w, h);
      e.globalAlpha = 1;
    } else {
      g.fillStyle = 'rgba(90,120,150,0.22)';
      g.fillRect(x, y, w, h);
    }
  }
  g.fillStyle = 'rgba(0,0,0,0.35)';
  for (let j = 0; j <= rows; j++) g.fillRect(0, j * CH - 1, W, 2);
  const mk = (cv) => { const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; return t; };
  return { map: mk(base), emi: mk(emi) };
}

/* ---------- the skyline ---------- */
const cityGroup = new THREE.Group();
scene.add(cityGroup);
const VARIANTS = [
  { cols: 5, rows: 7, lit: 0.30, hMin: 10, hMax: 34 },
  { cols: 6, rows: 11, lit: 0.34, hMin: 24, hMax: 62 },
  { cols: 8, rows: 16, lit: 0.30, hMin: 50, hMax: 100 },
  { cols: 10, rows: 22, lit: 0.27, hMin: 90, hMax: 165 },
  { cols: 4, rows: 5, lit: 0.36, hMin: 8, hMax: 20 },
  { cols: 7, rows: 13, lit: 0.33, hMin: 34, hMax: 78 }
];
const boxes = VARIANTS.map(() => []);
const CITY_N = isPhone ? 130 : 230;
const HERO_CAM = new THREE.Vector3(104, 58, 122);
const heroDir = new THREE.Vector3(0, 64, -4).sub(HERO_CAM).normalize();
const heroV = new THREE.Vector3();
function heroBlocked(x, z, h) {
  heroV.set(x, h * 0.55, z).sub(HERO_CAM).normalize();
  return heroV.dot(heroDir) > 0.9962;
}
for (let i = 0; i < CITY_N; i++) {
  let x, z, r;
  do {
    const a = rnd() * Math.PI * 2;
    r = 108 + Math.pow(rnd(), 0.7) * 500;
    x = Math.cos(a) * r; z = Math.sin(a) * r;
  } while (Math.abs(x) < 62 && Math.abs(z) < 52 || (x > 160 && x < 250 && Math.abs(z) < 46) || (x > 372 && x < 430 && z > -22 && z < 22));
  const hProbe = rr(20, 120);
  if (heroBlocked(x, z, hProbe)) continue;
  const vi = Math.min(VARIANTS.length - 1, Math.floor(Math.pow(rnd(), 1.5) * VARIANTS.length));
  const v = VARIANTS[vi];
  const h = rr(v.hMin, v.hMax) * (0.45 + 0.75 * Math.min(1, (r - 100) / 380));
  const w = rr(11, 30) * (0.8 + r / 900);
  const d = rr(11, 30) * (0.8 + r / 900);
  boxes[vi].push({ x, z, h, w, d, rot: Math.round(rnd() * 3) * Math.PI / 12 });
}
VARIANTS.forEach((v, vi) => {
  const list = boxes[vi];
  if (!list.length) return;
  const tex = buildingTexture(v.cols, v.rows, v.lit);
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const uv = geo.attributes.uv;
  for (let k = 8; k < 12; k++) { uv.setXY(k, 0.002, 0.002); }
  uv.needsUpdate = true;
  const mat = new THREE.MeshStandardMaterial({
    map: tex.map, emissiveMap: tex.emi, emissive: 0xffffff, emissiveIntensity: 1.35,
    roughness: 0.72, metalness: 0.12, envMapIntensity: 0.55, color: 0xb9c6d6
  });
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  list.forEach((b, i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot);
    sc.set(b.w, b.h, b.d);
    p.set(b.x, b.h / 2 - 0.4, b.z);
    m.compose(p, q, sc);
    mesh.setMatrixAt(i, m);
    const t = 0.72 + rnd() * 0.5;
    col.setRGB(t * 0.86, t * 0.9, t);
    mesh.setColorAt(i, col);
  });
  mesh.instanceColor.needsUpdate = true;
  mesh.castShadow = false;
  mesh.receiveShadow = false;
  cityGroup.add(mesh);
});

/* ---------- street furniture ---------- */
const poleMat = new THREE.MeshStandardMaterial({ color: 0x2a323c, roughness: 0.6, metalness: 0.5 });
const lampMat = new THREE.MeshBasicMaterial({ color: 0xffd6a0 });
const lampPos = [];
for (let i = -3; i <= 3; i++) {
  for (const side of [-1, 1]) {
    lampPos.push([i * 26, side * 34]);
    lampPos.push([side * 42, i * 24]);
  }
}
const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.1, 0.13, 7.2, 6), poleMat, lampPos.length);
const lamps = new THREE.InstancedMesh(new THREE.SphereGeometry(0.3, 8, 6), lampMat, lampPos.length);
{
  const m = new THREE.Matrix4();
  lampPos.forEach(([x, z], i) => {
    m.makeTranslation(x, 3.6, z); poles.setMatrixAt(i, m);
    m.makeTranslation(x, 7.2, z); lamps.setMatrixAt(i, m);
  });
  scene.add(poles, lamps);
}

const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3a2f26, roughness: 1 });
const leafMat = new THREE.MeshStandardMaterial({ color: 0x1f3a2b, roughness: 0.95 });
const treeSpots = [];
for (let i = 0; i < 26; i++) {
  const a = rnd() * Math.PI * 2, r = rr(52, 96);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (Math.abs(x) < 34 && Math.abs(z) < 26) continue;
  treeSpots.push([x, z, rr(0.75, 1.35)]);
}
const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.16, 0.22, 2.2, 6), trunkMat, treeSpots.length);
const crowns = new THREE.InstancedMesh(new THREE.ConeGeometry(1.9, 4.4, 7), leafMat, treeSpots.length);
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  treeSpots.forEach(([x, z, k], i) => {
    q.identity(); s.set(k, k, k);
    p.set(x, 1.1 * k, z); m.compose(p, q, s); trunks.setMatrixAt(i, m);
    p.set(x, (2.2 + 2.2) * k, z); m.compose(p, q, s); crowns.setMatrixAt(i, m);
  });
  trunks.castShadow = crowns.castShadow = true;
  scene.add(trunks, crowns);
}

const carBody = new THREE.MeshStandardMaterial({ color: 0x2b3542, roughness: 0.45, metalness: 0.6, envMapIntensity: 0.9 });
const carGlass = new THREE.MeshStandardMaterial({ color: 0x0d1620, roughness: 0.2, metalness: 0.8, envMapIntensity: 1.2 });
const cars = new THREE.InstancedMesh(new THREE.BoxGeometry(1.95, 0.95, 4.4), carBody, 10);
const carTops = new THREE.InstancedMesh(new THREE.BoxGeometry(1.7, 0.7, 2.2), carGlass, 10);
{
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  for (let i = 0; i < 10; i++) {
    const x = -26 + (i % 5) * 6, z = 30 + Math.floor(i / 5) * 6.5;
    p.set(x, 0.55, z); m.compose(p, q, s); cars.setMatrixAt(i, m);
    p.set(x, 1.35, z - 0.15); m.compose(p, q, s); carTops.setMatrixAt(i, m);
  }
  cars.castShadow = true;
  scene.add(cars, carTops);
}

/* ---------- the building ---------- */
const tower = new THREE.Group();
scene.add(tower);

const bandStack = [];
{
  let y = 0;
  FLOORS.forEach(f => {
    if (f.level < 0) { bandStack.push({ f, y0: -f.height, y1: 0 }); return; }
    bandStack.push({ f, y0: y, y1: y + f.height });
    y += f.height;
  });
}
const podiumTop = bandStack.filter(b => b.f.shape === 'podium' && b.y1 > 0).reduce((a, b) => Math.max(a, b.y1), 0);
const towerTop = bandStack.reduce((a, b) => Math.max(a, b.y1), 0);
const roofBand = bandStack[bandStack.length - 1];
const roofBase = roofBand.y0;
const roomsStart = bandStack.find(b => b.f.type === 'rooms').y0;

const glassMat = new THREE.MeshPhysicalMaterial({
  color: 0x22333f, metalness: 0.92, roughness: 0.09, envMapIntensity: 2.6,
  clearcoat: 1, clearcoatRoughness: 0.08
});
const frameMat = new THREE.MeshStandardMaterial({ color: 0x1b232c, roughness: 0.42, metalness: 0.65, envMapIntensity: 0.8 });
const slabMat = new THREE.MeshStandardMaterial({ color: 0x707b87, roughness: 0.82, metalness: 0.1, envMapIntensity: 0.5 });
const darkMat = new THREE.MeshStandardMaterial({ color: 0x2a3541, roughness: 0.7, metalness: 0.25 });
const stoneMat = new THREE.MeshStandardMaterial({ color: 0x9aa3ad, roughness: 0.9, metalness: 0.05 });
const kitMat = new THREE.MeshStandardMaterial({ color: 0x51606e, metalness: 0.55, roughness: 0.4, envMapIntensity: 0.8 });
const tankMat = new THREE.MeshStandardMaterial({ color: 0x9fb0bd, metalness: 0.85, roughness: 0.22, envMapIntensity: 1.3 });

const glassInst = [], frameInst = [], litInst = [], slabInst = [], balconyInst = [], railInst = [];
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1);
function pushInst(arr, x, y, z, sx, sy, sz, ry) {
  _q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry || 0);
  _p.set(x, y, z); _s.set(sx, sy, sz);
  _m.compose(_p, _q, _s);
  arr.push(_m.clone());
}

/* one floor band of curtain wall: glass, mullions, spandrel, optional lit rooms */
function facadeBand(W, D, y0, y1, opts) {
  const h = y1 - y0;
  const bay = opts.bay || 2.4;
  const inset = -0.05;
  const sides = [
    { len: W, ry: 0, ox: 0, oz: D / 2 - inset, axis: 'x' },
    { len: W, ry: Math.PI, ox: 0, oz: -D / 2 + inset, axis: 'x' },
    { len: D, ry: Math.PI / 2, ox: W / 2 - inset, oz: 0, axis: 'z' },
    { len: D, ry: -Math.PI / 2, ox: -W / 2 + inset, oz: 0, axis: 'z' }
  ];
  const nBays = Math.max(2, Math.round(W / bay));
  const nBaysZ = Math.max(2, Math.round(D / bay));
  sides.forEach((s, si) => {
    const n = s.axis === 'x' ? nBays : nBaysZ;
    const step = s.len / n;
    for (let i = 0; i < n; i++) {
      const off = -s.len / 2 + step * (i + 0.5);
      const px = s.axis === 'x' ? off : s.ox;
      const pz = s.axis === 'x' ? s.oz : off;
      pushInst(glassInst, px, (y0 + y1) / 2, pz, step * 0.94, h * 0.78, 1, s.ry);
      if (rnd() < (opts.lit || 0)) {
        const warm = rnd() < 0.8;
        const nx = si === 2 ? 0.06 : si === 3 ? -0.06 : 0;
        const nz = si === 0 ? 0.06 : si === 1 ? -0.06 : 0;
        pushInst(litInst, px + nx, (y0 + y1) / 2 + h * 0.02, pz + nz, step * 0.6, h * 0.48, 1, s.ry);
        litInst[litInst.length - 1].litColor = warm ? [0.95, 0.63, 0.34] : [0.55, 0.7, 0.9];
      }
      pushInst(frameInst, s.axis === 'x' ? off - step / 2 : s.ox, (y0 + y1) / 2, s.axis === 'x' ? s.oz : off - step / 2, 0.12, h, 0.16, s.ry);
    }
    pushInst(frameInst, s.axis === 'x' ? s.len / 2 : s.ox, (y0 + y1) / 2, s.axis === 'x' ? s.oz : s.len / 2, 0.12, h, 0.16, s.ry);
    if (opts.spandrel !== false) {
      pushInst(slabInst, s.axis === 'x' ? 0 : s.ox, y1 - 0.35, s.axis === 'x' ? s.oz : 0,
        s.axis === 'x' ? s.len + 0.3 : 0.5, 0.7, s.axis === 'x' ? 0.5 : s.len + 0.3, 0);
    }
  });
}

/* podium: 4 levels + basement, wider footprint, corner drum and ballroom */
const PW = DIMS.Oi.w, PD = DIMS.Oi.d;
const podiumBody = new THREE.Mesh(new THREE.BoxGeometry(PW, podiumTop + 4.5, PD), darkMat);
podiumBody.position.set(0, (podiumTop - 4.5) / 2, 0);
podiumBody.castShadow = podiumBody.receiveShadow = true;
tower.add(podiumBody);

bandStack.filter(b => b.f.shape === 'podium').forEach(b => {
  facadeBand(PW, PD, b.y0, b.y1, { bay: 2.6, lit: b.f.type === 'services' ? 0.55 : 0.4 });
});

const drum = new THREE.Mesh(new THREE.CylinderGeometry(9.5, 9.5, podiumTop, 40, 1, true), glassMat);
drum.position.set(-PW / 2 + 2, podiumTop / 2, PD / 2 - 2);
drum.castShadow = true;
tower.add(drum);
const drumCap = new THREE.Mesh(new THREE.CylinderGeometry(9.9, 9.9, 0.9, 40), slabMat);
drumCap.position.set(-PW / 2 + 2, podiumTop - 0.45, PD / 2 - 2);
tower.add(drumCap);

const ballroom = new THREE.Mesh(new THREE.BoxGeometry(30, 9.2, 30), darkMat);
ballroom.rotation.y = Math.PI / 4;
ballroom.position.set(6, 4.6, -PD / 2 - 3);
ballroom.castShadow = ballroom.receiveShadow = true;
tower.add(ballroom);
const ballroomGlow = new THREE.Mesh(new THREE.BoxGeometry(30.2, 2.4, 30.2),
  new THREE.MeshBasicMaterial({ color: 0xffd9a8, transparent: true, opacity: 0.16 }));
ballroomGlow.rotation.y = Math.PI / 4;
ballroomGlow.position.set(6, 5.4, -PD / 2 - 3);
tower.add(ballroomGlow);

const canopy = new THREE.Mesh(new THREE.BoxGeometry(20, 0.5, 9), stoneMat);
canopy.position.set(-4, 6.4, PD / 2 + 3.5);
canopy.castShadow = true;
tower.add(canopy);
for (const cx of [-13, 5]) {
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 6.4, 10), stoneMat);
  col.position.set(cx, 3.2, PD / 2 + 7.2);
  tower.add(col);
}
const entryGlow = new THREE.PointLight(0xffd2a0, 90, 40, 2);
entryGlow.position.set(-4, 4.4, PD / 2 + 3);
tower.add(entryGlow);

const TW = DIMS.cl.w, TD = DIMS.cl.d;
const towerBody = new THREE.Mesh(new THREE.BoxGeometry(TW, roofBase - roomsStart + 4, TD), darkMat);
towerBody.position.set(0, (roofBase + roomsStart - 4) / 2 + 2, -4);
towerBody.castShadow = towerBody.receiveShadow = true;
tower.add(towerBody);

bandStack.filter(b => b.f.shape === 'tower').forEach(b => {
  const isRooms = b.f.type === 'rooms';
  facadeBand(TW, TD, b.y0, b.y1, { bay: 2.1, lit: isRooms ? 0.42 : 0.5 });
  if (isRooms) {
    const nFront = 5, nBack = 4;
    for (let i = 0; i < nFront; i++) {
      const x = -TW / 2 + (TW / nFront) * (i + 0.5);
      pushInst(balconyInst, x, b.y0 + 0.09, -4 + TD / 2 + 0.7, TW / nFront * 0.62, 0.16, 1.5, 0);
      pushInst(railInst, x, b.y0 + 0.62, -4 + TD / 2 + 1.42, TW / nFront * 0.62, 1.0, 0.04, 0);
    }
    for (let i = 0; i < nBack; i++) {
      const x = -TW / 2 + (TW / nBack) * (i + 0.5);
      pushInst(balconyInst, x, b.y0 + 0.09, -4 - TD / 2 - 0.7, TW / nBack * 0.62, 0.16, 1.5, 0);
      pushInst(railInst, x, b.y0 + 0.62, -4 - TD / 2 - 1.42, TW / nBack * 0.62, 1.0, 0.04, 0);
    }
  }
});

/* roof volume: plant room, parapet, PV array, hydrogen kit */
const roofSky = new THREE.PointLight(0xa9c6e2, 900, 90, 2);
roofSky.position.set(2, roofBase + 12, 2);
tower.add(roofSky);
const roofH = towerTop - roofBase;
const plantRoom = new THREE.Mesh(new THREE.BoxGeometry(11, 2.6, 7), kitMat);
plantRoom.position.set(9.5, roofBase + 1.3, -7);
plantRoom.castShadow = plantRoom.receiveShadow = true;
tower.add(plantRoom);
for (let i = 0; i < 3; i++) {
  const louvre = new THREE.Mesh(new THREE.BoxGeometry(9.4, 0.5, 0.12), frameMat);
  louvre.position.set(9.5, roofBase + 0.6 + i * 0.75, -3.45);
  tower.add(louvre);
}

/* parapet as four walls so the roof plant stays visible */
{
  const t = 0.5, ph = 1.1, py = roofBase + 0.25 + ph / 2;
  const walls = [
    [TW + 0.6, ph, t, 0, py, -4 + TD / 2 + 0.3],
    [TW + 0.6, ph, t, 0, py, -4 - TD / 2 - 0.3],
    [t, ph, TD + 0.6, -TW / 2 - 0.3, py, -4],
    [t, ph, TD + 0.6, TW / 2 + 0.3, py, -4]
  ];
  for (const [w, h, d, x, y, z] of walls) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), stoneMat);
    m.position.set(x, y, z);
    m.castShadow = true;
    tower.add(m);
  }
}

const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(TW, 0.4, TD), slabMat);
roofDeck.position.set(0, roofBase + 0.2, -4);
roofDeck.receiveShadow = true;
tower.add(roofDeck);

const pvMat = new THREE.MeshStandardMaterial({ color: 0x2f5f88, metalness: 0.6, roughness: 0.12, envMapIntensity: 2.4, emissive: 0x12395c, emissiveIntensity: 1.0 });
const pvFrame = new THREE.MeshStandardMaterial({ color: 0x39424d, metalness: 0.7, roughness: 0.35 });
const pvCols = 8, pvRows = 7;
const pvPanels = new THREE.InstancedMesh(new THREE.BoxGeometry(1.6, 0.06, 0.9), pvMat, pvCols * pvRows);
const pvLegs = new THREE.InstancedMesh(new THREE.BoxGeometry(1.66, 0.09, 0.96), pvFrame, pvCols * pvRows);
{
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.55, 0, 0));
  const m = new THREE.Matrix4(), s = new THREE.Vector3(1, 1, 1), p = new THREE.Vector3();
  let i = 0;
  for (let c = 0; c < pvCols; c++) for (let r = 0; r < pvRows; r++) {
    const x = -13 + c * 1.95;
    const z = -4.4 + r * 1.5;
    p.set(x, roofBase + 1.0, z);
    m.compose(p, q, s); pvPanels.setMatrixAt(i, m);
    p.set(x, roofBase + 0.96, z + 0.02);
    m.compose(p, q, s); pvLegs.setMatrixAt(i, m);
    p.set(x, roofBase + 0.55, z + 0.34);
    m.compose(p, new THREE.Quaternion(), s); pvLegs.setMatrixAt(i, m);
    i++;
  }
  pvPanels.castShadow = true;
  tower.add(pvPanels, pvLegs);
}

const kit = new THREE.Group();
tower.add(kit);
for (const [x, z, w, h, d] of [[-11.5, -10.4, 3.0, 1.8, 2.0], [-8.2, -10.4, 2.4, 2.2, 1.8]]) {
  const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), kitMat);
  b.position.set(x, roofBase + h / 2, z);
  b.castShadow = true;
  kit.add(b);
}
const h2Tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.85, 3.0, 6, 12), tankMat);
h2Tank.rotation.z = Math.PI / 2;
h2Tank.position.set(1.6, roofBase + 1.0, -9.6);
h2Tank.castShadow = true;
kit.add(h2Tank);
for (const dx of [-1.4, 1.4]) {
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.0, 6), kitMat);
  leg.position.set(1.6 + dx, roofBase + 0.5, -9.6);
  kit.add(leg);
}
const elz = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 2.6, 14), kitMat);
elz.position.set(3.4, roofBase + 1.3, -11.4);
elz.castShadow = true;
kit.add(elz);
const elz2 = elz.clone(); elz2.position.x = 5.1; kit.add(elz2);
const fanHousing = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.2, 3.6), kitMat);
fanHousing.position.set(-13.2, roofBase + 0.6, -10.6);
kit.add(fanHousing);
for (const dx of [-0.9, 0.9]) {
  const fan = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.16, 14), frameMat);
  fan.position.set(-13.2 + dx, roofBase + 1.26, -10.6);
  kit.add(fan);
}

function makeInst(list, geo, mat, opts) {
  if (!list.length) return null;
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = !!(opts && opts.cast);
  mesh.receiveShadow = !!(opts && opts.receive);
  scene.add(mesh);
  return mesh;
}
makeInst(glassInst, new THREE.PlaneGeometry(1, 1), glassMat, {});
makeInst(frameInst, new THREE.BoxGeometry(1, 1, 1), frameMat, {});
makeInst(slabInst, new THREE.BoxGeometry(1, 1, 1), slabMat, { cast: true, receive: true });
makeInst(balconyInst, new THREE.BoxGeometry(1, 1, 1), slabMat, { cast: true });
makeInst(railInst, new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshStandardMaterial({ color: 0x9fc2d8, metalness: 0.4, roughness: 0.1, transparent: true, opacity: 0.28, envMapIntensity: 1.4 }), {});
{
  const litMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial(), litInst.length);
  const col = new THREE.Color();
  litInst.forEach((m, i) => {
    litMesh.setMatrixAt(i, m);
    const c = m.litColor || [1, 0.85, 0.65];
    col.setRGB(c[0], c[1], c[2]);
    litMesh.setColorAt(i, col);
  });
  litMesh.instanceColor.needsUpdate = true;
  scene.add(litMesh);
}

/* ---------- one guest floor, cut away ---------- */
const FLOOR_X = 200;
const floorGrp = new THREE.Group();
floorGrp.position.set(FLOOR_X, 0, 0);
scene.add(floorGrp);

const wallMat = new THREE.MeshStandardMaterial({ color: 0xb6ada0, roughness: 0.95, metalness: 0.02 });
const wallMat2 = new THREE.MeshStandardMaterial({ color: 0x9d968b, roughness: 0.95 });
const carpetMat = new THREE.MeshStandardMaterial({ color: 0x39414d, roughness: 1 });
const carpetMat2 = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 1 });
const woodMat = new THREE.MeshStandardMaterial({ color: 0x6a4a33, roughness: 0.7, metalness: 0.05 });
const linenMat = new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: 0.95 });
const glassPartMat = new THREE.MeshStandardMaterial({ color: 0xbcd6e6, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.22, envMapIntensity: 1.3 });
const tvMat = new THREE.MeshStandardMaterial({ color: 0x090d12, roughness: 0.3, metalness: 0.4 });
const ceilStrip = new THREE.MeshBasicMaterial({ color: 0xfff0d4 });

const F = { wall: [], wall2: [], carpet: [], carpet2: [], wood: [], linen: [], glass: [], tv: [], strip: [] };
function bx(list, cx, cy, cz, sx, sy, sz) {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(cx, cy, cz), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz));
  list.push(m);
}

const FW = 32, FD = 18, FH = 3.0;
const CORR = 1.35;
bx(F.carpet, 0, 0.02, 0, FW, 0.04, CORR * 2);
bx(F.wall2, 0, 0.06, 0, FW, 0.12, FD);           // slab

/* core at the east end: lifts, stair, riser */
bx(F.wall, 12.75, FH / 2, 0, 6.5, FH, 12);
bx(F.wall2, 12.75, FH / 2, -7.5, 6.5, FH, 3);
for (const z of [-3, 0, 3]) {
  bx(F.tv, 9.45, 1.05, z, 0.1, 2.1, 1.4);
  bx(F.strip, 9.4, 2.35, z, 0.06, 0.1, 1.6);
}
bx(F.strip, 0, 2.62, 0, FW - 12, 0.06, 0.22);

/* rooms: 5 south, 4 north, double loaded off the corridor */
const rooms = [];
for (let i = 0; i < 5; i++) {
  const x0 = -16 + i * (25.5 / 5), x1 = x0 + 25.5 / 5;
  rooms.push({ x0, x1, side: -1 });
}
for (let i = 0; i < 4; i++) {
  const x0 = -16 + i * (25.5 / 4), x1 = x0 + 25.5 / 4;
  rooms.push({ x0, x1, side: 1 });
}
rooms.forEach((r, idx) => {
  const s = r.side;
  const w = r.x1 - r.x0;
  const cx = (r.x0 + r.x1) / 2;
  const depth = 9 - CORR;
  const cz = s * (CORR + depth / 2);
  bx(F.carpet2, cx, 0.03, cz, w - 0.3, 0.04, depth - 0.3);
  /* corridor wall with a door opening */
  const doorW = 0.95;
  const segA = (w - doorW) / 2;
  bx(F.wall, r.x0 + segA / 2, FH / 2, s * CORR, segA, FH, 0.16);
  bx(F.wall, r.x1 - segA / 2, FH / 2, s * CORR, segA, FH, 0.16);
  bx(F.wall, cx, FH - 0.35, s * CORR, doorW, 0.7, 0.16);
  bx(F.wood, cx, 1.05, s * CORR, doorW, 2.1, 0.07);
  /* partitions between rooms */
  bx(F.wall, r.x0, FH / 2, cz, 0.14, FH, depth);
  /* outer wall: cut down so the floor reads as a cutaway, window band above */
  bx(F.wall2, cx, 0.45, s * 9, w, 0.9, 0.2);
  bx(F.glass, cx, 1.9, s * 9, w - 1.0, 1.7, 0.06);
  /* bathroom box by the door */
  bx(F.wall2, cx + w * 0.3, FH / 2, s * (CORR + 1.15), 2.3, FH, 2.1);
  bx(F.glass, cx + w * 0.3, 1.6, s * (CORR + 1.15), 0.05, 1.6, 1.5);
  /* bed, nightstands, desk, wardrobe, tv, lamp */
  bx(F.linen, cx - w * 0.16, 0.42, cz + s * 0.5, 1.95, 0.5, 2.1);
  bx(F.wood, cx - w * 0.16, 0.7, cz + s * 1.62, 1.95, 1.1, 0.12);
  bx(F.wood, cx - w * 0.16 - 1.35, 0.3, cz + s * 1.5, 0.6, 0.6, 0.6);
  bx(F.wood, cx - w * 0.16 + 1.35, 0.3, cz + s * 1.5, 0.6, 0.6, 0.6);
  bx(F.wood, cx + w * 0.2, 0.76, cz + s * 2.6, 1.7, 0.09, 0.66);
  bx(F.wood, cx - w * 0.3, 1.1, cz - s * 1.2, 1.6, 2.2, 0.6);
  bx(F.tv, cx + w * 0.34, 1.5, cz + s * 0.2, 0.08, 0.8, 1.3);
  bx(F.strip, cx + w * 0.2, 2.55, cz, 1.2, 0.06, 0.14);
  /* balcony */
  bx(F.wall2, cx, 0.06, s * 10.0, w * 0.8, 0.14, 1.5);
  bx(F.glass, cx, 0.65, s * 10.75, w * 0.8, 1.0, 0.05);
});
/* riser and corridor end walls */
bx(F.wall, -16, FH / 2, 0, 0.2, FH, FD);
bx(F.wall2, 0, FH / 2, CORR + 0.08, 0.12, FH, 0.2);

Object.entries(F).forEach(([k, list]) => {
  if (!list.length) return;
  const mat = { wall: wallMat, wall2: wallMat2, carpet: carpetMat, carpet2: carpetMat2, wood: woodMat, linen: linenMat, glass: glassPartMat, tv: tvMat, strip: ceilStrip }[k];
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const mesh = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((m, i) => mesh.setMatrixAt(i, m));
  mesh.castShadow = k !== 'strip';
  mesh.receiveShadow = true;
  floorGrp.add(mesh);
});
for (const [x, z, inten] of [[-9, 0, 16], [-2, 0, 16], [5, 0, 16], [-12, 4.5, 9], [0, -4.5, 9], [-5, 6, 7], [2, -6, 7]]) {
  const pl = new THREE.PointLight(0xffe4c4, inten, 26, 2);
  pl.position.set(x, 2.3, z);
  floorGrp.add(pl);
}
const floorBase = new THREE.Mesh(new THREE.BoxGeometry(FW + 0.6, 0.5, FD + 0.6),
  new THREE.MeshStandardMaterial({ color: 0x7d8794, roughness: 0.9 }));
floorBase.position.set(0, -0.3, 0);
floorGrp.add(floorBase);

/* ---------- the room ---------- */
const ROOM_X = 262;
const roomGrp = new THREE.Group();
roomGrp.position.set(ROOM_X, 0, 0);
scene.add(roomGrp);
const RW = 6.6, RD = 5.4, RH = 3.0;

const rWall = new THREE.MeshStandardMaterial({ color: 0xd2cbc0, roughness: 0.95 });
const rWall2 = new THREE.MeshStandardMaterial({ color: 0x8f8578, roughness: 0.85 });
const rFloor = new THREE.MeshStandardMaterial({ color: 0x5a4433, roughness: 0.6, metalness: 0.05 });
const rRug = new THREE.MeshStandardMaterial({ color: 0x2f3a46, roughness: 1 });
const rCeil = new THREE.MeshStandardMaterial({ color: 0xcfc9bf, roughness: 1 });
const rLinen = new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.95 });
const rWood = new THREE.MeshStandardMaterial({ color: 0x6d4c34, roughness: 0.65 });
const rFabric = new THREE.MeshStandardMaterial({ color: 0x37505c, roughness: 1 });
const rMetal = new THREE.MeshStandardMaterial({ color: 0x9aa3ac, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.2 });
const rGlass = new THREE.MeshPhysicalMaterial({ color: 0xcfe3f2, roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.09, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.7 });
const rGlow = new THREE.MeshBasicMaterial({ color: 0xfff2d8 });

const fl = new THREE.Mesh(new THREE.BoxGeometry(RW, 0.16, RD), rFloor);
fl.position.y = -0.08; fl.receiveShadow = true; roomGrp.add(fl);
const rug = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.02, 2.6), rRug);
rug.position.set(-0.4, 0.02, 0.2); rug.receiveShadow = true; roomGrp.add(rug);
const ceil = new THREE.Mesh(new THREE.BoxGeometry(RW, 0.12, RD), rCeil);
ceil.position.y = RH; roomGrp.add(ceil);

/* walls: window wall at -z, side walls, door wall at +x (the +z side stays open as a cutaway) */
const wWin = new THREE.Mesh(new THREE.BoxGeometry(RW, RH, 0.18), rWall);
wWin.position.set(0, RH / 2, -RD / 2); roomGrp.add(wWin);
const wLeft = new THREE.Mesh(new THREE.BoxGeometry(0.18, RH, RD), rWall);
wLeft.position.set(-RW / 2, RH / 2, 0); roomGrp.add(wLeft);
const wRightA = new THREE.Mesh(new THREE.BoxGeometry(0.18, RH, 1.4), rWall);
wRightA.position.set(RW / 2, RH / 2, -RD / 2 + 0.7); roomGrp.add(wRightA);
const wRightB = new THREE.Mesh(new THREE.BoxGeometry(0.18, RH, 1.4), rWall);
wRightB.position.set(RW / 2, RH / 2, RD / 2 - 0.7); roomGrp.add(wRightB);
const doorHead = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.5, 1.5), rWall);
doorHead.position.set(RW / 2, RH - 0.25, 0.1); roomGrp.add(doorHead);
const skirting = new THREE.Mesh(new THREE.BoxGeometry(RW, 0.1, RD), rWall2);
skirting.position.y = 0.05; skirting.scale.set(1, 1, 1); roomGrp.add(skirting);

/* the window: opening cut in the -z wall, glass, mullions, curtains */
const winW = 3.6, winH = 1.85, winY = 1.45;
const winHole = new THREE.Mesh(new THREE.BoxGeometry(winW, winH, 0.22), rGlass);
winHole.position.set(-0.3, winY, -RD / 2 + 0.02); roomGrp.add(winHole);
for (const dx of [-winW / 2, 0, winW / 2]) {
  const mull = new THREE.Mesh(new THREE.BoxGeometry(0.07, winH, 0.1), rMetal);
  mull.position.set(-0.3 + dx, winY, -RD / 2 + 0.05); roomGrp.add(mull);
}
for (const dy of [-winH / 2, winH / 2]) {
  const bar = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.1, 0.08, 0.1), rMetal);
  bar.position.set(-0.3, winY + dy, -RD / 2 + 0.05); roomGrp.add(bar);
}
const sill = new THREE.Mesh(new THREE.BoxGeometry(winW + 0.4, 0.08, 0.3), rWood);
sill.position.set(-0.3, winY - winH / 2 - 0.04, -RD / 2 + 0.14); roomGrp.add(sill);
const curtainMat = new THREE.MeshStandardMaterial({ color: 0xb8ada0, roughness: 1 });
for (const dx of [-winW / 2 - 0.35, winW / 2 + 0.35]) {
  const cu = new THREE.Mesh(new THREE.BoxGeometry(0.55, RH - 0.35, 0.12), curtainMat);
  cu.position.set(-0.3 + dx, (RH - 0.35) / 2 + 0.1, -RD / 2 + 0.22); roomGrp.add(cu);
}
const rail = new THREE.Mesh(new THREE.BoxGeometry(winW + 1.5, 0.06, 0.06), rMetal);
rail.position.set(-0.3, RH - 0.22, -RD / 2 + 0.26); roomGrp.add(rail);

/* bed, nightstands, lamps */
const bed = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.42, 2.1), rLinen);
bed.position.set(-1.7, 0.29, -0.6); bed.castShadow = true; roomGrp.add(bed);
const head = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.15, 2.1), rWood);
head.position.set(-2.75, 0.58, -0.6); roomGrp.add(head);
const duvet = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.14, 2.12), new THREE.MeshStandardMaterial({ color: 0xdfd8cb, roughness: 1 }));
duvet.position.set(-1.45, 0.52, -0.6); roomGrp.add(duvet);
for (const dz of [-1.55, 0.35]) {
  const p = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.16, 0.42), rLinen);
  p.position.set(-2.35, 0.58, dz); p.rotation.z = 0.06; roomGrp.add(p);
  const ns = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), rWood);
  ns.position.set(-2.62, 0.25, dz); roomGrp.add(ns);
  const lampShade = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.24, 12), new THREE.MeshStandardMaterial({ color: 0xf2e6cf, roughness: 1, emissive: 0xffcf9a, emissiveIntensity: 1.4 }));
  lampShade.position.set(-2.62, 0.62, dz); roomGrp.add(lampShade);
}
/* desk + chair by the window, TV, wardrobe, armchair, table */
const desk = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.08, 0.68), rWood);
desk.position.set(1.55, 0.74, -1.9); roomGrp.add(desk);
for (const dx of [-0.75, 0.75]) for (const dz of [-0.26, 0.26]) {
  const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.74, 0.07), rWood);
  leg.position.set(1.55 + dx, 0.37, -1.9 + dz); roomGrp.add(leg);
}
const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.1, 0.52), rFabric);
chairSeat.position.set(1.55, 0.46, -1.25); roomGrp.add(chairSeat);
const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.55, 0.09), rFabric);
chairBack.position.set(1.55, 0.75, -1.0); roomGrp.add(chairBack);
const tv = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.72, 1.28), new THREE.MeshStandardMaterial({ color: 0x070b10, roughness: 0.25, metalness: 0.5, emissive: 0x0d151f, emissiveIntensity: 0.6 }));
tv.position.set(RW / 2 - 0.13, 1.55, -0.4); roomGrp.add(tv);
const wardrobe = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.15, 0.6), rWood);
wardrobe.position.set(1.9, 1.07, 1.75); roomGrp.add(wardrobe);
const armSeat = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.42, 0.85), rFabric);
armSeat.position.set(-1.9, 0.24, 1.6); roomGrp.add(armSeat);
const armBack = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.62, 0.16), rFabric);
armBack.position.set(-1.9, 0.6, 2.0); roomGrp.add(armBack);
const sideTable = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.05, 16), rWood);
sideTable.position.set(-1.0, 0.45, 1.7); roomGrp.add(sideTable);
const sideLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.45, 8), rMetal);
sideLeg.position.set(-1.0, 0.22, 1.7); roomGrp.add(sideLeg);
const art = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.85, 1.3), new THREE.MeshStandardMaterial({ color: 0x8d7f6c, roughness: 1 }));
art.position.set(-RW / 2 + 0.14, 1.7, 0.9); roomGrp.add(art);

/* ceiling downlights + light */
for (const [x, z] of [[-1.6, 0.6], [1.4, -1.4], [0.2, 1.4]]) {
  const dl = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.03, 14), rGlow);
  dl.position.set(x, RH - 0.08, z); roomGrp.add(dl);
}
const roomLight = new THREE.PointLight(0xffe8cc, 9, 14, 2);
roomLight.position.set(-0.8, 2.5, 0.9); roomGrp.add(roomLight);
const lampLight = new THREE.PointLight(0xffc78a, 4, 6, 2);
lampLight.position.set(-2.4, 0.72, -1.4); roomGrp.add(lampLight);
const winFill = new THREE.PointLight(0x9dc0ea, 7, 12, 2);
winFill.position.set(-0.3, 1.7, -1.9); roomGrp.add(winFill);

/* what the window looks out on: the city, below and beyond */
{
  const cityTex = buildingTexture(7, 14, 0.42);
  const nearMat = new THREE.MeshStandardMaterial({ map: cityTex.map, emissiveMap: cityTex.emi, emissive: 0xffffff, emissiveIntensity: 1.1, roughness: 0.75, metalness: 0.1, envMapIntensity: 0.5 });
  for (let i = 0; i < 16; i++) {
    const w = rr(14, 34), h = rr(26, 90), d = rr(14, 34);
    const x = rr(-70, 70), z = -12 - rnd() * 85;
    const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), nearMat);
    b.position.set(x, -46 + h / 2, z);
    roomGrp.add(b);
  }
  const glowPlane = new THREE.Mesh(new THREE.PlaneGeometry(400, 200),
    new THREE.MeshBasicMaterial({ color: 0x2a1d16, transparent: true, opacity: 0.55 }));
  glowPlane.position.set(0, -40, -120);
  roomGrp.add(glowPlane);
  const terrace = new THREE.Mesh(new THREE.BoxGeometry(RW + 1.4, 0.2, 2.4), rWall2);
  terrace.position.set(0, -0.1, -RD / 2 - 1.2);
  roomGrp.add(terrace);
  for (const dx of [-1, 1]) {
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.1, 0.08), rMetal);
    post.position.set(dx * (RW / 2 + 0.6), 0.55, -RD / 2 - 2.3);
    roomGrp.add(post);
  }
  const glassRail = new THREE.Mesh(new THREE.BoxGeometry(RW + 1.4, 1.0, 0.05), rGlass);
  glassRail.position.set(0, 0.6, -RD / 2 - 2.32);
  roomGrp.add(glassRail);
}

/* ---------- camera path: five stops, eased between them ---------- */
const KEYS = [
  { p: 0.000, pos: [104, 58, 122], tgt: [-19, 33, -2] },
  { p: 0.067, pos: [86, 50, 104], tgt: [-12, 35, -2] },
  { p: 0.147, pos: [60, 88, 68], tgt: [0, 60, -4] },
  { p: 0.213, pos: [30, 96, 38], tgt: [0, 69, -4] },
  { p: 0.300, pos: [30, 66, 34], tgt: [0, 60, -4] },
  { p: 0.400, pos: [27, 44, 30], tgt: [0, 38, -4] },
  { p: 0.500, pos: [25, 24, 27], tgt: [0, 20, -4] },
  { p: 0.600, pos: [24, 9, 26], tgt: [0, 9, -4] },
  { p: 0.807, pos: [186, 21, 31], tgt: [200, 2, 0] },
  { p: 0.846, pos: [190, 3.4, 2.4], tgt: [201, 1.3, -0.1] },
  { p: 0.884, pos: [199, 2.0, 0.3], tgt: [212, 1.3, 0] },
  { p: 0.943, pos: [250, 5, 12], tgt: [262, 1.6, 0] },
  { p: 1.000, pos: [263.3, 1.6, 2.45], tgt: [259.4, 1.2, -2.6] }
];
if (isPhone) {
  KEYS[0].pos = [150, 96, 176]; KEYS[0].tgt = [0, 40, -2];
  KEYS[1].pos = [126, 84, 148];
  KEYS[2].pos = [92, 96, 108]; KEYS[2].tgt = [0, 56, -4];
  KEYS[3].pos = [40, 96, 52]; KEYS[3].tgt = [0, 64, -4];
  KEYS[4].pos = [34, 78, 40]; KEYS[4].tgt = [0, 56, -4];
  KEYS[5].pos = [30, 52, 34];
  KEYS[6].pos = [26, 28, 30];
  KEYS[7].pos = [24, 11, 28]; KEYS[7].tgt = [0, 9, -4];
  KEYS[8].pos = [184, 14, 15]; KEYS[8].tgt = [203, 2, -1];
  KEYS[9].pos = [188, 3.0, 1.6]; KEYS[9].tgt = [204, 1.4, -0.2];
  KEYS[10].pos = [197, 1.9, 0.2]; KEYS[10].tgt = [214, 1.3, 0];
  KEYS[11].pos = [248, 4.4, 10]; KEYS[11].tgt = [262, 1.6, 0];
  KEYS[12].pos = [263.4, 1.62, 2.4]; KEYS[12].tgt = [258.8, 1.2, -2.6];
}
const smoothstep = t => t * t * (3 - 2 * t);
function sampleCam(p) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (p >= KEYS[i].p && p <= KEYS[i + 1].p) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  }
  const span = Math.max(1e-4, b.p - a.p);
  const t = smoothstep(Math.min(1, Math.max(0, (p - a.p) / span)));
  const mix = (u, v) => u + (v - u) * t;
  return {
    pos: [mix(a.pos[0], b.pos[0]), mix(a.pos[1], b.pos[1]), mix(a.pos[2], b.pos[2])],
    tgt: [mix(a.tgt[0], b.tgt[0]), mix(a.tgt[1], b.tgt[1]), mix(a.tgt[2], b.tgt[2])]
  };
}

const camPos = new THREE.Vector3(...KEYS[0].pos);
const camTgt = new THREE.Vector3(...KEYS[0].tgt);
const wantPos = new THREE.Vector3();
const wantTgt = new THREE.Vector3();
camera.position.copy(camPos);
camera.lookAt(camTgt);

/* ---------- post: a little bloom so lit windows and lamps read ---------- */
let composer = null;
if (!isPhone && !reduce) {
  try {
    const [ec, rp, ub, op] = await Promise.all([
      import('three/addons/postprocessing/EffectComposer.js'),
      import('three/addons/postprocessing/RenderPass.js'),
      import('three/addons/postprocessing/UnrealBloomPass.js'),
      import('three/addons/postprocessing/OutputPass.js')
    ]);
    composer = new ec.EffectComposer(renderer);
    composer.addPass(new rp.RenderPass(scene, camera));
    composer.addPass(new ub.UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.3, 0.72, 0.92));
    composer.addPass(new op.OutputPass());
    composer.setSize(innerWidth, innerHeight);
  } catch (e) {
    composer = null;
  }
}

/* ---------- generated media slots ----------
   hero: still photo (parallax, crossfades into the 3D on the way to the roof)
   facade: camera-move video, crossfades in over the descent
   room: still, crossfades in at the last stop
   If a file is not there the slot stays off and the 3D carries that stop. */
const MEDIA = {
  hero: document.querySelector('[data-media="hero"]'),
  roof: document.querySelector('[data-media="roof"]'),
  facade: document.querySelector('[data-media="facade"]'),
  lobby: document.querySelector('[data-media="lobby"]'),
  room: document.querySelector('[data-media="room"]')
};
const dipEl = document.getElementById('media-dip');
/* the room clip pushes into the window and ends on sky, so it only plays while it
   still reads as a room, then settles on the still (bed + window) underneath */
const roomStill = document.querySelector('.room-still');
const roomVideo = MEDIA.room && MEDIA.room.tagName === 'VIDEO' ? MEDIA.room : null;
const ROOM_HOLD = 1.8;
let roomHeld = false;
let roomTimer = 0;
/* the room clip pushes into the window and ends on sky: play it while it still
   reads as a room, then settle on the still (bed + window) underneath */
let roomTries = 0;
function startRoomClip() {
  if (!roomVideo || roomHeld) return;
  clearTimeout(roomTimer);
  roomTimer = 0;
  roomTries++;
  try { if ((roomVideo.currentTime || 0) > 0.2) roomVideo.currentTime = 0; } catch (e) {}
  const started = () => {
    if (roomHeld) return;
    clearTimeout(roomTimer);
    roomTimer = setTimeout(holdRoomClip, ROOM_HOLD * 1000);
  };
  const pr = roomVideo.play();
  if (pr && pr.then) {
    pr.then(started).catch(() => {
      if (roomTries < 12) roomTimer = setTimeout(startRoomClip, 250);
    });
  } else started();
}
function holdRoomClip() {
  if (!roomVideo) return;
  roomTimer = 0;
  roomHeld = true;
  if (!roomVideo.paused) roomVideo.pause();
  roomVideo.style.opacity = '0';
}
function resetRoomClip() {
  if (!roomVideo) return;
  clearTimeout(roomTimer);
  roomTimer = 0;
  roomHeld = false;
  roomTries = 0;
  if (!roomVideo.paused) roomVideo.pause();
  try { roomVideo.currentTime = 0; } catch (e) {}
  roomVideo.style.opacity = '0';
}
const mediaReady = { hero: false, roof: false, facade: false, lobby: false, room: false };
async function probe(url) {
  try { const r = await fetch(url, { method: 'HEAD', cache: 'no-store' }); return r.ok; } catch (e) { return false; }
}
const phoneQ = matchMedia('(max-width:760px)');
const PHONE_SRC = { hero: 'media/tower-720.mp4', facade: 'media/tower-720.mp4', room: 'media/room-720.mp4' };
const FALLBACK_SRC = { facade: ['media/facade.mp4', 'media/facade-fallback.mp4'] };
for (const key of Object.keys(MEDIA)) {
  const el = MEDIA[key];
  if (!el) continue;
  const isVideo = el.tagName === 'VIDEO';
  const srcEl = isVideo ? el.querySelector('source') : null;
  const imgEl = isVideo ? null : el.querySelector('img');
  if (srcEl && phoneQ.matches && PHONE_SRC[key]) { srcEl.src = PHONE_SRC[key]; el.load(); }
  const src = srcEl ? srcEl.src : (imgEl ? imgEl.src : '');
  if (!src) continue;
  mediaReady[key] = await probe(src);
  if (!mediaReady[key] && FALLBACK_SRC[key] && srcEl) {
    for (const alt of FALLBACK_SRC[key]) {
      if (await probe(alt)) { srcEl.src = alt; el.load(); mediaReady[key] = true; break; }
    }
  }
  if (!mediaReady[key] && el.tagName === 'VIDEO') {
    /* a missing clip still leaves its poster on screen */
    const poster = el.getAttribute('poster');
    if (poster && await probe(poster)) mediaReady[key] = true;
  }
  if (!mediaReady[key]) el.style.display = 'none';
  /* if a generated clip turns up for a still slot, it takes over */
  if (mediaReady[key] && !isVideo) {
    const clip = 'media/' + key + '.mp4';
    if (await probe(clip)) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'none';
      v.src = clip;
      v.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover';
      el.appendChild(v);
    }
  }
}
const clamp01 = v => Math.min(1, Math.max(0, v));
const band = (a, b, x) => clamp01((x - a) / (b - a));

/* ---------- scroll, rail, hud ---------- */
const STOPS = [0.00, 0.20, 0.40, 0.60, 0.80, 1.00];
const railBtns = [...document.querySelectorAll('.rail button')];
const caps = [...document.querySelectorAll('.cap')];
const hud = document.getElementById('hud');
const bar = document.querySelector('.progress i');
let rawP = 0, smoothP = 0, stage = -1;

function readScroll() {
  const max = document.body.scrollHeight - innerHeight;
  rawP = max > 0 ? Math.min(1, Math.max(0, scrollY / max)) : 0;
}
addEventListener('scroll', readScroll, { passive: true });
addEventListener('resize', () => {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  if (composer) composer.setSize(innerWidth, innerHeight);
  readScroll();
});

railBtns.forEach(btn => btn.addEventListener('click', () => {
  const i = Number(btn.dataset.stop);
  const max = document.body.scrollHeight - innerHeight;
  scrollTo({ top: STOPS[i] * max, behavior: reduce ? 'auto' : 'smooth' });
}));

const HUD_TEXT = {
  0: ['17 storeys · 117 rooms', 'Maximum demand <span class="kw">833.9 kVA</span> · rooftop PV 145 kWp'],
  1: ['Roof plant', 'PV <span class="kw">145 kWp</span> · electrolyzer 50 kW · fuel cell 30 kW · H2 store 20 kg'],
  3: ['The lobby', 'Reception, lobby lighting, lifts and podium services, metered on their own board'],
  4: ['Typical guest floor', '9 rooms with balconies · <span class="kw">46 kW</span> connected · rooms along the corridor'],
  5: ['Guest room', 'About <span class="kw">4.2 kW</span> per room · fan coil and water heater sit in the sheet\'s HVAC and EWH lines, not the floor\'s lighting rows']
};
function setStage(i) {
  if (i === stage) return;
  stage = i;
  caps.forEach((c, k) => c.classList.toggle('on', k === i));
  railBtns.forEach((b, k) => {
    b.classList.toggle('on', k === i);
    if (k === i) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
  });
  if (HUD_TEXT[i]) {
    hud.innerHTML = `<b>${HUD_TEXT[i][0]}</b><div class="sub">${HUD_TEXT[i][1]}</div>`;
    hud.classList.add('on');
  } else {
    hud.classList.remove('on');
  }
}

/* ---------- loop ---------- */
const clock = new THREE.Clock();
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.getElapsedTime();
  if (reduce) smoothP = rawP;
  else smoothP += (rawP - smoothP) * (1 - Math.exp(-dt * 5.2));
  const p = smoothP;

  const cam = sampleCam(p);
  wantPos.set(cam.pos[0], cam.pos[1], cam.pos[2]);
  wantTgt.set(cam.tgt[0], cam.tgt[1], cam.tgt[2]);
  if (p < 0.09 && !reduce) {
    wantPos.x += Math.sin(t * 0.18) * 5;
    wantPos.z += Math.sin(t * 0.18) * 1.8;
    wantTgt.y += Math.sin(t * 0.24) * 0.6;
  }
  const k = reduce ? 1 : 1 - Math.exp(-dt * 6.5);
  camPos.lerp(wantPos, k);
  camTgt.lerp(wantTgt, k);
  camera.position.copy(camPos);
  camera.lookAt(camTgt);

  let st = 0;
  for (let i = 1; i < STOPS.length; i++) if (Math.abs(p - STOPS[i]) < Math.abs(p - STOPS[st])) st = i;
  setStage(st);

  if (st === 2) {
    const y = camera.position.y;
    const hit = bandStack.find(b => y >= b.y0 - 0.4 && y <= b.y1 + 0.4);
    if (hit && hit.f.level > 0) {
      hud.innerHTML = `<b>${hit.f.code} · ${hit.f.name.split('—')[0].trim()}</b>
        <div class="sub">Connected load <span class="kw">${hit.f.connectedKW} kW</span>${hit.f.view ? ' · ' + hit.f.view : ''}</div>`;
      hud.classList.add('on');
    }
  }
  if (mediaReady.hero) {
    const o = 1 - band(0.07, 0.13, p);
    MEDIA.hero.style.opacity = o.toFixed(3);
    const k2 = band(0, 0.13, p);
    MEDIA.hero.style.transform = 'scale(' + (1.05 - 0.05 * k2).toFixed(4) + ') translate3d(0,' + (-2.4 * k2).toFixed(2) + '%,0)';
    if (MEDIA.hero.tagName === 'VIDEO') {
      if (o > 0.03) { if (MEDIA.hero.paused) MEDIA.hero.play().catch(() => {}); }
      else if (!MEDIA.hero.paused) MEDIA.hero.pause();
    }
  }
  if (mediaReady.roof) {
    const o = Math.min(band(0.13, 0.17, p), 1 - band(0.24, 0.28, p));
    MEDIA.roof.style.opacity = o.toFixed(3);
    const k = band(0.13, 0.30, p);
    MEDIA.roof.style.transform = 'scale(' + (1.07 - 0.07 * k).toFixed(4) + ')';
    const rv = MEDIA.roof.querySelector('video');
    if (rv) {
      if (o > 0.03) { if (rv.paused) rv.play().catch(() => {}); }
      else if (!rv.paused) rv.pause();
    }
  }
  if (mediaReady.facade) {
    const o = Math.min(band(0.27, 0.33, p), 1 - band(0.50, 0.56, p));
    MEDIA.facade.style.opacity = o.toFixed(3);
    if (o > 0.03) { if (MEDIA.facade.paused) MEDIA.facade.play().catch(() => {}); }
    else if (!MEDIA.facade.paused) MEDIA.facade.pause();
  }
  if (mediaReady.room) {
    const o = band(0.92, 1.0, p);
    if (roomStill) roomStill.style.opacity = o.toFixed(3);
    if (roomVideo) {
      if (!roomHeld && (roomVideo.currentTime || 0) >= ROOM_HOLD + 0.4) holdRoomClip();
      if (o > 0.03) {
        if (roomHeld) { if (!roomVideo.paused) roomVideo.pause(); roomVideo.style.opacity = '0'; }
        else {
          roomVideo.style.opacity = o.toFixed(3);
          if (!roomTimer && roomVideo.paused) startRoomClip();
        }
      } else if (roomHeld || roomTimer || (roomVideo.currentTime || 0) > 0.05) {
        resetRoomClip();
      }
    } else {
      MEDIA.room.style.opacity = o.toFixed(3);
    }
  }
  if (mediaReady.lobby) {
    const o = Math.min(band(0.55, 0.60, p), 1 - band(0.78, 0.83, p));
    MEDIA.lobby.style.opacity = o.toFixed(3);
    const k = band(0.55, 0.83, p);
    MEDIA.lobby.style.transform = 'scale(' + (1.06 - 0.06 * k).toFixed(4) + ')';
    const lv = MEDIA.lobby.querySelector('video');
    if (lv) {
      if (o > 0.03) { if (lv.paused) lv.play().catch(() => {}); }
      else if (!lv.paused) lv.pause();
    }
  }
  if (dipEl) {
    const d1 = Math.sin(Math.PI * band(0.07, 0.14, p)) * 0.35;
    const d2 = Math.sin(Math.PI * band(0.63, 0.72, p)) * 0.55;
    dipEl.style.opacity = Math.max(d1, d2).toFixed(3);
  }
  if (bar) bar.style.width = (p * 100).toFixed(2) + '%';

  if (composer) composer.render(); else renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

renderer.setSize(innerWidth, innerHeight, false);
camera.aspect = innerWidth / innerHeight;
camera.updateProjectionMatrix();
readScroll();
smoothP = rawP;
setStage(rawP < 0.22 ? 0 : rawP < 0.42 ? 1 : rawP < 0.7 ? 2 : rawP < 0.92 ? 3 : 4);
const jump = new URLSearchParams(location.search).get('stop');
if (jump !== null) {
  const i = Math.min(STOPS.length - 1, Math.max(0, Number(jump) || 0));
  const max = document.body.scrollHeight - innerHeight;
  scrollTo({ top: STOPS[i] * max, behavior: 'auto' });
  readScroll(); smoothP = rawP;
}
frame();
