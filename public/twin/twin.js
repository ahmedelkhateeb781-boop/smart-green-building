/* Smart Green Building - 3D digital twin
   A hand-built three.js model of the hotel and its energy plant. Every figure comes from
   twin-data.js, which is the project's own content record: nothing here invents a number. */

import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { FLOORS, DIMS, KPIS, EMS_SAMPLE, EMS_PARAMS } from './twin-data.js';

const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
let paused = false;
try {
  if ((localStorage.getItem('sgb_app_theme') || 'dark') === 'light') document.body.classList.add('light');
} catch (e) { /* storage blocked */ }
const small = () => window.innerWidth < 760;

/* ------------------------------------------------------------------ helpers */

function canvasTexture(w, h, draw, repeat) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (repeat) t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 4;
  return t;
}

// fine grain, so large stone and paving surfaces are not flat colour
function grainTexture(base, amount, size = 128) {
  return canvasTexture(size, size, (ctx, w, h) => {
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
    const img = ctx.getImageData(0, 0, w, h), d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const n = (Math.random() - 0.5) * amount;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  });
}

// curtain wall: dark glass, mullions, a scatter of lit rooms for the night map
function facadeTexture(lit) {
  return canvasTexture(512, 128, (ctx, w, h) => {
    ctx.fillStyle = lit ? '#000000' : '#22343f';
    ctx.fillRect(0, 0, w, h);
    const bays = 4, bw = w / bays;
    for (let b = 0; b < bays; b++) {
      const on = lit && Math.random() < 0.55;
      if (lit) {
        if (!on) continue;
        const warm = 210 + Math.random() * 35;
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, `rgb(${warm},${warm * 0.82 | 0},${warm * 0.58 | 0})`);
        g.addColorStop(1, `rgb(${warm * 0.72 | 0},${warm * 0.55 | 0},${warm * 0.36 | 0})`);
        ctx.fillStyle = g;
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, '#4c7285'); g.addColorStop(0.5, '#2c4657'); g.addColorStop(1, '#1b2c37');
        ctx.fillStyle = g;
      }
      ctx.fillRect(b * bw + 4, 4, bw - 8, h - 8);
    }
    ctx.strokeStyle = lit ? 'rgba(0,0,0,0)' : 'rgba(150,170,182,0.55)';
    ctx.lineWidth = 5;
    for (let b = 0; b <= bays; b++) { ctx.beginPath(); ctx.moveTo(b * bw, 0); ctx.lineTo(b * bw, h); ctx.stroke(); }
    ctx.strokeStyle = lit ? 'rgba(0,0,0,0)' : 'rgba(150,170,182,0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, h * 0.5); ctx.lineTo(w, h * 0.5); ctx.stroke();
  });
}

// paving: slabs with joints
function pavingTexture() {
  return canvasTexture(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#b9b2a4'; ctx.fillRect(0, 0, w, h);
    const s = 32;
    for (let y = 0; y < h; y += s) {
      for (let x = 0; x < w; x += s) {
        const v = 176 + Math.random() * 26;
        ctx.fillStyle = `rgb(${v},${v - 6},${v - 20})`;
        ctx.fillRect(x + 1, y + 1, s - 2, s - 2);
      }
    }
  }, [34, 34]);
}

function dashTexture() {
  const t = canvasTexture(64, 8, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, 'rgba(255,255,255,0)');
    g.addColorStop(0.45, 'rgba(255,255,255,0.95)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.95)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  });
  return t;
}

const box = (w, h, d, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  (parent || world).add(m);
  return m;
};
const cyl = (rt, rb, h, seg, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  (parent || world).add(m);
  return m;
};

/* ------------------------------------------------------------------ materials */

const stoneTex = grainTexture('#c9bda6', 16);
const bumpTex = grainTexture('#808080', 70);
bumpTex.colorSpace = THREE.NoColorSpace;
const stoneMat = new THREE.MeshStandardMaterial({ map: stoneTex, bumpMap: bumpTex, bumpScale: 0.09, color: 0xffffff, roughness: 0.82, metalness: 0.02 });
const stoneDarkMat = new THREE.MeshStandardMaterial({ color: 0x9b8f7a, roughness: 0.9, metalness: 0.02 });
const slabMat = new THREE.MeshStandardMaterial({ color: 0xd8cfba, bumpMap: bumpTex, bumpScale: 0.05, roughness: 0.72, metalness: 0.03 });
const edgeMat = new THREE.MeshStandardMaterial({ color: 0x7c7466, roughness: 0.68, metalness: 0.06 });
const balconyMat = new THREE.MeshStandardMaterial({ color: 0xd9d0bd, roughness: 0.72, metalness: 0.05 });
const metalMat = new THREE.MeshStandardMaterial({ color: 0xb9c2cb, roughness: 0.34, metalness: 0.82 });
const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x39424b, roughness: 0.45, metalness: 0.7 });
const panelMat = new THREE.MeshStandardMaterial({ color: 0x0e2436, roughness: 0.22, metalness: 0.72 });
const greenMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.4, metalness: 0.3, emissive: 0x0d6f4f, emissiveIntensity: 0.5 });
const cyanMat = new THREE.MeshStandardMaterial({ color: 0x22d3ee, roughness: 0.4, metalness: 0.3, emissive: 0x0e6b78, emissiveIntensity: 0.4 });
const waterMat = new THREE.MeshStandardMaterial({ color: 0x1f6f8b, roughness: 0.08, metalness: 0.5, transparent: true, opacity: 0.9 });

const facadeDay = facadeTexture(false);
const facadeNight = facadeTexture(true);

function glassMaterial(widthMeters, floorsPerTexture) {
  const day = facadeDay.clone(); day.needsUpdate = true;
  const night = facadeNight.clone(); night.needsUpdate = true;
  day.repeat.set(Math.max(1, Math.round(widthMeters / 16)), floorsPerTexture);
  night.repeat.set(day.repeat.x, day.repeat.y);
  return new THREE.MeshStandardMaterial({
    map: day, emissiveMap: night, emissive: 0xffd9a0, emissiveIntensity: 0,
    color: 0xe2f0f7, roughness: 0.06, metalness: 0.3, envMapIntensity: 3.6
  });
}
const glassTower = glassMaterial(32, 1);
const glassPodium = glassMaterial(48, 1);
const bandGlass = new THREE.MeshStandardMaterial({ color: 0x44626f, roughness: 0.09, metalness: 0.55, envMapIntensity: 2.2 });

/* ------------------------------------------------------------------ renderer */

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small() ? 1.6 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(36, 1, 0.5, 4000);
camera.position.set(132, 104, 176);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.minDistance = 34;
controls.maxDistance = 420;
controls.maxPolarAngle = Math.PI * 0.495;
controls.target.set(8, 30, 22);
controls.autoRotateSpeed = 0.35;

/* ------------------------------------------------------------------ sky + light */

const skyUniforms = {
  top: { value: new THREE.Color(0x8ab2d4) },
  bottom: { value: new THREE.Color(0xe8eef2) },
  sunDir: { value: new THREE.Vector3(0.4, 0.6, 0.5) },
  sunColor: { value: new THREE.Color(0xffe3b0) }
};
const sky = new THREE.Mesh(
  new THREE.SphereGeometry(1400, 32, 20),
  new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, uniforms: skyUniforms,
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `
      varying vec3 vP; uniform vec3 top; uniform vec3 bottom; uniform vec3 sunDir; uniform vec3 sunColor;
      void main(){
        vec3 d = normalize(vP);
        float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
        vec3 col = mix(bottom, top, pow(h, 0.85));
        float s = max(dot(d, normalize(sunDir)), 0.0);
        col += sunColor * pow(s, 220.0) * 1.6;
        col += sunColor * pow(s, 6.0) * 0.16;
        gl_FragColor = vec4(col, 1.0);
      }`
  })
);
sky.frustumCulled = false;
scene.add(sky);

const cloudTex = canvasTexture(256, 128, (ctx, w, h) => {
  for (let i = 0; i < 22; i++) {
    const cx = w * (0.15 + Math.random() * 0.7), cy = h * (0.35 + Math.random() * 0.35);
    const r = 14 + Math.random() * 30;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  }
});
const cloudMat = new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.75, fog: false });
for (let i = 0; i < 9; i++) {
  const sp = new THREE.Sprite(cloudMat);
  const a = Math.random() * Math.PI * 2, r = 620 + Math.random() * 420;
  sp.position.set(Math.cos(a) * r, 210 + Math.random() * 170, Math.sin(a) * r);
  sp.scale.set(300 + Math.random() * 240, 110 + Math.random() * 80, 1);
  scene.add(sp);
}

const fog = new THREE.Fog(0xdfe8ef, 150, 900);
scene.fog = fog;

// environment for glass and metal: sky, sun and ground in one equirect, prefiltered once
const envTex = canvasTexture(1024, 512, (ctx, w, h) => {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#5f9ad2'); g.addColorStop(0.34, '#a8cbe6');
  g.addColorStop(0.48, '#e9eef1'); g.addColorStop(0.52, '#cdc6b6');
  g.addColorStop(0.62, '#a9a294'); g.addColorStop(1, '#6d685e');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  const sx = w * 0.30, sy = h * 0.26;
  const rg = ctx.createRadialGradient(sx, sy, 0, sx, sy, w * 0.2);
  rg.addColorStop(0, 'rgba(255,252,242,1)');
  rg.addColorStop(0.05, 'rgba(255,246,222,0.92)');
  rg.addColorStop(0.3, 'rgba(255,240,214,0.22)');
  rg.addColorStop(1, 'rgba(255,240,214,0)');
  ctx.fillStyle = rg; ctx.fillRect(0, 0, w, h);
  // a band of haze at the horizon, the way the render reads
  const hz = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.55);
  hz.addColorStop(0, 'rgba(255,255,255,0)'); hz.addColorStop(0.5, 'rgba(255,255,255,0.5)'); hz.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = hz; ctx.fillRect(0, 0, w, h);
});
envTex.mapping = THREE.EquirectangularReflectionMapping;
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromEquirectangular(envTex).texture;
scene.environmentIntensity = 1.0;

const sun = new THREE.DirectionalLight(0xffeccd, 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(small() ? 1024 : 2048, small() ? 1024 : 2048);
sun.shadow.camera.left = -72; sun.shadow.camera.right = 72;
sun.shadow.camera.top = 112; sun.shadow.camera.bottom = -52;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 520;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.7;
sun.shadow.camera.updateProjectionMatrix();
scene.add(sun, sun.target);

const hemi = new THREE.HemisphereLight(0xbcd6ee, 0x6a6558, 1.1);
scene.add(hemi);
const fill = new THREE.DirectionalLight(0xa9c7e8, 0.35);
fill.position.set(-90, 60, -80);
scene.add(fill);

/* ------------------------------------------------------------------ site */

const world = new THREE.Group();
scene.add(world);

const m4 = new THREE.Matrix4();

// parkland ground with a soft green mottle
const grassTex = canvasTexture(256, 256, (ctx, w, h) => {
  ctx.fillStyle = '#8b947a'; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) {
    const g = 90 + Math.random() * 55;
    ctx.fillStyle = `rgba(${g * 0.72 | 0},${g},${g * 0.6 | 0},0.5)`;
    ctx.fillRect(Math.random() * w, Math.random() * h, 2 + Math.random() * 5, 2 + Math.random() * 4);
  }
}, [60, 60]);
const groundMat = new THREE.MeshStandardMaterial({ map: grassTex, color: 0xc6c9b0, roughness: 0.98, metalness: 0 });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
world.add(ground);

// the plot: pale paving, generous apron around the podium
const pavingTex = pavingTexture();
const plazaMat = new THREE.MeshStandardMaterial({ map: pavingTex, bumpMap: bumpTex, bumpScale: 0.12, color: 0xc8c2b2, roughness: 0.88 });
const plaza = box(190, 0.3, 160, plazaMat, 0, 0.15, 6);
world.add(plaza);

// roads: a dual carriageway on the south and one on the east, meeting at a junction
const roadMat = new THREE.MeshStandardMaterial({ color: 0x55585d, roughness: 0.94, metalness: 0.02 });
const markMat = new THREE.MeshStandardMaterial({ color: 0xe4dfd2, roughness: 0.7 });
const kerbMat = new THREE.MeshStandardMaterial({ color: 0xc9c3b4, roughness: 0.85 });
const vergeMat = new THREE.MeshStandardMaterial({ color: 0x6f7c5c, roughness: 0.95 });

function carriageway(cx, cz, length, width, horizontal) {
  const w = horizontal ? length : width;
  const d = horizontal ? width : length;
  const r = box(w, 0.22, d, roadMat, cx, 0.36, cz);
  r.receiveShadow = true;
  // dashed centre line
  const n = Math.floor(length / 12);
  for (let i = 0; i < n; i++) {
    const off = -length / 2 + 6 + i * 12;
    box(horizontal ? 5 : 0.35, 0.02, horizontal ? 0.35 : 5, markMat,
      horizontal ? cx + off : cx, 0.48, horizontal ? cz : cz + off);
  }
  return r;
}

// south boulevard (two carriageways, planted median) and east boulevard
carriageway(0, 93, 460, 14, true);
carriageway(0, 111, 460, 14, true);
const median = box(460, 0.3, 4, vergeMat, 0, 0.34, 102);
median.receiveShadow = true;
carriageway(101, 0, 460, 14, false);
carriageway(119, 0, 460, 14, false);
const medianE = box(4, 0.3, 460, vergeMat, 110, 0.34, 0);
medianE.receiveShadow = true;

