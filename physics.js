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

  return {
    mode,
    ascentProgress: clampFinite(input.ascentProgress, 0, 1, 0),
    latitudeDeg,
    altitudeM,
    radiusM,
    spinMultiplier,
    omegaRadS,
    groundSpeedMps,
    syncSpeedMps,
    objectSpeedMps,
    landingRelativeSpeedMps: relativeLandingSpeed(
      groundSpeedMps,
      objectSpeedMps,
    ),
    gravityMps2: gravityAtRadius(radiusM),
    driftDeg: angularDriftDeg(
      input.earthAngleRad,
      input.objectAngleRad,
    ),
  };
}
