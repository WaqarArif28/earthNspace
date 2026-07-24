import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { getRealEarthDefaults } from './defaults.js';
import {
  EARTH_OMEGA_RAD_S,
  EARTH_RADIUS_M,
  buildPhysicsSnapshot,
  formatAcceleration,
  formatDistance,
  formatSpeed,
  gravityAtRadius,
  tangentialSpeed,
} from './physics.js';
import {
  createFlightState,
  hoverThrottle,
  igniteFlight,
  radialAcceleration,
  requestLanding,
  stepFlight,
} from './flight.js';
import {
  haversineDistanceM,
  landingCoordinates,
  landingDirection,
  nearestReferenceCity,
  wrapLongitudeDeg,
} from './geography.js';
import { initAudio } from './audio.js';
import { initLesson } from './lesson.js';
import { initRecorder } from './recorder.js';

// ---------- constants ----------
const EARTH_RADIUS = 5;
const BASE_OMEGA = 0.22; // rad/s, artistic (not real-time) angular speed at slider = 1
const SIMULATION_TIME_SCALE = 20;
const TRAIL_MAX = 600;

// ---------- state ----------
const state = {
  omegaMult: 1,
  latDeg: 35,
  launchLongitudeDeg: 0,
  launchSpeedMps: 500,
  throttle: 0.4,
  mode: 'inertia', // 'inertia' | 'hover'
  playing: true,
  showTrail: true,
  showRadii: true,
  earthAngle: 0,      // current rotation angle of Earth (rad)
  objectAngle: 0,      // object longitude in the visual inertial frame
  physicsEarthAngle: 0,
  physicsObjectAngle: 0,
  objectTangentialSpeedMps: 0,
  flight: createFlightState(),
  touchdown: null,
};

// ---------- renderer / scene / camera ----------
const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.1, 500);
camera.position.set(16, 11, 16);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 8;
controls.maxDistance = 60;
controls.target.set(0, 0, 0);

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

// ---------- lighting ----------
scene.add(new THREE.AmbientLight(0x556677, 0.9));
const sun = new THREE.DirectionalLight(0xffffff, 1.6);
sun.position.set(-14, 8, 10);
scene.add(sun);

// ---------- starfield ----------
{
  const starCount = 2200;
  const positions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const r = 120 + Math.random() * 260;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.cos(phi);
    positions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({ color: 0xaab4c0, size: 0.55, sizeAttenuation: true });
  scene.add(new THREE.Points(geo, mat));
}

// ---------- earth texture (procedural) ----------
function makeEarthTexture() {
  const w = 1024, h = 512;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');

  const oceanGrad = ctx.createLinearGradient(0, 0, 0, h);
  oceanGrad.addColorStop(0, '#0f3f5c');
  oceanGrad.addColorStop(0.5, '#155a78');
  oceanGrad.addColorStop(1, '#0f3f5c');
  ctx.fillStyle = oceanGrad;
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#3a7d54';
  function blob(cx, cy, rx, ry, rot) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  blob(190, 170, 70, 110, 0.1);
  blob(230, 330, 55, 90, -0.15);
  blob(500, 150, 95, 60, 0.05);
  blob(520, 260, 60, 70, 0.2);
  blob(560, 340, 50, 45, -0.1);
  blob(760, 150, 100, 70, -0.05);
  blob(820, 300, 65, 95, 0.15);
  blob(880, 130, 45, 35, 0.3);
  blob(950, 380, 40, 30, 0);

  ctx.strokeStyle = 'rgba(255,255,255,0.10)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 12; i++) {
    const x = (i / 12) * w;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
  }
  for (let i = 1; i < 6; i++) {
    const y = (i / 6) * h;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ---------- earth group ----------
const earthGroup = new THREE.Group();
scene.add(earthGroup);

const earthMesh = new THREE.Mesh(
  new THREE.SphereGeometry(EARTH_RADIUS, 64, 64),
  new THREE.MeshStandardMaterial({ map: makeEarthTexture(), roughness: 0.85, metalness: 0.05 })
);
earthGroup.add(earthMesh);

const atmosphere = new THREE.Mesh(
  new THREE.SphereGeometry(EARTH_RADIUS * 1.045, 48, 48),
  new THREE.MeshBasicMaterial({ color: 0x5fd6ff, transparent: true, opacity: 0.08, side: THREE.BackSide })
);
earthGroup.add(atmosphere);

// axis line
{
  const axisGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(0, -EARTH_RADIUS * 1.5, 0),
    new THREE.Vector3(0, EARTH_RADIUS * 1.5, 0),
  ]);
  const axisMat = new THREE.LineBasicMaterial({ color: 0x4a5560, transparent: true, opacity: 0.5 });
  scene.add(new THREE.Line(axisGeo, axisMat));
}

