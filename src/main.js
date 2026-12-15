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
let activeLenis = null;

function captureUtmParams() {
  const params = new URLSearchParams(window.location.search);
  const utmKeys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];
  const captured = {};
  for (const k of utmKeys) {
    const val = params.get(k);
    if (val) captured[k] = val;
  }
  if (Object.keys(captured).length > 0) {
    try {
      sessionStorage.setItem('fahim_utm', JSON.stringify(captured));
    } catch {
      // Ignore storage errors
    }
  }
}

function getStoredUtm() {
  try {
    return JSON.parse(sessionStorage.getItem('fahim_utm') || '{}');
  } catch {
    return {};
  }
}

function scrollToTarget(selector) {
  const target = document.querySelector(selector);
  if (!target) return;
  if (activeLenis) {
    activeLenis.scrollTo(target);
  } else {
    target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
  }
}

function initEnhancements() {
  captureUtmParams();

  // 1. Dark mode toggle
  const themeBtn = document.getElementById('theme-toggle-btn');
  const applyTheme = (mode) => {
    document.documentElement.setAttribute('data-color-mode', mode);
    themeBtn?.setAttribute('aria-pressed', String(mode === 'dark'));
  };
  try {
    const saved = localStorage.getItem('fahim_theme');
    if (saved === 'dark' || saved === 'light') applyTheme(saved);
  } catch {
    // Ignore storage errors
  }
  themeBtn?.addEventListener('click', () => {
    const next = document.documentElement.getAttribute('data-color-mode') === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try {
      localStorage.setItem('fahim_theme', next);
    } catch {
      // Ignore storage errors
    }
  });

  // 2. Simple cookie banner
  const cookieBanner = document.getElementById('cookie-banner');
  const cookieAccept = document.getElementById('cookie-accept-btn');
  const cookieDecline = document.getElementById('cookie-decline-btn');
  let cookieChoice = '';
  try {
    cookieChoice = localStorage.getItem('fahim_cookie_ok') || '';
  } catch {
    cookieChoice = '';
  }
  if (cookieBanner && !cookieChoice) {
    cookieBanner.hidden = false;
    cookieAccept?.addEventListener('click', () => {
      cookieBanner.hidden = true;
      try {
        localStorage.setItem('fahim_cookie_ok', '1');
      } catch {
        // Ignore storage errors
      }
    });
    cookieDecline?.addEventListener('click', () => {
      cookieBanner.hidden = true;
      try {
        localStorage.setItem('fahim_cookie_ok', 'declined');
        sessionStorage.removeItem('fahim_utm');
      } catch {
        // Ignore storage errors
      }
    });
  }

  // 3. Mobile menu
  const mobileBtn = document.getElementById('mobile-menu-btn');
  const mobileDrawer = document.getElementById('mobile-drawer');
  mobileBtn?.addEventListener('click', () => {
    const isOpen = !mobileDrawer.hidden;
    mobileDrawer.hidden = isOpen;
    mobileBtn.setAttribute('aria-expanded', String(!isOpen));
  });
  mobileDrawer?.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', (e) => {
      const href = link.getAttribute('href');
      if (href?.startsWith('#')) {
        e.preventDefault();
        scrollToTarget(href);
      }
      mobileDrawer.hidden = true;
      mobileBtn?.setAttribute('aria-expanded', 'false');
    });
  });

  // 4. Scroll progress bar & Back to top
  const progressBar = document.getElementById('scroll-progress');
  const backToTop = document.getElementById('back-to-top');
  const updateScrollUI = () => {
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const pct = Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100));
    if (progressBar) progressBar.style.width = `${pct.toFixed(2)}%`;
    if (backToTop) backToTop.hidden = window.scrollY < window.innerHeight * 0.6;
  };
  window.addEventListener('scroll', updateScrollUI, { passive: true });
  updateScrollUI();
  backToTop?.addEventListener('click', () => scrollToTarget('#hero'));

  // 5. Copy email button
  const copyBtn = document.getElementById('copy-email-btn');
  copyBtn?.addEventListener('click', async () => {
    const val = copyBtn.dataset.copy || 'fahimshariar557@gmail.com';
    try {
      await navigator.clipboard.writeText(val);
      copyBtn.textContent = 'Copied!';
    } catch {
      copyBtn.textContent = val;
    }
    setTimeout(() => {
      copyBtn.textContent = 'Copy';
    }, 2000);
  });

  // 6. Expandable FAQ
  document.querySelectorAll('.faq-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      const expanded = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', String(!expanded));
      const panel = btn.nextElementSibling;
      if (panel) panel.hidden = expanded;
    });
  });

  // 7. Modals helper
  const openModal = (id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = false;
  };
  const closeModal = (id) => {
    const el = document.getElementById(id);
    if (el) el.hidden = true;
  };
  document.querySelectorAll('[data-close-modal]').forEach((btn) => {
    btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
  });
  document.querySelectorAll('.modal-backdrop').forEach((backdrop) => {
    backdrop.addEventListener('click', (e) => {
      if (e.target === backdrop) backdrop.hidden = true;
    });
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal-backdrop').forEach((m) => {
        m.hidden = true;
      });
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
      e.preventDefault();
      openModal('search-modal');
      document.getElementById('site-search-input')?.focus();
    }
  });

  // 8. Site search
  const searchIndex = [
    { label: 'Hero — Fahim Shariar', target: '#hero', keys: 'home intro bio resume' },
    { label: 'About — Philosophy & University', target: '#about', keys: 'about daffodil diu dhaka rangpur software engineering' },
    { label: 'Skills — HTML, JS, React, Arduino, Python', target: '#skills', keys: 'skills html css javascript react node arduino esp32 c++ python figma seo' },
    { label: 'Work — Transify Care (Healthcare AI)', target: '#work', keys: 'work project transify care sign language braille speech' },
    { label: 'Work — Autonomous Rescue Rover', target: '#work', keys: 'work project rover arduino esp32 ultrasonic pir dht11' },
    { label: 'Work — Tour Planner BD', target: '#work', keys: 'work project tour planner bd seo travel' },
    { label: 'Experience — Timeline (2023–2026)', target: '#experience', keys: 'experience timeline cmo pleasuretripbd tour planner' },
    { label: 'FAQ — Availability, Tech Stack & Tracker', target: '#faq', keys: 'faq questions internships freelance stack' },
    { label: 'Contact — Email, WhatsApp, GitHub, LinkedIn', target: '#contact', keys: 'contact email whatsapp github linkedin resume' },
  ];
  const searchOpenBtn = document.getElementById('search-open-btn');
  const searchInput = document.getElementById('site-search-input');
  const searchResults = document.getElementById('search-results');

  const renderSearch = (q) => {
    if (!searchResults) return;
    const term = q.trim().toLowerCase();
    const matches = searchIndex.filter(
      (item) => !term || item.label.toLowerCase().includes(term) || item.keys.includes(term)
    );
    const frag = document.createDocumentFragment();
    matches.forEach((item) => {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        closeModal('search-modal');
        scrollToTarget(item.target);
      });
      li.appendChild(btn);
      frag.appendChild(li);
    });
    searchResults.replaceChildren(frag);
  };

  searchOpenBtn?.addEventListener('click', () => {
    openModal('search-modal');
    renderSearch('');
    searchInput?.focus();
  });
  searchInput?.addEventListener('input', (e) => renderSearch(e.target.value));

  // 9. Contact modal, Password visibility toggle, Error/Success states & Confirmation modal
  const openContactModal = () => openModal('contact-modal');
  document.getElementById('hero-talk-btn')?.addEventListener('click', openContactModal);
  document.getElementById('floating-contact-btn')?.addEventListener('click', openContactModal);

  const pwInput = document.getElementById('inq-pass');
  const pwToggle = document.getElementById('pw-toggle-btn');
  pwToggle?.addEventListener('click', () => {
    if (!pwInput) return;
    const isHidden = pwInput.type === 'password';
    pwInput.type = isHidden ? 'text' : 'password';
    pwToggle.textContent = isHidden ? 'Hide' : 'Show';
    pwToggle.setAttribute('aria-pressed', String(isHidden));
  });

  const inquiryForm = document.getElementById('inquiry-form');
  const formError = document.getElementById('form-error');
  const formSuccess = document.getElementById('form-success');
  const confirmSummary = document.getElementById('confirm-summary');
  const confirmSendBtn = document.getElementById('confirm-send-btn');
  let pendingMailto = '';

  inquiryForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    if (formError) formError.hidden = true;
    if (formSuccess) formSuccess.hidden = true;

    const name = document.getElementById('inq-name')?.value.trim() || '';
    const email = document.getElementById('inq-email')?.value.trim() || '';
    const msg = document.getElementById('inq-msg')?.value.trim() || '';
    const pass = pwInput?.value.trim() || '';
    const consent = document.getElementById('inq-consent')?.checked || false;

    if (!name || !email || !msg) {
      if (formError) {
        formError.textContent = 'Please fill in your name, email, and message.';
        formError.hidden = false;
      }
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      if (formError) {
        formError.textContent = 'Please enter a valid email address.';
        formError.hidden = false;
      }
      return;
    }
    if (!consent) {
      if (formError) {
        formError.textContent = 'Please confirm the Privacy Policy and age (13+) consent.';
        formError.hidden = false;
      }
      return;
    }

    const utm = getStoredUtm();
    const utmLine = Object.keys(utm).length ? `\n\nUTM: ${JSON.stringify(utm)}` : '';
    const passLine = pass ? `\nPassphrase: ${pass}` : '';
    const subject = encodeURIComponent(`Portfolio Inquiry from ${name}`);
    const body = encodeURIComponent(`From: ${name} (${email})\n\n${msg}${passLine}${utmLine}`);
    pendingMailto = `mailto:fahimshariar557@gmail.com?subject=${subject}&body=${body}`;

    if (confirmSummary) {
      confirmSummary.textContent = `Open your email client to send this message from ${email} to fahimshariar557@gmail.com?`;
    }
    openModal('confirm-modal');
  });

  confirmSendBtn?.addEventListener('click', () => {
    closeModal('confirm-modal');
    if (pendingMailto) {
      window.location.href = pendingMailto;
    }
    if (formSuccess) {
      formSuccess.textContent = 'Message prepared! Your email app should now open.';
      formSuccess.hidden = false;
    }
    inquiryForm?.reset();
  });
}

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

  const isDesktop = window.matchMedia('(min-width: 769px)').matches;

  // Lenis smooth wheel on desktop; native touch scroll on mobile
  if (isDesktop) {
    const lenis = new Lenis({
      duration: 1.15,
      smoothWheel: true,
    });
    activeLenis = lenis;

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
  } else {
    window.addEventListener(
      'scroll',
      () => {
        if (window.scrollY > 4 && window.scrollY < window.innerHeight * 0.85) {
          tracker.setHeroScrolling(true);
        }
      },
      { passive: true }
    );
  }

  // Smooth anchor navigation
  document.querySelectorAll('a[href^="#"]').forEach((anchor) => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;
      const target = document.querySelector(href);
      if (target) {
        e.preventDefault();
        scrollToTarget(href);
      }
    });
  });

  const mm = gsap.matchMedia();

  // Desktop-only pinned choreography
  mm.add('(min-width: 769px)', () => {
    ScrollTrigger.create({
      trigger: '#hero',
      start: 'top top',
      end: 'bottom top',
      pin: true,
      pinSpacing: false,
    });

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
  });

  // Mobile-only non-pinned word reveal
  mm.add('(max-width: 768px)', () => {
    const wordEls = gsap.utils.toArray('.about-word');
    if (wordEls.length) {
      gsap.to(wordEls, {
        opacity: 1,
        stagger: 0.04,
        duration: 0.4,
        scrollTrigger: {
          trigger: '#about',
          start: 'top 75%',
          once: true,
        },
      });
    }
  });

  // Skills: 4 rows sliding in opposite directions
  gsap.utils.toArray('.skill-row').forEach((row) => {
    const dir = Number(row.dataset.dir || 1);
    gsap.fromTo(
      row,
      { xPercent: dir > 0 ? -10 : 4 },
      {
        xPercent: dir > 0 ? 4 : -10,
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

  // Experience: self-drawing vertical line + rows sliding in
  gsap.to('#timeline-line', {
    height: '100%',
    ease: 'none',
    scrollTrigger: {
      trigger: '.timeline',
      start: 'top 75%',
      end: 'bottom 70%',
      scrub: true,
    },
  });

  gsap.utils.toArray('.timeline-row').forEach((row) => {
    gsap.from(row, {
      x: -24,
      opacity: 0,
      duration: 0.55,
      ease: 'power2.out',
      scrollTrigger: {
        trigger: row,
        start: 'top 88%',
        once: true,
      },
    });
  });

  // Contact: round window pops in with a bounce
  gsap.to('#contact-window', {
    scale: 1,
    opacity: 1,
    duration: 0.75,
    ease: 'back.out(1.7)',
    scrollTrigger: {
      trigger: '#contact',
      start: 'top 88%',
      once: true,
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
  initEnhancements();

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
  document.body.classList.add('is-loaded');
}

boot().catch((err) => {
  console.error('Portfolio boot error:', err);
  const loader = document.getElementById('loader');
  if (loader) loader.classList.add('is-done');
  document.body.classList.add('is-loaded');
});
