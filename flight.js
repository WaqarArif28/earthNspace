import {
  EARTH_RADIUS_M,
  clampFinite,
  gravityAtRadius,
} from './physics.js';

export const MAX_ENGINE_ACCEL_MPS2 = 30;
export const MAX_SIMULATION_RADIUS_M = EARTH_RADIUS_M * 10;

export function hoverThrottle(radiusM) {
  return clampFinite(
    gravityAtRadius(radiusM) / MAX_ENGINE_ACCEL_MPS2,
    0,
    1,
    0,
  );
}

export function radialAcceleration(radiusM, throttle) {
  const q = clampFinite(throttle, 0, 1, 0);
  const radius = clampFinite(
    radiusM,
    EARTH_RADIUS_M,
    MAX_SIMULATION_RADIUS_M,
    EARTH_RADIUS_M,
  );
  return q * MAX_ENGINE_ACCEL_MPS2 - gravityAtRadius(radius);
}

export function createFlightState() {
  return {
    phase: 'ready',
    radiusM: EARTH_RADIUS_M,
    radialVelocityMps: 0,
    touchdownVerticalSpeedMps: 0,
    elapsedSeconds: 0,
    peakAltitudeM: 0,
    landingRequested: false,
    landingAccelerationMps2: 0,
  };
}

export function igniteFlight(state, initialSpeedMps) {
  if (state?.phase !== 'ready') return { ...state };
  return {
    ...state,
    phase: 'flying',
    radialVelocityMps: clampFinite(initialSpeedMps, 0, 7_000, 0),
    touchdownVerticalSpeedMps: 0,
  };
}

export function requestLanding(state) {
  if (!state || !['flying', 'landing'].includes(state.phase)) {
    return { ...state };
  }
  return {
    ...state,
    phase: 'landing',
    landingRequested: true,
  };
}

function landingAcceleration(state) {
  const altitudeM = Math.max(0, state.radiusM - EARTH_RADIUS_M);
  const targetDescentMps = -Math.min(
    250,
    Math.max(
      5,
      Math.sqrt(2 * MAX_ENGINE_ACCEL_MPS2 * altitudeM) * 0.45,
    ),
  );
  const desiredNetAcceleration =
    (targetDescentMps - state.radialVelocityMps) / 1.5;
  const engineAcceleration = clampFinite(
    gravityAtRadius(state.radiusM) + desiredNetAcceleration,
    -MAX_ENGINE_ACCEL_MPS2,
    MAX_ENGINE_ACCEL_MPS2,
    0,
  );
  return {
    engineAcceleration,
    netAcceleration:
      engineAcceleration - gravityAtRadius(state.radiusM),
  };
}

function integrateStep(state, dtSeconds, throttle) {
  const landing = state.phase === 'landing'
    ? landingAcceleration(state)
    : null;
  const acceleration = landing
    ? landing.netAcceleration
    : radialAcceleration(state.radiusM, throttle);
  const radialVelocityMps =
    state.radialVelocityMps + acceleration * dtSeconds;
  const radiusM =
    state.radiusM + radialVelocityMps * dtSeconds;
  const elapsedSeconds = state.elapsedSeconds + dtSeconds;
  const peakAltitudeM = Math.max(
    state.peakAltitudeM,
    radiusM - EARTH_RADIUS_M,
  );

  if (radiusM >= MAX_SIMULATION_RADIUS_M) {
    return {
      ...state,
      phase: 'range-exceeded',
      radiusM: MAX_SIMULATION_RADIUS_M,
      radialVelocityMps: 0,
      elapsedSeconds,
      peakAltitudeM: MAX_SIMULATION_RADIUS_M - EARTH_RADIUS_M,
      landingAccelerationMps2:
        landing?.engineAcceleration ?? 0,
    };
  }

  if (radiusM <= EARTH_RADIUS_M) {
    return {
      ...state,
      phase: 'landed',
      radiusM: EARTH_RADIUS_M,
      radialVelocityMps: 0,
      touchdownVerticalSpeedMps: Math.abs(radialVelocityMps),
      elapsedSeconds,
      peakAltitudeM,
      landingAccelerationMps2:
        landing?.engineAcceleration ?? 0,
    };
  }

  return {
    ...state,
    radiusM,
    radialVelocityMps,
    elapsedSeconds,
    peakAltitudeM,
    landingAccelerationMps2:
      landing?.engineAcceleration ?? 0,
  };
}

export function stepFlight(state, input = {}) {
  if (!state || !['flying', 'landing'].includes(state.phase)) {
    return { ...state };
  }
  let remainingSeconds = clampFinite(
    input.dtSeconds,
    0,
    1,
    0,
  );
  const throttle = clampFinite(input.throttle, 0, 1, 0);
  let next = { ...state };

  while (
    remainingSeconds > 0 &&
    ['flying', 'landing'].includes(next.phase)
  ) {
    const stepSeconds = Math.min(0.05, remainingSeconds);
    next = integrateStep(next, stepSeconds, throttle);
    remainingSeconds -= stepSeconds;
  }
  return next;
}
