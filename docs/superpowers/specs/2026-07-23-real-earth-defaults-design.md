# Real Earth Defaults Design

## Goal

Add one clear control that restores every simulation choice with a universal,
scientifically defensible Earth baseline without treating arbitrary teaching
choices as physical constants.

## Behavior

The **Real Earth defaults** button will:

- Select the physical inertia mode: the object keeps its inherited sideways
  speed.
- Set the Earth spin multiplier to `1.0×`, so equation readouts use Earth's
  actual angular rotation rate.
- Resume the simulation if paused.
- Relaunch the object from the currently selected latitude and altitude setup.

The button will not change launch latitude, maximum altitude, view, guides,
recording state, volume, or mute state. Latitude and maximum altitude are
scenario choices and do not have one universally correct value.

An adjacent information button will explain which values are restored and why
latitude and altitude remain unchanged.

## Architecture

Add a single reset function to `main.js` that updates state, synchronizes the
affected controls and labels, relaunches, and emits one `defaults` simulation
action. Add the button and information trigger to `index.html`, with explanatory
copy in `lesson.js`.

## Testing

Pure reset-state behavior will be tested independently. Structural tests will
verify the accessible button and information text. Browser verification will
change mode, spin, and pause state, select **Real Earth defaults**, then confirm
inertia mode, `1.0×`, playing state, and a fresh launch while latitude and
altitude stay unchanged.