// kerbs along the boulevards
[[0, 85.5, 460, 1.2], [0, 118.5, 460, 1.2], [93.5, 0, 1.2, 460], [126.5, 0, 1.2, 460]].forEach(([x, z, w, d]) => {
  box(w, 0.36, d, kerbMat, x, 0.18, z);
});

// roundabout with a fountain, east of the entrance
const rbMat = roadMat;
const rb = new THREE.Mesh(new THREE.CylinderGeometry(24, 24, 0.24, 48), rbMat);
rb.position.set(62, 0.37, 52);
rb.receiveShadow = true;
world.add(rb);
const island = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 0.6, 40), vergeMat);
island.position.set(62, 0.4, 52);
world.add(island);
const basin = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7, 1.0, 32), new THREE.MeshStandardMaterial({ color: 0xd8d2c2, roughness: 0.8 }));
basin.position.set(62, 0.8, 52);
basin.castShadow = true; basin.receiveShadow = true;
world.add(basin);
const fountain = new THREE.Mesh(new THREE.CylinderGeometry(6.0, 6.0, 0.35, 32), waterMat);
fountain.position.set(62, 1.28, 52);
world.add(fountain);
cyl(0.5, 0.9, 2.6, 12, new THREE.MeshStandardMaterial({ color: 0xe2dccd, roughness: 0.7 }), 62, 2.4, 52, world);
const jet = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.28, 3.2, 10), new THREE.MeshStandardMaterial({ color: 0xcfe6ee, transparent: true, opacity: 0.55, roughness: 0.1 }));
jet.position.set(62, 4.6, 52);
world.add(jet);

// driveway: a long sweep from the south boulevard round to the entrance, as in the render
const driveMat = new THREE.MeshStandardMaterial({ color: 0x9d988a, roughness: 0.9 });
function driveRibbon(pts, width, segs = 34) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], 0, p[1])));
  for (let i = 0; i < segs; i++) {
    const t0 = i / segs, t1 = (i + 1) / segs;
    const p0 = curve.getPoint(t0), p1 = curve.getPoint(t1);
    const len = p0.distanceTo(p1) * 1.25;
    const seg = box(width, 0.2, len, driveMat, (p0.x + p1.x) / 2, 0.3, (p0.z + p1.z) / 2);
    seg.rotation.y = Math.atan2(p1.x - p0.x, p1.z - p0.z);
  }
}
driveRibbon([[-46, 86], [-30, 74], [-6, 62], [6, 50], [4, 40]], 13);
driveRibbon([[4, 40], [22, 34], [42, 40], [52, 46]], 11);
box(34, 0.2, 13, driveMat, 2, 0.3, 41);
// parking bays on the west of the plot
// parking bays on the west of the plot
box(44, 0.18, 30, roadMat, -52, 0.3, 44);
for (let i = 0; i < 10; i++) {
  box(0.3, 0.02, 9, markMat, -72 + i * 4.2, 0.4, 36);
  box(0.3, 0.02, 9, markMat, -72 + i * 4.2, 0.4, 52);
}

// planting: beds, shrubs and palms
const bedMat = new THREE.MeshStandardMaterial({ color: 0x4a6242, roughness: 0.96 });
const shrubMat = new THREE.MeshStandardMaterial({ color: 0x3f6b3c, roughness: 0.9 });
const shrubMat2 = new THREE.MeshStandardMaterial({ color: 0x557a44, roughness: 0.9 });

function bed(x, z, w, d) {
  const b = box(w, 0.34, d, bedMat, x, 0.34, z);
  b.castShadow = false;
  return b;
}
[[-34, 30, 26, 16], [34, 26, 24, 18], [-34, -22, 22, 14], [30, -24, 26, 12], [0, 74, 60, 12],
 [-60, 62, 22, 12], [58, 22, 20, 12], [-16, 52, 10, 22], [22, 56, 12, 14]].forEach(([x, z, w, d]) => bed(x, z, w, d));

const shrubGeo = new THREE.IcosahedronGeometry(1, 0);
const shrubMesh = new THREE.InstancedMesh(shrubGeo, shrubMat, 220);
const shrubMesh2 = new THREE.InstancedMesh(shrubGeo, shrubMat2, 160);
let s1 = 0, s2 = 0;
function scatter(mesh, count, cx, cz, rx, rz, sc, idx) {
  for (let i = 0; i < count; i++) {
    const x = cx + (Math.random() - 0.5) * rx;
    const z = cz + (Math.random() - 0.5) * rz;
    const s = sc * (0.6 + Math.random() * 0.7);
    m4.compose(new THREE.Vector3(x, 0.6 + s * 0.4, z), new THREE.Quaternion(), new THREE.Vector3(s, s * 0.8, s));
    mesh.setMatrixAt(idx + i, m4);
  }
  return idx + count;
}
const hedgeMat = new THREE.MeshStandardMaterial({ color: 0x3c5a37, roughness: 0.95 });
const beds = [[-34, 30, 26, 16], [34, 26, 24, 18], [-34, -22, 22, 14], [30, -24, 26, 12], [0, 74, 60, 12],
  [-60, 62, 22, 12], [58, 22, 20, 12], [-16, 52, 10, 22], [22, 56, 12, 14]];
let i1 = 0, i2 = 0;
beds.forEach(([bx, bz, bw, bd]) => {
  box(bw, 0.7, 0.8, hedgeMat, bx, 0.6, bz - bd / 2 + 0.4);
  box(bw, 0.7, 0.8, hedgeMat, bx, 0.6, bz + bd / 2 - 0.4);
  box(0.8, 0.7, bd, hedgeMat, bx - bw / 2 + 0.4, 0.6, bz);
  box(0.8, 0.7, bd, hedgeMat, bx + bw / 2 - 0.4, 0.6, bz);
  i1 = scatter(shrubMesh, 14, bx, bz, bw * 0.86, bd * 0.8, 1.15, i1);
  i2 = scatter(shrubMesh2, 10, bx, bz, bw * 0.9, bd * 0.84, 0.85, i2);
});
shrubMesh.count = i1;
shrubMesh2.count = i2;
[shrubMesh, shrubMesh2].forEach(m => { m.castShadow = true; m.receiveShadow = true; world.add(m); });

function palm(x, z, h) {
  const g = new THREE.Group();
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6f5c44, roughness: 0.95 });
  cyl(0.16, 0.3, h, 6, trunkMat, 0, h / 2, 0, g);
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3d6b3c, roughness: 0.85, side: THREE.DoubleSide });
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 6), leafMat);
    const a = (i / 9) * Math.PI * 2;
    leaf.scale.set(1, 1, 0.26);
    leaf.rotation.set(Math.PI * 0.56, a, 0);
    leaf.position.set(Math.cos(a) * 1.0, h + 0.1, Math.sin(a) * 1.0);
    leaf.castShadow = true;
    g.add(leaf);
  }
  const crown = new THREE.Mesh(new THREE.SphereGeometry(0.5, 8, 6), leafMat);
  crown.position.y = h;
  g.add(crown);
  g.position.set(x, 0.3, z);
  world.add(g);
}
const palmSpots = [];
for (let i = 0; i < 10; i++) palmSpots.push([-96 + i * 21, 90]);
for (let i = 0; i < 10; i++) palmSpots.push([-96 + i * 21, 114]);
[[-70, 66], [-52, 58], [-40, 44], [40, 52], [52, 62], [64, 70], [-8, 78], [16, 76], [-78, 24], [72, 12]].forEach(p => palmSpots.push(p));
palmSpots.forEach(([x, z], i) => palm(x, z, 9.5 + (i % 3) * 1.6));

// street lights along the boulevards
const lampMat = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffd79a, emissiveIntensity: 0.15, roughness: 0.5 });
const poleMat = new THREE.MeshStandardMaterial({ color: 0x5a6168, roughness: 0.6, metalness: 0.5 });
const lampHeads = [];
for (let i = 0; i < 12; i++) {
  const x = -140 + i * 26;
  [[x, 95], [x, 113]].forEach(([lx, lz]) => {
    cyl(0.1, 0.14, 9, 5, poleMat, lx, 4.9, lz, world);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), lampMat);
    head.position.set(lx, 9.6, lz);
    world.add(head);
    lampHeads.push(head);
  });
}
for (let i = 0; i < 10; i++) {
  const z = -120 + i * 26;
  [[103, z], [121, z]].forEach(([lx, lz]) => {
    cyl(0.1, 0.14, 9, 5, poleMat, lx, 4.9, lz, world);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 6), lampMat);
    head.position.set(lx, 9.6, lz);
    world.add(head);
    lampHeads.push(head);
  });
}

// the city beyond: hazy blocks, denser and taller than before so the horizon reads as Cairo
const cityTex = canvasTexture(64, 128, (ctx, w, h) => {
  ctx.fillStyle = '#8d949c'; ctx.fillRect(0, 0, w, h);
  for (let y = 4; y < h - 4; y += 8) {
    for (let x = 4; x < w - 4; x += 8) {
      ctx.fillStyle = Math.random() < 0.3 ? '#b9c2ca' : '#6a7178';
      ctx.fillRect(x, y, 4, 4);
    }
  }
});
const cityMat = new THREE.MeshStandardMaterial({ map: cityTex, color: 0xb8c2cb, roughness: 0.9, metalness: 0.05 });
const city = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), cityMat, 150);
for (let i = 0; i < 150; i++) {
  const a = (i / 150) * Math.PI * 2 + Math.random() * 0.08;
  const r = 420 + Math.random() * 760;
  const w = 18 + Math.random() * 40, d = 18 + Math.random() * 40;
  const h = 12 + Math.random() * (r > 700 ? 70 : 26);
  m4.compose(new THREE.Vector3(Math.cos(a) * r, h / 2, Math.sin(a) * r), new THREE.Quaternion(), new THREE.Vector3(w, h, d));
  city.setMatrixAt(i, m4);
}
city.receiveShadow = true;
world.add(city);

// a low park pavilion and boundary wall, as in the render
box(40, 4.2, 14, stoneMat, -84, 2.1, -18, world);
box(38, 2.4, 12.6, glassPodium, -84, 2.6, -18, world);
box(42, 0.6, 15, new THREE.MeshStandardMaterial({ color: 0x6d675d, roughness: 0.8 }), -84, 4.5, -18, world);
box(30, 5, 14, new THREE.MeshStandardMaterial({ color: 0xbfc6c2, roughness: 0.8 }), 96, 2.5, -46, world);
const wallMat = new THREE.MeshStandardMaterial({ color: 0xd3cdbd, roughness: 0.85 });
[[-95, 6, 1.1, 150], [95, 6, 1.1, 150]].forEach(([x, z, w, d]) => {
  box(w, 1.0, d, wallMat, x, 0.65, z, world);
  box(w, 1.3, 2.2, new THREE.MeshStandardMaterial({ color: 0x41603c, roughness: 0.95 }), x, 1.6, z, world);
});

// contact shadow, so the building sits on the ground instead of floating on it
const aoTex = canvasTexture(256, 256, (ctx, w, h) => {
  const g = ctx.createRadialGradient(w / 2, h / 2, 8, w / 2, h / 2, w / 2);
  g.addColorStop(0, 'rgba(0,0,0,0.6)');
  g.addColorStop(0.5, 'rgba(0,0,0,0.3)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
});
aoTex.colorSpace = THREE.NoColorSpace;
const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(126, 96),
  new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, depthWrite: false, opacity: 0.9 }));
aoPlane.rotation.x = -Math.PI / 2;
aoPlane.position.set(0, 0.47, 3);
world.add(aoPlane);

/* ------------------------------------------------------------------ the building */

const building = new THREE.Group();
world.add(building);

let cursorY = -4.5;
FLOORS.forEach(f => { f.y0 = cursorY; cursorY += f.height; });
const TOP = cursorY;
const firstTower = FLOORS.find(f => f.shape === 'tower');
const PODIUM_TOP = firstTower.y0;

// tower plan: a rounded-rectangle slab, two rows of rooms on a central corridor
const TW = 40;      // tower length (east-west, along the corridor)
const TD = 28;      // tower width  (north-south)
const TR = 3.2;     // corner radius
const TCX = 0;      // tower centre on the podium (x)
const TCZ = -6;     // tower centre on the podium (z)
const P = { W: 58, D: 40 };   // podium block, 58.0 x 40.0

