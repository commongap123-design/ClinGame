import {
  WebGLRenderer, Scene, PerspectiveCamera, Color, Fog, HemisphereLight, DirectionalLight, PointLight, Group, Mesh,
  InstancedMesh, BoxGeometry, PlaneGeometry, MeshLambertMaterial, MeshBasicMaterial, CanvasTexture, NearestFilter,
  SRGBColorSpace, Object3D, Vector3, Points, PointsMaterial, BufferGeometry, Float32BufferAttribute, AdditiveBlending,
} from 'three';
import { DEPARTMENTS } from './data/departments.js';
import { drawIcon, lookOf, shade } from './sprites.js';

const BOX = new BoxGeometry(1, 1, 1);
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Коробка: [x, y, z, ширина, высота, глубина, цвет], y — нижняя грань.
function boxes(list, { glow = false, mirror = false } = {}) {
  const mat = glow ? new MeshBasicMaterial() : new MeshLambertMaterial();
  const m = new InstancedMesh(BOX, mat, list.length), o = new Object3D(), c = new Color();
  list.forEach(([x, y, z, w, h, d, col], i) => {
    o.position.set(x, (y + h / 2) * (mirror ? -1 : 1), z);
    o.scale.set(w, h, d);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, c.set(col));
  });
  m.frustumCulled = false;
  return m;
}

function glowTexture() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return new CanvasTexture(cv);
}
function halo(tex, color, x, y, z, w, h, opacity = .5) {
  const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map: tex, color, transparent: true, opacity, blending: AdditiveBlending, depthWrite: false }));
  m.position.set(x, y, z);
  return m;
}

