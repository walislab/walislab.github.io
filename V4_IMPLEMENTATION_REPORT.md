# MATIS Lab v4 — Complete Implementation Report & Architecture Guide

**Branch:** `v4` (commit `6656218f`, pushed to `origin/v4`; `main` remains safely on Run 1 `6667b24`)  
**Preview URL:** `http://127.0.0.1:4321/?replay=1`

---

## 1. Tech Stack & Core Choices

- **Framework:** Astro 7 (`output: 'static'`, `site: 'https://walislab.github.io'`)
- **Typography & Styling:** `@fontsource/newsreader` (display) + `@fontsource/dm-mono` (telemetry/numbers) + `katex` (`remark-math` + `rehype-katex`), open-space stage (no background millimeter grid), dual-theme CSS custom properties (`#F4F2EA` / `#1F3BD1` archival light, `#07080A` / `#5B7CFF` dark-field) following `prefers-color-scheme` and `localStorage`.
- **3D Engine:** Three.js (`WebGLRenderer`, `RoomEnvironment` via `PMREMGenerator` for studio HDRI reflections, `FogExp2` depth atmosphere, `EffectComposer` + `UnrealBloomPass` on Tier `T3`).
- **Scroll & Camera:** 100% native browser scroll (Lenis removed), damped via `visual += (target - visual) * (1 - exp(-dt * 5.7))`, driving a `CatmullRomCurve3` camera & `lookAt` spline with `28° → 42°` macro-to-wide FOV breathing and damped mouse-parallax.
- **Fallbacks:** Quality tier detection & FPS governor (`T3` Full → `T2` Lite → `T1` 2D Canvas → `T0` Static HTML).

---

## 2. File-by-File Breakdown of What Was Built

### Opening Sequence (Act 0 → Act I)
- **`src/home/dbm.worker.ts`:** Runs a 120×48 Dielectric Breakdown Model (DBM) Laplace relaxation solver in a Web Worker with seeded RNG (`mulberry32`). Reconstructs the exact unbroken bridging trunk (`order: 0`) via parent pointers and tags side dendrites (`order: 1`).
- **`src/home/opening.ts`:** Single persistent full-screen `<canvas>` (`z-index: 95`) spanning Act 0 and Act I:
  - Paints an opaque `--paper` background while `#page-shell` stays `visibility: hidden` until `SET`, eliminating any flash of the page underneath.
  - Draws left (`TE · TiN`) and right (`BE · Pt`) electrodes with an insulating gap, growing the DBM dendrite **left → right** with `%` progress and `V_FORM (0.00 → 2.40 V) · I_CC 100 µA`.
  - On `SET`, electrodes stretch outward off-screen while the dominant filament channel settles directly below the `MATIS` SVG wordmark (measured at runtime via `getBoundingClientRect()`), with moving electrons along the trace.
  - Fades out smoothly as you scroll down (`heroFade`), and fades back in cleanly when scrolling back up to Act I.
- **`src/pages/index.astro`:** Inline head script bypasses Act 0 on `prefers-reduced-motion` or repeat visits (`sessionStorage`). `MATIS` renders via an SVG `stroke-dashoffset` writing animation above the filament, with the full lab name below and a persistent `Skip to index ↓` link.

### Act II: 4-Device Macro Sequence on Shared Chuck (`28°` FOV)
- **`src/home/scene/act2.ts`:** Four distinct PBR (`MeshStandardMaterial` + `MeshPhysicalMaterial` translucent glass + `EdgesGeometry`) devices mounted on one shared `22 × 6.5` wafer/chuck die platform:
  1. **HfOₓ RRAM (`x = -15`):** Orthogonal cross-point stack starting with **no filament**, growing a 3D filament from TE → BE as you scroll in.
  2. **FeCAP (`x = -10`):** Octagonal/cylindrical HZO mesa with 25 3D dipole cones flipping polarization.
  3. **MoS₂ 2D FET (`x = -5`):** Two-tone Mo–S–Mo hexagonal lattice + high-κ gate stack + drifting electron spheres.
  4. **Ag/SiOₓ Diffusive Memristor (`x = 0`):** Cross-point stack with migrating Ag⁺ nanoparticles, anchored at `(0, 0, 0)` so Act III zooms straight back from it.
