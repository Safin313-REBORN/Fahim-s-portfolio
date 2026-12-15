# Fahim's Portfolio

Interactive Cursor Tracker Portfolio for **Fahim Shariar** — Software Engineering student at Daffodil International University (Dhaka), AI product builder, and embedded systems developer from Rangpur, Bangladesh.

- **Live Site:** https://fahim-cursor-portfolio.vercel.app
- **Repository:** https://github.com/Safin313-REBORN/Fahim-s-portfolio
- **Fahim Shariar — GitHub:** https://github.com/Fahim-maxxxx
- **Fahim Shariar — LinkedIn:** https://www.linkedin.com/in/fahim-shariar-6676b6381/
- **Email:** fahimshariar557@gmail.com

## Architecture

Static client-side **Vite** application (no framework, no backend, no database):

- [index.html](index.html) — Semantic sections (`Hero`, `About`, `Skills`, `Work`, `Experience`, `Contact`), Open Graph / Twitter preview metadata, and static contact/project links.
- [src/style.css](src/style.css) — Design tokens (`#E39E17` turmeric wall, `#F6EEDF` cream, `#2A1C15` ink, `#6B3F00` ochre), custom cursor, GSAP scroll layout, and responsive mobile rules (`@media (max-width: 768px)`, `@media (pointer: coarse)`).
- [src/trackerMath.js](src/trackerMath.js) — Pure angle normalization, shortest-path diff, and `0.5°` (720-entry) lookup table builder.
- [src/tracker.js](src/tracker.js) — Preloads & decodes all WebP frames, draws one frame per tick on `#hero-canvas` and zoomed `#contact-canvas`, handles `12%` center lock, `40 fps` upper-half spoke playback, idle look-around, scroll-down gaze, and `prefers-reduced-motion`.
- [src/main.js](src/main.js) — Fontsource typography (`Bricolage Grotesque`, `Familjen Grotesk`, `Dancing Script`), Lenis smooth scroll, GSAP + ScrollTrigger choreography, custom cursor, and interactive project micro-UIs.
- [vercel.json](vercel.json) — Immutable edge/browser caching headers for `/frames/*` and `/assets/*`, plus `X-Content-Type-Options` and `Referrer-Policy`.

## Features & Integrations

- **Interactive Project Micro-UIs:** Transify Care modality switcher, Autonomous Rescue Rover 4-stage sweep runner, Tour Planner BD route filter.
- **External Links & Assets:** GitHub, LinkedIn, WhatsApp (`wa.me/8801407334906`), `mailto:fahimshariar557@gmail.com`, Transify Live, Resume PDF, `robots.txt`, and `sitemap.xml`.
- **Not Included (Static Site):** No database, backend API, authentication, payment gateway, AI agents, or MCP servers.

## Development, Testing & Debugging

```bash
npm install
npm run dev      # Local dev server
npm test         # Run Node unit tests (tests/tracker.test.mjs)
npm run build    # Production Vite build (dist/)
```

- **Debugging:** In browser DevTools, `window.__trackerDebug.stepTick(1/60, { x, y })` lets you step the tracker deterministically at `1/60s` and inspect the active frame.

## Swapping in `turn.mp4`

Place your 8-second head-turn video at `assets-source/turn.mp4` and run:

```bash
python3 scripts/extract_frames.py assets-source/turn.mp4 --contact-sheets
python3 scripts/extract_frames.py assets-source/turn.mp4
```