// launch marker (child of earthGroup so it rotates with the planet)
const launchMarker = new THREE.Mesh(
  new THREE.SphereGeometry(0.14, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0x3ddad0 })
);
earthGroup.add(launchMarker);

const launchGlow = new THREE.Mesh(
  new THREE.SphereGeometry(0.26, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0x3ddad0, transparent: true, opacity: 0.25 })
);
earthGroup.add(launchGlow);

const landingMarker = new THREE.Mesh(
  new THREE.SphereGeometry(0.17, 16, 16),
  new THREE.MeshBasicMaterial({
    color: 0xffd166,
  }),
);
landingMarker.visible = false;
earthGroup.add(landingMarker);

// object marker (world space — NOT a child of earthGroup, since its motion is what we're modeling)
const objectMarker = new THREE.Mesh(
  new THREE.SphereGeometry(0.16, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xff7a5c })
);
scene.add(objectMarker);

const objectGlow = new THREE.Mesh(
  new THREE.SphereGeometry(0.3, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0xff7a5c, transparent: true, opacity: 0.25 })
);
scene.add(objectGlow);

// radius guide lines (center -> launch marker, center -> object)
const radiusMatTeal = new THREE.LineDashedMaterial({ color: 0x3ddad0, dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: 0.55 });
const radiusMatCoral = new THREE.LineDashedMaterial({ color: 0xff7a5c, dashSize: 0.25, gapSize: 0.18, transparent: true, opacity: 0.55 });
const radiusGeoTeal = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const radiusGeoCoral = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const radiusLineTeal = new THREE.Line(radiusGeoTeal, radiusMatTeal);
const radiusLineCoral = new THREE.Line(radiusGeoCoral, radiusMatCoral);
radiusLineTeal.computeLineDistances();
radiusLineCoral.computeLineDistances();
scene.add(radiusLineTeal, radiusLineCoral);

// altitude connector (launch marker -> object, thin solid)
const altGeo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3()]);
const altMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.28 });
const altLine = new THREE.Line(altGeo, altMat);
scene.add(altLine);

// trajectory trail
const trailPositions = new Float32Array(TRAIL_MAX * 3);
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
trailGeo.setDrawRange(0, 0);
const trailMat = new THREE.LineBasicMaterial({ color: 0xff9d7f, transparent: true, opacity: 0.7 });
const trailLine = new THREE.Line(trailGeo, trailMat);
scene.add(trailLine);
let trailCount = 0;

// ---------- helpers ----------
function positionOnSphere(radius, latRad, lonRad) {
  return new THREE.Vector3(
    radius * Math.cos(latRad) * Math.cos(lonRad),
    radius * Math.sin(latRad),
    radius * Math.cos(latRad) * Math.sin(lonRad)
  );
}

function visualRadiusFor(altitudeM) {
  const maxAltitudeM = EARTH_RADIUS_M * 9;
  const normalized = Math.log1p(
    Math.max(0, altitudeM) / 100_000,
  ) / Math.log1p(maxAltitudeM / 100_000);
  return EARTH_RADIUS * (1 + Math.min(1, normalized) * 4);
}

