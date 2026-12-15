import '@fontsource/bricolage-grotesque/600.css';
import '@fontsource/bricolage-grotesque/700.css';
import '@fontsource/familjen-grotesk/400.css';
import '@fontsource/familjen-grotesk/500.css';
import '@fontsource/familjen-grotesk/600.css';
import '@fontsource/dancing-script/700.css';
import './style.css';

import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { createCursorTracker } from './tracker.js';

gsap.registerPlugin(ScrollTrigger);

const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function initCustomCursor() {
  if (prefersReducedMotion) return;

  const dot = document.getElementById('cursor-dot');
  const ring = document.getElementById('cursor-ring');
  if (!dot || !ring) return;

  let mouseX = window.innerWidth * 0.5;
  let mouseY = window.innerHeight * 0.5;
  let ringX = mouseX;
  let ringY = mouseY;

  window.addEventListener(
    'pointermove',
    (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      dot.style.transform = `translate3d(${mouseX}px, ${mouseY}px, 0) translate(-50%, -50%)`;

      const el = document.elementFromPoint(mouseX, mouseY);
      const themed = el?.closest('[data-theme]');
      const theme = themed?.getAttribute('data-theme') || 'yellow';
      document.body.classList.toggle('cursor-on-cream', theme === 'cream');

      const link = el?.closest('a, button, [data-cursor="link"]');
      document.body.classList.toggle('cursor-hover', Boolean(link));
    },
    { passive: true }
  );

  function tickRing() {
    ringX += (mouseX - ringX) * 0.18;
    ringY += (mouseY - ringY) * 0.18;
    ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
    requestAnimationFrame(tickRing);
  }
  requestAnimationFrame(tickRing);
}

function initMicroUIs() {
  // 1. Transify Care modality switcher
  const transifyData = {
    sign: {
      badge: 'LIVE GESTURE STREAM',
      text: '“Need a prescription refill for blood pressure.”',
      pct: 94,
    },
    braille: {
      badge: 'UEB GRADE 1 BRAILLE',
      text: '⠞⠁⠅⠑ ⠞⠺⠕ ⠞⠁⠃⠇⠑⠞⠎ ⠙⠁⠊⠇⠽',
      pct: 98,
    },
    speech: {
      badge: 'SPEECH ↔ TEXT BRIDGE',
      text: '“Doctor: Take after breakfast for 7 days.”',
      pct: 96,
    },
  };

  const transifyRoot = document.getElementById('ui-transify');
  if (transifyRoot) {
    const tabs = transifyRoot.querySelectorAll('.micro-tab');
    const badge = document.getElementById('transify-badge');
    const output = document.getElementById('transify-output');
    const bar = document.getElementById('transify-bar');
    const pct = document.getElementById('transify-pct');

    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        tabs.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        const mode = transifyData[btn.dataset.mode];
        if (!mode) return;
        badge.textContent = mode.badge;
        output.textContent = mode.text;
        bar.style.width = `${mode.pct}%`;
        pct.textContent = `${mode.pct}%`;
      });
    });
  }

  // 2. Autonomous Rescue Rover sweep cycle
  const roverBtn = document.getElementById('rover-run-btn');
  const roverStatus = document.getElementById('rover-status');
  const roverRows = Array.from(document.querySelectorAll('#rover-list .rover-row'));
  let roverTimers = [];

  if (roverBtn && roverRows.length) {
    roverBtn.addEventListener('click', () => {
      roverTimers.forEach((id) => clearTimeout(id));
      roverTimers = [];
      roverRows.forEach((r) => r.classList.remove('is-running', 'is-done'));
      roverStatus.textContent = 'Running 4-stage deterministic loop…';

      roverRows.forEach((row, idx) => {
        roverTimers.push(
          setTimeout(() => {
            row.classList.add('is-running');
            roverStatus.textContent = `Stage ${idx + 1}/4 active…`;
          }, idx * 420)
        );
        roverTimers.push(
          setTimeout(() => {
            row.classList.remove('is-running');
            row.classList.add('is-done');
            if (idx === roverRows.length - 1) {
              roverStatus.textContent = 'Cycle complete — path clear, stream active.';
            }
          }, idx * 420 + 340)
        );
      });
    });
  }

  // 3. Tour Planner BD region filter
  const tourRoot = document.getElementById('ui-tour');
  if (tourRoot) {
    const tabs = tourRoot.querySelectorAll('.micro-tab');
    const items = tourRoot.querySelectorAll('.tour-item');
    tabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        tabs.forEach((b) => b.classList.remove('is-active'));
        btn.classList.add('is-active');
        const region = btn.dataset.region;
        items.forEach((item) => {
          const show = region === 'all' || item.dataset.cat === region;
          item.classList.toggle('is-hidden', !show);
        });
      });
    });
  }
}

