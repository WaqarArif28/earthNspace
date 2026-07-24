export const EARTH_RADIUS_M = 6_378_137;
export const EARTH_OMEGA_RAD_S = 7.2921159e-5;
export const EARTH_MASS_KG = 5.9722e24;
export const G = 6.67430e-11;

export function clampFinite(value, min, max, fallback) {
  const numeric = Number(value);
  return Number.isFinite(numeric)
    ? Math.min(max, Math.max(min, numeric))
    : fallback;
}

export function tangentialSpeed(omega, radius, latitudeDeg) {
  const safeOmega = clampFinite(omega, 0, 1, 0);
  const safeRadius = clampFinite(
    radius,
    1,
    Number.MAX_SAFE_INTEGER,
    EARTH_RADIUS_M,
  );
  const latitudeRad =
    clampFinite(latitudeDeg, -90, 90, 0) * Math.PI / 180;
  return safeOmega * safeRadius * Math.cos(latitudeRad);
}

export function gravityAtRadius(radius) {
  const safeRadius = clampFinite(
    radius,
    1,
    Number.MAX_SAFE_INTEGER,
    EARTH_RADIUS_M,
  );
  return G * EARTH_MASS_KG / (safeRadius * safeRadius);
}

export function relativeLandingSpeed(surfaceSpeed, objectSpeed) {
  const surface = clampFinite(
    surfaceSpeed,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  const object = clampFinite(
    objectSpeed,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  return Math.abs(surface - object);
}

export function combinedContactSpeed(verticalMps, sidewaysMps) {
  const vertical = clampFinite(
    Math.abs(Number(verticalMps)),
    0,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  const sideways = clampFinite(
    Math.abs(Number(sidewaysMps)),
    0,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  return Math.hypot(vertical, sideways);
}

export function classifyContact(verticalMps, sidewaysMps) {
  const vertical = Math.abs(Number(verticalMps) || 0);
  const sideways = Math.abs(Number(sidewaysMps) || 0);
  const combined = combinedContactSpeed(vertical, sideways);
  if (combined >= 100) return 'catastrophic';
  if (vertical <= 5 && sideways <= 10) return 'controlled';
  return 'dangerous';
}

export function angularDriftDeg(earthAngle, objectAngle) {
  const fullTurn = Math.PI * 2;
  const earth = clampFinite(
    earthAngle,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  const object = clampFinite(
    objectAngle,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  let delta = Math.abs((earth - object) % fullTurn);
  if (delta > Math.PI) delta = fullTurn - delta;
  return delta * 180 / Math.PI;
}

export function advanceObjectAngle({
  angleRad,
  dtSeconds,
  visualOmegaRadS,
  visualSurfaceRadius,
  visualObjectRadius,
  mode,
}) {
  const angle = clampFinite(
    angleRad,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  if (mode === 'hover') return angle;
  const dt = clampFinite(dtSeconds, 0, 1, 0);
  const omega = clampFinite(visualOmegaRadS, 0, 10, 0);
  const surfaceRadius = clampFinite(visualSurfaceRadius, 0, 1000, 0);
  const objectRadius = clampFinite(
    visualObjectRadius,
    Number.EPSILON,
    1000,
    surfaceRadius || 1,
  );
  return angle + omega * (surfaceRadius / objectRadius) * dt;
}

export function formatSpeed(mps) {
  const safe = clampFinite(mps, 0, Number.MAX_SAFE_INTEGER, 0);
  const metresPerSecond = safe.toLocaleString('en-US', {
    maximumFractionDigits: 1,
  });
  const kilometresPerHour = Math.round(safe * 3.6).toLocaleString('en-US');
  return `${metresPerSecond} m/s (${kilometresPerHour} km/h)`;
}

export function formatDistance(metres) {
  const safe = clampFinite(metres, 0, Number.MAX_SAFE_INTEGER, 0);
  if (safe >= 1000) {
    return `${(safe / 1000).toLocaleString('en-US', {
      maximumFractionDigits: 1,
    })} km`;
  }
  return `${Math.round(safe)} m`;
}

export function formatAcceleration(mps2) {
  const safe = clampFinite(mps2, 0, Number.MAX_SAFE_INTEGER, 0);
  return `${safe.toFixed(2)} m/s²`;
}

export function buildPhysicsSnapshot(input = {}) {
  const latitudeDeg = clampFinite(input.latitudeDeg, -90, 90, 0);
  const altitudeM = clampFinite(
    input.altitudeM,
    0,
    EARTH_RADIUS_M * 10,
    0,
  );
  const spinMultiplier = clampFinite(input.spinMultiplier, 0.1, 4, 1);
  const omegaRadS = EARTH_OMEGA_RAD_S * spinMultiplier;
  const radiusM = EARTH_RADIUS_M + altitudeM;
  const groundSpeedMps = tangentialSpeed(
    omegaRadS,
    EARTH_RADIUS_M,
    latitudeDeg,
  );
  const syncSpeedMps = tangentialSpeed(
    omegaRadS,
    radiusM,
    latitudeDeg,
  );
  const mode = input.mode === 'hover' ? 'hover' : 'inertia';
  const objectSpeedMps = mode === 'hover' ? 0 : groundSpeedMps;
  const landingRelativeSpeedMps = relativeLandingSpeed(
    groundSpeedMps,
    objectSpeedMps,
  );
  const phase = [
    'ready',
    'flying',
    'landing',
    'landed',
    'range-exceeded',
  ].includes(input.phase)
    ? input.phase
    : 'ready';
  const verticalSpeedMps = clampFinite(
    input.verticalSpeedMps,
    -Number.MAX_SAFE_INTEGER,
    Number.MAX_SAFE_INTEGER,
    0,
  );
  const touchdownVerticalSpeedMps = clampFinite(
    Math.abs(
      Number(
        input.touchdownVerticalSpeedMps ?? verticalSpeedMps,
      ),
    ),
    0,
    Number.MAX_SAFE_INTEGER,
    Math.abs(verticalSpeedMps),
  );
  const combinedContactSpeedMps = combinedContactSpeed(
    touchdownVerticalSpeedMps,
    landingRelativeSpeedMps,
  );
  const nearestCity = input.nearestCity &&
    typeof input.nearestCity.name === 'string'
    ? {
        name: input.nearestCity.name,
        country: String(input.nearestCity.country ?? ''),
        distanceM: clampFinite(
          input.nearestCity.distanceM,
          0,
          Number.MAX_SAFE_INTEGER,
          0,
        ),
      }
    : null;

  return {
    phase,
    mode,
    ascentProgress: clampFinite(input.ascentProgress, 0, 1, 0),
    latitudeDeg,
    launchLongitudeDeg: clampFinite(
      input.launchLongitudeDeg,
      -180,
      180,
      0,
    ),
    landingLongitudeDeg: clampFinite(
      input.landingLongitudeDeg,
      -180,
      180,
      0,
    ),
    altitudeM,
    peakAltitudeM: clampFinite(
      input.peakAltitudeM,
      0,
      EARTH_RADIUS_M * 9,
      altitudeM,
    ),
    radiusM,
    flightTimeSeconds: clampFinite(
      input.flightTimeSeconds,
      0,
      Number.MAX_SAFE_INTEGER,
      0,
    ),
    verticalSpeedMps,
    verticalAccelerationMps2: clampFinite(
      input.verticalAccelerationMps2,
      -Number.MAX_SAFE_INTEGER,
      Number.MAX_SAFE_INTEGER,
      0,
    ),
    throttle: clampFinite(input.throttle, 0, 1, 0),
    hoverThrottle: clampFinite(input.hoverThrottle, 0, 1, 0),
    spinMultiplier,
    omegaRadS,
    groundSpeedMps,
    syncSpeedMps,
    objectSpeedMps,
    landingRelativeSpeedMps,
    touchdownVerticalSpeedMps,
    combinedContactSpeedMps,
    contactClassification: classifyContact(
      touchdownVerticalSpeedMps,
      landingRelativeSpeedMps,
    ),
    surfaceDistanceM: clampFinite(
      input.surfaceDistanceM,
      0,
      Math.PI * EARTH_RADIUS_M,
      0,
    ),
    landingDirection: ['east', 'west', 'same location'].includes(
      input.landingDirection,
    )
      ? input.landingDirection
      : 'same location',
    nearestCity,
    gravityMps2: gravityAtRadius(radiusM),
    driftDeg: angularDriftDeg(
      input.earthAngleRad,
      input.objectAngleRad,
    ),
  };
}
