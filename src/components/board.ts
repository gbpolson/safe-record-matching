/**
 * A telephone switchboard. Every record is a jack and every link is a cord, so
 * a wrong match is a cord in the wrong hole. A lookup that failed is a cord
 * left hanging, and a lit lamp is somebody waiting for a person.
 *
 * It is drawn from the demo's real data: undo a link and its cord is gone.
 *
 * It moves for under five seconds and then holds still, so it needs no pause
 * button (WCAG 2.2.2), and not at all for anyone who asked for less motion.
 * The same numbers are on the page as text, and the page works without this.
 */

import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { findings, linkOf, standing } from '@/lib/matching';
import type { State } from '@/lib/types';

export type Tip = { x: number; y: number; text: string } | null;
export type Board = { show: (s: State) => void; stop: () => void };

const COLS = 25, ROWS = 8, STEP = 1.1, BANK = 5.7, INTRO = 3400;
const WIDE = COLS * STEP + 5, HIGH = 2 * BANK + ROWS * STEP + 2.6, RIGHT = 1.15;
const BLUE = '#2f55ff', RED = '#ff2f1c', GREY = '#9097ab', LIT = '#ffffff';
const LAMP = { linked: '#3d5dff', wrong: RED, review: LIT, waiting: GREY, none: '#3a3d4a' };
const WORDS = { linked: 'Linked', wrong: 'Linked to the wrong business', review: 'Needs a person', waiting: 'Waiting on a lookup', none: 'No match' };

/** The same "random" every time, so the board does not change between visits. */
function random(seed: number) {
  return () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
}
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

function rounded(w: number, h: number, r: number) {
  const s = new T.Shape(), x = w / 2, y = h / 2;
  s.moveTo(-x + r, -y).lineTo(x - r, -y).quadraticCurveTo(x, -y, x, -y + r).lineTo(x, y - r).quadraticCurveTo(x, y, x - r, y);
  s.lineTo(-x + r, y).quadraticCurveTo(-x, y, -x, y - r).lineTo(-x, -y + r).quadraticCurveTo(-x, -y, -x + r, -y);
  return s;
}

