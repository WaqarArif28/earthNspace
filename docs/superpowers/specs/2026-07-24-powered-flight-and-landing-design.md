# Powered Flight and Landing Design

## Purpose

Extend the Earth-inertia lesson so a learner can ignite the object, control its
vertical motion, command a landing, and see the calculated touchdown location
and consequences in both sideways-motion modes.

The feature must keep the lesson scientifically honest without claiming to be a
complete spacecraft simulator. It models radial flight above a rotating
spherical Earth with central gravity and a deliberately simplified engine. It
omits atmosphere, wind, terrain, changing vehicle mass, fuel limits, and
steering into orbit.

## Learning goals

The learner should be able to observe that:

1. Launching vertically does not erase Earth's inherited sideways velocity.
2. Gravity continues above the atmosphere and weakens with distance.
3. Engine thrust, not altitude alone, determines whether the object rises,
   hovers, or falls.
4. Keeping the launch site's sideways speed returns the object near the launch
   region in this radial model.
5. Canceling sideways speed lets Earth rotate underneath, but creates a large
   sideways velocity mismatch at touchdown.
6. Reaching a different longitude is not equivalent to making a safe landing.

## Flight interaction

The simulation has four phases:

### Ready

- The object rests on the selected launch point.
- The learner selects inertia or canceled-speed mode.
- Launch latitude and longitude are adjustable.
- A launch-speed slider sets the initial upward velocity.
- Three labeled launch-speed presets set useful beginner values without
  removing continuous control.
- The live throttle can be positioned before ignition.

### Powered flight

- `Ignite` starts the flight with the selected upward speed.
- Throttle controls upward engine acceleration while gravity always acts.
- Zero throttle means no engine thrust.
- A dynamically marked hover throttle shows the thrust required to balance
  gravity at the current altitude.
- Launch coordinates and sideways mode lock after ignition.
- Earth continues rotating throughout the flight.

### Landing

- `Land now` is available whenever the object is airborne.
- The command immediately engages a vertical-only landing controller.
- The controller first arrests upward motion, then descends, and targets a low
  vertical touchdown speed.
- It never changes the object's sideways velocity.
- The interface explicitly identifies this as a powered vertical landing burn,
  not free hovering or a free descent.
- The learner may instead leave throttle at zero and allow an uncontrolled
  gravitational descent, which can produce a dangerous vertical impact.

### Touchdown

- Touchdown occurs when the object's radius reaches Earth's surface.
- The object stops and a landing marker remains attached to the rotating Earth.
- Flight controls stop affecting the completed flight.
- A result card explains the destination and impact consequences.
- `Relaunch` restores the ready phase with the selected experiment settings.

## Physics model

### Vertical motion

Let:

- `r` be distance from Earth's center;
- `v_r` be radial velocity, positive upward;
- `μ = GM`;
- `a_engine` be the engine's maximum thrust-to-mass acceleration;
- `q` be normalized throttle from 0 to 1.

The radial acceleration is:

`a_r = q a_engine - μ / r²`

The integrator advances radial velocity and radius using a bounded time step.
The radius may never pass below Earth's surface.

The first release uses:

- launch-speed range `0` to `7,000 m/s`;
- presets `500 m/s` (low flight), `2,000 m/s` (high flight), and `5,000 m/s`
  (spaceflight-scale);
- maximum engine acceleration `30 m/s²`, so surface hover is about 33% throttle;
- a simulation range limit of ten Earth radii. Reaching the limit pauses the
  flight with a clear "model range exceeded" message rather than silently
  clamping the trajectory.

The displayed hover throttle is:

`q_hover = (μ / r²) / a_engine`

The launch-speed slider supplies the initial `v_r`. The former artificial
maximum-altitude control is removed; peak altitude becomes a measured result of
initial speed, throttle, gravity, and flight time.

The landing controller is a transparent vertical autopilot. It derives a
bounded target descent speed from remaining altitude and may rotate the
idealized vehicle to command radial acceleration inward or outward, limited to
`30 m/s²` in either direction. This lets `Land now` arrest an ascent immediately
without changing east-west velocity. It targets at most `5 m/s` downward at
contact, but it does not guarantee a gentle landing when commanded too late to
stop. The interface reports when it is active. Vehicle attitude, fuel use, and
vehicle mass change are outside this lesson's scope.

### Sideways motion

The launch site tangential speed is:

`v_ground = ωR cos(φ)`

where `ω` is Earth's angular speed, `R` is Earth radius, and `φ` is launch
latitude.

In inertia mode, the object retains `v_ground` as its simplified inertial
tangential speed. At radius `r`, its angular rate around the spin axis is:

`ω_object = v_ground / (r cos(φ))`

In canceled-speed mode, inertial tangential speed is zero and the object's
inertial longitude remains fixed while Earth rotates beneath it.

The model constrains latitude to the selected launch latitude so the lesson can
isolate east-west rotation. It does not claim to integrate a complete
three-dimensional orbital plane.

### Touchdown coordinates and distance

The launch longitude slider uses degrees east in the range `-180°` to `180°`.
At touchdown:

`landing longitude = wrap(object inertial longitude - Earth rotation angle)`

The touchdown latitude remains the selected launch latitude. Surface distance
between launch and landing coordinates uses the haversine formula on a
spherical Earth. The signed wrapped longitude difference determines east or
west direction.

A bundled, offline list of recognizable world cities supplies a nearest
reference city using great-circle distance. The result must say "nearest
reference city" rather than implying exhaustive geographic reverse geocoding.

### Impact consequences

Ground-relative sideways speed is:

`v_sideways,relative = |v_ground(destination) - v_object|`

Combined contact speed is:

`v_contact = √(v_vertical² + v_sideways,relative²)`

The result classifies contact using documented instructional thresholds:

- controlled: vertical speed is at most `5 m/s` and sideways-relative speed is
  at most `10 m/s`;
- dangerous: the controlled limits are exceeded but combined contact speed is
  below `100 m/s`;
- catastrophic: combined contact speed is `100 m/s` or greater.

The exact component values are always shown so the classification does not
replace the calculation. In canceled-speed mode, the result must emphasize that
reaching another longitude still leaves the object moving dangerously relative
to the eastward ground unless engines first match its speed.

## Interface

The existing visual language and right-side control panel remain. New controls
and readouts are grouped by flight phase rather than added as an unrelated
dashboard.

### Controls

- Launch longitude slider, default `0°` Greenwich.
- Launch-speed slider with units.
- Three launch-speed preset buttons.
- Live throttle slider from 0% to 100%.
- Hover-throttle marker and current required hover percentage.
- `Ignite`, `Land now`, and `Relaunch` buttons.
- Existing inertia/canceled-speed mode, Earth spin, latitude, view, trail,
  guide, recording, and sound controls.

Every new scientific control receives an accessible information button with a
plain-language explanation.

### Live readouts

- flight phase;
- flight time;
- altitude;
- vertical speed;
- vertical acceleration;
- throttle and hover throttle;
- peak altitude;
- inherited/object sideways speed;
- angular drift.

### Touchdown result

The result card contains:

- launch and landing latitude/longitude;
- nearest reference city and its distance from touchdown;
- surface displacement and east/west direction;
- angular displacement;
- flight time and peak altitude;
- vertical touchdown speed;
- sideways ground-relative speed;
- combined contact speed;
- controlled, dangerous, or catastrophic consequence;
- a short comparison-specific explanation.

The 3D scene shows distinct launch and landing markers and retains the
trajectory trail. A landing marker is attached to Earth after touchdown so it
continues rotating with the surface.

## Sound

Sound remains opt-in because browsers require a user gesture and because the
lesson should be comfortable when silent.

- Earth rotation keeps a soft mechanical pulse whose tempo follows spin rate.
- Ignition plays one restrained low launch burst.
- Throttle drives a smooth, capped engine tone that fades fully at zero.
- Sparse ancient-cosmic horns continue to mark ascent milestones.
- Landing burn adds a subtle descending tone.
- Controlled touchdown plays a calm confirmation.
- Dangerous or catastrophic touchdown uses one brief heavy impact cue.
- There is no continuous movement hiss, harsh alarm loop, or microphone use.
- Master enable, mute, and volume controls remain.
- Enabled simulation audio remains part of a recorded session.

## Recording and explanation

The recorder logs:

- launch coordinates and selected sideways mode;
- launch-speed slider or preset selection;
- ignition;
- throttle changes, sampled to avoid noisy event logs;
- landing command and landing-controller activation;
- touchdown coordinates, peak altitude, flight time, velocity components, and
  consequence classification.

The generated explanation solves and interprets the thrust/gravity,
sideways-speed, coordinate, distance, and contact-speed equations using the
recorded session values.

## State and module boundaries

- `flight.js` owns pure flight-phase transitions, vertical integration, landing
  guidance, and touchdown detection.
- `geography.js` owns longitude wrapping, haversine distance, direction, and
  nearest-reference-city lookup.
- `physics.js` retains shared Earth constants, sideways motion, gravity, impact
  speed, formatting, and physics snapshots.
- `main.js` coordinates Three.js objects, state, controls, and the animation
  loop.
- `audio.js` and `audio-mapping.js` add bounded ignition, throttle, landing, and
  touchdown sonification.
- `session.js` adds the new events and final calculations to recordings.
- `lesson.js` supplies information popovers and step-by-step equations.

The pure modules expose small functions so calculations can be tested without
Three.js or the browser.

## Safety and edge cases

- Invalid numeric values fall back to safe defaults.
- Integration time steps are capped after slow or background frames.
- Longitude always wraps to `[-180°, 180°)`.
- Latitude remains within `[-90°, 90°]`.
- Near a pole, east-west distance and tangential speed approach zero without
  division errors.
- Landing cannot be triggered while already ready or landed.
- Ignition cannot be repeated during a flight.
- Throttle changes after touchdown do not move the object.
- Touchdown interpolation prevents the object from visibly entering Earth.
- Switching sideways mode or launch coordinates during flight is disabled.

## Verification

Automated tests cover:

- radial gravity and throttle acceleration;
- hover-throttle calculation;
- ready, flying, landing, and landed transitions;
- bounded integration and touchdown detection;
- inertia and canceled-speed angular motion;
- longitude wrapping and polar behavior;
- haversine distance and east/west direction;
- nearest-reference-city selection;
- vertical, sideways, and combined contact speeds;
- consequence classifications;
- recording events and generated explanations;
- required semantic controls, information buttons, and result fields;
- bounded, non-noisy audio mappings.

Browser verification covers:

1. selecting launch coordinates, speed preset, and throttle;
2. igniting and changing throttle in flight;
3. observing gravity-driven ascent, hover behavior, and descent;
4. landing immediately from the current height;
5. comparing touchdown results in both sideways modes;
6. confirming the canceled-speed impact warning;
7. enabling quiet sound and confirming no constant movement noise;
8. recording and downloading a complete session explanation.

The deployment build, automated tests, local interaction, personal GitHub
repository, and private hosted version must all be updated from the same
verified source state.