function roundRectShape(w, d, r, grow) {
  const hw = w / 2 + grow, hd = d / 2 + grow;
  const rr = Math.min(r, Math.min(hw, hd) - 0.1);
  const pts = [];
  const corner = (cx, cy, a0) => {
    for (let i = 0; i <= 6; i++) {
      const a = a0 + Math.PI / 2 * (i / 6);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  };
  corner(hw - rr, hd - rr, 0);
  corner(-(hw - rr), hd - rr, Math.PI / 2);
  corner(-(hw - rr), -(hd - rr), Math.PI);
  corner(hw - rr, -(hd - rr), Math.PI * 1.5);
  return new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
}

const towerBandGeo = new THREE.ExtrudeGeometry(roundRectShape(TW, TD, TR, 0.34), { depth: 0.3, bevelEnabled: false });
towerBandGeo.rotateX(-Math.PI / 2);
const towerGlassGeo = new THREE.ExtrudeGeometry(roundRectShape(TW - 0.7, TD - 0.7, TR, 0), { depth: 1, bevelEnabled: false });
towerGlassGeo.rotateX(-Math.PI / 2);
const roofSlabGeo = new THREE.ExtrudeGeometry(roundRectShape(TW, TD, TR, 0.9), { depth: 1.5, bevelEnabled: false });
roofSlabGeo.rotateX(-Math.PI / 2);
const roofCapGeo = new THREE.ExtrudeGeometry(roundRectShape(TW - 0.9, TD - 0.9, TR - 0.4, 0), { depth: 1.2, bevelEnabled: false });
roofCapGeo.rotateX(-Math.PI / 2);

// podium plan: irregular outline, chamfered north-east corner, curved east end
const PODIUM_OUTLINE = [
  [-29, -20], [29, -20], [29, 20], [-20, 20], [-29, 11]
];
const podiumShape = new THREE.Shape(PODIUM_OUTLINE.map(([x, z]) => new THREE.Vector2(x, -z)));
const podiumUnitGeo = new THREE.ExtrudeGeometry(podiumShape, { depth: 1, bevelEnabled: false });
podiumUnitGeo.rotateX(-Math.PI / 2);

const railMat = new THREE.MeshStandardMaterial({ color: 0xcfe0e6, transparent: true, opacity: 0.26, roughness: 0.05, metalness: 0.5 });
const bandMat = new THREE.MeshStandardMaterial({ color: 0xded5c2, roughness: 0.66, metalness: 0.04 });
const floorGroups = [];
const pickables = [];

FLOORS.forEach(f => {
  const tower = f.shape === 'tower';
  const g = new THREE.Group();
  g.userData.floorId = f.id;

  if (f.id === 'B') {
    const b = box(P.W - 4, f.height, P.D - 4, stoneDarkMat, 0, f.y0 + f.height / 2, 0, g);
    b.castShadow = false;
  } else if (tower) {
    const h = f.height, y = f.y0;
    const band = new THREE.Mesh(towerBandGeo, bandMat);
    band.position.set(TCX, y, TCZ);
    band.castShadow = true; band.receiveShadow = true;
    g.add(band);
    const gl = new THREE.Mesh(towerGlassGeo, glassTower);
    gl.position.set(TCX, y + 0.4, TCZ);
    gl.scale.y = Math.max(0.5, h - 0.85);
    g.add(gl);
    // corner piers
    [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sz]) => {
      box(2.4, h, 2.4, stoneMat, TCX + sx * (TW / 2 - 1.2), y + h / 2, TCZ + sz * (TD / 2 - 1.2), g);
    });
    // continuous balcony bands on the two long facades
    [1, -1].forEach(sz => {
      box(TW - 2.4, 0.14, 1.8, bandMat, TCX, y + 0.30, TCZ + sz * (TD / 2 + 0.9), g);
      box(TW - 2.4, 0.55, 0.14, railMat, TCX, y + 0.62, TCZ + sz * (TD / 2 + 1.72), g);
    });
    // window bands on the two short facades
    [1, -1].forEach(sx => {
      box(0.14, 0.55, TD - 2.4, railMat, TCX + sx * (TW / 2 + 0.9), y + 0.62, TCZ, g);
    });
  } else {
    const h = f.height, y = f.y0;
    const ground = f.id === 'G';
    const tech = f.shape === 'tech' || f.id === 'T';
    if (tech) {
      box(26, h, 20, bandGlass, TCX, y + h / 2, TCZ, g);
      box(9.5, h + 1.4, 8.5, stoneMat, TCX, y + h / 2 + 0.7, TCZ, g);
    } else {
      const pod = new THREE.Mesh(podiumUnitGeo, ground ? glassPodium : bandGlass);
      pod.position.y = y;
      pod.scale.y = h;
      pod.castShadow = true; pod.receiveShadow = true;
      g.add(pod);
      const ring = new THREE.Mesh(podiumUnitGeo, stoneMat);
      ring.position.y = y + h - 0.35;
      ring.scale.set(1.012, 0.35, 1.012);
      ring.castShadow = true;
      g.add(ring);
      box(P.W + 0.8, 0.3, P.D + 0.8, bandMat, 0, y + h - 0.15, 0, g);
    }
  }

  building.add(g);
  floorGroups.push({ f, g });
  g.traverse(o => { if (o.isMesh) { o.userData.floorId = f.id; pickables.push(o); } });
});

// the glazed drum at the south-east corner, two storeys with a roof terrace
const fF1 = FLOORS.find(f => f.id === 'F1') || FLOORS[2];
const fF2 = FLOORS.find(f => f.id === 'F2') || FLOORS[3];
const fF3 = FLOORS.find(f => f.id === 'F3') || FLOORS[4];
const DRUM_X = 30, DRUM_Z = 20.5, DRUM_R = 7.5;
const drumH = PODIUM_TOP - fF1.y0;
cyl(DRUM_R, DRUM_R, drumH, 40, glassPodium, DRUM_X, fF1.y0 + drumH / 2, DRUM_Z, building);
cyl(DRUM_R + 0.9, DRUM_R + 0.9, 0.55, 40, bandMat, DRUM_X, fF1.y0 + drumH + 0.2, DRUM_Z, building);
cyl(DRUM_R + 0.2, DRUM_R + 0.2, 0.9, 40, railMat, DRUM_X, fF1.y0 + drumH + 0.9, DRUM_Z, building);

// the rotated diamond volume over the north-east corner, floors 2 and 3
const diamondH = (fF3.y0 + fF3.height) - fF2.y0;
const diamond = box(15.5, diamondH, 15.5, glassTower, -17, fF2.y0 + diamondH / 2, 13, building);
diamond.rotation.y = Math.PI / 4;
box(16.2, 0.5, 16.2, bandMat, -17, fF2.y0 + diamondH + 0.2, 13, building).rotation.y = Math.PI / 4;

// roof: slab, parapet, plant and the PV array
const roofSlab = new THREE.Mesh(roofSlabGeo, bandMat);
roofSlab.position.y = TOP;
roofSlab.castShadow = true; roofSlab.receiveShadow = true;
building.add(roofSlab);
const roofCap = new THREE.Mesh(roofCapGeo, glassTower);
roofCap.position.y = TOP + 1.5;
building.add(roofCap);

const hvacMat = new THREE.MeshStandardMaterial({ color: 0xc2c8cc, roughness: 0.55, metalness: 0.5 });
[[-16, -3], [-6, -3], [4, -3], [14, -3]].forEach(([x, z]) => {
  box(6.5, 1.8, 3.4, hvacMat, x, TOP + 1.9, z, building);
  for (let i = 0; i < 4; i++) cyl(0.7, 0.7, 0.16, 12, darkMetalMat, x - 2.2 + i * 1.5, TOP + 2.85, z, building);
});
box(4.2, 2.4, 4.2, stoneDarkMat, 20, TOP + 2.2, -5, building);

const pvGeo = new THREE.BoxGeometry(2.0, 0.09, 1.2);
const pvInstances = [];
for (let row = 0; row < 3; row++) {
  for (let col = 0; col < 13; col++) pvInstances.push([-15 + col * 2.35, TOP + 4.1, 0.4 + row * 1.75]);
}
const pvMesh = new THREE.InstancedMesh(pvGeo, panelMat, pvInstances.length);
pvInstances.forEach(([x, y, z], i) => {
  m4.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0, 0)), new THREE.Vector3(1, 1, 1));
  pvMesh.setMatrixAt(i, m4);
});
pvMesh.castShadow = true; pvMesh.receiveShadow = true;
building.add(pvMesh);
[[-16, -0.6], [16, -0.6], [-16, 5.6], [16, 5.6]].forEach(([x, z]) => cyl(0.12, 0.12, 3.9, 6, metalMat, x, TOP + 2.2, z, building));

/* ------------------------------------------------------------------ podium roof: gardens, pool deck, canopy */

const roofBedMat = new THREE.MeshStandardMaterial({ color: 0x4f6d47, roughness: 0.95 });
const terraceMat = new THREE.MeshStandardMaterial({ color: 0xd8d2c1, roughness: 0.86 });
box(P.W + 2, 0.3, P.D + 2, terraceMat, 0, PODIUM_TOP + 0.15, 0, building);
[[-24, 14.5, 12, 7], [22, 14.5, 12, 7], [-24, -12, 12, 10], [22, -12, 12, 10], [0, 15.5, 22, 5]].forEach(([x, z, w, d]) => {
  box(w, 0.7, d, roofBedMat, x, PODIUM_TOP + 0.55, z, building);
});
// pool deck in front of the tower, as in the render
box(21, 0.85, 8.6, new THREE.MeshStandardMaterial({ color: 0xece6d6, roughness: 0.8 }), -8, PODIUM_TOP + 0.4, 9.6, building);
box(19.4, 0.4, 7.0, new THREE.MeshStandardMaterial({ color: 0x1f9ec4, roughness: 0.03, metalness: 0.6 }), -8, PODIUM_TOP + 0.66, 9.6, building);
[[-8, 5.5], [-8, 13.7]].forEach(([x, z]) => box(20.4, 0.85, 0.1, railMat, x, PODIUM_TOP + 1.0, z, building));
// loungers
for (let i = 0; i < 6; i++) box(0.8, 0.35, 1.9, new THREE.MeshStandardMaterial({ color: 0xe8e2d2, roughness: 0.8 }), -16 + i * 3.2, PODIUM_TOP + 0.9, 5.0, building);
// planted pergola beside the pool
const pergola = new THREE.Group();
box(13, 0.35, 7, slabMat, 16, PODIUM_TOP + 3.4, 10, pergola);
for (let i = 0; i < 6; i++) box(12.6, 0.1, 0.35, metalMat, 16, PODIUM_TOP + 3.75, 7.4 + i * 1.1, pergola);
[[10.5, 7.2], [21.5, 7.2], [10.5, 12.8], [21.5, 12.8]].forEach(([x, z]) => cyl(0.14, 0.14, 3.3, 8, metalMat, x, PODIUM_TOP + 1.7, z, pergola));
building.add(pergola);

// porte-cochere and the glazed lobby front
box(30, 0.8, 11, new THREE.MeshStandardMaterial({ color: 0x6d675d, roughness: 0.7 }), 0, 6.6, P.D / 2 + 5.0, building);
box(29, 0.12, 10, new THREE.MeshStandardMaterial({ color: 0x4a4640, roughness: 0.9 }), 0, 6.15, P.D / 2 + 5.0, building);
[[-11, 1], [11, 1], [-11, 9.2], [11, 9.2]].forEach(([x, dz]) => cyl(0.28, 0.28, 6.2, 10, metalMat, x, 3.1, P.D / 2 + dz, building));
box(38, 0.2, 20, new THREE.MeshStandardMaterial({ color: 0x8e8a7f, roughness: 0.92 }), 0, 0.34, P.D / 2 + 11, building);

/* ------------------------------------------------------------------ trees, cars and crossings */

// broadleaf trees, the dominant planting in the render
const trunkGeo = new THREE.CylinderGeometry(0.28, 0.42, 1, 6);
const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6b5a44, roughness: 0.95 });
const leafGeo = new THREE.IcosahedronGeometry(1, 1);
const leafMatA = new THREE.MeshStandardMaterial({ color: 0x40663a, roughness: 0.92 });
const leafMatB = new THREE.MeshStandardMaterial({ color: 0x4f7742, roughness: 0.92 });
const treeSpots = [];
for (let i = 0; i < 9; i++) treeSpots.push([-88 + i * 9, 84 - (i % 2) * 3]);
for (let i = 0; i < 8; i++) treeSpots.push([-86 + i * 8.5, 70]);
for (let i = 0; i < 7; i++) treeSpots.push([-92, -40 + i * 12]);
[[-66, 50], [-58, 40], [-70, 30], [-52, 74], [44, 66], [56, 74], [66, 40], [70, 26], [-30, 78], [-12, 82], [8, 80], [28, 78], [-56, 46], [-48, 42], [54, 40], [62, 44], [-8, 46], [22, 60], [-30, 58], [70, 62], [-36, 36], [40, 32]].forEach(p => treeSpots.push(p));
const treeN = treeSpots.length;
const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeN);
const leafInstA = new THREE.InstancedMesh(leafGeo, leafMatA, treeN * 2);
const leafInstB = new THREE.InstancedMesh(leafGeo, leafMatB, treeN);
treeSpots.forEach(([x, z], i) => {
  const h = 5.2 + Math.random() * 2.6;
  m4.compose(new THREE.Vector3(x, 0.3 + h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1));
  trunkInst.setMatrixAt(i, m4);
  const r = 1.9 + Math.random() * 0.9;
  m4.compose(new THREE.Vector3(x, 0.3 + h + r * 0.55, z), new THREE.Quaternion(), new THREE.Vector3(r, r * 0.86, r));
  leafInstA.setMatrixAt(i * 2, m4);
  m4.compose(new THREE.Vector3(x + 0.9, 0.3 + h + r * 0.2, z - 0.7), new THREE.Quaternion(), new THREE.Vector3(r * 0.78, r * 0.7, r * 0.78));
  leafInstA.setMatrixAt(i * 2 + 1, m4);
  m4.compose(new THREE.Vector3(x - 0.7, 0.3 + h + r * 0.95, z + 0.6), new THREE.Quaternion(), new THREE.Vector3(r * 0.6, r * 0.55, r * 0.6));
  leafInstB.setMatrixAt(i, m4);
});
[trunkInst, leafInstA, leafInstB].forEach(m => { m.castShadow = true; m.receiveShadow = true; world.add(m); });

