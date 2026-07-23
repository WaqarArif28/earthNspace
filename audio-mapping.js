export function clamp(value, min, max, fallback = min) {
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? Math.min(max, Math.max(min, numeric))
    : fallback;
}

function normalize(value, min, max) {
  return (clamp(value, min, max, min) - min) / (max - min);
}

export function mapSnapshotToAudio(snapshot = {}, playing = true) {
  const spin = normalize(snapshot.spinMultiplier, 0.1, 4);
  const speed = normalize(snapshot.objectSpeedMps, 0, 2000);
  const altitude = normalize(snapshot.altitudeM, 0, 31_890_685);
  const active = Boolean(playing);

  return {
    earthPulseHz: 0.45 + spin * 1.65,
    earthToneHz: 45 + spin * 37,
    earthGain: active ? 0.018 + spin * 0.027 : 0,
    movementGain: active ? speed * 0.055 : 0,
    movementFilterHz: 280 + altitude * 1170,
    hoverGain:
      active && snapshot.mode === 'hover' ? 0.026 : 0,
  };
}

export function shouldPlayCue(lastPlayedAt, now, minimumGapMs) {
  return Number(now) - Number(lastPlayedAt) >= Number(minimumGapMs);
}

export function cueForAction(type, value) {
  const cues = {
    mode: {
      name: value === 'hover' ? 'hover' : 'inertia',
      minimumGapMs: 120,
    },
    parameter: { name: 'parameter', minimumGapMs: 70 },
    view: { name: 'click', minimumGapMs: 90 },
    trail: { name: 'click', minimumGapMs: 90 },
    radii: { name: 'click', minimumGapMs: 90 },
    play: {
      name: value ? 'play' : 'pause',
      minimumGapMs: 120,
    },
    relaunch: { name: 'launch', minimumGapMs: 250 },
    record: {
      name: value === 'start' ? 'record-start' : 'record-stop',
      minimumGapMs: 250,
    },
    lesson: {
      name: value === 'open' ? 'lesson-open' : 'lesson-close',
      minimumGapMs: 160,
    },
  };

  return cues[type] ?? { name: 'click', minimumGapMs: 100 };
}