function resetLaunch() {
  const launchLongitudeRad = THREE.MathUtils.degToRad(
    state.launchLongitudeDeg,
  );
  state.objectAngle = state.earthAngle + launchLongitudeRad;
  state.physicsEarthAngle = 0;
  state.physicsObjectAngle = 0;
  state.objectTangentialSpeedMps = 0;
  state.flight = createFlightState();
  state.touchdown = null;
  lastThrottleEventPercent = null;
  lastThrottleEventAt = -Infinity;
  trailCount = 0;
  trailGeo.setDrawRange(0, 0);
  landingMarker.visible = false;
  document.getElementById('landing-result').hidden = true;
  updateFlightUi();
}

// ---------- UI wiring ----------
function emitAction(type, value) {
  window.dispatchEvent(new CustomEvent('simulation:action', {
    detail: { type, value, at: Date.now() },
  }));
}

let lastThrottleEventPercent = null;
let lastThrottleEventAt = -Infinity;

window.onOmega = (v) => {
  if (state.flight.phase !== 'ready') return;
  state.omegaMult = parseFloat(v);
  document.getElementById('val-omega').textContent =
    `${state.omegaMult.toFixed(1)}×`;
  emitAction('parameter', { name: 'spinMultiplier', value: state.omegaMult });
};
window.onLat = (v) => {
  if (state.flight.phase !== 'ready') return;
  state.latDeg = parseFloat(v);
  const d = document.getElementById('val-lat');
  d.textContent =
    `${Math.abs(state.latDeg).toFixed(0)}°${state.latDeg >= 0 ? 'N' : 'S'}`;
  resetLaunch();
  emitAction('parameter', { name: 'latitudeDeg', value: state.latDeg });
};
window.onLongitude = (v) => {
  if (state.flight.phase !== 'ready') return;
  state.launchLongitudeDeg = wrapLongitudeDeg(v);
  document.getElementById('val-longitude').textContent =
    `${state.launchLongitudeDeg.toFixed(0)}°`;
  resetLaunch();
  emitAction('parameter', {
    name: 'launchLongitudeDeg',
    value: state.launchLongitudeDeg,
  });
};
window.onLaunchSpeed = (v) => {
  if (state.flight.phase !== 'ready') return;
  state.launchSpeedMps = Math.min(
    7_000,
    Math.max(0, Number(v) || 0),
  );
  document.getElementById('val-launch-speed').textContent =
    `${state.launchSpeedMps.toLocaleString('en-US')} m/s`;
  emitAction('parameter', {
    name: 'launchSpeedMps',
    value: state.launchSpeedMps,
  });
};
window.setLaunchSpeedPreset = (speedMps) => {
  if (state.flight.phase !== 'ready') return;
  const input = document.getElementById('sl-launch-speed');
  input.value = String(speedMps);
  window.onLaunchSpeed(speedMps);
  emitAction('launch-speed-preset', speedMps);
};
window.onThrottle = (v) => {
  state.throttle = Math.min(1, Math.max(0, (Number(v) || 0) / 100));
  const percent = Math.round(state.throttle * 100);
  document.getElementById('val-throttle').textContent =
    `${percent}%`;
  const now = performance.now();
  if (
    lastThrottleEventPercent === null ||
    Math.abs(percent - lastThrottleEventPercent) >= 5 ||
    now - lastThrottleEventAt >= 500
  ) {
    lastThrottleEventPercent = percent;
    lastThrottleEventAt = now;
    emitAction('throttle', percent);
  }
};
window.setMode = (m) => {
  if (state.flight.phase !== 'ready') return;
  state.mode = m;
  document.getElementById('btn-mode-inertia').classList.toggle('active', m === 'inertia');
  document.getElementById('btn-mode-hover').classList.toggle('active', m === 'hover');
  document.getElementById('btn-mode-hover').classList.toggle('mode-hover', m === 'hover');
  document.getElementById('btn-mode-inertia').setAttribute(
    'aria-pressed',
    String(m === 'inertia'),
  );
  document.getElementById('btn-mode-hover').setAttribute(
    'aria-pressed',
    String(m === 'hover'),
  );
  resetLaunch();
  emitAction('mode', m);
};
window.setView = (v) => {
  ['orbit', 'top', 'side'].forEach(id =>
    document.getElementById('btn-view-' + id).classList.toggle('active', id === v)
  );
  ['orbit', 'top', 'side'].forEach(id =>
    document.getElementById(`btn-view-${id}`).setAttribute(
      'aria-pressed',
      String(id === v),
    )
  );
  const dist = camera.position.length() || 22;
  if (v === 'top') animateCamera(new THREE.Vector3(0.001, dist, 0.001));
  if (v === 'side') animateCamera(new THREE.Vector3(dist, 0, 0));
  if (v === 'orbit') animateCamera(new THREE.Vector3(16, 11, 16));
  emitAction('view', v);
};
window.toggleTrail = (checked) => {
  state.showTrail = checked;
  trailLine.visible = checked;
  emitAction('trail', checked);
};
window.toggleRadii = (checked) => {
  state.showRadii = checked;
  radiusLineTeal.visible = checked;
  radiusLineCoral.visible = checked;
  altLine.visible = checked;
  emitAction('radii', checked);
};
window.togglePlay = () => {
  state.playing = !state.playing;
  document.getElementById('btn-play').textContent = state.playing ? 'Pause' : 'Play';
  emitAction('play', state.playing);
};
window.resetLaunch = () => {
  resetLaunch();
  emitAction('relaunch', true);
};
window.ignite = () => {
  if (state.flight.phase !== 'ready') return;
  state.flight = igniteFlight(state.flight, state.launchSpeedMps);
  state.physicsEarthAngle = 0;
  state.physicsObjectAngle = 0;
  state.objectTangentialSpeedMps = state.mode === 'hover'
    ? 0
    : tangentialSpeed(
        EARTH_OMEGA_RAD_S * state.omegaMult,
        EARTH_RADIUS_M,
        state.latDeg,
      );
  updateFlightUi();
  emitAction('ignite', {
    launchSpeedMps: state.launchSpeedMps,
    throttle: state.throttle,
    latitudeDeg: state.latDeg,
    longitudeDeg: state.launchLongitudeDeg,
  });
};
window.landNow = () => {
  if (!['flying', 'landing'].includes(state.flight.phase)) return;
  state.flight = requestLanding(state.flight);
  updateFlightUi();
  emitAction('land', true);
};
window.useRealEarthDefaults = () => {
  Object.assign(state, getRealEarthDefaults(state));
  document.getElementById('sl-omega').value = '1';
  document.getElementById('val-omega').textContent = '1.0×';
  document.getElementById('btn-play').textContent = 'Pause';
  document.getElementById('btn-mode-inertia').classList.add('active');
  document
    .getElementById('btn-mode-hover')
    .classList.remove('active', 'mode-hover');
  document
    .getElementById('btn-mode-inertia')
    .setAttribute('aria-pressed', 'true');
  document
    .getElementById('btn-mode-hover')
    .setAttribute('aria-pressed', 'false');
  resetLaunch();
  emitAction('defaults', {
    mode: state.mode,
    spinMultiplier: state.omegaMult,
  });
};

