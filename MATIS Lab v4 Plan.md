# MATIS Lab v4 Plan

Dec 4, 2026 · @void

## Verdict

v3 failed because each act was built as its own scene, so every seam became a flash or a hard cut. The fix is one persistent canvas and one scale variable that every act reads from. Most items on the failure list shrink once that exists.

v3 also drifted from the master plan. The plan specifies flat-shaded isometric Canvas 2D, and v3 built Three.js primitives instead. Going back to the plan removes the "programmer primitives" look and the asset gap together, because flat technical-drawing shading needs no authored models.

## Failures and fixes

**A. Loader flash and the Act 0 to Act I seam.** Use one fixed canvas for both acts, started from an inline script in the head so the first paint is already dark.

- The filament is one array of points in canvas pixel space. On SET, the electrodes slide off screen and the same points tween to the hero baseline.
- Measure that baseline from the h1's bounding box at runtime, so the filament lands under MATIS Lab at any viewport width.
- Drive the voltage ramp from real progress: fonts ready, first data fetched, and a 2.2 s minimum. Add a 6 s timeout so a slow network cannot stall the intro.
- Replay resets the same timeline. Reduced motion skips it and draws the final frame.

**B. Filament realism.** Replace the hand-tuned polyline with a dielectric breakdown model.

- Solve the potential on a coarse lattice (about 160 by 60) between the electrodes with a few dozen relaxation sweeps per step.
- Grow one cell at a time next to the cluster, with probability proportional to potential raised to a power between 1 and 2. Stop when the gap is bridged.
- Run it once in a Web Worker with a seeded random generator and store the cells in growth order. Reveal them in that order so branches appear when they form. After the bridge, fade the side branches and keep the dominant channel.
- Draw with two stroke passes, a wide faint one and a thin bright core, with width tapering by branch order. Drop `ctx.filter` blur. It is the slow part.

**C. Cinematic quality.** Drop Three.js for Acts II to IV.

- Write a small isometric projection: x' = (x - y) cos 30, y' = (x + y) sin 30 - z. Sort boxes back to front and give each face one flat tone from the tokens, with a 1 px edge stroke.
- This matches the plan's own rules (flat fills, hairlines, zero radius). PBR metal contradicts them, and it needs an environment map to look right anyway.
- If the lab can supply CAD later, add one authored model as a single optional hero card, not as the base of every act.

**D. Asset gap.** Stay within the no-invention rule by labelling model output as model output.

- Export sweeps from your existing ngspice and OSDI testbenches into `/public/data/*.json` with `model`, `version`, `params`, the sweep, and `source` set to the repo commit. That satisfies the provenance guard.
- The scope shows a permanent MODEL badge. The MEASURED toggle stays disabled with a TODO until the PI supplies data.
- The zoom-out does not need photographs. Draw the die, wafer and probe needles as technical illustrations captioned Schematic. An empty frame reading SEM pending stays blocked from production by the existing guard.

**E. Build and CI friction.** Already solved. Keep the open-source gitleaks binary and the pinned rollup override, and record both in the README so they are not rediscovered.

## Tech choices

None of the six needs a heavy dependency. The recommendation is 2D canvas and SVG throughout, with the one change that Lenis and GSAP are not used.

| Area | Decision | Why |
| --- | --- | --- |
| 1. 3D assets | Neither option. Isometric 2D drawn in code | No authored models exist, and the plan already calls for flat-shaded Canvas 2D. An optional single .glb card later if CAD arrives. |
| 2. Rendering and lighting | Flat fills, no PBR or bloom | Glow is reserved for live traces, done with additive stroke passes. |
| 3. Scroll and camera | CSS sticky plus one damped progress value (lerp 0.09). No Lenis, no GSAP | Lenis changes scroll speed, which the plan forbids. A spline camera is replaced by one log-scale variable, described below. |
| 4. Visual direction | 2D canvas and SVG hybrid | Better craft than basic 3D boxes, lighter on mid-range phones. |
| 5. Act 0 to Act I | One persistent full-screen canvas | Removes the flash and the seam. |
| 6. Device data | Model exports now, labelled MODEL. One real dataset and 1 to 2 micrographs before launch | Real data should not block the build. |

The log-scale variable is what makes the pullback one unbroken shot. Define `scale = 10^(a + b·p)` from 50 nm at the RRAM cell to 100 mm at the wafer, where p is overall scroll progress. Every layer (cell, crossbar, die, wafer) draws itself at that scale and fades in and out over a fixed scale window. The Zeiss-style scale bar reads the same variable, so nothing can disagree about size, and there are no hard cuts because no layer is ever switched on or off by a scroll threshold.

## Conflicts in the plan

Five places where the master plan and the retrospective disagree, each with a proposed resolution.

- **Graph-paper grid.** Section 2 specifies a 10 px and 50 px millimetre grid in light mode, but you asked for no background grid on the prototype. Proposal: drop the grid and keep only hairline rules, which also removes the minor and major grid tokens.
- **Lenis and GSAP.** The retrospective recommends them, and section 3 forbids scroll-speed hijacking. Proposal: follow the plan.
- **Three.js.** Section 3 says Canvas 2D, and v3 used Three.js. Proposal: follow the plan.
- **Scroll length.** Acts II to IV pin 520, 420 and 360 viewport heights, about 1,300 in total. Proposal: start at 360, 300 and 260, then lengthen by playtest, since that total is hard to scroll on a phone.
- **Loader voltage.** The spec ramps 0 to 2.40 V with a 100 µA compliance clamp. The loader in the current prototype stops at 1.2 V. Proposal: use the spec values and show the clamp on the readout.

## Build order and checks

Prove the hardest seam in a single HTML file first, and port to Astro only after it works. The token file, content guards, model sync, Vitest I-V parity tests, the pure-JS SNN and the CI fixes from v3 all carry over unchanged.

1. **Vertical slice.** One file with the shared canvas, the Act 0 to Act I handoff, the breakdown-model filament in a worker, replay and reduced motion.
2. **Scale rig.** The single log-scale variable with placeholder boxes and the scale bar, to prove there are no cuts before any real art exists.
3. **Act II.** The isometric renderer and the oscilloscope fed by the model JSON exports, with RRAM last.
4. **Act III.** The SNN and crossbar, reusing the existing simulation.
5. **Act IV.** Die, wafer and probe needles as schematic illustrations.
6. **Astro port.** Move each act into a component with visibility pausing and reduced-motion fallbacks.
7. **Inner pages, model CI, search and QA.**

Add these checks to the acceptance list:

- No flash of the hero on a cold load with the cache disabled.
- The filament lands within 2 px of the baseline under the title at 360, 768 and 1440 px wide.
- A Playwright screenshot of every act at fixed scroll positions, in both themes.
- Frame times recorded on a throttled CPU, with the 95th percentile under 20 ms.

## Open items

None of these blocks steps 1 to 5. They block launch.

- [ ] **You:** confirm the grid is dropped and Three.js is out.
- [ ] **You:** pick which model exports headline Act II, and where their sweeps live.
- [ ] **PI:** one real measured I-V dataset and its location.
- [ ] **PI:** public-safe SEM micrographs and equipment photos.
- [ ] **PI:** who owns the private organization repository for Recipes.
