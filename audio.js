import {
  ASCENT_MILESTONES,
  cueForAction,
  getCrossedMilestones,
  mapSnapshotToAudio,
  shouldPlayCue,
} from './audio-mapping.js';

export function initAudio({ root = document, target = window } = {}) {
  const toggle = root.getElementById('audio-toggle');
  const volume = root.getElementById('audio-volume');
  const volumeValue = root.getElementById('audio-volume-value');
  const status = root.getElementById('audio-status');
  let context = null;
  let master = null;
  let recordingDestination = null;
  let enabled = false;
  let muted = false;
  let playing = true;
  let lastCueAt = -Infinity;
  let previousAscentProgress = 0;
  let hasProgressBaseline = false;
  const firedMilestones = new Set();
  const voices = {
    earthCarrier: null,
    earthPulse: null,
    earthGain: null,
    hoverGain: null,
    engine: null,
    engineGain: null,
    landingGain: null,
    effects: null,
  };

  function smooth(param, value, seconds = 0.12) {
    if (!context || !param) return;
    const safeValue = Number.isFinite(value) ? value : 0;
    param.cancelScheduledValues(context.currentTime);
    param.setTargetAtTime(safeValue, context.currentTime, seconds);
  }

  function buildGraph() {
    master = context.createGain();
    const ambient = context.createGain();
    const effects = context.createGain();
    master.gain.value = 0;
    ambient.gain.value = 1;
    effects.gain.value = 0.7;
    ambient.connect(master);
    effects.connect(master);
    master.connect(context.destination);
    recordingDestination = context.createMediaStreamDestination();
    master.connect(recordingDestination);

    const earthCarrier = context.createOscillator();
    const earthFilter = context.createBiquadFilter();
    const pulseGain = context.createGain();
    const earthGain = context.createGain();
    const earthPulse = context.createOscillator();
    const pulseDepth = context.createGain();
    earthCarrier.type = 'sine';
    earthCarrier.frequency.value = 45;
    earthFilter.type = 'lowpass';
    earthFilter.frequency.value = 150;
    pulseGain.gain.value = 0.68;
    earthGain.gain.value = 0;
    earthPulse.type = 'sine';
    earthPulse.frequency.value = 0.45;
    pulseDepth.gain.value = 0.24;
    earthCarrier
      .connect(earthFilter)
      .connect(pulseGain)
      .connect(earthGain)
      .connect(ambient);
    earthPulse.connect(pulseDepth).connect(pulseGain.gain);

    const hoverOne = context.createOscillator();
    const hoverTwo = context.createOscillator();
    const hoverMix = context.createGain();
    const hoverGain = context.createGain();
    hoverOne.type = 'sine';
    hoverTwo.type = 'sine';
    hoverOne.frequency.value = 109;
    hoverTwo.frequency.value = 112;
    hoverMix.gain.value = 0.5;
    hoverGain.gain.value = 0;
    hoverOne.connect(hoverMix);
    hoverTwo.connect(hoverMix);
    hoverMix.connect(hoverGain).connect(ambient);

    const engine = context.createOscillator();
    const engineFilter = context.createBiquadFilter();
    const engineGain = context.createGain();
    engine.type = 'sawtooth';
    engine.frequency.value = 55;
    engineFilter.type = 'lowpass';
    engineFilter.frequency.value = 190;
    engineGain.gain.value = 0;
    engine.connect(engineFilter).connect(engineGain).connect(ambient);

    const landingTone = context.createOscillator();
    const landingGain = context.createGain();
    landingTone.type = 'triangle';
    landingTone.frequency.value = 82;
    landingGain.gain.value = 0;
    landingTone.connect(landingGain).connect(ambient);

    for (const source of [
      earthCarrier,
      earthPulse,
      hoverOne,
      hoverTwo,
      engine,
      landingTone,
    ]) {
      source.start();
    }

    Object.assign(voices, {
      earthCarrier,
      earthPulse,
      earthGain,
      hoverGain,
      engine,
      engineGain,
      landingGain,
      effects,
    });
  }

  function playAscentHorn(milestone) {
    const index = Math.max(0, ASCENT_MILESTONES.indexOf(milestone));
    const frequency = [73.42, 82.41, 98, 110][index];
    const oscillator = context.createOscillator();
    const overtone = context.createOscillator();
    const filter = context.createBiquadFilter();
    const gain = context.createGain();
    const startsAt = context.currentTime;
    const endsAt = startsAt + 0.85;
    oscillator.type = 'sawtooth';
    overtone.type = 'triangle';
    oscillator.frequency.value = frequency;
    overtone.frequency.value = frequency * 1.5;
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    filter.Q.value = 2.2;
    gain.gain.setValueAtTime(0.0001, startsAt);
    gain.gain.exponentialRampToValueAtTime(0.018, startsAt + 0.16);
    gain.gain.exponentialRampToValueAtTime(0.0001, endsAt);
    oscillator.connect(filter);
    overtone.connect(filter);
    filter.connect(gain).connect(voices.effects);
    oscillator.start(startsAt);
    overtone.start(startsAt);
    oscillator.stop(endsAt + 0.02);
    overtone.stop(endsAt + 0.02);
  }

  function playTone(frequency, delay, duration, level = 0.025) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    const startsAt = context.currentTime + delay;
    const endsAt = startsAt + duration;
    oscillator.type = 'sine';
    oscillator.frequency.setValueAtTime(frequency, startsAt);
    gain.gain.setValueAtTime(0.0001, startsAt);
    gain.gain.exponentialRampToValueAtTime(level, startsAt + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, endsAt);
    oscillator.connect(gain).connect(voices.effects);
    oscillator.start(startsAt);
    oscillator.stop(endsAt + 0.02);
  }

  function playCue(name) {
    if (!context || !voices.effects) return;
    const cues = {
      hover: [[185, 0, 0.18], [196, 0.05, 0.22]],
      inertia: [[196, 0, 0.12], [247, 0.07, 0.18]],
      parameter: [[620, 0, 0.045, 0.012]],
      click: [[430, 0, 0.07, 0.014]],
      play: [[330, 0, 0.1], [440, 0.08, 0.14]],
      pause: [[440, 0, 0.1], [330, 0.08, 0.14]],
      launch: [[164, 0, 0.12], [247, 0.1, 0.15], [370, 0.2, 0.2]],
      ignite: [[73, 0, 0.22, 0.028], [110, 0.08, 0.3, 0.02]],
      landing: [[147, 0, 0.15, 0.018], [98, 0.1, 0.32, 0.022]],
      'touchdown-safe': [[196, 0, 0.18, 0.018], [294, 0.08, 0.26, 0.016]],
      impact: [[73, 0, 0.18, 0.028]],
      'impact-heavy': [[49, 0, 0.28, 0.04], [73, 0.03, 0.2, 0.022]],
      'lesson-open': [[392, 0, 0.12], [523, 0.08, 0.16]],
      'lesson-close': [[523, 0, 0.1], [392, 0.07, 0.14]],
      lesson: [[494, 0, 0.08], [587, 0.06, 0.12]],
      'record-start': [[294, 0, 0.09], [294, 0.13, 0.09]],
      'record-stop': [[294, 0, 0.16]],
    };

    for (const [frequency, delay, duration, level] of
      cues[name] ?? cues.click) {
      playTone(frequency, delay, duration, level);
    }
  }

  function setVolume(next) {
    const percent = Math.min(100, Math.max(0, Number(next) || 0));
    volumeValue.textContent = `${Math.round(percent)}%`;
    if (master && !muted) smooth(master.gain, percent / 100, 0.05);
  }

  async function enable() {
    if (enabled) return true;
    const AudioContextClass =
      target.AudioContext ?? target.webkitAudioContext;
    if (typeof AudioContextClass !== 'function') {
      status.textContent = 'Unavailable';
      toggle.disabled = true;
      return false;
    }

    try {
      context = new AudioContextClass();
      buildGraph();
      await context.resume();
      enabled = true;
      muted = false;
      volume.disabled = false;
      setVolume(volume.value);
      toggle.textContent = 'Mute sound';
      toggle.setAttribute('aria-pressed', 'true');
      status.textContent = 'On';
      playCue('play');
      return true;
    } catch {
      enabled = false;
      status.textContent = 'Unavailable';
      toggle.disabled = true;
      volume.disabled = true;
      return false;
    }
  }

  async function toggleMute() {
    if (!enabled) {
      await enable();
      return;
    }

    muted = !muted;
    smooth(master.gain, muted ? 0 : Number(volume.value) / 100, 0.05);
    toggle.textContent = muted ? 'Unmute sound' : 'Mute sound';
    toggle.setAttribute('aria-pressed', String(!muted));
    status.textContent = muted ? 'Muted' : 'On';
  }

  target.addEventListener('simulation:update', event => {
    if (!enabled) return;
    const values = mapSnapshotToAudio(event.detail, playing);
    const progress = Math.min(
      1,
      Math.max(0, Number(event.detail?.ascentProgress) || 0),
    );
    smooth(voices.earthPulse.frequency, values.earthPulseHz);
    smooth(voices.earthCarrier.frequency, values.earthToneHz);
    smooth(voices.earthGain.gain, values.earthGain);
    smooth(voices.hoverGain.gain, values.hoverGain);
    smooth(voices.engine.frequency, values.engineToneHz);
    smooth(voices.engineGain.gain, values.engineGain);
    smooth(voices.landingGain.gain, values.landingGain);

    if (!hasProgressBaseline) {
      previousAscentProgress = progress;
      hasProgressBaseline = true;
      return;
    }
    if (progress < previousAscentProgress) {
      firedMilestones.clear();
      previousAscentProgress = 0;
    }
    for (const milestone of getCrossedMilestones(
      previousAscentProgress,
      progress,
      firedMilestones,
    )) {
      firedMilestones.add(milestone);
      playAscentHorn(milestone);
    }
    previousAscentProgress = progress;
  });

  target.addEventListener('simulation:action', event => {
    const detail = event.detail ?? {};
    if (detail.type === 'play') playing = Boolean(detail.value);
    if (detail.type === 'relaunch' || detail.type === 'defaults') {
      firedMilestones.clear();
      previousAscentProgress = 0;
      hasProgressBaseline = true;
    }
    if (!enabled) return;
    const cue = cueForAction(detail.type, detail.value);
    const now = target.performance?.now?.() ?? Date.now();
    if (shouldPlayCue(lastCueAt, now, cue.minimumGapMs)) {
      lastCueAt = now;
      playCue(cue.name);
    }
  });

  target.addEventListener('lesson:stage', () => {
    if (enabled) playCue('lesson');
  });

  root.addEventListener('visibilitychange', () => {
    if (!master) return;
    if (!root.hidden && context?.state === 'suspended') {
      context.resume().catch(() => {});
    }
    smooth(
      master.gain,
      root.hidden || muted ? 0 : Number(volume.value) / 100,
    );
  });

  target.addEventListener('beforeunload', () => {
    context?.close?.().catch(() => {});
  });
  toggle.addEventListener('click', toggleMute);
  volume.addEventListener('input', event => setVolume(event.target.value));

  return {
    enable,
    toggleMute,
    setVolume,
    getRecordingStream: () => recordingDestination?.stream ?? null,
    isEnabled: () => enabled && !muted,
  };
}
