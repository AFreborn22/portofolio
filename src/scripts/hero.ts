import * as THREE from 'three';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

/* Everything is laid out in screen pixels, like the design: the camera sits 1000px from the
   z = 0 plane (the same as CSS perspective: 1000px), so 1 unit on that plane is 1 CSS pixel. */
const PERSPECTIVE = 1000;
const STREAK_COLORS = ['rgba(39,230,236,.95)', 'rgba(90,165,205,.9)', 'rgba(234,247,249,.95)', 'rgba(111,113,161,.9)'];
// x %, y %, size px, depth factor, seconds per turn
const CUBES = [[74, 24, 120, 1.0, 16], [20, 66, 74, 0.7, 11], [86, 72, 46, 0.5, 9]];

/** Warp streaks + glass cubes, driven by how far the intro has been scrolled. */
export function initHero() {
  const intro = document.querySelector<HTMLElement>('.intro');
  const canvas = intro?.querySelector<HTMLCanvasElement>('.webgl');
  if (!intro || !canvas) return;

  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const state = { p: 0 };

  setupPhases(intro, state);
  setupRoles(intro, reduce);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    document.documentElement.classList.add('no-webgl');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(50, 1, 1, 5000);
  camera.position.set(0, 0, PERSPECTIVE);

  /* Warp streaks: 2px lines on rays from the centre, each sliding outward and fading,
     transparent at the inner end and coloured at the outer end. */
  const fade = gradientTexture();
  const warp = new THREE.Group();
  scene.add(warp);
  const plane = new THREE.PlaneGeometry(2, 1);
  plane.translate(0, -0.5, 0); // grow from the top edge, like transform-origin: top
  const streaks = Array.from({ length: 44 }, (_, i) => {
    const r1 = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
    const r2 = Math.abs(Math.sin(i * 78.233) * 12345.678) % 1;
    const col = STREAK_COLORS[i % 4].match(/[\d.]+/g)!.map(Number);
    const mat = new THREE.MeshBasicMaterial({
      map: fade, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      color: new THREE.Color(`rgb(${col[0]},${col[1]},${col[2]})`),
    });
    const holder = new THREE.Group();
    holder.rotation.z = -THREE.MathUtils.degToRad(i * (360 / 44) + r1 * 6);
    const mesh = new THREE.Mesh(plane, mat);
    holder.add(mesh);
    warp.add(holder);
    return { mesh, mat, alpha: col[3], len: 90 + r2 * 160, delay: r1 * 3, dur: 1.8 + r2 * 1.6 };
  });

  /* Glass cubes: six see-through faces with a light edge and a cyan inner glow, spinning on a tilted axis. */
  const faceTex = faceTexture();
  const faceMat = new THREE.MeshBasicMaterial({ map: faceTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  const cubes = CUBES.map(([x, y, size, depth, spin]) => {
    const tilt = new THREE.Group();
    tilt.rotation.x = THREE.MathUtils.degToRad(20); // rotateX(-20deg) in CSS, y axis flipped
    const box = new THREE.Mesh(new THREE.BoxGeometry(size, size, size), faceMat);
    tilt.add(box);
    scene.add(tilt);
    return { tilt, box, x, y, depth, spin };
  });

  const pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  let W = 1, H = 1;
  function resize() {
    W = canvas!.clientWidth; H = canvas!.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(H / 2 / PERSPECTIVE));
    camera.updateProjectionMatrix();
    warp.position.set(0, H / 2 - H * 0.46, 0); // warp centre sits at 46% from the top
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  function frame() {
    const t = reduce ? 1.2 : clock.getElapsedTime();
    const p = state.p;

    warp.scale.setScalar(0.6 + p * 1.5);
    const dim = p > 0.75 ? 0.45 : 0.95;
    streaks.forEach((st) => {
      const k = (((t - st.delay) % st.dur) + st.dur) % st.dur / st.dur; // 0..1 through one run
      const ty = 30 + k * 730, sy = 0.4 + k * 1.0;
      const op = k < 0.25 ? k / 0.25 : 1 - (k - 0.25) / 0.75;
      st.mesh.position.y = -ty;
      st.mesh.scale.y = st.len * sy;
      st.mat.opacity = op * st.alpha * dim;
    });

    cubes.forEach((c) => {
      c.tilt.position.set((c.x / 100 - 0.5) * W, (0.5 - c.y / 100) * H, Math.round((-420 + p * 640) * c.depth));
      c.box.rotation.y = reduce ? THREE.MathUtils.degToRad(35) : (t / c.spin) * Math.PI * 2;
    });

    camera.position.x += (pointer.x * 30 - camera.position.x) * 0.05;
    camera.position.y += (-pointer.y * 20 - camera.position.y) * 0.05;
    renderer.render(scene, camera);
  }

  // Draw only while the intro is on screen.
  let visible = true, raf = 0;
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !reduce) loop();
  }).observe(intro);
  function loop() {
    cancelAnimationFrame(raf);
    if (!visible) return;
    frame();
    raf = requestAnimationFrame(loop);
  }
  if (reduce) frame(); else loop();

  ScrollTrigger.create({
    trigger: intro, start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => { state.p = self.progress; if (reduce) frame(); },
  });
}

