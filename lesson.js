import {
  EARTH_MASS_KG,
  EARTH_RADIUS_M,
  G,
  formatAcceleration,
  formatDistance,
  formatSpeed,
} from './physics.js';

const FALLBACK_SNAPSHOT = {
  phase: 'ready',
  mode: 'inertia',
  latitudeDeg: 35,
  launchLongitudeDeg: 0,
  altitudeM: 0,
  peakAltitudeM: 0,
  radiusM: EARTH_RADIUS_M,
  flightTimeSeconds: 0,
  verticalSpeedMps: 0,
  verticalAccelerationMps2: 0,
  touchdownVerticalSpeedMps: 0,
  throttle: 0.4,
  hoverThrottle: 0.327,
  spinMultiplier: 1,
  omegaRadS: 7.2921159e-5,
  groundSpeedMps: 381,
  syncSpeedMps: 381,
  objectSpeedMps: 381,
  landingRelativeSpeedMps: 0,
  combinedContactSpeedMps: 0,
  contactClassification: 'controlled',
  gravityMps2: 9.8,
  driftDeg: 0,
};

function fixed(value, digits = 3) {
  return Number(value).toLocaleString('en-US', {
    maximumFractionDigits: digits,
  });
}

export const LESSON_STAGES = [
  {
    key: 'ground-speed',
    title: 'You are already moving sideways',
    claim:
      'Before launch, you, the ground, and most of the atmosphere rotate eastward together.',
    formula: 'v = ωR cos(φ)',
    symbols: [
      ['v', 'sideways speed at the launch point'],
      ['ω', 'Earth’s angular rotation rate'],
      ['R', 'Earth’s radius'],
      ['φ', 'launch latitude'],
    ],
    substitution: snapshot =>
      `v = ${fixed(snapshot.omegaRadS, 7)} rad/s × ${formatDistance(EARTH_RADIUS_M)} × cos(${fixed(snapshot.latitudeDeg, 0)}°)`,
    result: snapshot => `v = ${formatSpeed(snapshot.groundSpeedMps)}`,
    meaning: snapshot =>
      `At launch you already carry ${formatSpeed(snapshot.groundSpeedMps)} eastward. Going upward does not automatically erase it.`,
  },
  {
    key: 'inertia',
    title: 'Going up does not cancel sideways motion',
    claim:
      'Newton’s first law says velocity continues unless a force changes it. A vertical launch force does not provide the enormous sideways braking needed to stop.',
    formula: 'pₓ = mvₓ,  ΣFₓ ≈ 0  ⇒  Δvₓ ≈ 0',
    symbols: [
      ['pₓ', 'sideways momentum'],
      ['m', 'object mass'],
      ['vₓ', 'sideways velocity'],
      ['ΣFₓ', 'net sideways force'],
    ],
    substitution: snapshot =>
      `vₓ(after launch) ≈ vₓ(before launch) = ${formatSpeed(snapshot.groundSpeedMps)}`,
    result: snapshot =>
      `Retained sideways speed ≈ ${formatSpeed(snapshot.objectSpeedMps)}`,
    meaning: snapshot =>
      snapshot.mode === 'hover'
        ? 'The selected hover mode is hypothetical: engines deliberately remove the inherited sideways speed.'
        : 'The object continues east with the launch site. This is why “straight up” is not stationary relative to space.',
  },
  {
    key: 'altitude',
    title: 'Higher altitude changes the required speed',
    claim:
      'A point farther from Earth’s axis travels a larger circle. To stay directly above the same ground point, it would need more sideways speed.',
    formula: 'v_sync = ω(R + h) cos(φ)',
    symbols: [
      ['v_sync', 'speed needed to remain above the same longitude'],
      ['h', 'altitude above the surface'],
      ['R + h', 'distance from Earth’s center'],
      ['φ', 'launch latitude'],
    ],
    substitution: snapshot =>
      `v_sync = ${fixed(snapshot.omegaRadS, 7)} × (${formatDistance(EARTH_RADIUS_M)} + ${formatDistance(snapshot.altitudeM)}) × cos(${fixed(snapshot.latitudeDeg, 0)}°)`,
    result: snapshot =>
      `Needed here: ${formatSpeed(snapshot.syncSpeedMps)}; inherited: ${formatSpeed(snapshot.groundSpeedMps)}`,
    meaning: snapshot => {
      const difference = Math.max(
        0,
        snapshot.syncSpeedMps - snapshot.groundSpeedMps,
      );
      return `At this altitude, perfect co-rotation would require about ${formatSpeed(difference)} more sideways speed. The visualization is scaled, but this geometric relationship is real.`;
    },
  },
  {
    key: 'gravity',
    title: 'The atmosphere ends; gravity does not',
    claim:
      'Space begins where the air becomes extremely thin, but Earth’s gravity still reaches far beyond that boundary.',
    formula: 'g(r) = GM / r²',
    symbols: [
      ['g(r)', 'gravitational acceleration at distance r'],
      ['G', 'universal gravitational constant'],
      ['M', 'Earth’s mass'],
      ['r', 'distance from Earth’s center'],
    ],
    substitution: snapshot =>
      `g = ${G.toExponential(4)} × ${EARTH_MASS_KG.toExponential(4)} / (${fixed(snapshot.radiusM, 0)} m)²`,
    result: snapshot => `g = ${formatAcceleration(snapshot.gravityMps2)}`,
    meaning: snapshot =>
      `Even at ${formatDistance(snapshot.altitudeM)} altitude, gravity is ${formatAcceleration(snapshot.gravityMps2)}. Without orbital speed or continuous thrust, the object falls back.`,
  },
  {
    key: 'hover',
    title: 'Throttle decides whether you rise or fall',
    claim:
      'Engine thrust acts upward while gravity acts downward. Hovering requires the two accelerations to balance.',
    formula: 'aᵣ = q a_engine − GM/r²',
    symbols: [
      ['aᵣ', 'net vertical acceleration'],
      ['q', 'throttle from zero to one'],
      ['a_engine', 'maximum engine acceleration'],
      ['GM/r²', 'gravity at the current radius'],
    ],
    substitution: snapshot =>
      `aᵣ = ${fixed(snapshot.throttle, 2)} × 30 m/s² − ${formatAcceleration(snapshot.gravityMps2)}`,
    result: snapshot =>
      `Net vertical acceleration = ${fixed(snapshot.verticalAccelerationMps2, 2)} m/s²; hover throttle ≈ ${fixed(snapshot.hoverThrottle * 100, 1)}%`,
    meaning: snapshot =>
      snapshot.mode === 'hover'
        ? 'The canceled-speed mode also requires deliberate sideways braking. Reaching space does not cancel either gravity or inherited motion.'
        : 'Inertia mode leaves sideways speed untouched while throttle changes only the radial motion.',
  },
  {
    key: 'landing',
    title: 'A safe landing requires speed matching',
    claim:
      'Arriving above another location is not enough. The object must match that moving ground before descending.',
    formula: 'v_contact = √(v_vertical² + v_sideways,relative²)',
    symbols: [
      ['v_contact', 'combined contact speed'],
      ['v_vertical', 'vertical speed at touchdown'],
      ['v_sideways,relative', 'sideways speed relative to the ground'],
    ],
    substitution: snapshot =>
      `v_contact = √(${fixed(snapshot.touchdownVerticalSpeedMps, 1)}² + ${fixed(snapshot.landingRelativeSpeedMps, 1)}²) m/s`,
    result: snapshot =>
      `Combined contact speed = ${formatSpeed(snapshot.combinedContactSpeedMps)} — ${(snapshot.contactClassification ?? 'dangerous').toUpperCase()}`,
    meaning: snapshot =>
      snapshot.mode === 'hover'
        ? `Earth can rotate underneath only after powered braking. Before descent, engines must match the destination ground speed; otherwise contact occurs sideways at about ${formatSpeed(snapshot.landingRelativeSpeedMps)}.`
        : 'Because the object keeps nearly the same shared sideways motion, it returns near the launch region instead of waiting motionless while Earth turns away.',
  },
];