// a few cars, for scale
const carBodyGeo = new THREE.BoxGeometry(1.9, 0.75, 4.4);
const carTopGeo = new THREE.BoxGeometry(1.7, 0.62, 2.3);
const carColours = [0xd9dde0, 0x2e3338, 0x8a9099, 0xb7b2a8, 0x3f5a76, 0x9c3a35];
const cars = [[-66, 44, 0], [-60, 44, 0], [-54, 44, 0], [-48, 44, 0], [6, 41, Math.PI / 2], [40, 42, 0.5], [58, 30, 1.1], [-20, 96, Math.PI / 2], [12, 96, Math.PI / 2], [-40, 114, Math.PI / 2], [104, 40, 0], [116, -30, 0]];
cars.forEach(([x, z, ry], i) => {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: carColours[i % carColours.length], roughness: 0.35, metalness: 0.45 });
  box(1.9, 0.75, 4.4, bodyMat, 0, 0.72, 0, g);
  box(1.7, 0.62, 2.3, new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.2, metalness: 0.6 }), 0, 1.35, -0.2, g);
  g.position.set(x, 0.1, z);
  g.rotation.y = ry;
  world.add(g);
});

// moving traffic: a few cars following fixed road paths, no physics
function roadPath(pts) {
  const v = pts.map(([x, z]) => new THREE.Vector2(x, z));
  const segs = [];
  let total = 0;
  for (let i = 0; i < v.length; i++) {
    const a = v[i], b = v[(i + 1) % v.length];
    const len = a.distanceTo(b);
    segs.push({ a, b, len, start: total });
    total += len;
  }
  return {
    len: total,
    at(s) {
      s = ((s % total) + total) % total;
      let seg = segs[0];
      for (let i = 0; i < segs.length; i++) if (s >= segs[i].start) seg = segs[i];
      const t = (s - seg.start) / seg.len;
      return {
        x: seg.a.x + (seg.b.x - seg.a.x) * t,
        z: seg.a.y + (seg.b.y - seg.a.y) * t,
        heading: Math.atan2(seg.b.x - seg.a.x, seg.b.y - seg.a.y)
      };
    }
  };
}

const ringPts = [];
for (let i = 0; i <= 28; i++) {
  const a = (i / 28) * Math.PI * 2;
  ringPts.push([62 + Math.cos(a) * 20, 52 + Math.sin(a) * 20]);
}
const PATH_SOUTH = roadPath([[-200, 111], [200, 111], [208, 102], [200, 93], [-200, 93], [-208, 102]]);
const PATH_EAST = roadPath([[119, -200], [119, 200], [110, 208], [101, 200], [101, -200], [110, -208]]);
const PATH_RING = roadPath(ringPts);

const traffic = new THREE.Group();
world.add(traffic);
const movingCars = [];
const movingGlass = new THREE.MeshStandardMaterial({ color: 0x1d2a33, roughness: 0.2, metalness: 0.6 });

function addMovingCar(path, s0, speed, colour) {
  const g = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: colour, roughness: 0.35, metalness: 0.45 });
  box(1.9, 0.75, 4.4, bodyMat, 0, 0.72, 0, g);
  box(1.7, 0.62, 2.3, movingGlass, 0, 1.35, -0.2, g);
  traffic.add(g);
  movingCars.push({ g, path, s: s0, speed });
}

[[0, 13, 0xd9dde0], [PATH_SOUTH.len * 0.36, 11, 0x2e3338], [PATH_SOUTH.len * 0.68, 15, 0x8a9099]].forEach(([s0, sp, col]) => addMovingCar(PATH_SOUTH, s0, sp, col));
[[PATH_EAST.len * 0.2, 12, 0xb7b2a8], [PATH_EAST.len * 0.62, 14, 0x3f5a76]].forEach(([s0, sp, col]) => addMovingCar(PATH_EAST, s0, sp, col));
[[0, 8, 0x9c3a35], [PATH_RING.len * 0.33, 9, 0xe4e0d6], [PATH_RING.len * 0.66, 7.5, 0x4a5a66]].forEach(([s0, sp, col]) => addMovingCar(PATH_RING, s0, sp, col));

function updateTraffic(dt) {
  if (cutState.open) return;
  for (let i = 0; i < movingCars.length; i++) {
    const c = movingCars[i];
    c.s += c.speed * dt;
    const p = c.path.at(c.s);
    c.g.position.set(p.x, 0.1, p.z);
    c.g.rotation.y = p.heading;
  }
}

// pedestrian crossings on the south boulevard
for (let i = 0; i < 7; i++) {
  box(0.9, 0.02, 13, markMat, -18 + i * 1.9, 0.49, 93);
  box(0.9, 0.02, 13, markMat, -18 + i * 1.9, 0.49, 111);
}

/* ------------------------------------------------------------------ energy plant yard */

const yard = new THREE.Group();
yard.position.set(12, 0, 0);
world.add(yard);

const yardPad = box(30, 0.25, 30, new THREE.MeshStandardMaterial({ color: 0xa8a196, roughness: 0.95 }), 39, 0.35, -2, yard);
yardPad.receiveShadow = true;

// transformers
[[-6], [0]].forEach(([dz], i) => {
  const t = box(3.4, 2.6, 2.6, new THREE.MeshStandardMaterial({ color: 0x8d949b, roughness: 0.6, metalness: 0.4 }), 33, 1.75, -9 + dz * 2, yard);
  for (let k = 0; k < 6; k++) box(0.08, 1.8, 2.2, metalMat, 34.8, 1.75, -10.4 + k * 0.42, yard);
  box(1.2, 0.4, 1.0, darkMetalMat, 33, 3.2, -9 + dz * 2, yard);
});
// standby generator
box(5.4, 1.9, 2.2, new THREE.MeshStandardMaterial({ color: 0x5d6b76, roughness: 0.5, metalness: 0.5 }), 33, 1.4, -2.6, yard);
cyl(0.24, 0.24, 3.2, 8, darkMetalMat, 35.4, 3.4, -2.6, yard);
// PEM electrolyzer skid
const elz = new THREE.Group();
box(5.2, 2.2, 2.6, new THREE.MeshStandardMaterial({ color: 0x2f7f8f, roughness: 0.45, metalness: 0.5 }), 0, 1.35, 0, elz);
for (let i = 0; i < 4; i++) cyl(0.34, 0.34, 2.0, 10, metalMat, -1.9 + i * 1.25, 2.9, 0, elz);
box(5.6, 0.18, 3.0, darkMetalMat, 0, 0.28, 0, elz);
elz.position.set(38, 0.3, 3);
yard.add(elz);
// hydrogen buffer storage
const tank = new THREE.Group();
const tankBody = new THREE.Mesh(new THREE.CapsuleGeometry(1.15, 4.2, 8, 16), new THREE.MeshStandardMaterial({ color: 0xcfd8dd, roughness: 0.3, metalness: 0.75 }));
tankBody.rotation.z = Math.PI / 2;
tankBody.position.y = 2.0;
tankBody.castShadow = true;
tank.add(tankBody);
[[-1.6], [1.6]].forEach(([x]) => box(0.4, 1.0, 1.6, darkMetalMat, x, 0.6, 0, tank));
tank.position.set(43.5, 0.3, -1.5);
yard.add(tank);
// fuel cell
box(3.0, 1.9, 2.0, new THREE.MeshStandardMaterial({ color: 0x3f6f8a, roughness: 0.45, metalness: 0.5 }), 38, 1.3, -8.5, yard);
box(0.8, 0.5, 0.8, darkMetalMat, 38, 2.5, -8.5, yard);
// inverters and switchgear
[0, 1].forEach(i => box(1.5, 2.0, 0.9, new THREE.MeshStandardMaterial({ color: 0xd7d2c6, roughness: 0.6 }), 33 + i * 1.8, 1.35, 6.5, yard));
// yard fence
const fenceMat = new THREE.MeshStandardMaterial({ color: 0x6f7a84, roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0.55 });
[[39, 0.3, -17.2, 30, 0], [39, 0.3, 13.2, 30, 0], [24.2, 0.3, -2, 0.2, 30], [53.8, 0.3, -2, 0.2, 30]].forEach(([x, y, z, w, d]) => {
  box(w || 0.2, 2.2, d || 0.2, fenceMat, x, 1.4, z, yard);
});

// 11 kV grid connection
const gridPole = new THREE.Group();
cyl(0.28, 0.34, 14, 8, new THREE.MeshStandardMaterial({ color: 0x8b8f92, roughness: 0.7 }), 0, 7, 0, gridPole);
box(4.4, 0.22, 0.22, darkMetalMat, 0, 12.6, 0, gridPole);
[[-1.9], [1.9]].forEach(([x]) => cyl(0.16, 0.16, 0.7, 6, darkMetalMat, x, 13.0, 0, gridPole));
gridPole.position.set(72, 0.3, 12);
world.add(gridPole);

/* ------------------------------------------------------------------ energy flows */

const flowTex = dashTexture();
const flows = [];
function addFlow(points, color, key) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const len = curve.getLength();
  const tex = flowTex.clone();
  tex.needsUpdate = true;
  tex.repeat.set(Math.max(2, len / 6), 1);
  const mat = new THREE.MeshBasicMaterial({
    map: tex, color, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false
  });
  const radius = Math.min(0.46, Math.max(0.22, 0.17 + len / 240));
  const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(24, Math.round(len / 4)), radius, 8, false), mat);
  tube.renderOrder = 2;
  world.add(tube);
  // faint permanent path so the route reads even when a flow is idle
  const base = new THREE.Mesh(
    new THREE.TubeGeometry(curve, 32, radius * 0.34, 4, false),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.3, depthWrite: false })
  );
  world.add(base);
  // a travelling pulse so the direction reads even when the dashes are only a pixel wide
  const pulse = new THREE.Mesh(
    new THREE.SphereGeometry(0.85, 10, 10),
    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  pulse.renderOrder = 3;
  pulse.visible = false;
  world.add(pulse);
  mat.opacity = 0;
  tube.visible = false;
  flows.push({ tube, mat, tex, key, curve, pulse, pulseT: Math.random(), dir: 1, target: 0, rate: 0,
    speed: 0.55 + Math.random() * 0.2 });
}

const BUS = [34, 3.0, 2];
addFlow([[6, TOP + 3.4, 5], [26, TOP - 4, 2], [30, 30, 0], BUS], 0x34d399, 'pv');
addFlow([[20, PODIUM_TOP + 3.2, 8], [27, 12, 5], BUS], 0x34d399, 'pv');
addFlow([BUS, [24, 7, -2], [14, 8, 0]], 0x34d399, 'load');
addFlow([BUS, [40, 5.4, 3], [46, 4.8, 3]], 0x22d3ee, 'elz');
addFlow([[50, 4.8, 3], [53, 4.2, 1], [55.5, 3.8, -1.2]], 0x22d3ee, 'elz');
addFlow([[55.2, 3.8, -1.6], [52, 3.4, -6], [50, 3.9, -8.4]], 0x38bdf8, 'fc');
addFlow([[50, 3.9, -8.4], [42, 4.8, -4], BUS], 0x38bdf8, 'fc');
addFlow([[72, 12.6, 12], [60, 6.4, 8], [48, 5.0, 5], BUS], 0xfbbf24, 'grid');

/* ------------------------------------------------------------------ labels */

