# MATIS Lab Website — Complete Tech & Architecture Record (v1 → v4)

**Date:** 2026-12-04  
**Repository:** `https://github.com/walislab/walislab.github.io`  
**Branches:**
- `main` (`6667b24`): Restored **v2 (`Lab_iitm/`)** live on `https://walislab.github.io`
- `v4` (`6656218f`): Latest **v4** cinematic prototype (previewed at `http://127.0.0.1:4321`)

---

## 1. Evolution Matrix (v1 → v4)

| Dimension | v1 (`projectplan.md`) | v2 (`Lab_iitm/` · `projectplan_v2.md`) | v3 (`MATIS_MASTER_PLAN_v3.md`) | v4 (`v4` branch · `6656218f`) |
|---|---|---|---|---|
| **Core Concept** | Swiss Technical Datasheet | Anti-AI-Slop Swiss Editorial + Hardware Instruments | "One Pullback" (6-act optical zoom) | True Loading Buffer + 4-Device Chuck + 21×7 `MATIS` SNN + Cleanroom Bay |
| **Root Path** | `Lab_iitm/` | `Lab_iitm/` (plus private `fab-recipes/`) | Repo root `/` | Repo root `/` |
| **Styling** | Tailwind v4 (`@tailwindcss/vite`) | Tailwind v4 + `@tailwindcss/typography` | Plain CSS custom properties (`tokens.css`) | Plain CSS custom properties (`tokens.css`, open-space stage, no grid) |
| **Typography** | `Instrument Serif`, `IBM Plex Sans`, `IBM Plex Mono` | `Space Grotesk`, `Inter`, `JetBrains Mono` | `Newsreader` + `DM Mono` | `Newsreader` + `DM Mono` + SVG `MATIS` stroke-write |
| **Palette** | `#F6F5F0` / `#D9381E` | Paper `#F6F5F0` & CAD `#0F0F0E` / `#D9381E` | Archival `#F4F2EA` & Dark `#07080A` / `#5B7CFF` | Archival `#F4F2EA` & Dark `#07080A` / `#5B7CFF` |
| **Hero / Opening** | 2-col Editorial + SVG I–V Plot | Asymmetric Hero + Keithley 4200A-SCS SVG Scope | 2D midpoint-displacement loader + Hero | **120×48 DBM Web Worker** horizontal dendrite + single persistent canvas |
| **3D / Visuals** | SVG schematics only | SVG schematics (`IVCurvePlot`, `MiniIVSparkline`, `ResearchDiagram`) | Basic Three.js `BoxGeometry` / `TubeGeometry` | Three.js PBR + `RoomEnvironment` PMREM + `UnrealBloomPass` + `FogExp2` |
| **Scroll Model** | Native | Native + `[data-reveal]` + `<ClientRouter />` | Native + `exp(-dt * 5.7)` damping | 100% Native scroll + `CatmullRomCurve3` spline + `28° → 42°` FOV shift |
| **Crossbar** | None | None | 8×5 STDP + LIF (`snn.ts`) | **21×7 STDP + LIF** converging to spell **`MATIS`** |
| **People Page** | Yes (`/people`) | Yes (`/people` + Lissajous emblems) | Removed | Removed |

---

## 2. v1 & v2: Swiss Technical Datasheet (`Lab_iitm/`)

### Stack & Dependencies (`Lab1/Lab_iitm/package.json`)
- **Framework:** `astro@^7.4.14` (`output: 'static'`, `site: 'https://walislab.github.io'`)
- **Integrations:** `@astrojs/mdx@^8.1.6`, `@astrojs/markdown-remark@^7.3.10`, `@astrojs/check@^0.9.12`
- **Styling:** `tailwindcss@^4.3.5`, `@tailwindcss/vite@^4.3.5`, `@tailwindcss/typography@^0.5.20`
- **Math & Code:** `remark-math@^6.0.0`, `rehype-katex@^7.0.1`, `katex@^0.19.1`, Shiki (dual light/dark themes)
- **Local Fonts (`@fontsource`):** `space-grotesk`, `inter`, `jetbrains-mono`, `instrument-serif`, `ibm-plex-sans`, `ibm-plex-mono`