let camAnimFrom = null, camAnimTo = null, camAnimT = 1;
function animateCamera(target) {
  camAnimFrom = camera.position.clone();
  camAnimTo = target;
  camAnimT = 0;
}

function updateFlightUi() {
  const phase = state.flight.phase;
  const ready = phase === 'ready';
  const airborne = ['flying', 'landing'].includes(phase);
  const labels = {
    ready: 'Ready for ignition',
    flying: 'Powered flight',
    landing: 'Vertical landing burn active',
    landed: 'Touchdown complete',
    'range-exceeded': 'Model range exceeded — relaunch',
  };
  setText('flight-status', labels[phase] ?? phase);
  document.getElementById('btn-ignite').disabled = !ready;
  document.getElementById('btn-land').disabled =
    !airborne || phase === 'landing';
  for (const id of [
    'sl-omega',
    'sl-lat',
    'sl-longitude',
    'sl-launch-speed',
    'preset-speed-low',
    'preset-speed-high',
    'preset-speed-space',
    'btn-mode-inertia',
    'btn-mode-hover',
  ]) {
    document.getElementById(id).disabled = !ready;
  }
  const requiredHover = hoverThrottle(state.flight.radiusM);
  setText(
    'hover-throttle-value',
    `${Math.round(requiredHover * 100)}%`,
  );
  document.getElementById('hover-throttle-marker').style.left =
    `${requiredHover * 100}%`;
}

