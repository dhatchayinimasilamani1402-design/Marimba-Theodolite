/* ==========================================================================
   MARIMBA THEODOLITE — Acoustic Surveying & Laser Viaduct Puzzle
   HTML5 Canvas + CSS3 + Vanilla JS (6-Stage Complete Edition)
   ========================================================================== */

(() => {
  "use strict";

  // Logical 16:9 arena coordinates scaled responsively to any viewport
  const WORLD_W = 1280;
  const WORLD_H = 720;
  const ABYSS_Y = 655;
  const PRISM_LIFT = 10;
  const RAMP_RUN = 28;
  const ANGLE_MIN = -75;
  const ANGLE_MAX = 75;
  const ALIGN_TOLERANCE_DEG = 2.4;
  const PERFECT_TOLERANCE_DEG = 0.65;
  const AUTOMATON_RADIUS = 15;
  const AUTOMATON_SPEED = 205;
  const GRAVITY = 560;

  // 8-note C Major Marimba Scale (C4 .. C5)
  // Bands: index 0..2 = bass, index 3 = mid (F4 sweet spot), index 4..7 = treble
  const PITCH_SCALE = [
    { name: "C4", freq: 261.63, band: "bass", heightPct: 100, color: "#6ba4ff" },
    { name: "D4", freq: 293.66, band: "bass", heightPct: 94, color: "#6ba4ff" },
    { name: "E4", freq: 329.63, band: "bass", heightPct: 88, color: "#6ba4ff" },
    { name: "F4", freq: 349.23, band: "mid", heightPct: 82, color: "#4bf2d4" },
    { name: "G4", freq: 392.00, band: "treble", heightPct: 76, color: "#ff8c6b" },
    { name: "A4", freq: 440.00, band: "treble", heightPct: 70, color: "#ff8c6b" },
    { name: "B4", freq: 493.88, band: "treble", heightPct: 64, color: "#ff8c6b" },
    { name: "C5", freq: 523.25, band: "treble", heightPct: 58, color: "#ff8c6b" }
  ];

  // ========================================================================
  // 1. PROCEDURAL WEB AUDIO MARIMBA SYNTHESIZER
  // ========================================================================
  class MarimbaAudio {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.musicEnabled = true;
      this.volume = 0.8;
      this.musicTimer = 0;
      this.musicStep = 0;
      this.musicPattern = [261.63, 392.00, 293.66, 440.00, 329.63, 392.00, 493.88, 440.00];
    }

    ensureContext() {
      if (this.muted || this.volume <= 0.001) return null;
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tickMusic(dt, active) {
      if (!active || !this.musicEnabled || this.muted || this.volume <= 0.001) return;
      if (!this.ctx || this.ctx.state !== "running") return;
      this.musicTimer -= dt;
      if (this.musicTimer <= 0) {
        this.musicTimer = 0.52;
        const freq = this.musicPattern[this.musicStep % this.musicPattern.length];
        this.playMarimbaNote(freq * 0.5, 0.042, 0.72);
        if (this.musicStep % 4 === 0) {
          this.playMarimbaNote(130.81, 0.035, 1.05);
        }
        this.musicStep++;
      }
    }

    playMarimbaNote(freq, gainLevel = 0.22, duration = 0.65) {
      const ctx = this.ensureContext();
      if (!ctx) return;

      const scaledGain = Math.max(0.0015, gainLevel * this.volume);
      const now = ctx.currentTime;
      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, now);
      master.gain.exponentialRampToValueAtTime(scaledGain, now + 0.008);
      master.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      master.connect(ctx.destination);

      // Warm rosewood fundamental
      const osc1 = ctx.createOscillator();
      osc1.type = "sine";
      osc1.frequency.setValueAtTime(freq, now);
      osc1.connect(master);
      osc1.start(now);
      osc1.stop(now + duration + 0.02);

      // Marimba 4th harmonic overtone (classic tuned resonator bar)
      const osc2 = ctx.createOscillator();
      const overtoneGain = ctx.createGain();
      osc2.type = "triangle";
      osc2.frequency.setValueAtTime(freq * 4, now);
      overtoneGain.gain.setValueAtTime(0.28, now);
      overtoneGain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc2.connect(overtoneGain);
      overtoneGain.connect(master);
      osc2.start(now);
      osc2.stop(now + 0.16);
    }

    playNodeSwitch(nodeIdx) {
      this.playMarimbaNote(nodeIdx === 0 ? 523.25 : 587.33, 0.07, 0.22);
    }

    playLockChime(freq) {
      this.playMarimbaNote(freq, 0.16, 0.5);
      setTimeout(() => this.playMarimbaNote(freq * 1.5, 0.12, 0.55), 70);
    }

    playViaductStrike(freq) {
      this.playMarimbaNote(freq, 0.28, 1.0);
      setTimeout(() => this.playMarimbaNote(freq * 2, 0.14, 0.8), 45);
      // Laser beam activation harmonic sweep
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.exponentialRampToValueAtTime(freq * 2, now + 0.35);
      g.gain.setValueAtTime(0.001, now);
      g.gain.exponentialRampToValueAtTime(Math.max(0.002, 0.12 * this.volume), now + 0.05);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.45);
    }

    playDampenerThud() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(280, now);
      filter.connect(ctx.destination);

      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(128, now);
      osc.frequency.exponentialRampToValueAtTime(44, now + 0.22);
      g.gain.setValueAtTime(Math.max(0.002, 0.26 * this.volume), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(filter);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    playSentryWarning() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.12);
      g.gain.setValueAtTime(Math.max(0.002, 0.08 * this.volume), now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.15);
    }

    playSentryAlarm() {
      const ctx = this.ensureContext();
      if (!ctx) return;
      const now = ctx.currentTime;
      [660, 880].forEach((f, idx) => {
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(f, now + idx * 0.08);
        osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + idx * 0.08 + 0.28);
        g.gain.setValueAtTime(Math.max(0.002, 0.14 * this.volume), now + idx * 0.08);
        g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.3);
        osc.connect(g);
        g.connect(ctx.destination);
        osc.start(now + idx * 0.08);
        osc.stop(now + idx * 0.08 + 0.32);
      });
    }

    playStageClear() {
      const notes = [349.23, 440.0, 523.25, 698.46];
      notes.forEach((f, i) => {
        setTimeout(() => this.playMarimbaNote(f, 0.2, 0.85), i * 95);
      });
    }

    playTestChord() {
      [261.63, 329.63, 392.0, 523.25].forEach((f, i) => {
        setTimeout(() => this.playMarimbaNote(f, 0.16, 0.65), i * 65);
      });
    }
  }

  // ========================================================================
  // 2. SIX HANDCRAFTED AMPHITHEATER LEVELS
  // ========================================================================
  const LEVELS = [
    {
      id: 1,
      name: "First Resonance",
      difficulty: "Easy",
      singleChasm: true,
      tutorial: true,
      objective: "Learn to align the theodolite and construct the first laser viaduct.",
      hint: "Aim both telescopes at each other (0°), match pitch, then Strike [Space].",
      startBay: { p0: { x: 60, y: 400 }, p1: { x: 210, y: 400 } },
      leftTerrace: { p0: { x: 210, y: 400 }, p1: { x: 345, y: 400 } },
      rightTerrace: { p0: { x: 935, y: 400 }, p1: { x: 1070, y: 400 } },
      goalBay: { p0: { x: 1070, y: 400 }, p1: { x: 1220, y: 400 } },
      goalX: 1155,
      nodeA: { t: 0.65, angleDeg: -22, pitch: 2 },
      nodeB: { t: 0.35, angleDeg: 24, pitch: 0 },
      dampeners: [],
      sentries: []
    },
    {
      id: 2,
      name: "Twin Angles",
      difficulty: "Easy-Medium",
      objective: "Connect multiple points using accurate laser alignment.",
      hint: "Aim both nodes at Relay Prism [R1] and match mallet pitch (D4) to bridge the wide chasm.",
      startBay: { p0: { x: 50, y: 425 }, p1: { x: 175, y: 425 } },
      leftTerrace: { p0: { x: 175, y: 425 }, p1: { x: 305, y: 385 } },
      rightTerrace: { p0: { x: 975, y: 385 }, p1: { x: 1105, y: 425 } },
      goalBay: { p0: { x: 1105, y: 425 }, p1: { x: 1230, y: 425 } },
      goalX: 1170,
      relayPoints: [
        { x: 640, y: 328, label: "R1" }
      ],
      nodeA: { t: 0.45, angleDeg: 10, pitch: 1 },
      nodeB: { t: 0.55, angleDeg: 14, pitch: 4 },
      dampeners: [
        { x: 640, y: 432, w: 58, h: 92, moveAxis: null },
        { x: 470, y: 430, w: 40, h: 52, moveAxis: "y", amp: 24, speed: 0.55, phase: 0 }
      ],
      sentries: []
    },
    {
      id: 3,
      name: "Silent Passage",
      difficulty: "Medium",
      alignToleranceDeg: 1.6,
      objective: "Construct the laser viaduct without waking the sentries.",
      hint: "Thread the narrow passage (y≈357) on low pitch (C4–F4), and Strike when the off-beat baffle opens.",
      startBay: { p0: { x: 60, y: 355 }, p1: { x: 200, y: 355 } },
      leftTerrace: { p0: { x: 200, y: 355 }, p1: { x: 370, y: 430 } },
      rightTerrace: { p0: { x: 910, y: 430 }, p1: { x: 1080, y: 355 } },
      goalBay: { p0: { x: 1080, y: 355 }, p1: { x: 1220, y: 355 } },
      goalX: 1155,
      nodeA: { t: 0.7, angleDeg: -15, pitch: 6 },
      nodeB: { t: 0.3, angleDeg: -14, pitch: 6 },
      dampeners: [
        { x: 640, y: 276, w: 58, h: 90, moveAxis: null },
        { x: 640, y: 358, w: 40, h: 42, moveAxis: null, pulseCycle: 8.8, pulseDuty: 0.28, pulseOffset: 0.0 }
      ],
      sentries: [
        {
          x: 550,
          y: 486,
          radius: 135,
          band: "treble",
          name: "Treble Owl",
          patrol: { type: "walkway_pingpong", minX: 465, maxX: 635, speed: 0.72, phase: 0 }
        },
        {
          x: 740,
          y: 492,
          radius: 112,
          band: "all",
          name: "Walkway Watcher",
          patrol: { type: "walkway_pingpong", minX: 660, maxX: 815, speed: 0.72, phase: Math.PI }
        }
      ]
    },
    {
      id: 4,
      name: "Off-Beat Chamber",
      difficulty: "Medium-Hard",
      objective: "Complete the viaduct while avoiding moving acoustic dampeners.",
      hint: "Link A→R1→R2→B on low/mid pitch (C4–F4), and Strike after the double off-beat pulse clears with the pendulums.",
      startBay: { p0: { x: 55, y: 315 }, p1: { x: 180, y: 315 } },
      leftTerrace: { p0: { x: 180, y: 315 }, p1: { x: 355, y: 425 } },
      rightTerrace: { p0: { x: 925, y: 440 }, p1: { x: 1100, y: 325 } },
      goalBay: { p0: { x: 1100, y: 325 }, p1: { x: 1225, y: 325 } },
      goalX: 1165,
      relayPoints: [
        { x: 515, y: 320, label: "R1" },
        { x: 765, y: 390, label: "R2" }
      ],
      nodeA: { t: 0.45, angleDeg: -14, pitch: 5 },
      nodeB: { t: 0.65, angleDeg: 18, pitch: 2 },
      dampeners: [
        { x: 395, y: 265, w: 44, h: 62, moveAxis: "y", amp: 60, speed: 0.65, phase: 0 },
        {
          x: 640,
          y: 355,
          w: 46,
          h: 66,
          moveAxis: null,
          pulseCycle: 9.666,
          pulseWindows: [[0.0, 0.14], [0.24, 0.38]],
          pulseOffset: 0.0
        },
        { x: 865, y: 342, w: 44, h: 62, moveAxis: "y", amp: 62, speed: 0.65, phase: 0.15 }
      ],
      sentries: [
        {
          x: 640,
          y: 488,
          radius: 130,
          band: "treble",
          name: "Treble Sentry",
          patrol: { type: "walkway_pingpong", minX: 520, maxX: 760, speed: 0.78, phase: 0 }
        }
      ]
    },
    {
      id: 5,
      name: "Resonance Maze",
      difficulty: "Hard",
      alignToleranceDeg: 1.25,
      multiChasm: true,
      objective: "Thread the 5-node resonance maze across multiple chasms with narrow tolerances and complex timing.",
      hint: "Raise A & B high, tune both to F4, aim (±1.25°) into T1/T3, and Strike as the double off-beat & pendulums open.",
      startBay: { p0: { x: 50, y: 420 }, p1: { x: 175, y: 420 } },
      leftTerrace: { p0: { x: 175, y: 420 }, p1: { x: 315, y: 345 } },
      rightTerrace: { p0: { x: 965, y: 345 }, p1: { x: 1105, y: 420 } },
      goalBay: { p0: { x: 1105, y: 420 }, p1: { x: 1230, y: 420 } },
      goalX: 1170,
      relayPoints: [
        { x: 450, y: 305, label: "T1", isTheodolite: true },
        { x: 640, y: 400, label: "T2", isTheodolite: true },
        { x: 830, y: 305, label: "T3", isTheodolite: true }
      ],
      nodeA: { t: 0.15, angleDeg: 18, pitch: 0 },
      nodeB: { t: 0.85, angleDeg: -18, pitch: 6 },
      dampeners: [
        { x: 315, y: 395, w: 46, h: 84, moveAxis: null },
        { x: 965, y: 395, w: 46, h: 84, moveAxis: null },
        { x: 395, y: 262, w: 40, h: 58, moveAxis: "y", amp: 60, speed: 0.62, phase: 0 },
        {
          x: 735,
          y: 352,
          w: 42,
          h: 56,
          moveAxis: null,
          pulseCycle: 10.134,
          pulseWindows: [[0.0, 0.16], [0.26, 0.40]],
          pulseOffset: 0.0
        },
        { x: 895, y: 262, w: 40, h: 58, moveAxis: "y", amp: 60, speed: 0.62, phase: 0.15 }
      ],
      sentries: [
        {
          x: 525,
          y: 486,
          radius: 130,
          band: "treble",
          name: "Treble Owl",
          patrol: { type: "walkway_pingpong", minX: 465, maxX: 590, speed: 0.85, phase: 0 }
        },
        {
          x: 755,
          y: 490,
          radius: 130,
          band: "bass",
          name: "Bass Sentry",
          patrol: { type: "march_pause", minX: 690, maxX: 815, speed: 0.85, phase: Math.PI }
        }
      ]
    },
    {
      id: 6,
      name: "Grand Amphitheater",
      difficulty: "Very Hard",
      alignToleranceDeg: 1.15,
      requiredPitch: 3,
      grandAmphitheater: true,
      objective: "Complete the final laser network while avoiding every hazard.",
      hint: "Calibrate both networks to F4 (349.2 Hz), align (±1.15°) with T1 & T2, and Strike when pendulums & off-beat clear.",
      startBay: { p0: { x: 45, y: 325 }, p1: { x: 165, y: 325 } },
      leftTerrace: { p0: { x: 165, y: 325 }, p1: { x: 315, y: 420 } },
      midPlatform: { p0: { x: 575, y: 375 }, p1: { x: 705, y: 375 } },
      rightTerrace: { p0: { x: 965, y: 420 }, p1: { x: 1115, y: 325 } },
      goalBay: { p0: { x: 1115, y: 325 }, p1: { x: 1235, y: 325 } },
      goalX: 1180,
      relayPoints: [
        { x: 575, y: 365, label: "T1", isTheodolite: true },
        { x: 705, y: 365, label: "T2", isTheodolite: true }
      ],
      nodeA: { t: 0.78, angleDeg: -20, pitch: 7 },
      nodeB: { t: 0.22, angleDeg: 22, pitch: 0 },
      dampeners: [
        { x: 400, y: 435, w: 46, h: 88, moveAxis: null },
        { x: 880, y: 435, w: 46, h: 88, moveAxis: null },
        { x: 420, y: 295, w: 42, h: 58, moveAxis: "y", amp: 62, speed: 0.60, phase: 0 },
        {
          x: 815,
          y: 357,
          w: 42,
          h: 58,
          moveAxis: null,
          pulseCycle: 10.472,
          pulseWindows: [[0.0, 0.15], [0.25, 0.40]],
          pulseOffset: 0.0
        },
        { x: 925, y: 290, w: 42, h: 58, moveAxis: "y", amp: 62, speed: 0.60, phase: 0.18 }
      ],
      sentries: [
        {
          x: 640,
          y: 500,
          radius: 112,
          band: "all",
          name: "Full-Band Sentinel",
          patrol: { type: "march_pause", minX: 485, maxX: 795, speed: 0.78, phase: 0 }
        },
        {
          x: 470,
          y: 292,
          radius: 120,
          band: "treble",
          name: "Treble Owl",
          patrol: { type: "figure8", ampX: 28, ampY: 10, speed: 0.9, phase: 0 }
        },
        {
          x: 845,
          y: 292,
          radius: 120,
          band: "bass",
          name: "Bass Drum Sentry",
          patrol: { type: "figure8", ampX: 28, ampY: 10, speed: 0.9, phase: Math.PI }
        }
      ]
    }
  ];

  // ========================================================================
  // 3. GEOMETRY & MATH HELPERS
  // ========================================================================
  function clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpPt(p0, p1, t) {
    return { x: lerp(p0.x, p1.x, t), y: lerp(p0.y, p1.y, t) };
  }

  function dist(a, b) {
    return Math.hypot(b.x - a.x, b.y - a.y);
  }

  function pointToSegmentDist(p, a, b) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return { dist: dist(p, a), t: 0, closest: { ...a } };
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / lenSq, 0, 1);
    const closest = { x: a.x + t * dx, y: a.y + t * dy };
    return { dist: dist(p, closest), t, closest };
  }

  function circleIntersectsRect(circle, radius, rect) {
    const closestX = clamp(circle.x, rect.x - rect.w / 2, rect.x + rect.w / 2);
    const closestY = clamp(circle.y, rect.y - rect.h / 2, rect.y + rect.h / 2);
    return dist(circle, { x: closestX, y: closestY }) <= radius;
  }

  // Liang-Barsky segment vs AABB intersection; returns hit fraction [0..1] or null
  function segmentIntersectsRect(p0, p1, rect) {
    const left = rect.x - rect.w / 2;
    const right = rect.x + rect.w / 2;
    const top = rect.y - rect.h / 2;
    const bottom = rect.y + rect.h / 2;

    const dx = p1.x - p0.x;
    const dy = p1.y - p0.y;
    let t0 = 0;
    let t1 = 1;

    const checks = [
      [-dx, p0.x - left],
      [dx, right - p0.x],
      [-dy, p0.y - top],
      [dy, bottom - p0.y]
    ];

    for (const [p, q] of checks) {
      if (Math.abs(p) < 1e-8) {
        if (q < 0) return null;
      } else {
        const r = q / p;
        if (p < 0) {
          if (r > t1) return null;
          if (r > t0) t0 = r;
        } else {
          if (r < t0) return null;
          if (r < t1) t1 = r;
        }
      }
    }
    return t0 <= t1 ? t0 : null;
  }

  function segmentIntersectsSegment(a, b, c, d) {
    const r = { x: b.x - a.x, y: b.y - a.y };
    const s = { x: d.x - c.x, y: d.y - c.y };
    const denom = r.x * s.y - r.y * s.x;
    if (Math.abs(denom) < 1e-8) return null;
    const qp = { x: c.x - a.x, y: c.y - a.y };
    const t = (qp.x * s.y - qp.y * s.x) / denom;
    const u = (qp.x * r.y - qp.y * r.x) / denom;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return t;
    return null;
  }

  function rayIntersectsCircle(origin, end, center, radius) {
    const dx = end.x - origin.x;
    const dy = end.y - origin.y;
    const fx = origin.x - center.x;
    const fy = origin.y - center.y;
    const a = dx * dx + dy * dy;
    const b = 2 * (fx * dx + fy * dy);
    const c = fx * fx + fy * fy - radius * radius;
    const disc = b * b - 4 * a * c;
    if (disc < 0 || a < 1e-8) return null;
    const sqrtD = Math.sqrt(disc);
    const t1 = (-b - sqrtD) / (2 * a);
    const t2 = (-b + sqrtD) / (2 * a);
    if (t1 >= 0 && t1 <= 1) return t1;
    if (t2 >= 0 && t2 <= 1) return t2;
    return null;
  }

  function doesPitchTriggerSentry(pitchIndex, band) {
    const noteBand = PITCH_SCALE[pitchIndex].band;
    if (band === "all") return true;
    return noteBand === band;
  }

  // ========================================================================
  // 4. STORAGE & PROGRESSION
  // ========================================================================
  const STORAGE_KEY = "marimba_theodolite_progress_v1";
  const SETTINGS_KEY = "marimba_theodolite_settings_v1";

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          unlocked: clamp(parsed.unlocked || 1, 1, LEVELS.length),
          stars: parsed.stars || {}
        };
      }
    } catch (_) {}
    return { unlocked: 1, stars: {} };
  }

  function saveProgress(progress) {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    } catch (_) {}
  }

  function loadSettings() {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          volume: clamp(typeof parsed.volume === "number" ? parsed.volume : 0.8, 0, 1),
          muted: !!parsed.muted,
          musicEnabled: parsed.musicEnabled !== false,
          prismSnap: parsed.prismSnap !== false,
          showHints: parsed.showHints !== false
        };
      }
    } catch (_) {}
    return { volume: 0.8, muted: false, musicEnabled: true, prismSnap: true, showHints: true };
  }

  function saveSettings(settings) {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (_) {}
  }

  // ========================================================================
  // 5. MAIN GAME ENGINE
  // ========================================================================
  class MarimbaTheodoliteGame {
    constructor() {
      this.canvas = document.getElementById("gameCanvas");
      this.ctx = this.canvas.getContext("2d");

      this.audio = new MarimbaAudio();
      this.progress = loadProgress();
      this.settings = loadSettings();
      this.audio.volume = this.settings.volume;
      this.audio.muted = this.settings.muted;
      this.audio.musicEnabled = this.settings.musicEnabled;
      this.confirmResetArmed = false;
      this.shake = { mag: 0, time: 0 };

      // Viewport transform (world 1280x720 -> canvas pixels)
      this.view = { scale: 1, offsetX: 0, offsetY: 0, dpr: 1, cssW: 1280, cssH: 720 };

      // Game state
      this.state = "TITLE"; // TITLE, PLAYING, CROSSING, FAIL, CLEAR, VICTORY
      this.levelIndex = 0;
      this.level = null;
      this.activeNode = 0; // 0 = A (West), 1 = B (East)
      this.nodes = [];
      this.dampeners = [];
      this.sentries = [];
      this.automaton = null;
      this.bridgePath = [];
      this.bridgeBuild = 0;
      this.particles = [];
      this.ripples = [];
      this.motes = [];
      this.keys = new Set();

      this.time = 0;
      this.lastFrame = 0;
      this.strikesThisStage = 0;
      this.wasLocked = false;
      this.failTimer = 0;
      this.failMessage = "";
      this.toastTimer = 0;

      // Mouse & continuous hold-control state
      this.mouse = { x: 640, y: 360, inside: false, down: false, dragMode: null, dragNode: -1, hoverTarget: null };
      this.holdAction = null;
      this.pitchHold = { dir: 0, timer: 0 };

      this.initMotes();
      this.bindDOM();
      this.buildMarimbaUI();
      this.applySettingsUI();
      this.resizeCanvas();
      this.loadLevel(0, false);
      this.updatePlayButtonLabel();

      window.addEventListener("resize", () => this.resizeCanvas());
      requestAnimationFrame((ts) => this.loop(ts));
    }

    initMotes() {
      this.motes = [];
      for (let i = 0; i < 42; i++) {
        this.motes.push({
          x: Math.random() * WORLD_W,
          y: 60 + Math.random() * (WORLD_H - 120),
          r: 0.9 + Math.random() * 2.1,
          vx: (Math.random() - 0.5) * 10,
          vy: -4 - Math.random() * 10,
          alpha: 0.12 + Math.random() * 0.28
        });
      }
    }

    bindDOM() {
      const $ = (id) => document.getElementById(id);
      this.ui = {
        hudTop: $("hudTop"),
        hudBottom: $("hudBottom"),
        hudObjective: $("hudObjective"),
        stagePips: $("stagePips"),
        crossingPct: $("crossingPct"),
        traversalFill: $("traversalFill"),
        alignPctVal: $("alignPctVal"),
        alignPctFill: $("alignPctFill"),
        sentryAlertStatus: $("sentryAlertStatus"),
        sentryAlertFill: $("sentryAlertFill"),
        objectiveText: $("objectiveText"),
        chkAlign: $("chkAlign"),
        chkPitch: $("chkPitch"),
        chkClear: $("chkClear"),
        telemSpan: $("telemSpan"),
        telemBearing: $("telemBearing"),
        telemPitch: $("telemPitch"),
        vernierNeedle: $("vernierNeedle"),
        readoutPitch: $("readoutPitch"),
        failBanner: $("failBanner"),
        failBannerMsg: $("failBannerMsg"),
        tutorialBanner: $("tutorialBanner"),
        tutStepNum: $("tutStepNum"),
        tutMessage: $("tutMessage"),
        tutDots: $("tutDots"),
        levelNumber: $("levelNumber"),
        levelTitle: $("levelTitle"),
        hintChip: $("hintChip"),
        pillSightA: $("pillSightA"),
        pillSightB: $("pillSightB"),
        pillPitch: $("pillPitch"),
        pillPath: $("pillPath"),
        btnNodeA: $("btnNodeA"),
        btnNodeB: $("btnNodeB"),
        readoutRail: $("readoutRail"),
        readoutAngle: $("readoutAngle"),
        marimbaKeys: $("marimbaKeys"),
        btnStrike: $("btnStrike"),
        toastBanner: $("toastBanner"),
        overlayTitle: $("overlayTitle"),
        overlayLevels: $("overlayLevels"),
        overlayHelp: $("overlayHelp"),
        overlaySettings: $("overlaySettings"),
        overlayExit: $("overlayExit"),
        overlayClear: $("overlayClear"),
        overlayVictory: $("overlayVictory"),
        levelGrid: $("levelGrid"),
        levelSummary: $("levelSummary"),
        btnUnlockAll: $("btnUnlockAll"),
        clearStars: $("clearStars"),
        clearTitle: $("clearTitle"),
        clearStats: $("clearStats"),
        clearBreakdown: $("clearBreakdown"),
        victoryStats: $("victoryStats"),
        victoryRank: $("victoryRank"),
        victoryGrid: $("victoryGrid"),
        btnPlay: $("btnPlay"),
        btnMute: $("btnMute"),
        btnMenuMute: $("btnMenuMute"),
        menuVolumeSlider: $("menuVolumeSlider"),
        menuVolumeVal: $("menuVolumeVal"),
        btnSettingMute: $("btnSettingMute"),
        btnSettingMusic: $("btnSettingMusic"),
        settingVolumeSlider: $("settingVolumeSlider"),
        settingVolumeVal: $("settingVolumeVal"),
        btnSettingSnap: $("btnSettingSnap"),
        btnSettingHints: $("btnSettingHints"),
        btnResetProgress: $("btnResetProgress")
      };

      $("btnPlay").addEventListener("click", () => {
        this.audio.ensureContext();
        const startIdx = clamp(this.progress.unlocked - 1, 0, LEVELS.length - 1);
        this.loadLevel(startIdx, true);
      });
      $("btnTitleLevels").addEventListener("click", () => this.openLevelSelect());
      $("btnTitleHelp").addEventListener("click", () => this.ui.overlayHelp.classList.remove("hidden"));
      $("btnTitleSettings").addEventListener("click", () => this.openSettings());
      $("btnExit").addEventListener("click", () => this.exitGame());
      $("btnReturnFromExit").addEventListener("click", () => {
        this.ui.overlayExit.classList.add("hidden");
        this.returnToMainMenu();
      });

      $("btnLevels").addEventListener("click", () => this.openLevelSelect());
      $("btnCloseLevels").addEventListener("click", () => this.ui.overlayLevels.classList.add("hidden"));
      $("btnHelp").addEventListener("click", () => this.ui.overlayHelp.classList.remove("hidden"));
      $("btnCloseHelp").addEventListener("click", () => this.ui.overlayHelp.classList.add("hidden"));
      $("btnSettings").addEventListener("click", () => this.openSettings());
      $("btnCloseSettings").addEventListener("click", () => {
        this.confirmResetArmed = false;
        this.ui.btnResetProgress.textContent = "Reset Data";
        this.ui.overlaySettings.classList.add("hidden");
      });
      $("btnMainMenu").addEventListener("click", () => this.returnToMainMenu());

      $("btnReset").addEventListener("click", () => this.loadLevel(this.levelIndex, true));
      $("btnMute").addEventListener("click", () => this.toggleMute());
      $("btnMenuMute").addEventListener("click", () => this.toggleMute());
      $("btnSettingMute").addEventListener("click", () => this.toggleMute());
      $("btnTestSound").addEventListener("click", () => {
        if (this.audio.muted) this.toggleMute();
        this.audio.ensureContext();
        this.audio.playTestChord();
      });

      const handleVolumeInput = (e) => {
        const pct = clamp(Number(e.target.value), 0, 100);
        this.setVolume(pct / 100);
      };
      this.ui.menuVolumeSlider.addEventListener("input", handleVolumeInput);
      this.ui.settingVolumeSlider.addEventListener("input", handleVolumeInput);

      this.ui.btnSettingSnap.addEventListener("click", () => {
        this.settings.prismSnap = !this.settings.prismSnap;
        saveSettings(this.settings);
        this.applySettingsUI();
      });
      this.ui.btnSettingMusic.addEventListener("click", () => {
        this.settings.musicEnabled = !this.settings.musicEnabled;
        this.audio.musicEnabled = this.settings.musicEnabled;
        saveSettings(this.settings);
        this.applySettingsUI();
      });
      this.ui.btnSettingHints.addEventListener("click", () => {
        this.settings.showHints = !this.settings.showHints;
        saveSettings(this.settings);
        this.applySettingsUI();
      });
      this.ui.btnResetProgress.addEventListener("click", () => {
        if (!this.confirmResetArmed) {
          this.confirmResetArmed = true;
          this.ui.btnResetProgress.textContent = "Confirm Reset?";
          return;
        }
        this.confirmResetArmed = false;
        this.progress = { unlocked: 1, stars: {} };
        saveProgress(this.progress);
        this.ui.btnResetProgress.textContent = "Progress Cleared";
        this.updatePlayButtonLabel();
        if (this.level) this.renderStagePips();
      });

      $("btnNodeA").addEventListener("click", () => this.selectNode(0));
      $("btnNodeB").addEventListener("click", () => this.selectNode(1));

      const bindHoldButton = (id, actionName) => {
        const el = $(id);
        el.addEventListener("pointerdown", (e) => {
          e.preventDefault();
          this.holdAction = actionName;
          if (actionName === "railDown") this.nudgeRail(-0.025);
          else if (actionName === "railUp") this.nudgeRail(0.025);
          else if (actionName === "angleCCW") this.nudgeAngle(-0.8);
          else if (actionName === "angleCW") this.nudgeAngle(0.8);
        });
      };
      bindHoldButton("btnRailDown", "railDown");
      bindHoldButton("btnRailUp", "railUp");
      bindHoldButton("btnAngleCCW", "angleCCW");
      bindHoldButton("btnAngleCW", "angleCW");
      window.addEventListener("pointerup", () => { this.holdAction = null; });
      window.addEventListener("pointercancel", () => { this.holdAction = null; });

      $("btnStrike").addEventListener("click", () => this.triggerStrike());

      $("btnNextLevel").addEventListener("click", () => {
        this.ui.overlayClear.classList.add("hidden");
        if (this.levelIndex + 1 < LEVELS.length) {
          this.loadLevel(this.levelIndex + 1, true);
        } else {
          this.showVictory();
        }
      });
      $("btnReplayLevel").addEventListener("click", () => {
        this.ui.overlayClear.classList.add("hidden");
        this.loadLevel(this.levelIndex, true);
      });
      $("btnClearLevels").addEventListener("click", () => {
        this.ui.overlayClear.classList.add("hidden");
        this.openLevelSelect();
      });
      $("btnVictoryReplay").addEventListener("click", () => {
        this.ui.overlayVictory.classList.add("hidden");
        this.openLevelSelect();
      });
      $("btnVictoryMenu").addEventListener("click", () => {
        this.ui.overlayVictory.classList.add("hidden");
        this.returnToMainMenu();
      });
      this.ui.btnUnlockAll.addEventListener("click", () => {
        this.progress.unlocked = LEVELS.length;
        saveProgress(this.progress);
        this.updatePlayButtonLabel();
        this.openLevelSelect();
      });

      // Keyboard controls
      window.addEventListener("keydown", (e) => this.onKeyDown(e));
      window.addEventListener("keyup", (e) => this.onKeyUp(e));
      window.addEventListener("blur", () => {
        this.keys.clear();
        this.holdAction = null;
        this.pitchHold.dir = 0;
        this.onMouseUp();
      });

      // Canvas mouse & wheel controls
      this.canvas.addEventListener("mousedown", (e) => this.onMouseDown(e));
      this.canvas.addEventListener("mouseleave", () => { this.mouse.inside = false; });
      window.addEventListener("mousemove", (e) => this.onMouseMove(e));
      window.addEventListener("mouseup", () => this.onMouseUp());
      this.canvas.addEventListener("wheel", (e) => this.onWheel(e), { passive: false });
    }

    buildMarimbaUI() {
      this.ui.marimbaKeys.innerHTML = "";
      PITCH_SCALE.forEach((p, idx) => {
        const btn = document.createElement("button");
        btn.className = `marimba-key band-${p.band}`;
        btn.style.height = `${Math.round(p.heightPct * 0.34)}px`;
        btn.textContent = p.name;
        btn.title = `${p.name} (${Math.round(p.freq)} Hz · ${p.band.toUpperCase()})`;
        btn.addEventListener("click", () => {
          if (this.state !== "PLAYING") return;
          this.setPitch(this.activeNode, idx, true);
        });
        this.ui.marimbaKeys.appendChild(btn);
      });
    }

    resizeCanvas() {
      const rect = this.canvas.parentElement.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));

      const scale = Math.min(rect.width / WORLD_W, rect.height / WORLD_H);
      const offsetX = (rect.width - WORLD_W * scale) / 2;
      const offsetY = (rect.height - WORLD_H * scale) / 2;

      this.view = { scale, offsetX, offsetY, dpr, cssW: rect.width, cssH: rect.height };
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      return {
        x: (sx - this.view.offsetX) / this.view.scale,
        y: (sy - this.view.offsetY) / this.view.scale
      };
    }

    // ====================================================================
    // 6. LEVEL LOADING & RESET
    // ====================================================================
    loadLevel(idx, enterPlaying = true) {
      this.levelIndex = clamp(idx, 0, LEVELS.length - 1);
      const def = LEVELS[this.levelIndex];
      this.level = def;
      this.activeNode = 0;
      this.strikesThisStage = 0;
      this.wasLocked = false;
      this.failTimer = 0;
      this.toastTimer = 0;
      this.particles = [];
      this.ripples = [];
      this.bridgePath = [];
      this.bridgeBuild = 0;
      this.holdAction = null;
      this.pitchHold.dir = 0;
      this.shake = { mag: 0, time: 0 };
      this._lastHudSig = "";
      this.ui.toastBanner.classList.add("hidden");

      this.nodes = [
        {
          id: 0,
          label: "A",
          facing: 1,
          terrace: def.leftTerrace,
          t: def.nodeA.t,
          targetT: def.nodeA.t,
          angleDeg: def.nodeA.angleDeg,
          targetAngleDeg: def.nodeA.angleDeg,
          pitch: def.nodeA.pitch,
          malletAnim: 0
        },
        {
          id: 1,
          label: "B",
          facing: -1,
          terrace: def.rightTerrace,
          t: def.nodeB.t,
          targetT: def.nodeB.t,
          angleDeg: def.nodeB.angleDeg,
          targetAngleDeg: def.nodeB.angleDeg,
          pitch: def.nodeB.pitch,
          malletAnim: 0
        }
      ];

      this.dampeners = def.dampeners.map((d) => ({
        ...d,
        baseX: d.x,
        baseY: d.y,
        active: true,
        warning: false,
        cyclePhase: 0,
        hitFlash: 0
      }));
      this.updateDampeners(0);

      this.sentries = def.sentries.map((s) => ({
        ...s,
        baseX: s.x,
        baseY: s.y,
        wakeLevel: 0,
        awake: false,
        pulse: 0
      }));
      this.updateSentries(0);

      this.resetAutomaton();
      this.ui.failBanner.classList.add("hidden");

      if (enterPlaying) {
        this.state = "PLAYING";
        this.ui.overlayTitle.classList.add("hidden");
        this.ui.overlayLevels.classList.add("hidden");
        this.ui.overlayHelp.classList.add("hidden");
        this.ui.overlaySettings.classList.add("hidden");
        this.ui.overlayExit.classList.add("hidden");
        this.ui.overlayClear.classList.add("hidden");
        this.ui.overlayVictory.classList.add("hidden");
        this.ui.hudTop.classList.remove("hidden");
        this.ui.hudBottom.classList.remove("hidden");
        this.ui.hudObjective.classList.remove("hidden");
      }

      this.ui.levelNumber.textContent = `STAGE ${def.id} / ${LEVELS.length}`;
      this.ui.levelTitle.textContent = def.name;
      this.ui.hintChip.textContent = def.hint;
      this.ui.objectiveText.textContent = `Objective: ${def.objective || `Cross ${def.name} to the Resonance Arch`}`;
      this.renderStagePips();
      this.updateTraversalProgress();
      this.syncHUD();
    }

    resetAutomaton() {
      const sp = this.level.startBay.p0;
      const sx = sp.x + 42;
      const sy = sp.y;
      this.automaton = {
        surfX: sx,
        surfY: sy,
        x: sx,
        y: sy - AUTOMATON_RADIUS,
        vx: 0,
        vy: 0,
        rot: 0,
        onGround: true,
        freefall: false,
        segIndex: 0
      };
    }

    toggleMute() {
      this.audio.muted = !this.audio.muted;
      this.settings.muted = this.audio.muted;
      saveSettings(this.settings);
      this.applySettingsUI();
    }

    setVolume(vol) {
      this.settings.volume = clamp(vol, 0, 1);
      this.audio.volume = this.settings.volume;
      if (this.settings.volume > 0 && this.settings.muted) {
        this.settings.muted = false;
        this.audio.muted = false;
      }
      saveSettings(this.settings);
      this.applySettingsUI();
    }

    applySettingsUI() {
      const pct = Math.round(this.settings.volume * 100);
      const muted = this.settings.muted || pct === 0;
      this.ui.btnMute.textContent = muted ? "🔇" : "🔊";
      this.ui.btnMenuMute.textContent = muted ? "🔇 Muted" : "🔊 Sound On";
      this.ui.btnSettingMute.textContent = muted ? "🔇 Muted" : "🔊 Enabled";
      this.ui.btnSettingMute.classList.toggle("active", !muted);

      this.ui.menuVolumeSlider.value = pct;
      this.ui.menuVolumeVal.textContent = `${pct}%`;
      this.ui.settingVolumeSlider.value = pct;
      this.ui.settingVolumeVal.textContent = `${pct}%`;

      this.ui.btnSettingSnap.textContent = this.settings.prismSnap ? "On" : "Off";
      this.ui.btnSettingSnap.classList.toggle("active", this.settings.prismSnap);

      this.ui.btnSettingMusic.textContent = this.settings.musicEnabled ? "On" : "Off";
      this.ui.btnSettingMusic.classList.toggle("active", this.settings.musicEnabled);

      this.ui.btnSettingHints.textContent = this.settings.showHints ? "Shown" : "Hidden";
      this.ui.btnSettingHints.classList.toggle("active", this.settings.showHints);
      this.ui.hintChip.classList.toggle("hidden", !this.settings.showHints);
    }

    updatePlayButtonLabel() {
      const hasProgress = this.progress.unlocked > 1 || Object.keys(this.progress.stars).length > 0;
      const targetStage = clamp(this.progress.unlocked, 1, LEVELS.length);
      this.ui.btnPlay.textContent = hasProgress ? `Play · Stage ${targetStage}` : "Play";
    }

    openSettings() {
      this.confirmResetArmed = false;
      this.ui.btnResetProgress.textContent = "Reset Data";
      this.applySettingsUI();
      this.ui.overlaySettings.classList.remove("hidden");
    }

    returnToMainMenu() {
      this.state = "TITLE";
      this.bridgePath = [];
      this.keys.clear();
      this.ui.hudTop.classList.add("hidden");
      this.ui.hudBottom.classList.add("hidden");
      this.ui.hudObjective.classList.add("hidden");
      this.ui.tutorialBanner.classList.add("hidden");
      this.ui.failBanner.classList.add("hidden");
      this.ui.overlayLevels.classList.add("hidden");
      this.ui.overlayHelp.classList.add("hidden");
      this.ui.overlaySettings.classList.add("hidden");
      this.ui.overlayClear.classList.add("hidden");
      this.ui.overlayVictory.classList.add("hidden");
      this.ui.overlayExit.classList.add("hidden");
      this.updatePlayButtonLabel();
      this.ui.overlayTitle.classList.remove("hidden");
    }

    exitGame() {
      this.ui.overlayTitle.classList.add("hidden");
      try {
        window.close();
      } catch (_) {}
      // Browser tabs often block window.close() unless script-opened; show graceful exit curtain
      this.ui.overlayExit.classList.remove("hidden");
    }

    openLevelSelect() {
      this.ui.levelGrid.innerHTML = "";
      let clearedCount = 0;
      let totalStars = 0;

      LEVELS.forEach((lvl, i) => {
        const unlocked = i + 1 <= this.progress.unlocked;
        const stars = this.progress.stars[lvl.id] || 0;
        const cleared = stars > 0;
        if (cleared) clearedCount++;
        totalStars += stars;

        const isCurrent = unlocked && !cleared && i + 1 === this.progress.unlocked;
        const card = document.createElement("button");
        card.className = "level-card";
        if (cleared) card.classList.add("cleared");
        if (isCurrent) card.classList.add("current");
        card.disabled = !unlocked;

        const starStr = "★".repeat(stars) + "☆".repeat(3 - stars);
        const statusStr = !unlocked
          ? "🔒 Locked"
          : cleared
            ? "✓ Cleared"
            : isCurrent
              ? "▶ Next Stage"
              : "○ Unlocked";

        card.innerHTML = `
          <span class="lc-num">STAGE ${lvl.id} · ${(lvl.difficulty || "Normal").toUpperCase()}</span>
          <span class="lc-title">${lvl.name}</span>
          <span class="lc-stars">${unlocked ? starStr : "☆☆☆"}</span>
          <span class="lc-status">${statusStr}</span>
        `;
        card.addEventListener("click", () => this.loadLevel(i, true));
        this.ui.levelGrid.appendChild(card);
      });

      this.ui.levelSummary.textContent = `Chambers Cleared: ${clearedCount} / ${LEVELS.length} · Stars: ${totalStars} / ${LEVELS.length * 3} ★`;
      this.ui.btnUnlockAll.classList.toggle("hidden", this.progress.unlocked >= LEVELS.length);
      this.ui.overlayLevels.classList.remove("hidden");
    }

    showToast(msg, type = "info", duration = 2.4) {
      this.ui.toastBanner.textContent = msg;
      this.ui.toastBanner.className = `toast ${type}`;
      this.toastTimer = duration;
    }

    // ====================================================================
    // 7. NODE GEOMETRY & NETWORK ALIGNMENT EVALUATION
    // ====================================================================
    getNodeGeometry(node) {
      const base = lerpPt(node.terrace.p0, node.terrace.p1, node.t);
      const tdx = node.terrace.p1.x - node.terrace.p0.x;
      const tdy = node.terrace.p1.y - node.terrace.p0.y;
      const tLen = Math.hypot(tdx, tdy) || 1;
      const tangent = { x: tdx / tLen, y: tdy / tLen };
      // Upward normal in screen coords
      const normal = { x: tangent.y, y: -tangent.x };
      if (normal.y > 0) {
        normal.x = -normal.x;
        normal.y = -normal.y;
      }
      const prism = {
        x: base.x + normal.x * PRISM_LIFT,
        y: base.y + normal.y * PRISM_LIFT
      };
      const rad = (node.angleDeg * Math.PI) / 180;
      const dir = {
        x: node.facing * Math.cos(rad),
        y: Math.sin(rad)
      };
      return { base, prism, dir, tangent, normal, tLen };
    }

    getLaserSegments(gA, gB) {
      const relays = (this.level && this.level.relayPoints) || [];
      const hasMid = !!(this.level && this.level.midPlatform && relays.length >= 2);
      if (hasMid) {
        return {
          hasMid: true,
          bridgeNodes: [gA.prism, ...relays, gB.prism],
          laserSegments: [[gA.prism, relays[0]], [relays[relays.length - 1], gB.prism]]
        };
      }
      const bridgeNodes = [gA.prism, ...relays, gB.prism];
      const laserSegments = [];
      for (let i = 0; i < bridgeNodes.length - 1; i++) {
        laserSegments.push([bridgeNodes[i], bridgeNodes[i + 1]]);
      }
      return { hasMid: false, bridgeNodes, laserSegments };
    }

    evaluateNetwork() {
      const gA = this.getNodeGeometry(this.nodes[0]);
      const gB = this.getNodeGeometry(this.nodes[1]);
      const relays = (this.level && this.level.relayPoints) || [];
      const aimTargetA = relays.length > 0 ? relays[0] : gB.prism;
      const aimTargetB = relays.length > 0 ? relays[relays.length - 1] : gA.prism;
      const { hasMid, bridgeNodes, laserSegments } = this.getLaserSegments(gA, gB);

      const targetAngleA = (Math.atan2(aimTargetA.y - gA.prism.y, aimTargetA.x - gA.prism.x) * 180) / Math.PI;
      const targetAngleB = (Math.atan2(aimTargetB.y - gB.prism.y, gB.prism.x - aimTargetB.x) * 180) / Math.PI;

      const signedErrA = this.nodes[0].angleDeg - targetAngleA;
      const signedErrB = this.nodes[1].angleDeg - targetAngleB;
      const errA = Math.abs(signedErrA);
      const errB = Math.abs(signedErrB);

      const tolDeg = (this.level && this.level.alignToleranceDeg) || ALIGN_TOLERANCE_DEG;
      const sightAOk = errA <= tolDeg;
      const sightBOk = errB <= tolDeg;
      const pitchMatch = this.nodes[0].pitch === this.nodes[1].pitch;
      const reqPitch = this.level ? this.level.requiredPitch : undefined;
      const pitchCalibrated = pitchMatch && (reqPitch === undefined || this.nodes[0].pitch === reqPitch);

      let spanDist = 0;
      let maxAbsSlope = 0;
      let slopeDeg = 0;
      for (const [p0, p1] of laserSegments) {
        spanDist += dist(p0, p1);
        const segSlope = (Math.atan2(p1.y - p0.y, p1.x - p0.x) * 180) / Math.PI;
        if (Math.abs(segSlope) >= maxAbsSlope) {
          maxAbsSlope = Math.abs(segSlope);
          slopeDeg = segSlope;
        }
      }

      const freqA = PITCH_SCALE[this.nodes[0].pitch].freq;
      const freqB = PITCH_SCALE[this.nodes[1].pitch].freq;
      const freqDiffHz = Math.abs(freqA - freqB);

      // Check active dampener obstruction along every active laser viaduct segment
      let blockedBy = null;
      let earliestT = 2;
      let blockedSegIdx = 0;
      for (let i = 0; i < laserSegments.length; i++) {
        const [p0, p1] = laserSegments[i];
        for (const d of this.dampeners) {
          if (!d.active) continue;
          const hitT = segmentIntersectsRect(p0, p1, d);
          if (hitT !== null && (i < blockedSegIdx || !blockedBy || hitT < earliestT)) {
            earliestT = hitT;
            blockedBy = d;
            blockedSegIdx = i;
          }
        }
      }

      // Check sentry overlap across every active laser viaduct segment
      const triggeredSentries = [];
      for (const s of this.sentries) {
        let insideRing = false;
        for (const [p0, p1] of laserSegments) {
          const { dist: dSeg } = pointToSegmentDist(s, p0, p1);
          if (dSeg <= s.radius) {
            insideRing = true;
            break;
          }
        }
        if (insideRing) {
          const trigA = doesPitchTriggerSentry(this.nodes[0].pitch, s.band);
          const trigB = doesPitchTriggerSentry(this.nodes[1].pitch, s.band);
          if (trigA || trigB) {
            triggeredSentries.push(s);
          }
        }
      }

      const pathClear = !blockedBy;
      const fullyLocked = sightAOk && sightBOk && pitchCalibrated && pathClear;

      return {
        gA,
        gB,
        aimTargetA,
        aimTargetB,
        bridgeNodes,
        laserSegments,
        hasMid,
        targetAngleA,
        targetAngleB,
        signedErrA,
        signedErrB,
        errA,
        errB,
        spanDist,
        slopeDeg,
        freqDiffHz,
        sightAOk,
        sightBOk,
        pitchMatch,
        pitchCalibrated,
        blockedBy,
        blockedSegIdx,
        earliestT,
        pathClear,
        triggeredSentries,
        fullyLocked
      };
    }

    // ====================================================================
    // 8. INPUT HANDLING (KEYBOARD + MOUSE)
    // ====================================================================
    selectNode(idx) {
      if (this.activeNode !== idx) {
        this.audio.playNodeSwitch(idx);
      }
      this.activeNode = idx;
      this.syncHUD();
    }

    nudgeRail(deltaT) {
      if (this.state !== "PLAYING") return;
      const node = this.nodes[this.activeNode];
      node.targetT = clamp(node.targetT + deltaT, 0.04, 0.96);
    }

    nudgeAngle(deltaDeg) {
      if (this.state !== "PLAYING") return;
      const node = this.nodes[this.activeNode];
      node.targetAngleDeg = clamp(node.targetAngleDeg + deltaDeg, ANGLE_MIN, ANGLE_MAX);
    }

    setPitch(nodeIdx, pitchIdx, playSound = true) {
      const clamped = clamp(pitchIdx, 0, PITCH_SCALE.length - 1);
      const node = this.nodes[nodeIdx];
      if (node.pitch !== clamped || playSound) {
        node.pitch = clamped;
        node.malletAnim = 1.0;
        if (playSound) {
          this.audio.playMarimbaNote(PITCH_SCALE[clamped].freq, 0.16, 0.45);
          const g = this.getNodeGeometry(node);
          this.ripples.push({
            x: g.prism.x,
            y: g.prism.y,
            r: 8,
            maxR: 62,
            color: PITCH_SCALE[clamped].color,
            alpha: 0.7
          });
          this.spawnBurst(g.base.x, g.base.y - 12, PITCH_SCALE[clamped].color, 5);
        }
      }
      this.syncHUD();
    }

    onKeyDown(e) {
      if (e.code === "KeyM") {
        this.toggleMute();
        return;
      }
      if (e.code === "Escape") {
        if (!this.ui.overlaySettings.classList.contains("hidden")) {
          this.ui.overlaySettings.classList.add("hidden");
        } else if (!this.ui.overlayHelp.classList.contains("hidden")) {
          this.ui.overlayHelp.classList.add("hidden");
        } else if (!this.ui.overlayLevels.classList.contains("hidden")) {
          this.ui.overlayLevels.classList.add("hidden");
        } else if (!this.ui.overlayExit.classList.contains("hidden")) {
          this.ui.overlayExit.classList.add("hidden");
          this.returnToMainMenu();
        } else if (this.state === "CLEAR") {
          this.ui.overlayClear.classList.add("hidden");
          this.openLevelSelect();
        } else if (this.state === "VICTORY") {
          this.ui.overlayVictory.classList.add("hidden");
          this.returnToMainMenu();
        } else if (this.state === "PLAYING" || this.state === "CROSSING") {
          this.openLevelSelect();
        }
        return;
      }
      if (e.code === "Slash" && e.shiftKey) {
        this.ui.overlayHelp.classList.toggle("hidden");
        return;
      }

      this.keys.add(e.code);

      if (this.state === "TITLE" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        this.audio.ensureContext();
        const startIdx = clamp(this.progress.unlocked - 1, 0, LEVELS.length - 1);
        this.loadLevel(startIdx, true);
        return;
      }

      if (this.state === "CLEAR" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        this.ui.overlayClear.classList.add("hidden");
        if (this.levelIndex + 1 < LEVELS.length) {
          this.loadLevel(this.levelIndex + 1, true);
        } else {
          this.showVictory();
        }
        return;
      }

      if (this.state === "CLEAR" && e.code === "KeyR") {
        e.preventDefault();
        this.ui.overlayClear.classList.add("hidden");
        this.loadLevel(this.levelIndex, true);
        return;
      }

      if (this.state === "VICTORY" && (e.code === "Space" || e.code === "Enter")) {
        e.preventDefault();
        this.ui.overlayVictory.classList.add("hidden");
        this.openLevelSelect();
        return;
      }

      if (this.state === "VICTORY" && e.code === "KeyR") {
        e.preventDefault();
        this.ui.overlayVictory.classList.add("hidden");
        this.loadLevel(0, true);
        return;
      }

      if (this.state !== "PLAYING" && this.state !== "CROSSING" && this.state !== "FAIL") return;

      if (e.code === "KeyR") {
        this.loadLevel(this.levelIndex, true);
        this.showToast("Stage Reset", "info", 0.9);
        return;
      }

      if (this.state !== "PLAYING") return;

      if (e.code === "ArrowLeft" || e.code === "ArrowRight") {
        e.preventDefault();
      }

      if (e.code === "Tab") {
        e.preventDefault();
        this.selectNode(this.activeNode === 0 ? 1 : 0);
      } else if (e.code === "Digit1") {
        this.selectNode(0);
      } else if (e.code === "Digit2") {
        this.selectNode(1);
      } else if (e.code === "KeyW" || e.code === "ArrowUp") {
        e.preventDefault();
        if (!e.repeat) {
          this.setPitch(this.activeNode, this.nodes[this.activeNode].pitch + 1, true);
          this.pitchHold = { dir: 1, timer: 0.28 };
        }
      } else if (e.code === "KeyS" || e.code === "ArrowDown") {
        e.preventDefault();
        if (!e.repeat) {
          this.setPitch(this.activeNode, this.nodes[this.activeNode].pitch - 1, true);
          this.pitchHold = { dir: -1, timer: 0.28 };
        }
      } else if (e.code === "Space" || e.code === "Enter") {
        e.preventDefault();
        this.triggerStrike();
      }
    }

    onKeyUp(e) {
      this.keys.delete(e.code);
      if (
        (e.code === "KeyW" || e.code === "ArrowUp") && this.pitchHold.dir > 0 ||
        (e.code === "KeyS" || e.code === "ArrowDown") && this.pitchHold.dir < 0
      ) {
        this.pitchHold.dir = 0;
      }
    }

    hitTestNodeControl(pt) {
      for (let i = 0; i < 2; i++) {
        const g = this.getNodeGeometry(this.nodes[i]);
        // Carriage wheels/chassis sits along g.base.y .. g.base.y+18; prism & sight turret sit above
        if (Math.abs(pt.x - g.base.x) <= 22 && pt.y >= g.base.y - 4 && pt.y <= g.base.y + 20) {
          return { index: i, mode: "rail" };
        }
        if (dist(pt, g.prism) <= 42) {
          return { index: i, mode: "aim" };
        }
      }
      return null;
    }

    onMouseDown(e) {
      if (this.state !== "PLAYING") return;
      this.audio.ensureContext();
      const pt = this.screenToWorld(e.clientX, e.clientY);
      this.mouse.x = pt.x;
      this.mouse.y = pt.y;
      this.mouse.down = true;

      const hit = this.hitTestNodeControl(pt);
      if (hit) {
        this.selectNode(hit.index);
        this.mouse.dragMode = hit.mode;
        this.mouse.dragNode = hit.index;
        return;
      }

      // Otherwise drag-aim the currently selected node
      this.mouse.dragMode = "aim";
      this.mouse.dragNode = this.activeNode;
      this.aimNodeToward(this.activeNode, pt);
    }

    onMouseMove(e) {
      const pt = this.screenToWorld(e.clientX, e.clientY);
      this.mouse.x = pt.x;
      this.mouse.y = pt.y;
      this.mouse.inside = pt.x >= 0 && pt.x <= WORLD_W && pt.y >= 0 && pt.y <= WORLD_H;

      // Update hover cursor feedback while PLAYING
      if (!this.mouse.down && this.state === "PLAYING" && this.mouse.inside) {
        const hit = this.hitTestNodeControl(pt);
        const hover = hit ? hit.mode : null;
        this.mouse.hoverTarget = hover;
        this.canvas.style.cursor = hover === "rail" ? "grab" : hover === "aim" ? "pointer" : "crosshair";
      }

      if (!this.mouse.down || this.state !== "PLAYING") return;

      const idx = this.mouse.dragNode;
      if (idx < 0) return;

      if (this.mouse.dragMode === "rail") {
        this.canvas.style.cursor = "grabbing";
        const terr = this.nodes[idx].terrace;
        const { t } = pointToSegmentDist(pt, terr.p0, terr.p1);
        this.nodes[idx].targetT = clamp(t, 0.04, 0.96);
      } else if (this.mouse.dragMode === "aim") {
        this.aimNodeToward(idx, pt);
      }
    }

    onMouseUp() {
      this.mouse.down = false;
      this.mouse.dragMode = null;
      this.mouse.dragNode = -1;
      if (this.canvas) this.canvas.style.cursor = "crosshair";
    }

    onWheel(e) {
      if (this.state !== "PLAYING") return;
      e.preventDefault();
      const dir = e.deltaY < 0 ? 1 : -1;
      const node = this.nodes[this.activeNode];
      this.setPitch(this.activeNode, node.pitch + dir, true);
    }

    aimNodeToward(nodeIdx, worldPt) {
      const node = this.nodes[nodeIdx];
      const g = this.getNodeGeometry(node);
      const dx = (worldPt.x - g.prism.x) * node.facing;
      const dy = worldPt.y - g.prism.y;
      if (dx > 8) {
        let deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        // Subtle magnetic snap when enabled and within 1.1 deg of target prism/relay
        if (this.settings.prismSnap) {
          const relays = (this.level && this.level.relayPoints) || [];
          const targetPt = relays.length > 0
            ? (nodeIdx === 0 ? relays[0] : relays[relays.length - 1])
            : this.getNodeGeometry(this.nodes[1 - nodeIdx]).prism;
          const pdx = (targetPt.x - g.prism.x) * node.facing;
          const pdy = targetPt.y - g.prism.y;
          const targetDeg = (Math.atan2(pdy, pdx) * 180) / Math.PI;
          if (Math.abs(deg - targetDeg) < 1.1) {
            deg = targetDeg;
          }
        }
        node.targetAngleDeg = clamp(deg, ANGLE_MIN, ANGLE_MAX);
      }
    }

    // ====================================================================
    // 9. STRIKE, BRIDGE CONSTRUCTION & AUTOMATON PHYSICS
    // ====================================================================
    triggerStrike() {
      if (this.state !== "PLAYING") return;
      this.strikesThisStage++;

      const net = this.evaluateNetwork();
      this.nodes[0].malletAnim = 1.0;
      this.nodes[1].malletAnim = 1.0;

      // Check alignment & pitch first
      if (!net.sightAOk || !net.sightBOk) {
        this.audio.playDampenerThud();
        const msg = !net.sightAOk && !net.sightBOk
          ? "Sightlines unaligned — aim both nodes at each other's prism."
          : !net.sightAOk
            ? "West Node (A) must aim directly at East Node (B)."
            : "East Node (B) must aim directly at West Node (A).";
        this.showToast(msg, "error");
        return;
      }

      if (!net.pitchMatch) {
        this.audio.playMarimbaNote(PITCH_SCALE[this.nodes[0].pitch].freq, 0.16, 0.35);
        setTimeout(() => this.audio.playMarimbaNote(PITCH_SCALE[this.nodes[1].pitch].freq, 0.16, 0.35), 90);
        this.showToast("Pitch mismatch — tune both mallets to the same note!", "error");
        return;
      }

      if (!net.pitchCalibrated) {
        this.audio.playMarimbaNote(PITCH_SCALE[this.nodes[0].pitch].freq, 0.16, 0.35);
        const reqName = PITCH_SCALE[this.level.requiredPitch].name;
        this.showToast(`Advanced calibration required — tune both mallets to ${reqName}!`, "error");
        return;
      }

      if (net.blockedBy) {
        this.audio.playDampenerThud();
        net.blockedBy.hitFlash = 1.0;
        const [p0, p1] = net.laserSegments[net.blockedSegIdx];
        const hitPt = lerpPt(p0, p1, net.earliestT);
        this.spawnBurst(hitPt.x, hitPt.y, "#9a6bff", 18);
        this.ripples.push({ x: hitPt.x, y: hitPt.y, r: 8, maxR: 75, color: "#9a6bff", alpha: 0.85 });
        this.showToast("Beam absorbed by Acoustic Dampener! Re-route or time your strike.", "error");
        return;
      }

      // Fire harmonic viaduct!
      const note = PITCH_SCALE[this.nodes[0].pitch];
      this.audio.playViaductStrike(note.freq);
      this.ripples.push({ x: net.gA.prism.x, y: net.gA.prism.y, r: 10, maxR: 130, color: note.color, alpha: 0.85 });
      this.ripples.push({ x: net.gB.prism.x, y: net.gB.prism.y, r: 10, maxR: 130, color: note.color, alpha: 0.85 });

      // Check if any Sound-Sensitive Sentry wakes up
      if (net.triggeredSentries.length > 0) {
        const s = net.triggeredSentries[0];
        for (const trig of net.triggeredSentries) {
          trig.awake = true;
          trig.wakeLevel = 1.0;
          trig.pulse = 1.0;
          this.ripples.push({ x: trig.x, y: trig.y, r: 12, maxR: trig.radius * 1.25, color: "#ff4d6d", alpha: 0.95 });
        }
        this.audio.playSentryAlarm();
        this.triggerLoseCondition(`${s.name} awakened! Adjust pitch or route clear.`, false);
        return;
      }

      // Build continuous walkable polyline across the amphitheater & straight laser viaduct!
      this.bridgePath = this.buildWalkablePath(net.gA, net.gB);
      this.bridgeBuild = 0;
      this.resetAutomaton();
      this.automaton.segIndex = 0;
      this.state = "CROSSING";
      this.ui.tutorialBanner.classList.add("hidden");
      this.showToast("Laser Viaduct Constructed — Automaton Crossing!", "success", 2.0);
    }

    buildWalkablePath(gA, gB) {
      const def = this.level;
      const pts = [];
      pts.push({ ...def.startBay.p0, kind: "stone" });
      pts.push({ ...def.startBay.p1, kind: "stone" });

      // Approach along left terrace to A's abutment ramp
      const distToA = dist(def.leftTerrace.p0, gA.base);
      if (distToA > RAMP_RUN) {
        const rampStartA = {
          x: gA.base.x - gA.tangent.x * RAMP_RUN,
          y: gA.base.y - gA.tangent.y * RAMP_RUN,
          kind: "stone"
        };
        pts.push(rampStartA);
      }
      pts.push({ ...gA.prism, kind: "laser" });
      const relays = def.relayPoints || [];
      if (def.midPlatform && relays.length >= 2) {
        pts.push({ x: relays[0].x, y: relays[0].y, kind: "stone" });
        pts.push({ x: def.midPlatform.p0.x + 22, y: def.midPlatform.p0.y, kind: "stone" });
        pts.push({ x: def.midPlatform.p1.x - 22, y: def.midPlatform.p1.y, kind: "stone" });
        pts.push({ x: relays[1].x, y: relays[1].y, kind: "laser" });
      } else {
        for (const rp of relays) {
          pts.push({ x: rp.x, y: rp.y, kind: "laser" });
        }
      }
      pts.push({ ...gB.prism, kind: "laser" });

      // Exit abutment ramp onto right terrace
      const distFromB = dist(gB.base, def.rightTerrace.p1);
      if (distFromB > RAMP_RUN) {
        const rampEndB = {
          x: gB.base.x + gB.tangent.x * RAMP_RUN,
          y: gB.base.y + gB.tangent.y * RAMP_RUN,
          kind: "stone"
        };
        pts.push(rampEndB);
      }
      pts.push({ ...def.rightTerrace.p1, kind: "stone" });
      pts.push({ ...def.goalBay.p1, kind: "stone" });

      return pts;
    }

    spawnBurst(x, y, color, count = 14) {
      for (let i = 0; i < count; i++) {
        const a = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const sp = 55 + Math.random() * 145;
        this.particles.push({
          x,
          y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 30,
          life: 0.45 + Math.random() * 0.45,
          maxLife: 0.9,
          r: 2 + Math.random() * 3,
          color
        });
      }
      if (this.particles.length > 250) {
        this.particles.splice(0, this.particles.length - 250);
      }
    }

    // ====================================================================
    // 10. MAIN UPDATE LOOP
    // ====================================================================
    loop(ts) {
      if (!this.lastFrame) this.lastFrame = ts;
      const dt = Math.min((ts - this.lastFrame) / 1000, 0.05);
      this.lastFrame = ts;

      this.update(dt);
      this.render();
      requestAnimationFrame((t) => this.loop(t));
    }

    update(dt) {
      this.time += dt;
      this.audio.tickMusic(dt, this.state === "PLAYING" || this.state === "CROSSING");

      if (this.shake.time > 0) {
        this.shake.time = Math.max(0, this.shake.time - dt);
        if (this.shake.time <= 0) this.shake.mag = 0;
      }

      // Update ambient dust motes
      for (const m of this.motes) {
        m.x += m.vx * dt;
        m.y += m.vy * dt;
        if (m.y < 50) {
          m.y = WORLD_H - 60;
          m.x = Math.random() * WORLD_W;
        }
        if (m.x < 0) m.x = WORLD_W;
        if (m.x > WORLD_W) m.x = 0;
      }

      // Update static, moving, and off-beat Acoustic Dampeners
      this.updateDampeners(dt);
      // Update patrolling sound-sensitive sentries
      this.updateSentries(dt);

      // Decay mallet animations
      for (const n of this.nodes) {
        if (n.malletAnim > 0) n.malletAnim = Math.max(0, n.malletAnim - dt * 3.5);
      }

      // Update particles & ripples
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vy += (p.gravity !== undefined ? p.gravity : 260) * dt;
        p.life -= dt;
        if (p.life <= 0) this.particles.splice(i, 1);
      }
      for (let i = this.ripples.length - 1; i >= 0; i--) {
        const r = this.ripples[i];
        r.r += (r.maxR - r.r) * Math.min(1, dt * 4.5) + 45 * dt;
        r.alpha -= dt * 0.95;
        if (r.alpha <= 0 || r.r >= r.maxR) this.ripples.splice(i, 1);
      }

      // Ambient acoustic dampener suppression motes & locked-beam harmonic shimmer particles
      if (this.state === "PLAYING" || this.state === "CROSSING") {
        if (this.particles.length < 250) {
          for (const d of this.dampeners) {
            if (d.active && Math.random() < 0.08 && this.particles.length < 250) {
              this.particles.push({
                x: d.x + (Math.random() - 0.5) * d.w,
                y: d.y + (Math.random() - 0.5) * d.h,
                vx: (Math.random() - 0.5) * 14,
                vy: -12 - Math.random() * 14,
                gravity: 0,
                life: 0.45,
                maxLife: 0.45,
                r: 1.8,
                color: "#9a6bff"
              });
            }
          }
          if (this.wasLocked && Math.random() < 0.22 && this.particles.length < 250) {
            const netNow = this.evaluateNetwork();
            const segs = netNow.laserSegments;
            if (segs.length > 0) {
              const [p0, p1] = segs[Math.floor(Math.random() * segs.length)];
              const pt = lerpPt(p0, p1, Math.random());
              this.particles.push({
                x: pt.x,
                y: pt.y,
                vx: (Math.random() - 0.5) * 18,
                vy: -18 - Math.random() * 18,
                gravity: 0,
                life: 0.4,
                maxLife: 0.4,
                r: 1.9,
                color: PITCH_SCALE[this.nodes[0].pitch].color
              });
            }
          }
        }
      }
      if (this.ripples.length > 40) {
        this.ripples.splice(0, this.ripples.length - 40);
      }

      // Toast countdown
      if (this.toastTimer > 0) {
        this.toastTimer -= dt;
        if (this.toastTimer <= 0) {
          this.ui.toastBanner.classList.add("hidden");
        }
      }

      // Continuous keyboard, held-button, and smooth interpolation controls while PLAYING
      if (this.state === "PLAYING") {
        const node = this.nodes[this.activeNode];

        // Slide along terrace rail (A/D or held HUD buttons)
        const railSpeed = 0.48;
        if (this.keys.has("KeyA") || this.holdAction === "railDown") {
          node.targetT = clamp(node.targetT - railSpeed * dt, 0.04, 0.96);
        }
        if (this.keys.has("KeyD") || this.holdAction === "railUp") {
          node.targetT = clamp(node.targetT + railSpeed * dt, 0.04, 0.96);
        }

        // Sight angle rotation (Left/Right, J/L, Q/E, or held HUD buttons)
        const fine = this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
        const angSpeed = fine ? 14 : 46;
        if (this.keys.has("ArrowLeft") || this.keys.has("KeyJ") || this.keys.has("KeyQ")) {
          node.targetAngleDeg = clamp(node.targetAngleDeg - angSpeed * dt * node.facing, ANGLE_MIN, ANGLE_MAX);
        }
        if (this.keys.has("ArrowRight") || this.keys.has("KeyL") || this.keys.has("KeyE")) {
          node.targetAngleDeg = clamp(node.targetAngleDeg + angSpeed * dt * node.facing, ANGLE_MIN, ANGLE_MAX);
        }
        if (this.holdAction === "angleCCW") {
          node.targetAngleDeg = clamp(node.targetAngleDeg - angSpeed * dt, ANGLE_MIN, ANGLE_MAX);
        }
        if (this.holdAction === "angleCW") {
          node.targetAngleDeg = clamp(node.targetAngleDeg + angSpeed * dt, ANGLE_MIN, ANGLE_MAX);
        }

        // Deterministic held-key repeat for marimba pitch (W/S or Up/Down)
        if (this.pitchHold.dir !== 0) {
          this.pitchHold.timer -= dt;
          if (this.pitchHold.timer <= 0) {
            this.pitchHold.timer = 0.16;
            this.setPitch(this.activeNode, node.pitch + this.pitchHold.dir, true);
          }
        }

        // Smooth exponential damping for zero-jitter motion
        const smooth = 1 - Math.exp(-26 * dt);
        let changed = false;
        for (const n of this.nodes) {
          const dtT = n.targetT - n.t;
          if (Math.abs(dtT) > 1e-4) {
            n.t += dtT * smooth;
            changed = true;
          } else if (n.t !== n.targetT) {
            n.t = n.targetT;
            changed = true;
          }

          const dAng = n.targetAngleDeg - n.angleDeg;
          if (Math.abs(dAng) > 1e-3) {
            n.angleDeg += dAng * smooth;
            changed = true;
          } else if (n.angleDeg !== n.targetAngleDeg) {
            n.angleDeg = n.targetAngleDeg;
            changed = true;
          }
        }

        if (changed) this.syncHUD();

        // Check newly achieved full collimation lock chime
        const net = this.evaluateNetwork();
        if (net.fullyLocked && !this.wasLocked) {
          this.audio.playLockChime(PITCH_SCALE[this.nodes[0].pitch].freq);
        }
        this.wasLocked = net.fullyLocked;
        this.updateStatusPills(net);
      }

      // Crossing simulation
      if (this.state === "CROSSING") {
        if (this.bridgeBuild < 1) {
          const prev = this.bridgeBuild;
          this.bridgeBuild = Math.min(1, this.bridgeBuild + dt / 0.22);
          if (prev < 1 && this.bridgeBuild >= 1) {
            const gA = this.getNodeGeometry(this.nodes[0]);
            const gB = this.getNodeGeometry(this.nodes[1]);
            const mid = lerpPt(gA.prism, gB.prism, 0.5);
            this.spawnBurst(mid.x, mid.y, PITCH_SCALE[this.nodes[0].pitch].color, 14);
          }
        }
        this.updateCrossing(dt);
        this.updateSentryAlertMeter(this.evaluateNetwork());
      }

      // Fail recovery timer
      if (this.state === "FAIL") {
        if (this.automaton.freefall) {
          this.automaton.vy += GRAVITY * dt;
          this.automaton.x += this.automaton.vx * dt;
          this.automaton.y += this.automaton.vy * dt;
          this.automaton.rot += dt * 4;
          if (!this.automaton.abyssSplash && this.automaton.y + AUTOMATON_RADIUS >= ABYSS_Y) {
            this.automaton.abyssSplash = true;
            this.spawnBurst(this.automaton.x, ABYSS_Y, "#ff4d6d", 16);
          }
        }
        this.updateSentryAlertMeter(this.evaluateNetwork());
        this.failTimer -= dt;
        if (this.failTimer <= 0) {
          this.state = "PLAYING";
          this.bridgePath = [];
          this.ui.failBanner.classList.add("hidden");
          this.resetAutomaton();
          for (const s of this.sentries) {
            s.awake = false;
            s.wakeLevel = 0;
          }
          this.syncHUD();
        }
      }
    }

    triggerLoseCondition(message, freefall = true, vx = 55, vy = -45) {
      this.bridgePath = [];
      if (this.automaton && freefall) {
        this.automaton.freefall = true;
        this.automaton.vx = vx;
        this.automaton.vy = vy;
      }
      this.shake = { mag: 4.5, time: 0.28 };
      this.state = "FAIL";
      this.failTimer = 1.35;
      this.failMessage = message;
      this.ui.failBannerMsg.textContent = message;
      this.ui.failBanner.classList.remove("hidden");
      this.showToast(message, "error", 2.5);
    }

    checkPlayerObjectCollisions(a) {
      // Automaton sphere vs active Acoustic Dampeners
      for (const d of this.dampeners) {
        if (!d.active) continue;
        if (circleIntersectsRect(a, AUTOMATON_RADIUS, d)) {
          d.hitFlash = 1.0;
          this.spawnBurst(a.x, a.y, "#9a6bff", 18);
          this.audio.playDampenerThud();
          this.triggerLoseCondition("Automaton collided with an Acoustic Dampener!", true, -50, -70);
          return true;
        }
      }
      // Automaton sphere vs Sentry body
      for (const s of this.sentries) {
        if (dist(a, s) <= AUTOMATON_RADIUS + 20) {
          s.awake = true;
          s.wakeLevel = 1.0;
          this.ripples.push({ x: s.x, y: s.y, r: 12, maxR: s.radius * 1.2, color: "#ff4d6d", alpha: 0.95 });
          this.audio.playSentryAlarm();
          this.triggerLoseCondition(`${s.name} intercepted the Automaton!`, true, -40, -60);
          return true;
        }
      }
      return false;
    }

    checkChasmHazard(a) {
      if (a.y + AUTOMATON_RADIUS >= ABYSS_Y) {
        this.spawnBurst(a.x, ABYSS_Y, "#ff4d6d", 18);
        this.audio.playDampenerThud();
        this.triggerLoseCondition("Automaton plunged into the chasm!", false);
        return true;
      }
      return false;
    }

    checkWinCondition() {
      const a = this.automaton;
      if (!a || this.bridgePath.length === 0) return false;
      if (this.sentries.some((s) => s.awake)) return false;
      const goalCrystal = { x: this.level.goalX, y: this.level.goalBay.p0.y - 24 };
      return a.x >= this.level.goalX || dist(a, goalCrystal) <= AUTOMATON_RADIUS + 18 || a.segIndex >= this.bridgePath.length - 1;
    }

    updateCrossing(dt) {
      const a = this.automaton;
      const gA = this.getNodeGeometry(this.nodes[0]);
      const gB = this.getNodeGeometry(this.nodes[1]);
      const { laserSegments } = this.getLaserSegments(gA, gB);

      // 1. Laser-dampener collision check along active viaducts
      if (a.x < gB.prism.x) {
        for (const [p0, p1] of laserSegments) {
          for (const d of this.dampeners) {
            if (!d.active) continue;
            const hitT = segmentIntersectsRect(p0, p1, d);
            if (hitT !== null) {
              d.hitFlash = 1.0;
              const hitPt = lerpPt(p0, p1, hitT);
              this.spawnBurst(hitPt.x, hitPt.y, "#9a6bff", 22);
              this.ripples.push({ x: hitPt.x, y: hitPt.y, r: 8, maxR: 80, color: "#c896ff", alpha: 0.9 });
              this.audio.playDampenerThud();
              const kind = d.pulseCycle ? "Off-Beat" : d.moveAxis ? "Moving" : "Acoustic";
              this.triggerLoseCondition(`${kind} Dampener severed the viaduct!`, true, 60, -40);
              return;
            }
          }
        }
      }

      // 2. Live Sentry detection along active viaducts
      if (a.x < gB.prism.x) {
        for (const s of this.sentries) {
          let triggered = false;
          if (doesPitchTriggerSentry(this.nodes[0].pitch, s.band)) {
            for (const [p0, p1] of laserSegments) {
              const { dist: dSeg } = pointToSegmentDist(s, p0, p1);
              if (dSeg <= s.radius) {
                triggered = true;
                break;
              }
            }
          }
          if (triggered) {
            const prevWake = s.wakeLevel;
            s.wakeLevel = Math.min(1, s.wakeLevel + dt * 2.4);
            if (prevWake <= 0.05 && s.wakeLevel > 0.05) {
              this.audio.playSentryWarning();
            }
            if (s.wakeLevel >= 0.45) {
              s.awake = true;
              s.wakeLevel = 1.0;
              s.pulse = 1.0;
              this.ripples.push({ x: s.x, y: s.y, r: 12, maxR: s.radius * 1.25, color: "#ff4d6d", alpha: 0.95 });
              this.audio.playSentryAlarm();
              this.triggerLoseCondition(`${s.name} heard the viaduct and awakened!`, true, 45, -50);
              return;
            }
          } else {
            s.wakeLevel = Math.max(0, s.wakeLevel - dt * 1.5);
          }
        }
      }

      // 3. Win / level completion check before advancing
      const pts = this.bridgePath;
      if (this.checkWinCondition()) {
        this.updateTraversalProgress(100);
        this.completeStage();
        return;
      }

      // 4. Advance Automaton along stone & laser surface polyline
      let remaining = AUTOMATON_SPEED * dt;
      while (remaining > 0 && a.segIndex < pts.length - 1) {
        const p0 = pts[a.segIndex];
        const p1 = pts[a.segIndex + 1];
        if (p0.kind === "laser" && this.bridgeBuild < 1) {
          break;
        }
        const segDx = p1.x - p0.x;
        const segDy = p1.y - p0.y;
        const segLen = Math.hypot(segDx, segDy) || 1;
        const ux = segDx / segLen;
        const uy = segDy / segLen;

        // Upward surface normal perpendicular to slope
        let nx = uy;
        let ny = -ux;
        if (ny > 0) {
          nx = -nx;
          ny = -ny;
        }

        // Slight slope acceleration/deceleration for authentic rolling feel
        const slopeFactor = clamp(1 + uy * 0.45, 0.72, 1.45);
        const step = remaining * slopeFactor;

        const distLeft = Math.hypot(p1.x - a.surfX, p1.y - a.surfY);
        if (step >= distLeft) {
          a.surfX = p1.x;
          a.surfY = p1.y;
          a.segIndex++;
          remaining -= distLeft / slopeFactor;
        } else {
          a.surfX += ux * step;
          a.surfY += uy * step;
          remaining = 0;
        }
        a.x = a.surfX + nx * AUTOMATON_RADIUS;
        a.y = a.surfY + ny * AUTOMATON_RADIUS;
        a.rot += step / AUTOMATON_RADIUS;

        // Emit subtle laser trail sparks on laser segments
        if (p0.kind === "laser" && Math.random() < 0.35) {
          this.particles.push({
            x: a.surfX,
            y: a.surfY,
            vx: (Math.random() - 0.5) * 35,
            vy: -15 - Math.random() * 25,
            life: 0.35,
            maxLife: 0.35,
            r: 2,
            color: PITCH_SCALE[this.nodes[0].pitch].color
          });
        }
      }

      // 5. Player-object & chasm hazard checks + win check
      if (this.checkPlayerObjectCollisions(a)) return;
      if (this.checkChasmHazard(a)) return;

      if (this.checkWinCondition()) {
        this.updateTraversalProgress(100);
        this.completeStage();
      } else {
        this.updateTraversalProgress();
      }
    }

    completeStage() {
      this.state = "CLEAR";
      this.audio.playStageClear();
      this.spawnBurst(this.level.goalX, this.level.goalBay.p0.y - 36, "#ffd983", 28);

      const net = this.evaluateNetwork();
      const maxErr = Math.max(net.errA, net.errB);
      let stars = 1;
      if (this.strikesThisStage <= 1) stars = 2;
      if (this.strikesThisStage <= 1 && maxErr <= PERFECT_TOLERANCE_DEG) stars = 3;

      const prev = this.progress.stars[this.level.id] || 0;
      this.progress.stars[this.level.id] = Math.max(prev, stars);
      this.progress.unlocked = Math.max(this.progress.unlocked, Math.min(LEVELS.length, this.level.id + 1));
      saveProgress(this.progress);

      this.ui.clearStars.textContent = "★".repeat(stars) + "☆".repeat(3 - stars);
      this.ui.clearTitle.textContent = `${this.level.name} — Harmonized!`;
      this.ui.clearStats.textContent = `Strikes: ${this.strikesThisStage} · Collimation Error: ${maxErr.toFixed(2)}° · Note: ${PITCH_SCALE[this.nodes[0].pitch].name}`;
      this.ui.clearBreakdown.innerHTML = `
        <span class="star-chip earned">★ Viaduct Completed</span>
        <span class="star-chip ${this.strikesThisStage <= 1 ? "earned" : ""}">${this.strikesThisStage <= 1 ? "★" : "☆"} Single-Strike Run</span>
        <span class="star-chip ${this.strikesThisStage <= 1 && maxErr <= PERFECT_TOLERANCE_DEG ? "earned" : ""}">${this.strikesThisStage <= 1 && maxErr <= PERFECT_TOLERANCE_DEG ? "★" : "☆"} Precision ≤ ${PERFECT_TOLERANCE_DEG}°</span>
      `;
      this.renderStagePips();
      const btnNext = document.getElementById("btnNextLevel");
      btnNext.textContent = this.levelIndex + 1 < LEVELS.length ? "Next Amphitheater →" : "Claim Mastery ✦";
      this.ui.overlayClear.classList.remove("hidden");
    }

    showVictory() {
      this.state = "VICTORY";
      this.audio.playTestChord();
      this.spawnBurst(640, 260, "#ffd983", 32);
      this.spawnBurst(640, 320, "#4bf2d4", 24);
      const totalStars = LEVELS.reduce((sum, l) => sum + (this.progress.stars[l.id] || 0), 0);
      const maxStars = LEVELS.length * 3;
      const rank = totalStars === maxStars
        ? "MASTER OF HARMONIC COLLIMATION · 100%"
        : totalStars >= maxStars - 3
          ? "GRAND ACOUSTIC ARCHITECT"
          : "RESONANCE SURVEYOR";
      this.ui.victoryRank.textContent = rank;
      this.ui.victoryStats.textContent = `You aligned every two-node marimba network, bridged all six chasms, and earned ${totalStars} / ${maxStars} acoustic resonance stars.`;
      this.ui.victoryGrid.innerHTML = "";
      for (const lvl of LEVELS) {
        const s = this.progress.stars[lvl.id] || 0;
        const cell = document.createElement("div");
        cell.className = s === 3 ? "victory-cell max-stars" : "victory-cell";
        cell.innerHTML = `
          <span class="vc-stage">STAGE ${lvl.id}</span>
          <span class="vc-name">${lvl.name}</span>
          <span class="vc-stars">${"★".repeat(s)}${"☆".repeat(3 - s)}</span>
        `;
        this.ui.victoryGrid.appendChild(cell);
      }
      this.ui.overlayVictory.classList.remove("hidden");
    }

    // ====================================================================
    // 11. HUD SYNCHRONIZATION
    // ====================================================================
    syncHUD() {
      const node = this.nodes[this.activeNode];
      const partner = this.nodes[1 - this.activeNode];

      const activeNote = PITCH_SCALE[node.pitch];
      this.ui.btnNodeA.classList.toggle("active", this.activeNode === 0);
      this.ui.btnNodeB.classList.toggle("active", this.activeNode === 1);
      this.ui.readoutRail.textContent = `${Math.round(node.t * 100)}%`;
      this.ui.readoutAngle.textContent = `${node.angleDeg >= 0 ? "+" : ""}${node.angleDeg.toFixed(1)}°`;
      this.ui.readoutPitch.textContent = `${activeNote.name} · ${Math.round(activeNote.freq)} Hz`;
      this.ui.readoutPitch.style.color = activeNote.color;

      const keyBtns = this.ui.marimbaKeys.children;
      for (let i = 0; i < keyBtns.length; i++) {
        keyBtns[i].classList.toggle("active", i === node.pitch);
        keyBtns[i].classList.toggle("partner-match", i === partner.pitch);
      }

      const net = this.evaluateNetwork();
      this.updateStatusPills(net);
    }

    renderStagePips() {
      this.ui.stagePips.innerHTML = "";
      LEVELS.forEach((lvl, idx) => {
        const pip = document.createElement("span");
        const cleared = (this.progress.stars[lvl.id] || 0) > 0;
        pip.className = "stage-pip";
        if (cleared) pip.classList.add("cleared");
        if (idx === this.levelIndex) pip.classList.add("current");
        pip.textContent = String(lvl.id);
        this.ui.stagePips.appendChild(pip);
      });
    }

    updateTraversalProgress(forcedPct = null) {
      let pct = 0;
      if (forcedPct !== null) {
        pct = forcedPct;
      } else if (this.automaton && this.level) {
        const startX = this.level.startBay.p0.x + 42;
        const span = Math.max(1, this.level.goalX - startX);
        pct = clamp(((this.automaton.x - startX) / span) * 100, 0, 100);
      }
      const rounded = Math.round(pct);
      this.ui.crossingPct.textContent = `${rounded}%`;
      this.ui.traversalFill.style.width = `${rounded}%`;
    }

    updateStatusPills(net) {
      const tolDeg = (this.level && this.level.alignToleranceDeg) || ALIGN_TOLERANCE_DEG;
      const scoreA = clamp(1 - Math.max(0, net.errA - tolDeg * 0.25) / 24, 0, 1);
      const scoreB = clamp(1 - Math.max(0, net.errB - tolDeg * 0.25) / 24, 0, 1);
      const alignPct = net.sightAOk && net.sightBOk && net.errA < 0.45 && net.errB < 0.45
        ? 100
        : Math.round(((scoreA + scoreB) * 0.5) * 100);
      const activeSignedErr = this.activeNode === 0 ? net.signedErrA : net.signedErrB;
      const needlePct = 50 + clamp(activeSignedErr / 15, -1, 1) * 46;
      const activeAligned = this.activeNode === 0 ? net.sightAOk : net.sightBOk;
      const sentryThreat = net.triggeredSentries.length;
      const maxWake = this.sentries && this.sentries.length > 0
        ? this.sentries.reduce((m, s) => Math.max(m, s.awake ? 100 : Math.round(s.wakeLevel * 100)), 0)
        : -1;
      const hudSig = [
        this.state,
        this.activeNode,
        net.sightAOk ? 1 : 0,
        net.sightBOk ? 1 : 0,
        net.pitchMatch ? 1 : 0,
        net.pitchCalibrated ? 1 : 0,
        net.pathClear ? 1 : 0,
        sentryThreat,
        maxWake,
        alignPct,
        Math.round(net.spanDist),
        net.slopeDeg.toFixed(1),
        net.errA.toFixed(1),
        net.errB.toFixed(1),
        needlePct.toFixed(1),
        this.nodes[0].pitch,
        this.nodes[1].pitch
      ].join("|");
      if (hudSig === this._lastHudSig) return;
      this._lastHudSig = hudSig;

      this.setPill(this.ui.pillSightA, net.sightAOk, false);
      this.setPill(this.ui.pillSightB, net.sightBOk, false);
      this.setPill(this.ui.pillPitch, net.pitchMatch, false);
      this.setPill(this.ui.pillPath, net.pathClear && sentryThreat === 0, !net.pathClear || sentryThreat > 0);

      const alignOk = net.sightAOk && net.sightBOk;
      const clearOk = net.pathClear && sentryThreat === 0;
      this.setChecklistItem(this.ui.chkAlign, alignOk, false);
      this.setChecklistItem(this.ui.chkPitch, net.pitchCalibrated, false);
      this.setChecklistItem(this.ui.chkClear, clearOk && alignOk, !clearOk);

      this.ui.alignPctVal.textContent = `${alignPct}%`;
      this.ui.alignPctFill.style.width = `${alignPct}%`;

      this.updateSentryAlertMeter(net);

      // Theodolite Telemetry & Pitch Calibration Readouts
      const noteA = PITCH_SCALE[this.nodes[0].pitch];
      this.ui.telemSpan.textContent = `Span: ${Math.round(net.spanDist)} m · Slope: ${net.slopeDeg >= 0 ? "+" : ""}${net.slopeDeg.toFixed(1)}°`;
      this.ui.telemBearing.textContent = `Bearing Δ: A ${net.errA.toFixed(1)}° | B ${net.errB.toFixed(1)}° (±${tolDeg.toFixed(1)}°)`;
      this.ui.telemBearing.classList.toggle("synced", alignOk);

      if (net.pitchCalibrated) {
        this.ui.telemPitch.textContent = `Calibrated: ${noteA.name} (${noteA.freq.toFixed(1)} Hz)`;
        this.ui.telemPitch.classList.add("synced");
      } else if (net.pitchMatch && this.level && typeof this.level.requiredPitch === "number") {
        const reqName = PITCH_SCALE[this.level.requiredPitch].name;
        this.ui.telemPitch.textContent = `Synced ${noteA.name} · Target: ${reqName}`;
        this.ui.telemPitch.classList.remove("synced");
      } else {
        this.ui.telemPitch.textContent = `Detuned: Δ ${net.freqDiffHz.toFixed(1)} Hz`;
        this.ui.telemPitch.classList.remove("synced");
      }

      // Vernier Alignment Deviation Gauge for Active Node
      this.ui.vernierNeedle.style.left = `${needlePct.toFixed(1)}%`;
      this.ui.vernierNeedle.classList.toggle("locked", activeAligned);

      const ready = net.fullyLocked && sentryThreat === 0;
      this.ui.btnStrike.classList.toggle("not-ready", !ready);

      this.updateTutorialBanner(net);
    }

    updateSentryAlertMeter(net) {
      if (!this.sentries || this.sentries.length === 0) {
        this.ui.sentryAlertStatus.textContent = "None";
        this.ui.sentryAlertStatus.style.color = "";
        this.ui.sentryAlertFill.style.width = "0%";
        return;
      }

      const maxWake = this.sentries.reduce((m, s) => Math.max(m, s.awake ? 1 : s.wakeLevel), 0);
      const threatened = net.triggeredSentries && net.triggeredSentries.length > 0;
      const pct = maxWake > 0 ? Math.round(maxWake * 100) : threatened ? 65 : 0;

      this.ui.sentryAlertFill.style.width = `${pct}%`;
      if (this.sentries.some((s) => s.awake)) {
        this.ui.sentryAlertStatus.textContent = "AWAKENED!";
        this.ui.sentryAlertStatus.style.color = "#ff4d6d";
      } else if (maxWake > 0.05) {
        this.ui.sentryAlertStatus.textContent = `Alert ${pct}%`;
        this.ui.sentryAlertStatus.style.color = "#ff8fa3";
      } else if (threatened) {
        this.ui.sentryAlertStatus.textContent = "⚠ Threat";
        this.ui.sentryAlertStatus.style.color = "#ffb84d";
      } else {
        this.ui.sentryAlertStatus.textContent = "Quiet";
        this.ui.sentryAlertStatus.style.color = "#4bf2d4";
      }
    }

    updateTutorialBanner(net) {
      if (!this.level || !this.level.tutorial || this.state !== "PLAYING") {
        this.ui.tutorialBanner.classList.add("hidden");
        return;
      }
      this.ui.tutorialBanner.classList.remove("hidden");

      let step = 1;
      let msg = "Aim West Node (A) straight at East Node (B) using mouse drag or ← / →.";
      if (net.sightAOk && !net.sightBOk) {
        step = 2;
        msg = "Great! Now switch to East Node (B) [Tab or click B] and aim back at Node A.";
      } else if (net.sightAOk && net.sightBOk && !net.pitchMatch) {
        step = 3;
        msg = "Both sightlines locked! Tune Mallet Pitch [W / S or click E4] so both nodes match.";
      } else if (net.fullyLocked) {
        step = 4;
        msg = "Network harmonized! Press [Space] or click STRIKE & CROSS to build the viaduct.";
      }

      this.ui.tutStepNum.textContent = `STEP ${step} / 4`;
      this.ui.tutMessage.textContent = msg;
      const dots = this.ui.tutDots.children;
      for (let i = 0; i < dots.length; i++) {
        dots[i].classList.toggle("done", i + 1 < step);
        dots[i].classList.toggle("active", i + 1 === step);
      }
    }

    setChecklistItem(el, done, warn) {
      el.classList.toggle("done", !!done && !warn);
      el.classList.toggle("warn", !!warn);
      const box = el.querySelector(".chk-box");
      if (box) box.textContent = warn ? "!" : done ? "✓" : "•";
    }

    setPill(el, ok, warn) {
      el.classList.toggle("ok", !!ok && !warn);
      el.classList.toggle("warn", !!warn);
    }

    // ====================================================================
    // 12. CANVAS RENDERING (AMPHITHEATER, INSTRUMENTS, VIADUCT, SENTRIES)
    // ====================================================================
    render() {
      const { ctx } = this;
      const { dpr, cssW, cssH, scale, offsetX, offsetY } = this.view;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      // Fill letterbox / outer frame
      ctx.fillStyle = "#080a10";
      ctx.fillRect(0, 0, cssW, cssH);

      ctx.translate(offsetX, offsetY);
      ctx.scale(scale, scale);

      if (this.shake.time > 0 && this.shake.mag > 0) {
        const amp = this.shake.mag * (this.shake.time / 0.28);
        ctx.translate((Math.random() - 0.5) * amp * 2, (Math.random() - 0.5) * amp * 2);
      }

      // Clip to logical arena
      ctx.beginPath();
      ctx.rect(0, 0, WORLD_W, WORLD_H);
      ctx.clip();

      const net = this.evaluateNetwork();
      this.drawAmphitheaterBackground(ctx);
      this.drawChasmAndTerraces(ctx);
      this.drawGoalArch(ctx);
      this.drawSentries(ctx, net);
      this.drawDampeners(ctx, net);

      this.drawSightlinesAndBridge(ctx, net);
      this.drawTheodolite(ctx, this.nodes[0], net.gA, net.sightAOk);
      this.drawTheodolite(ctx, this.nodes[1], net.gB, net.sightBOk);
      this.drawAutomaton(ctx);
      this.drawMouseReticle(ctx, net);
      this.drawEffects(ctx);

      ctx.restore();
    }

    drawMouseReticle(ctx, net) {
      if (this.state !== "PLAYING" || !this.mouse.inside) return;
      const activeGeom = this.activeNode === 0 ? net.gA : net.gB;
      ctx.save();
      if (this.mouse.down && this.mouse.dragMode === "aim") {
        ctx.strokeStyle = "rgba(255, 217, 131, 0.35)";
        ctx.setLineDash([4, 5]);
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(activeGeom.prism.x, activeGeom.prism.y);
        ctx.lineTo(this.mouse.x, this.mouse.y);
        ctx.stroke();
        ctx.setLineDash([]);
      }
      ctx.strokeStyle = this.mouse.down ? "#4bf2d4" : "rgba(255, 217, 131, 0.55)";
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(this.mouse.x, this.mouse.y, this.mouse.down ? 10 : 7, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    drawAmphitheaterBackground(ctx) {
      const grad = ctx.createLinearGradient(0, 0, 0, WORLD_H);
      grad.addColorStop(0, "#101424");
      grad.addColorStop(0.58, "#181c2c");
      grad.addColorStop(1, "#09080f");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, WORLD_W, WORLD_H);

      // Distant concentric amphitheater stone tiers & acoustic vault ribs
      ctx.save();
      for (let ring = 0; ring < 7; ring++) {
        const ry = 200 + ring * 42;
        ctx.beginPath();
        ctx.ellipse(WORLD_W / 2, 540, 580 - ring * 54, ry, 0, Math.PI, Math.PI * 2);
        ctx.strokeStyle = `rgba(212, 168, 79, ${0.045 + ring * 0.012})`;
        ctx.lineWidth = ring % 2 === 0 ? 2 : 1;
        ctx.stroke();
      }

      // Radial acoustic dome ribs
      ctx.strokeStyle = "rgba(212, 168, 79, 0.045)";
      ctx.lineWidth = 1.5;
      for (let a = -150; a <= -30; a += 20) {
        const rad = (a * Math.PI) / 180;
        ctx.beginPath();
        ctx.moveTo(WORLD_W / 2 + Math.cos(rad) * 180, 540 + Math.sin(rad) * 140);
        ctx.lineTo(WORLD_W / 2 + Math.cos(rad) * 620, 540 + Math.sin(rad) * 460);
        ctx.stroke();
      }

      // Fluted amphitheater columns & warm sconce lanterns
      const colXs = [115, 240, 1040, 1165];
      for (const cx of colXs) {
        const cGrad = ctx.createLinearGradient(cx - 18, 0, cx + 18, 0);
        cGrad.addColorStop(0, "rgba(255,255,255,0.02)");
        cGrad.addColorStop(0.5, "rgba(212,168,79,0.065)");
        cGrad.addColorStop(1, "rgba(0,0,0,0.22)");
        ctx.fillStyle = cGrad;
        ctx.fillRect(cx - 16, 70, 32, 370);

        // Flickering brass resonance lantern on column
        const flicker = 0.78 + 0.22 * Math.sin(this.time * 4.5 + cx);
        const lg = ctx.createRadialGradient(cx, 165, 2, cx, 165, 34);
        lg.addColorStop(0, `rgba(255, 217, 131, ${0.35 * flicker})`);
        lg.addColorStop(1, "rgba(255, 180, 77, 0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(cx, 165, 34, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffd983";
        ctx.beginPath();
        ctx.arc(cx, 165, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Ambient dust motes
      for (const m of this.motes) {
        ctx.fillStyle = `rgba(255, 224, 150, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    drawChasmAndTerraces(ctx) {
      const def = this.level;

      // Chasm abyss mist
      const mist = ctx.createLinearGradient(0, ABYSS_Y - 140, 0, WORLD_H);
      mist.addColorStop(0, "rgba(18, 12, 28, 0)");
      mist.addColorStop(0.6, "rgba(42, 18, 48, 0.58)");
      mist.addColorStop(1, "rgba(12, 6, 18, 0.98)");
      ctx.fillStyle = mist;
      ctx.fillRect(0, ABYSS_Y - 140, WORLD_W, WORLD_H - (ABYSS_Y - 140));

      // Subtle abyss hazard spikes along chasm floor
      ctx.fillStyle = "#1c1326";
      ctx.beginPath();
      ctx.moveTo(220, WORLD_H);
      for (let x = 220; x <= 1060; x += 28) {
        ctx.lineTo(x + 14, ABYSS_Y + 12 + Math.sin(x * 0.1 + this.time) * 4);
        ctx.lineTo(x + 28, ABYSS_Y + 38);
      }
      ctx.lineTo(1060, WORLD_H);
      ctx.closePath();
      ctx.fill();

      // Central Amphitheater Walkway & Orchestra Promenade (omitted in Stage 1 single-chasm intro)
      if (!def.singleChasm) {
        this.drawCentralWalkway(ctx);
      }

      // Left Cliff & Terrace
      this.drawCliffMass(ctx, [
        { x: 0, y: def.startBay.p0.y },
        def.startBay.p0,
        def.startBay.p1,
        def.leftTerrace.p1,
        { x: def.leftTerrace.p1.x - 16, y: WORLD_H },
        { x: 0, y: WORLD_H }
      ]);

      // Right Cliff & Terrace
      this.drawCliffMass(ctx, [
        def.rightTerrace.p0,
        def.rightTerrace.p1,
        def.goalBay.p1,
        { x: WORLD_W, y: def.goalBay.p1.y },
        { x: WORLD_W, y: WORLD_H },
        { x: def.rightTerrace.p0.x + 16, y: WORLD_H }
      ]);

      // Highlight brass rail grooves on both terraces
      this.drawTerraceRail(ctx, def.leftTerrace, "#4bf2d4");
      this.drawTerraceRail(ctx, def.rightTerrace, "#ffd983");

      // Grand Central Sanctuary Terrace (for Stage 6 twin-viaduct Grand Amphitheater)
      if (def.midPlatform) {
        const mp = def.midPlatform;
        ctx.save();
        // Stone support column descending to Central Walkway
        ctx.fillStyle = "#221e2e";
        ctx.strokeStyle = "rgba(212, 168, 79, 0.35)";
        ctx.lineWidth = 2;
        ctx.fillRect(mp.p0.x + 18, mp.p0.y + 18, mp.p1.x - mp.p0.x - 36, 524 - (mp.p0.y + 18));
        ctx.strokeRect(mp.p0.x + 18, mp.p0.y + 18, mp.p1.x - mp.p0.x - 36, 524 - (mp.p0.y + 18));

        // Sanctuary Terrace Deck
        const sg = ctx.createLinearGradient(0, mp.p0.y, 0, mp.p0.y + 22);
        sg.addColorStop(0, "#463e58");
        sg.addColorStop(1, "#211d2b");
        ctx.fillStyle = sg;
        ctx.strokeStyle = "#d4a84f";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(mp.p0.x, mp.p0.y, mp.p1.x - mp.p0.x, 20, 5);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffd983";
        ctx.font = "bold 9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("GRAND SANCTUARY · F4", (mp.p0.x + mp.p1.x) / 2, mp.p0.y + 13);
        ctx.restore();
      }

      // Subtle Chasm indicators
      ctx.save();
      ctx.fillStyle = "rgba(190, 165, 220, 0.28)";
      ctx.font = "bold 10px sans-serif";
      ctx.textAlign = "center";
      if (def.singleChasm) {
        ctx.fillText("AMPHITHEATER CHASM", 640, 608);
      } else if (def.multiChasm) {
        ctx.fillText("WEST CHASM", 370, 608);
        ctx.fillText("MAZE CHASM", 555, 608);
        ctx.fillText("EAST CHASM", 910, 608);
      } else {
        ctx.fillText("WEST CHASM", 400, 608);
        ctx.fillText("EAST CHASM", 880, 608);
      }
      ctx.restore();
    }

    drawCentralWalkway(ctx) {
      const wx0 = 440;
      const wx1 = 840;
      const wy = 524;

      ctx.save();
      // Twin stone arch piers descending into the chasm floor
      ctx.fillStyle = "#1c1a28";
      ctx.strokeStyle = "rgba(212, 168, 79, 0.22)";
      ctx.lineWidth = 1.5;
      for (const px of [470, 640, 810]) {
        ctx.fillRect(px - 18, wy + 18, 36, WORLD_H - (wy + 18));
        ctx.strokeRect(px - 18, wy + 18, 36, WORLD_H - (wy + 18));
      }

      // Main stone promenade deck
      const deckGrad = ctx.createLinearGradient(0, wy, 0, wy + 24);
      deckGrad.addColorStop(0, "#3b3548");
      deckGrad.addColorStop(1, "#1e1b29");
      ctx.fillStyle = deckGrad;
      ctx.strokeStyle = "rgba(212, 168, 79, 0.45)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(wx0, wy, wx1 - wx0, 22, 4);
      ctx.fill();
      ctx.stroke();

      // Brass balustrade railing along the Central Walkway
      ctx.strokeStyle = "rgba(212, 168, 79, 0.36)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(wx0 + 12, wy - 10);
      ctx.lineTo(wx1 - 12, wy - 10);
      for (let bx = wx0 + 14; bx <= wx1 - 14; bx += 32) {
        ctx.moveTo(bx, wy);
        ctx.lineTo(bx, wy - 10);
      }
      ctx.stroke();

      // Pedestal columns anchoring sentries perched above the Central Walkway
      for (const s of this.sentries) {
        if (s.x >= wx0 - 10 && s.x <= wx1 + 10 && s.y < wy) {
          ctx.strokeStyle = "rgba(212, 168, 79, 0.3)";
          ctx.lineWidth = 6;
          ctx.beginPath();
          ctx.moveTo(s.x, s.y + 20);
          ctx.lineTo(s.x, wy);
          ctx.stroke();
        }
      }

      ctx.fillStyle = "rgba(224, 179, 84, 0.45)";
      ctx.font = "bold 9px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("CENTRAL AMPHITHEATER WALKWAY", 640, wy + 14);
      ctx.restore();
    }

    drawCliffMass(ctx, pts) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();

      const g = ctx.createLinearGradient(0, 300, 0, WORLD_H);
      g.addColorStop(0, "#383444");
      g.addColorStop(0.2, "#262332");
      g.addColorStop(1, "#12101a");
      ctx.fillStyle = g;
      ctx.fill();

      ctx.strokeStyle = "rgba(212, 168, 79, 0.4)";
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }

    drawTerraceRail(ctx, terrace, accent) {
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(terrace.p0.x, terrace.p0.y);
      ctx.lineTo(terrace.p1.x, terrace.p1.y);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 4;
      ctx.globalAlpha = 0.65;
      ctx.stroke();
      ctx.restore();
    }

    drawGoalArch(ctx) {
      const gx = this.level.goalX;
      const gy = this.level.goalBay.p0.y;
      ctx.save();
      // Glowing acoustic arch
      const pulse = 0.7 + 0.3 * Math.sin(this.time * 3);
      ctx.strokeStyle = `rgba(255, 217, 131, ${0.7 * pulse})`;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(gx, gy - 26, 26, Math.PI, 0);
      ctx.lineTo(gx + 26, gy);
      ctx.moveTo(gx - 26, gy - 26);
      ctx.lineTo(gx - 26, gy);
      ctx.stroke();

      // Inner levitating chime crystal
      const floatY = Math.sin(this.time * 3.2) * 3.5;
      ctx.fillStyle = "#4bf2d4";
      ctx.shadowColor = "#4bf2d4";
      ctx.shadowBlur = 14 + Math.sin(this.time * 4) * 4;
      ctx.beginPath();
      ctx.moveTo(gx, gy - 44 + floatY);
      ctx.lineTo(gx + 8, gy - 28 + floatY);
      ctx.lineTo(gx, gy - 12 + floatY);
      ctx.lineTo(gx - 8, gy - 28 + floatY);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    updateDampeners(dt) {
      for (const d of this.dampeners) {
        if (d.moveAxis === "y") {
          d.y = d.baseY + Math.sin(this.time * d.speed + d.phase) * d.amp;
        } else if (d.moveAxis === "x") {
          d.x = d.baseX + Math.sin(this.time * d.speed + d.phase) * d.amp;
        }

        if (d.pulseCycle > 0) {
          const u = (((this.time / d.pulseCycle) + (d.pulseOffset || 0)) % 1 + 1) % 1;
          d.cyclePhase = u;
          const windows = d.pulseWindows || [[0, d.pulseDuty || 0.32]];
          d.active = windows.some(([a, b]) => u >= a && u < b);

          let minDistToWindow = 1;
          if (!d.active) {
            for (const [a] of windows) {
              const delta = (a - u + 1) % 1;
              if (delta < minDistToWindow) minDistToWindow = delta;
            }
          }
          const secUntilActive = d.active ? 0 : minDistToWindow * d.pulseCycle;
          d.warning = !d.active && secUntilActive <= 0.95;
        } else {
          d.active = true;
          d.warning = false;
        }

        if (d.hitFlash > 0) d.hitFlash = Math.max(0, d.hitFlash - dt * 2.5);
      }
    }

    drawDampeners(ctx, net) {
      net = net || this.evaluateNetwork();
      for (const d of this.dampeners) {
        ctx.save();
        // Track line for oscillating dampeners
        if (d.moveAxis === "y") {
          ctx.strokeStyle = "rgba(154, 107, 255, 0.25)";
          ctx.setLineDash([4, 6]);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(d.baseX, d.baseY - d.amp - d.h / 2);
          ctx.lineTo(d.baseX, d.baseY + d.amp + d.h / 2);
          ctx.stroke();
          ctx.setLineDash([]);
        }

        const x0 = d.x - d.w / 2;
        const y0 = d.y - d.h / 2;
        const isBlocking = net.blockedBy === d;

        if (!d.active) {
          // Dormant off-beat dampener frame + imminent pulse warning indicator
          ctx.globalAlpha = d.warning ? 0.9 : 0.42;
          ctx.strokeStyle = d.warning ? "#ffb84d" : "#7b60a6";
          ctx.fillStyle = d.warning ? "rgba(255, 184, 77, 0.14)" : "rgba(46, 36, 61, 0.22)";
          ctx.lineWidth = d.warning ? 2.5 : 1.5;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.roundRect(x0, y0, d.w, d.h, 8);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);

          // Radial off-beat recharge arc
          const windows = d.pulseWindows || [[0, d.pulseDuty || 0.32]];
          const lastEnd = windows[windows.length - 1][1];
          const openProg = d.pulseWindows
            ? clamp((d.cyclePhase - lastEnd) / Math.max(0.05, 1 - lastEnd), 0, 1)
            : clamp((d.cyclePhase - lastEnd) / (1 - lastEnd), 0, 1);
          ctx.beginPath();
          ctx.arc(d.x, d.y, 11, -Math.PI / 2, -Math.PI / 2 + openProg * Math.PI * 2);
          ctx.strokeStyle = d.warning ? "#ffb84d" : "#4bf2d4";
          ctx.lineWidth = 2.5;
          ctx.stroke();

          ctx.fillStyle = d.warning ? "#ffd983" : "#9be8da";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(d.warning ? "⚠ PULSE!" : "OPEN", d.x, y0 - 6);
          ctx.restore();
          continue;
        }

        // Active acoustic dampener body
        const grad = ctx.createLinearGradient(x0, y0, x0 + d.w, y0 + d.h);
        grad.addColorStop(0, d.hitFlash > 0 || isBlocking ? "#61398f" : "#2e243d");
        grad.addColorStop(1, "#161120");
        ctx.fillStyle = grad;
        ctx.strokeStyle = d.hitFlash > 0 || isBlocking ? "#d7b3ff" : "#735499";
        ctx.lineWidth = isBlocking ? 3 : 2.5;

        ctx.beginPath();
        ctx.roundRect(x0, y0, d.w, d.h, 8);
        ctx.fill();
        ctx.stroke();

        // Acoustic felt ribs
        ctx.strokeStyle = isBlocking ? "rgba(215, 179, 255, 0.55)" : "rgba(180, 140, 230, 0.3)";
        ctx.lineWidth = 1.5;
        for (let ry = y0 + 12; ry < y0 + d.h - 10; ry += 10) {
          ctx.beginPath();
          ctx.moveTo(x0 + 8, ry);
          ctx.lineTo(x0 + d.w - 8, ry);
          ctx.stroke();
        }

        // Visual interference & warning aura when blocking sightline
        if (isBlocking) {
          const pulse = 3 + Math.sin(this.time * 8) * 2;
          ctx.strokeStyle = "rgba(200, 150, 255, 0.5)";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(x0 - pulse, y0 - pulse, d.w + pulse * 2, d.h + pulse * 2, 10);
          ctx.stroke();
        }

        const tag = isBlocking
          ? "⚠ INTERFERENCE"
          : d.pulseCycle
            ? "OFF-BEAT"
            : d.moveAxis
              ? "MOVING"
              : "DAMPENER";
        ctx.fillStyle = isBlocking ? "#f0d4ff" : "#bda3e0";
        ctx.font = "bold 9px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(tag, d.x, y0 - 6);
        ctx.restore();
      }
    }

    updateSentries(dt) {
      for (const s of this.sentries) {
        if (s.pulse > 0) s.pulse = Math.max(0, s.pulse - dt * 1.8);
        if (s.awake || !s.patrol) continue;

        const p = s.patrol;
        const theta = this.time * (p.speed || 0.8) + (p.phase || 0);
        if (p.type === "walkway_pingpong") {
          const mid = (p.minX + p.maxX) * 0.5;
          const half = (p.maxX - p.minX) * 0.5;
          s.x = mid + Math.sin(theta) * half;
          s.y = s.baseY;
        } else if (p.type === "march_pause") {
          // Brisk Central Walkway patrol that pauses briefly at both ends and midpoint to listen
          const mid = (p.minX + p.maxX) * 0.5;
          const half = (p.maxX - p.minX) * 0.5;
          const eased = clamp(Math.sin(theta) * 1.35, -1, 1);
          s.x = mid + eased * half;
          s.y = s.baseY;
        } else if (p.type === "figure8") {
          s.x = s.baseX + Math.sin(theta) * (p.ampX || 28);
          s.y = s.baseY + Math.sin(theta * 2) * (p.ampY || 10);
        }
      }
    }

    drawSentries(ctx, net) {
      net = net || this.evaluateNetwork();
      for (const s of this.sentries) {
        const warned = net.triggeredSentries.includes(s);
        const bandColor = s.band === "treble" ? "#ff8c6b" : s.band === "bass" ? "#6ba4ff" : "#ff4d6d";
        const alertActive = warned || s.awake || s.wakeLevel > 0.05;

        ctx.save();
        // Central Walkway patrol rail for walkway-patrolling sentries
        if (s.patrol && (s.patrol.type === "walkway_pingpong" || s.patrol.type === "march_pause")) {
          ctx.strokeStyle = "rgba(212, 168, 79, 0.35)";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.moveTo(s.patrol.minX, 522);
          ctx.lineTo(s.patrol.maxX, 522);
          ctx.stroke();

          ctx.fillStyle = "#5c4a2d";
          ctx.beginPath();
          ctx.arc(s.x - 8, 522, 3.5, 0, Math.PI * 2);
          ctx.arc(s.x + 8, 522, 3.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Listening radius ring
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.radius, 0, Math.PI * 2);
        ctx.fillStyle = alertActive
          ? "rgba(255, 77, 109, 0.15)"
          : "rgba(255, 255, 255, 0.03)";
        ctx.fill();
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = alertActive ? "#ff4d6d" : bandColor;
        ctx.lineWidth = alertActive ? 2.5 : 1.5;
        ctx.globalAlpha = alertActive ? 0.92 : 0.48;
        ctx.stroke();
        ctx.setLineDash([]);

        // Expanding inner acoustic listening sweep inside radius
        const sweepR = ((this.time * 42 + (s.baseX % 60)) % s.radius);
        ctx.beginPath();
        ctx.arc(s.x, s.y, sweepR, 0, Math.PI * 2);
        ctx.strokeStyle = alertActive ? "#ff4d6d" : bandColor;
        ctx.globalAlpha = (1 - sweepR / s.radius) * (alertActive ? 0.45 : 0.22);
        ctx.lineWidth = 1.4;
        ctx.stroke();
        ctx.globalAlpha = 1;

        // Sentry body (stone/brass owl-bell)
        ctx.fillStyle = s.awake ? "#4a1928" : "#252636";
        ctx.strokeStyle = alertActive ? "#ff4d6d" : bandColor;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Radial wake/alert meter arc around sentry
        if (alertActive) {
          const meter = s.awake ? 1 : warned ? 0.65 : s.wakeLevel;
          ctx.beginPath();
          ctx.arc(s.x, s.y, 24, -Math.PI / 2, -Math.PI / 2 + meter * Math.PI * 2);
          ctx.strokeStyle = "#ff4d6d";
          ctx.lineWidth = 3;
          ctx.stroke();
        }

        // Eyes: closed sleepy crescent vs wide awake crimson
        ctx.strokeStyle = s.awake ? "#ff8fa3" : "#d4a84f";
        ctx.lineWidth = 2.2;
        if (alertActive) {
          ctx.fillStyle = "#ff4d6d";
          ctx.beginPath();
          ctx.arc(s.x - 6, s.y - 2, 3.5, 0, Math.PI * 2);
          ctx.arc(s.x + 6, s.y - 2, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.beginPath();
          ctx.arc(s.x - 6, s.y - 2, 4, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
          ctx.beginPath();
          ctx.arc(s.x + 6, s.y - 2, 4, 0.15 * Math.PI, 0.85 * Math.PI);
          ctx.stroke();
        }

        // Alert badge above sentry when threatened or awakened
        if (s.awake || warned || s.wakeLevel > 0.05) {
          const alertText = s.awake ? "⚠ AWAKENED!" : "⚠ SOUND ALERT";
          ctx.fillStyle = "rgba(42, 10, 20, 0.9)";
          ctx.strokeStyle = "#ff4d6d";
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(s.x - 42, s.y - 44, 84, 16, 8);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = "#ffb3c1";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(alertText, s.x, s.y - 33);
        }

        // Band Label
        const label = s.band === "treble" ? "TREBLE (G4–C5)" : s.band === "bass" ? "BASS (C4–E4)" : "ALL-BAND";
        ctx.fillStyle = alertActive ? "#ff8fa3" : bandColor;
        ctx.font = "bold 10px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(label, s.x, s.y + 35);
        ctx.restore();
      }
    }

    drawRelayPoints(ctx, net) {
      const relays = (this.level && this.level.relayPoints) || [];
      for (const rp of relays) {
        const locked = net.sightAOk && net.sightBOk;
        const partial = net.sightAOk || net.sightBOk;
        ctx.save();
        // Outer harmonic ring
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, 18 + Math.sin(this.time * 4) * 1.5, 0, Math.PI * 2);
        ctx.strokeStyle = locked ? "#4bf2d4" : partial ? "#ffd983" : "rgba(212, 168, 79, 0.7)";
        ctx.lineWidth = locked ? 2.5 : 1.8;
        ctx.stroke();

        if (rp.isTheodolite) {
          // Interconnected Relay Theodolite with dual brass barrels & rosewood bar
          ctx.fillStyle = "#5c3422";
          ctx.strokeStyle = "#d4a84f";
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.roundRect(rp.x - 14, rp.y + 11, 28, 6, 2);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = "#d4a84f";
          ctx.strokeStyle = "#2b1d0e";
          ctx.beginPath();
          ctx.roundRect(rp.x - 16, rp.y - 4, 32, 8, 3);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = locked ? "#4bf2d4" : "#ffd983";
          ctx.beginPath();
          ctx.arc(rp.x, rp.y, 5.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = locked ? "#4bf2d4" : "#ffd983";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(locked ? `${rp.label} · SYNCED` : `${rp.label} · NODE`, rp.x, rp.y - 23);
        } else {
          // Quartz diamond prism
          ctx.fillStyle = locked ? "#4bf2d4" : "#253048";
          ctx.strokeStyle = "#ffd983";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(rp.x, rp.y - 12);
          ctx.lineTo(rp.x + 12, rp.y);
          ctx.lineTo(rp.x, rp.y + 12);
          ctx.lineTo(rp.x - 12, rp.y);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = locked ? "#4bf2d4" : "#ffd983";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText(locked ? `${rp.label} · LINKED` : `${rp.label} · RELAY`, rp.x, rp.y - 23);
        }
        ctx.restore();
      }
    }

    drawSightlinesAndBridge(ctx, net) {
      const { gA, gB, bridgeNodes, aimTargetA, aimTargetB } = net;
      const pitchColor = PITCH_SCALE[this.nodes[0].pitch].color;

      this.drawRelayPoints(ctx, net);

      // Solid Laser Viaduct(s) when CROSSING (supports straight, multi-point, and twin-viaduct networks)
      if (this.state === "CROSSING" && this.bridgePath.length > 0) {
        ctx.save();
        const prog = clamp(this.bridgeBuild, 0, 1);
        ctx.strokeStyle = pitchColor;
        ctx.shadowColor = pitchColor;
        ctx.shadowBlur = 22;
        ctx.lineWidth = 8;

        if (prog < 1) {
          const endA = lerpPt(gA.prism, aimTargetA, prog * (bridgeNodes.length > 2 ? 1 : 0.5));
          const endB = lerpPt(gB.prism, aimTargetB, prog * (bridgeNodes.length > 2 ? 1 : 0.5));
          ctx.beginPath();
          ctx.moveTo(gA.prism.x, gA.prism.y);
          ctx.lineTo(endA.x, endA.y);
          ctx.moveTo(gB.prism.x, gB.prism.y);
          ctx.lineTo(endB.x, endB.y);
          ctx.stroke();
        } else {
          ctx.beginPath();
          for (const [p0, p1] of net.laserSegments) {
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
          }
          ctx.stroke();

          // Bright white core + subtle acoustic standing-wave shimmer per laser segment
          ctx.shadowBlur = 0;
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 2.5;
          ctx.stroke();

          for (let s = 0; s < net.laserSegments.length; s++) {
            const [p0, p1] = net.laserSegments[s];
            const waveCount = 18;
            ctx.beginPath();
            for (let i = 0; i <= waveCount; i++) {
              const f = i / waveCount;
              const pt = lerpPt(p0, p1, f);
              const amp = Math.sin(f * Math.PI) * 3.5 * Math.sin(this.time * 14 + f * 16 + s);
              if (i === 0) ctx.moveTo(pt.x, pt.y + amp);
              else ctx.lineTo(pt.x, pt.y + amp);
            }
            ctx.strokeStyle = "rgba(255, 255, 255, 0.45)";
            ctx.lineWidth = 1.5;
            ctx.stroke();
          }
        }
        ctx.restore();
        return;
      }

      // Accurate optical laser raycasting against dampeners, partner prism, Central Walkway, terraces, and chasm floor
      const def = this.level;
      const solidObstacles = def.singleChasm
        ? []
        : [{ x: 640, y: 535, w: 400, h: 22 }]; // Central Walkway deck

      // Guided tutorial visual cue on Stage 1: pulse partner prism when active node is unaligned
      if (def.tutorial && this.state === "PLAYING") {
        const activeAligned = this.activeNode === 0 ? net.sightAOk : net.sightBOk;
        if (!activeAligned) {
          const targetPrism = this.activeNode === 0 ? gB.prism : gA.prism;
          const pulseR = 26 + Math.sin(this.time * 5) * 4;
          ctx.save();
          ctx.beginPath();
          ctx.arc(targetPrism.x, targetPrism.y, pulseR, 0, Math.PI * 2);
          ctx.strokeStyle = "rgba(75, 242, 212, 0.65)";
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 2;
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = "#9be8da";
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("AIM HERE", targetPrism.x, targetPrism.y - 36);
          ctx.restore();
        }
      }
      const solidSegments = [
        [def.startBay.p0, def.startBay.p1],
        [def.leftTerrace.p0, def.leftTerrace.p1],
        [{ x: def.leftTerrace.p1.x, y: def.leftTerrace.p1.y }, { x: def.leftTerrace.p1.x - 16, y: WORLD_H }],
        [def.rightTerrace.p0, def.rightTerrace.p1],
        [{ x: def.rightTerrace.p0.x, y: def.rightTerrace.p0.y }, { x: def.rightTerrace.p0.x + 16, y: WORLD_H }],
        [def.goalBay.p0, def.goalBay.p1],
        [{ x: 0, y: ABYSS_Y + 25 }, { x: WORLD_W, y: ABYSS_Y + 25 }]
      ];

      const rayLen = 1100;
      const drawRay = (prism, dir, partnerPrism, color, isAligned) => {
        const end = { x: prism.x + dir.x * rayLen, y: prism.y + dir.y * rayLen };
        let minT = 1;
        let hitKind = "none";

        for (const d of this.dampeners) {
          if (!d.active) continue;
          const hitT = segmentIntersectsRect(prism, end, d);
          if (hitT !== null && hitT < minT) {
            minT = hitT;
            hitKind = "dampener";
          }
        }
        for (const box of solidObstacles) {
          const hitT = segmentIntersectsRect(prism, end, box);
          if (hitT !== null && hitT < minT) {
            minT = hitT;
            hitKind = "stone";
          }
        }
        for (const [s0, s1] of solidSegments) {
          const hitT = segmentIntersectsSegment(prism, end, s0, s1);
          if (hitT !== null && hitT > 0.015 && hitT < minT) {
            minT = hitT;
            hitKind = "stone";
          }
        }
        const prismHit = rayIntersectsCircle(prism, end, partnerPrism, 14);
        if (prismHit !== null && prismHit < minT) {
          minT = prismHit;
          hitKind = "prism";
        }

        const clippedEnd = hitKind === "prism" && isAligned ? partnerPrism : lerpPt(prism, end, minT);

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(prism.x, prism.y);
        ctx.lineTo(clippedEnd.x, clippedEnd.y);
        ctx.setLineDash(isAligned ? [] : [8, 7]);
        ctx.strokeStyle = color;
        ctx.lineWidth = isAligned ? 2.5 : 1.6;
        ctx.globalAlpha = isAligned ? 0.72 : 0.45;
        ctx.stroke();
        ctx.setLineDash([]);

        // Laser indicator photon pulses traveling along sightline
        const segLen = dist(prism, clippedEnd);
        if (segLen > 30) {
          for (let k = 0; k < 3; k++) {
            const frac = ((this.time * 0.45 + k / 3) % 1);
            const pt = lerpPt(prism, clippedEnd, frac);
            ctx.fillStyle = color;
            ctx.globalAlpha = isAligned ? 0.85 : 0.5;
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, isAligned ? 3 : 2.2, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Surface / Dampener / Prism Lock Indicator
        if (hitKind === "dampener") {
          ctx.strokeStyle = "#c896ff";
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(clippedEnd.x, clippedEnd.y, 7, 0, Math.PI * 2);
          ctx.stroke();
        } else if (hitKind === "stone") {
          ctx.fillStyle = color;
          ctx.globalAlpha = 0.75;
          ctx.beginPath();
          ctx.arc(clippedEnd.x, clippedEnd.y, 3.5, 0, Math.PI * 2);
          ctx.fill();
        } else if (hitKind === "prism" || isAligned) {
          ctx.strokeStyle = "#4bf2d4";
          ctx.globalAlpha = 0.9;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(partnerPrism.x, partnerPrism.y, 21, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      };

      drawRay(gA.prism, gA.dir, aimTargetA, net.sightAOk ? "#4bf2d4" : "#80d8ff", net.sightAOk);
      drawRay(gB.prism, gB.dir, aimTargetB, net.sightBOk ? "#4bf2d4" : "#ffd983", net.sightBOk);

      // Preview locked span when both nodes are aligned & pitch calibrated
      if (net.sightAOk && net.sightBOk) {
        ctx.save();
        ctx.beginPath();
        for (let i = 0; i < net.laserSegments.length; i++) {
          const [p0, p1] = net.laserSegments[i];
          if (net.blockedBy && i === net.blockedSegIdx) {
            const hitPt = lerpPt(p0, p1, net.earliestT);
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(hitPt.x, hitPt.y);
            break;
          }
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
        }
        ctx.strokeStyle = net.blockedBy
          ? "#9a6bff"
          : net.triggeredSentries.length > 0
            ? "#ff4d6d"
            : net.pitchCalibrated
              ? pitchColor
              : "#ffb84d";
        ctx.lineWidth = net.fullyLocked && net.triggeredSentries.length === 0 ? 5 : 3;
        ctx.setLineDash(net.fullyLocked ? [] : [10, 6]);
        ctx.globalAlpha = 0.85;
        ctx.stroke();

        // Mid-span collimation lock indicator badge
        if (net.fullyLocked && net.triggeredSentries.length === 0) {
          const mid = net.hasMid
            ? { x: 640, y: 342 }
            : bridgeNodes.length > 2
              ? { x: bridgeNodes[1].x, y: bridgeNodes[1].y + 26 }
              : lerpPt(gA.prism, gB.prism, 0.5);
          ctx.setLineDash([]);
          ctx.fillStyle = "rgba(12, 18, 28, 0.88)";
          ctx.strokeStyle = pitchColor;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.roundRect(mid.x - 42, mid.y - 24, 84, 18, 9);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = pitchColor;
          ctx.font = "bold 9px sans-serif";
          ctx.textAlign = "center";
          ctx.fillText("LOCKED · READY", mid.x, mid.y - 12);
        }
        ctx.restore();
      }
    }

    drawTheodolite(ctx, node, g, isAligned) {
      const isSelected = node.id === this.activeNode && this.state === "PLAYING";
      const note = PITCH_SCALE[node.pitch];

      ctx.save();
      // Selection aura & Vernier degree protractor ticks
      if (isSelected) {
        ctx.beginPath();
        ctx.arc(g.prism.x, g.prism.y, 34 + Math.sin(this.time * 4) * 2, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(255, 217, 131, 0.55)";
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.strokeStyle = "rgba(212, 168, 79, 0.45)";
        ctx.lineWidth = 1.2;
        for (let deg = -75; deg <= 75; deg += 15) {
          const r = (deg * Math.PI) / 180;
          const dx = node.facing * Math.cos(r);
          const dy = Math.sin(r);
          const inner = deg % 30 === 0 ? 22 : 25;
          ctx.beginPath();
          ctx.moveTo(g.prism.x + dx * inner, g.prism.y + dy * inner);
          ctx.lineTo(g.prism.x + dx * 29, g.prism.y + dy * 29);
          ctx.stroke();
        }

        // Angle measurement datum line (0°) and live sector arc
        const beamAngle = Math.atan2(g.dir.y, g.dir.x);
        const zeroAngle = node.facing === 1 ? 0 : Math.PI;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.moveTo(g.prism.x, g.prism.y);
        ctx.lineTo(g.prism.x + node.facing * 42, g.prism.y);
        ctx.stroke();
        ctx.setLineDash([]);

        if (Math.abs(node.angleDeg) > 0.5) {
          const ccw = node.facing === 1 ? node.angleDeg < 0 : node.angleDeg > 0;
          ctx.fillStyle = "rgba(75, 242, 212, 0.14)";
          ctx.beginPath();
          ctx.moveTo(g.prism.x, g.prism.y);
          ctx.arc(g.prism.x, g.prism.y, 26, zeroAngle, beamAngle, ccw);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Brass tripod/carriage base on terrace
      ctx.fillStyle = "#5c3422";
      ctx.strokeStyle = "#d4a84f";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(g.base.x - 16, g.base.y - 8, 32, 12, 4);
      ctx.fill();
      ctx.stroke();

      // Rosewood Marimba Bar + Mallet strike animation
      const barW = 24;
      ctx.fillStyle = note.color;
      ctx.fillRect(g.base.x - barW / 2, g.base.y - 13, barW, 4);

      if (node.malletAnim > 0) {
        const lift = (1 - node.malletAnim) * 14;
        ctx.strokeStyle = "#f2ede2";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(g.base.x - 16, g.base.y - 26 - lift);
        ctx.lineTo(g.base.x, g.base.y - 13 - lift * 0.4);
        ctx.stroke();
      }

      // Vernier protractor ring around prism
      ctx.beginPath();
      ctx.arc(g.prism.x, g.prism.y, 17, 0, Math.PI * 2);
      ctx.strokeStyle = isAligned ? "#4bf2d4" : "rgba(212, 168, 79, 0.65)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // Rotating brass telescope barrel
      ctx.save();
      ctx.translate(g.prism.x, g.prism.y);
      ctx.rotate(Math.atan2(g.dir.y, g.dir.x));
      ctx.fillStyle = "#d4a84f";
      ctx.strokeStyle = "#2b1d0e";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(-10, -5, 28, 10, 3);
      ctx.fill();
      ctx.stroke();

      // Glowing prism lens tip
      ctx.fillStyle = isAligned ? "#4bf2d4" : note.color;
      ctx.beginPath();
      ctx.arc(17, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Node label & pitch badge
      ctx.fillStyle = "#f2ede2";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${node.label} · ${note.name}`, g.prism.x, g.prism.y - 24);
      ctx.restore();
    }

    drawAutomaton(ctx) {
      const a = this.automaton;
      if (!a) return;
      ctx.save();
      ctx.translate(a.x, a.y);
      ctx.rotate(a.rot);

      // Brass clockwork resonance sphere
      const g = ctx.createRadialGradient(-4, -4, 2, 0, 0, AUTOMATON_RADIUS);
      g.addColorStop(0, "#fff2c2");
      g.addColorStop(0.55, "#d4a84f");
      g.addColorStop(1, "#6b4714");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, AUTOMATON_RADIUS, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = "#4bf2d4";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-AUTOMATON_RADIUS + 3, 0);
      ctx.lineTo(AUTOMATON_RADIUS - 3, 0);
      ctx.moveTo(0, -AUTOMATON_RADIUS + 3);
      ctx.lineTo(0, AUTOMATON_RADIUS - 3);
      ctx.stroke();

      ctx.restore();
    }

    drawEffects(ctx) {
      for (const r of this.ripples) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.r, 0, Math.PI * 2);
        ctx.strokeStyle = r.color;
        ctx.globalAlpha = Math.max(0, r.alpha);
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
      }
      for (const p of this.particles) {
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  // Bootstrap once DOM is ready
  window.addEventListener("DOMContentLoaded", () => {
    window.marimbaGame = new MarimbaTheodoliteGame();
  });
})();