// ——— Улица: больница на заснеженном квартале ———
function buildOutside(tex) {
  const root = new Group(), s = [], l = [];
  const wall = '#46529f', trim = '#8791d8', roof = '#343c80', win = '#ffe58a';
  s.push([0, -1, 0, 30, 1, 22, '#cfd3f7'], [0, -1.6, 0, 30, .6, 22, '#5a4a9c'], [0, 0, 7.6, 30, .06, 4.2, '#4a4585'], [0, 0, 3.7, 3.4, .1, 3.8, '#a9afe8']);
  for (let x = -13; x <= 13; x += 3.2) l.push([x, .06, 7.6, 1.5, .02, .18, '#f2eaff']);
  s.push([0, 0, 0, 7, 6.6, 4, wall], [-5.4, 0, -.3, 4, 5, 3.4, wall], [5.4, 0, -.3, 4, 5, 3.4, wall]);
  s.push([0, 6.6, 0, 7.6, .4, 4.6, roof], [-5.5, 5, -.3, 4.4, .4, 4, roof], [5.5, 5, -.3, 4.4, .4, 4, roof]);
  s.push([0, 7, 0, 7.2, .14, 4.2, '#e9ebff'], [-5.5, 5.4, -.3, 4, .14, 3.6, '#e9ebff'], [5.5, 5.4, -.3, 4, .14, 3.6, '#e9ebff']);
  s.push([0, 3.3, 2.05, 7.1, .2, .2, trim], [-5.4, 2.6, 1.45, 4.1, .16, .2, trim], [5.4, 2.6, 1.45, 4.1, .16, .2, trim]);
  const w = (x, y, z, ww = 1.1, hh = 1.2, on = true) => {
    s.push([x, y - .15, z - .02, ww + .3, hh + .3, .1, '#2a2f6b'], [x, y - .24, z + .06, ww + .4, .14, .24, trim]);
    (on ? l : s).push([x, y, z + .04, ww, hh, .08, on ? win : '#5d68b8']);
    s.push([x, y, z + .1, .09, hh, .04, '#2a2f6b'], [x, y + hh / 2 - .04, z + .1, ww, .09, .04, '#2a2f6b']);
  };
  [-2.2, 0, 2.2].forEach((x) => w(x, 4.3, 2.02));
  w(-2.6, 1.3, 2.02); w(2.6, 1.3, 2.02);
  for (const k of [-1, 1]) { w(k * 6.2, 3.1, 1.42); w(k * 4.6, 3.1, 1.42, 1.1, 1.2, k > 0); w(k * 6.2, .9, 1.42, 1.1, 1.2, k < 0); w(k * 4.6, .9, 1.42); }
  // Вход: козырёк, колонны, светлый тамбур
  s.push([0, 2.75, 2.9, 3.5, .35, 1.9, trim], [0, 3.1, 2.9, 3.2, .12, 1.7, '#e9ebff'], [-1.5, 0, 3.6, .3, 2.8, .3, trim], [1.5, 0, 3.6, .3, 2.8, .3, trim]);
  l.push([0, .1, 2.01, 2, 2.4, .06, '#fff1b8']);
  // Крест на крыше
  s.push([-1.1, 7, 0, .2, .7, .2, trim], [1.1, 7, 0, .2, .7, .2, trim]);
  l.push([0, 7.6, 0, 3, 3, .5, '#ffffff'], [0, 8.1, .27, .74, 2, .1, '#ff3d57'], [0, 8.73, .27, 2, .74, .1, '#ff3d57']);
  const tree = (x, z, k = 1) => s.push([x, 0, z, .4 * k, 1 * k, .4 * k, '#6b4a5c'], [x, .9 * k, z, 1.9 * k, .9 * k, 1.9 * k, '#2f7d6b'], [x, 1.8 * k, z, 1.4 * k, .8 * k, 1.4 * k, '#399478'], [x, 2.6 * k, z, .8 * k, .6 * k, .8 * k, '#4bb08c'], [x, 3.2 * k, z, .82 * k, .12, .82 * k, '#fff']);
  tree(-9.4, 1.6, 1.25); tree(-11.8, -1.5, 1.6); tree(9.6, .8, 1.35); tree(12.2, -2, 1.7); tree(-3.8, -4.4, 1.5); tree(-12.4, 3.8, .8);
  for (const x of [-3.4, -2.7, 3.1]) s.push([x, 0, 4.3, .8, .55, .8, '#2f7d6b'], [x, .55, 4.3, .6, .12, .6, '#fff']);
  for (const x of [-8, 8]) { s.push([x, 0, 5, .16, 3.4, .16, '#2a2f6b']); l.push([x, 3.4, 5, .5, .4, .5, '#ffe9a3']); root.add(halo(tex, '#ffd27a', x, 3.6, 5.3, 4, 4, .7)); }
  root.add(boxes(s), boxes(l, { glow: true }), halo(tex, '#ffb3c0', 0, 9.1, .6, 9, 9, .55), halo(tex, '#ffdf8a', 0, 1.4, 4, 6, 5, .6));

  const doors = [-1, 1].map((k) => {
    const d = new Group();
    d.add(boxes([[0, 0, 0, .98, 2.4, .1, '#2f3777'], [k * -.32, .8, .06, .08, .7, .08, '#fff']]), boxes([[0, 1.05, .03, .62, 1.05, .1, win]], { glow: true }));
    d.position.set(k * .5, .1, 2.14);
    root.add(d);
    return d;
  });

  // Скорая
  const van = new Group();
  const vb = [[.4, .5, 0, 3.4, 1.9, 1.8, '#f7f7ff'], [-1.8, .5, 0, 1, 1.2, 1.8, '#f7f7ff'], [0, .8, 0, 4.62, .3, 1.84, '#ff4d64'], [-1.72, 1.35, 0, .7, .4, 1.86, '#6cb7ff'], [-.7, 1.45, .02, .8, .6, 1.84, '#6cb7ff']];
  for (const x of [-1.4, 1.3]) for (const z of [-.8, .8]) vb.push([x, .02, z, .8, .8, .4, '#1f1b3d'], [x, .22, z * 1.13, .4, .4, .24, '#b8bdf0']);
  const cross = [[1.1, 1.35, .93, .22, .74, .04, '#ff3d57'], [1.1, 1.61, .93, .74, .22, .04, '#ff3d57'], [-2.32, .9, .6, .06, .24, .3, '#fff3b0'], [-2.32, .9, -.6, .06, .24, .3, '#fff3b0']];
  const lampA = boxes([[-.5, 2.4, 0, .7, .3, .8, '#ff3d57']], { glow: true }), lampB = boxes([[.3, 2.4, 0, .7, .3, .8, '#4f8dff']], { glow: true });
  van.add(boxes(vb), boxes(cross, { glow: true }), lampA, lampB);
  van.position.set(5.2, .05, 7.4);
  root.add(van);

  const flakes = new BufferGeometry(), p = [];
  for (let i = 0; i < 420; i++) p.push((Math.random() - .5) * 40, Math.random() * 20, (Math.random() - .5) * 26 + 3);
  flakes.setAttribute('position', new Float32BufferAttribute(p, 3));
  const snow = new Points(flakes, new PointsMaterial({ color: '#fff', size: .13, transparent: true, opacity: .85 }));
  root.add(snow);
  const m = [], cell = .5; // пиксельный полумесяц
  ['..##...', '.##....', '##.....', '##.....', '###...#', '.#####.', '..###..'].forEach((r, y) => [...r].forEach((ch, x) => ch === '#' && m.push([x * cell - (innerWidth < 900 ? -4 : 13), (innerWidth < 900 ? 19.5 : 14.5) - y * cell, -13, cell, cell, .1, '#ffeeb0'])));
  root.add(boxes(m, { glow: true }));
  return { root, doors, van, snow, lampA, lampB };
}

