/**
 * Canvas Cursor-Tracker Engine
 * Never plays or seeks a <video>; draws exactly ONE decoded WebP still per tick.
 */

const EASE_PER_60FPS = 0.16;
const MAX_DEG_PER_SEC = 420;
const IDLE_DEG_PER_SEC = 26;
const SPOKE_FPS = 40;
const CENTER_RADIUS_RATIO = 0.12;

function normalizeAngle(deg) {
  return ((deg % 360) + 360) % 360;
}

function shortestAngleDiff(fromDeg, toDeg) {
  return ((toDeg - fromDeg + 540) % 360) - 180;
}

export async function createCursorTracker({
  heroCanvas,
  contactCanvas,
  onProgress,
  reducedMotion = false,
}) {
  const res = await fetch('/frames/frames.json');
  if (!res.ok) throw new Error('Failed to load /frames/frames.json');
  const manifest = await res.json();

  if (manifest.bgColor) {
    document.documentElement.style.setProperty('--wall', manifest.bgColor);
  }

  // Load & decode every still before showing the page
  const uniqueFiles = new Set([manifest.center]);
  for (const f of manifest.frames) uniqueFiles.add(f.file);
  if (manifest.spokes?.up?.frames) {
    for (const f of manifest.spokes.up.frames) uniqueFiles.add(f);
  }

  const imageMap = new Map();
  let loaded = 0;
  const totalToLoad = uniqueFiles.size;

  await Promise.all(
    Array.from(uniqueFiles).map(async (file) => {
      const img = new Image();
      img.src = `/frames/${file}`;
      try {
        await img.decode();
      } catch {
        // Fallback if decode rejects on already-loaded image
        await new Promise((resolve) => {
          if (img.complete) return resolve();
          img.onload = resolve;
          img.onerror = resolve;
        });
      }
      imageMap.set(file, img);
      loaded += 1;
      onProgress?.(loaded / totalToLoad);
    })
  );

  // Build 0.5-degree lookup table (720 entries)
  const lut = new Array(720);
  for (let i = 0; i < 720; i++) {
    const queryAngle = i * 0.5;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let j = 0; j < manifest.frames.length; j++) {
      const d = Math.abs(shortestAngleDiff(queryAngle, manifest.frames[j].angle));
      if (d < bestDist) {
        bestDist = d;
        bestIdx = j;
      }
    }
    lut[i] = bestIdx;
  }

  const centerImg = imageMap.get(manifest.center);
  const circleImgs = manifest.frames.map((f) => imageMap.get(f.file));
  const spokeUpImgs = (manifest.spokes?.up?.frames || []).map((f) => imageMap.get(f));
  const faceNorm = manifest.faceCenter || { x: 0.5, y: 0.44 };

  // State
  let hasMoved = false;
  let pointerX = window.innerWidth * 0.58;
  let pointerY = window.innerHeight * 0.44;
  let currentAngle = 270;
  let idleAngle = 270;
  let isHeroScrolling = false;
  let scrollDownTimer = null;

  // Spoke state: 'circle' | 'to_center' | 'to_up' | 'center'
  let mode = 'idle';
  let spokePos = 0; // float index in spokeUpImgs

  function lookupFrameIndex(angleDeg) {
    const idx = Math.round(normalizeAngle(angleDeg) * 2) % 720;
    return lut[idx];
  }

  function getHeroFaceScreenPos() {
    const rect = heroCanvas.getBoundingClientRect();
    // Hero portrait is nudged slightly right (+8% of width) so bottom-left text has breathing room
    const nudgeX = rect.width * 0.08;
    const imgAspect = centerImg.naturalWidth / centerImg.naturalHeight;
    const boxAspect = rect.width / rect.height;
    let drawW, drawH, drawX, drawY;
    if (boxAspect > imgAspect) {
      drawW = rect.width;
      drawH = rect.width / imgAspect;
      drawX = nudgeX;
      drawY = (rect.height - drawH) * 0.5;
    } else {
      drawH = rect.height;
      drawW = rect.height * imgAspect;
      drawX = (rect.width - drawW) * 0.5 + nudgeX;
      drawY = 0;
    }
    return {
      x: rect.left + drawX + drawW * faceNorm.x,
      y: rect.top + drawY + drawH * faceNorm.y,
      drawX,
      drawY,
      drawW,
      drawH,
      rect,
    };
  }

  function drawCover(canvas, img, { nudgeXRatio = 0, zoom = 1 } = {}) {
    if (!canvas || !img) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (w === 0 || h === 0) return;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.fillStyle = manifest.bgColor || '#E39E17';
    ctx.fillRect(0, 0, w, h);

    const imgAspect = img.naturalWidth / img.naturalHeight;
    const boxAspect = w / h;
    let drawW, drawH;
    if (boxAspect > imgAspect) {
      drawW = w * zoom;
      drawH = (w / imgAspect) * zoom;
    } else {
      drawH = h * zoom;
      drawW = h * imgAspect * zoom;
    }

    const drawX = (w - drawW) * 0.5 + w * nudgeXRatio;
    const drawY = (h - drawH) * (zoom > 1 ? 0.34 : 0.5);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);
  }

  function stepAngleToward(targetAngle, dt) {
    const diff = shortestAngleDiff(currentAngle, targetAngle);
    const easeFactor = 1 - Math.pow(1 - EASE_PER_60FPS, dt * 60);
    let delta = diff * easeFactor;
    const maxStep = MAX_DEG_PER_SEC * dt;
    if (Math.abs(delta) > maxStep) {
      delta = Math.sign(delta) * maxStep;
    }
    currentAngle = normalizeAngle(currentAngle + delta);
  }

  /**
   * Advance one simulation tick and return the active frame label (for deterministic testing).
   */
  function stepTick(dt, testCursor = null) {
    if (reducedMotion) {
      drawCover(heroCanvas, centerImg, { nudgeXRatio: 0.08, zoom: 1 });
      drawCover(contactCanvas, centerImg, { nudgeXRatio: 0, zoom: 2.35 });
      return 'center.webp';
    }

    const cx = testCursor ? testCursor.x : pointerX;
    const cy = testCursor ? testCursor.y : pointerY;
    const active = testCursor ? true : hasMoved;

    let chosenImg = centerImg;
    let chosenLabel = 'center.webp';

    if (isHeroScrolling) {
      mode = 'circle';
      stepAngleToward(90, dt); // Look down while scrolling hero
      const idx = lookupFrameIndex(currentAngle);
      chosenImg = circleImgs[idx];
      chosenLabel = manifest.frames[idx].file;
    } else if (!active) {
      // Idle slow circle look-around before first mouse move
      idleAngle = normalizeAngle(idleAngle + IDLE_DEG_PER_SEC * dt);
      currentAngle = idleAngle;
      const idx = lookupFrameIndex(currentAngle);
      chosenImg = circleImgs[idx];
      chosenLabel = manifest.frames[idx].file;
    } else {
      // Determine active face center (contact canvas if visible in bottom viewport, else hero)
      const contactRect = contactCanvas?.getBoundingClientRect();
      const useContact = contactRect && contactRect.top < window.innerHeight * 0.85;
      let faceX, faceY;
      if (useContact) {
        faceX = contactRect.left + contactRect.width * 0.5;
        faceY = contactRect.top + contactRect.height * 0.5;
      } else {
        const heroPos = getHeroFaceScreenPos();
        faceX = heroPos.x;
        faceY = heroPos.y;
      }

      const dx = cx - faceX;
      const dy = cy - faceY;
      const dist = Math.hypot(dx, dy);
      const centerThreshold = Math.min(window.innerWidth, window.innerHeight) * CENTER_RADIUS_RATIO;
      const targetAngle = normalizeAngle((Math.atan2(dy, dx) * 180) / Math.PI);
      const inUpperHalf = targetAngle >= 210 && targetAngle <= 330;

      if (dist <= centerThreshold) {
        if (spokeUpImgs.length > 1 && mode !== 'center' && (inUpperHalf || Math.abs(shortestAngleDiff(currentAngle, 270)) < 45)) {
          if (mode !== 'to_center') {
            mode = 'to_center';
            spokePos = spokeUpImgs.length - 1;
          }
          spokePos = Math.max(0, spokePos - SPOKE_FPS * dt);
          const sIdx = Math.round(spokePos);
          chosenImg = spokeUpImgs[sIdx];
          chosenLabel = manifest.spokes.up.frames[sIdx];
          if (spokePos <= 0.01) {
            mode = 'center';
            chosenImg = centerImg;
            chosenLabel = 'center.webp';
          }
        } else {
          mode = 'center';
          chosenImg = centerImg;
          chosenLabel = 'center.webp';
        }
      } else {
        if (spokeUpImgs.length > 1 && (mode === 'center' || mode === 'to_center') && inUpperHalf) {
          mode = 'to_up';
          if (mode === 'center') spokePos = 0;
          spokePos = Math.min(spokeUpImgs.length - 1, spokePos + SPOKE_FPS * dt);
          const sIdx = Math.round(spokePos);
          chosenImg = spokeUpImgs[sIdx];
          chosenLabel = manifest.spokes.up.frames[sIdx];
          currentAngle = 270;
          if (spokePos >= spokeUpImgs.length - 1.01) {
            mode = 'circle';
          }
        } else {
          mode = 'circle';
          stepAngleToward(targetAngle, dt);
          const idx = lookupFrameIndex(currentAngle);
          chosenImg = circleImgs[idx];
          chosenLabel = manifest.frames[idx].file;
        }
      }
    }

    drawCover(heroCanvas, chosenImg, { nudgeXRatio: 0.08, zoom: 1 });
    drawCover(contactCanvas, chosenImg, { nudgeXRatio: 0, zoom: 2.35 });
    return chosenLabel;
  }

  function onPointerMove(e) {
    hasMoved = true;
    pointerX = e.clientX;
    pointerY = e.clientY;
  }

  function setHeroScrolling(active) {
    if (active) {
      isHeroScrolling = true;
      clearTimeout(scrollDownTimer);
      scrollDownTimer = setTimeout(() => {
        isHeroScrolling = false;
      }, 220);
    }
  }

  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerMove, { passive: true });

  // Animation loop
  let rafId = 0;
  let lastTs = performance.now();
  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
    lastTs = now;
    stepTick(dt);
    if (!reducedMotion) {
      rafId = requestAnimationFrame(loop);
    }
  }

  if (reducedMotion) {
    stepTick(1 / 60);
  } else {
    rafId = requestAnimationFrame(loop);
  }

  return {
    stepTick,
    setHeroScrolling,
    manifest,
    destroy() {
      cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerMove);
    },
  };
}
