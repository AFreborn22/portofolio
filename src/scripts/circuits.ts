/* Neon current on the background grid: short pulses that run along the 64px grid lines and turn at
   the crossings, like power moving through a circuit. Routes are drawn once from a fixed seed, so the
   page looks the same on every visit; only the pulses move. */
const CELL = 64;
const SPEED = 170; // px per second

export function initCircuits() {
  const host = document.querySelector<HTMLElement>('.backdrop');
  // Desktop only: on phones the moving SVG costs more than it adds.
  if (!host || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!window.matchMedia('(min-width: 1025px) and (pointer: fine)').matches) return;

  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.classList.add('circuits');
  svg.setAttribute('aria-hidden', 'true');
  host.appendChild(svg);

  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
  const pick = (lo: number, hi: number) => lo + Math.floor(rand() * (hi - lo + 1));

  let animations: Animation[] = [];
  let lastW = 0, lastH = 0;

  function draw() {
    const W = host!.clientWidth, H = host!.clientHeight;
    if (!W || !H || (W === lastW && Math.abs(H - lastH) < 400)) return;
    lastW = W; lastH = H;
    seed = 7;
    animations.forEach((a) => a.cancel());
    animations = [];
    svg.replaceChildren();
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', String(W));
    svg.setAttribute('height', String(H));

    const cols = Math.floor(W / CELL), rows = Math.floor(H / CELL);
    // About one circuit per screen of height, more on wide screens.
    const count = Math.round((H / 900) * (W < 760 ? 1.2 : 2.4));

    for (let c = 0; c < count; c++) {
      let x = pick(1, cols - 1), y = pick(1, rows - 1);
      const pts = [[x, y]];
      let horizontal = rand() < 0.5;
      const turns = pick(3, 6);
      for (let t = 0; t < turns; t++) {
        const step = pick(2, 7) * (rand() < 0.5 ? -1 : 1);
        if (horizontal) x = Math.min(cols - 1, Math.max(1, x + step));
        else y = Math.min(rows - 1, Math.max(1, y + step));
        pts.push([x, y]);
        horizontal = !horizontal;
      }
      const d = pts.map(([px, py], i) => `${i ? 'L' : 'M'}${px * CELL} ${py * CELL}`).join(' ');

      // Faint trace so the route reads as wiring, then a wide soft glow and a thin bright core that move.
      const trace = document.createElementNS(NS, 'path');
      trace.setAttribute('d', d);
      trace.setAttribute('class', 'trace');
      svg.appendChild(trace);
      pts.slice(1, -1).forEach(([px, py]) => {
        const node = document.createElementNS(NS, 'circle');
        node.setAttribute('cx', String(px * CELL));
        node.setAttribute('cy', String(py * CELL));
        node.setAttribute('r', '2.5');
        node.setAttribute('class', 'node');
        svg.appendChild(node);
      });

      const len = trace.getTotalLength();
      if (len < CELL * 2) continue;
      const pulse = 90 + rand() * 70;
      const duration = ((len + pulse) / SPEED) * 1000;
      const delay = rand() * duration;
      ['glow', 'core'].forEach((cls) => {
        const p = document.createElementNS(NS, 'path');
        p.setAttribute('d', d);
        p.setAttribute('class', cls);
        p.style.strokeDasharray = `${pulse} ${len + pulse}`;
        svg.appendChild(p);
        animations.push(p.animate(
          [{ strokeDashoffset: pulse }, { strokeDashoffset: -len }],
          { duration, delay: -delay, iterations: Infinity, easing: 'linear' },
        ));
      });
    }
  }

  draw();
  new ResizeObserver(() => draw()).observe(host);
}