### Key Components & Schemas (`Lab_iitm/src/`)
- **Content Layer (`src/content.config.ts`):** 5 Zod v4 collections using `glob()` loaders: `research`, `models`, `resources`, `publications`, `people`.
- **Interactive SVG Instruments:**
  - `IVCurvePlot.astro`: Pure SVG Keithley 4200A-SCS pinched hysteresis trace with pointer-tracking `(V, I)` crosshair, `Sweep` / `Hold` playback, and `V_sweep` / `R_off / R_on` sliders.
  - `MiniIVSparkline.astro`: Thumbnail hysteresis loop per model row.
  - `ResearchDiagram.astro`: Cross-section CAD schematics (`filamentary`, `diffusive`, `2d-fet`).
  - `CommandPalette.astro`: `⌘K` build-time search index across all collections with `<ClientRouter />`.
- **Cleanroom Isolation:** `fab-recipes/` kept completely separate from `walislab.github.io` via `.gitignore` and outbound `Recipes · auth ↗` link.

---

## 3. v3: Master Plan v3 & Infrastructure Pipeline

### New Systems Introduced in v3 (Carried Forward to v4)
- **Provenance, Privacy & Placeholder Guards (`scripts/check-content.mjs` + `.github/workflows/guards.yml`):**
  - Enforces a `source` field on every `.md`/`.mdx` entry and `public/data/*.json` file.
  - Fails builds if `TODO`, `PLACEHOLDER`, `lorem`, or `MATIS-M0` appear (or if `PUBLIC_ALLOW_PLACEHOLDERS=false` finds `PLACEHOLDER` in `src/`).
  - Blocks private fab patterns (`*.gds`, `*.oas`, `*traveler*`, `*recipe*`, `*sop*`) and `/people`.
  - Runs open-source `gitleaks` CLI secret scanning in CI.
- **Model Repository Sync & Parity Tests:**
  - `scripts/sync-models.mjs` + `.github/workflows/sync-models.yml`: Aggregates `model.yml` manifests across `walislab` GitHub repos, excluding any model whose latest CI run failed.
  - `src/lib/models/hfoxRram.ts` + `tests/models.test.ts` + `tests/fixtures/hfox_reference.json`: Vitest parity check verifying JS playground I–V sweeps stay within `< 0.01` normalized RMSE.
- **Tier Detection & FPS Governor (`src/home/tiers.ts`):**
  - Detects `T3` (Full WebGL2) / `T2` (Lite WebGL2) / `T1` (2D Canvas fallback `src/home/fallback2d/engine.ts`) / `T0` (Static HTML, `prefers-reduced-motion`, `Save-Data`).
  - Steps down automatically if FPS drops below 40 fps (persisted in `sessionStorage`, never flaps upward); `D` key toggles debug HUD.

### Why v3 Was Replaced
Documented in `V3_RETROSPECTIVE.md`: two separate canvases created an Act 0 → Act I flash/seam, basic `BoxGeometry` without an environment map looked flat, and early `.visible` switches caused hard cuts.

---

## 4. v4: Current Prototype (`v4` branch · `6656218f`)

### Architecture & New Modules
1. **Act 0 → Act I Opening (`src/home/dbm.worker.ts` + `src/home/opening.ts`):**
   - **Web Worker DBM Solver:** Solves Laplace relaxation on a `120 × 48` lattice with seeded `mulberry32` RNG and reconstructs the exact unbroken bridging path (`order: 0`) via parent pointers.
   - **Single Persistent Canvas:** `#page-shell` starts `visibility: hidden` (bypassed synchronously in `<head>` on repeat visits or `prefers-reduced-motion`) so Act 0 acts as a true opaque loading buffer with zero flash.
   - **Horizontal Dendrite → `MATIS` Write:** Left (`TE · TiN`) and right (`BE · Pt`) electrodes frame the left-to-right dendrite growth (`0% → 100%`, `V_FORM 0.00 → 2.40 V`, `I_CC 100 µA`), then stretch outward as the filament settles below the SVG `stroke-dashoffset` `MATIS` wordmark (`getBoundingClientRect()`).
2. **PBR + HDRI + Selective Bloom 3D Pipeline (`src/home/scene/foundation.ts`):**
   - **Lighting & Atmosphere:** `RoomEnvironment` via `PMREMGenerator` for metallic/glass/iridescent reflections, `HemisphereLight` + `DirectionalLight`, `FogExp2` matching `--paper` (open-space, no background grid).
   - **Post-Processing:** `EffectComposer` + `RenderPass` + `UnrealBloomPass` + `OutputPass` on `T3` for selective glow on emissive filaments, dipoles, and SNN pulses.
   - **Camera Rig:** 100% native scroll → damped `visualProgress` → `CatmullRomCurve3` camera & `lookAt` splines + `28° → 42°` FOV shift + damped mouse-parallax.
