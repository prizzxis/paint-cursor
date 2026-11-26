// ============================================
// Cursor + Canvas Trail + Dynamic Theme System
// ============================================

(function () {
  'use strict';

  // --- Configuration ---
  const TRAIL_RADIUS = 30;
  const TRAIL_DECAY = 0.05;
  const TRAIL_DPR = Math.min(window.devicePixelRatio || 1, 2);

  // --- State ---
  let mouseX = -100, mouseY = -100;
  let cursorX = -100, cursorY = -100;
  let dotX = -100, dotY = -100;
  let isInitialized = false;
  let isMouseInside = false;

  let currentTheme = {
    color: '#b15f2c',
    hover: '#cf8047',
    glow: 'rgba(177, 95, 44, 0.35)',
    soft: 'rgba(177, 95, 44, 0.12)'
  };

  // --- DOM Elements ---
  const cursorEl = document.getElementById('cursor');
  const dotEl = document.getElementById('cursor-dot');
  const canvas = document.getElementById('trail-canvas');
  const ctx = canvas.getContext('2d');

  // --- Dynamic Color Theme Update ---
  function updateTheme(color, hover, glow, soft) {
    currentTheme = { color, hover, glow, soft };
    
    // Update CSS custom properties
    const root = document.documentElement;
    root.style.setProperty('--primary-color', color);
    root.style.setProperty('--primary-hover', hover || color);
    root.style.setProperty('--primary-glow', glow || 'rgba(255, 255, 255, 0.2)');
    root.style.setProperty('--primary-soft', soft || 'rgba(255, 255, 255, 0.08)');
  }

  // --- Canvas & Brush Sizing ---
  const brushRadius = TRAIL_RADIUS * TRAIL_DPR;
  const brushDiam = Math.ceil(brushRadius * 2);
  const brushCanvas = document.createElement('canvas');
  brushCanvas.width = brushDiam;
  brushCanvas.height = brushDiam;
  const brushCtx = brushCanvas.getContext('2d');

  function sizeCanvas() {
    canvas.width = window.innerWidth * TRAIL_DPR;
    canvas.height = window.innerHeight * TRAIL_DPR;
    canvas.style.width = window.innerWidth + 'px';
    canvas.style.height = window.innerHeight + 'px';
  }

  sizeCanvas();
  window.addEventListener('resize', sizeCanvas);

  // --- Trail Points Buffer ---
  const points = [];
  let lastX = null, lastY = null;
  let idle = 0;
  let drawing = false;

  // --- Mouse Listeners ---
  document.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    drawing = true;

    if (!isInitialized) {
      cursorX = mouseX;
      cursorY = mouseY;
      dotX = mouseX;
      dotY = mouseY;
      isInitialized = true;
    }

    if (!isMouseInside) {
      isMouseInside = true;
      cursorEl.classList.add('visible');
      dotEl.classList.add('visible');
    }

    const x = mouseX * TRAIL_DPR;
    const y = mouseY * TRAIL_DPR;

    if (lastX !== null) {
      const dx = x - lastX;
      const dy = y - lastY;
      const dist = Math.hypot(dx, dy);
      const step = Math.max(brushRadius * 0.25, 1);
      const n = Math.min(Math.ceil(dist / step), 60);

      for (let i = 1; i <= n; i++) {
        const t = i / n;
        points.push({ x: lastX + dx * t, y: lastY + dy * t });
      }
    }
    lastX = x;
    lastY = y;
  });

  document.addEventListener('mouseleave', () => {
    isMouseInside = false;
    lastX = null;
    lastY = null;
    cursorEl.classList.remove('visible');
    dotEl.classList.remove('visible');
  });

  document.addEventListener('mouseenter', () => {
    isMouseInside = true;
    cursorEl.classList.add('visible');
    dotEl.classList.add('visible');
  });

  // --- Paint Brush Stamp onto Trail Canvas ---
  function stamp(x, y) {
    const c = brushRadius;

    // 1. Draw radial gradient mask on offscreen canvas
    brushCtx.clearRect(0, 0, brushDiam, brushDiam);
    brushCtx.globalCompositeOperation = 'source-over';
    const grad = brushCtx.createRadialGradient(c, c, 0, c, c, brushRadius);
    grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.4, 'rgba(255, 255, 255, 0.7)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    brushCtx.fillStyle = grad;
    brushCtx.fillRect(0, 0, brushDiam, brushDiam);

    // 2. Tint with current theme trail color
    brushCtx.globalCompositeOperation = 'source-in';
    brushCtx.fillStyle = currentTheme.color;
    brushCtx.fillRect(0, 0, brushDiam, brushDiam);

    // 3. Render onto main canvas
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(brushCanvas, x - c, y - c);
  }

  // --- Animation Loop ---
  function tick() {
    // Smooth cursor interpolation (lerp)
    cursorX += (mouseX - cursorX) * 0.18;
    cursorY += (mouseY - cursorY) * 0.18;
    dotX += (mouseX - dotX) * 0.65;
    dotY += (mouseY - dotY) * 0.65;

    cursorEl.style.left = `${cursorX}px`;
    cursorEl.style.top = `${cursorY}px`;
    dotEl.style.left = `${dotX}px`;
    dotEl.style.top = `${dotY}px`;

    // Trail decay & clear
    if (points.length > 0) {
      idle = 0;
    } else {
      idle++;
      if (idle > 160) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        requestAnimationFrame(tick);
        return;
      }
    }

    const fade = drawing ? TRAIL_DECAY : Math.min(TRAIL_DECAY + idle * 0.003, 0.35);
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = `rgba(0, 0, 0, ${fade})`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (drawing && points.length > 0) {
      const batch = points.splice(0);
      for (let i = 0; i < batch.length; i++) {
        stamp(batch[i].x, batch[i].y);
      }
    }
    drawing = false;

    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  // --- Hover State Detection ---
  function setupHoverTargets() {
    const interactives = document.querySelectorAll('.interactive, a, button, .card, .swatch');
    interactives.forEach((el) => {
      el.addEventListener('mouseenter', () => {
        cursorEl.classList.add('hovering');
        dotEl.classList.add('hovering');
      });
      el.addEventListener('mouseleave', () => {
        cursorEl.classList.remove('hovering');
        dotEl.classList.remove('hovering');
      });
    });
  }
  setupHoverTargets();

  // --- Color Swatches Interaction ---
  const swatches = document.querySelectorAll('.swatch');
  swatches.forEach((swatch) => {
    swatch.addEventListener('click', () => {
      swatches.forEach((s) => s.classList.remove('active'));
      swatch.classList.add('active');

      const color = swatch.dataset.color;
      const hover = swatch.dataset.hover || color;
      const glow = swatch.dataset.glow || 'rgba(255,255,255,0.3)';
      const soft = swatch.dataset.soft || 'rgba(255,255,255,0.1)';

      updateTheme(color, hover, glow, soft);
    });
  });
})();
