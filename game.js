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
      y: viewport.height * 0.72,
      vx: 0,
      vy: 0,
      radius: 15,
      angle: -Math.PI / 2,
      speed: 290,
      acceleration: 1900,
      friction: 6.5,
      pulseCooldown: 0,
    },
    pulses: [],
    stars: [],
    motes: [],
  };

  function initStars() {
    const count = Math.floor((viewport.width * viewport.height) / 7500);
    state.stars = [];
    for (let i = 0; i < count; i++) {
      state.stars.push({
        x: Math.random() * viewport.width,
        y: Math.random() * viewport.height,
        size: Math.random() * 1.7 + 0.4,
        alpha: Math.random() * 0.65 + 0.2,
        twinkleSpeed: Math.random() * 2.2 + 0.6,
        phase: Math.random() * Math.PI * 2,
        hue: Math.random() > 0.75 ? '180, 235, 255' : Math.random() > 0.5 ? '196, 181, 253' : '226, 232, 240',
      });
    }

    const moteCount = 28;
    state.motes = [];
    for (let i = 0; i < moteCount; i++) {
      state.motes.push({
        x: Math.random() * viewport.width,
        y: Math.random() * viewport.height,
        vx: (Math.random() - 0.5) * 14,
        vy: -Math.random() * 12 - 4,
        size: Math.random() * 2 + 1,
        alpha: Math.random() * 0.4 + 0.15,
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
      vx: Math.cos(angle) * 540,
      vy: Math.sin(angle) * 540,
      radius: 4.5,
      life: 0,
      maxLife: 1.25,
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

    // Update ambient motes
    for (const m of state.motes) {
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      if (m.y < -10) {
        m.y = viewport.height + 10;
        m.x = Math.random() * viewport.width;
      }
      if (m.x < -10) m.x = viewport.width + 10;
      if (m.x > viewport.width + 10) m.x = -10;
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
    const w = viewport.width;
    const h = viewport.height;

    // Deep navy-to-indigo base gradient
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, '#040612');
    bgGrad.addColorStop(0.55, '#080c24');
    bgGrad.addColorStop(1, '#0d0924');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Subtle animated nebula glows (purple, blue, cyan)
    const driftX = Math.sin(state.time * 0.18) * w * 0.04;
    const driftY = Math.cos(state.time * 0.14) * h * 0.03;

    const nebula1 = ctx.createRadialGradient(
      w * 0.3 + driftX,
      h * 0.32 + driftY,
      10,
      w * 0.3 + driftX,
      h * 0.32 + driftY,
      Math.max(w, h) * 0.42
    );
    nebula1.addColorStop(0, 'rgba(139, 92, 246, 0.14)');
    nebula1.addColorStop(0.5, 'rgba(59, 130, 246, 0.06)');
    nebula1.addColorStop(1, 'rgba(4, 6, 18, 0)');
    ctx.fillStyle = nebula1;
    ctx.fillRect(0, 0, w, h);

    const nebula2 = ctx.createRadialGradient(
      w * 0.72 - driftX,
      h * 0.42 - driftY,
      10,
      w * 0.72 - driftX,
      h * 0.42 - driftY,
      Math.max(w, h) * 0.38
    );
    nebula2.addColorStop(0, 'rgba(34, 211, 238, 0.12)');
    nebula2.addColorStop(0.55, 'rgba(37, 99, 235, 0.05)');
    nebula2.addColorStop(1, 'rgba(4, 6, 18, 0)');
    ctx.fillStyle = nebula2;
    ctx.fillRect(0, 0, w, h);

    // Twinkling stars
    for (const s of state.stars) {
      const twinkle = 0.55 + 0.45 * Math.sin(state.time * s.twinkleSpeed + s.phase);
      ctx.fillStyle = `rgba(${s.hue}, ${s.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }

    // Floating ambient energy motes
    for (const m of state.motes) {
      const pulse = 0.6 + 0.4 * Math.sin(state.time * 2 + m.phase);
      ctx.fillStyle = `rgba(103, 232, 249, ${m.alpha * pulse})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function renderObservatoryDome() {
    const w = viewport.width;
    const h = viewport.height;
    const cx = w * 0.5;
    const domeRadius = Math.max(w, h) * 0.68;

    ctx.save();

    // Subtle dome rib arches in background
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.ellipse(cx, h * 0.92, w * (0.48 + Math.abs(i) * 0.06), domeRadius * 0.85, i * 0.12, Math.PI, Math.PI * 2);
      ctx.stroke();
    }

    // Left & Right Observatory Dome Balconies
    const balconyY = h * 0.58;
    const balconyW = Math.min(200, w * 0.22);

    const drawBalcony = (isRight) => {
      ctx.save();
      const x0 = isRight ? w : 0;
      const dir = isRight ? -1 : 1;

      // Balcony deck silhouette
      ctx.fillStyle = '#0b1026';
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x0, balconyY);
      ctx.lineTo(x0 + dir * balconyW, balconyY + 18);
      ctx.lineTo(x0 + dir * (balconyW - 24), balconyY + 46);
      ctx.lineTo(x0, balconyY + 52);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Glowing cyan railing strip
      ctx.strokeStyle = 'rgba(34, 211, 238, 0.75)';
      ctx.lineWidth = 2;
      ctx.shadowColor = '#22d3ee';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.moveTo(x0, balconyY - 12);
      ctx.lineTo(x0 + dir * (balconyW - 4), balconyY + 6);
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Railing posts & indicator lights
      for (let i = 1; i <= 4; i++) {
        const t = i / 4.5;
        const px = x0 + dir * balconyW * t;
        const pyTop = balconyY - 12 + 18 * t;
        const pyBot = balconyY + 18 * t;
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(px, pyTop);
        ctx.lineTo(px, pyBot);
        ctx.stroke();

        // Subtle pulsing beacon
        const glow = 0.5 + 0.5 * Math.sin(state.time * 2.5 + i + (isRight ? 1.5 : 0));
        ctx.fillStyle = i % 2 === 0 ? `rgba(168, 85, 247, ${0.5 + glow * 0.5})` : `rgba(34, 211, 238, ${0.5 + glow * 0.5})`;
        ctx.beginPath();
        ctx.arc(px, pyTop, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    };

    drawBalcony(false);
    drawBalcony(true);

    ctx.restore();
  }

  function renderIonTube() {
    const w = viewport.width;
    const h = viewport.height;

    const p0 = { x: w * 0.08, y: h * 0.2 };
    const p1 = { x: w * 0.32, y: h * 0.08 };
    const p2 = { x: w * 0.68, y: h * 0.36 };
    const p3 = { x: w * 0.92, y: h * 0.22 };

    ctx.save();

    // Outer glass/metallic casing
    ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
    ctx.stroke();

    // Inner glowing plasma stream
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = 7;
    ctx.shadowColor = '#06b6d4';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.bezierCurveTo(p1.x, p1.y, p2.x, p2.y, p3.x, p3.y);
    ctx.stroke();

    // Animated ion packets traveling along the bezier curve
    const packetCount = 5;
    for (let i = 0; i < packetCount; i++) {
      const t = ((state.time * 0.22 + i / packetCount) % 1);
      const mt = 1 - t;
      const x =
        mt * mt * mt * p0.x +
        3 * mt * mt * t * p1.x +
        3 * mt * t * t * p2.x +
        t * t * t * p3.x;
      const y =
        mt * mt * mt * p0.y +
        3 * mt * mt * t * p1.y +
        3 * mt * t * t * p2.y +
        t * t * t * p3.y;

      ctx.fillStyle = '#e0f2fe';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function renderQuadrupoles() {
    const w = viewport.width;
    const h = viewport.height;
    const cx = w * 0.5;
    const cy = h * 0.46;
    const rx = Math.min(230, w * 0.26);
    const ry = Math.min(145, h * 0.2);

    const positions = [
      { x: cx - rx, y: cy - ry },
      { x: cx + rx, y: cy - ry },
      { x: cx - rx, y: cy + ry },
      { x: cx + rx, y: cy + ry },
    ];

    ctx.save();

    for (let idx = 0; idx < positions.length; idx++) {
      const q = positions[idx];

      // Energy tether toward central crystal
      const tetherAlpha = 0.16 + 0.1 * Math.sin(state.time * 3 + idx);
      ctx.strokeStyle = idx % 2 === 0 ? `rgba(56, 189, 248, ${tetherAlpha})` : `rgba(168, 85, 247, ${tetherAlpha})`;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 6]);
      ctx.lineDashOffset = -state.time * 24;
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Quadrupole device housing
      ctx.save();
      ctx.translate(q.x, q.y);

      ctx.fillStyle = '#0c132c';
      ctx.strokeStyle = 'rgba(99, 102, 241, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4 magnetic poles
      for (let p = 0; p < 4; p++) {
        const a = (p * Math.PI) / 2 + state.time * 0.9 * (idx % 2 === 0 ? 1 : -1);
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 14;
        ctx.fillStyle = p % 2 === 0 ? '#22d3ee' : '#a855f7';
        ctx.shadowColor = p % 2 === 0 ? '#22d3ee' : '#a855f7';
        ctx.shadowBlur = 8;
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }

    ctx.restore();
  }

  function renderTiltingBeamAndCrystal() {
    const cx = viewport.width * 0.5;
    const cy = viewport.height * 0.46;
    const beamLength = Math.min(260, viewport.width * 0.34);
    const tiltAngle = Math.sin(state.time * 0.85) * 0.14;

    ctx.save();
    ctx.translate(cx, cy);

    // Tilting beam
    ctx.save();
    ctx.rotate(tiltAngle);

    const beamGrad = ctx.createLinearGradient(-beamLength * 0.5, 0, beamLength * 0.5, 0);
    beamGrad.addColorStop(0, '#1e1b4b');
    beamGrad.addColorStop(0.5, '#1e3a8a');
    beamGrad.addColorStop(1, '#1e1b4b');

    ctx.fillStyle = beamGrad;
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-beamLength * 0.5, -7, beamLength, 14, 7);
    ctx.fill();
    ctx.stroke();

    // Glowing end nodes on the tilting beam
    for (const dir of [-1, 1]) {
      ctx.fillStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(dir * (beamLength * 0.5 - 8), 0, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Glowing Crystal at the pivot
    const pulse = 1 + 0.08 * Math.sin(state.time * 3.2);
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, 56 * pulse);
    aura.addColorStop(0, 'rgba(103, 232, 249, 0.65)');
    aura.addColorStop(0.45, 'rgba(168, 85, 247, 0.28)');
    aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, 56 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Crystal facets
    ctx.save();
    ctx.scale(pulse, pulse);
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 18;

    const crystalGrad = ctx.createLinearGradient(0, -24, 0, 24);
    crystalGrad.addColorStop(0, '#e0f2fe');
    crystalGrad.addColorStop(0.5, '#38bdf8');
    crystalGrad.addColorStop(1, '#9333ea');

    ctx.fillStyle = crystalGrad;
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(15, 0);
    ctx.lineTo(0, 24);
    ctx.lineTo(-15, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Inner facet line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, -24);
    ctx.lineTo(0, 24);
    ctx.moveTo(-15, 0);
    ctx.lineTo(15, 0);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
  }

  function renderPulses() {
    for (const pulse of state.pulses) {
      const alpha = 1 - pulse.life / pulse.maxLife;
      ctx.save();
      ctx.fillStyle = `rgba(103, 232, 249, ${alpha})`;
      ctx.shadowColor = '#22d3ee';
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
    ctx.strokeStyle = 'rgba(125, 211, 252, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, p.radius + 7, 0, Math.PI * 2);
    ctx.stroke();

    // 4-pole nodes
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + state.time * 1.6;
      const nx = Math.cos(a) * (p.radius + 7);
      const ny = Math.sin(a) * (p.radius + 7);
      ctx.fillStyle = i % 2 === 0 ? '#22d3ee' : '#c084fc';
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
    ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mouse.x, mouse.y, 10, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  function renderHUD() {
    ctx.save();
    ctx.font = '600 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.9)';
    ctx.fillText('G1349: ECLIPSE QUADRUPOLE', 18, 28);

    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.fillText(
      `FPS ${state.fps}  |  ${Math.round(viewport.width)}x${Math.round(viewport.height)}  |  WASD / Arrows: Move  |  Mouse / Space: Pulse`,
      18,
      48
    );
    ctx.restore();
  }

  function render() {
    renderBackground();
    renderObservatoryDome();
    renderIonTube();
    renderQuadrupoles();
    renderTiltingBeamAndCrystal();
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