function formatCoordinate(latitudeDeg, longitudeDeg) {
  const latitude = `${Math.abs(latitudeDeg).toFixed(2)}°${
    latitudeDeg >= 0 ? 'N' : 'S'
  }`;
  const longitude = `${Math.abs(longitudeDeg).toFixed(2)}°${
    longitudeDeg >= 0 ? 'E' : 'W'
  }`;
  return `${latitude}, ${longitude}`;
}

function renderLandingResult(snapshot) {
  setText(
    'result-launch',
    formatCoordinate(snapshot.latitudeDeg, snapshot.launchLongitudeDeg),
  );
  setText(
    'result-landing',
    formatCoordinate(snapshot.latitudeDeg, snapshot.landingLongitudeDeg),
  );
  const city = snapshot.nearestCity;
  setText(
    'result-city',
    city
      ? `${city.name}, ${city.country} (${formatDistance(city.distanceM)})`
      : 'No reference city',
  );
  setText(
    'result-distance',
    `${formatDistance(snapshot.surfaceDistanceM)} ${snapshot.landingDirection}`,
  );
  setText('result-angle', `${snapshot.driftDeg.toFixed(3)}°`);
  setText(
    'result-vertical-speed',
    formatSpeed(snapshot.touchdownVerticalSpeedMps),
  );
  setText(
    'result-sideways-speed',
    formatSpeed(snapshot.landingRelativeSpeedMps),
  );
  setText(
    'result-contact-speed',
    formatSpeed(snapshot.combinedContactSpeedMps),
  );
  setText(
    'result-classification',
    snapshot.contactClassification.toUpperCase(),
  );
  setText(
    'result-consequence',
    snapshot.contactClassification === 'controlled'
      ? 'The vertical and sideways contact speeds are within this lesson’s controlled thresholds.'
      : snapshot.mode === 'hover'
        ? 'Earth rotated underneath, but the object did not match the destination’s eastward ground speed. Touchdown is unsafe.'
        : 'The landing command was too late to reduce the contact speed to a controlled value.',
  );
  document.getElementById('landing-result').hidden = false;
}