- **`public/data/*.json`:** Simulated reference sweeps (`devices.json`, `hfox-rram.json`, `fecap-hzo.json`, `aos-2d-fet.json`, `agsiox-diffusive.json`) labeled `MODEL`.
- **Act II HUD:** Minimal clickable card (`Model Name` + `01 RRAM · 02 FeCAP · 03 MoS₂ · 04 Diffusive` + `Open Model →`).

### Act III: `21 × 7` Neural Crossbar Spelling `MATIS`
- **`src/home/snn.ts`:** Pure-JS 7×21 spiking neural network (147 junctions) with LIF bitline neurons and online STDP that potentiates the dot-matrix `M-A-T-I-S` pattern while depressing background noise.
- **`src/home/scene/act3.ts`:** `InstancedMesh` pillars rising and brightening with STDP weights, metallic wordline/bitline buses, glowing 3D pulse spheres racing along active rows, and 21 LIF bitline neurons.

### Act IV: Cleanroom Bench Pullback (`42°` FOV)
- **`src/home/scene/act4.ts`:** Four cleanroom/characterization stations panned laterally along `X`:
  1. **4-Probe Station (`x = 0`):** Iridescent `MeshPhysicalMaterial` (`iridescence: 1.0`) 100 mm silicon wafer with etched die grid, gold `TubeGeometry` wirebond loops, and 4 articulated probe needles.
  2. **Moorfield Sputtering (`x = 24`):** Cutaway glass bell jar, glowing Ar⁺ plasma torus, magnetron target, spinning chuck, and descending sputtered atoms.
  3. **Moorfield E-Beam Evaporator (`x = 48`):** Cutaway chamber, 270° curved electron-beam arc hitting the crucible, vapor cone, and rotating planetary dome.
  4. **CVD 3-Zone Tube Furnace (`x = 72`):** Quartz process tube, glowing heater coils, wafer boat, and flowing precursor gas particles.

### Inner Pages, Model Pipeline & Guards
- **Pages:** `/models`, `/models/hfox-rram-ref` (KaTeX equations, 3-slider I–V playground, parameter table, tabbed Shiki code, BibTeX), `/resources` (`OpenVAF/OSDI`, `Keysight ADS`), `/research` (3 real pillars + SVG schematics), `/equipment`, `/publications` (feature-flagged), `/404`, and `⌘K` `Palette`.
- **Guards & Tests:** `scripts/check-content.mjs` (provenance `source`, `PUBLIC_ALLOW_PLACEHOLDERS=false`, `/people` block, `*.gds`/`*traveler*`/`*recipe*`/`*sop*` block), `scripts/sync-models.mjs`, and `tests/models.test.ts` (`vitest`: `1 passed`, `astro check`: `0 errors`, `astro build`: `13 pages`).

---

## 3. Where the Current Build Can Still Be Elevated (For Your Next Iteration)

1. **Authored `.glb` Hero Models vs. Procedural Three.js Primitives:**
   - The 4 devices and 4 cleanroom tools are built purely in Three.js code. Importing 1–2 real Blender-authored `.glb` assemblies (e.g., a detailed RRAM cross-section or Moorfield chamber) with Draco compression would dramatically raise visual realism.
2. **Custom GLSL Shaders & Surface Detail:**
   - Adding a custom GLSL Fresnel/electric-field shader on the oxide dielectrics and a procedural brushed-metal normal map would give surfaces tactile micro-detail.
3. **Act I → Act II Visual Morph:**
   - Currently `opening.ts` (2D canvas) fades out as `foundation.ts` (3D canvas) fades in. Putting Act 0 + Act I inside the same WebGL world (or projecting the exact 2D electrode coordinates into the 3D camera at `p = 0`) would make the transition into the vertical 3D RRAM cell physically seamless.
4. **Real Lab Assets:**
   - Replacing `simulated` sweeps in `public/data/*.json` with Keithley 4200A CSV exports, adding real SEM/TEM micrographs, and confirming dataset/code licenses (`CC-BY-4.0` / `MIT`).
