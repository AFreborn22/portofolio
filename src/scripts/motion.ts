import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { initCircuits } from './circuits';

gsap.registerPlugin(ScrollTrigger);

const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* Smooth scroll, kept in step with ScrollTrigger. Anchor links scroll through Lenis too. */
if (!reduce) {
  const lenis = new Lenis({ lerp: 0.1 });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  document.querySelectorAll<HTMLAnchorElement>('a[href^="#"]').forEach((a) => {
    a.addEventListener('click', (e) => {
      const target = document.querySelector(a.getAttribute('href')!);
      if (!target) return;
      e.preventDefault();
      lenis.scrollTo(target as HTMLElement, { offset: -16 });
    });
  });
}

/* Reveal, same rule as the design: every block fades, rises and sharpens as it comes in at the bottom,
   and fades, lifts and blurs as it leaves at the top. It follows position, not direction, so scrolling
   up plays it backwards. A block that fits on screen, or sits at the very end of the page, stays sharp.
   Styles are cleared at rest so the glass inside keeps its backdrop blur. */
const blocks = [...document.querySelectorAll<HTMLElement>('[data-rv]')].map((el) => ({ el, top: 0, h: 0, on: true }));
function measure() {
  blocks.forEach((b) => { b.el.style.transform = ''; b.el.style.filter = ''; });
  blocks.forEach((b) => { const r = b.el.getBoundingClientRect(); b.top = r.top + window.scrollY; b.h = r.height; });
}
// Blur is the costly part of the reveal; phones and tablets get fade and slide only.
const blurOk = window.matchMedia('(min-width: 1025px) and (pointer: fine)').matches;
function reveal() {
  const vh = window.innerHeight, y = window.scrollY, max = document.documentElement.scrollHeight - vh, zone = vh * 0.35;
  for (const b of blocks) {
    const top = b.top - y, bottom = top + b.h;
    const enter = Math.min(1, Math.max(0, (vh - top) / zone));
    const exit = Math.min(1, Math.max(0, bottom / zone));
    const full = top >= -1 && bottom <= vh + 1, atEnd = max > 0 && y >= max - 2 && bottom <= vh + 40;
    const v = full || atEnd ? 1 : Math.min(enter, exit);
    const ease = 1 - (1 - v) ** 2, off = 1 - ease;
    const s = b.el.style;
    if (off < 0.01) {
      if (!b.on) { s.opacity = ''; s.transform = ''; s.filter = ''; s.visibility = ''; b.on = true; }
      continue;
    }
    b.on = false;
    s.opacity = ease.toFixed(3);
    s.visibility = ease < 0.01 ? 'hidden' : '';
    s.transform = exit < enter
      ? `translateY(${(-off * 80).toFixed(1)}px) scale(${(1 - off * 0.08).toFixed(3)})`
      : `translateY(${(off * 90).toFixed(1)}px) scale(${(0.94 + ease * 0.06).toFixed(3)})`;
    if (blurOk) s.filter = `blur(${(off * 8).toFixed(1)}px)`;
  }
}
if (!reduce && blocks.length) {
  let queued = false;
  const tick = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; reveal(); }); };
  const remeasure = () => { measure(); reveal(); };
  remeasure();
  window.addEventListener('scroll', tick, { passive: true });
  window.addEventListener('resize', remeasure);
  window.addEventListener('load', remeasure);
  new ResizeObserver(remeasure).observe(document.body);
}

/* Meteor: a bright head that slides down the centre line with your scroll. */
const meteor = document.querySelector<HTMLElement>('.meteor');
if (meteor) {
  const trail = meteor.querySelector<HTMLElement>('.trail')!;
  const head = meteor.querySelector<HTMLElement>('.headdot')!;
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate: (self) => {
      const pct = 2 + self.progress * 94;
      trail.style.height = `${pct}%`;
      head.style.top = `${pct}%`;
    },
  });
}

/* Cursor spotlight. */
const spot = document.querySelector<HTMLElement>('.spot');
if (spot && !reduce && window.matchMedia('(pointer: fine)').matches) {
  window.addEventListener('pointermove', (e) => {
    spot.style.setProperty('--mx', `${e.clientX}px`);
    spot.style.setProperty('--my', `${e.clientY}px`);
    spot.style.opacity = '1';
  }, { passive: true });
}

/* Scroll-spy for the floating nav. */
const links = [...document.querySelectorAll<HTMLAnchorElement>('[data-spy]')];
const setActive = (id: string | null) => links.forEach((l) => {
  const on = l.dataset.spy === id;
  l.classList.toggle('is-active', on);
  if (on) l.setAttribute('aria-current', 'location'); else l.removeAttribute('aria-current');
});
/* The active item is the last section whose top has passed 45% of the screen.
   Sections without a nav item (What I do) keep the one before them lit; the hero lights none;
   the very bottom of the page lights Contact. Works the same scrolling up or down. */
const spied = links.map((l) => document.getElementById(l.dataset.spy!)).filter((s): s is HTMLElement => !!s);
let current: string | null | undefined;
const spy = () => {
  const line = window.innerHeight * 0.45;
  let id: string | null = null;
  for (const s of spied) if (s.getBoundingClientRect().top <= line) id = s.id;
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max > 0 && window.scrollY >= max - 4) id = 'contact';
  if (id !== current) { current = id; setActive(id); }
};
spy();
window.addEventListener('scroll', spy, { passive: true });
window.addEventListener('resize', spy);

window.addEventListener('load', () => ScrollTrigger.refresh());

/* Neon current along the background grid. */
initCircuits();
