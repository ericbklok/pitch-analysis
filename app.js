(() => {
  'use strict';

  // =========================================================================
  // Music Theory Constants & Melodies
  // =========================================================================
  const SHARP_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const FLAT_NAMES  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

  const MAJOR_INTERVALS = [0, 2, 4, 5, 7, 9, 11];
  const MINOR_INTERVALS = [0, 2, 3, 5, 7, 8, 10];

  // Krumhansl-Kessler tonal hierarchy profiles
  const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
  const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

  const PIANO_START_MIDI = 36; // C2
  const PIANO_END_MIDI   = 83; // B5

  const VOCAL_RANGES = {
    low:  [43, 45, 47, 48, 50, 52, 53, 55], // G2 - G3
    mid:  [48, 50, 52, 53, 55, 57, 59, 60], // C3 - C4
    high: [55, 57, 59, 60, 62, 64, 65, 67]  // G3 - G4
  };

  const MELODIES = {
    ode: {
      name: 'Ode to Joy',
      notes: [
        { midi: 64, dur: 420 }, { midi: 64, dur: 420 }, { midi: 65, dur: 420 }, { midi: 67, dur: 420 },
        { midi: 67, dur: 420 }, { midi: 65, dur: 420 }, { midi: 64, dur: 420 }, { midi: 62, dur: 420 },
        { midi: 60, dur: 420 }, { midi: 60, dur: 420 }, { midi: 62, dur: 420 }, { midi: 64, dur: 420 },
        { midi: 64, dur: 620 }, { midi: 62, dur: 260 }, { midi: 62, dur: 760 }
      ]
    },
    greensleeves: {
      name: 'Greensleeves',
      notes: [
        { midi: 57, dur: 420 }, { midi: 60, dur: 720 }, { midi: 62, dur: 380 }, { midi: 64, dur: 540 },
        { midi: 65, dur: 260 }, { midi: 64, dur: 380 }, { midi: 62, dur: 720 }, { midi: 59, dur: 380 },
        { midi: 55, dur: 540 }, { midi: 57, dur: 260 }, { midi: 59, dur: 380 }, { midi: 60, dur: 720 },
        { midi: 57, dur: 720 }
      ]
    },
    twinkle: {
      name: 'Twinkle Twinkle',
      notes: [
        { midi: 55, dur: 420 }, { midi: 55, dur: 420 }, { midi: 62, dur: 420 }, { midi: 62, dur: 420 },
        { midi: 64, dur: 420 }, { midi: 64, dur: 420 }, { midi: 62, dur: 780 },
        { midi: 60, dur: 420 }, { midi: 60, dur: 420 }, { midi: 59, dur: 420 }, { midi: 59, dur: 420 },
        { midi: 57, dur: 420 }, { midi: 57, dur: 420 }, { midi: 55, dur: 780 }
      ]
    },
    pentatonic: {
      name: 'Pentatonic Riff',
      notes: [
        { midi: 48, dur: 380 }, { midi: 50, dur: 380 }, { midi: 52, dur: 380 }, { midi: 55, dur: 380 },
        { midi: 57, dur: 380 }, { midi: 60, dur: 560 }, { midi: 57, dur: 360 }, { midi: 55, dur: 360 },
        { midi: 52, dur: 360 }, { midi: 50, dur: 360 }, { midi: 48, dur: 720 }
      ]
    },
    scale: {
      name: 'D Major Scale',
      notes: [
        { midi: 50, dur: 400 }, { midi: 52, dur: 400 }, { midi: 54, dur: 400 }, { midi: 55, dur: 400 },
        { midi: 57, dur: 400 }, { midi: 59, dur: 400 }, { midi: 61, dur: 400 }, { midi: 62, dur: 680 },
        { midi: 61, dur: 360 }, { midi: 59, dur: 360 }, { midi: 57, dur: 360 }, { midi: 55, dur: 360 },
        { midi: 54, dur: 360 }, { midi: 52, dur: 360 }, { midi: 50, dur: 700 }
      ]
    }
  };

  const RING_CIRCUMFERENCE = 2 * Math.PI * 50; // r = 50 -> ~314.16

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    appMode: 'studio',     // 'studio' | 'target' | 'melody'
    audioMode: 'idle',     // 'idle' | 'mic' | 'demo' | 'file'
    useFlats: false,
    a4Ref: 440,
    noiseGate: 0.0024,
    micBoost: 3.5,
    pitchEngine: 'hybrid', // 'hybrid' | 'neural'
    viewMode: 'both',      // 'both' | 'contour' | 'spectrum'
    sfxEnabled: true,

    audioCtx: null,
    analyser: null,
    pitchAnalyser: null,
    spectrumAnalyser: null,
    micGainNode: null,
    micNodes: [],
    micStream: null,
    micSource: null,
    fileSource: null,
    rafId: null,
    timeBuf: null,
    freqBuf: null,
    floatFreqBuf: null,

    // Adaptive noise floor & temporal continuity tracker
    noiseFloorRms: 0.0012,
    prevTrackedMidi: null,
    prevTrackedAge: 99,
    pendingOctaveMidi: null,
    pendingOctaveFrames: 0,

    // Neural AI (CREPE) pitch model state
    neural: {
      status: 'idle', // 'idle' | 'loading' | 'ready' | 'error'
      model: null,
      lastInferMs: 0,
      lastFreq: -1,
      lastConf: 0
    },

    // Demo synth
    demoTimer: null,
    demoStep: 0,
    demoOsc: null,
    demoHarmOsc: null,
    demoLfo: null,
    demoGain: null,

    // Pitch tracking
    recentMidis: [],
    activeMidi: null,
    activeMidiFloat: 0,
    activeFreq: 0,
    activeCents: 0,
    displayNeedleAngle: 0,
    silenceFrames: 0,

    // Session metrics
    sessionMinMidi: null,
    sessionMaxMidi: null,
    voicedFrames: 0,
    inTuneFrames: 0,

    // Note sequence
    candidateNoteMidi: null,
    candidateNoteFrames: 0,
    lastRecordedMidi: null,
    noteHistory: [],

    // Key detection
    chromaWeights: new Float64Array(12),
    totalWeight: 0,
    detectedKey: null,
    topKeys: [],

    // Visuals & particles
    contourHistory: [],
    lastSpectrumData: null,
    particles: [],

    // Game state (Pitch Target & Melody Match)
    game: {
      score: 0,
      streak: 0,
      bestScore: Number(localStorage.getItem('humStudioBestScore') || 0),
      targetMidi: 55,
      lockProgress: 0,      // 0..1
      accuracySum: 0,
      accuracyCount: 0,
      hitCooldown: 0,       // frames to ignore after scoring
      melodyKey: 'ode',
      melodyStep: 0,
      melodyCompleted: false
    }
  };

  // =========================================================================
  // DOM Elements
  // =========================================================================
  const el = {
    modeStudio: document.getElementById('mode-studio'),
    modeTarget: document.getElementById('mode-target'),
    modeMelody: document.getElementById('mode-melody'),

    btnMic: document.getElementById('btn-mic-toggle'),
    btnMicLabel: document.getElementById('btn-mic-label'),
    btnDemo: document.getElementById('btn-demo-toggle'),
    btnDemoLabel: document.getElementById('btn-demo-label'),
    btnUpload: document.getElementById('btn-upload-audio'),
    btnUploadLabel: document.getElementById('btn-upload-label'),
    inputAudioFile: document.getElementById('input-audio-file'),
    btnSfxToggle: document.getElementById('btn-sfx-toggle'),
    iconSfxOn: document.getElementById('icon-sfx-on'),
    iconSfxOff: document.getElementById('icon-sfx-off'),
    btnThemeToggle: document.getElementById('btn-theme-toggle'),
    iconSun: document.getElementById('icon-sun'),
    iconMoon: document.getElementById('icon-moon'),

    statusBanner: document.getElementById('status-banner'),
    statusBannerText: document.getElementById('status-banner-text'),
    btnDismissBanner: document.getElementById('btn-dismiss-banner'),

    liveLed: document.getElementById('live-led'),
    liveStatusText: document.getElementById('live-status-text'),
    inputLevelBar: document.getElementById('input-level-bar'),
    tunerNeedleGroup: document.getElementById('tuner-needle-group'),
    tunerNeedleLine: document.getElementById('tuner-needle-line'),
    tunerNeedleTip: document.getElementById('tuner-needle-tip'),
    detectedNote: document.getElementById('detected-note'),
    detectedOctave: document.getElementById('detected-octave'),
    detectedFreq: document.getElementById('detected-freq'),
    detectedCentsText: document.getElementById('detected-cents-text'),
    tuningStatus: document.getElementById('tuning-status'),

    panelStudioKey: document.getElementById('panel-studio-key'),
    btnResetKey: document.getElementById('btn-reset-key'),
    detectedKey: document.getElementById('detected-key'),
    detectedScaleNotes: document.getElementById('detected-scale-notes'),
    keyConfidence: document.getElementById('key-confidence'),
    keySampleCount: document.getElementById('key-sample-count'),
    candidateKeys: document.getElementById('candidate-keys'),
    statRange: document.getElementById('stat-range'),
    statAccuracy: document.getElementById('stat-accuracy'),
    statHighscore: document.getElementById('stat-highscore'),

    panelGameArena: document.getElementById('panel-game-arena'),
    arenaModeLabel: document.getElementById('arena-mode-label'),
    gameScore: document.getElementById('game-score'),
    gameComboPill: document.getElementById('game-combo-pill'),
    gameBest: document.getElementById('game-best'),
    targetRingProgress: document.getElementById('target-ring-progress'),
    arenaTargetNote: document.getElementById('arena-target-note'),
    arenaTargetFreq: document.getElementById('arena-target-freq'),
    arenaPrompt: document.getElementById('arena-prompt'),
    arenaFeedback: document.getElementById('arena-feedback'),
    btnHearTarget: document.getElementById('btn-hear-target'),
    btnSkipTarget: document.getElementById('btn-skip-target'),
    btnRestartGame: document.getElementById('btn-restart-game'),
    selectVocalRange: document.getElementById('select-vocal-range'),
    selectGameMelody: document.getElementById('select-game-melody'),
    melodyProgressTrack: document.getElementById('melody-progress-track'),

    tabBoth: document.getElementById('tab-both'),
    tabContour: document.getElementById('tab-contour'),
    tabSpectrum: document.getElementById('tab-spectrum'),
    visualizerGrid: document.getElementById('visualizer-grid'),
    panelContour: document.getElementById('panel-contour'),
    panelSpectrum: document.getElementById('panel-spectrum'),
    canvasContour: document.getElementById('canvas-contour'),
    canvasSpectrum: document.getElementById('canvas-spectrum'),
    spectrumPeakLabel: document.getElementById('spectrum-peak-label'),

    selectPitchEngine: document.getElementById('select-pitch-engine'),
    inputBoost: document.getElementById('input-boost'),
    boostValLabel: document.getElementById('boost-val-label'),
    inputGate: document.getElementById('input-gate'),
    inputA4: document.getElementById('input-a4'),
    btnAccidental: document.getElementById('btn-accidental-toggle'),

    pianoKeyboard: document.getElementById('piano-keyboard'),
    chromaBars: document.getElementById('chroma-bars'),
    noteHistory: document.getElementById('note-history'),
    selectDemoMelody: document.getElementById('select-demo-melody')
  };

  // =========================================================================
  // Theme Management
  // =========================================================================
  function initTheme() {
    const saved = localStorage.getItem('humStudioTheme');
    const prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    applyTheme(saved || (prefersDark ? 'dark' : 'light'));
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('humStudioTheme', theme);
    const isDark = theme === 'dark';
    el.iconSun.classList.toggle('hidden', !isDark);
    el.iconMoon.classList.toggle('hidden', isDark);
    drawAllCanvases();
  }

  // =========================================================================
  // Music & Math Helpers
  // =========================================================================
  function noteName(pc) {
    const idx = ((pc % 12) + 12) % 12;
    return state.useFlats ? FLAT_NAMES[idx] : SHARP_NAMES[idx];
  }

  function midiToFreq(midi) {
    return state.a4Ref * Math.pow(2, (midi - 69) / 12);
  }

  function freqToMidiFloat(freq) {
    return 69 + 12 * Math.log2(freq / state.a4Ref);
  }

  function midiToLabel(midi) {
    const pc = ((midi % 12) + 12) % 12;
    const octave = Math.floor(midi / 12) - 1;
    return { name: noteName(pc), octave, full: `${noteName(pc)}${octave}` };
  }

  function showBanner(msg) {
    el.statusBannerText.textContent = msg;
    el.statusBanner.classList.remove('hidden');
  }

  function hideBanner() {
    el.statusBanner.classList.add('hidden');
  }

  function getThemeColors() {
    const cs = getComputedStyle(document.documentElement);
    const get = (v, fb) => cs.getPropertyValue(v).trim() || fb;
    return {
      bg: get('--surface-recessed', '#121418'),
      border: get('--border', 'rgba(255,255,255,0.1)'),
      ink: get('--ink', '#f3f4f6'),
      muted: get('--ink-muted', '#7c8291'),
      accent: get('--accent', '#ff5c33'),
      success: get('--success', '#10b981'),
      warning: get('--warning', '#f59e0b'),
      target: get('--target', '#38bdf8')
    };
  }

  // =========================================================================
  // Web Audio Engine & Musical SFX
  // =========================================================================
  function ensureAudioContext() {
    if (!state.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      state.audioCtx = new AudioCtx();
    }
    if (state.audioCtx.state === 'suspended') {
      state.audioCtx.resume();
    }
    return state.audioCtx;
  }

  function playReferenceTone(midi, duration = 0.55) {
    const ctx = ensureAudioContext();
    const freq = midiToFreq(midi);
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const harmGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, now);
    harmGain.gain.value = 0.14;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.exponentialRampToValueAtTime(0.18, now + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    osc.connect(gain);
    harm.connect(harmGain);
    harmGain.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    harm.start(now);
    osc.stop(now + duration + 0.04);
    harm.stop(now + duration + 0.04);

    if (state.audioMode === 'idle') {
      const btn = keyElements.get(midi);
      if (btn) {
        btn.classList.add('active');
        setTimeout(() => {
          if (state.activeMidi !== midi) btn.classList.remove('active');
        }, 320);
      }
    }
  }

  function playSuccessChime(isFanfare = false) {
    if (!state.sfxEnabled) return;
    const ctx = ensureAudioContext();
    const now = ctx.currentTime;
    const notes = isFanfare ? [60, 64, 67, 72] : [67, 72];
    notes.forEach((m, i) => {
      const t = now + i * 0.065;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(midiToFreq(m), t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.exponentialRampToValueAtTime(0.1, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + (isFanfare ? 0.34 : 0.2));
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  // =========================================================================
  // Hybrid Vocal Pitch Engine
  // Combines:
  //   1. Adaptive noise floor & harmonicity-aware soft gating
  //   2. Multi-candidate YIN periodicity (top local minima + parabolic interp)
  //   3. Harmonic Sum Spectrum + Subharmonic-to-Harmonic Valley Penalty (SHR)
  //   4. pYIN-style temporal continuity & octave-jump hysteresis
  // =========================================================================
  function buildSpectralEvaluator(floatFreqBuf, sampleRate) {
    if (!floatFreqBuf || !floatFreqBuf.length) return null;
    const binHz = sampleRate / (floatFreqBuf.length * 2);
    const minBin = Math.max(1, Math.floor(65 / binHz));
    const maxBin = Math.min(floatFreqBuf.length - 1, Math.ceil(2600 / binHz));

    // Estimate local spectral noise floor via trimmed mean of dB bins
    let sumDb = 0;
    let count = 0;
    for (let i = minBin; i <= maxBin; i++) {
      const v = floatFreqBuf[i];
      if (Number.isFinite(v) && v > -140) {
        sumDb += v;
        count++;
      }
    }
    const floorDb = count > 0 ? (sumDb / count) + 2.5 : -95;

    function magAt(freq) {
      const idx = freq / binHz;
      if (idx < 1 || idx >= floatFreqBuf.length - 1) return 0;
      const i0 = Math.floor(idx);
      const frac = idx - i0;
      const db = floatFreqBuf[i0] * (1 - frac) + floatFreqBuf[i0 + 1] * frac;
      if (!Number.isFinite(db)) return 0;
      return Math.max(0, db - floorDb);
    }

    // Harmonic Sum minus inharmonic half-step valleys (Subharmonic-to-Harmonic Ratio)
    function harmonicScore(freq) {
      if (freq < 65 || freq > 1100) return 0;
      const m1 = magAt(freq);
      const m2 = magAt(freq * 2);
      const m3 = magAt(freq * 3);
      const m4 = magAt(freq * 4);
      const m5 = magAt(freq * 5);

      // Reject phantom octave-down subharmonics where both odd harmonics (f and 3f) are empty
      if (m1 < 2.5 && m3 < 2.5) return 0;

      const peakSum = 1.0 * m1 + 0.85 * m2 + 0.65 * m3 + 0.45 * m4 + 0.30 * m5;
      const valleySum = 0.85 * magAt(freq * 1.5) + 0.65 * magAt(freq * 2.5) + 0.45 * magAt(freq * 3.5);
      const net = peakSum - 0.82 * valleySum;
      return Math.max(0, Math.min(1, net / 44));
    }

    // Scan vocal range (75-900 Hz) in 1/3-semitone steps to find top HPS candidates
    function topSpectralCandidates() {
      const peaks = [];
      let prevScore = 0;
      let currScore = 0;
      let currFreq = 75;
      const stepRatio = Math.pow(2, 1 / 36); // 1/3 semitone

      for (let f = 75; f <= 920; f *= stepRatio) {
        const nextScore = harmonicScore(f);
        if (currScore > 0.24 && currScore > prevScore && currScore >= nextScore) {
          peaks.push({ freq: currFreq, hScore: currScore });
        }
        prevScore = currScore;
        currScore = nextScore;
        currFreq = f;
      }
      peaks.sort((a, b) => b.hScore - a.hScore);
      return peaks.slice(0, 2);
    }

    return { harmonicScore, topSpectralCandidates };
  }

  function detectPitchHybrid(buffer, floatFreqBuf, sampleRate) {
    const n = buffer.length;

    // 1. DC removal & RMS
    let mean = 0;
    for (let i = 0; i < n; i++) mean += buffer[i];
    mean /= n;

    let sumSq = 0;
    for (let i = 0; i < n; i++) {
      const v = buffer[i] - mean;
      buffer[i] = v;
      sumSq += v * v;
    }
    const rms = Math.sqrt(sumSq / n);

    // 2. Adaptive noise floor soft gate
    const softGate = Math.max(state.noiseGate * 0.55, state.noiseFloorRms * 1.18);
    const hardGate = Math.max(state.noiseGate, state.noiseFloorRms * 1.45);
    if (rms < softGate) {
      // Quiet ambient frame: gently adapt room noise floor
      state.noiseFloorRms = Math.max(0.0004, Math.min(0.025, state.noiseFloorRms * 0.94 + rms * 0.06));
      state.prevTrackedAge++;
      return { freq: -1, confidence: 0, rms };
    }

    // 3. YIN difference & CMNDF over vocal range (65 Hz - 1100 Hz)
    const half = Math.floor(n / 2);
    const minLag = Math.max(2, Math.floor(sampleRate / 1100));
    const maxLag = Math.min(half - 2, Math.ceil(sampleRate / 65));
    const winSize = Math.min(half, 1400);
    const yin = new Float32Array(maxLag + 1);

    for (let tau = 1; tau <= maxLag; tau++) {
      let sum = 0;
      for (let i = 0; i < winSize; i++) {
        const delta = buffer[i] - buffer[i + tau];
        sum += delta * delta;
      }
      yin[tau] = sum;
    }

    yin[0] = 1;
    let runningSum = 0;
    for (let tau = 1; tau <= maxLag; tau++) {
      runningSum += yin[tau];
      yin[tau] = runningSum === 0 ? 1 : (yin[tau] * tau) / runningSum;
    }

    // 4. Collect multi-candidate YIN local minima (top 6 dips < 0.42)
    const candidates = [];
    for (let tau = minLag + 1; tau < maxLag; tau++) {
      const v = yin[tau];
      if (v < 0.42 && v <= yin[tau - 1] && v < yin[tau + 1]) {
        const s0 = yin[tau - 1];
        const s1 = v;
        const s2 = yin[tau + 1];
        const denom = 2 * (2 * s1 - s2 - s0);
        const betterTau = Math.abs(denom) > 1e-9 ? tau + (s2 - s0) / denom : tau;
        const f = sampleRate / betterTau;
        if (f >= 65 && f <= 1100) {
          candidates.push({ freq: f, periodicity: Math.max(0, 1 - s1), hScore: 0 });
        }
      }
    }
    candidates.sort((a, b) => b.periodicity - a.periodicity);
    const pool = candidates.slice(0, 6);

    // 5. Evaluate Harmonic Sum Spectrum & add top spectral peaks (handles missing fundamental!)
    const spec = buildSpectralEvaluator(floatFreqBuf, sampleRate);
    if (spec) {
      pool.forEach((c) => {
        c.hScore = spec.harmonicScore(c.freq);
      });
      const specPeaks = spec.topSpectralCandidates();
      specPeaks.forEach((sp) => {
        const dup = pool.some((c) => Math.abs(c.freq - sp.freq) / sp.freq < 0.03);
        if (!dup) {
          const tau = Math.round(sampleRate / sp.freq);
          const periodicity = (tau >= minLag && tau <= maxLag) ? Math.max(0, 1 - yin[tau]) : 0.4;
          pool.push({ freq: sp.freq, periodicity, hScore: sp.hScore });
        }
      });
    }

    if (pool.length === 0) {
      state.noiseFloorRms = Math.max(0.0004, Math.min(0.025, state.noiseFloorRms * 0.96 + rms * 0.04));
      state.prevTrackedAge++;
      return { freq: -1, confidence: 0, rms };
    }

    // 6. Score candidates with pYIN-style temporal continuity
    const hasPrev = state.prevTrackedMidi !== null && state.prevTrackedAge <= 10;
    let best = null;
    let bestScore = -1;

    for (let i = 0; i < pool.length; i++) {
      const c = pool[i];
      const hWeight = spec ? 0.38 : 0.0;
      const pWeight = spec ? 0.50 : 0.88;
      let score = pWeight * c.periodicity + hWeight * c.hScore;

      if (hasPrev) {
        const dist = Math.abs(freqToMidiFloat(c.freq) - state.prevTrackedMidi);
        if (dist <= 1.6) score += 0.22;        // natural vibrato / sustained note
        else if (dist <= 4.0) score += 0.08;   // melodic step
        else if (Math.abs(dist - 12) <= 1.3) score -= 0.20; // penalize sudden octave jump
      }

      if (score > bestScore) {
        bestScore = score;
        best = c;
      }
    }

    const combinedConf = Math.max(0, Math.min(1, spec ? (0.6 * best.periodicity + 0.4 * best.hScore) : best.periodicity));

    // Harmonicity-aware soft gate: whisper-quiet hums pass only if clearly harmonic & periodic
    if (rms < hardGate) {
      const strongHarmonic = best.periodicity > 0.66 && (!spec || best.hScore > 0.24);
      if (!strongHarmonic) {
        state.noiseFloorRms = Math.max(0.0004, Math.min(0.025, state.noiseFloorRms * 0.96 + rms * 0.04));
        state.prevTrackedAge++;
        return { freq: -1, confidence: 0, rms };
      }
    }

    if (combinedConf < 0.48) {
      state.prevTrackedAge++;
      return { freq: -1, confidence: combinedConf, rms };
    }

    // 7. Octave-jump hysteresis: require 3 consecutive frames before committing an exact octave leap
    const candMidi = freqToMidiFloat(best.freq);
    if (hasPrev && Math.abs(Math.abs(candMidi - state.prevTrackedMidi) - 12) <= 1.3) {
      if (state.pendingOctaveMidi !== null && Math.abs(candMidi - state.pendingOctaveMidi) < 1.5) {
        state.pendingOctaveFrames++;
      } else {
        state.pendingOctaveMidi = candMidi;
        state.pendingOctaveFrames = 1;
      }
      if (state.pendingOctaveFrames < 3) {
        // Hold previous octave smoothly while verifying
        const heldFreq = midiToFreq(state.prevTrackedMidi);
        state.prevTrackedAge++;
        return { freq: heldFreq, confidence: combinedConf, rms };
      }
    } else {
      state.pendingOctaveFrames = 0;
      state.pendingOctaveMidi = null;
    }

    state.prevTrackedMidi = candMidi;
    state.prevTrackedAge = 0;
    return { freq: best.freq, confidence: combinedConf, rms };
  }

  // =========================================================================
  // Neural AI Pitch Engine (CREPE via TensorFlow.js, loaded on-demand)
  // =========================================================================
  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error(`Failed to load ${src}`));
      document.head.appendChild(s);
    });
  }

  async function ensureNeuralCrepeLoaded() {
    if (state.neural.status === 'ready' && state.neural.model) return true;
    if (state.neural.status === 'loading') return false;

    state.neural.status = 'loading';
    showBanner('Loading Neural AI pitch model (CREPE ~2 MB)… Using Hybrid DSP until ready.');

    try {
      if (typeof window.tf === 'undefined') {
        await loadScriptOnce('https://cdn.jsdelivr.net/npm/@tensorflow/tfjs@4.22.0/dist/tf.min.js');
      }
      const modelUrl = 'https://cdn.jsdelivr.net/gh/ml5js/ml5-data-and-models/models/pitch-detection/crepe/model.json';
      const model = await window.tf.loadLayersModel(modelUrl);
      // Warm up with a zero tensor
      window.tf.tidy(() => {
        const zero = window.tf.zeros([1, 1024]);
        model.predict(zero);
      });
      state.neural.model = model;
      state.neural.status = 'ready';
      hideBanner();
      return true;
    } catch (err) {
      state.neural.status = 'error';
      state.pitchEngine = 'hybrid';
      if (el.selectPitchEngine) el.selectPitchEngine.value = 'hybrid';
      showBanner('Could not load Neural AI model (check internet connection). Staying on Hybrid DSP.');
      return false;
    }
  }

  function detectPitchNeural(buffer, sampleRate) {
    const n = buffer.length;
    let sumSq = 0;
    for (let i = 0; i < n; i++) sumSq += buffer[i] * buffer[i];
    const rms = Math.sqrt(sumSq / n);

    const softGate = Math.max(state.noiseGate * 0.55, state.noiseFloorRms * 1.18);
    if (rms < softGate) {
      state.noiseFloorRms = Math.max(0.0004, Math.min(0.025, state.noiseFloorRms * 0.94 + rms * 0.06));
      state.neural.lastFreq = -1;
      state.neural.lastConf = 0;
      return { freq: -1, confidence: 0, rms };
    }

    // Throttle TF.js inference to ~18 Hz so UI & canvas stay silky 60 fps
    const now = performance.now();
    if (now - state.neural.lastInferMs < 55) {
      return { freq: state.neural.lastFreq, confidence: state.neural.lastConf, rms };
    }
    state.neural.lastInferMs = now;

    // Resample most recent audio to 1024 samples @ 16 kHz for CREPE
    const targetLen = 1024;
    const ratio = sampleRate / 16000;
    const srcSpan = Math.min(n - 1, Math.floor(targetLen * ratio));
    const startIdx = Math.max(0, n - 1 - srcSpan);
    const frame = new Float32Array(targetLen);

    let fMean = 0;
    for (let i = 0; i < targetLen; i++) {
      const pos = startIdx + i * ratio;
      const idx = Math.floor(pos);
      const frac = pos - idx;
      const s = idx + 1 < n ? buffer[idx] * (1 - frac) + buffer[idx + 1] * frac : buffer[n - 1];
      frame[i] = s;
      fMean += s;
    }
    fMean /= targetLen;

    let fVar = 0;
    for (let i = 0; i < targetLen; i++) {
      frame[i] -= fMean;
      fVar += frame[i] * frame[i];
    }
    const fStd = Math.sqrt(fVar / targetLen);
    if (fStd > 1e-6) {
      for (let i = 0; i < targetLen; i++) frame[i] /= fStd;
    }

    const activations = window.tf.tidy(() => {
      const input = window.tf.tensor2d(frame, [1, targetLen]);
      const output = state.neural.model.predict(input);
      return output.dataSync();
    });

    // Find peak bin in 360-bin CREPE output + local 9-bin weighted average
    let maxIdx = 0;
    let maxVal = -1;
    for (let i = 0; i < activations.length; i++) {
      if (activations[i] > maxVal) {
        maxVal = activations[i];
        maxIdx = i;
      }
    }

    if (maxVal < 0.45) {
      state.neural.lastFreq = -1;
      state.neural.lastConf = maxVal;
      return { freq: -1, confidence: maxVal, rms };
    }

    const lo = Math.max(0, maxIdx - 4);
    const hi = Math.min(activations.length - 1, maxIdx + 4);
    let weightedSum = 0;
    let weightTotal = 0;
    for (let i = lo; i <= hi; i++) {
      const cent = 1997.3794084376191 + i * 20;
      weightedSum += activations[i] * cent;
      weightTotal += activations[i];
    }
    const avgCent = weightTotal > 0 ? weightedSum / weightTotal : (1997.3794084376191 + maxIdx * 20);
    const freq = 10 * Math.pow(2, avgCent / 1200);

    if (freq < 65 || freq > 1200) {
      state.neural.lastFreq = -1;
      state.neural.lastConf = 0;
      return { freq: -1, confidence: 0, rms };
    }

    state.neural.lastFreq = freq;
    state.neural.lastConf = maxVal;
    return { freq, confidence: maxVal, rms };
  }

  // =========================================================================
  // Krumhansl-Schmuckler Key Estimation
  // =========================================================================
  function pearsonCorrelation(x, y) {
    let sumX = 0, sumY = 0;
    for (let i = 0; i < 12; i++) {
      sumX += x[i];
      sumY += y[i];
    }
    const meanX = sumX / 12;
    const meanY = sumY / 12;
    let num = 0, denX = 0, denY = 0;
    for (let i = 0; i < 12; i++) {
      const dx = x[i] - meanX;
      const dy = y[i] - meanY;
      num += dx * dy;
      denX += dx * dx;
      denY += dy * dy;
    }
    const denom = Math.sqrt(denX * denY);
    return denom > 1e-9 ? num / denom : 0;
  }

  function estimateMusicalKey() {
    if (state.totalWeight < 12) {
      state.detectedKey = null;
      state.topKeys = [];
      return;
    }

    const candidates = [];
    for (let root = 0; root < 12; root++) {
      const rotated = new Float64Array(12);
      for (let i = 0; i < 12; i++) {
        rotated[i] = state.chromaWeights[(root + i) % 12];
      }
      candidates.push({ root, mode: 'Major', score: pearsonCorrelation(rotated, MAJOR_PROFILE) });
      candidates.push({ root, mode: 'Minor', score: pearsonCorrelation(rotated, MINOR_PROFILE) });
    }

    candidates.sort((a, b) => b.score - a.score);
    const best = candidates[0];
    const second = candidates[1];

    const corrComp = Math.max(0, Math.min(1, (best.score + 0.1) / 1.0));
    const marginComp = Math.max(0, Math.min(1, (best.score - second.score) * 3.5));
    const sampleFactor = Math.min(1, state.totalWeight / 60);
    const confidence = Math.round((0.55 * corrComp + 0.45 * marginComp) * sampleFactor * 100);

    const intervals = best.mode === 'Major' ? MAJOR_INTERVALS : MINOR_INTERVALS;
    const scaleSet = new Set(intervals.map(iv => (best.root + iv) % 12));

    state.detectedKey = {
      root: best.root,
      mode: best.mode,
      score: best.score,
      confidence: Math.max(15, Math.min(99, confidence)),
      scaleSet
    };
    state.topKeys = candidates.slice(0, 3);
  }

  // =========================================================================
  // Game Engine: Pitch Target & Melody Match
  // =========================================================================
  function getActiveTargetMidi() {
    if (state.appMode === 'studio') return null;
    if (state.appMode === 'melody' && state.game.melodyCompleted) return null;
    return state.game.targetMidi;
  }

  function pickNextRandomTarget() {
    const pool = VOCAL_RANGES[el.selectVocalRange.value] || VOCAL_RANGES.mid;
    const choices = pool.filter(m => m !== state.game.targetMidi);
    state.game.targetMidi = choices[Math.floor(Math.random() * choices.length)];
    state.game.lockProgress = 0;
    state.game.accuracySum = 0;
    state.game.accuracyCount = 0;
    updateArenaUI();
    updatePianoLabelsAndHighlights();
  }

  function loadMelodyGame(melodyKey) {
    state.game.melodyKey = melodyKey;
    state.game.melodyStep = 0;
    state.game.melodyCompleted = false;
    state.game.score = 0;
    state.game.streak = 0;
    state.game.lockProgress = 0;
    state.game.accuracySum = 0;
    state.game.accuracyCount = 0;
    const mel = MELODIES[melodyKey] || MELODIES.ode;
    state.game.targetMidi = mel.notes[0].midi;
    el.arenaFeedback.className = 'arena-feedback';
    el.arenaFeedback.textContent = `Hum the notes of ${mel.name} in order!`;
    renderMelodyChips();
    updateArenaUI();
    updatePianoLabelsAndHighlights();
  }

  function restartGame() {
    state.game.score = 0;
    state.game.streak = 0;
    state.game.lockProgress = 0;
    state.game.hitCooldown = 0;
    el.arenaFeedback.className = 'arena-feedback';

    if (state.appMode === 'target') {
      pickNextRandomTarget();
      el.arenaFeedback.textContent = 'Match the target pitch and hold until the ring fills!';
    } else if (state.appMode === 'melody') {
      loadMelodyGame(el.selectGameMelody.value);
    }
    updateArenaUI();
  }

  function renderMelodyChips() {
    if (state.appMode !== 'melody') {
      el.melodyProgressTrack.classList.add('hidden');
      return;
    }
    el.melodyProgressTrack.classList.remove('hidden');
    const mel = MELODIES[state.game.melodyKey] || MELODIES.ode;
    el.melodyProgressTrack.innerHTML = mel.notes.map((n, idx) => {
      let cls = 'melody-step-chip';
      if (idx < state.game.melodyStep || state.game.melodyCompleted) cls += ' done';
      else if (idx === state.game.melodyStep) cls += ' current';
      return `<span class="${cls}">${midiToLabel(n.midi).full}</span>`;
    }).join('');
  }

  function spawnCelebrationParticles(color) {
    const rect = el.canvasContour.getBoundingClientRect();
    const cx = rect.width * 0.72;
    const cy = rect.height * 0.45;
    for (let i = 0; i < 24; i++) {
      const angle = (Math.PI * 2 * i) / 24 + (Math.random() - 0.5) * 0.3;
      const speed = 1.6 + Math.random() * 3.4;
      state.particles.push({
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 0.8,
        life: 1,
        size: 2.5 + Math.random() * 3,
        color
      });
    }
  }

  function processGameFrame(midiFloat, isVoiced) {
    if (state.appMode === 'studio') return;
    if (state.appMode === 'melody' && state.game.melodyCompleted) return;

    if (state.game.hitCooldown > 0) {
      state.game.hitCooldown--;
      return;
    }

    const target = state.game.targetMidi;
    const g = state.game;

    if (!isVoiced) {
      g.lockProgress = Math.max(0, g.lockProgress - 0.025);
      updateRingUI();
      return;
    }

    const diffCents = (midiFloat - target) * 100;
    const absCents = Math.abs(diffCents);

    // Within ±28 cents locks on; tighter tuning locks faster
    if (absCents <= 28) {
      const speed = absCents <= 12 ? 0.055 : 0.036;
      g.lockProgress = Math.min(1, g.lockProgress + speed);
      g.accuracySum += absCents;
      g.accuracyCount++;

      el.targetRingProgress.classList.add('locking');
      el.arenaFeedback.className = 'arena-feedback perfect';
      el.arenaFeedback.textContent = absCents <= 12 ? 'Dead on! Hold steady…' : 'Locked on! Keep holding…';

      if (g.lockProgress >= 1) {
        const avgErr = g.accuracyCount > 0 ? g.accuracySum / g.accuracyCount : 15;
        const isPerfect = avgErr <= 13;
        g.streak++;
        const mult = Math.min(4, 1 + Math.floor(g.streak / 3));
        const pts = (isPerfect ? 150 : 100) * mult;
        g.score += pts;

        if (g.score > g.bestScore) {
          g.bestScore = g.score;
          localStorage.setItem('humStudioBestScore', String(g.bestScore));
        }

        // Pop combo pill
        el.gameComboPill.classList.remove('pop');
        void el.gameComboPill.offsetWidth;
        el.gameComboPill.classList.add('pop');

        const colors = getThemeColors();
        spawnCelebrationParticles(isPerfect ? colors.success : colors.accent);

        if (state.appMode === 'target') {
          playSuccessChime(false);
          el.arenaFeedback.className = 'arena-feedback perfect';
          el.arenaFeedback.textContent = `${isPerfect ? 'PERFECT' : 'GREAT'}! +${pts} pts (${g.streak} streak)`;
          g.hitCooldown = 18;
          pickNextRandomTarget();
        } else if (state.appMode === 'melody') {
          const mel = MELODIES[g.melodyKey] || MELODIES.ode;
          g.melodyStep++;
          if (g.melodyStep >= mel.notes.length) {
            g.melodyCompleted = true;
            g.lockProgress = 1;
            playSuccessChime(true);
            spawnCelebrationParticles(colors.success);
            el.arenaPrompt.textContent = `${mel.name} Complete!`;
            el.arenaFeedback.className = 'arena-feedback perfect';
            el.arenaFeedback.textContent = `Finished with ${g.score} pts! Hit Restart or pick another melody.`;
            renderMelodyChips();
            updateArenaUI();
            updatePianoLabelsAndHighlights();
            return;
          } else {
            playSuccessChime(false);
            g.targetMidi = mel.notes[g.melodyStep].midi;
            g.lockProgress = 0;
            g.accuracySum = 0;
            g.accuracyCount = 0;
            g.hitCooldown = 14;
            el.arenaFeedback.className = 'arena-feedback perfect';
            el.arenaFeedback.textContent = `${isPerfect ? 'PERFECT' : 'NICE'}! +${pts} pts → Next: ${midiToLabel(g.targetMidi).full}`;
            renderMelodyChips();
          }
        }
        updateArenaUI();
        updateSessionStatsUI();
        updatePianoLabelsAndHighlights();
      }
    } else {
      g.lockProgress = Math.max(0, g.lockProgress - 0.02);
      el.targetRingProgress.classList.remove('locking');
      el.arenaFeedback.className = 'arena-feedback hint';
      if (diffCents < -28) {
        el.arenaFeedback.textContent = `Too low (${Math.round(diffCents / 100)} st) — hum higher ↑`;
      } else {
        el.arenaFeedback.textContent = `Too high (+${Math.round(diffCents / 100)} st) — hum lower ↓`;
      }
    }

    updateRingUI();
  }

  function updateRingUI() {
    const offset = RING_CIRCUMFERENCE * (1 - state.game.lockProgress);
    el.targetRingProgress.style.strokeDashoffset = offset.toFixed(2);
  }

  function updateArenaUI() {
    const g = state.game;
    const lbl = midiToLabel(g.targetMidi);
    const mult = Math.min(4, 1 + Math.floor(g.streak / 3));

    el.gameScore.textContent = String(g.score);
    el.gameBest.textContent = String(g.bestScore);
    el.gameComboPill.textContent = `x${mult}`;
    el.arenaTargetNote.textContent = g.melodyCompleted ? '★' : lbl.full;
    el.arenaTargetFreq.textContent = g.melodyCompleted ? 'DONE' : `${midiToFreq(g.targetMidi).toFixed(1)} Hz`;

    if (!g.melodyCompleted) {
      el.arenaPrompt.textContent = state.appMode === 'melody'
        ? `Step ${g.melodyStep + 1} / ${(MELODIES[g.melodyKey] || MELODIES.ode).notes.length}: Hum ${lbl.full}`
        : `Hum and hold ${lbl.full}`;
    }
    updateRingUI();
  }

  function setAppMode(mode) {
    state.appMode = mode;
    [
      { id: 'studio', btn: el.modeStudio },
      { id: 'target', btn: el.modeTarget },
      { id: 'melody', btn: el.modeMelody }
    ].forEach(({ id, btn }) => btn.setAttribute('aria-selected', String(id === mode)));

    const isGame = mode !== 'studio';
    el.panelStudioKey.classList.toggle('hidden', isGame);
    el.panelGameArena.classList.toggle('hidden', !isGame);

    if (mode === 'target') {
      el.arenaModeLabel.textContent = 'Pitch Target Challenge';
      el.selectVocalRange.classList.remove('hidden');
      el.selectGameMelody.classList.add('hidden');
      el.btnSkipTarget.classList.remove('hidden');
      el.melodyProgressTrack.classList.add('hidden');
      restartGame();
    } else if (mode === 'melody') {
      el.arenaModeLabel.textContent = 'Melody Match';
      el.selectVocalRange.classList.add('hidden');
      el.selectGameMelody.classList.remove('hidden');
      el.btnSkipTarget.classList.add('hidden');
      loadMelodyGame(el.selectGameMelody.value);
    }

    updatePianoLabelsAndHighlights();
    drawAllCanvases();
  }

  // =========================================================================
  // Piano Keyboard & Chroma UI
  // =========================================================================
  const keyElements = new Map();

  function buildPiano() {
    el.pianoKeyboard.innerHTML = '';
    keyElements.clear();

    const isBlack = (pc) => [1, 3, 6, 8, 10].includes(pc);
    const whiteMidis = [];
    for (let m = PIANO_START_MIDI; m <= PIANO_END_MIDI; m++) {
      if (!isBlack(m % 12)) whiteMidis.push(m);
    }

    const whiteWidthPct = 100 / whiteMidis.length;

    whiteMidis.forEach((midi) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'white-key';
      btn.dataset.midi = String(midi);
      const lbl = midiToLabel(midi);
      btn.setAttribute('aria-label', `Play ${lbl.full}`);
      btn.innerHTML = `<span class="key-label">${midi % 12 === 0 ? lbl.full : lbl.name}</span>`;
      btn.addEventListener('pointerdown', () => playReferenceTone(midi));
      el.pianoKeyboard.appendChild(btn);
      keyElements.set(midi, btn);
    });

    let whiteIndex = 0;
    for (let m = PIANO_START_MIDI; m <= PIANO_END_MIDI; m++) {
      if (!isBlack(m % 12)) {
        whiteIndex++;
      } else {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'black-key';
        btn.dataset.midi = String(m);
        const blackWidthPct = whiteWidthPct * 0.64;
        btn.style.width = `${blackWidthPct}%`;
        btn.style.left = `${whiteIndex * whiteWidthPct - blackWidthPct / 2}%`;
        const lbl = midiToLabel(m);
        btn.setAttribute('aria-label', `Play ${lbl.full}`);
        btn.innerHTML = `<span class="key-label">${lbl.name}</span>`;
        btn.addEventListener('pointerdown', () => playReferenceTone(m));
        el.pianoKeyboard.appendChild(btn);
        keyElements.set(m, btn);
      }
    }
  }

  function updatePianoLabelsAndHighlights() {
    const scaleSet = state.detectedKey ? state.detectedKey.scaleSet : null;
    const tonic = state.detectedKey ? state.detectedKey.root : null;
    const targetMidi = getActiveTargetMidi();
    const isInTune = state.activeMidi !== null && Math.abs(state.activeCents) <= 12;

    keyElements.forEach((btn, midi) => {
      const pc = midi % 12;
      const lbl = midiToLabel(midi);
      const span = btn.querySelector('.key-label');
      if (span) {
        span.textContent = (!btn.classList.contains('black-key') && pc === 0) ? lbl.full : lbl.name;
      }
      const isActive = state.activeMidi === midi;
      btn.classList.toggle('active', isActive);
      btn.classList.toggle('in-tune-hit', isActive && isInTune);
      btn.classList.toggle('target-key', targetMidi === midi && !isActive);
      btn.classList.toggle('in-scale', Boolean(scaleSet && scaleSet.has(pc)));
      btn.classList.toggle('is-tonic', tonic !== null && pc === tonic);
    });
  }

  function buildChromaBars() {
    el.chromaBars.innerHTML = '';
    for (let pc = 0; pc < 12; pc++) {
      const col = document.createElement('div');
      col.className = 'chroma-col';
      col.innerHTML = `
        <div class="chroma-track">
          <div id="chroma-bar-${pc}" class="chroma-fill" style="height: 0%"></div>
        </div>
        <span id="chroma-lbl-${pc}" class="chroma-lbl">${noteName(pc)}</span>
      `;
      el.chromaBars.appendChild(col);
    }
  }

  function updateChromaUI() {
    let maxW = 0;
    for (let i = 0; i < 12; i++) {
      if (state.chromaWeights[i] > maxW) maxW = state.chromaWeights[i];
    }
    const scaleSet = state.detectedKey ? state.detectedKey.scaleSet : null;

    for (let pc = 0; pc < 12; pc++) {
      const bar = document.getElementById(`chroma-bar-${pc}`);
      const lbl = document.getElementById(`chroma-lbl-${pc}`);
      if (!bar || !lbl) continue;

      const pct = maxW > 0 ? Math.round((state.chromaWeights[pc] / maxW) * 100) : 0;
      bar.style.height = `${pct}%`;
      bar.style.opacity = scaleSet && !scaleSet.has(pc) ? '0.32' : '1';
      lbl.textContent = noteName(pc);
      lbl.classList.toggle('tonic', Boolean(state.detectedKey && state.detectedKey.root === pc));
    }
  }

  function renderNoteHistory() {
    if (state.noteHistory.length === 0) {
      el.noteHistory.innerHTML = '<span style="font-size: 0.78rem; color: var(--ink-muted);">Sustained notes appear here in order.</span>';
      return;
    }
    el.noteHistory.innerHTML = state.noteHistory.map((midi, idx) => {
      const lbl = midiToLabel(midi);
      const cls = idx === state.noteHistory.length - 1 ? 'note-chip latest' : 'note-chip';
      return `<span class="${cls}">${lbl.full}</span>`;
    }).join('');
  }

  function updateSessionStatsUI() {
    el.statHighscore.textContent = String(state.game.bestScore);
    if (state.sessionMinMidi !== null && state.sessionMaxMidi !== null) {
      el.statRange.textContent = `${midiToLabel(state.sessionMinMidi).full} – ${midiToLabel(state.sessionMaxMidi).full}`;
    } else {
      el.statRange.textContent = '--';
    }
    if (state.voicedFrames > 15) {
      const pct = Math.round((state.inTuneFrames / state.voicedFrames) * 100);
      el.statAccuracy.textContent = `${pct}%`;
    } else {
      el.statAccuracy.textContent = '--';
    }
  }

  function updateKeyUI() {
    if (!state.detectedKey) {
      el.detectedKey.textContent = state.audioMode === 'idle' ? 'Waiting for hum…' : 'Listening…';
      el.detectedScaleNotes.textContent = 'Sustain a few notes to identify your key & scale';
      el.keyConfidence.textContent = '--';
      el.keySampleCount.textContent = state.totalWeight > 0
        ? `Analyzing (${Math.min(100, Math.round((state.totalWeight / 12) * 100))}%)`
        : 'Hum to detect';
      el.candidateKeys.innerHTML = '<div style="font-size: 0.78rem; color: var(--ink-muted);">Top 3 candidate keys update live as you hum.</div>';
      return;
    }

    const dk = state.detectedKey;
    const rootName = noteName(dk.root);
    const intervals = dk.mode === 'Major' ? MAJOR_INTERVALS : MINOR_INTERVALS;
    const scaleList = intervals.map(iv => noteName((dk.root + iv) % 12)).join(' · ');

    el.detectedKey.textContent = `${rootName} ${dk.mode}`;
    el.detectedScaleNotes.textContent = `Scale: ${scaleList}`;
    el.keyConfidence.textContent = `${dk.confidence}%`;
    el.keySampleCount.textContent = `${state.noteHistory.length} notes tracked`;

    el.candidateKeys.innerHTML = state.topKeys.map((k, idx) => {
      const pct = Math.max(0, Math.min(100, Math.round(((k.score + 1) / 2) * 100)));
      const label = `${noteName(k.root)} ${k.mode}`;
      return `
        <div class="candidate-item ${idx === 0 ? 'top' : ''}">
          <div class="candidate-top-row">
            <span>${label}</span>
            <span class="mono tabular-nums" style="color: var(--ink-muted);">${pct}%</span>
          </div>
          <div class="candidate-bar">
            <div class="candidate-bar-fill" style="width: ${pct}%; opacity: ${idx === 0 ? 1 : 0.45}"></div>
          </div>
        </div>
      `;
    }).join('');
  }

  function updatePitchUI() {
    const targetAngle = state.activeMidi !== null
      ? (Math.max(-50, Math.min(50, state.activeCents)) / 50) * 82
      : 0;

    // Smooth spring-damped needle motion
    state.displayNeedleAngle += (targetAngle - state.displayNeedleAngle) * 0.32;
    el.tunerNeedleGroup.setAttribute('transform', `rotate(${state.displayNeedleAngle.toFixed(1)} 120 114)`);

    if (state.activeMidi === null || state.activeFreq <= 0) {
      el.detectedNote.textContent = '--';
      el.detectedNote.classList.remove('in-tune');
      el.detectedOctave.textContent = '';
      el.detectedFreq.textContent = '0.0 Hz';
      el.detectedCentsText.textContent = '0¢';
      el.tuningStatus.textContent = state.audioMode === 'idle' ? 'Ready' : 'Listening';
      el.tuningStatus.className = 'tuning-badge';
      el.tunerNeedleLine.setAttribute('stroke', 'var(--accent)');
      el.tunerNeedleTip.setAttribute('fill', 'var(--accent)');
      el.spectrumPeakLabel.textContent = 'f0: --';
      return;
    }

    const lbl = midiToLabel(state.activeMidi);
    el.detectedNote.textContent = lbl.name;
    el.detectedOctave.textContent = String(lbl.octave);
    el.detectedFreq.textContent = `${state.activeFreq.toFixed(1)} Hz`;

    const sign = state.activeCents > 0 ? '+' : '';
    el.detectedCentsText.textContent = `${sign}${state.activeCents}¢`;

    const inTune = Math.abs(state.activeCents) <= 10;
    el.detectedNote.classList.toggle('in-tune', inTune);

    if (inTune) {
      el.tuningStatus.textContent = 'Locked In Tune';
      el.tuningStatus.className = 'tuning-badge locked';
      el.tunerNeedleLine.setAttribute('stroke', 'var(--success)');
      el.tunerNeedleTip.setAttribute('fill', 'var(--success)');
    } else if (state.activeCents < 0) {
      el.tuningStatus.textContent = 'Flat ↓';
      el.tuningStatus.className = 'tuning-badge off';
      el.tunerNeedleLine.setAttribute('stroke', 'var(--warning)');
      el.tunerNeedleTip.setAttribute('fill', 'var(--warning)');
    } else {
      el.tuningStatus.textContent = 'Sharp ↑';
      el.tuningStatus.className = 'tuning-badge off';
      el.tunerNeedleLine.setAttribute('stroke', 'var(--warning)');
      el.tunerNeedleTip.setAttribute('fill', 'var(--warning)');
    }

    el.spectrumPeakLabel.textContent = `f0: ${state.activeFreq.toFixed(1)} Hz (${lbl.full})`;
  }

  // =========================================================================
  // Canvas Visualizations (Pitch Contour + Particles + Spectrum)
  // =========================================================================
  function sizeCanvas(canvas) {
    const rect = canvas.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const dpr = window.devicePixelRatio || 1;
    const w = Math.round(rect.width * dpr);
    const h = Math.round(rect.height * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, width: rect.width, height: rect.height };
  }

  function drawContour() {
    const info = sizeCanvas(el.canvasContour);
    if (!info) return;
    const { ctx, width, height } = info;
    const colors = getThemeColors();

    ctx.clearRect(0, 0, width, height);

    const minMidi = 40; // E2
    const maxMidi = 79; // G5
    const midiSpan = maxMidi - minMidi;
    const padLeft = 38;
    const padRight = 12;
    const padTop = 12;
    const padBottom = 14;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const midiToY = (m) => padTop + plotH * (1 - (m - minMidi) / midiSpan);

    // Reference octave grid lines
    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';

    [48, 55, 60, 67, 72].forEach((m) => {
      const y = midiToY(m);
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = m % 12 === 0 ? 1 : 0.6;
      ctx.beginPath();
      ctx.moveTo(padLeft, y);
      ctx.lineTo(width - padRight, y);
      ctx.stroke();

      ctx.fillStyle = colors.muted;
      ctx.fillText(midiToLabel(m).full, padLeft - 7, y);
    });

    // Subtle scale lanes in Studio mode
    if (state.appMode === 'studio' && state.detectedKey) {
      ctx.fillStyle = colors.accent;
      ctx.globalAlpha = 0.055;
      for (let m = minMidi; m <= maxMidi; m++) {
        if (state.detectedKey.scaleSet.has(m % 12)) {
          const y = midiToY(m);
          const bandH = plotH / midiSpan;
          ctx.fillRect(padLeft, y - bandH / 2, plotW, bandH);
        }
      }
      ctx.globalAlpha = 1;
    }

    // Target Pitch Band in Game modes
    const targetMidi = getActiveTargetMidi();
    if (targetMidi !== null && targetMidi >= minMidi && targetMidi <= maxMidi) {
      const ty = midiToY(targetMidi);
      const bandH = Math.max(12, (plotH / midiSpan) * 1.1);
      ctx.fillStyle = colors.target;
      ctx.globalAlpha = 0.16;
      ctx.fillRect(padLeft, ty - bandH / 2, plotW, bandH);
      ctx.globalAlpha = 0.85;
      ctx.strokeStyle = colors.target;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(padLeft, ty);
      ctx.lineTo(width - padRight, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.globalAlpha = 1;

      ctx.fillStyle = colors.target;
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`TARGET ${midiToLabel(targetMidi).full}`, width - padRight - 4, ty - bandH / 2 - 7);
    }

    // Accuracy-colored contour trail
    const pts = state.contourHistory;
    if (pts.length > 1) {
      const maxPts = 200;
      ctx.lineWidth = 2.8;
      ctx.lineJoin = 'round';
      ctx.lineCap = 'round';

      for (let i = 1; i < pts.length; i++) {
        const prev = pts[i - 1];
        const curr = pts[i];
        if (!prev.active || !curr.active) continue;
        if (curr.midiFloat < minMidi || curr.midiFloat > maxMidi) continue;
        if (Math.abs(curr.midiFloat - prev.midiFloat) > 7) continue; // break on big leaps

        const x0 = padLeft + ((i - 1) / (maxPts - 1)) * plotW;
        const y0 = midiToY(prev.midiFloat);
        const x1 = padLeft + (i / (maxPts - 1)) * plotW;
        const y1 = midiToY(curr.midiFloat);

        const ageAlpha = 0.2 + 0.8 * (i / pts.length);
        ctx.globalAlpha = ageAlpha;
        ctx.strokeStyle = Math.abs(curr.cents) <= 12 ? colors.success : colors.accent;
        ctx.beginPath();
        ctx.moveTo(x0, y0);
        ctx.lineTo(x1, y1);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;

      // Live head dot
      const last = pts[pts.length - 1];
      if (last && last.active && last.midiFloat >= minMidi && last.midiFloat <= maxMidi) {
        const lx = padLeft + ((pts.length - 1) / (maxPts - 1)) * plotW;
        const ly = midiToY(last.midiFloat);
        const dotColor = Math.abs(last.cents) <= 12 ? colors.success : colors.accent;
        ctx.fillStyle = dotColor;
        ctx.beginPath();
        ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      ctx.fillStyle = colors.muted;
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Press Start Mic or Demo Hum to trace your pitch', padLeft + plotW / 2, height / 2);
    }

    // Render & update celebration particles
    if (state.particles.length > 0) {
      for (let i = state.particles.length - 1; i >= 0; i--) {
        const p = state.particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.08;
        p.life -= 0.032;
        if (p.life <= 0) {
          state.particles.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
  }

  function drawSpectrum() {
    const info = sizeCanvas(el.canvasSpectrum);
    if (!info) return;
    const { ctx, width, height } = info;
    const colors = getThemeColors();

    ctx.clearRect(0, 0, width, height);

    const padLeft = 10;
    const padRight = 10;
    const padTop = 14;
    const padBottom = 22;
    const plotW = width - padLeft - padRight;
    const plotH = height - padTop - padBottom;

    const minFreq = 60;
    const maxFreq = 2400;
    const logMin = Math.log10(minFreq);
    const logMax = Math.log10(maxFreq);
    const freqToX = (f) => padLeft + ((Math.log10(f) - logMin) / (logMax - logMin)) * plotW;

    ctx.font = '11px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';

    [100, 200, 440, 880, 1600].forEach((f) => {
      const x = freqToX(f);
      ctx.strokeStyle = colors.border;
      ctx.lineWidth = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, padTop);
      ctx.lineTo(x, padTop + plotH);
      ctx.stroke();

      ctx.fillStyle = colors.muted;
      ctx.fillText(f >= 1000 ? `${(f / 1000).toFixed(1)}k` : `${f}`, x, padTop + plotH + 5);
    });

    if (state.lastSpectrumData && state.audioCtx) {
      const data = state.lastSpectrumData;
      const binHz = state.audioCtx.sampleRate / (data.length * 2);
      const startBin = Math.max(1, Math.floor(minFreq / binHz));
      const endBin = Math.min(data.length - 1, Math.ceil(maxFreq / binHz));

      ctx.beginPath();
      ctx.moveTo(padLeft, padTop + plotH);
      for (let i = startBin; i <= endBin; i++) {
        const f = i * binHz;
        const x = freqToX(Math.max(minFreq, Math.min(maxFreq, f)));
        const norm = data[i] / 255;
        ctx.lineTo(x, padTop + plotH * (1 - norm));
      }
      ctx.lineTo(padLeft + plotW, padTop + plotH);
      ctx.closePath();

      ctx.fillStyle = colors.accent;
      ctx.globalAlpha = 0.2;
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.strokeStyle = colors.accent;
      ctx.lineWidth = 1.8;
      ctx.stroke();

      if (state.activeFreq >= minFreq && state.activeFreq <= maxFreq) {
        [1, 2, 3].forEach((mult) => {
          const hf = state.activeFreq * mult;
          if (hf > maxFreq) return;
          const hx = freqToX(hf);
          ctx.strokeStyle = mult === 1 ? colors.success : colors.muted;
          ctx.lineWidth = mult === 1 ? 2 : 1;
          ctx.setLineDash(mult === 1 ? [] : [3, 3]);
          ctx.beginPath();
          ctx.moveTo(hx, padTop);
          ctx.lineTo(hx, padTop + plotH);
          ctx.stroke();
          ctx.setLineDash([]);

          if (mult === 1) {
            ctx.fillStyle = colors.success;
            ctx.font = '600 11px "JetBrains Mono", monospace';
            ctx.textAlign = hx > width - 50 ? 'right' : 'left';
            ctx.fillText('f0', hx + (hx > width - 50 ? -5 : 5), padTop + 2);
          }
        });
      }
    } else {
      ctx.fillStyle = colors.muted;
      ctx.font = '12px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Live frequency spectrum activates when listening', padLeft + plotW / 2, padTop + plotH / 2);
    }
  }

  function drawAllCanvases() {
    drawContour();
    drawSpectrum();
  }

  // =========================================================================
  // Main Real-Time Analysis Loop
  // =========================================================================
  function analysisLoop() {
    if (state.audioMode === 'idle' || !state.pitchAnalyser) return;

    state.pitchAnalyser.getFloatTimeDomainData(state.timeBuf);
    if (state.spectrumAnalyser) {
      state.spectrumAnalyser.getByteFrequencyData(state.freqBuf);
      if (state.floatFreqBuf) {
        state.spectrumAnalyser.getFloatFrequencyData(state.floatFreqBuf);
      }
      state.lastSpectrumData = state.freqBuf;
    }

    const useNeural = state.pitchEngine === 'neural' && state.neural.status === 'ready' && state.neural.model;
    const { freq, confidence, rms } = useNeural
      ? detectPitchNeural(state.timeBuf, state.audioCtx.sampleRate)
      : detectPitchHybrid(state.timeBuf, state.floatFreqBuf, state.audioCtx.sampleRate);

    const levelPct = Math.min(100, Math.round(Math.min(1, rms * 14) * 100));
    el.inputLevelBar.style.width = `${levelPct}%`;
    el.inputLevelBar.style.backgroundColor = levelPct > 85 ? 'var(--warning)' : 'var(--accent)';

    if (freq > 0 && confidence > 0.45) {
      state.silenceFrames = 0;
      const midiFloat = freqToMidiFloat(freq);

      state.recentMidis.push(midiFloat);
      if (state.recentMidis.length > 5) state.recentMidis.shift();
      const sorted = [...state.recentMidis].sort((a, b) => a - b);
      const smoothMidiFloat = sorted[Math.floor(sorted.length / 2)];

      const nearestMidi = Math.round(smoothMidiFloat);
      const cents = Math.round((smoothMidiFloat - nearestMidi) * 100);
      const smoothFreq = midiToFreq(smoothMidiFloat);

      state.activeMidi = nearestMidi;
      state.activeMidiFloat = smoothMidiFloat;
      state.activeFreq = smoothFreq;
      state.activeCents = cents;

      // Session vocal range & accuracy tracking
      state.voicedFrames++;
      if (Math.abs(cents) <= 15) state.inTuneFrames++;
      if (state.sessionMinMidi === null || nearestMidi < state.sessionMinMidi) state.sessionMinMidi = nearestMidi;
      if (state.sessionMaxMidi === null || nearestMidi > state.sessionMaxMidi) state.sessionMaxMidi = nearestMidi;

      // Chroma accumulation
      const pc = ((nearestMidi % 12) + 12) % 12;
      const weight = confidence * Math.min(1.5, rms * 18 + 0.35);
      state.chromaWeights[pc] += weight;
      state.totalWeight += weight;

      if (state.candidateNoteMidi === nearestMidi) {
        state.candidateNoteFrames++;
        if (state.candidateNoteFrames === 7 && state.lastRecordedMidi !== nearestMidi) {
          state.lastRecordedMidi = nearestMidi;
          state.noteHistory.push(nearestMidi);
          if (state.noteHistory.length > 16) state.noteHistory.shift();
          renderNoteHistory();
        }
      } else {
        state.candidateNoteMidi = nearestMidi;
        state.candidateNoteFrames = 1;
      }

      state.contourHistory.push({ midiFloat: smoothMidiFloat, cents, active: true });
      estimateMusicalKey();
      updateKeyUI();
      updateChromaUI();
      updateSessionStatsUI();
      processGameFrame(smoothMidiFloat, true);
    } else {
      state.silenceFrames++;
      state.contourHistory.push({ midiFloat: 0, cents: 0, active: false });
      if (state.silenceFrames > 10) {
        state.activeMidi = null;
        state.activeFreq = 0;
        state.activeCents = 0;
        state.recentMidis = [];
        state.candidateNoteMidi = null;
        state.candidateNoteFrames = 0;
        state.lastRecordedMidi = null;
      }
      processGameFrame(0, false);
    }

    if (state.contourHistory.length > 200) {
      state.contourHistory.shift();
    }

    updatePitchUI();
    updatePianoLabelsAndHighlights();
    drawAllCanvases();

    state.rafId = requestAnimationFrame(analysisLoop);
  }

  // =========================================================================
  // Audio Sources: Microphone, Demo Hum, File Upload
  // =========================================================================
  function stopAllAudio() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
    if (state.demoTimer) {
      clearTimeout(state.demoTimer);
      state.demoTimer = null;
    }
    [state.demoOsc, state.demoHarmOsc, state.demoLfo].forEach((osc) => {
      if (osc) {
        try { osc.stop(); } catch (_) {}
        osc.disconnect();
      }
    });
    state.demoOsc = null;
    state.demoHarmOsc = null;
    state.demoLfo = null;
    if (state.demoGain) {
      state.demoGain.disconnect();
      state.demoGain = null;
    }
    if (state.fileSource) {
      state.fileSource.onended = null;
      try { state.fileSource.stop(); } catch (_) {}
      state.fileSource.disconnect();
      state.fileSource = null;
    }
    if (state.micSource) {
      try { state.micSource.disconnect(); } catch (_) {}
      state.micSource = null;
    }
    if (state.micNodes && state.micNodes.length) {
      state.micNodes.forEach((node) => {
        try { node.disconnect(); } catch (_) {}
      });
      state.micNodes = [];
    }
    state.micGainNode = null;
    state.pitchAnalyser = null;
    state.spectrumAnalyser = null;
    state.analyser = null;

    if (state.micStream) {
      state.micStream.getTracks().forEach((t) => t.stop());
      state.micStream = null;
    }

    state.audioMode = 'idle';
    state.activeMidi = null;
    state.activeFreq = 0;
    state.activeCents = 0;
    state.recentMidis = [];
    el.inputLevelBar.style.width = '0%';
    el.liveLed.className = 'led-dot';
    el.liveStatusText.textContent = 'Idle';

    el.btnMic.setAttribute('aria-pressed', 'false');
    el.btnMicLabel.textContent = 'Start Mic';
    el.btnDemo.setAttribute('aria-pressed', 'false');
    el.btnDemoLabel.textContent = 'Demo Hum';
    el.btnUploadLabel.textContent = 'Upload';

    updatePitchUI();
    updatePianoLabelsAndHighlights();
  }

  async function startMicrophone() {
    hideBanner();
    stopAllAudio();

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showBanner('Microphone access is unavailable in this browser context. Try opening over HTTPS in Chrome, Safari, or Firefox, or use Upload.');
      return;
    }

    try {
      const ctx = ensureAudioContext();
      let stream;
      try {
        // Keep autoGainControl ON so gentle hums are boosted, but turn off
        // noiseSuppression/echoCancellation which can suppress sustained humming.
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: false,
            noiseSuppression: false,
            autoGainControl: true
          }
        });
      } catch (_) {
        stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      }

      // Ensure AudioContext is actively running after the permission prompt resolves
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      state.micStream = stream;
      state.micSource = ctx.createMediaStreamSource(stream);

      // Studio vocal chain: High-pass (75 Hz) -> Preamp Boost -> Soft Compressor
      const highpass = ctx.createBiquadFilter();
      highpass.type = 'highpass';
      highpass.frequency.value = 75;
      highpass.Q.value = 0.7;

      const micGain = ctx.createGain();
      micGain.gain.value = state.micBoost;

      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.value = -26;
      compressor.knee.value = 20;
      compressor.ratio.value = 4;
      compressor.attack.value = 0.005;
      compressor.release.value = 0.12;

      // Tighter vocal low-pass (1100 Hz) on pitch branch removes mic hiss & sibilance
      const pitchLowpass = ctx.createBiquadFilter();
      pitchLowpass.type = 'lowpass';
      pitchLowpass.frequency.value = 1100;
      pitchLowpass.Q.value = 0.7;

      const pitchAnalyser = ctx.createAnalyser();
      pitchAnalyser.fftSize = 4096;
      pitchAnalyser.smoothingTimeConstant = 0.0;

      // 8192-point Blackman-windowed FFT (~5.86 Hz/bin at 48 kHz) for razor-sharp Harmonic Sum
      const spectrumAnalyser = ctx.createAnalyser();
      spectrumAnalyser.fftSize = 8192;
      spectrumAnalyser.smoothingTimeConstant = 0.65;

      // Silent sink keeps the live mic graph active across Chrome/Safari without feedback
      const silentGain = ctx.createGain();
      silentGain.gain.value = 0;

      state.micSource.connect(highpass);
      highpass.connect(micGain);
      micGain.connect(compressor);

      compressor.connect(spectrumAnalyser);
      spectrumAnalyser.connect(silentGain);

      compressor.connect(pitchLowpass);
      pitchLowpass.connect(pitchAnalyser);
      pitchAnalyser.connect(silentGain);

      silentGain.connect(ctx.destination);

      state.micGainNode = micGain;
      state.pitchAnalyser = pitchAnalyser;
      state.spectrumAnalyser = spectrumAnalyser;
      state.analyser = pitchAnalyser;
      state.micNodes = [highpass, micGain, compressor, pitchLowpass, pitchAnalyser, spectrumAnalyser, silentGain];

      state.timeBuf = new Float32Array(pitchAnalyser.fftSize);
      state.freqBuf = new Uint8Array(spectrumAnalyser.frequencyBinCount);
      state.floatFreqBuf = new Float32Array(spectrumAnalyser.frequencyBinCount);
      state.noiseFloorRms = 0.0012;
      state.prevTrackedMidi = null;
      state.prevTrackedAge = 99;

      state.audioMode = 'mic';
      el.liveLed.className = 'led-dot live';
      el.liveStatusText.textContent = 'Live Mic';
      el.btnMic.setAttribute('aria-pressed', 'true');
      el.btnMicLabel.textContent = 'Stop Mic';
      updateKeyUI();
      analysisLoop();
    } catch (err) {
      const msg = err && err.name === 'NotAllowedError'
        ? 'Microphone permission was denied. Allow microphone access in your browser settings, or upload a recorded hum.'
        : `Could not start microphone (${err && err.message ? err.message : 'unknown error'}).`;
      showBanner(msg);
      stopAllAudio();
    }
  }

  async function analyzeAudioFile(file) {
    if (!file) return;
    hideBanner();
    stopAllAudio();
    resetKeyData();

    try {
      const ctx = ensureAudioContext();
      if (ctx.state === 'suspended') await ctx.resume();
      el.liveStatusText.textContent = 'Decoding…';
      const arrayBuf = await file.arrayBuffer();
      const audioBuf = await ctx.decodeAudioData(arrayBuf);

      const pitchAnalyser = ctx.createAnalyser();
      pitchAnalyser.fftSize = 4096;
      const spectrumAnalyser = ctx.createAnalyser();
      spectrumAnalyser.fftSize = 8192;
      spectrumAnalyser.smoothingTimeConstant = 0.65;

      state.pitchAnalyser = pitchAnalyser;
      state.spectrumAnalyser = spectrumAnalyser;
      state.analyser = pitchAnalyser;
      state.timeBuf = new Float32Array(pitchAnalyser.fftSize);
      state.freqBuf = new Uint8Array(spectrumAnalyser.frequencyBinCount);
      state.floatFreqBuf = new Float32Array(spectrumAnalyser.frequencyBinCount);
      state.prevTrackedMidi = null;
      state.prevTrackedAge = 99;

      const src = ctx.createBufferSource();
      src.buffer = audioBuf;
      src.connect(pitchAnalyser);
      src.connect(spectrumAnalyser);
      src.connect(ctx.destination);
      src.onended = () => {
        if (state.audioMode === 'file') {
          stopAllAudio();
          el.liveStatusText.textContent = 'Done';
        }
      };

      state.fileSource = src;
      state.audioMode = 'file';
      el.liveLed.className = 'led-dot demo';
      const shortName = file.name.length > 14 ? file.name.slice(0, 12) + '…' : file.name;
      el.liveStatusText.textContent = shortName;
      el.btnUploadLabel.textContent = 'Stop';

      src.start(0);
      analysisLoop();
    } catch (err) {
      showBanner(`Could not decode audio file (${err && err.message ? err.message : 'unsupported format'}).`);
      stopAllAudio();
    }
  }

  function startDemoHum() {
    hideBanner();
    stopAllAudio();
    if (state.appMode === 'studio') resetKeyData();

    const ctx = ensureAudioContext();
    const pitchAnalyser = ctx.createAnalyser();
    pitchAnalyser.fftSize = 4096;
    const spectrumAnalyser = ctx.createAnalyser();
    spectrumAnalyser.fftSize = 8192;
    spectrumAnalyser.smoothingTimeConstant = 0.65;

    state.pitchAnalyser = pitchAnalyser;
    state.spectrumAnalyser = spectrumAnalyser;
    state.analyser = pitchAnalyser;
    state.timeBuf = new Float32Array(pitchAnalyser.fftSize);
    state.freqBuf = new Uint8Array(spectrumAnalyser.frequencyBinCount);
    state.floatFreqBuf = new Float32Array(spectrumAnalyser.frequencyBinCount);
    state.prevTrackedMidi = null;
    state.prevTrackedAge = 99;

    const osc = ctx.createOscillator();
    const harmOsc = ctx.createOscillator();
    const harmGain = ctx.createGain();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const masterGain = ctx.createGain();
    const lowpass = ctx.createBiquadFilter();

    osc.type = 'triangle';
    harmOsc.type = 'sine';
    harmGain.gain.value = 0.24;

    lfo.type = 'sine';
    lfo.frequency.value = 5.0;
    lfoGain.gain.value = 1.6;

    lowpass.type = 'lowpass';
    lowpass.frequency.value = 920;
    masterGain.gain.value = 0.16;

    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfoGain.connect(harmOsc.frequency);

    osc.connect(lowpass);
    harmOsc.connect(harmGain);
    harmGain.connect(lowpass);

    lowpass.connect(masterGain);
    masterGain.connect(pitchAnalyser);
    masterGain.connect(spectrumAnalyser);
    masterGain.connect(ctx.destination);

    osc.start();
    harmOsc.start();
    lfo.start();

    state.demoOsc = osc;
    state.demoHarmOsc = harmOsc;
    state.demoLfo = lfo;
    state.demoGain = masterGain;
    state.demoStep = 0;

    state.audioMode = 'demo';
    el.liveLed.className = 'led-dot demo';
    el.liveStatusText.textContent = 'Demo Hum';
    el.btnDemo.setAttribute('aria-pressed', 'true');
    el.btnDemoLabel.textContent = 'Stop Demo';

    const scheduleNextNote = () => {
      if (state.audioMode !== 'demo') return;
      const melKey = state.appMode === 'melody' ? el.selectGameMelody.value : el.selectDemoMelody.value;
      const melody = (MELODIES[melKey] || MELODIES.ode).notes;
      const step = state.appMode === 'target'
        ? { midi: state.game.targetMidi, dur: 900 }
        : melody[state.demoStep % melody.length];

      const f = midiToFreq(step.midi);
      const now = ctx.currentTime;
      osc.frequency.setTargetAtTime(f, now, 0.02);
      harmOsc.frequency.setTargetAtTime(f * 2, now, 0.02);

      masterGain.gain.cancelScheduledValues(now);
      masterGain.gain.setValueAtTime(0.08, now);
      masterGain.gain.linearRampToValueAtTime(0.18, now + 0.05);
      masterGain.gain.setValueAtTime(0.16, now + (step.dur / 1000) * 0.85);
      masterGain.gain.linearRampToValueAtTime(0.06, now + step.dur / 1000);

      state.demoStep++;
      state.demoTimer = setTimeout(scheduleNextNote, step.dur);
    };

    scheduleNextNote();
    analysisLoop();
  }

  function resetKeyData() {
    state.chromaWeights.fill(0);
    state.totalWeight = 0;
    state.detectedKey = null;
    state.topKeys = [];
    state.noteHistory = [];
    state.lastRecordedMidi = null;
    state.contourHistory = [];
    state.sessionMinMidi = null;
    state.sessionMaxMidi = null;
    state.voicedFrames = 0;
    state.inTuneFrames = 0;
    updateKeyUI();
    updateChromaUI();
    renderNoteHistory();
    updateSessionStatsUI();
    updatePianoLabelsAndHighlights();
    drawAllCanvases();
  }

  // =========================================================================
  // View Tabs & Event Wiring
  // =========================================================================
  function setViewMode(mode) {
    state.viewMode = mode;
    [
      { id: 'both', btn: el.tabBoth },
      { id: 'contour', btn: el.tabContour },
      { id: 'spectrum', btn: el.tabSpectrum }
    ].forEach(({ id, btn }) => btn.setAttribute('aria-selected', String(id === mode)));

    el.panelContour.classList.toggle('hidden', mode === 'spectrum');
    el.panelSpectrum.classList.toggle('hidden', mode === 'contour');
    el.visualizerGrid.classList.toggle('split', mode === 'both');
    drawAllCanvases();
  }

  el.modeStudio.addEventListener('click', () => setAppMode('studio'));
  el.modeTarget.addEventListener('click', () => setAppMode('target'));
  el.modeMelody.addEventListener('click', () => setAppMode('melody'));

  el.btnMic.addEventListener('click', () => {
    if (state.audioMode === 'mic') stopAllAudio();
    else startMicrophone();
  });

  el.btnDemo.addEventListener('click', () => {
    if (state.audioMode === 'demo') stopAllAudio();
    else startDemoHum();
  });

  el.btnUpload.addEventListener('click', () => {
    if (state.audioMode === 'file') stopAllAudio();
    else {
      el.inputAudioFile.value = '';
      el.inputAudioFile.click();
    }
  });

  el.inputAudioFile.addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) analyzeAudioFile(file);
  });

  el.btnSfxToggle.addEventListener('click', () => {
    state.sfxEnabled = !state.sfxEnabled;
    el.btnSfxToggle.setAttribute('aria-pressed', String(state.sfxEnabled));
    el.iconSfxOn.classList.toggle('hidden', !state.sfxEnabled);
    el.iconSfxOff.classList.toggle('hidden', state.sfxEnabled);
  });

  el.btnThemeToggle.addEventListener('click', () => {
    const curr = document.documentElement.getAttribute('data-theme');
    applyTheme(curr === 'dark' ? 'light' : 'dark');
  });

  el.btnResetKey.addEventListener('click', resetKeyData);
  el.btnDismissBanner.addEventListener('click', hideBanner);

  el.btnHearTarget.addEventListener('click', () => {
    const target = getActiveTargetMidi();
    if (target !== null) playReferenceTone(target, 0.75);
  });

  el.btnSkipTarget.addEventListener('click', () => {
    state.game.streak = 0;
    pickNextRandomTarget();
  });

  el.btnRestartGame.addEventListener('click', restartGame);

  el.selectVocalRange.addEventListener('change', () => {
    if (state.appMode === 'target') pickNextRandomTarget();
  });

  el.selectGameMelody.addEventListener('change', () => {
    if (state.appMode === 'melody') loadMelodyGame(el.selectGameMelody.value);
  });

  el.selectDemoMelody.addEventListener('change', () => {
    if (state.audioMode === 'demo') startDemoHum();
  });

  el.btnAccidental.addEventListener('click', () => {
    state.useFlats = !state.useFlats;
    el.btnAccidental.textContent = state.useFlats ? 'Flats (b)' : 'Sharps (#)';
    updatePitchUI();
    updateKeyUI();
    updateArenaUI();
    renderMelodyChips();
    updateChromaUI();
    renderNoteHistory();
    updateSessionStatsUI();
    updatePianoLabelsAndHighlights();
    drawAllCanvases();
  });

  el.selectPitchEngine.addEventListener('change', (e) => {
    const engine = e.target.value;
    state.pitchEngine = engine;
    state.prevTrackedMidi = null;
    state.prevTrackedAge = 99;
    if (engine === 'neural') {
      ensureNeuralCrepeLoaded();
    } else {
      hideBanner();
    }
  });

  el.inputBoost.addEventListener('input', (e) => {
    const val = Number(e.target.value) / 10;
    state.micBoost = val;
    if (el.boostValLabel) el.boostValLabel.textContent = `${val.toFixed(1)}x`;
    if (state.micGainNode && state.audioCtx) {
      state.micGainNode.gain.setTargetAtTime(val, state.audioCtx.currentTime, 0.02);
    }
  });

  el.inputGate.addEventListener('input', (e) => {
    // Smooth sensitive range: 1 -> 0.0006 (whisper), 4 -> 0.0024 (default), 50 -> 0.030 (loud room)
    state.noiseGate = Number(e.target.value) * 0.0006;
  });

  el.inputA4.addEventListener('change', (e) => {
    const val = Math.max(420, Math.min(460, Number(e.target.value) || 440));
    state.a4Ref = val;
    e.target.value = String(val);
    updateArenaUI();
  });

  el.tabBoth.addEventListener('click', () => setViewMode('both'));
  el.tabContour.addEventListener('click', () => setViewMode('contour'));
  el.tabSpectrum.addEventListener('click', () => setViewMode('spectrum'));

  // Keyboard shortcuts
  window.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName || '').toUpperCase();
    if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (state.audioMode === 'mic') stopAllAudio();
      else startMicrophone();
    } else if (e.key.toLowerCase() === 'd') {
      if (state.audioMode === 'demo') stopAllAudio();
      else startDemoHum();
    } else if (e.key.toLowerCase() === 'r') {
      if (state.appMode === 'studio') resetKeyData();
      else restartGame();
    } else if (e.key.toLowerCase() === 'h') {
      const target = getActiveTargetMidi();
      if (target !== null) playReferenceTone(target, 0.75);
    }
  });

  window.addEventListener('resize', drawAllCanvases);

  // =========================================================================
  // Initialize
  // =========================================================================
  initTheme();
  buildPiano();
  buildChromaBars();
  updatePitchUI();
  updateKeyUI();
  updateArenaUI();
  updateChromaUI();
  renderNoteHistory();
  updateSessionStatsUI();
  updatePianoLabelsAndHighlights();
  requestAnimationFrame(drawAllCanvases);
})();