function initScrollAnimations(tracker) {
  // Split About statement into word spans without innerHTML
  const statement = document.getElementById('about-statement');
  if (statement) {
    const words = statement.textContent.trim().split(/\s+/);
    const frag = document.createDocumentFragment();
    words.forEach((w, idx) => {
      if (idx > 0) frag.appendChild(document.createTextNode(' '));
      const span = document.createElement('span');
      span.className = 'about-word';
      span.textContent = w;
      frag.appendChild(span);
    });
    statement.replaceChildren(frag);
  }

  if (prefersReducedMotion) {
    return;
  }

  // Lenis smooth scroll synced with GSAP ScrollTrigger
  const lenis = new Lenis({
    duration: 1.15,
    smoothWheel: true,
  });

  lenis.on('scroll', () => {
    ScrollTrigger.update();
    if (window.scrollY > 4 && window.scrollY < window.innerHeight * 0.9) {
      tracker.setHeroScrolling(true);
    }
  });

  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });
  gsap.ticker.lagSmoothing(0);

  // Smooth anchor navigation via Lenis
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const target = document.querySelector(anchor.getAttribute('href'));
      if (target) {
        e.preventDefault();
        lenis.scrollTo(target);
      }
    });
  });

  // 1. Hero pinned while cream About panel slides up over it
  ScrollTrigger.create({
    trigger: '#hero',
    start: 'top top',
    end: 'bottom top',
    pin: true,
    pinSpacing: false,
  });

  // 2. About statement: pinned, words fill in from faint to solid
  const wordEls = gsap.utils.toArray('.about-word');
  if (wordEls.length) {
    gsap.to(wordEls, {
      opacity: 1,
      stagger: 0.08,
      ease: 'none',
      scrollTrigger: {
        trigger: '#about',
        start: 'top top',
        end: '+=110%',
        pin: true,
        scrub: true,
      },
    });
  }

  // 3. Skills: 4 rows sliding in opposite directions
  gsap.utils.toArray('.skill-row').forEach((row) => {
    const dir = Number(row.dataset.dir || 1);
    gsap.fromTo(
      row,
      { xPercent: dir > 0 ? -12 : 4 },
      {
        xPercent: dir > 0 ? 4 : -12,
        ease: 'none',
        scrollTrigger: {
          trigger: '#skills',
          start: 'top bottom',
          end: 'bottom top',
          scrub: 0.6,
        },
      }
    );
  });

  // 4. Work: pinned horizontal pan across the 3 yellow cards
  const workTrack = document.getElementById('work-track');
  if (workTrack) {
    const getScrollDist = () => Math.max(0, workTrack.scrollWidth - window.innerWidth + 72);
    gsap.to(workTrack, {
      x: () => -getScrollDist(),
      ease: 'none',
      scrollTrigger: {
        trigger: '#work',
        start: 'top top',
        end: () => `+=${getScrollDist()}`,
        pin: true,
        scrub: 0.8,
        invalidateOnRefresh: true,
      },
    });
  }

  // 5. Experience: self-drawing vertical line + rows sliding in
  gsap.to('#timeline-line', {
    height: '100%',
    ease: 'none',
    scrollTrigger: {
      trigger: '.timeline',
      start: 'top 70%',
      end: 'bottom 65%',
      scrub: true,
    },
  });

  gsap.utils.toArray('.timeline-row').forEach((row) => {
    gsap.from(row, {
      x: -36,
      opacity: 0,
      duration: 0.65,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: row,
        start: 'top 82%',
        toggleActions: 'play none none reverse',
      },
    });
  });

  // 6. Contact: round window pops in with a bounce
  gsap.to('#contact-window', {
    scale: 1,
    opacity: 1,
    duration: 0.85,
    ease: 'back.out(1.7)',
    scrollTrigger: {
      trigger: '#contact',
      start: 'top 65%',
      toggleActions: 'play none none reverse',
    },
  });
}

async function boot() {
  const loader = document.getElementById('loader');
  const loaderFill = document.getElementById('loader-fill');
  const heroCanvas = document.getElementById('hero-canvas');
  const contactCanvas = document.getElementById('contact-canvas');

  initCustomCursor();
  initMicroUIs();

  const tracker = await createCursorTracker({
    heroCanvas,
    contactCanvas,
    reducedMotion: prefersReducedMotion,
    onProgress: (ratio) => {
      if (loaderFill) loaderFill.style.width = `${Math.round(ratio * 100)}%`;
    },
  });

  window.__trackerDebug = tracker;
  initScrollAnimations(tracker);

  if (loader) {
    loader.classList.add('is-done');
  }
}

boot().catch((err) => {
  console.error('Portfolio boot error:', err);
  const loader = document.getElementById('loader');
  if (loader) loader.classList.add('is-done');
});
