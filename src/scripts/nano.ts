/* Nanotech assembly: particles fly in from outside and settle into the exact shape of the
   cards, text, buttons and photo, then the real elements take over and the particles fade.
   Plays once, for the first screen only, when the page opens.
   Pure 2D canvas, removed when done. Skipped entirely for reduced motion. */

const COLORS = ['#27e6ec', '#27e6ec', '#5aa5cd', '#eaf7f9'];
const small = window.matchMedia('(max-width: 760px), (pointer: coarse)').matches;
const STEP = small ? 4 : 3; // sampling grid in CSS px: bigger on phones = fewer particles
const CAP = small ? 2600 : 6500;

type Pt = [number, number];
type P = { x: number; y: number; tx: number; ty: number; d: number; c: string };

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const done = () => {
  const h = document.documentElement;
  h.classList.remove('nano-on');
  h.classList.add('nano-done');
};

/** Draw the shapes we want particles to form into an offscreen canvas, then read back the lit pixels. */
function sample(origin: DOMRect, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, step = STEP): Pt[] {
  const o = document.createElement('canvas');
  o.width = Math.ceil(w);
  o.height = Math.ceil(h);
  const g = o.getContext('2d', { willReadFrequently: true })!;
  g.translate(-origin.left, -origin.top);
  draw(g);
  const data = g.getImageData(0, 0, o.width, o.height).data;
  const pts: Pt[] = [];
  for (let y = 0; y < o.height; y += step) {
    for (let x = 0; x < o.width; x += step) {
      const a = data[(y * o.width + x) * 4 + 3];
      if (a > 90 && Math.random() < a / 255) pts.push([x, y]);
    }
  }
  // Too many points: keep a random subset so phones stay smooth.
  for (let i = pts.length - 1; pts.length > CAP && i >= 0; i--) {
    if (Math.random() < 1 - CAP / pts.length) pts.splice(i, 1);
  }
  return pts;
}

function outline(g: CanvasRenderingContext2D, el: Element) {
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const rad = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0;
  g.lineWidth = 1.6;
  g.beginPath();
  g.roundRect(r.left + 1, r.top + 1, r.width - 2, r.height - 2, Math.min(rad, r.height / 2));
  g.stroke();
}

/** Write every word of el's text at the place the browser laid it out, in its own font. */
function text(g: CanvasRenderingContext2D, el: Element) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  g.textBaseline = 'middle';
  for (let n = walk.nextNode(); n; n = walk.nextNode()) {
    const parent = n.parentElement!;
    const cs = getComputedStyle(parent);
    if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    g.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in g) (g as any).letterSpacing = cs.letterSpacing === 'normal' ? '0px' : cs.letterSpacing;
    const s = n.textContent ?? '';
    for (const m of s.matchAll(/\S+/g)) {
      range.setStart(n, m.index!);
      range.setEnd(n, m.index! + m[0].length);
      const r = range.getBoundingClientRect();
      if (r.width) g.fillText(m[0], r.left, r.top + r.height / 2);
    }
  }
}

function photo(g: CanvasRenderingContext2D, img: HTMLImageElement) {
  const r = img.getBoundingClientRect();
  if (!r.width || !img.complete) return;
  // Keep only the bright, hologram parts of the photo.
  const o = document.createElement('canvas');
  o.width = Math.ceil(r.width);
  o.height = Math.ceil(r.height);
  const c = o.getContext('2d', { willReadFrequently: true })!;
  c.drawImage(img, 0, 0, o.width, o.height);
  const px = c.getImageData(0, 0, o.width, o.height);
  const d = px.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = (d[i] + d[i + 1] + d[i + 2]) / 3;
    d[i + 3] = d[i + 3] > 40 && lum > 70 ? Math.min(255, lum * 1.6) : 0;
  }
  c.putImageData(px, 0, 0);
  g.drawImage(o, r.left, r.top);
}

/** Fly particles into pts on a canvas placed over host, then call reveal and fade out. */
function fly(host: HTMLElement, box: DOMRect, pts: Pt[], dur: number, reveal: () => void): Promise<void> {
  return new Promise((resolve) => {
    const cv = document.createElement('canvas');
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const hb = host.getBoundingClientRect();
    cv.className = 'nano-canvas';
    cv.width = Math.ceil(box.width * dpr);
    cv.height = Math.ceil(box.height * dpr);
    Object.assign(cv.style, {
      left: `${box.left - hb.left}px`, top: `${box.top - hb.top}px`,
      width: `${box.width}px`, height: `${box.height}px`,
    });
    host.appendChild(cv);
    const g = cv.getContext('2d')!;
    g.scale(dpr, dpr);

    const cx = box.width / 2, cy = box.height / 2, R = Math.hypot(cx, cy);
    const ps: P[] = pts.map(([tx, ty]) => {
      const a = Math.random() * Math.PI * 2, dist = R * (0.7 + Math.random() * 0.6);
      return { x: cx + Math.cos(a) * dist, y: cy + Math.sin(a) * dist, tx, ty, d: Math.random() * dur * 0.35, c: COLORS[(Math.random() * COLORS.length) | 0] };
    });
    // Draw same-colour particles together: far fewer state changes per frame.
    const groups = COLORS.filter((c, i) => COLORS.indexOf(c) === i).map((c) => ps.filter((p) => p.c === c));

    const t0 = performance.now(), hold = 120, fade = 420;
    let shown = false;
    const frame = (now: number) => {
      const t = now - t0;
      g.clearRect(0, 0, box.width, box.height);
      if (t > dur + hold && !shown) { shown = true; reveal(); }
      g.globalAlpha = t > dur + hold ? Math.max(0, 1 - (t - dur - hold) / fade) : 1;
      for (const grp of groups) {
        if (!grp.length) continue;
        g.fillStyle = grp[0].c;
        for (const p of grp) {
          let k = Math.min(1, Math.max(0, (t - p.d) / (dur * 0.65)));
          k = 1 - (1 - k) ** 3;
          // A slight swirl on the way in, gone by the time the particle lands.
          const sw = (1 - k) * 26;
          g.fillRect(p.x + (p.tx - p.x) * k + sw * Math.sin(p.d), p.y + (p.ty - p.y) * k + sw * Math.cos(p.d), 1.6, 1.6);
        }
      }
      if (t < dur + hold + fade) requestAnimationFrame(frame);
      else { cv.remove(); resolve(); }
    };
    requestAnimationFrame(frame);
  });
}

async function hero() {
  const hero = document.querySelector<HTMLElement>('.hero');
  const card = hero?.querySelector<HTMLElement>('.hero-card');
  if (!hero || !card) return done();
  const img = card.querySelector('img');
  await Promise.race([
    Promise.all([document.fonts?.ready, img?.decode().catch(() => {})]),
    sleep(1500),
  ]);
  const box = hero.getBoundingClientRect();
  const pts = sample(box, box.width, box.height, (g) => {
    g.strokeStyle = g.fillStyle = '#000';
    card.querySelectorAll('.glass, .btn, .chip').forEach((el) => outline(g, el));
    text(g, card);
    if (img) photo(g, img);
  });
  await fly(hero, box, pts, 1150, done);
}


export function initNano() {
  const root = document.documentElement;
  if (!root.classList.contains('nano-on')) return; // reduced motion: the head script never armed it
  hero().catch(done);
}
