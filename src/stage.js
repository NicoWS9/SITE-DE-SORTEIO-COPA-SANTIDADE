// Cena 3D: gramado à noite, globo com bolas (física própria) e a bola que abre.
import * as THREE from 'three';
import { tween, ease } from './clock.js';

const R = 2; // raio do globo
const CENTER = new THREE.Vector3(0, 3.05, 0);
const NECK = 0.62;
const NIGHT = 0x071331;
const WAYS = ['#15307e', '#d3222f', '#f0a41c', '#12924c'];
const FOV = 34;
const TAN = Math.tan((FOV * Math.PI) / 360);

/* ---------- textura da bola: icosaedro truncado de verdade ---------- */

function ballMaps() {
  const p = (1 + Math.sqrt(5)) / 2, q = 1 / p;
  const faces = [];
  const add = (x, y, z, d) => { const l = Math.hypot(x, y, z) * d; faces.push([x / l, y / l, z / l]); };
  for (const a of [-1, 1]) for (const b of [-p, p]) { add(0, a, b, 2.32744); add(a, b, 0, 2.32744); add(b, 0, a, 2.32744); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) for (const c of [-1, 1]) add(a, b, c, 2.26728);
  for (const a of [-q, q]) for (const b of [-p, p]) { add(0, b, a, 2.26728); add(b, a, 0, 2.26728); add(a, 0, b, 2.26728); }

  const W = 1024, H = 512;
  const colors = WAYS.map(() => new ImageData(W, H));
  const bump = new ImageData(W, H);
  const rgb = WAYS.map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
  for (let j = 0; j < H; j++) {
    const th = ((j + 0.5) / H) * Math.PI, st = Math.sin(th), y = Math.cos(th);
    for (let i = 0; i < W; i++) {
      const ph = ((i + 0.5) / W) * Math.PI * 2, x = -Math.cos(ph) * st, z = Math.sin(ph) * st;
      let a = -9, b = -9, id = 0;
      for (let f = 0; f < 32; f++) {
        const n = faces[f], d = x * n[0] + y * n[1] + z * n[2];
        if (d > a) { b = a; a = d; id = f; } else if (d > b) b = d;
      }
      const edge = a - b, o = (j * W + i) * 4;
      const seam = Math.min(1, Math.max(0, (edge - 0.0025) / 0.004));
      const puff = Math.min(1, edge / 0.04);
      const h = 255 * Math.sqrt(1 - (1 - puff) ** 2);
      bump.data.set([h, h, h, 255], o);
      for (let w = 0; w < WAYS.length; w++) {
        const c = id < 12 ? rgb[w] : [246, 248, 252];
        const s = 0.22 + 0.78 * seam;
        colors[w].data.set([c[0] * s, c[1] * s, c[2] * s, 255], o);
      }
    }
  }
  const tex = (img, srgb) => {
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    c.getContext('2d').putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = THREE.RepeatWrapping; t.anisotropy = 4;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };
  return { colors: colors.map((c) => tex(c, true)), bump: tex(bump) };
}

/* ---------- reflexos: refletores de estádio ---------- */

function environment(renderer) {
  const s = new THREE.Scene();
  s.background = new THREE.Color(0x0a1a48);
  const panel = (color, k, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m);
  };
  panel('#ffffff', 14, 5, 2, -6, 7, 6);
  panel('#fff3d6', 12, 4, 2, 7, 6, 5);
  panel('#4f8bff', 9, 2, 8, -10, 1, -3);
  panel('#ffb84a', 5, 2, 7, 10, 0, -4);
  panel('#ffffff', 3, 12, 1, 0, 10, -4);
  panel('#12843f', 0.9, 24, 24, 0, -7, 0);
  const g = new THREE.PMREMGenerator(renderer);
  const t = g.fromScene(s, 0.02).texture;
  g.dispose();
  return t;
}

const canvasTex = (w, h, draw) => {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};