function finalizeTouchdown(baseSnapshot) {
  if (state.touchdown) return state.touchdown;
  const landing = landingCoordinates({
    latitudeDeg: state.latDeg,
    launchLongitudeDeg: state.launchLongitudeDeg,
    objectAngleRad: state.physicsObjectAngle,
    earthAngleRad: state.physicsEarthAngle,
  });
  const launch = {
    latitudeDeg: state.latDeg,
    longitudeDeg: state.launchLongitudeDeg,
  };
  const nearestCity = nearestReferenceCity(landing);
  const snapshot = buildPhysicsSnapshot({
    ...baseSnapshot,
    phase: 'landed',
    latitudeDeg: state.latDeg,
    launchLongitudeDeg: state.launchLongitudeDeg,
    landingLongitudeDeg: landing.longitudeDeg,
    earthAngleRad: state.physicsEarthAngle,
    objectAngleRad: state.physicsObjectAngle,
    surfaceDistanceM: haversineDistanceM(launch, landing),
    landingDirection: landingDirection(
      state.launchLongitudeDeg,
      landing.longitudeDeg,
    ),
    nearestCity,
    touchdownVerticalSpeedMps:
      state.flight.touchdownVerticalSpeedMps,
  });
  state.touchdown = snapshot;
  const landingLongitudeRad = THREE.MathUtils.degToRad(
    landing.longitudeDeg,
  );
  landingMarker.position.copy(
    positionOnSphere(
      EARTH_RADIUS * 1.015,
      THREE.MathUtils.degToRad(state.latDeg),
      landingLongitudeRad,
    ),
  );
  landingMarker.visible = true;
  renderLandingResult(snapshot);
  updateFlightUi();
  emitAction('touchdown', snapshot);
  return snapshot;
}

// ---------- main loop ----------
const clock = new THREE.Clock();

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value;
}

function updateReadout(physics) {
  setText('ro-ground', formatSpeed(physics.groundSpeedMps));
  setText('ro-object', formatSpeed(physics.objectSpeedMps));
  setText('ro-drift', `${physics.driftDeg.toFixed(1)}°`);
  setText('ro-altitude', formatDistance(physics.altitudeM));
  setText(
    'ro-vertical-speed',
    `${physics.verticalSpeedMps >= 0 ? '↑' : '↓'} ${formatSpeed(
      Math.abs(physics.verticalSpeedMps),
    )}`,
  );
  setText(
    'ro-vertical-acceleration',
    formatAcceleration(Math.abs(physics.verticalAccelerationMps2)),
  );
  setText('ro-flight-time', `${physics.flightTimeSeconds.toFixed(1)} s`);
  setText('ro-peak-altitude', formatDistance(physics.peakAltitudeM));
  setText('ro-gravity', formatAcceleration(physics.gravityMps2));
}

let lastPhysicsDispatch = 0;