export const INFO_CONTENT = {
  mode: {
    title: 'Two different physical assumptions',
    body:
      'Inertia mode keeps the launch speed you already had. Powered-hover mode imagines engines canceling it and supporting the object against gravity.',
  },
  'spin-rate': {
    title: 'Earth’s spin rate',
    body:
      'The slider accelerates the lesson so rotation is visible. The equations use Earth’s real angular rate multiplied by the displayed teaching factor.',
  },
  latitude: {
    title: 'Why latitude matters',
    body:
      'The equator traces the largest circle each day, so it moves fastest. Toward a pole, the circle shrinks and sideways speed approaches zero.',
  },
  longitude: {
    title: 'Launch longitude',
    body:
      'Longitude identifies the launch meridian. Touchdown longitude compares the object’s inertial angle with Earth’s rotation and wraps between 180°W and 180°E.',
  },
  'launch-speed': {
    title: 'Initial upward speed',
    body:
      'This is the radial speed at ignition. It helps determine peak altitude, but throttle and gravity continue changing the vertical speed afterward.',
  },
  throttle: {
    title: 'Live engine throttle',
    body:
      'Throttle controls upward engine acceleration while gravity always acts: aᵣ = q a_engine − GM / r². At zero throttle the engine is off.',
  },
  'hover-throttle': {
    title: 'Hover throttle',
    body:
      'Hover throttle is q_hover = (GM / r²) / a_engine. It falls slightly with altitude because gravity becomes weaker.',
  },
  'vertical-speed': {
    title: 'Vertical speed',
    body:
      'Positive vertical speed means rising; negative means descending. Land now uses bounded radial thrust to target a gentle descent without changing sideways speed.',
  },
  'contact-speed': {
    title: 'Combined contact speed',
    body:
      'The result combines perpendicular vertical and sideways-relative components: v_contact = √(v_vertical² + v_sideways,relative²).',
  },
  'landing-result': {
    title: 'What this result predicts',
    body:
      'Coordinates and speeds come from this no-atmosphere radial model. Real atmosphere, wind, terrain, fuel use, changing mass, and orbital steering are not included.',
  },
  trajectory: {
    title: 'Trajectory trail',
    body:
      'The coral line records the object’s visual path. It helps compare motion through space with the rotating launch marker.',
  },
  radii: {
    title: 'Radius guide lines',
    body:
      'These lines show the angular separation between the launch point and object as measured from Earth’s center.',
  },
  'ground-speed': {
    title: 'Ground speed at launch',
    body:
      'This is the real-world tangential speed of the surface at the selected latitude and teaching spin multiplier.',
  },
  'object-speed': {
    title: 'Object sideways speed',
    body:
      'In inertia mode it retains the launch site’s sideways speed in this simplified lesson. In powered hover mode, engines cancel it.',
  },
  drift: {
    title: 'Angular drift',
    body:
      'Drift is the angle between the rotating launch point and the object around Earth’s center, wrapped to the shorter direction.',
  },
  audio: {
    title: 'Scientific sonification',
    body:
      'These generated tones turn speed, altitude, and mode changes into sound. Sound does not travel through a vacuum; the audio is an educational display of otherwise silent data.',
  },
  'real-defaults': {
    title: 'Real Earth defaults',
    body:
      'Restores inertia mode, Earth’s real 1.0× rotation rate in the equations, play, and relaunch. Latitude, longitude, launch speed, and throttle remain selected as experiment choices.',
  },
};