export function createStage(canvas, { calm, onHit }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  let dpr = Math.min(devicePixelRatio || 1, 2);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(NIGHT);
  scene.fog = new THREE.FogExp2(NIGHT, 0.034);
  scene.environment = environment(renderer);
  scene.environmentIntensity = 0.75;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 120);

  /* luzes */
  const key = new THREE.DirectionalLight(0xfff6e2, 2.4);
  key.position.set(4, 11, 6); key.target.position.copy(CENTER);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 24 });
  key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
  const rim = new THREE.DirectionalLight(0x4b86ff, 2.6);
  rim.position.set(-7, 5, -7);
  scene.add(key, key.target, rim);

  /* gramado */
  const grass = canvasTex(1024, 1024, (c, w) => {
    for (let i = 0; i < 20; i++) { c.fillStyle = i % 2 ? '#0f6b39' : '#0b5a30'; c.fillRect((i * w) / 20, 0, w / 20 + 1, w); }
    for (let i = 0; i < 26000; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.10)' : 'rgba(190,255,170,.06)'; c.fillRect(Math.random() * w, Math.random() * w, 1, 4); }
    c.strokeStyle = 'rgba(240,248,255,.85)'; c.lineWidth = 4;
    c.beginPath(); c.arc(w / 2, w / 2, w * 0.105, 0, 7); c.stroke();
    c.beginPath(); c.moveTo(0, w / 2); c.lineTo(w, w / 2); c.stroke();
  });
  grass.anisotropy = 8;
  const ground = new THREE.Mesh(new THREE.CircleGeometry(24, 64), new THREE.MeshStandardMaterial({ map: grass, roughness: 1, envMapIntensity: 0.3 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true;
  scene.add(ground);

  /* arquibancada: luzinhas do público */
  const N = 1500, cp = new Float32Array(N * 3), cc = new Float32Array(N * 3), cs = new Float32Array(N);
  const tint = ['#7cc4ff', '#ffffff', '#f0c04a', '#2f6bff', '#ff6b6e'].map((c) => new THREE.Color(c));
  for (let i = 0; i < N; i++) {
    const a = Math.PI * (1 + Math.random()), tier = Math.floor(Math.random() * 15), rad = 24 + tier * 0.9;
    cp.set([Math.cos(a) * rad * 1.35, 0.9 + tier * 0.6 + Math.random() * 0.2, Math.sin(a) * rad], i * 3);
    tint[Math.floor(Math.random() ** 1.6 * tint.length)].toArray(cc, i * 3);
    cs[i] = Math.random();
  }
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.BufferAttribute(cp, 3));
  cg.setAttribute('tint', new THREE.BufferAttribute(cc, 3));
  cg.setAttribute('seed', new THREE.BufferAttribute(cs, 1));
  const crowd = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { t: { value: 0 }, px: { value: 1 }, hype: { value: 0 } },
    vertexShader: `attribute vec3 tint; attribute float seed; uniform float t, px, hype; varying vec3 c; varying float a;
      void main(){ c = tint; vec3 p = position; p.y += hype * .35 * abs(sin(t*7. + seed*40.));
      float w = sin(t*(.6+seed*1.8) + seed*90.); a = .16 + .34*pow(max(w,0.),6.) + hype*.5*seed;
      vec4 m = modelViewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m; gl_PointSize = px*(5.+9.*seed)*26./-m.z; }`,
    fragmentShader: `varying vec3 c; varying float a; void main(){ float d = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(c, a*smoothstep(1.,.2,d)); }`,
  });
  scene.add(new THREE.Points(cg, crowd));

  /* feixes dos refletores */
  const beamMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { k: { value: 1 } },
    vertexShader: `varying float h; varying vec3 n, v; void main(){ h = uv.y; vec4 m = modelViewMatrix*vec4(position,1.); n = normalMatrix*normal; v = -m.xyz; gl_Position = projectionMatrix*m; }`,
    fragmentShader: `uniform float k; varying float h; varying vec3 n, v; void main(){ float f = abs(dot(normalize(n),normalize(v))); gl_FragColor = vec4(vec3(.55,.75,1.), k*.2*pow(f,2.2)*pow(h,1.7)); }`,
  });
  const flare = canvasTex(128, 128, (c) => {
    const g = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.15, 'rgba(220,235,255,.7)'); g.addColorStop(0.45, 'rgba(110,160,255,.16)'); g.addColorStop(1, 'rgba(60,110,255,0)');
    c.fillStyle = g; c.fillRect(0, 0, 128, 128);
  });
  const beams = [-13, -8.5, 8.5, 13].map((x, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, 11.5, -14);
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 3.4, 22, 40, 1, true), beamMat);
    cone.position.y = -11; pivot.add(cone);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: flare, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
    s.scale.setScalar(4.5); pivot.add(s);
    scene.add(pivot);
    return { pivot, base: -x * 0.045, i };
  });

  /* máquina */
  const gold = new THREE.MeshStandardMaterial({ color: 0xe9ae35, metalness: 1, roughness: 0.22 });
  const navy = new THREE.MeshPhysicalMaterial({ color: 0x14307c, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.12 });
  const machine = new THREE.Group();
  scene.add(machine);
  const part = (geo, mat, y) => { const m = new THREE.Mesh(geo, mat); m.position.y = y; m.castShadow = m.receiveShadow = true; machine.add(m); return m; };
  const lathe = (pts) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 72);
  part(lathe([[0, 0], [1.75, 0], [1.75, 0.16], [1.6, 0.26], [0.9, 0.42], [0.62, 0.7], [0.66, 1.0], [1.05, 1.24], [1.12, 1.36], [0, 1.2]]), navy, 0);
  const ring = (r, t, y) => { const m = part(new THREE.TorusGeometry(r, t, 18, 96), gold, y); m.rotation.x = Math.PI / 2; return m; };
  ring(1.72, 0.055, 0.17); ring(0.64, 0.05, 0.86); ring(1.13, 0.075, 1.38);
  const topY = CENTER.y + Math.sqrt(R * R - NECK * NECK);
  ring(NECK + 0.02, 0.07, topY); ring(NECK, 0.045, topY + 0.3);
  part(new THREE.CylinderGeometry(NECK, NECK, 0.3, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x9fc6ff, transparent: true, opacity: 0.22, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }), topY + 0.15).castShadow = false;

  /* vidro: brilho de borda + reflexos somados */
  const cut = Math.asin(NECK / R);
  const glassGeo = new THREE.SphereGeometry(R + 0.03, 72, 48, 0, Math.PI * 2, cut, Math.PI - cut);
  const fres = (side, k) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side, uniforms: { k: { value: k } },
    vertexShader: `varying vec3 n, v; void main(){ vec4 m = modelViewMatrix*vec4(position,1.); n = normalMatrix*normal; v = -m.xyz; gl_Position = projectionMatrix*m; }`,
    fragmentShader: `uniform float k; varying vec3 n, v; void main(){ float f = 1.-abs(dot(normalize(n),normalize(v))); gl_FragColor = vec4(mix(vec3(.2,.45,1.),vec3(.8,.93,1.),pow(f,5.)), k*(.05+pow(f,2.8)*.85)); }`,
  });
  const back = new THREE.Mesh(glassGeo, fres(THREE.BackSide, 0.35));
  const front = new THREE.Mesh(glassGeo, fres(THREE.FrontSide, 0.8));
  const shine = new THREE.Mesh(glassGeo, new THREE.MeshStandardMaterial({ color: 0, roughness: 0.04, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, envMapIntensity: 1.1 }));
  [back, front, shine].forEach((m, i) => { m.position.copy(CENTER); m.renderOrder = i; scene.add(m); });

  /* anel com as cinco estrelas do logo */
  const orbit = new THREE.Group();
  const tilt = new THREE.Group();
  tilt.position.copy(CENTER); tilt.rotation.set(0.2, 0, -0.2); tilt.add(orbit); scene.add(tilt);
  const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.42, 0.026, 12, 160), gold);
  hoop.rotation.x = Math.PI / 2; orbit.add(hoop);
  const shape = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * Math.PI) / 5 + Math.PI / 2, r = i % 2 ? 0.105 : 0.25;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r);
  }
  const starGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.035, bevelSegments: 3 });
  starGeo.center();
  const starMat = new THREE.MeshStandardMaterial({ color: 0xffbe3a, metalness: 0.35, roughness: 0.3, emissive: 0xff9d14, emissiveIntensity: 0.45 });
  const stars = Array.from({ length: 5 }, (_, i) => {
    const s = new THREE.Mesh(starGeo, starMat), a = (i / 5) * Math.PI * 2;
    s.position.set(Math.cos(a) * 2.42, 0, Math.sin(a) * 2.42); s.castShadow = true;
    orbit.add(s); return s;
  });

  /* ---------- bolas ---------- */
  const maps = ballMaps();
  const ballGeo = new THREE.SphereGeometry(1, 40, 28);
  const ballMats = maps.colors.map((map) => new THREE.MeshPhysicalMaterial({ map, bumpMap: maps.bump, bumpScale: 2.2, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.18 }));
  const balls = [];
  let targetR = 0.5, mix = 0, seq = 0, lastHit = 0, now = 0;
  const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion();
  const rnd = (k) => (Math.random() - 0.5) * 2 * k;

  function setBalls(count, total) {
    targetR = Math.min(0.5, R * Math.cbrt(0.27 / total));
    while (balls.length > count) scene.remove(balls.pop().mesh);
    const missing = count - balls.length;
    for (let i = 0; i < missing; i++) {
      const way = seq++ % WAYS.length;
      const mesh = new THREE.Mesh(ballGeo, ballMats[way]);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.quaternion.random(); scene.add(mesh);
      const a = i * 2.4;
      const p = missing === 1 ? new THREE.Vector3(rnd(0.1), R - targetR - 0.1, rnd(0.1))
        : new THREE.Vector3(Math.cos(a) * 0.9 * Math.sqrt(i / missing), -0.9 + (i / missing) * 2, Math.sin(a) * 0.9 * Math.sqrt(i / missing));
      balls.push({ mesh, way, p, v: new THREE.Vector3(0, -1, 0), w: new THREE.Vector3(rnd(3), rnd(3), rnd(3)), r: targetR * 0.3, fixed: false });
    }
  }

  function step(dt) {
    for (const b of balls) {
      b.r += (targetR - b.r) * Math.min(1, dt * 6);
      if (b.fixed) continue;
      b.v.y -= 9.8 * dt;
      if (mix > 0.01) {
        const h = Math.hypot(b.p.x, b.p.z);
        b.v.y += mix * 46 * Math.max(0, 1 - h / 1.5) * dt;
        b.v.x += mix * (-b.p.z * 7 + rnd(34)) * dt;
        b.v.z += mix * (b.p.x * 7 + rnd(34)) * dt;
        b.v.y += mix * rnd(34) * dt;
      }
      b.v.multiplyScalar(1 - 0.35 * dt);
      const sp = b.v.length();
      if (sp > 9) b.v.multiplyScalar(9 / sp);
      b.p.addScaledVector(b.v, dt);
    }
    for (let it = 0; it < 3; it++) {
      for (let i = 0; i < balls.length; i++) for (let j = i + 1; j < balls.length; j++) {
        const a = balls[i], b = balls[j], min = a.r + b.r;
        v1.subVectors(b.p, a.p);
        const d2 = v1.lengthSq();
        if (d2 >= min * min || d2 < 1e-8) continue;
        const d = Math.sqrt(d2), wa = a.fixed ? 0 : 1, wb = b.fixed ? 0 : 1;
        if (!(wa + wb)) continue;
        v1.divideScalar(d);
        const push = ((min - d) * 0.8) / (wa + wb);
        a.p.addScaledVector(v1, -push * wa); b.p.addScaledVector(v1, push * wb);
        const rel = v2.subVectors(b.v, a.v).dot(v1);
        if (rel < 0) {
          const imp = (-rel * (rel < -0.5 ? 1.55 : 1)) / (wa + wb);
          a.v.addScaledVector(v1, -imp * wa); b.v.addScaledVector(v1, imp * wb);
          hit(-rel);
        }
      }
      for (const b of balls) {
        if (b.fixed) continue;
        const d = b.p.length(), lim = R - b.r;
        if (d <= lim) continue;
        v1.copy(b.p).divideScalar(d);
        b.p.copy(v1).multiplyScalar(lim);
        const vn = b.v.dot(v1);
        if (vn > 0) { b.v.addScaledVector(v1, -vn * (vn > 0.5 ? 1.5 : 1)); hit(vn); }
        b.v.multiplyScalar(1 - 0.5 * dt);
        b.w.lerp(v2.crossVectors(b.v, v1).divideScalar(b.r), 0.12);
      }
    }
    for (const b of balls) {
      const a = b.w.length() * dt;
      if (a > 1e-4) b.mesh.quaternion.premultiply(q1.setFromAxisAngle(v1.copy(b.w).normalize(), a));
      b.w.multiplyScalar(1 - (mix > 0.01 ? 0.3 : 1.6) * dt);
    }
  }
  function hit(v) {
    if (v > 1.6 && now - lastHit > 0.045) { lastHit = now; onHit(Math.min(1, v / 8)); }
  }

  const setMix = (to, ms = 500) => { const from = mix; return tween(ms, (k) => { mix = from + (to - from) * k; }); };

  /** Uma bola é soprada para fora pelo gargalo. */
  async function eject(fast = false) {
    const free = balls.filter((b) => !b.fixed);
    if (!free.length) return null;
    const b = free.reduce((m, x) => (x.p.y - Math.hypot(x.p.x, x.p.z) * 0.6 > m.p.y - Math.hypot(m.p.x, m.p.z) * 0.6 ? x : m));
    b.fixed = true; b.v.set(0, 0, 0);
    const p0 = b.p.clone(), p1 = new THREE.Vector3(0, R - b.r - 0.15, 0), p2 = new THREE.Vector3(0, R + 1, 0);
    await tween(fast ? 130 : 420, (k) => b.p.lerpVectors(p0, p1, ease.io(k)));
    await tween(fast ? 90 : 260, (k) => b.p.lerpVectors(p1, p2, ease.out(k)));
    return b;
  }
  function take(b) {
    const i = balls.indexOf(b);
    if (i >= 0) balls.splice(i, 1);
    scene.remove(b.mesh);
  }
  function project(b) {
    v1.copy(b.mesh.position).project(camera);
    const wpp = (2 * camera.position.distanceTo(b.mesh.position) * TAN) / innerHeight;
    return { x: ((v1.x + 1) / 2) * innerWidth, y: ((1 - v1.y) / 2) * innerHeight, r: b.mesh.scale.x / wpp, way: b.way };
  }

  /* ---------- bola em destaque, que abre ---------- */
  const half = (top) => {
    const g = new THREE.SphereGeometry(1, 72, 32, 0, Math.PI * 2, top ? 0 : Math.PI / 2, Math.PI / 2);
    const uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) / 2 + (top ? 0.5 : 0));
    return g;
  };
  const hero = new THREE.Group();
  const inner = new THREE.MeshStandardMaterial({ color: 0xf0b63c, emissive: 0xffa81f, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.35, side: THREE.BackSide });
  const halves = [true, false].map((top) => {
    const g = new THREE.Group(), out = new THREE.Mesh(half(top), ballMats[0]), ins = new THREE.Mesh(half(top), inner), lip = new THREE.Mesh(new THREE.TorusGeometry(0.975, 0.022, 10, 90), gold);
    ins.scale.setScalar(0.95); lip.rotation.x = Math.PI / 2; lip.scale.setScalar(0.985);
    g.add(out, ins, lip); hero.add(g);
    return { g, out };
  });
  const core = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvasTex(256, 256, (c) => {
    const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,250,225,1)'); g.addColorStop(0.2, 'rgba(255,214,110,.75)'); g.addColorStop(0.55, 'rgba(255,160,40,.16)'); g.addColorStop(1, 'rgba(255,140,20,0)');
    c.fillStyle = g; c.fillRect(0, 0, 256, 256);
  }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, opacity: 0 }));
  hero.add(core);
  hero.visible = false; scene.add(hero);

  const rays = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: canvasTex(1024, 1024, (c, w) => {
    c.translate(w / 2, w / 2);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, w / 2);
    g.addColorStop(0, 'rgba(255,225,140,.9)'); g.addColorStop(0.4, 'rgba(255,185,70,.3)'); g.addColorStop(1, 'rgba(255,160,40,0)');
    c.fillStyle = g; c.filter = 'blur(5px)';
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * Math.PI * 2 + rnd(0.08), s = 0.03 + Math.random() * 0.07;
      c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, w / 2, a - s, a + s); c.fill();
    }
  }), transparent: true, opacity: 0, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
  rays.renderOrder = 6;
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshBasicMaterial({ color: 0x030a20, transparent: true, opacity: 0, depthWrite: false, fog: false, toneMapped: false }));
  veil.renderOrder = 5; core.renderOrder = 7;
  veil.visible = rays.visible = false;
  camera.add(veil, rays); scene.add(camera);
  veil.position.z = -6.2; rays.position.z = -5.8;

  const HD = 4.2; // distância da câmera até a bola em destaque
  const heroState = { wobble: 0, pulse: 0, scale: 1, open: 0 };
  let heroSize = 0.6;
  const home = new THREE.Vector3(), upright = new THREE.Quaternion();
  let flying = false;

  function placeHero() {
    const { open, wobble, pulse, scale } = heroState;
    if (!flying) {
      hero.position.copy(home.set(0, 0, -HD).applyMatrix4(camera.matrixWorld));
      hero.quaternion.copy(camera.quaternion).multiply(q1.setFromEuler(new THREE.Euler(0.16, 0.5 + Math.sin(now * 0.8) * 0.12, wobble)));
      hero.scale.setScalar(heroSize * scale * (1 + pulse * 0.1));
    }
    halves[0].g.position.set(0, open * 1.3, 0); halves[0].g.rotation.set(-open * 0.35, 0, open * 0.16);
    halves[1].g.position.set(0, -open * 1.3, 0); halves[1].g.rotation.set(open * 0.22, 0, -open * 0.1);
    core.scale.setScalar(1.6 + open * 4.5);
  }
  async function heroIn(b, ms) {
    const from = b.mesh.position.clone(), s0 = b.mesh.scale.x, qa = b.mesh.quaternion.clone();
    take(b);
    Object.assign(heroState, { wobble: 0, pulse: 0, scale: 1, open: 0 });
    halves.forEach((h) => { h.out.material = ballMats[b.way]; });
    core.material.opacity = 0;
    hero.visible = veil.visible = rays.visible = flying = true;
    const spin = new THREE.Vector3(1, 0.35, 0).normalize();
    const mid = new THREE.Vector3(), end = new THREE.Vector3();
    await tween(ms, (k) => {
      const e = ease.io(k);
      end.set(0, 0, -HD).applyMatrix4(camera.matrixWorld);
      mid.copy(from).lerp(end, 0.35); mid.y += 0.7;
      hero.position.copy(from).multiplyScalar((1 - e) ** 2).addScaledVector(mid, 2 * e * (1 - e)).addScaledVector(end, e * e);
      hero.scale.setScalar(s0 + (heroSize - s0) * e);
      upright.copy(camera.quaternion).multiply(q1.setFromEuler(new THREE.Euler(0.16, 0.5, 0)));
      hero.quaternion.copy(qa).slerp(upright, e).premultiply(q1.setFromAxisAngle(spin, (1 - e) * Math.PI * 4));
      veil.material.opacity = e * 0.74;
    });
    flying = false;
  }
  const crack = (to, ms) => {
    const a = heroState.open, g = core.material.opacity;
    return tween(ms, (k) => { heroState.open = a + (to - a) * ease.out(k); core.material.opacity = Math.max(g, Math.min(1, heroState.open * 9)); });
  };
  const beat = (n) => tween(620, (k) => {
    heroState.pulse = Math.max(Math.sin(Math.min(1, k * 3.2) * Math.PI), 0.7 * Math.sin(Math.min(1, Math.max(0, k * 3.2 - 1)) * Math.PI)) * (0.6 + n * 0.25);
    heroState.wobble = Math.sin(k * Math.PI * 6) * (1 - k) * 0.05 * (n + 1);
  });
  const burst = (ms) => {
    const a = heroState.open;
    return tween(ms, (k) => {
      heroState.open = a + (1 - a) * ease.back(k);
      rays.material.opacity = ease.out(k) * 0.85;
      core.material.opacity = 1 - k * 0.45;
    });
  };
  async function heroOut(ms) {
    const ro = rays.material.opacity, co = core.material.opacity, vo = veil.material.opacity;
    await tween(ms, (k) => {
      heroState.open = 1 + ease.in(k) * 1.6; heroState.scale = 1 - ease.in(k) * 0.85;
      rays.material.opacity = ro * (1 - k); core.material.opacity = co * (1 - k); veil.material.opacity = vo * (1 - k);
    });
    hero.visible = veil.visible = rays.visible = false;
  }

  const dim = (to, ms) => {
    const a = key.intensity, b = scene.environmentIntensity, c = beamMat.uniforms.k.value;
    return tween(ms, (k) => {
      key.intensity = a + ((to ? 0.9 : 2.4) - a) * k;
      scene.environmentIntensity = b + ((to ? 0.42 : 0.75) - b) * k;
      beamMat.uniforms.k.value = c + ((to ? 2 : 1) - c) * k;
    });
  };
  const cheer = (ms) => tween(ms, (k) => { crowd.uniforms.hype.value = Math.min(1, k * 8) * (1 - k); });

  /* ---------- enquadramento ---------- */
  const view = { x: 0, y: 0, w: 0, h: 0 };
  let W = 0, H = 0, shakeT = 0;
  function frame(rect, dt) {
    if (W !== innerWidth || H !== innerHeight) {
      W = innerWidth; H = innerHeight;
      renderer.setPixelRatio(dpr); renderer.setSize(W, H, false);
      crowd.uniforms.px.value = (dpr * H) / 900;
      view.w = 0;
    }
    const k = view.w ? 1 - Math.exp(-dt * 5) : 1;
    view.x += (rect.left + rect.width / 2 - view.x) * k; view.y += (rect.top + rect.height / 2 - view.y) * k;
    view.w += (rect.width - view.w) * k; view.h += (rect.height - view.h) * k;
    camera.aspect = W / H;
    camera.setViewOffset(W, H, W / 2 - view.x, H / 2 - view.y, W, H);
    const wpp = Math.max(8.3 / view.h, 5.9 / view.w);
    const dist = (wpp * H) / (2 * TAN);
    scene.fog.density = 0.45 / dist;
    shakeT += dt * (1 + mix * 14);
    const sh = calm ? 0 : mix * 0.018, sway = calm ? 0 : Math.sin(now * 0.22) * 0.07;
    camera.position.set(Math.sin(sway) * dist + Math.sin(shakeT * 2.1) * sh, 2.5 + dist * 0.08 + Math.cos(shakeT * 1.7) * sh, Math.cos(sway) * dist);
    camera.lookAt(0, 2.5, 0);
    camera.updateMatrixWorld();
    heroSize = Math.min(view.h * 0.25, view.w * 0.3) * ((2 * HD * TAN) / H);
    rays.scale.setScalar(Math.max(view.w, view.h) * 1.25 * ((2 * 5.8 * TAN) / H));
  }

  let acc = 0, slow = 0, frames = 0;
  function update(dt, rect, real) {
    now += dt;
    // Máquina fraca: baixa a resolução em vez de travar.
    frames++;
    slow = slow * 0.95 + real * 0.05;
    if (frames > 90 && slow > 1 / 38 && dpr > 0.7) { dpr = Math.max(0.7, dpr * 0.8); W = 0; frames = 0; }
    acc = Math.min(acc + dt, 0.25);
    while (acc > 1 / 120) { step(1 / 120); acc -= 1 / 120; }
    for (const b of balls) { b.mesh.position.copy(CENTER).add(b.p); b.mesh.scale.setScalar(b.r); }
    orbit.rotation.y += dt * (0.25 + mix * 3.2);
    stars.forEach((s, i) => { s.rotation.y = -orbit.rotation.y + Math.sin(now * 1.3 + i) * 0.7 + now * mix; });
    beams.forEach((b) => { b.pivot.rotation.z = b.base + (calm ? 0 : Math.sin(now * (0.35 + mix * 0.5) + b.i * 1.7) * (0.07 + mix * 0.1)); });
    crowd.uniforms.t.value = now;
    rays.rotation.z += dt * 0.12;
    frame(rect, real);
    if (hero.visible) placeHero();
    renderer.render(scene, camera);
  }

  return { setBalls, setMix, eject, take, project, heroIn, crack, beat, burst, heroOut, dim, cheer, update, sprites: () => sprites(maps) };
}