const labelDefs = [
  { text: 'Rooftop PV · 145 kWp', pos: [6, TOP + 8.2, 5], cls: 'green', tag: 'PV roof',
    spec: [['Array', '145 kWp total'], ['Roof', '≈ 30 kWp'], ['Canopy', '≈ 30 kWp'], ['Inverters', 'string, 3-phase']],
    note: 'Mono PERC modules on the roof and the podium canopy. The roof is shared with the HVAC plant, so the canopy carries the rest.' },
  { text: 'PV canopy', pos: [22, PODIUM_TOP + 6.0, 10], cls: 'green', tag: 'PV canopy',
    spec: [['Capacity', '≈ 30 kWp'], ['Structure', 'steel canopy over the deck'], ['Purpose', 'extra PV area']],
    note: 'Steel canopy over the podium deck: the roof alone is too small for the array the brief asks for.' },
  { text: 'PEM electrolyzer', pos: [49, 6.6, 4.6], cls: 'teal', tag: 'Hydrogen',
    spec: [['Rated power', EMS_PARAMS.elzRated + ' kW'], ['Minimum load', EMS_PARAMS.elzMin + ' kW'], ['Consumption', EMS_PARAMS.eElz + ' kWh / kg H₂']],
    note: 'Runs on PV surplus and stops at the low tank limit, so hydrogen is only made from solar energy.' },
  { text: 'H₂ buffer storage', pos: [58, 5.4, -1.5], cls: 'teal', tag: 'Hydrogen',
    spec: [['Buffer', EMS_PARAMS.tankKg + ' kg'], ['Working range', EMS_PARAMS.lohMin + '–' + EMS_PARAMS.lohMax + ' % LOH'], ['Start of day', EMS_PARAMS.loh0 + ' %']],
    note: 'Pressurised buffer between the electrolyzer and the fuel cell.' },
  { text: 'Fuel cell', pos: [52, 4.4, -11], cls: 'teal', tag: 'Hydrogen',
    spec: [['Rated power', EMS_PARAMS.fcRated + ' kW'], ['Minimum load', EMS_PARAMS.fcMin + ' kW'], ['Output', EMS_PARAMS.eFc + ' kWh / kg H₂']],
    note: 'Covers the evening peak from stored hydrogen instead of importing it from the grid.' },
  { text: '2 × 800 kVA transformers', pos: [43, 6.4, -13], cls: 'amber', tag: 'Power',
    spec: [['Rating', KPIS.trafo + ' kVA'], ['Voltage', '11 / 0.4 kV'], ['Type', 'cast-resin dry type']],
    note: 'Design maximum demand is ' + KPIS.md + ' kVA against a design MD of ' + KPIS.designMd + ' kVA.' },
  { text: 'Standby generator 630 kVA', pos: [41, 5.0, -1.4], cls: 'amber', tag: 'Power',
    spec: [['Rating', KPIS.gen + ' kVA'], ['Transfer', 'ATS, essential loads']],
    note: 'Starts on mains failure and feeds the essential boards.' },
  { text: '11 kV grid connection', pos: [72, 16.5, 12], cls: 'amber', tag: 'Power',
    spec: [['Supply', '11 kV, 3-phase'], ['Metering', 'main incomer']],
    note: 'Grid import covers whatever the PV and the fuel cell do not.' }
];
const labelLayer = document.getElementById('labels');
const labels = labelDefs.map(d => {
  const el = document.createElement('div');
  el.className = 'lbl ' + d.cls;
  el.innerHTML = '<i></i>' + d.text;
  el.setAttribute('role', 'button');
  el.tabIndex = 0;
  el.addEventListener('click', () => showSpec(d));
  labelLayer.appendChild(el);
  return { el, pos: new THREE.Vector3(...d.pos), def: d };
});

/* ------------------------------------------------------------------ cutaway + load overlays */

const footOf = f => f.shape === 'tower'
  ? { w: TW - 4, d: TD - 4, cx: TCX, cz: TCZ }
  : { w: P.W - 2, d: P.D - 2, cx: 0, cz: 0 };
const plateMat = new THREE.MeshStandardMaterial({ color: 0xe6dfd0, roughness: 0.85 });
const plates = [];
floorGroups.forEach(({ f, g }) => {
  if (f.id === 'B') return;
  const ft = footOf(f);
  const p = box(ft.w, 0.12, ft.d, plateMat, ft.cx, f.y0 + 0.6, ft.cz, g);
  p.castShadow = false; p.receiveShadow = true;
  p.visible = false;
  plates.push(p);
});

const loadColour = kw => {
  const t = THREE.MathUtils.clamp((kw - 40) / 320, 0, 1);
  const c1 = new THREE.Color(0x34d399), c2 = new THREE.Color(0xfbbf24), c3 = new THREE.Color(0xf87171);
  return t < 0.5 ? c1.clone().lerp(c2, t * 2) : c2.clone().lerp(c3, (t - 0.5) * 2);
};
const loadOverlays = [];
floorGroups.forEach(({ f, g }) => {
  if (f.id === 'B') return;
  const ft = footOf(f);
  const mat = new THREE.MeshBasicMaterial({ color: loadColour(f.connectedKW), transparent: true, opacity: 0.5, depthWrite: false });
  const m = box(ft.w, f.height - 0.4, ft.d, mat, ft.cx, f.y0 + f.height / 2, ft.cz, g);
  m.castShadow = false; m.receiveShadow = false;
  m.visible = false;
  loadOverlays.push(m);
});

// hover outline
const hoverBox = new THREE.Mesh(
  new THREE.BoxGeometry(1, 1, 1),
  new THREE.MeshBasicMaterial({ color: 0x34d399, wireframe: true, transparent: true, opacity: 0.9 })
);
hoverBox.visible = false;
world.add(hoverBox);

/* ------------------------------------------------------------------ state + HUD */

const state = { hour: 13, mode: 'real', cutaway: false, labels: true, selected: null, hover: null, autoRotate: false };

const clockEl = document.getElementById('clock');
const modeEl = document.getElementById('mode');
const barsEl = document.getElementById('bars');
const sparkEl = document.getElementById('spark');
const timeEl = document.getElementById('time');
const timeOut = document.getElementById('timeOut');
const floorListEl = document.getElementById('floorList');
const inspector = document.getElementById('inspector');
document.getElementById('kpiMd').innerHTML = KPIS.md.toFixed(1) + '<i>kVA</i>';
document.getElementById('kpiRooms').textContent = KPIS.rooms;

const BAR_ROWS = [
  ['PV', 'pv', 'var(--green)'],
  ['Load', 'load', '#93a4b5'],
  ['Electrolyzer', 'elz', 'var(--teal)'],
  ['Fuel cell', 'fc', '#38bdf8'],
  ['Grid import', 'grid', 'var(--amber)']
];
barsEl.innerHTML = BAR_ROWS.map(([label, key, colour]) =>
  `<div class="bar" data-key="${key}"><span>${label}</span><span class="track"><span class="fill" style="background:${colour}"></span></span><b>0</b></div>`
).join('');
const barEls = BAR_ROWS.map(([, key]) => barsEl.querySelector(`.bar[data-key="${key}"]`));

// 24-hour sparkline
(function buildSpark() {
  const max = 120, w = 240, h = 66, pad = 2;
  const x = i => (i / 23) * w;
  const y = v => h - pad - (v / max) * (h - 10);
  const pv = EMS_SAMPLE.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.pv).toFixed(1)}`).join(' ');
  const ld = EMS_SAMPLE.map((r, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(r.load).toFixed(1)}`).join(' ');
  sparkEl.innerHTML =
    `<path class="pv" d="${pv} L${w},${h} L0,${h} Z"></path>` +
    `<path class="load" d="${ld}"></path>` +
    `<line class="now" id="sparkNow" x1="0" y1="0" x2="0" y2="${h}"></line>`;
})();
const sparkNow = document.getElementById('sparkNow');

function setHour(h) {
  state.hour = h;
  const t = EMS_SAMPLE[h];
  clockEl.textContent = String(h).padStart(2, '0') + ':00';
  timeOut.textContent = clockEl.textContent;
  timeEl.value = String(h);

  // sun and sky
  const up = Math.max(0, Math.sin(Math.PI * THREE.MathUtils.clamp((h - 6) / 12, 0, 1)));
  const azim = THREE.MathUtils.lerp(1.15, -1.15, THREE.MathUtils.clamp((h - 6) / 12, 0, 1));
  const elev = 0.08 + up * 0.78;
  const dir = new THREE.Vector3(Math.cos(elev) * Math.sin(azim), Math.sin(elev), Math.cos(elev) * Math.cos(azim));
  sun.position.copy(dir.multiplyScalar(260));
  sun.target.position.set(0, 18, 0);
  sun.target.updateMatrixWorld();
  const warm = 1 - Math.min(1, up * 1.6);
  sun.color.setHex(0xfff3e0).lerp(new THREE.Color(0xff9a52), warm * 0.8);
  sun.intensity = (0.15 + 2.5 * up) * (cutState.open ? 0.55 : 1);
  hemi.intensity = (0.14 + 0.42 * up) * (cutState.open ? 1.5 : 1);
  fill.intensity = 0.08 + 0.12 * up;

  const nightTop = new THREE.Color(0x050c16), nightBottom = new THREE.Color(0x152233);
  const dayTop = new THREE.Color(0x8ab2d4), dayBottom = new THREE.Color(0xe8eef2);
  const dusk = new THREE.Color(0xe8a271);
  skyUniforms.top.value.copy(nightTop).lerp(dayTop, up);
  skyUniforms.bottom.value.copy(nightBottom).lerp(dayBottom, up);
  if (up > 0 && up < 0.28) skyUniforms.bottom.value.lerp(dusk, (0.28 - up) * 2.2);
  skyUniforms.sunDir.value.copy(dir);
  skyUniforms.sunColor.value.setHex(0xffd9a8).lerp(new THREE.Color(0xff8a3d), warm * 0.9);
  fog.color.copy(skyUniforms.bottom.value);
  renderer.toneMappingExposure = 0.84 + 0.13 * up;

  const night = 1 - up;
  glassTower.emissiveIntensity = night * 1.35;
  glassPodium.emissiveIntensity = night * 1.1;
  lampHeads.forEach(l => { l.material.emissiveIntensity = 0.15 + night * 1.9; });
  document.body.style.background = '#' + skyUniforms.bottom.value.getHexString();

  // EMS readout
  BAR_ROWS.forEach(([, key], i) => {
    const v = t[key];
    const el = barEls[i];
    el.querySelector('.fill').style.width = Math.min(100, (v / 120) * 100) + '%';
    el.querySelector('b').textContent = v.toFixed(v < 10 ? 1 : 0);
    el.classList.toggle('zero', v <= 0);
  });
  let mode = 'Grid import covering the load';
  if (t.elz > 0) mode = 'PV surplus → hydrogen production';
  else if (t.fc > 0) mode = 'Hydrogen fuel cell covering the peak';
  else if (t.export > 0) mode = 'Exporting surplus to the grid';
  else if (t.grid <= 0) mode = 'PV covering the load directly';
  modeEl.textContent = mode;
  if (sparkNow) {
    const x = (h / 23) * 240;
    sparkNow.setAttribute('x1', x); sparkNow.setAttribute('x2', x);
  }

  // flows: each leg follows the hour's dispatch, fades in and out, and carries its
  // own speed so a 110 kW PV peak visibly outruns a 12 kW morning trickle
  const intensity = { pv: t.pv / 110, load: t.load / 95, elz: t.elz / 50, fc: t.fc / 30, grid: t.grid / 95 };
  const exporting = (t.export || 0) > 0;
  flows.forEach(fl => {
    const k = Math.min(1, Math.max(0, intensity[fl.key] || 0));
    const on = fl.key === 'load' ? t.load > 0 : k > 0.02;
    fl.target = on ? 0.22 + 0.7 * Math.min(1, k * 1.4) : 0;
    fl.rate = on ? 0.18 + 0.82 * k : 0;
    // the grid leg runs pole to bus on import and reverses when the site exports
    fl.dir = (fl.key === 'grid' && exporting) ? -1 : 1;
    fl.active = on;
    if (reduceMotion) {
      fl.mat.opacity = fl.target;
      fl.tube.visible = fl.target > 0.012;
      fl.pulse.visible = false;
    } else if (fl.target > 0.012) {
      fl.tube.visible = true;
    }
  });
}

/* ------------------------------------------------------------------ floor list + inspector */

const floorMeta = {};
FLOORS.forEach(f => {
  const ft = footOf(f);
  floorMeta[f.id] = { w: ft.w + 3, d: ft.d + 3, cx: ft.cx, cz: ft.cz, y0: f.y0, h: f.height };
});

const shortName = f => f.type === 'rooms' ? 'Guest floor' : (f.name.split('—')[1] || f.name).trim();

floorListEl.innerHTML = FLOORS.slice().reverse().map(f =>
  `<li><button data-id="${f.id}" title="${f.name}"><span class="code">${f.code}</span><span>${shortName(f)}</span><span class="kw">${f.connectedKW}</span></button></li>`
).join('');

const inspCode = document.getElementById('inspCode');
const inspName = document.getElementById('inspName');
const inspGrid = document.getElementById('inspGrid');
const inspNotes = document.getElementById('inspNotes');

const inspRooms = document.getElementById('inspRooms');
function renderCard(code, name, rows, notes, rooms) {
  inspector.hidden = false;
  inspCode.textContent = code;
  inspName.textContent = name;
  inspGrid.innerHTML = rows.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('');
  inspNotes.textContent = notes || '';
  if (rooms && rooms.length) {
    inspRooms.hidden = false;
    inspRooms.innerHTML = '<dt>Rooms on this floor</dt><dd><ul>' + rooms.map(r => `<li>${r}</li>`).join('') + '</ul></dd>';
  } else {
    inspRooms.hidden = true;
    inspRooms.innerHTML = '';
  }
}
function showSpec(d) {
  state.selected = null;
  floorListEl.querySelectorAll('button').forEach(b => b.classList.remove('on'));
  renderCard(d.tag, d.text, d.spec, d.note);
}