export function getLessonView(index, snapshot = FALLBACK_SNAPSHOT) {
  const safeIndex = Math.min(
    LESSON_STAGES.length - 1,
    Math.max(0, Number(index) || 0),
  );
  const stage = LESSON_STAGES[safeIndex];
  return {
    ...stage,
    index: safeIndex,
    step: `Step ${safeIndex + 1} of ${LESSON_STAGES.length}`,
    substitution: stage.substitution(snapshot),
    result: stage.result(snapshot),
    meaning: stage.meaning(snapshot),
  };
}

export function initLesson({ root = document, target = window } = {}) {
  let currentStage = 0;
  let latest = FALLBACK_SNAPSHOT;
  let activeInfoButton = null;

  const panel = root.getElementById('lesson-panel');
  const openButton = root.getElementById('lesson-open');
  const closeButton = root.getElementById('lesson-close');
  const previousButton = root.getElementById('lesson-prev');
  const nextButton = root.getElementById('lesson-next');
  const popover = root.getElementById('info-popover');

  function render() {
    const view = getLessonView(currentStage, latest);
    root.getElementById('lesson-step').textContent = view.step;
    root.getElementById('lesson-title').textContent = view.title;
    root.getElementById('lesson-claim').textContent = view.claim;
    root.getElementById('lesson-equation').textContent = view.formula;
    root.getElementById('lesson-substitution').textContent = view.substitution;
    root.getElementById('lesson-result').textContent = view.result;
    root.getElementById('lesson-meaning').textContent = view.meaning;

    const symbolList = root.getElementById('lesson-symbols');
    symbolList.replaceChildren();
    for (const [symbol, definition] of view.symbols) {
      const term = root.createElement('dt');
      const description = root.createElement('dd');
      term.textContent = symbol;
      description.textContent = definition;
      symbolList.append(term, description);
    }

    previousButton.disabled = currentStage === 0;
    nextButton.textContent =
      currentStage === LESSON_STAGES.length - 1 ? 'Start again' : 'Next step';
  }

  function open() {
    panel.classList.add('open');
    panel.setAttribute('aria-hidden', 'false');
    root.body.classList.add('lesson-visible');
    render();
    closeButton.focus();
    emitLessonAction('open');
  }

  function close() {
    panel.classList.remove('open');
    panel.setAttribute('aria-hidden', 'true');
    root.body.classList.remove('lesson-visible');
    openButton.focus();
    emitLessonAction('close');
  }

  function emitLessonAction(value) {
    target.dispatchEvent(new CustomEvent('simulation:action', {
      detail: { type: 'lesson', value, at: Date.now() },
    }));
  }

  function emitStage() {
    const stage = LESSON_STAGES[currentStage];
    target.dispatchEvent(new CustomEvent('lesson:stage', {
      detail: { index: currentStage, title: stage.title, at: Date.now() },
    }));
  }

  function next() {
    currentStage =
      currentStage === LESSON_STAGES.length - 1 ? 0 : currentStage + 1;
    render();
    emitStage();
  }

  function previous() {
    currentStage = Math.max(0, currentStage - 1);
    render();
    emitStage();
  }

  function closePopover() {
    if (activeInfoButton) {
      activeInfoButton.setAttribute('aria-expanded', 'false');
    }
    activeInfoButton = null;
    popover.hidden = true;
    popover.replaceChildren();
  }

  function openPopover(button) {
    const content = INFO_CONTENT[button.dataset.info];
    if (!content) return;
    if (activeInfoButton === button) {
      closePopover();
      return;
    }
    closePopover();
    activeInfoButton = button;
    button.setAttribute('aria-expanded', 'true');

    const title = root.createElement('strong');
    const body = root.createElement('span');
    title.textContent = content.title;
    body.textContent = content.body;
    popover.append(title, body);
    popover.hidden = false;

    const trigger = button.getBoundingClientRect();
    const box = popover.getBoundingClientRect();
    const margin = 12;
    const left = Math.min(
      target.innerWidth - box.width - margin,
      Math.max(margin, trigger.left - box.width - 8),
    );
    let top = trigger.bottom + 7;
    if (top + box.height > target.innerHeight - margin) {
      top = Math.max(margin, trigger.top - box.height - 7);
    }
    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
  }

  openButton.addEventListener('click', open);
  closeButton.addEventListener('click', close);
  previousButton.addEventListener('click', previous);
  nextButton.addEventListener('click', next);

  for (const button of root.querySelectorAll('[data-info]')) {
    button.addEventListener('click', event => {
      event.preventDefault();
      event.stopPropagation();
      openPopover(button);
    });
  }

  target.addEventListener('simulation:update', event => {
    latest = event.detail;
    render();
  });

  root.addEventListener('click', event => {
    if (!popover.hidden && !popover.contains(event.target)) closePopover();
  });
  root.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      if (!popover.hidden) closePopover();
      else if (panel.classList.contains('open')) close();
    }
  });

  render();
  return { open, close, next, previous, render };
}
