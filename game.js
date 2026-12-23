(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  // Logical viewport dimensions (CSS pixels)
  const viewport = {
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
  };

  // Input state
  const keys = new Set();
  const mouse = {
    x: viewport.width * 0.5,
    y: viewport.height * 0.5,
    down: false,
    justPressed: false,
  };

  // Game state
  const state = {
    time: 0,
    fps: 60,
    frameCount: 0,
    fpsTimer: 0,
    player: {
      x: viewport.width * 0.5,
      y: viewport.height * 0.5,
      vx: 0,
      vy: 0,
      radius: 16,
      angle: 0,
      speed: 280,
      acceleration: 1800,
      friction: 6.5,
      pulseCooldown: 0,
    },
    pulses: [],
    stars: [],
  };

  function initStars() {
    const count = Math.floor((viewport.width * viewport.height) / 9000);
    state.stars = [];
    for (let i = 0; i < count; i++) {
      state.stars.push({
        x: Math.random() * viewport.width,
        y: Math.random() * viewport.height,
        size: Math.random() * 1.6 + 0.4,
        alpha: Math.random() * 0.6 + 0.2,
        twinkleSpeed: Math.random() * 2 + 0.8,
        phase: Math.random() * Math.PI * 2,
      });
    }
  }

  function resize() {
    const prevW = viewport.width;
    const prevH = viewport.height;

    viewport.width = window.innerWidth;
    viewport.height = window.innerHeight;
    viewport.dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.floor(viewport.width * viewport.dpr);
    canvas.height = Math.floor(viewport.height * viewport.dpr);

    ctx.setTransform(viewport.dpr, 0, 0, viewport.dpr, 0, 0);

    // Keep player proportionally positioned on resize
    if (prevW > 0 && prevH > 0) {
      state.player.x = (state.player.x / prevW) * viewport.width;
      state.player.y = (state.player.y / prevH) * viewport.height;
    }

    initStars();
  }

  // Keyboard listeners
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      e.preventDefault();
    }
    keys.add(code);
  });

  window.addEventListener('keyup', (e) => {
    keys.delete(e.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
    mouse.down = false;
  });

  // Mouse listeners
  function updateMousePos(e) {
    const rect = canvas.getBoundingClientRect();
    mouse.x = e.clientX - rect.left;
    mouse.y = e.clientY - rect.top;
  }

  canvas.addEventListener('mousemove', updateMousePos);

  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 0) {
      updateMousePos(e);
      mouse.down = true;
      mouse.justPressed = true;
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button === 0) {
      mouse.down = false;
    }
  });

  window.addEventListener('resize', resize);

  function spawnPulse(x, y, angle) {
    state.pulses.push({
      x,
      y,
      vx: Math.cos(angle) * 520,
      vy: Math.sin(angle) * 520,
      radius: 5,
      life: 0,
      maxLife: 1.2,
    });
  }

  function update(dt) {
    state.time += dt;

    // FPS counter
    state.frameCount++;
    state.fpsTimer += dt;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
    }

    const p = state.player;

    // Keyboard movement vector
    let ix = 0;
    let iy = 0;
    if (keys.has('KeyW') || keys.has('ArrowUp')) iy -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) iy += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;

    if (ix !== 0 || iy !== 0) {
      const len = Math.hypot(ix, iy);
      ix /= len;
      iy /= len;
      p.vx += ix * p.acceleration * dt;
      p.vy += iy * p.acceleration * dt;
    }

    // Apply damping
    const damping = Math.exp(-p.friction * dt);
    p.vx *= damping;
    p.vy *= damping;

    // Clamp max speed
    const speed = Math.hypot(p.vx, p.vy);
    if (speed > p.speed) {
      p.vx = (p.vx / speed) * p.speed;
      p.vy = (p.vy / speed) * p.speed;
    }

    p.x += p.vx * dt;
    p.y += p.vy * dt;

    // Keep player inside viewport bounds
    const pad = p.radius + 8;
    p.x = Math.max(pad, Math.min(viewport.width - pad, p.x));
    p.y = Math.max(pad, Math.min(viewport.height - pad, p.y));

    // Aim toward mouse
    p.angle = Math.atan2(mouse.y - p.y, mouse.x - p.x);

    // Fire quadrupole pulse on click or Space
    p.pulseCooldown = Math.max(0, p.pulseCooldown - dt);
    if ((mouse.down || mouse.justPressed || keys.has('Space')) && p.pulseCooldown <= 0) {
      spawnPulse(
        p.x + Math.cos(p.angle) * (p.radius + 6),
        p.y + Math.sin(p.angle) * (p.radius + 6),
        p.angle
      );
      p.pulseCooldown = 0.16;
    }
    mouse.justPressed = false;

    // Update pulses
    for (let i = state.pulses.length - 1; i >= 0; i--) {
      const pulse = state.pulses[i];
      pulse.x += pulse.vx * dt;
      pulse.y += pulse.vy * dt;
      pulse.life += dt;

      if (
        pulse.life >= pulse.maxLife ||
        pulse.x < -20 ||
        pulse.x > viewport.width + 20 ||
        pulse.y < -20 ||
        pulse.y > viewport.height + 20
      ) {
        state.pulses.splice(i, 1);
      }
    }
  }

  function renderBackground() {
    ctx.fillStyle = '#05070d';
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    // Subtle eclipse ambient glow at center
    const cx = viewport.width * 0.5;
    const cy = viewport.height * 0.5;
    const maxR = Math.max(viewport.width, viewport.height) * 0.45;
    const grad = ctx.createRadialGradient(cx, cy, 10, cx, cy, maxR);
    grad.addColorStop(0, 'rgba(38, 56, 110, 0.14)');
    grad.addColorStop(0.5, 'rgba(18, 24, 48, 0.06)');
    grad.addColorStop(1, 'rgba(5, 7, 13, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewport.width, viewport.height);

    // Stars
    for (const s of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * s.twinkleSpeed + s.phase);
      ctx.fillStyle = `rgba(210, 225, 255, ${s.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderPulses() {
    for (const pulse of state.pulses) {
      const alpha = 1 - pulse.life / pulse.maxLife;
      ctx.save();
      ctx.fillStyle = `rgba(110, 231, 255, ${alpha})`;
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pulse.x, pulse.y, pulse.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  function renderPlayer() {
    const p = state.player;

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.angle);

    // Quadrupole outer ring
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 7, 0, Math.PI * 2);
    ctx.stroke();

    // 4-pole nodes
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + state.time * 1.4;
      const nx = Math.cos(a) * (p.radius + 7);
      const ny = Math.sin(a) * (p.radius + 7);
      ctx.fillStyle = i % 2 === 0 ? '#38bdf8' : '#f472b6';
      ctx.beginPath();
      ctx.arc(nx, ny, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Core vessel
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#e0f2fe';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.radius, 0);
    ctx.lineTo(-p.radius * 0.75, -p.radius * 0.7);
    ctx.lineTo(-p.radius * 0.4, 0);
    ctx.lineTo(-p.radius * 0.75, p.radius * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.restore();
  }

  function renderReticle() {
    ctx.save();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function renderHUD() {
    ctx.save();
    ctx.font = '600 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.fillText('G1349: ECLIPSE QUADRUPOLE', 18, 28);

    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.8)';
    ctx.fillText(
      `FPS ${state.fps}  |  ${Math.round(viewport.width)}x${Math.round(viewport.height)}  |  WASD / Arrows: Move  |  Mouse / Space: Pulse`,
      18,
      48
    );
    ctx.restore();
  }

  function render() {
    renderBackground();
    renderPulses();
    renderPlayer();
    renderReticle();
    renderHUD();
  }

  let lastTime = performance.now();
  function loop(now) {
    const dt = Math.min((now - lastTime) / 1000, 0.05);
    lastTime = now;

    update(dt);
    render();

    requestAnimationFrame(loop);
  }

  // Initialize and start
  resize();
  requestAnimationFrame(loop);
})();