// ——— Человечек ———
function person(look) {
  const g = new Group(), dark = shade(look.skin, .82);
  const head = [[0, 0, 0, 1.16, 1.1, 1, look.skin], [0, .28, .53, .24, .2, .1, dark], [0, .12, .51, .34, .07, .04, shade(look.skin, .55)]];
  for (const k of [-1, 1]) head.push([k * .29, .46, .5, .3, .3, .04, '#2a1c3f'], [k * .29 + .07, .6, .53, .11, .11, .02, '#fff'], [k * .61, .4, 0, .08, .24, .24, dark]);
  if (look.bald) head.push([-.6, .5, -.15, .1, .4, .7, look.hair], [.6, .5, -.15, .1, .4, .7, look.hair], [0, .4, -.52, 1.16, .5, .1, look.hair]);
  else head.push([0, .98, -.03, 1.3, .28, 1.14, look.hair], [0, .84, .5, 1.18, .2, .12, look.hair], [0, look.long ? -.5 : .4, -.52, 1.28, look.long ? 1.5 : .6, .16, look.hair]);
  if (look.long) for (const k of [-1, 1]) head.push([k * .63, -.35, -.2, .16, 1.4, .6, look.hair]);
  if (look.fever) head.push([0, .76, .49, 1.18, .12, .1, '#ff6a6a'], [-.42, .24, .49, .24, .14, .06, '#ff8a80'], [.42, .24, .49, .24, .14, .06, '#ff8a80'], [.5, .5, .53, .1, .22, .06, '#7fdcff']);
  if (look.beard) head.push([0, -.05, .1, 1.22, .22, .86, look.hair], [0, -.08, .5, .9, .16, .14, look.hair]);
  if (look.glasses) for (const k of [-1, 1]) head.push([k * .29, .8, .54, .42, .05, .05, '#1c1733'], [k * .29, .4, .54, .42, .05, .05, '#1c1733']);
  const body = [[0, .85, 0, 1.24, 1.08, .66, look.shirt], [0, 1.72, .32, .24, .22, .06, '#fff'], [.4, 1.35, .33, .26, .24, .04, shade(look.shirt, .75)], [0, 1.93, 0, .5, .12, .44, dark]];
  for (const k of [-1, 1]) body.push([k * .3, .16, 0, .46, .72, .5, '#2a2452'], [k * .3, 0, .06, .5, .18, .66, '#f4f2ff']);
  const arm = [[0, -.72, 0, .32, .76, .46, look.shirt], [0, -.98, 0, .3, .28, .42, look.skin]];
  const parts = { heads: [], arms: [] };
  for (const mirror of [false, true]) {
    const k = mirror ? -1 : 1, half = new Group();
    const h = boxes(head, { mirror });
    h.position.y = k * 2.03;
    parts.heads.push(h);
    half.add(boxes(body, { mirror }), h);
    for (const side of [-1, 1]) {
      const a = boxes(arm, { mirror });
      a.position.set(side * .79, k * 1.88, 0);
      a.userData = { side, k };
      parts.arms.push(a);
      half.add(a);
    }
    g.add(half);
  }
  g.userData = parts;
  return g;
}

