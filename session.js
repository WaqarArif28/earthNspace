import {
  formatAcceleration,
  formatDistance,
  formatSpeed,
} from './physics.js';

export function createSession(startedAt = Date.now()) {
  const safeStartedAt = Number.isFinite(Number(startedAt))
    ? Number(startedAt)
    : Date.now();
  return {
    startedAt: safeStartedAt,
    events: [],
  };
}

export function appendSessionEvent(session, event) {
  if (
    !session ||
    !Array.isArray(session.events) ||
    !event ||
    typeof event.type !== 'string'
  ) {
    return session;
  }
  const at = Number.isFinite(Number(event.at))
    ? Number(event.at)
    : session.startedAt;
  session.events.push({
    type: event.type,
    value: event.value,
    data: event.data ? { ...event.data } : undefined,
    elapsedMs: Math.max(0, at - session.startedAt),
  });
  return session;
}

function timestamp(elapsedMs) {
  const totalSeconds = Math.floor(elapsedMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

function describeAction(event) {
  const time = timestamp(event.elapsedMs);
  if (event.type === 'mode') {
    const label =
      event.value === 'hover' ? 'powered hover' : 'inertia';
    return `[${time}] Mode changed to ${label}.`;
  }
  if (event.type === 'parameter') {
    const name = event.value?.name ?? 'parameter';
    const value = event.value?.value ?? 'unknown';
    const labels = {
      spinMultiplier: 'spin multiplier',
      latitudeDeg: 'launch latitude',
      maxAltitudeRadius: 'maximum altitude scale',
    };
    const suffix = name === 'latitudeDeg' ? '°' : '';
    return `[${time}] ${labels[name] ?? name} changed to ${value}${suffix}.`;
  }
  if (event.type === 'relaunch') return `[${time}] Object relaunched.`;
  if (event.type === 'defaults') {
    return `[${time}] Restored Real Earth defaults and relaunched.`;
  }
  if (event.type === 'play') {
    return `[${time}] Simulation ${event.value ? 'resumed' : 'paused'}.`;
  }
  if (event.type === 'lesson') {
    return `[${time}] Viewed lesson step: ${event.value}.`;
  }
  if (event.type === 'view') {
    return `[${time}] Camera changed to ${event.value} view.`;
  }
  return null;
}

function safeSnapshot(event) {
  return event?.type === 'snapshot' && event.data ? event.data : null;
}

export function summarizeSession(session) {
  const events = Array.isArray(session?.events) ? session.events : [];
  const snapshots = events.map(safeSnapshot).filter(Boolean);
  const first = snapshots[0] ?? {
    mode: 'inertia',
    latitudeDeg: 0,
    altitudeM: 0,
    groundSpeedMps: 0,
    objectSpeedMps: 0,
    landingRelativeSpeedMps: 0,
    gravityMps2: 0,
    driftDeg: 0,
  };
  const last = snapshots.at(-1) ?? first;
  const maxDrift = snapshots.reduce(
    (maximum, item) => Math.max(maximum, Number(item.driftDeg) || 0),
    0,
  );
  const maxAltitude = snapshots.reduce(
    (maximum, item) => Math.max(maximum, Number(item.altitudeM) || 0),
    0,
  );
  const actions = events
    .map(describeAction)
    .filter(Boolean);

  const lines = [
    'WHY DON’T YOU LAND SOMEWHERE ELSE?',
    'Recorded simulation explanation',
    '',
    'SETUP',
    `Launch latitude: ${Number(first.latitudeDeg).toFixed(0)}°`,
    `Starting mode: ${first.mode === 'hover' ? 'powered hover' : 'inertia (keeps sideways speed)'}`,
    `Ground speed: ${formatSpeed(first.groundSpeedMps)}`,
    '',
    'WHAT YOU CHANGED',
    ...(actions.length ? actions : ['No controls were changed during this recording.']),
    '',
    'PHYSICS OBSERVED',
    `Largest altitude: ${formatDistance(maxAltitude)}`,
    `Largest drift: ${maxDrift.toFixed(1)}°`,
    `Final object speed: ${formatSpeed(last.objectSpeedMps)}`,
    `Final ground-relative landing speed: ${formatSpeed(last.landingRelativeSpeedMps)}`,
    `Gravity at the final altitude: ${formatAcceleration(last.gravityMps2)}`,
    '',
    'EQUATION CHECK',
    'v_ground = ωR cos(latitude)',
    `At the selected latitude, the launch site carried ${formatSpeed(first.groundSpeedMps)} sideways before takeoff.`,
    'v_relative = |v_ground − v_object|',
    `The final sideways speed difference was ${formatSpeed(last.landingRelativeSpeedMps)}.`,
    '',
    'CONCLUSION',
    last.mode === 'hover'
      ? 'Earth rotated underneath only because the hypothetical engines canceled the inherited sideways motion. The destination’s sideways speed must be matched before landing.'
      : 'The object retained the sideways motion it shared with Earth, so it did not wait motionless while the planet rotated away. It remained near the launch region.',
  ];

  return lines.join('\n');
}

export function downloadText(
  filename,
  text,
  {
    documentRef = document,
    urlRef = URL,
    timerRef = (callback, delay) => setTimeout(callback, delay),
  } = {},
) {
  const blob = new Blob([String(text)], {
    type: 'text/plain;charset=utf-8',
  });
  const href = urlRef.createObjectURL(blob);
  const anchor = documentRef.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  documentRef.body.append(anchor);
  anchor.click();
  anchor.remove();
  timerRef(() => urlRef.revokeObjectURL(href), 1000);
}
