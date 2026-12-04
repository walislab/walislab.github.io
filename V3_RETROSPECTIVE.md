# MATIS Lab v3 — Retrospective, Failure Analysis & Tech Choices

**Date:** 2026-12-04  
**Current Live Site (`origin/main`):** Restored to Run 1 (`Lab_iitm/`, commit `6667b24` / `27f6687`).  
**v3 Experiment History:** Commits `17fbb59` through `13f701f` (reverted cleanly in `6667b24`).

---

## 1. What We Built & Tried

1. **Repo Root Migration & Guardrails:**
   - Moved Astro 7 to the repo root with `tokens.css` (dark-field `#07080A` / `#5B7CFF` and archival light `#F4F2EA` / `#1F3BD1`), `@fontsource/newsreader` + `@fontsource/dm-mono`, and `ThemeToggle` (`prefers-color-scheme` + `localStorage`).
   - Built `scripts/check-content.mjs` (provenance `source` guard, `PUBLIC_ALLOW_PLACEHOLDERS=false`, `/people` block, and `*.gds`/`*.oas`/`*traveler*`/`*recipe*`/`*sop*` blocklist) and `.github/workflows/guards.yml`.
   - Built `scripts/sync-models.mjs`, `.github/workflows/sync-models.yml`, and Vitest I–V parity tests (`tests/models.test.ts`).
2. **6-Act Storyboard & Fallbacks:**
   - **Act 0 (Loader):** 2D canvas electroforming gap with midpoint-displacement filament growth and `Skip` / reduced-motion bypass.
   - **Act I (Hero):** `MATIS Lab` Newsreader display title + 2D filament baseline canvas.
   - **Act II (Device Chapters):** 3 simulated datasets (`aos-2d-fet`, `agsiox-diffusive`, `hfox-rram`) + `Scope.astro` interactive oscilloscope (LIN/LOG `|I|–V`, 4 ghost cycles, horizontal drag-to-scrub) + 3D Three.js device stacks.
   - **Act III (Crossbar & SNN):** Pure-JS 8×5 LIF + online STDP simulation (`src/home/snn.ts`), `InstancedMesh` pillars, wordline pulse spheres, LIF potential bars, and spike raster.
   - **Act IV (Bench Pullback):** 3D silicon wafer with etched die grid, gold `TubeGeometry` wirebond loops, and articulated 3D probe needles.
   - **T1 2D Fallback & T0 Static:** Canvas 2D fallback engine and static HTML directory (`Act V`).

---

## 2. What Didn't Execute Properly (Root Causes)

### A. Loader Flash & Act 0 → Act I Seam
- **What went wrong:** Initially `#act-0` had `hidden` in HTML and was un-hidden by an async module script, causing a visible flash of the Hero on first paint. Even after adding an inline `<script>` to prevent the flash, Act 0 and Act I still used **two separate `<canvas>` elements** (`loader-canvas` and `hero-baseline-canvas`). Because they were separate DOM canvases, the bridged filament could not smoothly glide from the center electroforming gap into its resting position directly beneath `MATIS Lab`.
- **What is needed:** A **single shared fixed `<canvas>`** for Act 0 + Act I, using the exact same coordinate space so the filament physically translates and settles right below `MATIS Lab` with zero DOM handoff seam.

### B. Filament Realism (2D & 3D)
- **What went wrong:** A simple recursive midpoint-displacement polyline (and 5 hardcoded `CatmullRomCurve3` tubes in 3D) looks synthetic rather than like stochastic dielectric breakdown / filamentary percolation. The blur-to-sharp transition (`ctx.filter = blur(...)`) in 2D Canvas is also GPU-heavy on some browsers and doesn't replicate the optical glow of an electrical breakdown path.
- **What is needed:** Either a real **stochastic DLA / dielectric breakdown model (DBM)** generator with tapering line weights and a multi-pass glow/shader, or a **GLSL fragment/line shader** for organic oxide formation and electron drift.

### C. Cinematic 3D Quality ("Programmer Primitives" Look)
- **What went wrong:**
  1. **Geometry:** Procedural `BoxGeometry`, `CylinderGeometry`, and `SphereGeometry` with `EdgesGeometry` look like basic CAD blocks, not an award-grade 3D showcase.
  2. **PBR without an Environment Map:** Switching to `MeshStandardMaterial` with `metalness: 0.72` without a `PMREMGenerator` environment map (`RoomEnvironment` or HDRI) makes metallic surfaces look flat/grey because metals rely on environment reflections.
  3. **Hard Cuts & Framing:** The initial implementation toggled `.visible = true/false` at scroll thresholds (hard cuts). Moving Act II chapters along `X` (`-10, -5, 0`) removed the `.visible` cut, but panning laterally across boxes and zooming out via a simple `exp()` formula still lacked cinematic camera choreography (no spline camera path, no smooth orthographic-to-perspective focal shift, no depth layering).

### D. Content & Asset Reality Gap
- Strict anti-invention rules meant there were no real lab-measured I–V curves, no real SEM/TEM micrographs, no real die/wafer photos, and no authored 3D `.glb` models—forcing everything to be procedurally approximated.

### E. Build & CI Friction Encountered (Solved)
- `gitleaks/gitleaks-action@v2` failed on the `walislab` GitHub organization without a paid `GITLEAKS_LICENSE` (solved by downloading and running the open-source `gitleaks` CLI binary directly).
- `rollup@4.70.0` returned HTTP 404 from npm during install (solved via `"overrides": { "rollup": "4.59.0" }`).

---

## 3. Tech Choices to Decide Before the Next Plan

| Area | Option A | Option B | Recommendation |
|---|---|---|---|
| **1. 3D Assets** | Pure procedural Three.js code (`BoxGeometry` / `TubeGeometry`) | **Authored `.glb` models** (Blender/CAD exported with Draco + `EdgesGeometry` overlay) | **Option B** for hero RRAM/FET/probe-station geometry; procedural code only for particles/pulses/crossbar grid. |
| **2. Rendering & Lighting** | Plain `WebGLRenderer` + basic lights | **PBR + `RoomEnvironment`/HDRI + `postprocessing` (`SelectiveBloom`)** | **Option B** (or custom GLSL shaders) if keeping 3D; metals/glass look flat without an environment map. |
| **3. Scroll & Camera Rig** | Hand-rolled `scroll` listener + `lerp` | **Lenis (smooth native scroll) + GSAP ScrollTrigger + `CatmullRomCurve3` camera spline** | **Option B** — makes multi-act camera framing, pinning, and DOM/3D sync predictable and tunable. |
| **4. Visual Direction** | Full 3D WebGL world for Acts II–IV | **2D Canvas / GLSL Shader + SVG hybrid** (like `matis-flow.html`, plus optional 3D hero card) | Worth seriously considering **Option B** if authored 3D `.glb` assets aren't available—2D/GLSL craft beats basic 3D boxes. |
| **5. Act 0 → Act I** | Two separate canvases with fade | **One persistent full-screen `<canvas>`** spanning Act 0 + Act I | **Option B** — eliminates the flash and makes the filament drop directly under `MATIS Lab`. |
| **6. Device Data** | Simulated JS curves in `devices.json` | **Real lab CSV/JSON exports** + approved SEM/die/wafer photos | Supply at least **1 real device dataset** and **1–2 real micrographs/die photos** before Act II/IV implementation. |
