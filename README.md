# Why don't you land somewhere else?

A small interactive 3D model exploring a classic misconception: if you go
straight up off the Earth, hover, and let the planet rotate underneath
you, why don't you land somewhere new?

The short answer is inertia — the atmosphere, and anything launched from
it, already carries the same sideways speed as the ground it left. This
model lets you toggle between what actually happens (the object keeps its
sideways speed and drifts with the ground) and the hypothetical you're
picturing (the object cancels that speed and truly hovers while the earth
spins away beneath it).

## Running it

This is a static site — no build step, no dependencies to install. It
loads Three.js straight from a CDN via an import map.

```bash
# any static file server works, for example:
npx serve .
# or
python3 -m http.server 8000
```

Then open the printed local URL in a browser.

## Controls

- **Mode** — toggle between "keeps its sideways speed" (what really
  happens) and "cancels its sideways speed" (the hover scenario).
- **Earth's spin rate** — speeds up or slows down the rotation for a
  visible effect (not real-time accurate; Earth's actual rotation is far
  too slow to watch).
- **Launch latitude** — moves the launch point toward the poles, where
  tangential speed drops toward zero.
- **Max altitude** — how high the object ascends before leveling off.
- **View** — orbit freely, or snap to a top-down or side view.
- **Trajectory trail / radius guide lines** — visual aids showing the
  object's path and its angular position relative to Earth's center.

## Files

- `index.html` — markup, styling, and the control panel
- `main.js` — Three.js scene setup and the rotation/inertia model itself

## Publishing to your own git repo

From this folder:

```bash
git init
git add .
git commit -m "Interactive 3D model: Earth rotation and inertia"
git branch -M main
git remote add origin <your-repo-url>
git push -u origin main
```

If you want it hosted for free, GitHub Pages works well for a static
site like this — enable Pages on the repo, pointed at the `main` branch
root.