/** Alpha ramp along the streak: clear at the inner end, full colour at the outer end. */
function gradientTexture() {
  const c = document.createElement('canvas');
  c.width = 4; c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createLinearGradient(0, 0, 0, 128);
  grad.addColorStop(0, 'rgba(255,255,255,0)');
  grad.addColorStop(1, 'rgba(255,255,255,1)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 4, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** One cube face, drawn like the design's CSS face: diagonal glass tint, cyan inner glow, light edge. */
function faceTexture() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = c.height = S;
  const g = c.getContext('2d')!;
  const tint = g.createLinearGradient(0, 0, S, S);
  tint.addColorStop(0, 'rgba(234,247,249,.38)');
  tint.addColorStop(0.6, 'rgba(39,230,236,.06)');
  tint.addColorStop(1, 'rgba(111,113,161,.2)');
  g.fillStyle = tint;
  g.fillRect(0, 0, S, S);
  const glow = S * 0.2;
  const edges: [number, number, number, number, number, number, number, number][] = [
    [0, 0, 0, glow, 0, 0, S, glow], [0, S, 0, S - glow, 0, S - glow, S, glow],
    [0, 0, glow, 0, 0, 0, glow, S], [S, 0, S - glow, 0, S - glow, 0, glow, S],
  ];
  edges.forEach(([x0, y0, x1, y1, rx, ry, rw, rh]) => {
    const e = g.createLinearGradient(x0, y0, x1, y1);
    e.addColorStop(0, 'rgba(39,230,236,.35)');
    e.addColorStop(1, 'rgba(39,230,236,0)');
    g.fillStyle = e;
    g.fillRect(rx, ry, rw, rh);
  });
  g.strokeStyle = 'rgba(234,247,249,.65)';
  g.lineWidth = 4;
  g.strokeRect(2, 2, S - 4, S - 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function setupPhases(intro: HTMLElement, state: { p: number }) {
  const phases = [...intro.querySelectorAll<HTMLElement>('.phase')];
  const fill = intro.querySelector<HTMLElement>('.rail-fill');
  const pct = intro.querySelector<HTMLElement>('.rail-pct');
  const hint = intro.querySelector<HTMLElement>('.hint');
  let current = -1;
  ScrollTrigger.create({
    trigger: intro, start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => {
      const p = self.progress;
      state.p = p;
      if (fill) fill.style.height = `${Math.round(p * 100)}%`;
      if (pct) pct.textContent = `${Math.round(p * 100)}%`;
      if (hint) hint.style.opacity = String(Math.max(0, 1 - p * 4));
      const next = p < 0.3 ? 0 : p < 0.62 ? 1 : 2;
      if (next === current) return;
      current = next;
      phases.forEach((el, i) => {
        el.classList.toggle('is-on', i === next);
        el.classList.toggle('is-past', i < next);
        el.toggleAttribute('inert', i !== next);
      });
    },
  });
}

function setupRoles(intro: HTMLElement, reduce: boolean) {
  const el = intro.querySelector<HTMLElement>('.role');
  if (!el || reduce) return;
  const roles: string[] = JSON.parse(el.dataset.roles || '[]');
  let i = 0;
  setInterval(() => {
    el.style.opacity = '0';
    setTimeout(() => { i = (i + 1) % roles.length; el.textContent = roles[i]; el.style.opacity = '1'; }, 260);
  }, 2400);
}
