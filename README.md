# portofolio-akmalfauzan

Personal portfolio of Akmal Fauzan, built with [Astro](https://astro.build), [Three.js](https://threejs.org), [GSAP ScrollTrigger](https://gsap.com) and [Lenis](https://lenis.darkroom.engineering). Deployed on Vercel.

## Run it locally

```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # output in dist/
npm run preview  # serve the built site
```

## Change the content (no design code needed)

Everything you will update lives in `src/data/`:

| File | What it holds |
| --- | --- |
| `site.json` | Name, email, links, CV path, the rotating "Focused on" words, intro and about text |
| `timeline.json` | Education and experience, oldest first. Items alternate right and left automatically |
| `projects.json` | Portfolio folders. `kind` is `stats`, `tags` or `img`; `tint` is an RGB colour for the folder |
| `skills.json` | Skill cards |
| `stack.json` | Logos in the scrolling tech strip. Icons are in `public/stack/` |

Put your CV at `public/cv-akmal-fauzan.pdf` so every Download CV button works.

To add a logo to the tech strip: download the SVG from [devicon.dev](https://devicon.dev), save it in `public/stack/`, and add a line to `stack.json`. Logos are shown as single-colour shapes, so any version works.

## Where the design lives

| Path | Part of the page |
| --- | --- |
| `src/styles/global.css` | Colours, glass, buttons, floating nav, meteor line |
| `src/components/Hero.astro` + `src/scripts/hero.ts` | Scroll intro: Three.js light tunnel, glass gems, changing headline |
| `src/components/Services.astro` | What I do, with the three small demos |
| `src/components/About.astro` | About text and the left-right timeline |
| `src/components/Projects.astro` | Stacked project folders |
| `src/components/Skills.astro` | Skill cards and the LED tech strip |
| `src/components/Contact.astro` | Call to action and footer |
| `src/components/Dock.astro` | Floating bottom navigation |
| `src/scripts/motion.ts` | Smooth scroll, section reveal, meteor, cursor glow, nav highlight |

Motion turns off for visitors who ask their device to reduce motion.

## Credits

Tech logos from [Devicon](https://devicon.dev), MIT licence (see `public/stack/DEVICON-LICENSE.txt`). Fonts: Manrope and Instrument Serif via Fontsource.