function showFloor(id) {
  const f = FLOORS.find(x => x.id === id);
  if (!f) return;
  state.selected = id;
  inspector.hidden = false;
  const rows = [
    ['Level', String(f.level)],
    ['Connected', f.connectedKW + ' kW'],
    ['Demand factor', f.demandFactor.toFixed(2)],
    ['Lighting', f.lighting + ' kW'],
    ['Sockets', f.sockets + ' kW'],
    ['Designer', f.designer],
    ['Status', f.status === 'done' ? 'Closed' : f.status === 'progress' ? 'In progress' : 'No update'],
    ['Boards', (f.db || []).join(' · ')]
  ];
  const rooms = planFor(f).filter(r => r.kind !== 'corridor').map(r => r.label);
  renderCard(f.code, f.name, rows, f.notes, rooms);
  floorListEl.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === id));
  openCutaway(id);
}
floorListEl.addEventListener('click', e => {
  const b = e.target.closest('button');
  if (b) showFloor(b.dataset.id);
});
document.getElementById('inspClose').onclick = () => {
  inspector.hidden = true;
  state.selected = null;
  floorListEl.querySelectorAll('button').forEach(b => b.classList.remove('on'));
};
document.getElementById('floorsToggle').onclick = e => {
  const list = floorListEl;
  const open = list.classList.toggle('open');
  e.currentTarget.setAttribute('aria-expanded', String(open));
};
document.getElementById('emsToggle').onclick = e => {
  const body = document.getElementById('emsBody');
  const open = body.style.display !== 'none';
  body.style.display = open ? 'none' : '';
  e.currentTarget.setAttribute('aria-expanded', String(!open));
};

/* ------------------------------------------------------------------ floor cutaway
   One floor at a time, opened as an isometric cutaway. Rooms, boards, load and designer
   come from the floor record in twin-data.js; only their arrangement on the plate is drawn here. */

const cutRoot = new THREE.Group();
cutRoot.visible = false;
scene.add(cutRoot);

const cutM = {
  slab: new THREE.MeshStandardMaterial({ color: 0xeae4d6, roughness: 0.78 }),
  edge: new THREE.MeshStandardMaterial({ color: 0xbfb6a4, roughness: 0.85 }),
  wall: new THREE.MeshStandardMaterial({ color: 0xf2ede2, roughness: 0.9 }),
  carpet: new THREE.MeshStandardMaterial({ color: 0xb6a893, roughness: 0.96 }),
  corridor: new THREE.MeshStandardMaterial({ color: 0x9d9384, roughness: 0.96 }),
  stone: new THREE.MeshStandardMaterial({ color: 0xdfd9cb, roughness: 0.62 }),
  tile: new THREE.MeshStandardMaterial({ color: 0xd7d4ca, roughness: 0.3 }),
  water: new THREE.MeshStandardMaterial({ color: 0x2fa8c8, roughness: 0.06, metalness: 0.25 }),
  wood: new THREE.MeshStandardMaterial({ color: 0xa9845c, roughness: 0.68 }),
  fabric: new THREE.MeshStandardMaterial({ color: 0xb3aca0, roughness: 0.96 }),
  linen: new THREE.MeshStandardMaterial({ color: 0xf4f1e9, roughness: 0.95 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x4a4e52, roughness: 0.55, metalness: 0.35 }),
  steel: new THREE.MeshStandardMaterial({ color: 0xb6bec4, roughness: 0.32, metalness: 0.72 }),
  green: new THREE.MeshStandardMaterial({ color: 0x5c7a4f, roughness: 0.9 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xbcd6e0, roughness: 0.08, metalness: 0.45, transparent: true, opacity: 0.42 }),
  panel: new THREE.MeshStandardMaterial({ color: 0x0f2b3d, roughness: 0.2, metalness: 0.7 }),
  accent: new THREE.MeshStandardMaterial({ color: 0x2f7f8f, roughness: 0.4, metalness: 0.4 })
};

const CUT_WALL_H = 1.08, CUT_WALL_T = 0.16;
const hy2 = () => CUT_WALL_H / 2 + 0.26;

const cbox = (w, h, d, mat, x, y, z, parent) => {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
};
const ccyl = (r, h, mat, x, y, z, parent, seg = 12) => {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), mat);
  m.position.set(x, y, z);
  m.castShadow = true; m.receiveShadow = true;
  parent.add(m);
  return m;
};

// rect helper: corners in plate coordinates
const R = (x0, z0, x1, z1, label, kind, extra) =>
  Object.assign({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: Math.abs(x1 - x0), d: Math.abs(z1 - z0), label, kind }, extra || {});

// tower guest floors: nine rooms along the front, corridor behind, core at the west end
function guestFloorPlan(accessible) {
  const rooms = [R(-29, -8, -21, 6, 'Core', 'core')];
  rooms.push(R(-21, -8, 29, -4.4, 'Guest corridor', 'corridor'));
  const bay = 50 / 9;
  for (let i = 0; i < 9; i++) {
    const x0 = -21 + i * bay;
    rooms.push(R(x0 + 0.1, -4.4, x0 + bay - 0.1, 6, 'Guest room ' + (i + 1), 'room',
      { index: i, accessible: accessible && i === 0 }));
  }
  return rooms;
}

const CUT_PLANS = {
  B: [
    R(-31, -19, -12, 2, 'Main substation', 'plant'),
    R(-31, 2, -12, 19, 'Generator + ATS', 'plant'),
    R(-12, -19, 6, 0, 'Laundry', 'laundry'),
    R(-12, 0, 6, 19, 'Cold stores', 'store'),
    R(6, -19, 31, -2, 'Workshops', 'workshop'),
    R(6, -2, 31, 10, 'Staff garage', 'garage'),
    R(6, 10, 31, 19, 'Fire pump room', 'plant')
  ],
  G: [
    R(-14, -6, 14, 19, 'Main lobby & atrium', 'lobby'),
    R(-31, 4, -14, 19, 'Restaurant', 'restaurant'),
    R(14, 4, 31, 19, 'Café lounge', 'cafe'),
    R(-31, -19, -2, -6, 'Administrative offices', 'office'),
    R(-2, -19, 12, -6, 'Core · lifts & stairs', 'core'),
    R(12, -19, 31, -6, 'Back of house', 'store')
  ],
  F1: [
    R(-31, -2, -6, 19, 'Restaurants', 'restaurant'),
    R(2, 2, 31, 19, 'Lounges', 'cafe'),
    R(2, -8, 31, 2, 'Bar', 'bar'),
    R(-31, -19, -6, -2, 'Service & pantry', 'kitchen'),
    R(-6, -19, 2, 19, 'Core · lifts & stairs', 'core')
  ],
  F2: [
    R(-31, 2, -8, 19, 'Business executive centre', 'office'),
    R(-8, 2, 12, 19, 'Conference halls', 'conference'),
    R(12, 2, 31, 19, 'VIP meeting rooms', 'meeting'),
    R(-31, -19, -2, -2, 'Main kitchen', 'kitchen'),
    R(-2, -19, 12, -2, 'Core · lifts & stairs', 'core'),
    R(12, -19, 31, -2, 'Service store', 'store')
  ],
  F3: [
    R(-31, 4, -8, 19, 'Health club & gym', 'gym'),
    R(-8, 0, 14, 19, 'Indoor pool', 'pool'),
    R(14, 8, 24, 19, "Children's pool", 'pool', { small: true }),
    R(14, -6, 31, 6, 'Sky bar', 'bar'),
    R(24, 8, 31, 19, 'Changing suites', 'changing'),
    R(-8, -19, 14, 0, 'Core · lifts & stairs', 'core'),
    R(-31, -19, -8, 4, 'Plant room', 'plant')
  ],
  F4: [
    R(-31, 0, -2, 19, 'HVAC air handling plant', 'plant'),
    R(2, 0, 20, 19, 'Booster pumps station', 'plant'),
    R(20, 0, 31, 19, 'Water treatment', 'plant'),
    R(-31, -19, -10, -2, 'MCC / BMS room', 'mcc'),
    R(-10, -19, 10, -2, 'Service riser', 'core'),
    R(10, -19, 31, -2, 'Store', 'store')
  ],
  R: [
    R(-29, -8, 29, 2, 'Rooftop PV array', 'pv'),
    R(-29, 2, -4, 6, 'Hydrogen production skid', 'h2'),
    R(-4, 2, 12, 6, 'Lift machine rooms', 'mcc'),
    R(12, 2, 29, 6, 'Cooling towers', 'plant')
  ]
};

function planFor(f) {
  if (f.type === 'rooms') return guestFloorPlan(f.id === 'F5');
  return CUT_PLANS[f.id] || CUT_PLANS.G;
}

function disposeTree(o) {
  o.traverse(c => { if (c.isMesh) c.geometry.dispose(); });
}

