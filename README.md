# Engine Lab — Car & Bike Engine Simulator

An interactive, installable (PWA) engine simulator for learning how car and motorcycle engines work.

**Live app:** https://benilraj06.github.io/engine-simulator/

## Features

- **Six engines:** single-cylinder 4-stroke (150 cc bike), single 2-stroke (125 cc dirt bike), 270° parallel twin, 90° V-twin, 2.0 L inline-4 petrol, 1.6 L inline-4 diesel.
- **Live animated cut-away** of every cylinder: piston, rings, wrist pin, connecting rod, crankshaft and counterweights, valves, springs, guides, buckets/rockers, camshafts, timing chain, spark plug / diesel injector / glow plug, carburettor / port injector, throttle, ports, transfer ducts, reed valve, expansion chamber, water jacket / cooling fins, sump, oil and oil pump.
- **Gas flow & combustion visualisation:** fresh charge, flame front, exhaust, injector sprays and sparks.
- **Hover or tap any part** for a detailed explanation (what it is, how it works, materials, failure symptoms, fun facts). 45+ components covered.
- **Physics:** slider-crank kinematics, real valve/port timing, Wiebe-function combustion model, pumping and friction losses, idle-air control, rev limiter, starter, dyno load and knock detection.
- **Adjustable:** throttle, load, ignition advance (manual or ECU map), bore, stroke, rod length, compression ratio and cam timing.
- **Data:** live P–V diagram, crankshaft gas-torque trace, full-throttle torque & power curve, circular valve-timing diagram, tachometer.
- **Slow motion** (down to 1/200) and single-degree stepping.
- **Synthesised engine sound** built from individual firing pulses (hear the V-twin’s uneven beat).
- **11 guided lessons** and a **quiz**.
- **Works offline** and installs to the home screen.

## Run locally

It is a static site with no build step:

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deployment

`.github/workflows/pages.yml` publishes the site to GitHub Pages on every push to `main`.
