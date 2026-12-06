import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

const PALETTE = [0x27e6ec, 0x5aa5cd, 0xeaf7f9, 0x6f71a1, 0x18a3b7];

/** Light tunnel + glass gems, driven by how far the intro has been scrolled. */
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
  renderer.toneMapping = THREE.ACESFilmicToneMapping;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0x0b1724, 18, 110);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 200);
  camera.position.set(0, 0, 8);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;

  // Streaks: thin boxes on a tunnel wall, flying toward the camera.
  const COUNT = window.innerWidth < 760 ? 260 : 520;
  const streakGeo = new THREE.BoxGeometry(0.035, 0.035, 1);
  const streakMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false });
  const streaks = new THREE.InstancedMesh(streakGeo, streakMat, COUNT);
  const seeds = Array.from({ length: COUNT }, () => ({
    a: Math.random() * Math.PI * 2,
    r: 1.6 + Math.random() * 8,
    z: -110 + Math.random() * 116,
    len: 0.6 + Math.random() * 2.4,
  }));
  const color = new THREE.Color();
  seeds.forEach((_, i) => streaks.setColorAt(i, color.setHex(PALETTE[i % PALETTE.length])));
  scene.add(streaks);

  // Glass gems with a faint cyan edge so they read on dark backgrounds.
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9ff3f6, transmission: 0.95, roughness: 0.12, thickness: 0.8, ior: 1.4, clearcoat: 1, iridescence: 0.5, envMapIntensity: 1.6, transparent: true, opacity: 0.85 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x27e6ec, transparent: true, opacity: 0.8 });
  const gems = [
    { geo: new THREE.IcosahedronGeometry(1.15, 0), pos: [3.6, 1.6, -2], spin: 0.25 },
    { geo: new THREE.OctahedronGeometry(0.75, 0), pos: [-3.8, -1.7, -1], spin: 0.4 },
    { geo: new THREE.IcosahedronGeometry(0.5, 0), pos: [4.4, -2.3, 0], spin: 0.55 },
  ].map((g) => {
    const mesh = new THREE.Mesh(g.geo, glass);
    mesh.add(new THREE.LineSegments(new THREE.EdgesGeometry(g.geo), edgeMat));
    mesh.position.set(g.pos[0], g.pos[1], g.pos[2]);
    scene.add(mesh);
    return { mesh, base: g.pos, spin: g.spin };
  });
  const light = new THREE.PointLight(0x27e6ec, 30, 30);
  light.position.set(0, 0, 4);
  scene.add(light);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const v = new THREE.Vector3();
  const pointer = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
  }, { passive: true });

  function resize() {
    const w = canvas!.clientWidth, h = canvas!.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);

  const clock = new THREE.Clock();
  function frame(animate: boolean) {
    const dt = animate ? Math.min(clock.getDelta(), 0.05) : 0;
    const p = state.p;
    const speed = 10 + p * 70;
    seeds.forEach((sd, i) => {
      sd.z += speed * dt;
      if (sd.z > 8) sd.z -= 118;
      v.set(Math.cos(sd.a) * sd.r, Math.sin(sd.a) * sd.r, sd.z);
      s.set(1, 1, sd.len * (1 + p * 5));
      m.compose(v, q, s);
      streaks.setMatrixAt(i, m);
    });
    streaks.instanceMatrix.needsUpdate = true;
    streakMat.opacity = p > 0.75 ? 0.45 : 0.9;

    const t = clock.elapsedTime;
    gems.forEach((g, i) => {
      g.mesh.rotation.x = t * g.spin * 0.6 + i;
      g.mesh.rotation.y = t * g.spin;
      g.mesh.position.z = g.base[2] + p * (3 + i * 1.5);
    });
    camera.position.x += (pointer.x * 0.6 - camera.position.x) * 0.05;
    camera.position.y += (-pointer.y * 0.4 - camera.position.y) * 0.05;
    camera.position.z = 8 - p * 2.5;
    camera.lookAt(0, 0, -20);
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
    frame(true);
    raf = requestAnimationFrame(loop);
  }
  if (reduce) frame(false); else loop();

  ScrollTrigger.create({
    trigger: intro, start: 'top top', end: 'bottom bottom',
    onUpdate: (self) => { state.p = self.progress; if (reduce) frame(false); },
  });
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