export function startBoard(box: HTMLElement, tip: (t: Tip) => void): Board {
  const gl = new T.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
  gl.setPixelRatio(Math.min(devicePixelRatio, 2));
  gl.shadowMap.enabled = true;
  gl.shadowMap.type = T.PCFSoftShadowMap;
  gl.domElement.setAttribute('aria-hidden', 'true');
  box.append(gl.domElement);
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const rnd = random(41), order = Array.from({ length: COLS * ROWS }, (_, v) => ({ v, r: rnd() })).sort((a, b) => a.r - b.r).map((x) => x.v);
  const sway = order.map(() => [rnd() - 0.5, rnd(), rnd()]);
  const at = (n: number, bank: 0 | 1) => {
    const hole = order[n % order.length];
    return new T.Vector3(((hole % COLS) - (COLS - 1) / 2) * STEP + RIGHT, ((ROWS - 1) / 2 - Math.floor(hole / COLS)) * STEP + (bank ? -BANK : BANK), 0);
  };

  const scene = new T.Scene(), camera = new T.PerspectiveCamera(26, 1, 1, 200), grow = { value: 0 };
  const sun = new T.DirectionalLight('#ffffff', 2.6);
  sun.position.set(-14, 20, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 5;
  sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22, near: 1, far: 80 });
  scene.add(new T.HemisphereLight('#ffffff', '#8c8fa6', 1.5), sun);

  // ---- the board itself, which never changes ----
  const back = new T.Mesh(new T.ExtrudeGeometry(rounded(WIDE + 1.3, HIGH + 1.3, 1.5), { depth: 1.5, bevelEnabled: true, bevelSize: 0.16, bevelThickness: 0.16, bevelSegments: 3, curveSegments: 10 }), new T.MeshStandardMaterial({ color: '#31343f', roughness: 0.55, metalness: 0.25 }));
  back.position.z = -1.95;
  const face = new T.Mesh(new T.ExtrudeGeometry(rounded(WIDE, HIGH, 1), { depth: 0.3, bevelEnabled: false, curveSegments: 10 }), new T.MeshStandardMaterial({ color: '#1a1c24', roughness: 0.8 }));
  face.position.z = -0.3;
  back.castShadow = face.receiveShadow = true;
  scene.add(back, face);
  for (const [x, y] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const screw = new T.Mesh(new T.CylinderGeometry(0.24, 0.24, 0.12, 20).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ color: '#c9ccd6', metalness: 0.5, roughness: 0.35 }));
    screw.position.set(x * (WIDE / 2 - 0.65), y * (HIGH / 2 - 0.65), 0.05);
    scene.add(screw);
  }
  const font = getComputedStyle(box).fontFamily;
  ['System A', 'System B'].forEach((text, bank) => {
    const c = document.createElement('canvas'), g = c.getContext('2d')!;
    c.width = 1024; c.height = 128;
    g.fillStyle = LIT; g.fillRect(0, 0, 1024, 128);
    g.fillStyle = '#16171d'; g.font = `800 84px ${font}`; g.textBaseline = 'middle'; g.textAlign = 'center'; g.fillText(text, 512, 70);
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.SRGBColorSpace; map.anisotropy = 8;
    const plate = new T.Mesh(new T.PlaneGeometry(ROWS * STEP, (ROWS * STEP) / 8), new T.MeshBasicMaterial({ map }));
    // Up the side, where no cord hangs in front of it.
    plate.rotation.z = Math.PI / 2;
    plate.position.set(-WIDE / 2 + 1.75, bank ? -BANK : BANK, 0.03);
    scene.add(plate);
  });

  let parts = new T.Group(), lamps: T.InstancedMesh[] = [], names: string[][] = [], now = false;
  scene.add(parts);
  const put = new T.Object3D(), tint = new T.Color();
  const many = (g: T.BufferGeometry, m: T.Material, spots: T.Vector3[], color?: (i: number) => string, shadow = false) => {
    const mesh = new T.InstancedMesh(g, m, spots.length);
    spots.forEach((p, i) => { put.position.copy(p); put.updateMatrix(); mesh.setMatrixAt(i, put.matrix); if (color) mesh.setColorAt(i, tint.set(color(i))); });
    mesh.castShadow = shadow;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    parts.add(mesh);
    return mesh;
  };

  function cords(paths: T.Curve<T.Vector3>[], color: string, thick: number) {
    if (!paths.length) return;
    const tubes = paths.map((p, i) => {
      const g = new T.TubeGeometry(p, 40, thick, 7);
      g.setAttribute('late', new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count).fill((i * 0.618) % 1), 1));
      return g;
    });
    const m = new T.MeshStandardMaterial({ color, roughness: 0.45 });
    m.onBeforeCompile = (s) => {
      s.uniforms.grow = grow;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float late; varying vec2 vRun;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRun = vec2(uv.x, late);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float grow; varying vec2 vRun;').replace('void main() {', 'void main() {\nif (vRun.x > grow * 1.6 - vRun.y * .6) discard;');
    };
    const mesh = new T.Mesh(mergeGeometries(tubes), m);
    tubes.forEach((g) => g.dispose());
    mesh.castShadow = true;
    mesh.frustumCulled = false;
    parts.add(mesh);
  }
  function clear() {
    parts.traverse((o) => { if (o instanceof T.Mesh) { o.geometry.dispose(); (o.material as T.Material).dispose(); if (o instanceof T.InstancedMesh) o.dispose(); } });
    scene.remove(parts);
    parts = new T.Group();
    scene.add(parts);
    lamps = [];
  }

  function build(s: State) {
    clear();
    const bad = new Set(findings(s).filter((f) => f.level === 'wrong').map((f) => f.link.customerId));
    const kindA = s.customers.map((c) => (bad.has(c.id) ? 'wrong' : standing(s, c).kind) as keyof typeof LAMP);
    const index = new Map(s.accounts.map((a, i) => [a.id, i]));
    const kindB = s.accounts.map(() => 'none' as keyof typeof LAMP);
    const good: T.Curve<T.Vector3>[] = [], wrong: typeof good = [], loose: typeof good = [];
    const plugs: T.Vector3[] = [], plugColor: string[] = [];
    const plug = (p: T.Vector3, color: string) => { plugs.push(p.clone().setZ(0.5)); plugColor.push(color); };
    s.customers.forEach((c, i) => {
      const l = linkOf(s, c.id), a = at(i, 0).setZ(0.9), [x, y, z] = sway[i];
      if (l) {
        const n = index.get(l.accountId)!, b = at(n, 1).setZ(0.9), isBad = bad.has(c.id);
        kindB[n] = isBad ? 'wrong' : 'linked';
        const out = isBad ? 6.6 : 2.4 + z * 2.2;
        (isBad ? wrong : good).push(new T.CubicBezierCurve3(a, new T.Vector3(a.x + x, a.y - 1 - y * 2, out), new T.Vector3(b.x + x * 2, b.y - 2.5 - y * 4, out), b));
        plug(a, isBad ? RED : BLUE); plug(b, isBad ? RED : BLUE);
      } else if (s.waiting[c.id]) {
        const end = new T.Vector3(a.x + x * 2, a.y - 5 - y * 2, 3.4);
        loose.push(new T.CubicBezierCurve3(a, new T.Vector3(a.x, a.y - 0.4, 3.6), new T.Vector3(a.x + x, a.y - 2, 3.8), end));
        plug(a, GREY);
      }
    });
    names = [s.customers.map((c, i) => `${c.name}. ${WORDS[kindA[i]]}`), s.accounts.map((a) => a.name)];
    const metal = () => new T.MeshStandardMaterial({ color: '#c4c7d1', metalness: 0.45, roughness: 0.4 });
    for (const bank of [0, 1] as const) {
      const rows = bank ? kindB : kindA, spots = rows.map((_, i) => at(i, bank));
      many(new T.TorusGeometry(0.25, 0.075, 8, 20), metal(), spots.map((p) => p.clone().setZ(0.06)));
      many(new T.CircleGeometry(0.22, 16), new T.MeshBasicMaterial({ color: '#05060a' }), spots.map((p) => p.clone().setZ(0.02)));
      lamps[bank] = many(new T.SphereGeometry(0.115, 12, 8), new T.MeshBasicMaterial(), spots.map((p) => p.clone().add(new T.Vector3(0.36, 0.38, 0.05))), (i) => LAMP[rows[i]]);
    }
    // The ones waiting for a person are lit, and glow a little.
    const calling = kindA.flatMap((k, i) => (k === 'review' ? [at(i, 0)] : []));
    if (calling.length) {
      many(new T.CircleGeometry(0.34, 20), new T.MeshBasicMaterial({ color: LIT }), calling.map((p) => p.clone().setZ(0.03)));
      many(new T.CircleGeometry(0.62, 24), new T.MeshBasicMaterial({ color: LIT, transparent: true, opacity: 0.22, depthWrite: false }), calling.map((p) => p.clone().setZ(0.015)));
    }
    if (plugs.length) many(new T.CylinderGeometry(0.15, 0.2, 0.9, 14).rotateX(Math.PI / 2), new T.MeshStandardMaterial({ roughness: 0.4 }), plugs, (i) => plugColor[i], true);
    const ends = loose.map((p) => p.getPoint(1).add(new T.Vector3(0, -0.4, 0)));
    if (ends.length) many(new T.CylinderGeometry(0.2, 0.13, 0.95, 14), new T.MeshStandardMaterial({ color: '#e7e8ee', roughness: 0.4 }), ends, undefined, true);
    cords(good, BLUE, 0.085);
    cords(loose, GREY, 0.11);
    cords(wrong, RED, 0.19);
  }

  // ---- the camera, and when to draw ----
  let w = 1, h = 1, frame = 0, began = 0, span = INTRO, px = 0, py = 0, gx = 0, gy = 0;
  function aim(t: number) {
    const wide = w / h, stacked = innerWidth < 900;
    const turn = (stacked ? -0.3 : -0.42) + (1 - t) * 0.3 + px * 0.09, up = 0.13 + py * 0.05;
    const far = Math.max(61, (stacked ? 78 : 112) / wide) * (1 + (1 - t) * 0.2);
    camera.position.set(Math.sin(turn) * Math.cos(up) * far, Math.sin(up) * far, Math.cos(turn) * Math.cos(up) * far);
    camera.lookAt(0, -0.4, 0);
    camera.aspect = wide;
    // The words are on the left, so the board goes to the right of the middle.
    camera.setViewOffset(w, h, stacked ? 0 : -w * 0.215, 0, w, h);
  }
  function draw(time: number) {
    frame = 0;
    const t = still.matches ? 1 : Math.min(1, (time - began) / span), first = span === INTRO;
    grow.value = ease(first ? (t - 0.2) / 0.8 : t);
    px += (gx - px) * 0.08; py += (gy - py) * 0.08;
    aim(first ? ease(t) : 1);
    gl.render(scene, camera);
    if (t < 1 || Math.abs(gx - px) + Math.abs(gy - py) > 0.004) ask();
  }
  function ask() { if (!frame && !document.hidden) frame = requestAnimationFrame(draw); }
  const watch = new ResizeObserver(() => { w = box.clientWidth || 1; h = box.clientHeight || 1; gl.setSize(w, h); ask(); });
  watch.observe(box);

  const ray = new T.Raycaster(), spot = new T.Vector2(), host = box.parentElement!, v = new T.Vector3();
  function point(e: PointerEvent) {
    if (e.pointerType !== 'mouse') return;
    const r = box.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    if (!still.matches) { gx = (x / w) * 2 - 1; gy = (y / h) * 2 - 1; ask(); }
    spot.set((x / w) * 2 - 1, 1 - (y / h) * 2);
    ray.setFromCamera(spot, camera);
    // Whichever jack is nearest to where the pointer meets the board.
    const on = (e.target as Element).closest('a, button, h1, p') ? undefined : ray.intersectObject(face)[0]?.point;
    let best: Tip = null, near = 0.5;
    if (on) for (const bank of [0, 1] as const) names[bank]?.forEach((text, i) => { const d = v.copy(at(i, bank)).sub(on).setZ(0).length(); if (d < near) { near = d; best = { x, y, text }; } });
    tip(best);
  }
  const leave = () => tip(null);
  host.addEventListener('pointermove', point);
  host.addEventListener('pointerleave', leave);
  document.addEventListener('visibilitychange', ask);

  return {
    show(s) {
      span = now ? 1400 : INTRO;
      now = true;
      build(s);
      began = performance.now();
      ask();
      box.dataset.up = '';
    },
    stop() {
      cancelAnimationFrame(frame);
      watch.disconnect();
      host.removeEventListener('pointermove', point);
      host.removeEventListener('pointerleave', leave);
      document.removeEventListener('visibilitychange', ask);
      clear();
      gl.dispose();
      gl.domElement.remove();
    },
  };
}