/* furniture masses, sized to read at a glance */
function furnish(g, r) {
  const { x, z, w, d } = r;
  const put = (ww, hh, dd, mat, ox, oy, oz) => cbox(ww, hh, dd, mat, x + ox, oy, z + oz, g);
  switch (r.kind) {
    case 'room': {
      const bw = 1.85, bl = 2.15;
      put(bw, 0.5, bl, cutM.linen, -w * 0.18, 0.42, d * 0.1);           // bed
      put(bw * 0.72, 0.24, 0.5, cutM.linen, -w * 0.18, 0.78, d * 0.1 - bl * 0.36);
      put(0.5, 0.5, 0.5, cutM.wood, -w * 0.18 - bw * 0.72, 0.4, d * 0.1); // nightstands
      put(0.5, 0.5, 0.5, cutM.wood, -w * 0.18 + bw * 0.72, 0.4, d * 0.1);
      put(1.3, 1.9, 0.6, cutM.wood, w * 0.32, 1.05, -d * 0.3);           // wardrobe
      put(1.7, 0.72, 0.6, cutM.wood, w * 0.28, 0.4, d * 0.34);           // desk
      put(0.55, 0.45, 0.55, cutM.fabric, w * 0.28, 0.34, d * 0.16);      // chair
      put(0.85, 0.62, 0.85, cutM.fabric, -w * 0.34, 0.4, d * 0.36);      // armchair
      // bathroom block at the entry
      const bd = 2.5;
      put(w * 0.52, CUT_WALL_H, CUT_WALL_T, cutM.wall, -w * 0.06, CUT_WALL_H / 2 + 0.14, -d / 2 + bd);
      put(CUT_WALL_T, CUT_WALL_H, bd, cutM.wall, w * 0.2, CUT_WALL_H / 2 + 0.14, -d / 2 + bd / 2);
      put(0.45, 0.42, 0.6, cutM.tile, w * 0.1, 0.36, -d / 2 + 0.5);
      put(0.9, 0.06, 0.9, cutM.tile, -w * 0.22, 0.3, -d / 2 + 0.9);
      put(0.9, 0.28, 0.4, cutM.tile, -w * 0.22, 0.5, -d / 2 + 0.4);
      put(w * 0.46, 0.04, d * 0.26, cutM.fabric, 0, 0.27, d * 0.08);      // rug
      put(1.3, 0.62, 0.08, cutM.dark, 0, 0.82, -d * 0.12);                 // television
      put(0.2, CUT_WALL_H, 0.14, cutM.wall, -w * 0.24, hy2(), -d / 2 + bd + 0.07); // bath door frame
      if (r.accessible) put(1.1, 0.42, 1.5, cutM.linen, -w * 0.02, 0.36, d * 0.28);
      break;
    }
    case 'corridor':
      for (let i = 0; i < 5; i++) put(0.7, 0.06, d * 0.7, cutM.fabric, -w * 0.36 + i * w * 0.18, 0.26, 0);
      break;
    case 'core':
      put(2.2, 2.2, 2.2, cutM.dark, -w * 0.22, 1.24, -d * 0.18);
      put(2.2, 2.2, 2.2, cutM.dark, w * 0.16, 1.24, -d * 0.18);
      for (let i = 0; i < 4; i++) put(w * 0.5, 0.18, 0.34, cutM.stone, 0, 0.3 + i * 0.3, d * 0.24);
      break;
    case 'lobby':
      put(w * 0.42, 1.0, 0.9, cutM.wood, 0, 0.62, -d * 0.28);
      put(w * 0.34, 0.1, d * 0.3, cutM.stone, 0, 0.3, d * 0.12);
      for (let i = 0; i < 3; i++) {
        put(2.0, 0.55, 0.9, cutM.fabric, -w * 0.3 + i * w * 0.3, 0.42, d * 0.3);
        put(0.8, 0.4, 0.8, cutM.fabric, -w * 0.3 + i * w * 0.3 + 1.3, 0.34, d * 0.3);
      }
      put(1.2, 1.4, 1.2, cutM.green, -w * 0.42, 0.84, -d * 0.1);
      put(1.2, 1.4, 1.2, cutM.green, w * 0.42, 0.84, -d * 0.1);
      break;
    case 'restaurant':
      for (let i = 0; i < 4; i++) {
        const ox = -w * 0.3 + (i % 2) * w * 0.28, oz = -d * 0.2 + Math.floor(i / 2) * d * 0.36;
        ccyl(0.72, 0.08, cutM.linen, x + ox, 0.76, z + oz, g, 16);
        ccyl(0.1, 0.5, cutM.dark, x + ox, 0.5, z + oz, g, 8);
        for (let k = 0; k < 3; k++) {
          const a = k * 2.1;
          put(0.44, 0.42, 0.44, cutM.fabric, ox + Math.cos(a) * 1.1, 0.36, oz + Math.sin(a) * 1.1);
        }
      }
      break;
    case 'cafe':
      put(w * 0.6, 0.55, 0.8, cutM.fabric, 0, 0.4, -d * 0.26);
      for (let i = 0; i < 3; i++) {
        ccyl(0.5, 0.07, cutM.wood, x - w * 0.26 + i * w * 0.26, 0.72, z + d * 0.18, g, 14);
        put(0.5, 0.4, 0.5, cutM.fabric, -w * 0.26 + i * w * 0.26, 0.32, z + d * 0.34);
      }
      break;
    case 'office':
      for (let i = 0; i < 4; i++) {
        const ox = -w * 0.3 + (i % 2) * w * 0.32, oz = -d * 0.22 + Math.floor(i / 2) * d * 0.4;
        put(1.6, 0.72, 0.8, cutM.wood, ox, 0.4, oz);
        put(0.5, 0.42, 0.5, cutM.fabric, ox, 0.34, oz + 0.85);
      }
      put(w * 0.8, 1.1, 0.2, cutM.glass, 0, 0.7, -d * 0.4);
      break;
    case 'conference':
      put(w * 0.6, 0.74, d * 0.28, cutM.wood, 0, 0.42, 0);
      for (let i = 0; i < 6; i++) {
        put(0.44, 0.42, 0.44, cutM.fabric, -w * 0.2 + (i % 3) * w * 0.2, 0.34, -d * 0.24);
        put(0.44, 0.42, 0.44, cutM.fabric, -w * 0.2 + (i % 3) * w * 0.2, 0.34, d * 0.24);
      }
      break;
    case 'meeting':
      put(w * 0.5, 0.74, d * 0.26, cutM.wood, 0, 0.42, 0);
      for (let i = 0; i < 4; i++) put(0.44, 0.42, 0.44, cutM.fabric, -w * 0.16 + i * w * 0.11, 0.34, d * 0.2);
      break;
    case 'kitchen':
      for (let i = 0; i < 3; i++) put(w * 0.72, 0.9, 0.9, cutM.steel, 0, 0.5, -d * 0.3 + i * d * 0.28);
      put(w * 0.3, 1.9, 0.7, cutM.steel, -w * 0.32, 1.05, d * 0.3);
      break;
    case 'gym':
      for (let i = 0; i < 4; i++) {
        put(1.1, 0.9, 2.0, cutM.dark, -w * 0.3 + i * w * 0.19, 0.5, -d * 0.05);
        put(0.5, 1.5, 0.5, cutM.steel, -w * 0.3 + i * w * 0.19, 0.8, -d * 0.05 - 1.2);
      }
      put(w * 0.5, 0.06, d * 0.4, cutM.fabric, 0, 0.26, d * 0.3);
      break;
    case 'pool':
      put(w * 0.86, 0.5, d * 0.72, cutM.tile, 0, 0.3, 0);
      put(w * 0.8, 0.1, d * 0.64, cutM.water, 0, 0.52, 0);
      for (let i = 0; i < 3; i++) put(0.7, 0.3, 1.8, cutM.linen, -w * 0.36 + i * 1.5, 0.4, d * 0.44);
      break;
    case 'bar':
      put(w * 0.62, 0.55, 0.9, cutM.wood, 0, 0.72, -d * 0.2);
      for (let i = 0; i < 4; i++) ccyl(0.24, 0.7, cutM.dark, x - w * 0.22 + i * w * 0.15, 0.35, z - d * 0.02, g, 10);
      for (let i = 0; i < 3; i++) put(1.4, 0.42, 0.6, cutM.fabric, -w * 0.26 + i * w * 0.26, 0.36, d * 0.3);
      break;
    case 'changing':
      for (let i = 0; i < 3; i++) put(w * 0.7, 1.7, 0.4, cutM.wood, 0, 0.98, -d * 0.3 + i * d * 0.3);
      break;
    case 'plant':
      for (let i = 0; i < 3; i++) {
        put(w * 0.34, 1.5, d * 0.3, cutM.steel, -w * 0.24 + i * w * 0.24, 0.86, -d * 0.1);
        ccyl(0.28, 0.9, cutM.steel, x - w * 0.24 + i * w * 0.24, 1.7, z - d * 0.1, g, 10);
      }
      put(w * 0.7, 0.5, 0.6, cutM.dark, 0, 0.4, d * 0.32);
      break;
    case 'mcc':
      for (let i = 0; i < 4; i++) put(0.7, 2.0, 0.8, cutM.dark, -w * 0.3 + i * w * 0.2, 1.14, -d * 0.16);
      for (let i = 0; i < 3; i++) put(0.7, 2.0, 0.8, cutM.dark, -w * 0.3 + i * w * 0.2, 1.14, d * 0.24);
      break;
    case 'laundry':
      for (let i = 0; i < 3; i++) put(1.0, 1.0, 1.0, cutM.steel, -w * 0.28 + i * w * 0.16, 0.64, -d * 0.2);
      for (let i = 0; i < 3; i++) put(1.0, 1.0, 1.0, cutM.steel, -w * 0.28 + i * w * 0.16, 0.64, d * 0.16);
      break;
    case 'store':
      for (let i = 0; i < 3; i++) put(w * 0.66, 1.6, 0.5, cutM.steel, 0, 0.94, -d * 0.3 + i * d * 0.28);
      break;
    case 'workshop':
      for (let i = 0; i < 2; i++) put(w * 0.3, 0.85, 0.9, cutM.wood, -w * 0.22 + i * w * 0.44, 0.56, -d * 0.24);
      put(1.2, 1.4, 1.2, cutM.dark, w * 0.34, 0.84, d * 0.28);
      break;
    case 'garage':
      for (let i = 0; i < 4; i++) {
        const ox = -w * 0.32 + i * w * 0.21;
        put(1.9, 0.7, 4.2, cutM.fabric, ox, 0.46, 0);
        put(1.7, 0.6, 2.2, cutM.glass, ox, 1.06, -0.2);
      }
      break;
    case 'pv':
      for (let i = 0; i < 5; i++) {
        const m = put(w * 0.16, 0.08, d * 0.5, cutM.panel, -w * 0.36 + i * w * 0.18, 0.75, 0);
        m.rotation.x = -0.4;
      }
      break;
    case 'h2':
      put(w * 0.3, 1.6, d * 0.5, cutM.accent, -w * 0.22, 0.94, 0);
      ccyl(0.55, 3.2, cutM.steel, x + w * 0.22, 1.7, z, g, 14).rotation.z = Math.PI / 2;
      break;
  }
}

const cutLabels = document.getElementById('cutLabels');
const cutRoomEls = [];

function buildCutaway(f) {
  while (cutRoot.children.length) { const c = cutRoot.children.pop(); disposeTree(c); }
  cutLabels.innerHTML = '';
  cutRoomEls.length = 0;

  const plan = planFor(f);
  const x0 = Math.min(...plan.map(r => r.x - r.w / 2));
  const x1 = Math.max(...plan.map(r => r.x + r.w / 2));
  const z0 = Math.min(...plan.map(r => r.z - r.d / 2));
  const z1 = Math.max(...plan.map(r => r.z + r.d / 2));
  const pw = x1 - x0 + 1.2, pd = z1 - z0 + 1.2;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

  // the cut slab, with a visible edge band so the floor reads as lifted out of the building
  cbox(pw, 0.3, pd, cutM.slab, cx, -0.02, cz, cutRoot);
  cbox(pw + 0.5, 0.55, pd + 0.5, cutM.edge, cx, -0.55, cz, cutRoot);

  plan.forEach(r => {
    const g = new THREE.Group();
    cutRoot.add(g);
    const floorMat = r.kind === 'pool' ? cutM.tile
      : r.kind === 'corridor' ? cutM.corridor
      : r.kind === 'room' ? cutM.carpet
      : r.kind === 'core' ? cutM.stone
      : r.kind === 'garage' || r.kind === 'workshop' ? cutM.tile
      : r.kind === 'plant' || r.kind === 'mcc' ? cutM.tile
      : cutM.stone;
    cbox(r.w, 0.12, r.d, floorMat, r.x, 0.2, r.z, g);
    // cut walls
    const hy = CUT_WALL_H / 2 + 0.26;
    cbox(r.w, CUT_WALL_H, CUT_WALL_T, cutM.wall, r.x, hy, r.z - r.d / 2 + CUT_WALL_T / 2, g);
    const frontMat = r.kind === 'room' ? cutM.glass : cutM.wall;
    cbox(r.w, CUT_WALL_H, CUT_WALL_T, frontMat, r.x, hy, r.z + r.d / 2 - CUT_WALL_T / 2, g);
    if (r.kind === 'room') cbox(r.w, 0.26, 0.26, cutM.slab, r.x, 0.36, r.z + r.d / 2 - 0.13, g);
    cbox(CUT_WALL_T, CUT_WALL_H, r.d, cutM.wall, r.x - r.w / 2 + CUT_WALL_T / 2, hy, r.z, g);
    cbox(CUT_WALL_T, CUT_WALL_H, r.d, cutM.wall, r.x + r.w / 2 - CUT_WALL_T / 2, hy, r.z, g);
    furnish(g, r);

    const el = document.createElement('div');
    el.className = 'cutlbl' + (r.kind === 'corridor' || r.kind === 'core' ? ' dim' : '');
    el.textContent = r.label;
    cutLabels.appendChild(el);
    cutRoomEls.push({ el, pos: new THREE.Vector3(r.x, f.y0 + 1.5, r.z) });
  });

  const catcher = new THREE.Mesh(new THREE.PlaneGeometry(420, 420), new THREE.ShadowMaterial({ opacity: 0.22 }));
  catcher.rotation.x = -Math.PI / 2;
  catcher.position.set(cx, -0.9, cz);
  catcher.receiveShadow = true;
  cutRoot.add(catcher);
  cutRoot.position.y = f.y0;
  cutRoot.visible = true;
  cutRoot.userData.box = { w: pw, d: pd, cx, cz };
  cutRoot.userData.floor = f;
}

const cutState = { open: false, id: null };

function fitCutCamera(f) {
  const b = cutRoot.userData.box;
  const vFov = camera.fov * Math.PI / 180;
  const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
  const radius = Math.hypot(b.w / 2, b.d / 2) + 1.5;
  const portrait = camera.aspect < 0.95;
  const dist = radius / Math.sin(Math.min(vFov, hFov) / 2) * (portrait ? 1.04 : 0.88);
  const dir = new THREE.Vector3(0.66, 1.02, 0.86).normalize();
  const target = new THREE.Vector3(b.cx, f.y0 + 0.8 - (portrait ? radius * 0.34 : 0), b.cz);
  return { pos: target.clone().add(dir.multiplyScalar(dist)), target };
}

function openCutaway(id) {
  const f = FLOORS.find(x => x.id === id);
  if (!f) return;
  if (cutState.id !== id) buildCutaway(f);
  cutState.open = true; cutState.id = id;
  world.visible = false;
  labelLayer.style.display = 'none';
  cutLabels.style.display = 'block';
  document.body.classList.add('cut-mode');
  document.getElementById('btnCut').classList.add('on');
  document.getElementById('btnCut').setAttribute('aria-pressed', 'true');
  const c = fitCutCamera(f);
  flyTo([c.pos.x, c.pos.y, c.pos.z], c.target, 750);
  setHour(state.hour);
  controls.minDistance = 12;
  controls.maxDistance = 900;
  controls.maxPolarAngle = Math.PI * 0.52;
}

function closeCutaway() {
  if (!cutState.open) return;
  cutState.open = false; cutState.id = null;
  cutRoot.visible = false;
  cutLabels.style.display = 'none';
  document.body.classList.remove('cut-mode');
  document.getElementById('btnCut').classList.remove('on');
  document.getElementById('btnCut').setAttribute('aria-pressed', 'false');
  world.visible = true;
  labelLayer.style.display = state.labels ? '' : 'none';
  controls.minDistance = 34;
  controls.maxDistance = 420;
  controls.maxPolarAngle = Math.PI * 0.495;
  setHour(state.hour);
  setView('overview');
}

function updateCutLabels() {
  if (!cutState.open) return;
  const w = window.innerWidth, h = window.innerHeight;
  cutRoomEls.forEach(l => {
    proj.copy(l.pos).project(camera);
    const vis = proj.z < 1 && Math.abs(proj.x) < 1.2 && Math.abs(proj.y) < 1.2;
    if (!vis) { l.el.style.display = 'none'; return; }
    l.el.style.display = '';
    l.el.style.transform = `translate(-50%,-50%) translate(${((proj.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h).toFixed(1)}px)`;
  });
}

/* ------------------------------------------------------------------ display modes */

function applyDisplay() {
  const see = state.cutaway || state.mode === 'load';
  [glassTower, glassPodium].forEach(m => {
    m.transparent = see;
    m.opacity = state.cutaway ? 0.16 : (state.mode === 'load' ? 0.4 : 1);
    m.depthWrite = !see;
    m.needsUpdate = true;
  });
  plates.forEach(p => { p.visible = state.cutaway; });
  loadOverlays.forEach(o => { o.visible = state.mode === 'load'; });
  labelLayer.style.display = state.labels ? '' : 'none';
  document.getElementById('btnLabels').classList.toggle('on', state.labels);
  document.getElementById('btnLabels').setAttribute('aria-pressed', String(state.labels));
  const bl = document.getElementById('btnLoad');
  if (bl) { bl.classList.toggle('on', state.mode === 'load'); bl.setAttribute('aria-pressed', String(state.mode === 'load')); }
}

const btnLoadEl = document.getElementById('btnLoad');
if (btnLoadEl) btnLoadEl.onclick = () => { state.mode = state.mode === 'load' ? 'real' : 'load'; applyDisplay(); };
document.getElementById('btnLabels').onclick = () => { state.labels = !state.labels; applyDisplay(); };
document.getElementById('btnCut').onclick = () => {
  if (cutState.open) closeCutaway();
  else showFloor(state.selected || 'G');
};