3. **Act II — 4 Sculpted 3D Devices on Shared Chuck (`src/home/scene/act2.ts`):**
   - Shared `22 × 6.5` wafer/chuck die platform with chamfered `ExtrudeGeometry` electrodes and `MeshPhysicalMaterial` translucent glass:
     - `x = -15`: **HfOₓ RRAM** (starts with no filament, grows TE → BE on scroll)
     - `x = -10`: **FeCAP** (octagonal HZO mesa with 25 flipping 3D dipole cones)
     - `x = -5`: **MoS₂ 2D FET** (two-tone Mo–S–Mo hexagonal lattice + drifting electrons)
     - `x = 0`: **Ag/SiOₓ Diffusive Memristor** (migrating Ag⁺ nanoparticles, anchored at origin for Act III zoom-out)
   - Minimal Act II HUD card (`Model Name` + chapter tabs + `Open Model →`) + simulated JSON datasets in `public/data/*.json` (`MODEL` badge; disabled `MEASURED (pending data)` button in `Scope.astro`).
4. **Act III — `21 × 7` SNN Crossbar Spelling `MATIS` (`src/home/snn.ts` + `src/home/scene/act3.ts`):**
   - 147-junction LIF + online STDP simulation that potentiates the `M-A-T-I-S` dot-matrix conductance pattern, rendered with `InstancedMesh` pillars, wordline pulse spheres, and 21 LIF neuron spheres.
5. **Act IV — Cleanroom Bench & `/equipment` (`src/home/scene/act4.ts` + `src/pages/equipment.astro`):**
   - `x = 0`: **4-Probe Station** on an iridescent (`iridescence: 1.0`) 100 mm wafer + gold wirebonds + 4 articulated needles.
   - `x = 24`: **Moorfield Sputtering System** (cutaway bell jar + glowing Ar⁺ plasma torus + descending sputtered atoms).
   - `x = 48`: **Moorfield E-Beam Evaporator** (cutaway chamber + 270° curved e-beam arc + vapor cone + rotating dome).
   - `x = 72`: **CVD 3-Zone Tube Furnace** (quartz process tube + glowing heater coils + flowing gas particles).

---

## 5. Build, CI & Tooling Fixes Discovered Along the Way

1. **Astro 7 Markdown Math:** Must install `@astrojs/markdown-remark` and pass `processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] })` in `astro.config.mjs`.
2. **Shiki `spice` Language:** Map `spice` / `ngspice` / `ads` → `ini` and `veriloga` → `verilog` in `src/lib/shiki.ts`.
3. **Rollup 4.70.0 Registry 404:** Pinned `"overrides": { "rollup": "4.59.0" }` in `package.json`.
4. **Gitleaks on GitHub Organizations:** `gitleaks/gitleaks-action@v2` requires a paid `GITLEAKS_LICENSE` for org repos (`walislab`); replaced with direct download/execution of the open-source `gitleaks` CLI binary (`v8.24.2`).
5. **Sandbox & Telemetry:** Use `ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp` for sandboxed `astro check` / `astro build`.

---

## 6. Key Questions / Levers for v5

1. **Authored 3D Assets (`.glb`):** Export 1–2 Blender/CAD `.glb` models (e.g., RRAM cross-section or Moorfield chamber) with Draco compression to replace procedural primitives where photorealism matters most.
2. **Real Lab Data & Photos:** Replace `public/data/*.json` simulated sweeps with Keithley 4200A exports, add real SEM/TEM micrographs, and confirm `CC-BY-4.0` / `MIT` licensing.
3. **Chunk Size & Performance:** Split `three/examples/jsm/postprocessing` or tune `T3` bloom resolution to eliminate the Vite `> 500 kB` chunk warning and hit `< 20 ms` 95th-percentile frame times on mobile.
4. **Act I → Act II Projection Seam:** Project Act I's 2D filament/electrode endpoints directly into the 3D camera's `p = 0` coordinates so the transition into the 3D RRAM stack has zero cross-fade.