function tick() {
  const dt = Math.min(clock.getDelta(), 0.05);
  const previousPhase = state.flight.phase;

  if (state.playing) {
    state.earthAngle += BASE_OMEGA * state.omegaMult * dt;
    if (['flying', 'landing'].includes(state.flight.phase)) {
      state.physicsEarthAngle +=
        EARTH_OMEGA_RAD_S * state.omegaMult * dt * SIMULATION_TIME_SCALE;
      state.flight = stepFlight(state.flight, {
        dtSeconds: dt * SIMULATION_TIME_SCALE,
        throttle: state.throttle,
      });
      if (state.mode === 'inertia') {
        const radiusRatio =
          EARTH_RADIUS_M / Math.max(EARTH_RADIUS_M, state.flight.radiusM);
        state.physicsObjectAngle +=
          EARTH_OMEGA_RAD_S *
          state.omegaMult *
          radiusRatio *
          dt *
          SIMULATION_TIME_SCALE;
        state.objectAngle +=
          BASE_OMEGA * state.omegaMult * radiusRatio * dt;
      }
    }
  }
  earthGroup.rotation.y = state.earthAngle;

  const latRad = THREE.MathUtils.degToRad(state.latDeg);
  const launchLongitudeRad = THREE.MathUtils.degToRad(
    state.launchLongitudeDeg,
  );

  // Launch and landing markers are Earth children, so they rotate with it.
  launchMarker.position.copy(
    positionOnSphere(
      EARTH_RADIUS * 1.01,
      latRad,
      launchLongitudeRad,
    ),
  );
  launchGlow.position.copy(launchMarker.position);

  const launchWorldAngle = state.earthAngle + launchLongitudeRad;
  if (state.flight.phase === 'ready') {
    state.objectAngle = launchWorldAngle;
  } else if (state.flight.phase === 'landed' && state.touchdown) {
    state.objectAngle =
      state.earthAngle +
      THREE.MathUtils.degToRad(state.touchdown.landingLongitudeDeg);
  }
  const altitudeM = Math.max(
    0,
    state.flight.radiusM - EARTH_RADIUS_M,
  );
  const altitude = visualRadiusFor(altitudeM);
  const objectAngle = state.objectAngle;
  const objPos = positionOnSphere(altitude, latRad, objectAngle);
  objectMarker.position.copy(objPos);
  objectGlow.position.copy(objPos);

  // world position of launch marker for guide lines
  const launchWorldPos = positionOnSphere(EARTH_RADIUS * 1.01, latRad, launchWorldAngle);

  radiusGeoTeal.setFromPoints([new THREE.Vector3(0, 0, 0), launchWorldPos]);
  radiusGeoTeal.attributes.position.needsUpdate = true;
  radiusLineTeal.computeLineDistances();

  radiusGeoCoral.setFromPoints([new THREE.Vector3(0, 0, 0), objPos]);
  radiusGeoCoral.attributes.position.needsUpdate = true;
  radiusLineCoral.computeLineDistances();

  altGeo.setFromPoints([launchWorldPos, objPos]);
  altGeo.attributes.position.needsUpdate = true;

  // trail
  if (
    state.playing &&
    state.showTrail &&
    ['flying', 'landing'].includes(state.flight.phase)
  ) {
    const idx = trailCount % TRAIL_MAX;
    trailPositions[idx * 3] = objPos.x;
    trailPositions[idx * 3 + 1] = objPos.y;
    trailPositions[idx * 3 + 2] = objPos.z;
    trailCount++;
    trailGeo.setDrawRange(0, Math.min(trailCount, TRAIL_MAX));
    trailGeo.attributes.position.needsUpdate = true;
  }

  const verticalAccelerationMps2 =
    state.flight.phase === 'landing'
      ? state.flight.landingAccelerationMps2 -
        gravityAtRadius(state.flight.radiusM)
      : ['flying'].includes(state.flight.phase)
        ? radialAcceleration(state.flight.radiusM, state.throttle)
        : 0;
  let physics = buildPhysicsSnapshot({
    phase: state.flight.phase,
    latitudeDeg: state.latDeg,
    launchLongitudeDeg: state.launchLongitudeDeg,
    altitudeM,
    peakAltitudeM: state.flight.peakAltitudeM,
    flightTimeSeconds: state.flight.elapsedSeconds,
    verticalSpeedMps: state.flight.radialVelocityMps,
    verticalAccelerationMps2,
    touchdownVerticalSpeedMps:
      state.flight.touchdownVerticalSpeedMps,
    throttle: state.throttle,
    hoverThrottle: hoverThrottle(state.flight.radiusM),
    ascentProgress: Math.min(1, altitudeM / 1_000_000),
    spinMultiplier: state.omegaMult,
    earthAngleRad: state.physicsEarthAngle,
    objectAngleRad: state.physicsObjectAngle,
    mode: state.mode,
  });
  if (
    previousPhase !== 'landed' &&
    state.flight.phase === 'landed'
  ) {
    physics = finalizeTouchdown(physics);
  }
  updateReadout(physics);
  updateFlightUi();

  const now = performance.now();
  if (now - lastPhysicsDispatch >= 100) {
    lastPhysicsDispatch = now;
    window.dispatchEvent(new CustomEvent('simulation:update', {
      detail: physics,
    }));
  }

  // camera animation
  if (camAnimT < 1) {
    camAnimT = Math.min(camAnimT + dt / 0.9, 1);
    const e = 1 - Math.pow(1 - camAnimT, 3);
    camera.position.lerpVectors(camAnimFrom, camAnimTo, e);
  }

  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(tick);
}

const audio = initAudio();
initLesson();
initRecorder({
  canvas,
  getAudioStream: audio.getRecordingStream,
});
resetLaunch();
tick();