/* ------------------------------------------------------------------ camera */

const VIEWS = {
  overview: { pos: [110, 104, 146], target: [4, 30, 0] },
  facade: { pos: [-64, 12, 104], target: [-12, 32, 0] },
  roof: { pos: [-40, 98, 58], target: [-6, 66, 2] },
  plant: { pos: [86, 15, 26], target: [50, 3, -2] }
};

let tween = null;
function flyTo(pos, target, dur = 850) {
  tween = {
    t0: performance.now(), dur,
    fromPos: camera.position.clone(),
    toPos: pos ? new THREE.Vector3(...pos) : camera.position.clone(),
    fromT: controls.target.clone(),
    toT: target.clone()
  };
}
function setView(name, instant) {
  const v = VIEWS[name];
  if (!v) return;
  document.querySelectorAll('#views button').forEach(b => b.classList.toggle('on', b.dataset.view === name));
  if (instant) {
    camera.position.set(...v.pos);
    controls.target.set(...v.target);
    controls.update();
  } else {
    flyTo(v.pos, new THREE.Vector3(...v.target));
  }
}
/* five-stop guided tour: each stop is a camera view plus the hour that makes it
   tell the truth, and a one-line caption built only from the project figures */
const TOUR = [
  { name: 'Overview', view: 'overview', hour: 13, cap: '17 storeys · 117 rooms · 833.9 kVA maximum demand' },
  { name: 'Facade', view: 'facade', hour: 15, cap: 'Podium and tower · 20 levels' },
  { name: 'Roof & PV', view: 'roof', hour: 12, cap: '145 kWp rooftop array · 110 kW at 12:00' },
  { name: 'H₂ plant', view: 'plant', hour: 12, cap: 'Electrolyser 44 kW at 12:00 · hydrogen buffer filling' },
  { name: 'Evening', view: 'overview', hour: 19, cap: '19:00 · grid import 91 kW of a 92 kW load' }
];
let tourIdx = 0;
const tourDots = document.getElementById('tourDots');
const tourCapEl = document.getElementById('tourCap');
if (tourDots) {
  tourDots.innerHTML = TOUR.map((st, i) => `<button role="tab" aria-label="${st.name}" data-i="${i}"></button>`).join('');
  tourDots.querySelectorAll('button').forEach(b => { b.onclick = () => goTour(Number(b.dataset.i)); });
}
function goTour(i) {
  tourIdx = (i + TOUR.length) % TOUR.length;
  const st = TOUR[tourIdx];
  if (cutState.open) closeCutaway();
  setHour(st.hour);
  setView(st.view);
  if (tourDots) tourDots.querySelectorAll('button').forEach((b, k) => {
    b.classList.toggle('on', k === tourIdx);
    b.setAttribute('aria-selected', String(k === tourIdx));
  });
  if (tourCapEl) tourCapEl.innerHTML = `<b>${tourIdx + 1}/${TOUR.length}</b>${st.name} · ${st.cap}`;
}
const tourPrevEl = document.getElementById('tourPrev');
const tourNextEl = document.getElementById('tourNext');
if (tourPrevEl) tourPrevEl.onclick = () => goTour(tourIdx - 1);
if (tourNextEl) tourNextEl.onclick = () => goTour(tourIdx + 1);
addEventListener('keydown', e => {
  if (e.target && /input|textarea/i.test(e.target.tagName)) return;
  if (e.key === 'ArrowRight') goTour(tourIdx + 1);
  else if (e.key === 'ArrowLeft') goTour(tourIdx - 1);
});
document.getElementById('btnReset').onclick = () => {
  inspector.hidden = true;
  state.selected = null;
  floorListEl.querySelectorAll('button').forEach(b => b.classList.remove('on'));
  if (cutState.open) closeCutaway();
  else setView('overview');
};
document.getElementById('time').addEventListener('input', e => setHour(Number(e.target.value)));

/* ------------------------------------------------------------------ pointer */

const ray = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let down = null, hoverPending = false;

function floorAt(clientX, clientY) {
  if (cutState.open) return null;
  pointer.x = (clientX / window.innerWidth) * 2 - 1;
  pointer.y = -(clientY / window.innerHeight) * 2 + 1;
  ray.setFromCamera(pointer, camera);
  const hit = ray.intersectObjects(pickables, false)[0];
  return hit ? hit.object.userData.floorId : null;
}

canvas.addEventListener('pointerdown', e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
canvas.addEventListener('pointerup', e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 800;
  down = null;
  if (moved < 8 && quick) {
    const id = floorAt(e.clientX, e.clientY);
    if (id) showFloor(id);
  }
});
canvas.addEventListener('pointermove', e => {
  if (hoverPending) return;
  hoverPending = true;
  requestAnimationFrame(() => {
    hoverPending = false;
    const id = floorAt(e.clientX, e.clientY);
    state.hover = id;
    if (id) {
      const m = floorMeta[id];
      hoverBox.position.set(m.cx, m.y0 + m.h / 2, m.cz);
      hoverBox.scale.set(m.w, m.h, m.d);
      hoverBox.visible = true;
      canvas.style.cursor = 'pointer';
    } else {
      hoverBox.visible = false;
      canvas.style.cursor = 'grab';
    }
  });
});
canvas.addEventListener('pointerleave', () => { hoverBox.visible = false; });

/* ------------------------------------------------------------------ labels in screen space */

const proj = new THREE.Vector3();

/* leader layer: one line and one anchor dot per label, drawn from the object to the pill */
const leaderLayer = document.getElementById('leaders');
const SVGNS = 'http://www.w3.org/2000/svg';
const leaderLines = labels.map(() => {
  const ln = document.createElementNS(SVGNS, 'line');
  const dot = document.createElementNS(SVGNS, 'circle');
  dot.setAttribute('r', '2');
  leaderLayer.appendChild(ln); leaderLayer.appendChild(dot);
  return { ln, dot };
});

const rectsHit = (a, b) => !(a.x2 < b.x1 || b.x2 < a.x1 || a.y2 < b.y1 || b.y2 < a.y1);

/* the HUD panels are obstacles too: a label must not land on the floor list or the EMS card */
function hudBoxes() {
  const out = [];
  document.querySelectorAll('.hud, .dock').forEach(el => {
    if (!el.offsetParent && el.style.display === 'none') return;
    const r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return;
    out.push({ x1: r.left - 5, y1: r.top - 5, x2: r.right + 5, y2: r.bottom + 5 });
  });
  return out;
}

function updateLabels() {
  if (!state.labels) {
    labels.forEach(l => { l.el.style.display = 'none'; });
    leaderLines.forEach(o => { o.ln.style.display = 'none'; o.dot.style.display = 'none'; });
    return;
  }
  const w = window.innerWidth, h = window.innerHeight;
  const obstacles = hudBoxes();
  const placed = [];
  const live = [];

  labels.forEach((l, i) => {
    proj.copy(l.pos).project(camera);
    const onScreen = proj.z < 1 && proj.x > -1.15 && proj.x < 1.15 && proj.y > -1.15 && proj.y < 1.15;
    if (!onScreen) {
      l.el.style.display = 'none';
      leaderLines[i].ln.style.display = 'none';
      leaderLines[i].dot.style.display = 'none';
      return;
    }
    l.el.style.display = '';
    const ax = (proj.x * 0.5 + 0.5) * w;
    const ay = (-proj.y * 0.5 + 0.5) * h;
    const lw = l.el.offsetWidth || 120, lh = l.el.offsetHeight || 20;
    live.push({ l, i, ax, ay, lw, lh,
      opacity: THREE.MathUtils.clamp(1.35 - camera.position.distanceTo(l.pos) / 320, 0.25, 1) });
  });

  // priority is the definition order: the PV roof and the plant come before the utility tags
  live.forEach(it => {
    const make = (x, y) => ({ x1: x - it.lw / 2, y1: y - it.lh / 2, x2: x + it.lw / 2, y2: y + it.lh / 2 });
    // sit the pill just above its object so the equipment itself stays visible,
    // then resolve collisions downward
    let cx = Math.min(Math.max(it.ax, it.lw / 2 + 8), w - it.lw / 2 - 8);
    let cy = Math.min(Math.max(it.ay - (it.lh / 2 + 18), it.lh / 2 + 8), h - it.lh / 2 - 8);
    let box = make(cx, cy);
    const blocked = r => obstacles.some(o => rectsHit(r, o)) || placed.some(p => rectsHit(r, p));
    let guard = 0;
    while (blocked(box) && guard++ < 24) {
      cy += Math.max(11, it.lh * 0.7);
      if (cy > h - it.lh / 2 - 8) { cy = it.ay - (it.lh / 2 + 18); cx = Math.min(Math.max(cx, it.lw / 2 + 8), w - it.lw / 2 - 8); break; }
      box = make(cx, cy);
    }
    placed.push(box);
    it.l.el.style.transform = `translate(-50%,-50%) translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px)`;
    it.l.el.style.opacity = String(it.opacity);

    // leader line from the object to the nearest edge of the pill
    const ex = Math.min(Math.max(it.ax, box.x1), box.x2);
    const ey = Math.min(Math.max(it.ay, box.y1), box.y2);
    const { ln, dot } = leaderLines[it.i];
    if (Math.hypot(ex - it.ax, ey - it.ay) > 7) {
      ln.style.display = '';
      ln.setAttribute('x1', it.ax.toFixed(1)); ln.setAttribute('y1', it.ay.toFixed(1));
      ln.setAttribute('x2', ex.toFixed(1)); ln.setAttribute('y2', ey.toFixed(1));
      ln.style.opacity = String(it.opacity * 0.85);
      dot.style.display = '';
      dot.setAttribute('cx', it.ax.toFixed(1)); dot.setAttribute('cy', it.ay.toFixed(1));
      dot.style.opacity = String(it.opacity * 0.9);
    } else {
      ln.style.display = 'none'; dot.style.display = 'none';
    }
  });
}

/* ------------------------------------------------------------------ resize + loop */

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  camera.aspect = w / h;
  // keep the whole tower in frame on tall phone screens
  camera.fov = w / h < 0.85 ? 54 : 36;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 760 ? 1.6 : 2));
  if (cutState.open) {
    const f = FLOORS.find(x => x.id === cutState.id);
    if (f) { const c = fitCutCamera(f); tween = null; camera.position.copy(c.pos); controls.target.copy(c.target); }
  }
}
window.addEventListener('resize', resize);

let last = performance.now();
let firstFrame = true;
renderer.setAnimationLoop(() => {
  if (paused) return;
  const now = performance.now();
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (tween) {
    const k = Math.min(1, (performance.now() - tween.t0) / tween.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(tween.fromPos, tween.toPos, e);
    controls.target.lerpVectors(tween.fromT, tween.toT, e);
    if (k >= 1) tween = null;
  }
  controls.update();
  updateTraffic(dt);
  if (!reduceMotion) {
    flows.forEach(fl => {
      fl.mat.opacity += (fl.target - fl.mat.opacity) * Math.min(1, dt * 7);
      if (fl.tube.visible) {
        const v = (0.4 + 1.9 * fl.rate);
        fl.tex.offset.x -= dt * fl.speed * v * fl.dir;
        fl.pulseT = (fl.pulseT + dt * 0.16 * v * fl.dir + 1) % 1;
        fl.pulse.position.copy(fl.curve.getPointAt(fl.pulseT));
        fl.pulse.material.opacity = fl.mat.opacity * 0.85;
        fl.pulse.visible = true;
        if (fl.mat.opacity < 0.012) { fl.tube.visible = false; fl.pulse.visible = false; }
      } else if (fl.pulse.visible) {
        fl.pulse.visible = false;
      }
    });
  }
  updateLabels();
  updateCutLabels();
  renderer.render(scene, camera);
  if (firstFrame) {
    firstFrame = false;
    document.getElementById('loading').classList.add('done');
  }
});

/* ------------------------------------------------------------------ start */

resize();
if (small()) {
  state.labels = false;
  document.getElementById('emsBody').style.display = 'none';
  document.getElementById('emsToggle').setAttribute('aria-expanded', 'false');
}
setHour(13);
setView('overview', true);
if (!reduceMotion) {
  const ov = VIEWS.overview;
  const ovT = new THREE.Vector3(...ov.target);
  const ovP = new THREE.Vector3(...ov.pos);
  camera.position.copy(ovT).add(ovP.clone().sub(ovT).multiplyScalar(1.32));
  controls.target.copy(ovT);
  controls.update();
  flyTo(ov.pos, ovT.clone(), 1200);
}
applyDisplay();
controls.update();

/* ------------------------------------------------------------------ hero embed */

const heroMode = new URLSearchParams(location.search).get('hero') === '1';
if (heroMode) {
  // the twin is the landing hero: no panels, no dock, just the building turning slowly
  document.body.classList.add('hero');
  state.labels = false;
  applyDisplay();
  // no orbit controls at all in the hero: wheel and touch belong to the page
  controls.enabled = false;
  controls.enableZoom = false;
  controls.enableRotate = false;
  controls.enablePan = false;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.16;
  setHour(11);
} else {
  goTour(0);
}
addEventListener('message', e => {
  const d = e.data;
  if (!d || typeof d !== 'object') return;
  if (d.sgb === 'pause') paused = true;
  else if (d.sgb === 'resume') paused = false;
});
