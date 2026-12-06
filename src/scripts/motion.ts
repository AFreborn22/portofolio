import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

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

/* Sections fade, rise and sharpen as they come in, and do the reverse as they leave at the top.
   It follows position, not direction, so scrolling back up plays it backwards. */
if (!reduce) {
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
    const last = el.hasAttribute('data-reveal-last');
    const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: 'top bottom', end: last ? 'top 60%' : 'bottom top', scrub: 0.4 } });
    tl.fromTo(el, { autoAlpha: 0, y: 90, scale: 0.94, filter: 'blur(8px)' }, { autoAlpha: 1, y: 0, scale: 1, filter: 'blur(0px)', ease: 'power2.out', duration: last ? 1 : 0.25 });
    if (!last) {
      tl.to(el, { duration: 0.5 })
        .to(el, { autoAlpha: 0, y: -80, scale: 0.92, filter: 'blur(8px)', ease: 'power2.in', duration: 0.25 });
    }
    tl.eventCallback('onUpdate', () => { if (tl.progress() > 0.24 && tl.progress() < 0.76) el.style.filter = 'none'; });
  });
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
links.forEach((l) => {
  const section = document.getElementById(l.dataset.spy!);
  if (!section) return;
  ScrollTrigger.create({
    trigger: section, start: 'top 45%', end: 'bottom 45%',
    onToggle: (self) => { if (self.isActive) setActive(section.id); },
  });
});
ScrollTrigger.create({ start: 0, end: 'max', onUpdate: (self) => { if (self.progress > 0.985) setActive('contact'); } });
ScrollTrigger.create({ trigger: '.intro', start: 'top top', end: 'bottom 45%', onToggle: (self) => { if (self.isActive) setActive(null); } });

window.addEventListener('load', () => ScrollTrigger.refresh());