/** Quadros de uma bola girando, para voar por cima da interface. */
function sprites(maps) {
  const S = 128, F = 24;
  const r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1); r.setSize(S, S);
  r.toneMapping = THREE.ACESFilmicToneMapping;
  const s = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1.02, 1.02, 1.02, -1.02, 0.1, 10);
  s.environment = environment(r);
  cam.position.z = 4;
  const l = new THREE.DirectionalLight(0xfff6e2, 2.4);
  l.position.set(3, 6, 5); s.add(l);
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 40, 28), null);
  s.add(m);
  const axis = new THREE.Vector3(1, 0.5, 0.2).normalize();
  const sheets = maps.colors.map((c) => {
    const map = c.clone();
    m.material = new THREE.MeshPhysicalMaterial({ map, roughness: 0.36, clearcoat: 0.7, clearcoatRoughness: 0.18 });
    const sheet = document.createElement('canvas');
    sheet.width = S * F; sheet.height = S;
    for (let i = 0; i < F; i++) {
      m.quaternion.setFromAxisAngle(axis, (i / F) * Math.PI * 2);
      r.render(s, cam);
      sheet.getContext('2d').drawImage(r.domElement, i * S, 0);
    }
    m.material.dispose(); map.dispose();
    return sheet;
  });
  r.dispose(); r.forceContextLoss();
  return { sheets, size: S, frames: F };
}
