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
  const throttle = normalize(snapshot.throttle, 0, 1);
  const active = Boolean(playing);
  const engineActive =
    active && ['flying', 'landing'].includes(snapshot.phase);

  return {
    earthPulseHz: 0.45 + spin * 1.65,
    earthToneHz: 45 + spin * 37,
    earthGain: active ? 0.018 + spin * 0.027 : 0,
    hoverGain:
      active && snapshot.mode === 'hover' ? 0.026 : 0,
    engineToneHz: 55 + throttle * 75,
    engineGain:
      engineActive && throttle > 0
        ? Math.min(0.05, 0.008 + throttle * 0.032)
        : 0,
    landingGain:
      active && snapshot.phase === 'landing' ? 0.018 : 0,
  };
}

export const ASCENT_MILESTONES = [0.15, 0.35, 0.6, 0.85];

export function getCrossedMilestones(
  previous,
  current,
  fired = new Set(),
  milestones = ASCENT_MILESTONES,
) {
  const from = clamp(previous, 0, 1, 0);
  const to = clamp(current, 0, 1, 0);
  return milestones.filter(
    milestone =>
      milestone > from &&
      milestone <= to &&
      !fired.has(milestone),
  );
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
    ignite: { name: 'ignite', minimumGapMs: 250 },
    land: { name: 'landing', minimumGapMs: 250 },
    touchdown: {
      name:
        value?.contactClassification === 'controlled'
          ? 'touchdown-safe'
          : value?.contactClassification === 'catastrophic'
            ? 'impact-heavy'
            : 'impact',
      minimumGapMs: 400,
    },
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