// ——— Коридор приёмного ———
function sign({ name, color, icon }) {
  const cv = document.createElement('canvas');
  cv.width = 320; cv.height = 150;
  const g = cv.getContext('2d');
  g.fillStyle = '#17123a'; g.fillRect(0, 0, 320, 150);
  g.strokeStyle = color; g.lineWidth = 12; g.strokeRect(6, 6, 308, 138);
  g.fillStyle = color; drawIcon(g, icon, 160, 54, 6);
  g.fillStyle = '#fff'; g.textAlign = 'center';
  g.font = `700 ${name.length > 12 ? 48 : 56}px Handjet, sans-serif`;
  g.fillText(name, 160, 124);
  const t = new CanvasTexture(cv);
  t.colorSpace = SRGBColorSpace; t.magFilter = NearestFilter;
  return t;
}
function buildCorridor(tex) {
  const root = new Group(), s = [], l = [];
  const L = 34, z0 = -L / 2 + 8;
  for (const k of [-1, 1]) {
    s.push([k * 5.2, 0, z0, .3, 7.4, L, '#5f63c9'], [k * 5.02, 0, z0, .12, 1.7, L, '#454aa8'], [k * 4.98, 1.7, z0, .2, .16, L, '#9aa0f0']);
    for (let z = 2; z > -24; z -= 6.5) {
      s.push([k * 5, 0, z, .16, 4, 2.2, '#2f3383'], [k * 4.94, 0, z, .16, 3.8, 1.9, '#7f86e2']);
      l.push([k * 4.86, 1.7, z, .06, 1.6, .8, '#ffe58a']);
    }
    for (const z of [-1.3, -7.8]) for (let i = 0; i < 2; i++) {
      const zz = z + i * 1.3 - .6;
      s.push([k * 4.1, .8, zz, 1.3, .22, 1.1, '#ff8a4a'], [k * 4.7, 1, zz, .2, 1.3, 1.1, '#f0733a'], [k * 4.1, 0, zz, .16, .8, .8, '#b8bdf0']);
    }
  }
  s.push([0, 7.4, z0, 10.6, .3, L, '#4a4fb5'], [0, 0, -25, 10.6, 7.4, .3, '#3b3f96'], [0, 1.5, -24.8, 3.4, 3.4, .1, '#20235f'], [0, 1.5, -24.7, .14, 3.4, .1, '#6a70d0'], [0, 3.1, -24.7, 3.4, .14, .1, '#6a70d0']);
  l.push([.9, 3.8, -24.65, .4, .4, .05, '#fff3c4']);
  for (let z = 2; z > -24; z -= 5) { l.push([0, 7.3, z, 3.2, .12, 2, '#f4f0ff']); root.add(halo(tex, '#b9b4ff', 0, 7, z, 8, 3.4, .5)); }
  s.push([-4.2, 0, 1.2, .8, .8, .8, '#d9dcff'], [-4.2, .8, 1.2, 1.1, .8, 1.1, '#2f7d6b'], [-4.2, 1.6, 1.2, .8, .8, .8, '#399478'], [-4.2, 2.4, 1.2, .45, .6, .45, '#4bb08c']);
  for (const mirror of [false, true]) root.add(boxes(s, { mirror }), boxes(l, { mirror, glow: true }));
  // Полупрозрачная плитка поверх зеркальной копии даёт отражение
  const cv = document.createElement('canvas'); cv.width = 10; cv.height = 34;
  const g = cv.getContext('2d');
  for (let y = 0; y < 34; y++) for (let x = 0; x < 10; x++) { g.fillStyle = ((x >> 1) + (y >> 1)) % 2 ? '#6a6ee0' : '#4347a8'; g.fillRect(x, y, 1, 1); }
  const ft = new CanvasTexture(cv); ft.magFilter = NearestFilter; ft.colorSpace = SRGBColorSpace;
  const floor = new Mesh(new PlaneGeometry(10.4, L), new MeshLambertMaterial({ map: ft, transparent: true, opacity: .8 }));
  floor.rotation.x = -Math.PI / 2; floor.position.z = z0;
  root.add(floor);
  const signs = new Group();
  root.add(signs);
  return { root, signs, tex };
}
function hangSigns(corridor, ids) {
  corridor.signs.clear();
  ids.forEach((id, i) => {
    const row = i >> 1, x = (i % 2 ? 1 : -1) * 1.75, y = 6.1 - row * 1.15, z = -4 - row * 1.4, d = DEPARTMENTS[id];
    const m = new Mesh(new PlaneGeometry(3.2, 1.5), new MeshBasicMaterial({ map: sign(d) }));
    m.position.set(x, y, z);
    corridor.signs.add(m, halo(corridor.tex, d.color, x, y, z - .1, 6, 3.6, .6),
      boxes([[x - 1.2, y + .7, z, .07, 7.4 - y, .07, '#d9dcff'], [x + 1.2, y + .7, z, .07, 7.4 - y, .07, '#d9dcff']], { glow: true }));
  });
}

