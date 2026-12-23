(() => {
  'use strict';

  const canvas = document.getElementById('gameCanvas');
  const ctx = canvas.getContext('2d');

  const overlay = document.getElementById('levelOverlay');
  const overlayBadge = document.getElementById('overlayBadge');
  const overlayTitle = document.getElementById('overlayTitle');
  const overlaySubtitle = document.getElementById('overlaySubtitle');
  const overlayStats = document.getElementById('overlayStats');
  const unlockLevel2Btn = document.getElementById('unlockLevel2Btn');
  const retryLevelBtn = document.getElementById('retryLevelBtn');
  const winMenuBtn = document.getElementById('winMenuBtn');

  const mainMenuOverlay = document.getElementById('mainMenuOverlay');
  const levelSelectGrid = document.getElementById('levelSelectGrid');
  const toggleSfxBtn = document.getElementById('toggleSfxBtn');
  const toggleMusicBtn = document.getElementById('toggleMusicBtn');
  const toggleHelpBtn = document.getElementById('toggleHelpBtn');
  const toggleCreditsBtn = document.getElementById('toggleCreditsBtn');
  const menuInfoBox = document.getElementById('menuInfoBox');

  const pauseOverlay = document.getElementById('pauseOverlay');
  const resumeBtn = document.getElementById('resumeBtn');
  const restartPauseBtn = document.getElementById('restartPauseBtn');
  const pauseMenuBtn = document.getElementById('pauseMenuBtn');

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
    selectedQuadrupole: 0,
    hoveredQuadrupole: -1,
    quadrupoles: [
      { id: 1, label: 'Q1', alignment: 1, configA: 1, configB: -1, flash: 0, ring: 0, cooldown: 0, x: 0, y: 0 },
      { id: 2, label: 'Q2', alignment: -1, configA: -1, configB: 1, flash: 0, ring: 0, cooldown: 0, x: 0, y: 0 },
      { id: 3, label: 'Q3', alignment: 1, configA: 1, configB: -1, flash: 0, ring: 0, cooldown: 0, x: 0, y: 0 },
      { id: 4, label: 'Q4', alignment: -1, configA: -1, configB: 1, flash: 0, ring: 0, cooldown: 0, x: 0, y: 0 },
    ],
    resourceStats: {
      adjustments: 0,
      energySpent: 0,
      inefficient: 0,
    },
    alternator: {
      activeConfig: 'A', // 'A' | 'B'
      interval: 3.0,
      timer: 0,
    },
    storm: {
      cycleTime: 6.0, // starts mid-calm so players have time before first storm
      period: 20,
      duration: 5.5,
      warningLead: 3.5,
      active: false,
      warning: false,
      intensity: 0,
    },
    beam: {
      angle: 0,
      angularVel: 0,
      maxAngle: 0.45,
      crystalPos: 0, // -1 (left) to +1 (right)
      crystalVel: 0,
      warningCooldown: 0,
    },
    ionFocus: {
      coherence: 0.5,
      netPolarity: 0,
    },
    ionParticles: [],
    ionFeedback: [],
    ionSpawnTimer: 0.5,
    ionStats: {
      passed: 0,
      missed: 0,
      byColor: { cyan: 0, violet: 0, amber: 0, emerald: 0 },
    },
    obstacles: [],
    solar: {
      cycleTime: 0,
      cycleDuration: 22,
      energy: 100,
      coreShadow: 0,
      warningActive: false,
      lowEnergyFlash: 0,
    },
    energyPopups: [],
    level: {
      number: 1,
      name: 'Observatory Awakening',
      phase: 'menu', // 'menu' | 'playing' | 'paused' | 'won' | 'lost'
      requiredIons: 8,
      crystalStability: 100,
      elapsedTime: 0,
      timeLimit: 0,
      score: 0,
      level2Unlocked: false,
      level3Unlocked: false,
      level4Unlocked: false,
      level5Unlocked: false,
    },
    tutorial: {
      step: 0, // 0: select, 1: align, 2: guide & protect, 3: done
      stepTimer: 0,
    },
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
    updateQuadrupolePositions();
  }

  function updateQuadrupolePositions() {
    const w = viewport.width;
    const h = viewport.height;
    const cx = w * 0.5;
    const cy = h * 0.46;
    const rx = Math.min(230, w * 0.26);
    const ry = Math.min(145, h * 0.2);

    const coords = [
      { x: cx - rx, y: cy - ry },
      { x: cx + rx, y: cy - ry },
      { x: cx - rx, y: cy + ry },
      { x: cx + rx, y: cy + ry },
    ];

    for (let i = 0; i < 4; i++) {
      state.quadrupoles[i].x = coords[i].x;
      state.quadrupoles[i].y = coords[i].y;
    }
  }

  const ADJUST_ENERGY_COST = 8;
  const ADJUST_COOLDOWN = 0.45;

  function adjustQuadrupole(index, delta) {
    if (state.level.phase !== 'playing') return;
    const q = state.quadrupoles[index];
    if (!q) return;

    if (q.cooldown > 0) {
      state.resourceStats.inefficient++;
      state.energyPopups.push({
        x: q.x,
        y: q.y - 26,
        text: 'COOLDOWN',
        life: 0,
        maxLife: 0.7,
        color: '#94a3b8',
      });
      return;
    }

    const next = Math.max(-3, Math.min(3, q.alignment + delta));
    if (next === q.alignment) {
      q.flash = 0.5;
      state.resourceStats.inefficient++;
      state.energyPopups.push({
        x: q.x,
        y: q.y - 26,
        text: 'AT LIMIT',
        life: 0,
        maxLife: 0.75,
        color: '#f59e0b',
      });
      return;
    }

    if (state.solar.energy < ADJUST_ENERGY_COST) {
      state.solar.lowEnergyFlash = 1.0;
      q.flash = 0.6;
      state.energyPopups.push({
        x: q.x,
        y: q.y - 26,
        text: 'LOW ENERGY',
        life: 0,
        maxLife: 0.9,
        color: '#f43f5e',
      });
      return;
    }

    state.solar.energy = Math.max(0, state.solar.energy - ADJUST_ENERGY_COST);
    state.resourceStats.adjustments++;
    state.resourceStats.energySpent += ADJUST_ENERGY_COST;
    q.alignment = next;
    q.cooldown = ADJUST_COOLDOWN;
    if (state.alternator.activeConfig === 'A') {
      q.configA = next;
    } else {
      q.configB = next;
    }
    // Always give tactile visual feedback on adjustment
    q.flash = 1.0;
    q.ring = 1.0;
    playSfx(580, 0.06, 'sine', 0.04);

    state.energyPopups.push({
      x: q.x,
      y: q.y - 26,
      text: `-${ADJUST_ENERGY_COST}%`,
      life: 0,
      maxLife: 0.85,
      color: '#fbbf24',
    });

    if (state.tutorial.step < 2) {
      state.tutorial.step = 2;
      state.tutorial.stepTimer = 0;
    }
  }

  function calculateScore() {
    const timeBonus = Math.max(0, 600 - Math.round(state.level.elapsedTime * 8));
    const energyBonus = Math.round(state.solar.energy * 3);
    const raw =
      state.ionStats.passed * 150 +
      Math.round(state.level.crystalStability * 10) +
      timeBonus +
      energyBonus -
      state.ionStats.missed * 50;
    return Math.max(0, raw);
  }

  function getPerformanceRating() {
    const stab = state.level.crystalStability;
    const missed = state.ionStats.missed;
    if (stab >= 85 && missed <= 1) return 'S';
    if (stab >= 65 && missed <= 3) return 'A';
    if (stab >= 40) return 'B';
    return 'C';
  }

  function finishLevel(won) {
    if (state.level.phase !== 'playing') return;
    state.level.phase = won ? 'won' : 'lost';
    state.level.score = calculateScore();
    const rating = won ? getPerformanceRating() : 'F';

    overlayBadge.textContent = `LEVEL ${state.level.number}`;
    if (won) {
      const starsEarned = rating === 'S' || rating === 'A' ? 3 : rating === 'B' ? 2 : 1;
      progress.stars[state.level.number] = Math.max(progress.stars[state.level.number] || 0, starsEarned);
      progress.bestScore[state.level.number] = Math.max(progress.bestScore[state.level.number] || 0, state.level.score);
      if (state.level.number < 5 && progress.unlockedLevel < state.level.number + 1) {
        progress.unlockedLevel = state.level.number + 1;
      }
      saveProgress();
      playSfx(660, 0.25, 'triangle', 0.06);

      if (state.level.number === 1) {
        state.level.level2Unlocked = true;
        unlockLevel2Btn.textContent = 'Unlock Level 2';
        unlockLevel2Btn.classList.remove('hidden');
      } else if (state.level.number === 2) {
        state.level.level3Unlocked = true;
        unlockLevel2Btn.textContent = 'Unlock Level 3';
        unlockLevel2Btn.classList.remove('hidden');
      } else if (state.level.number === 3) {
        state.level.level4Unlocked = true;
        unlockLevel2Btn.textContent = 'Unlock Level 4';
        unlockLevel2Btn.classList.remove('hidden');
      } else if (state.level.number === 4) {
        state.level.level5Unlocked = true;
        unlockLevel2Btn.textContent = 'Unlock Level 5';
        unlockLevel2Btn.classList.remove('hidden');
      } else {
        unlockLevel2Btn.classList.add('hidden');
      }
      overlayTitle.textContent =
        state.level.number === 5
          ? 'Eclipse Finale Mastered — G1349 Complete!'
          : `${state.level.name} Complete`;
      overlaySubtitle.textContent =
        'All required ions have been guided through the winding tube and the crystal remains stable.';
      retryLevelBtn.textContent = `Replay Level ${state.level.number}`;
    } else {
      overlayTitle.textContent = 'Crystal Destabilized';
      overlaySubtitle.textContent =
        'Too many ions missed the focusing tube, causing the central crystal to lose stability.';
      unlockLevel2Btn.classList.add('hidden');
      retryLevelBtn.textContent = `Retry Level ${state.level.number}`;
    }

    overlayStats.innerHTML =
      `Time: ${state.level.elapsedTime.toFixed(1)}s<br>` +
      `Ions Guided: ${state.ionStats.passed} / ${state.level.requiredIons}<br>` +
      `Ions Missed: ${state.ionStats.missed}<br>` +
      `Crystal Stability: ${Math.round(state.level.crystalStability)}%<br>` +
      `Rating: ${rating}  |  Final Score: ${state.level.score}`;

    overlay.classList.remove('hidden');
    updateMusicState();
  }

  function resetLevel(levelNumber = 1) {
    state.level.number = levelNumber;
    state.level.name =
      levelNumber === 1
        ? 'Observatory Awakening'
        : levelNumber === 2
          ? 'Shifting Shadows'
          : levelNumber === 3
            ? 'Ion Storm'
            : levelNumber === 4
              ? 'Crystal Balance'
              : 'Eclipse Finale';
    state.level.phase = 'playing';
    state.level.requiredIons = levelNumber === 1 ? 8 : levelNumber === 2 ? 12 : levelNumber === 3 ? 18 : 16;
    state.level.crystalStability = 100;
    state.level.elapsedTime = 0;
    state.level.timeLimit = levelNumber === 3 ? 75 : 0;
    state.level.score = 0;
    state.beam.angle = levelNumber === 4 ? 0.06 : 0;
    state.beam.angularVel = 0;
    state.beam.crystalPos = 0;
    state.beam.crystalVel = 0;

    state.ionParticles = [];
    state.ionFeedback = [];
    state.energyPopups = [];
    state.solar.energy = 100;
    state.solar.lowEnergyFlash = 0;
    state.ionSpawnTimer = 0.4;
    state.ionStats.passed = 0;
    state.ionStats.missed = 0;
    state.ionStats.byColor = { cyan: 0, violet: 0, amber: 0, emerald: 0 };

    if (levelNumber === 2) {
      state.obstacles = [
        { t: 0.34, phase: 0, speed: 1.9, amplitude: 6.5, radius: 4.5 },
        { t: 0.72, phase: Math.PI * 0.8, speed: 2.2, amplitude: 6.5, radius: 4.5 },
      ];
    } else {
      state.obstacles = [];
    }

    const defaultsA = [1, -1, 1, -1];
    const defaultsB = [-1, 1, -1, 1];
    for (let i = 0; i < 4; i++) {
      state.quadrupoles[i].configA = defaultsA[i];
      state.quadrupoles[i].configB = defaultsB[i];
      state.quadrupoles[i].alignment = defaultsA[i];
      state.quadrupoles[i].flash = 0;
      state.quadrupoles[i].ring = 0;
      state.quadrupoles[i].cooldown = 0;
    }
    state.resourceStats.adjustments = 0;
    state.resourceStats.energySpent = 0;
    state.resourceStats.inefficient = 0;
    state.alternator.activeConfig = 'A';
    state.alternator.timer = 0;

    if (levelNumber === 1) {
      state.tutorial.step = 0;
      state.tutorial.stepTimer = 0;
    } else {
      state.tutorial.step = 3;
    }

    overlay.classList.add('hidden');
  }

  unlockLevel2Btn.addEventListener('click', () => {
    resetLevel(state.level.number + 1);
  });

  retryLevelBtn.addEventListener('click', () => {
    resetLevel(state.level.number);
    updateMusicState();
  });

  // Progress & Audio Settings (localStorage)
  const STORAGE_KEY = 'g1349_progress';
  const progress = (() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      if (saved && typeof saved === 'object') {
        return {
          unlockedLevel: saved.unlockedLevel || 1,
          stars: saved.stars || {},
          bestScore: saved.bestScore || {},
          sfx: saved.sfx !== false,
          music: saved.music !== false,
        };
      }
    } catch {
      // ignore storage errors
    }
    return { unlockedLevel: 1, stars: {}, bestScore: {}, sfx: true, music: true };
  })();

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch {
      // ignore storage errors
    }
  }

  let musicOsc = null;
  let musicGain = null;
  function updateMusicState() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (progress.music && state.level.phase === 'playing') {
        if (audioCtx.state === 'suspended') audioCtx.resume();
        if (!musicOsc) {
          musicOsc = audioCtx.createOscillator();
          musicGain = audioCtx.createGain();
          musicOsc.type = 'sine';
          musicOsc.frequency.setValueAtTime(110, audioCtx.currentTime);
          musicGain.gain.setValueAtTime(0.022, audioCtx.currentTime);
          musicOsc.connect(musicGain);
          musicGain.connect(audioCtx.destination);
          musicOsc.start();
        }
      } else if (musicOsc) {
        musicOsc.stop();
        musicOsc.disconnect();
        musicOsc = null;
        musicGain = null;
      }
    } catch {
      // ignore audio errors
    }
  }

  function playSfx(freq, duration = 0.1, type = 'sine', vol = 0.05) {
    if (!progress.sfx) return;
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
      gain.gain.setValueAtTime(vol, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + duration + 0.01);
    } catch {
      // ignore audio errors
    }
  }

  const LEVEL_NAMES = [
    'Observatory Awakening',
    'Shifting Shadows',
    'Ion Storm',
    'Crystal Balance',
    'Eclipse Finale',
  ];

  function renderLevelSelectGrid() {
    levelSelectGrid.innerHTML = '';
    for (let i = 1; i <= 5; i++) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-btn';
      const unlocked = i <= progress.unlockedLevel;
      btn.disabled = !unlocked;
      const starCount = progress.stars[i] || 0;
      const starsStr = '★'.repeat(starCount) + '☆'.repeat(3 - starCount);
      btn.innerHTML =
        `<div class="level-btn-title">LEVEL ${i}${unlocked ? '' : ' (LOCKED)'}</div>` +
        `<div class="level-btn-name">${LEVEL_NAMES[i - 1]}</div>` +
        `<div class="level-btn-stars">${starsStr}</div>`;
      if (unlocked) {
        btn.addEventListener('click', () => {
          mainMenuOverlay.classList.add('hidden');
          resetLevel(i);
          updateMusicState();
        });
      }
      levelSelectGrid.appendChild(btn);
    }
    toggleSfxBtn.textContent = `SFX: ${progress.sfx ? 'ON' : 'OFF'}`;
    toggleMusicBtn.textContent = `Music: ${progress.music ? 'ON' : 'OFF'}`;
  }

  function showMainMenu() {
    state.level.phase = 'menu';
    overlay.classList.add('hidden');
    pauseOverlay.classList.add('hidden');
    mainMenuOverlay.classList.remove('hidden');
    renderLevelSelectGrid();
    updateMusicState();
  }

  toggleSfxBtn.addEventListener('click', () => {
    progress.sfx = !progress.sfx;
    saveProgress();
    renderLevelSelectGrid();
  });

  toggleMusicBtn.addEventListener('click', () => {
    progress.music = !progress.music;
    saveProgress();
    renderLevelSelectGrid();
    updateMusicState();
  });

  toggleHelpBtn.addEventListener('click', () => {
    menuInfoBox.classList.remove('hidden');
    menuInfoBox.innerHTML =
      '<strong>Controls:</strong><br>' +
      '[1–4] or Click: Select Quadrupole<br>' +
      '[Q/E] or Click/Right-Click: Align (-/+)<br>' +
      '[Tab] Flip Config A/B | [Z/X] Switch Speed<br>' +
      '[A/D] or Arrows: Balance Beam (Level 4)<br>' +
      '[Esc] or [P]: Pause';
  });

  toggleCreditsBtn.addEventListener('click', () => {
    menuInfoBox.classList.remove('hidden');
    menuInfoBox.innerHTML =
      '<strong>G1349: Eclipse Quadrupole</strong><br>' +
      'Built with HTML5 Canvas, CSS3 &amp; Vanilla JS<br>' +
      'Procedural Web Audio SFX &amp; Ambient Synth';
  });

  winMenuBtn.addEventListener('click', showMainMenu);
  pauseMenuBtn.addEventListener('click', showMainMenu);
  resumeBtn.addEventListener('click', () => {
    if (state.level.phase === 'paused') {
      state.level.phase = 'playing';
      pauseOverlay.classList.add('hidden');
      updateMusicState();
    }
  });
  restartPauseBtn.addEventListener('click', () => {
    pauseOverlay.classList.add('hidden');
    resetLevel(state.level.number);
    updateMusicState();
  });

  renderLevelSelectGrid();

  function getPenumbraIntensity(x, y) {
    const w = viewport.width;
    const h = viewport.height;
    const phase = (state.solar.cycleTime % state.solar.cycleDuration) / state.solar.cycleDuration;

    const evalZone = (zx, zy, rx, ry) => {
      const dist = Math.hypot((x - zx) / rx, (y - zy) / ry);
      if (dist >= 1) return 0;
      // Dense umbra core (dist < 0.4) + smooth penumbra falloff
      if (dist < 0.4) return 1;
      const t = (1 - dist) / 0.6;
      return t * t * (3 - 2 * t);
    };

    const rx = Math.max(150, w * 0.22);
    const ry = Math.max(220, h * 0.48);
    const sweepX1 = w * (0.5 + 0.72 * Math.sin(phase * Math.PI * 2 - Math.PI * 0.5));
    const sweepY1 = h * 0.45 + Math.cos(phase * Math.PI * 2) * h * 0.08;
    let intensity = evalZone(sweepX1, sweepY1, rx, ry);

    // Level 5: Second counter-sweeping umbra/penumbra zone
    if (state.level.number === 5) {
      const sweepX2 = w * (0.5 - 0.68 * Math.sin(phase * Math.PI * 2 + 0.6));
      const sweepY2 = h * 0.48 - Math.sin(phase * Math.PI * 2) * h * 0.1;
      intensity = Math.max(intensity, evalZone(sweepX2, sweepY2, rx * 0.85, ry * 0.85));
    }

    return intensity;
  }

  let audioCtx = null;
  function getQuadrupoleAt(x, y) {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      if (!audioCtx) audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(340, audioCtx.currentTime + 0.14);
      gain.gain.setValueAtTime(0.06, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.16);
    } catch {
      // Ignore audio errors if blocked by browser policy
    }
  }
    const hitRadius = 28;
    for (let i = 0; i < state.quadrupoles.length; i++) {
      const q = state.quadrupoles[i];
      if (Math.hypot(x - q.x, y - q.y) <= hitRadius) {
        return i;
      }
    }
    return -1;
  }

  function getIonTubeSegments() {
    const w = viewport.width;
    const h = viewport.height;
    if (state.level.number === 1) {
      return [
        {
          p0: { x: w * 0.08, y: h * 0.2 },
          p1: { x: w * 0.32, y: h * 0.08 },
          p2: { x: w * 0.68, y: h * 0.36 },
          p3: { x: w * 0.92, y: h * 0.22 },
        },
      ];
    }
    // Level 2: Shifting Shadows — two-segment winding path
    return [
      {
        p0: { x: w * 0.06, y: h * 0.24 },
        p1: { x: w * 0.24, y: h * 0.06 },
        p2: { x: w * 0.36, y: h * 0.68 },
        p3: { x: w * 0.52, y: h * 0.26 },
      },
      {
        p0: { x: w * 0.52, y: h * 0.26 },
        p1: { x: w * 0.66, y: h * 0.04 },
        p2: { x: w * 0.76, y: h * 0.56 },
        p3: { x: w * 0.94, y: h * 0.22 },
      },
    ];
  }

  function evalIonTube(t) {
    const segments = getIonTubeSegments();
    const count = segments.length;
    const scaled = Math.max(0, Math.min(0.9999, t)) * count;
    const segIdx = Math.floor(scaled);
    const localT = scaled - segIdx;
    const { p0, p1, p2, p3 } = segments[segIdx];

    const mt = 1 - localT;
    const x =
      mt * mt * mt * p0.x +
      3 * mt * mt * localT * p1.x +
      3 * mt * localT * localT * p2.x +
      localT * localT * localT * p3.x;
    const y =
      mt * mt * mt * p0.y +
      3 * mt * mt * localT * p1.y +
      3 * mt * localT * localT * p2.y +
      localT * localT * localT * p3.y;

    const dx =
      3 * mt * mt * (p1.x - p0.x) +
      6 * mt * localT * (p2.x - p1.x) +
      3 * localT * localT * (p3.x - p2.x);
    const dy =
      3 * mt * mt * (p1.y - p0.y) +
      6 * mt * localT * (p2.y - p1.y) +
      3 * localT * localT * (p3.y - p2.y);
    const len = Math.hypot(dx, dy) || 1;
    const tx = dx / len;
    const ty = dy / len;
    return { x, y, tx, ty, nx: -ty, ny: tx };
  }

  const ION_TYPES = [
    { name: 'cyan', color: '#38bdf8', trailRgb: '56, 189, 248', speed: 0.25, waveAmp: 0, waveFreq: 0 },
    { name: 'violet', color: '#c084fc', trailRgb: '192, 132, 252', speed: 0.23, waveAmp: 24, waveFreq: 5.2 },
    { name: 'amber', color: '#fbbf24', trailRgb: '251, 191, 36', speed: 0.31, waveAmp: 10, waveFreq: 3.0 },
    { name: 'emerald', color: '#34d399', trailRgb: '52, 211, 153', speed: 0.28, waveAmp: 18, waveFreq: 6.4 },
  ];

  function spawnIonParticle() {
    const type = ION_TYPES[Math.floor(Math.random() * ION_TYPES.length)];
    const startOffset = (Math.random() - 0.5) * 9;
    state.ionParticles.push({
      t: 0,
      speed: type.speed + Math.random() * 0.04,
      offset: startOffset,
      vOffset: (Math.random() - 0.5) * 16,
      phase: Math.random() * Math.PI * 2,
      type,
      trail: [],
    });
  }

  function spawnIonFeedback(x, y, success) {
    state.ionFeedback.push({
      x,
      y,
      success,
      life: 0,
      maxLife: 0.65,
    });
  }

  function switchAlternatorConfig() {
    state.alternator.activeConfig = state.alternator.activeConfig === 'A' ? 'B' : 'A';
    state.alternator.timer = 0;
    for (const q of state.quadrupoles) {
      q.alignment = state.alternator.activeConfig === 'A' ? q.configA : q.configB;
      q.flash = 0.65;
    }
  }

  // Keyboard listeners
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    if (!e.repeat) {
      if (code === 'Digit1' || code === 'Digit2' || code === 'Digit3' || code === 'Digit4') {
        state.selectedQuadrupole = Number(code.replace('Digit', '')) - 1;
        if (state.tutorial.step === 0) {
          state.tutorial.step = 1;
          state.tutorial.stepTimer = 0;
        }
      } else if (code === 'KeyQ' || code === 'Minus' || code === 'BracketLeft') {
        adjustQuadrupole(state.selectedQuadrupole, -1);
      } else if (code === 'KeyE' || code === 'Equal' || code === 'BracketRight') {
        adjustQuadrupole(state.selectedQuadrupole, 1);
      } else if (code === 'Tab') {
        switchAlternatorConfig();
      } else if (code === 'KeyZ') {
        state.alternator.interval = Math.max(1.0, +(state.alternator.interval - 0.5).toFixed(1));
      } else if (code === 'KeyX') {
        state.alternator.interval = Math.min(6.0, +(state.alternator.interval + 0.5).toFixed(1));
      } else if (code === 'Escape' || code === 'KeyP') {
        if (state.level.phase === 'playing') {
          state.level.phase = 'paused';
          pauseOverlay.classList.remove('hidden');
          updateMusicState();
        } else if (state.level.phase === 'paused') {
          state.level.phase = 'playing';
          pauseOverlay.classList.add('hidden');
          updateMusicState();
        }
      }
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
    state.hoveredQuadrupole = getQuadrupoleAt(mouse.x, mouse.y);
  }

  canvas.addEventListener('mousemove', updateMousePos);

  canvas.addEventListener('mousedown', (e) => {
    updateMousePos(e);
    const hitIdx = getQuadrupoleAt(mouse.x, mouse.y);
    if (hitIdx !== -1) {
      state.selectedQuadrupole = hitIdx;
      if (e.button === 0) {
        adjustQuadrupole(hitIdx, 1);
      } else if (e.button === 2) {
        adjustQuadrupole(hitIdx, -1);
      }
      return;
    }

    if (e.button === 0) {
      mouse.down = true;
      mouse.justPressed = true;
    }
  });

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
  });

  canvas.addEventListener('wheel', (e) => {
    const hitIdx = getQuadrupoleAt(mouse.x, mouse.y);
    if (hitIdx !== -1) {
      e.preventDefault();
      state.selectedQuadrupole = hitIdx;
      adjustQuadrupole(hitIdx, e.deltaY < 0 ? 1 : -1);
    }
  }, { passive: false });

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
    state.solar.cycleTime += dt;
    if (state.level.phase === 'playing') {
      state.beam.warningCooldown = Math.max(0, state.beam.warningCooldown - dt);
      const isUnstable =
        state.level.crystalStability <= 30 ||
        (state.level.number === 4 && Math.abs(state.beam.crystalPos) > 0.65);
      if (isUnstable && state.beam.warningCooldown <= 0) {
        playUnstableWarningTone();
        state.beam.warningCooldown = 0.9;
      }
    }
      state.level.elapsedTime += dt;
      if (state.level.timeLimit > 0 && state.level.elapsedTime >= state.level.timeLimit) {
        finishLevel(false);
      }
      state.alternator.timer += dt;
      if (state.alternator.timer >= state.alternator.interval) {
        switchAlternatorConfig();
      }

      // Periodic ion storm cycle
      state.storm.cycleTime = (state.storm.cycleTime + dt) % state.storm.period;
      const st = state.storm.cycleTime;
      state.storm.active = st < state.storm.duration;
      state.storm.warning = st >= state.storm.period - state.storm.warningLead;
      const targetIntensity = state.storm.active ? 1 : 0;
      state.storm.intensity += (targetIntensity - state.storm.intensity) * Math.min(1, dt * 3);

      // Level 4: Crystal Balance tilting beam physics (escalates with progress)
      if (state.level.number === 4) {
        const b = state.beam;
        const progress = state.ionStats.passed / Math.max(1, state.level.requiredIons);
        const gravityTorque = Math.sin(b.angle) * 0.65;
        const ambientTorque = Math.sin(state.time * (0.75 + progress * 0.6)) * (0.14 + progress * 0.14);
        let playerTorque = 0;
        if (keys.has('KeyA') || keys.has('ArrowLeft')) playerTorque -= 1.35;
        if (keys.has('KeyD') || keys.has('ArrowRight')) playerTorque += 1.35;
        const quadTorque = state.ionFocus.netPolarity * 0.45;

        b.angularVel += (gravityTorque + ambientTorque + playerTorque + quadTorque) * dt;
        b.angularVel *= Math.exp(-2.8 * dt);
        b.angle += b.angularVel * dt;

        if (b.angle > b.maxAngle) {
          b.angle = b.maxAngle;
          b.angularVel = Math.min(0, b.angularVel);
        } else if (b.angle < -b.maxAngle) {
          b.angle = -b.maxAngle;
          b.angularVel = Math.max(0, b.angularVel);
        }

        // Fragile crystal sliding physics along the tilting beam
        b.crystalVel += Math.sin(b.angle) * 2.2 * dt;
        b.crystalVel *= Math.exp(-1.6 * dt);
        b.crystalPos += b.crystalVel * dt;

        if (Math.abs(b.crystalPos) >= 1.0) {
          state.level.crystalStability = 0;
          finishLevel(false);
        } else if (Math.abs(b.crystalPos) > 0.65) {
          state.level.crystalStability = Math.max(0, state.level.crystalStability - 14 * dt);
          if (state.level.crystalStability <= 0) {
            finishLevel(false);
          }
        } else if (Math.abs(b.crystalPos) <= 0.3) {
          state.level.crystalStability = Math.min(100, state.level.crystalStability + 2 * dt);
        }
      }
    }

    // Update solar penumbra & available energy
    const coreShadow = getPenumbraIntensity(viewport.width * 0.5, viewport.height * 0.46);
    state.solar.coreShadow = coreShadow;
    state.solar.lowEnergyFlash = Math.max(0, state.solar.lowEnergyFlash - dt * 2.5);
    if (coreShadow > 0.35) {
      state.solar.energy = Math.max(10, state.solar.energy - coreShadow * 10 * dt);
    } else {
      state.solar.energy = Math.min(100, state.solar.energy + 10 * dt);
    }
    state.solar.warningActive = coreShadow > 0.25 || state.solar.energy < 25;

    // FPS counter
    state.frameCount++;
    state.fpsTimer += dt;
    if (state.fpsTimer >= 0.5) {
      state.fps = Math.round(state.frameCount / state.fpsTimer);
      state.frameCount = 0;
      state.fpsTimer = 0;
    }

    // Update quadrupole feedback & ion focusing system
    let sumAbs = 0;
    let sumSigned = 0;
    for (const q of state.quadrupoles) {
      q.flash = Math.max(0, q.flash - dt * 3.2);
      q.ring = Math.max(0, q.ring - dt * 2.1);
      q.cooldown = Math.max(0, q.cooldown - dt);
      sumAbs += Math.abs(q.alignment);
      sumSigned += q.alignment;
    }
    // Coherence peaks when quadrupoles are active and balanced (sumSigned near 0)
    const activity = sumAbs / 12; // 0..1
    const balance = 1 - Math.abs(sumSigned) / 12; // 0..1
    state.ionFocus.coherence = Math.max(0.1, Math.min(1, activity * 0.65 + balance * 0.35));
    state.ionFocus.netPolarity = sumSigned / 12; // -1..1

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

    // Spawn & update ion particles in the winding tube
    state.ionSpawnTimer -= dt;
    const maxIons = state.level.number === 3 ? 18 : 12;
    if (state.ionSpawnTimer <= 0 && state.ionParticles.length < maxIons) {
      const burstCount = state.level.number === 3 ? 2 : 1;
      for (let b = 0; b < burstCount && state.ionParticles.length < maxIons; b++) {
        spawnIonParticle();
      }
      const progress = state.ionStats.passed / Math.max(1, state.level.requiredIons);
      state.ionSpawnTimer = state.level.number === 3 ? Math.max(0.65, 0.95 - progress * 0.28) : 1.25;
    }

    const tubeHalfWidth = state.level.number === 1 ? 11 : 10;
    for (let i = state.ionParticles.length - 1; i >= 0; i--) {
      const ion = state.ionParticles[i];
      const prevPos = evalIonTube(Math.min(1, ion.t));
      const shadow = getPenumbraIntensity(prevPos.x, prevPos.y);
      ion.t += ion.speed * (1 - shadow * 0.28) * dt;

      // Determine active quadrupole segment (Q1..Q4 along t = 0..1)
      const qIdx = Math.min(3, Math.floor(ion.t * 4));
      const q = state.quadrupoles[qIdx];

      // Quadrupole-based focusing + ion pattern drift + penumbra shadow + ion storm turbulence
      const focusPull = -ion.offset * (1.8 + q.alignment * 1.4 + state.ionFocus.coherence * 2.2);
      const driftPush = q.alignment < 0 ? Math.sign(ion.offset || 1) * Math.abs(q.alignment) * 18 : 0;
      const patternDrift = ion.type.waveAmp * Math.sin(state.time * ion.type.waveFreq + ion.phase);
      const shadowDrift = shadow * Math.sin(state.time * 3.5 + i) * 16;
      const stormDrift = state.storm.intensity * 26 * Math.sin(state.time * 7.2 + i * 1.7);
      ion.vOffset += (focusPull + driftPush + patternDrift + shadowDrift + stormDrift) * dt;
      ion.vOffset *= Math.exp(-(2.2 + state.ionFocus.coherence * 2.5) * dt);
      ion.offset += ion.vOffset * dt;

      const pos = evalIonTube(Math.min(1, ion.t));
      const px = pos.x + pos.nx * ion.offset;
      const py = pos.y + pos.ny * ion.offset;

      ion.trail.push({ x: px, y: py });
      if (ion.trail.length > 14) {
        ion.trail.shift();
      }

      // Collision detection with tube walls or Level 2 obstacles
      let hitObstacle = false;
      for (const obs of state.obstacles) {
        if (Math.abs(ion.t - obs.t) < 0.025) {
          const obsOffset = Math.sin(state.time * obs.speed + obs.phase) * obs.amplitude;
          if (Math.abs(ion.offset - obsOffset) < obs.radius + 3) {
            hitObstacle = true;
            break;
          }
        }
      }

      if (Math.abs(ion.offset) > tubeHalfWidth || hitObstacle) {
        state.ionStats.missed++;
        spawnIonFeedback(px, py, false);
        state.ionParticles.splice(i, 1);
        if (state.level.phase === 'playing') {
      state.beam.warningCooldown = Math.max(0, state.beam.warningCooldown - dt);
      const isUnstable =
        state.level.crystalStability <= 30 ||
        (state.level.number === 4 && Math.abs(state.beam.crystalPos) > 0.65);
      if (isUnstable && state.beam.warningCooldown <= 0) {
        playUnstableWarningTone();
        state.beam.warningCooldown = 0.9;
      }
    }
          state.level.crystalStability = Math.max(0, state.level.crystalStability - 18);
          if (state.level.crystalStability <= 0) {
            finishLevel(false);
          }
        }
        continue;
      }

      // Successfully passed through the tube
      if (ion.t >= 1) {
        state.ionStats.passed++;
        if (ion.type && state.ionStats.byColor[ion.type.name] !== undefined) {
          state.ionStats.byColor[ion.type.name]++;
        }
        spawnIonFeedback(px, py, true);
        state.ionParticles.splice(i, 1);
        if (state.level.phase === 'playing') {
      state.beam.warningCooldown = Math.max(0, state.beam.warningCooldown - dt);
      const isUnstable =
        state.level.crystalStability <= 30 ||
        (state.level.number === 4 && Math.abs(state.beam.crystalPos) > 0.65);
      if (isUnstable && state.beam.warningCooldown <= 0) {
        playUnstableWarningTone();
        state.beam.warningCooldown = 0.9;
      }
    }
          state.level.crystalStability = Math.min(100, state.level.crystalStability + 4);
          state.solar.energy = Math.min(100, state.solar.energy + 6);
          state.energyPopups.push({
            x: px - 18,
            y: py - 14,
            text: '+6%',
            life: 0,
            maxLife: 0.85,
            color: '#22d3ee',
          });
          if (state.ionStats.passed >= state.level.requiredIons) {
            finishLevel(true);
          }
        }
      }
    }

    // Update energy consumption / recharge popups
    for (let i = state.energyPopups.length - 1; i >= 0; i--) {
      const pop = state.energyPopups[i];
      pop.life += dt;
      pop.y -= 26 * dt;
      if (pop.life >= pop.maxLife) {
        state.energyPopups.splice(i, 1);
      }
    }

    // Advance final tutorial step automatically
    if (state.tutorial.step === 2) {
      state.tutorial.stepTimer += dt;
      if (state.tutorial.stepTimer >= 5.5) {
        state.tutorial.step = 3;
      }
    }

    // Update ion pass/miss feedback effects
    for (let i = state.ionFeedback.length - 1; i >= 0; i--) {
      const fb = state.ionFeedback[i];
      fb.life += dt;
      if (fb.life >= fb.maxLife) {
        state.ionFeedback.splice(i, 1);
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

    // Level 5: Impressive Total Solar Eclipse in the upper observatory sky
    if (state.level.number === 5) {
      const ex = w * 0.5;
      const ey = h * 0.24;
      const eclipseR = Math.min(w, h) * 0.11;
      const coronaPulse = 1 + 0.06 * Math.sin(state.time * 1.8);

      const corona = ctx.createRadialGradient(ex, ey, eclipseR * 0.85, ex, ey, eclipseR * 3.1 * coronaPulse);
      corona.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
      corona.addColorStop(0.25, 'rgba(56, 189, 248, 0.38)');
      corona.addColorStop(0.55, 'rgba(168, 85, 247, 0.18)');
      corona.addColorStop(1, 'rgba(4, 6, 18, 0)');
      ctx.fillStyle = corona;
      ctx.beginPath();
      ctx.arc(ex, ey, eclipseR * 3.1 * coronaPulse, 0, Math.PI * 2);
      ctx.fill();

      // Dark lunar disc
      ctx.fillStyle = '#03040c';
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex, ey, eclipseR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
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

    // Additional floating observatory platforms in Level 2+
    if (state.level.number >= 2) {
      const platforms = [
        { x: w * 0.24, y: h * 0.72, pw: 110 },
        { x: w * 0.76, y: h * 0.72, pw: 110 },
      ];
      for (const plat of platforms) {
        ctx.save();
        ctx.translate(plat.x, plat.y);
        ctx.fillStyle = '#0d132e';
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(-plat.pw * 0.5, -8, plat.pw, 16, 6);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(34, 211, 238, 0.7)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-plat.pw * 0.4, -8);
        ctx.lineTo(plat.pw * 0.4, -8);
        ctx.stroke();
        ctx.restore();
      }
    }

    // Level 5: Glowing energy pylons flanking the observatory
    if (state.level.number === 5) {
      const pylons = [w * 0.14, w * 0.86];
      for (const px of pylons) {
        ctx.save();
        const beamGrad = ctx.createLinearGradient(px, h * 0.15, px, h * 0.85);
        beamGrad.addColorStop(0, 'rgba(56, 189, 248, 0)');
        beamGrad.addColorStop(0.5, 'rgba(56, 189, 248, 0.22)');
        beamGrad.addColorStop(1, 'rgba(168, 85, 247, 0)');
        ctx.strokeStyle = beamGrad;
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(px, h * 0.15);
        ctx.lineTo(px, h * 0.85);
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  function renderIonTube() {
    const segments = getIonTubeSegments();

    ctx.save();

    // Outer glass/metallic casing
    ctx.strokeStyle = 'rgba(30, 58, 138, 0.55)';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(segments[0].p0.x, segments[0].p0.y);
    for (const seg of segments) {
      ctx.bezierCurveTo(seg.p1.x, seg.p1.y, seg.p2.x, seg.p2.y, seg.p3.x, seg.p3.y);
    }
    ctx.stroke();

    // Inner glowing plasma stream
    ctx.strokeStyle = state.level.number === 2 ? 'rgba(168, 85, 247, 0.42)' : 'rgba(34, 211, 238, 0.45)';
    ctx.lineWidth = 7;
    ctx.shadowColor = state.level.number === 2 ? '#a855f7' : '#06b6d4';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(segments[0].p0.x, segments[0].p0.y);
    for (const seg of segments) {
      ctx.bezierCurveTo(seg.p1.x, seg.p1.y, seg.p2.x, seg.p2.y, seg.p3.x, seg.p3.y);
    }
    ctx.stroke();

    // Animated ion packets traveling along the full tube
    const packetCount = 5;
    for (let i = 0; i < packetCount; i++) {
      const t = (state.time * 0.22 + i / packetCount) % 1;
      const pos = evalIonTube(t);

      ctx.fillStyle = '#e0f2fe';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Render Level 2 shifting shadow obstacles
    for (const obs of state.obstacles) {
      const pos = evalIonTube(obs.t);
      const obsOffset = Math.sin(state.time * obs.speed + obs.phase) * obs.amplitude;
      const ox = pos.x + pos.nx * obsOffset;
      const oy = pos.y + pos.ny * obsOffset;

      ctx.fillStyle = '#f43f5e';
      ctx.shadowColor = '#f43f5e';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(ox, oy, obs.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Target collector indicator at the end of the winding tube
    const target = evalIonTube(1);
    const targetPulse = 1 + 0.12 * Math.sin(state.time * 4);
    ctx.save();
    ctx.translate(target.x, target.y);
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
    ctx.lineWidth = 2;
    ctx.shadowColor = '#22d3ee';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.arc(0, 0, 14 * targetPulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(34, 211, 238, 0.25)';
    ctx.beginPath();
    ctx.arc(0, 0, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Render glowing ion particles & colored animated trails
    for (const ion of state.ionParticles) {
      const rgb = ion.type ? ion.type.trailRgb : '56, 189, 248';
      const coreColor = ion.type ? ion.type.color : '#38bdf8';
      if (ion.trail.length > 1) {
        for (let i = 1; i < ion.trail.length; i++) {
          const prev = ion.trail[i - 1];
          const curr = ion.trail[i];
          const alpha = (i / ion.trail.length) * 0.8;
          ctx.strokeStyle = `rgba(${rgb}, ${alpha})`;
          ctx.lineWidth = (i / ion.trail.length) * 5.2;
          ctx.shadowColor = coreColor;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(curr.x, curr.y);
          ctx.stroke();
        }
      }

      const head = ion.trail[ion.trail.length - 1];
      if (head) {
        ctx.fillStyle = '#f8fafc';
        ctx.shadowColor = coreColor;
        ctx.shadowBlur = 14;
        ctx.beginPath();
        ctx.arc(head.x, head.y, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Render pass/miss visual feedback
    for (const fb of state.ionFeedback) {
      const progress = fb.life / fb.maxLife;
      const alpha = 1 - progress;
      const radius = 8 + progress * 24;
      ctx.strokeStyle = fb.success
        ? `rgba(34, 211, 238, ${alpha})`
        : `rgba(244, 63, 94, ${alpha})`;
      ctx.fillStyle = fb.success
        ? `rgba(56, 189, 248, ${alpha * 0.35})`
        : `rgba(244, 63, 94, ${alpha * 0.35})`;
      ctx.shadowColor = fb.success ? '#22d3ee' : '#f43f5e';
      ctx.shadowBlur = 14;
      ctx.lineWidth = 2.5 * alpha;
      ctx.beginPath();
      ctx.arc(fb.x, fb.y, radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
  }

  function renderQuadrupoles() {
    const w = viewport.width;
    const h = viewport.height;
    const cx = w * 0.5;
    const cy = h * 0.46;

    ctx.save();

    for (let idx = 0; idx < state.quadrupoles.length; idx++) {
      const q = state.quadrupoles[idx];
      const isSelected = state.selectedQuadrupole === idx;
      const isHovered = state.hoveredQuadrupole === idx;
      const absAlign = Math.abs(q.alignment);
      const isPos = q.alignment > 0;
      const isNeg = q.alignment < 0;

      // Energy tether toward central crystal (affected by alignment)
      const tetherAlpha = absAlign === 0 ? 0.08 : 0.14 + (absAlign / 3) * 0.28 + q.flash * 0.35;
      ctx.strokeStyle = isPos
        ? `rgba(34, 211, 238, ${tetherAlpha})`
        : isNeg
          ? `rgba(192, 132, 252, ${tetherAlpha})`
          : `rgba(148, 163, 184, ${tetherAlpha})`;
      ctx.lineWidth = 1 + (absAlign / 3) * 2 + q.flash * 1.5;
      ctx.setLineDash(absAlign === 0 ? [4, 8] : [8, 5]);
      ctx.lineDashOffset = (isNeg ? 1 : -1) * state.time * (18 + absAlign * 16);
      ctx.beginPath();
      ctx.moveTo(q.x, q.y);
      ctx.lineTo(cx, cy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Quadrupole device housing
      ctx.save();
      ctx.translate(q.x, q.y);

      // Expanding adjustment feedback ring
      if (q.ring > 0) {
        const ringR = 22 + (1 - q.ring) * 28;
        ctx.strokeStyle = isNeg
          ? `rgba(192, 132, 252, ${q.ring * 0.85})`
          : `rgba(34, 211, 238, ${q.ring * 0.85})`;
        ctx.lineWidth = 2.5 * q.ring;
        ctx.beginPath();
        ctx.arc(0, 0, ringR, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Selection / hover ring
      if (isSelected || isHovered) {
        ctx.strokeStyle = isHovered ? 'rgba(224, 242, 254, 0.85)' : 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = isHovered ? 2 : 1.5;
        ctx.beginPath();
        ctx.arc(0, 0, 25, 0, Math.PI * 2);
        ctx.stroke();
      }

      ctx.fillStyle = q.flash > 0 ? `rgba(30, 58, 138, ${0.7 + q.flash * 0.3})` : '#0c132c';
      ctx.strokeStyle = isPos ? '#22d3ee' : isNeg ? '#c084fc' : 'rgba(99, 102, 241, 0.65)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 4 magnetic poles (spin speed & direction reflect alignment)
      const spinDir = isNeg ? -1 : 1;
      const spinSpeed = 0.5 + absAlign * 0.75;
      for (let p = 0; p < 4; p++) {
        const a = (p * Math.PI) / 2 + state.time * spinSpeed * spinDir;
        const px = Math.cos(a) * 14;
        const py = Math.sin(a) * 14;
        ctx.fillStyle = isPos ? '#22d3ee' : isNeg ? '#c084fc' : '#64748b';
        ctx.shadowColor = isPos ? '#22d3ee' : isNeg ? '#c084fc' : 'transparent';
        ctx.shadowBlur = absAlign > 0 ? 8 + q.flash * 8 : 0;
        ctx.beginPath();
        ctx.arc(px, py, 3.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // Alignment value inside core
      const alignText = q.alignment > 0 ? `+${q.alignment}` : `${q.alignment}`;
      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = isPos ? '#e0f2fe' : isNeg ? '#f5d0fe' : '#94a3b8';
      ctx.fillText(alignText, 0, 1);

      // Device label + active config badge below
      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = isSelected ? '#e0f2fe' : 'rgba(148, 163, 184, 0.8)';
      ctx.fillText(`${q.label} [${state.alternator.activeConfig}]`, 0, 34);

      ctx.restore();
    }

    ctx.restore();
  }

  function renderTiltingBeamAndCrystal() {
    const cx = viewport.width * 0.5;
    const cy = viewport.height * 0.46;
    const beamLength = Math.min(260, viewport.width * 0.34);
    const tiltAngle = state.level.number === 4 ? state.beam.angle : Math.sin(state.time * 0.85) * 0.14;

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

    // Glowing Crystal at the pivot (or sliding along the beam in Level 4)
    const crystalOffsetX = state.level.number === 4 ? state.beam.crystalPos * (beamLength * 0.44) : 0;
    ctx.save();
    ctx.rotate(state.level.number === 4 ? tiltAngle : 0);
    ctx.translate(crystalOffsetX, state.level.number === 4 ? -22 : 0);

    const coherence = state.ionFocus.coherence;
    const pulse = 1 + (0.06 + coherence * 0.06) * Math.sin(state.time * (2.6 + coherence * 2));
    const auraRadius = (42 + coherence * 40) * pulse;
    const aura = ctx.createRadialGradient(0, 0, 4, 0, 0, auraRadius);
    aura.addColorStop(0, `rgba(103, 232, 249, ${0.45 + coherence * 0.4})`);
    aura.addColorStop(0.45, `rgba(168, 85, 247, ${0.18 + coherence * 0.25})`);
    aura.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, 0, auraRadius, 0, Math.PI * 2);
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

  function renderPenumbraShadows() {
    const w = viewport.width;
    const h = viewport.height;
    const phase = (state.solar.cycleTime % state.solar.cycleDuration) / state.solar.cycleDuration;
    const radiusX = Math.max(150, w * 0.22);
    const radiusY = Math.max(220, h * 0.48);

    const drawZone = (zx, zy, rx, ry) => {
      ctx.save();
      ctx.translate(zx, zy);
      ctx.scale(1, ry / rx);

      const grad = ctx.createRadialGradient(0, 0, rx * 0.15, 0, 0, rx);
      grad.addColorStop(0, 'rgba(2, 3, 12, 0.82)');
      grad.addColorStop(0.4, 'rgba(8, 6, 26, 0.62)');
      grad.addColorStop(0.75, 'rgba(88, 28, 135, 0.2)');
      grad.addColorStop(1, 'rgba(3, 4, 14, 0)');

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    const sweepX1 = w * (0.5 + 0.72 * Math.sin(phase * Math.PI * 2 - Math.PI * 0.5));
    const sweepY1 = h * 0.45 + Math.cos(phase * Math.PI * 2) * h * 0.08;
    drawZone(sweepX1, sweepY1, radiusX, radiusY);

    if (state.level.number === 5) {
      const sweepX2 = w * (0.5 - 0.68 * Math.sin(phase * Math.PI * 2 + 0.6));
      const sweepY2 = h * 0.48 - Math.sin(phase * Math.PI * 2) * h * 0.1;
      drawZone(sweepX2, sweepY2, radiusX * 0.85, radiusY * 0.85);
    }
  }

  function renderHUD() {
    ctx.save();
    ctx.font = '600 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.92)';
    ctx.fillText(`G1349: ECLIPSE QUADRUPOLE  —  LEVEL ${state.level.number}: ${state.level.name.toUpperCase()}`, 18, 28);

    ctx.font = '12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.9)';
    const focusPct = Math.round(state.ionFocus.coherence * 100);
    const timeText =
      state.level.timeLimit > 0
        ? `TIME LEFT ${Math.max(0, state.level.timeLimit - state.level.elapsedTime).toFixed(1)}s`
        : `TIME ${state.level.elapsedTime.toFixed(1)}s`;
    ctx.fillText(
      `${timeText}  |  ION FOCUS ${focusPct}%  |  IONS ${state.ionStats.passed}/${state.level.requiredIons}  |  MISSED ${state.ionStats.missed}`,
      18,
      48
    );

    // Crystal Stability bar (top-right)
    const barW = 180;
    const barH = 10;
    const bx = viewport.width - barW - 20;
    const by = 28;
    const stab = state.level.crystalStability;

    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.textAlign = 'right';
    ctx.fillText(`CRYSTAL STABILITY ${Math.round(stab)}%`, viewport.width - 20, 22);

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(bx, by, barW, barH, 5);
    ctx.fill();
    ctx.stroke();

    const fillW = Math.max(0, (stab / 100) * (barW - 2));
    ctx.fillStyle = stab > 60 ? '#34d399' : stab > 30 ? '#fbbf24' : '#f43f5e';
    ctx.beginPath();
    ctx.roundRect(bx + 1, by + 1, fillW, barH - 2, 4);
    ctx.fill();

    // Level 4: Crystal Balance & Distance from Beam Centre
    if (state.level.number === 4) {
      const distPct = Math.round(state.beam.crystalPos * 100);
      const absPos = Math.abs(state.beam.crystalPos);
      const balStatus = absPos <= 0.3 ? 'CENTERED' : absPos <= 0.65 ? 'DRIFTING' : 'CRITICAL';
      const balColor = absPos <= 0.3 ? '#34d399' : absPos <= 0.65 ? '#fbbf24' : '#f43f5e';

      ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = balColor;
      ctx.textAlign = 'right';
      ctx.fillText(`BEAM BALANCE: ${balStatus} (${distPct > 0 ? '+' : ''}${distPct}%)`, viewport.width - 20, 56);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.4)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, 62, barW, 8, 4);
      ctx.fill();
      ctx.stroke();

      // Center tick
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.5)';
      ctx.beginPath();
      ctx.moveTo(bx + barW * 0.5, 61);
      ctx.lineTo(bx + barW * 0.5, 71);
      ctx.stroke();

      // Crystal position marker
      const markerPos = bx + barW * 0.5 + state.beam.crystalPos * (barW * 0.46);
      ctx.fillStyle = balColor;
      ctx.beginPath();
      ctx.arc(markerPos, 66, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    if (stab <= 30 || (state.level.number === 4 && Math.abs(state.beam.crystalPos) > 0.65)) {
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.fillStyle = `rgba(244, 63, 94, ${0.65 + 0.35 * Math.sin(state.time * 8)})`;
      ctx.textAlign = 'right';
      ctx.fillText('⚠ CRYSTAL UNSTABLE', viewport.width - 20, state.level.number === 4 ? 86 : 56);
    }

    // Solar Cycle & Available Energy indicator (top-left, below stats)
    const solarPhase = (state.solar.cycleTime % state.solar.cycleDuration) / state.solar.cycleDuration;
    const energy = state.solar.energy;
    const warn = state.solar.warningActive;
    const solarLabel =
      state.solar.coreShadow > 0.45
        ? 'ECLIPSE PENUMBRA'
        : state.solar.coreShadow > 0.15
          ? 'PENUMBRA TRANSIT'
          : 'SOLAR FULL LIGHT';

    ctx.textAlign = 'left';
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = warn
      ? `rgba(251, 191, 36, ${0.7 + 0.3 * Math.sin(state.time * 6)})`
      : 'rgba(148, 163, 184, 0.9)';
    ctx.fillText(
      `SOLAR CYCLE: ${solarLabel}  |  ENERGY ${Math.round(energy)}%${warn ? '  [PENUMBRA WARNING]' : ''}`,
      18,
      70
    );

    // Mini solar cycle progress bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = warn ? 'rgba(251, 191, 36, 0.6)' : 'rgba(99, 102, 241, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(18, 78, 180, 6, 3);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = warn ? '#f59e0b' : '#38bdf8';
    ctx.beginPath();
    ctx.roundRect(19, 79, Math.max(2, (energy / 100) * 178), 4, 2);
    ctx.fill();

    // Solar cycle phase marker
    const markerX = 19 + solarPhase * 178;
    ctx.fillStyle = '#e0f2fe';
    ctx.beginPath();
    ctx.arc(markerX, 81, 3, 0, Math.PI * 2);
    ctx.fill();

    // Per-color particle counters (especially useful in Level 3: Ion Storm)
    const c = state.ionStats.byColor;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.85)';
    ctx.fillText(
      `DELIVERED: CYN ${c.cyan}  |  VIO ${c.violet}  |  AMB ${c.amber}  |  EMR ${c.emerald}`,
      18,
      102
    );

    // Alternate-driven quadrupole configuration indicator
    const cfg = state.alternator.activeConfig;
    const altPct = Math.min(1, state.alternator.timer / state.alternator.interval);
    ctx.fillStyle = cfg === 'A' ? '#38bdf8' : '#f472b6';
    ctx.fillText(
      `ALT CONFIG: ${cfg}  |  SWITCH: ${state.alternator.interval.toFixed(1)}s [Z/X]  |  FLIP [Tab]`,
      18,
      122
    );

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = cfg === 'A' ? 'rgba(56, 189, 248, 0.5)' : 'rgba(244, 114, 182, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(18, 129, 180, 5, 2.5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = cfg === 'A' ? '#38bdf8' : '#f472b6';
    ctx.beginPath();
    ctx.roundRect(19, 130, Math.max(2, altPct * 178), 3, 1.5);
    ctx.fill();

    // Resource usage & efficiency stats
    const totalAttempts = state.resourceStats.adjustments + state.resourceStats.inefficient;
    const effPct = totalAttempts > 0 ? Math.round((state.resourceStats.adjustments / totalAttempts) * 100) : 100;
    ctx.font = '600 11px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.fillStyle = effPct >= 80 ? 'rgba(52, 211, 153, 0.9)' : 'rgba(251, 191, 36, 0.9)';
    ctx.fillText(
      `ADJ: ${state.resourceStats.adjustments}  |  SPENT: ${state.resourceStats.energySpent}%  |  EFFICIENCY: ${effPct}%`,
      18,
      150
    );

    ctx.restore();
  }

  function renderTutorial() {
    if (state.tutorial.step >= 3 || state.level.phase !== 'playing') return;

    const messages = [
      'TUTORIAL (1/3): Click any Quadrupole (Q1–Q4) or press [1–4] to select it.',
      'TUTORIAL (2/3): Use Left-Click / [E] for (+) focus, or Right-Click / [Q] for (-) defocus.',
      `TUTORIAL (3/3): Guide ${state.level.requiredIons} ions through the winding tube. Missed ions destabilize the crystal!`,
    ];

    const text = messages[state.tutorial.step];
    const boxW = Math.min(viewport.width - 40, 640);
    const boxH = 40;
    const x = (viewport.width - boxW) * 0.5;
    const y = viewport.height - boxH - 20;

    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    ctx.font = '600 13px system-ui, -apple-system, Segoe UI, Roboto, sans-serif';
    ctx.fillStyle = '#e0f2fe';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, viewport.width * 0.5, y + boxH * 0.5);
    ctx.restore();
  }

  function renderEnergyPopups() {
    ctx.save();
    ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
    ctx.textAlign = 'center';
    for (const pop of state.energyPopups) {
      const alpha = 1 - pop.life / pop.maxLife;
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
    }
    ctx.restore();
  }

  function renderIonStormEffects() {
    if (state.level.phase !== 'playing') return;

    // Electrical arcs during active ion storm
    if (state.storm.intensity > 0.05) {
      ctx.save();
      const arcCount = 3;
      for (let a = 0; a < arcCount; a++) {
        const t0 = ((state.time * 0.6 + a * 0.33) % 0.85);
        const pStart = evalIonTube(t0);
        const pEnd = evalIonTube(Math.min(1, t0 + 0.12));

        ctx.strokeStyle = a % 2 === 0
          ? `rgba(56, 189, 248, ${0.45 * state.storm.intensity})`
          : `rgba(192, 132, 252, ${0.45 * state.storm.intensity})`;
        ctx.lineWidth = 1.5;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 10;
        ctx.beginPath();
        ctx.moveTo(pStart.x, pStart.y);
        const midX = (pStart.x + pEnd.x) * 0.5 + (Math.random() - 0.5) * 24;
        const midY = (pStart.y + pEnd.y) * 0.5 + (Math.random() - 0.5) * 24;
        ctx.lineTo(midX, midY);
        ctx.lineTo(pEnd.x, pEnd.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Approaching or Active Storm Banner (top-center)
    if (state.storm.warning || state.storm.active) {
      ctx.save();
      const isActive = state.storm.active;
      const pulse = 0.65 + 0.35 * Math.sin(state.time * 8);
      const label = isActive
        ? '⚡ ION STORM ACTIVE — HIGH TURBULENCE ⚡'
        : '⚠ ION STORM APPROACHING ⚠';

      ctx.font = '700 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
      ctx.textAlign = 'center';
      ctx.fillStyle = isActive
        ? `rgba(192, 132, 252, ${pulse})`
        : `rgba(251, 191, 36, ${pulse})`;
      ctx.shadowColor = isActive ? '#a855f7' : '#f59e0b';
      ctx.shadowBlur = 10;
      ctx.fillText(label, viewport.width * 0.5, 28);
      ctx.restore();
    }
  }

  function render() {
    renderBackground();
    renderObservatoryDome();
    renderPenumbraShadows();
    renderIonTube();
    renderIonStormEffects();
    renderQuadrupoles();
    renderTiltingBeamAndCrystal();
    renderPulses();
    renderPlayer();
    renderEnergyPopups();
    // Level 5 completion radiant shockwave
    if (state.level.number === 5 && state.level.phase === 'won') {
      const r = 40 + ((state.time * 180) % Math.max(viewport.width, viewport.height));
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.35)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(viewport.width * 0.5, viewport.height * 0.46, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    renderReticle();
    renderHUD();
    renderTutorial();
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