const ease = (t) => (t < .5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);
const NIL = { home() {}, start(_, done) { done(); }, patient() {}, react() {}, queue() {} };

export function createScene(canvas) {
  let renderer;
  try { renderer = new WebGLRenderer({ canvas, antialias: true }); } catch { canvas.remove(); return NIL; }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new Scene(), cam = new PerspectiveCamera(38, 1, .1, 120), tex = glowTexture();
  scene.add(new HemisphereLight('#d6ccff', '#6a4aa8', 2.1));
  const sun = new DirectionalLight('#fff0dc', 1.9);
  sun.position.set(5, 9, 12);
  const door = new PointLight('#ffcf6a', 40, 12);
  door.position.set(0, 2, 5);
  scene.add(sun, door);
  const out = buildOutside(tex), hall = buildCorridor(tex);
  scene.add(out.root, hall.root);

  let view = 'home', enter = null, hero = null, others = [], shake = 0, hop = 0, last = 0, raf = 0;
  const from = new Vector3(), look = new Vector3();
  const wide = () => innerWidth >= 900;

  function resize() {
    const w = innerWidth, h = innerHeight;
    renderer.setSize(w, h, false);
    cam.aspect = w / h;
    cam.fov = wide() ? 34 : 46;
    // Сдвигаем центр кадра туда, где нет панели
    const [dx, dy] = view === 'home' ? (wide() ? [-w * .2, 0] : [0, Math.max(0, (h - 640) * .22)]) : (wide() ? [230, 0] : [0, 0]);
    cam.setViewOffset(w, h, dx, dy, w, h);
    cam.updateProjectionMatrix();
    wake();
  }
  function setView(v) {
    view = v;
    out.root.visible = door.visible = v === 'home';
    hall.root.visible = v !== 'home';
    const sky = new Color(v === 'home' ? '#4a2a7c' : '#4a4fb5');
    scene.background = sky;
    scene.fog = new Fog(sky, v === 'home' ? 34 : 16, v === 'home' ? 75 : 40);
    resize();
  }

  function frame(now) {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000), t = calm.matches ? 0 : now / 1000;
    last = now;
    if (view === 'home') {
      const far = wide() ? 31 : Math.min(48, 25 / Math.min(1, cam.aspect * 1.45));
      from.set(Math.sin(t * .18) * 3.4, 8.5, far); look.set(0, 4.2, 0);
      const e = enter ? ease(Math.min(1, (enter.t += dt) / 1.25)) : 0;
      from.lerp(new Vector3(0, 1.5, 3.2), e); look.lerp(new Vector3(0, 1.5, 0), e);
      out.doors.forEach((d, i) => { d.position.x = (i ? 1 : -1) * (.5 + Math.min(1, e * 1.6) * .92); });
      const blink = Math.floor(t * 3) % 2;
      out.lampA.material.color.setScalar(blink ? 1 : .35); out.lampB.material.color.setScalar(blink ? .35 : 1);
      const p = out.snow.geometry.attributes.position;
      if (t) for (let i = 0; i < p.count; i++) { p.setY(i, p.getY(i) < 0 ? 20 : p.getY(i) - dt * (1 + (i % 5) * .25)); }
      p.needsUpdate = true;
      cam.position.copy(from); cam.lookAt(look);
      if (enter && enter.t >= 1.25) { const { done } = enter; enter = null; setView('hall'); done(); }
    } else {
      cam.position.set(Math.sin(t * .3) * .25, 3.3, 14.5); cam.lookAt(0, 3, 0);
      const walk = (p, slow) => {
        const d = p.userData.goal, v = p.position, gone = v.distanceTo(d);
        if (gone > .02) v.lerp(d, 1 - Math.exp(-dt * slow));
        const moving = gone > .25;
        p.userData.heads.forEach((h, i) => { h.position.y = (i ? -1 : 1) * (2.03 + Math.sin(t * 2.4 + v.x) * .02); });
        p.userData.arms.forEach((a) => { a.rotation.x = moving ? Math.sin(t * 11) * .6 * a.userData.side * a.userData.k : 0; });
      };
      if (hero) {
        walk(hero, 7);
        shake = Math.max(0, shake - dt); hop = Math.max(0, hop - dt * 2);
        hero.rotation.y = shake ? Math.sin(shake * 40) * .25 * shake : 0;
        const y = Math.sin(hop * Math.PI) * .7;
        hero.children[0].position.y = y; hero.children[1].position.y = -y;
      }
      others.forEach((p) => walk(p, 3));
    }
    renderer.render(scene, cam);
    // На телефоне игровая панель закрывает сцену целиком — не тратим батарею
    if (!document.hidden && (view === 'home' || wide())) wake();
  }
  function wake() { if (!raf) raf = requestAnimationFrame(frame); }
  const dispose = (p) => { p.removeFromParent(); p.traverse((o) => { o.material?.dispose(); o.dispose?.(); }); };

  addEventListener('resize', resize);
  document.addEventListener('visibilitychange', wake);
  setView('home');

  return {
    home() { enter = null; setView('home'); },
    start(ids, done) {
      hangSigns(hall, ids);
      if (calm.matches) { setView('hall'); done(); } else enter = { t: 0, done };
    },
    patient(c) {
      if (hero) dispose(hero);
      hero = person(lookOf(c));
      hero.position.set(0, 0, -6);
      hero.userData.goal = new Vector3(0, 0, 3.2);
      hall.root.add(hero);
      wake();
    },
    react(ok) { if (calm.matches) return; if (ok) hop = 1; else shake = .6; },
    queue(list) {
      const keep = new Map(others.map((p) => [p.userData.id, p]));
      others = list.map((c, i) => {
        const p = keep.get(c.id) ?? person(lookOf(c));
        keep.delete(c.id);
        p.userData.id = c.id;
        p.userData.goal = new Vector3((i % 2 ? 1 : -1) * (2.1 + (i >> 1) * .3), 0, .2 - (i >> 1) * 2.1);
        if (!p.parent) { p.position.set(p.userData.goal.x, 0, -16); hall.root.add(p); }
        return p;
      });
      keep.forEach(dispose);
    },
  };
}
