# MATIS Lab Website — v5 Master Plan & Architecture

**Organization:** MATIS Lab (Materials and Advanced Technologies for Integrated Systems), Department of Electrical Engineering, IIT Madras  
**Repository:** `https://github.com/walislab/walislab.github.io`  
**Site Role:** Public **Resource Hub for Students** (compact models, simulation codes, and EDA/modeling guides), complementing the existing lab site (`https://bchakrabarti.wixsite.com/matislab`)  
**Compact Model Licensing:** **MIT License** (Verilog-A, SPICE testbenches, Python scripts); **CC-BY-4.0** (measurement datasets, pending final PI confirmation)  
**Target Branch:** `v5` (built on Astro 7 static output + Three.js PBR + first-principles `.glb` hardware assets)

---

## 1. Executive Summary: Resolving v1 $\rightarrow$ v4

Earlier iterations hit a recurring tradeoff: **v3/v4** used Three.js PBR with procedural `BoxGeometry` primitives (producing a "toy block" look, a 2D-to-3D seam between Act I and Act II, and a Vite `> 500 kB` chunk warning), while the **v4 retrospective plan** proposed dropping Three.js for flat 2D Canvas solely because no authored 3D models existed.

**v5 resolves every architectural conflict at once:**
1. **Authored First-Principles `.glb` Assets:** Replaces all procedural Three.js primitives with **7 custom-built, chamfered, UV-textured `.glb` models** (4 Act II semiconductor stacks + 3 Act IV cleanroom instruments) carrying embedded `Anchor_*` socket nodes.
2. **True Zero-Flash Loading Buffer:** Moves the Act 0 opaque curtain into inline HTML/CSS at `ms = 0` so the site never flashes behind the loader, driving electroforming progress from real asset fetches and WebGL shader compilation (`renderer.compile()`).
3. **Single Persistent Three.js Canvas:** Eliminates the 2D-to-3D split-brain seam by rendering Act 0's horizontal dendrite and electrodes inside the same WebGL canvas (orthographic view), then smoothly tilting into 3D perspective on scroll directly onto `hfox-rram.glb`.
4. **Focused Scope:** Drops the 3-zone CVD tube furnace from Act IV to keep the cleanroom bay tight, fast, and anchored to actual lab hardware photos.

---

## 2. Hard Rules & Non-Negotiables

### 2.1 Content Integrity & Provenance
* **Zero Invented Content:** Never fabricate publications, authors, DOIs, people, dates, or measured lab datasets.
* **Provenance Guard (`scripts/check-content.mjs` + `.github/workflows/guards.yml`):**
  * Enforces a `source` field on every `.md`/`.mdx` entry and `public/data/*.json` file.
  * Fails production builds (`PUBLIC_ALLOW_PLACEHOLDERS=false`) if `TODO`, `PLACEHOLDER`, `lorem`, or `MATIS-M0` appear.
  * Simulated sweeps exported from `ngspice`/OSDI testbenches are explicitly tagged **`MODEL`**; the `MEASURED` toggle stays disabled until Keithley 4200A data is supplied by the PI.

### 2.2 Cleanroom Privacy Isolation
* **GitHub Pages is always public.** No cleanroom SOPs, fabrication recipes, travelers, or layout files may ever be committed to `walislab.github.io`.
* CI blocks private patterns (`*.gds`, `*.oas`, `*traveler*`, `*recipe*`, `*sop*`) and `/people`, and runs the open-source **`gitleaks` CLI binary (`v8.24.2`)** on every push.
* The public site exposes only an outbound **`Recipes · auth ↗`** link pointing to the separate private GitHub organization repository.

### 2.3 Visual Discipline & Scroll Ergonomics
* **Anti-"AI Template" Rules:** No neon gradients, glassmorphism, floating dust particles, bento grids, rounded SaaS cards, or emoji icons. Use hairline `1px` rules, `border-radius: 0`, and selective emissive bloom strictly on live electrical traces, filaments, dipoles, plasma, and SNN spikes.
* **100% Native Scroll:** Use CSS `position: sticky` + scroll-linked damped progress (`visualProgress`). Never intercept `wheel` events, never override native scroll speed (no Lenis), and ensure scrolling back to `scrollY = 0` always returns cleanly to Act I.

---

## 3. Visual System & Rendering Pipeline

### 3.1 Dual-Theme Tokens (`src/styles/tokens.css`)
Open-space dark-field electron microscopy is the default cinematic mode, with an archival light-mode toggle (`prefers-color-scheme` + `data-theme` override). **No millimeter background grid on the cinematic Home page** (open-space `FogExp2` matching `--paper`); retain crisp hairline rules on inner datasheet pages.

| Token | Dark-Field (Default) | Archival Light | Role |
|---|---|---|---|
| `--paper` | `#07080A` | `#F4F2EA` | Primary stage, `FogExp2`, and page background |
| `--surface` | `#0D0F13` | `#ECE9DF` | Technical HUD panels, code blocks, cards |
| `--major` | `#222630` | `#D3CFC0` | `1px` hairline structural rules & borders |
| `--ink` | `#F2EFE9` | `#141414` | Primary typography (`Newsreader`) |
| `--mute` | `#8E8C84` | `#5E5C55` | Secondary telemetry (`DM Mono`) |
| `--acc` | `#5B7CFF` | `#1F3BD1` | Single accent: live traces, `SET` flash, active states |

* **Typography:** `Newsreader` (light optical serif for monumental display and prose) + `DM Mono` (uppercase telemetry, indices, readouts).

### 3.2 Three.js PBR Pipeline & Hardware Tiering
* **Lighting:** `RoomEnvironment` via `PMREMGenerator` for metallic/glass reflections, `HemisphereLight` + key `DirectionalLight`, and `FogExp2` matching `--paper`.
* **Material Auto-Upgrader (`upgradeCellMaterials`):** Automatically traverses loaded `.glb` scenes by material prefix:
  * `MAT_Glass_*` $\rightarrow$ `MeshPhysicalMaterial` (`opacity: 0.16`, `transmission: 0.55`, `depthWrite: false`, `renderOrder: 2`) so interior filaments and dipoles never clip.
  * `MAT_Emissive_*` $\rightarrow$ tuned emissive intensity for selective `UnrealBloomPass`.
  * `MAT_Wafer_*` $\rightarrow$ high-metallic iridescent silicon sheen.
* **Chunk Splitting & FPS Governor (`src/home/tiers.ts`):**
  * Dynamically import `three/examples/jsm/postprocessing/*` only on `T3` (desktop WebGL2) to eliminate the Vite `> 500 kB` chunk warning.
  * Preserve automatic step-down `T3` (Full WebGL2 + Bloom) $\rightarrow$ `T2` (WebGL2, no Bloom) $\rightarrow$ `T1` (2D Canvas fallback) $\rightarrow$ `T0` (Static HTML / `prefers-reduced-motion` / `Save-Data`) if FPS drops below `40 fps` (target: 95th-percentile frame time `< 20 ms`).

---

## 4. First-Principles `.glb` Asset Manifest & Contract

All 7 assets live in `public/models/`, generated reproducibly via `geom_core.py`, `build_act2_devices.py`, `build_nanopvd.py`, `build_minilab060_ebeam.py`, and `build_probe_station.py`. Every asset rests at `y = 0`, is centered at `(x = 0, z = 0)`, faces `+Z`, and exposes empty `Anchor_*` transform nodes.

| Act | Asset (`public/models/`) | Size | Tris | Key Embedded `Anchor_*` Sockets |
|---|---|---|---|---|
| **Act II (1)** | `hfox-rram.glb` | 36.5 KB | 284 | `Anchor_TE_Interface`, `Anchor_BE_Interface`, `Anchor_Cavity_Center` |
| **Act II (2)** | `fefet-hzo.glb` | 68.5 KB | 576 | `Anchor_FE_Cavity_Center`, `Anchor_Channel_Center`, `Anchor_Gate_Top` |
| **Act II (3)** | `aos-fet.glb` | 148.3 KB | 1,028 | `Anchor_Channel_Center`, `Anchor_Source_Edge`, `Anchor_Drain_Edge` |
| **Act II (4)** | `siox-volatile-rram.glb` | 36.5 KB | 284 | `Anchor_TE_Interface`, `Anchor_BE_Interface`, `Anchor_Crossbar_Origin` |
| **Act IV (1)** | `probe-station-4p.glb` | 674.7 KB | 8,918 | `Anchor_Crossbar_Landing`, `Anchor_Aperture_Center`, `Anchor_Objective_Tip`, `Anchor_Chuck_Stage` |
| **Act IV (2)** | `moorfield-nanopvd-sputter.glb` | 813.9 KB | 13,176 | `Anchor_Plasma_Core`, `Anchor_Substrate_Platen`, `Anchor_Viewport_Center`, `Anchor_HMI_Center` |
| **Act IV (3)** | `moorfield-ebeam.glb` | 813.8 KB | 9,522 | `Anchor_EBeam_Origin`, `Anchor_Substrate_Stage`, `Anchor_Viewport_Lower`, `Anchor_LoadLock_Center` |

*Total 3D payload: ~2.59 MB uncompressed (reducible to < 900 KB with Draco/meshopt compression if needed).*

---

## 5. Home Page: The 6-Act Cinematic Storyboard (~950vh Total)

### Act 0 — True Loading Buffer (Electroforming Sweep)
* **Zero-Flash Curtain:** Inline `#act0-curtain` HTML and opaque CSS in `<head>`/`<body>` cover the viewport from `ms = 0`. A synchronous 3-line `<head>` script skips Act 0 immediately on repeat visits (`sessionStorage`) or `prefers-reduced-motion`.
* **Real Progress Binding:** Voltage ramp ($V_{\text{FORM}}: +0.00\ \text{V} \rightarrow +2.40\ \text{V}$, compliance clamp $I_{CC} = 100\ \mu\text{A}$) advances strictly with real `Promise.all` milestones:
  1. `document.fonts.ready`
  2. `dbm.worker.ts` ($120 \times 48$ Dielectric Breakdown Model lattice solve)
  3. `GLTFLoader` pre-fetch of all 4 Act II `.glb` stacks (Act IV `.glb`s stream in asynchronously after Act I settles so initial load stays fast)
  4. `renderer.compile(scene, camera)` to eliminate first-scroll shader stutter
  *(Enforced `2.2 s` minimum display floor and `6.0 s` network timeout fallback.)*
* **Visual:** Horizontal left-to-right dendritic filament forming between vertical `TE · TiN` and `BE · Pt` electrodes inside the **persistent Three.js canvas** (orthographic camera).

### Act I — Hero & Unbroken Perspective Handoff (`100svh`)
* **Transition:** On `SET`, the electrodes retract outward and the formed dendrite eases down to the exact pixel baseline measured from the `MATIS` wordmark (`getBoundingClientRect()`).
* **Typography & Discipline:** `MATIS` writes itself via SVG `stroke-dashoffset`, revealing *Materials and Advanced Technologies for Integrated Systems — Department of Electrical Engineering, IIT Madras*.
* **Student Escape Hatch:** Prominent **`Skip to Resource Hub ↓`** button jumps straight to Act V / `/models` for returning students who want datasheets immediately.
* **Act I $\rightarrow$ Act II Continuity:** Scrolling down from `scrollY = 0` smoothly tilts the **same Three.js camera** from orthographic 2D into 3D perspective directly onto the pristine `hfox-rram.glb` cube—zero cross-fade, zero canvas swap.

### Act II — Four First-Principles Compact Model Devices (`360vh` Sticky Stage)
Locked device sequence arranged on a shared die chuck (`y = 0`), with the camera gliding smoothly along `+X` across four deliberate hold-beats:

1. **`HfO₂-ₓ` Filamentary Non-Volatile RRAM (`hfox-rram.glb`)** — 3-layer MIM cube; starts pristine (no filament). Driven by `createFilamentController(cell, { mode: 'filamentary' })` in `src/home/scene/filamentGrowth.ts`.
2. **Ferroelectric FET (`fefet-hzo.glb`)** — `G / HZO / IL / p-Si` stack; 25 polarization dipole cones flip inside `Anchor_FE_Cavity_Center` on scroll.
3. **Back-Gated AOS Transistor (`aos-fet.glb`)** — Exposed atomic oxide lattice; carrier density wave drifts from `Anchor_Source_Edge` $\rightarrow$ `Anchor_Drain_Edge`.
4. **`SiO₂-ₓ` Filamentary Volatile / Diffusive RRAM (`siox-volatile-rram.glb`)** — 3-layer MIM cube; `createFilamentController(cell, { mode: 'diffusive' })` coalesces $\mathrm{Ag^+}$ nanoparticles into a volatile bridge and relaxes them. Anchored at origin for Act III.

**Minimal Act II HUD + Synchronized SET/RESET Oscilloscope:**
* Clean corner card containing **Model Name**, chapter selector tabs, **`Open Compact Model →`** link (to `/models/[slug]`), and a compact live **I–V Oscilloscope** (`MODEL` badge; `MEASURED` disabled pending PI data).
* **Scroll-Synchronized SET / RESET Loop (RRAM & Diffusive beats):**
  * **Phase `0.00 -> 0.45` (SET / Forming):** Bias sweeps positively ($0 \rightarrow +V_{\text{SET}}$); filament grows from `Anchor_TE_Interface` $\rightarrow$ `Anchor_BE_Interface`, snapping into the Low-Resistance State (`LRS`) with an electric cobalt `#5B7CFF` flash as the oscilloscope traces the upward `SET` jump.
  * **Phase `0.45 -> 0.55` (LRS Hold):** Filament holds bridged across the cavity while the scope traces the ohmic `LRS` return leg.
  * **Phase `0.55 -> 0.90` (RESET / Rupture):** Bias sweeps negatively ($0 \rightarrow -V_{\text{RESET}}$, or drops below $V_{\text{hold}}$ for volatile `SiO₂-ₓ`); the filament thermally ruptures / nanoparticles diffuse apart as the oscilloscope traces the downward `RESET` drop back to `HRS`.
  * **Phase `0.90 -> 1.00` (Camera Glide):** Camera glides smoothly to the next device on the chuck.

### Act III — $21 \times 7$ SNN Crossbar Spelling `MATIS` (`300vh` Sticky Stage)
* Camera pulls back directly from `siox-volatile-rram.glb` (`Anchor_Crossbar_Origin`) as `buildCrossbarFromUnitCell()` tiles the exact 3-layer MIM cube across continuous horizontal bitlines and orthogonal wordlines (`pitch = 3.2`).
* Runs `src/home/snn.ts` (147-junction LIF + online STDP at ~40 Hz); traveling spike pulses potentiate the conductance filaments inside the glass cubes until the array spells **`M-A-T-I-S`**.

### Act IV — Scale Pull-Back to the 3-Tool Cleanroom Bay (`260vh` Sticky Stage)
* **Crossbar $\rightarrow$ Chuck Pivot:** The $21 \times 7$ crossbar scales smoothly down into `Anchor_Crossbar_Landing` on the highlighted central die of `Wafer_200mm_DieGrid` inside **`probe-station-4p.glb`**, while the camera pulls upward through `Anchor_Aperture_Center` between the 4 tungsten probe needles and clears `Anchor_Objective_Tip`.
* **Cleanroom Bench Pan:** Continuing native vertical scroll pans the camera horizontally along `+X` (zero wheel hijacking) across the 3 lab-matched cleanroom tools, each paired with a minimal title + link to `/equipment`:
  1. `x = 0`: **Cascade MicroChamber 4-Probe Station** (`probe-station-4p.glb`)
  2. `x = 12`: **Moorfield nanoPVD-S10A Sputterer** (`moorfield-nanopvd-sputter.glb`, with live $\mathrm{Ar^+}$ plasma torus bound to `Anchor_Plasma_Core`)
  3. `x = 24`: **Moorfield MiniLab 060 E-Beam Evaporator** (`moorfield-ebeam.glb`, with glowing 270° electron-beam arc & vapor plume bound to `Anchor_EBeam_Origin` $\rightarrow$ `Anchor_Substrate_Stage`)

### Act V — Static Student Resource Hub Directory
Below the sticky cinema, scrolling settles into a fast, static directory card grid linking to every inner page:
* **Compact Models** (`/models`)
* **Simulation & EDA Guides** (`/resources`)
* **Research** (`/research`)
* **Publications** (`/publications`)
* **Equipment & Facilities** (`/equipment`)
* **Recipes · auth ↗** (external private GitHub org repo)

---

## 6. Inner Resource Hub & Model Repository Pipeline

All inner pages are plain, fast Astro static routes with zero WebGL/scroll-jacking (Lighthouse mobile target $\ge 85$):
* **`/models` & `/models/[slug]`:** Filterable table (device family, simulator) + datasheet view with spec strip (Model ID, version, **MIT License**, simulators, GitHub repo), KaTeX governing equations, interactive 3-slider JS I–V playground (validated by Vitest parity tests `< 0.01` normalized RMSE), parameter table, tabbed Shiki code blocks (`Verilog-A`, `SPICE`, `Python`) with copy buttons, and **Copy BibTeX** + Zenodo DOI.
* **`/resources`, `/research`, `/publications`, `/equipment`:** Carried over from v2/v4 with real MATIS Lab content and inline BibTeX drawers.
* **Global Command Palette (`⌘K` / Mobile `Search`):** Build-time JSON search index across all acts, models, guides, and publications.
* **Automated Model CI (`scripts/sync-models.mjs` + `.github/workflows/sync-models.yml`):** Aggregates `model.yml` manifests across `walislab` GitHub repos at build time; every model repo runs OpenVAF $\rightarrow$ OSDI compilation + `ngspice` testbench verification, automatically excluding failing models.

---

## 7. Locked Build, CI & Tooling Fixes (Carried Forward)

1. **Astro 7 Markdown Math:** Install `@astrojs/markdown-remark` and pass `processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] })` in `astro.config.mjs`.
2. **Shiki Language Mapping (`src/lib/shiki.ts`):** Map `spice` / `ngspice` / `ads` $\rightarrow$ `ini` and `veriloga` $\rightarrow$ `verilog`.
3. **Rollup Pin:** Keep `"overrides": { "rollup": "4.59.0" }` in `package.json` to avoid the Rollup `4.70.0` registry 404.
4. **Gitleaks Secret Scanning:** Download and execute the open-source `gitleaks` CLI binary (`v8.24.2`) directly in `.github/workflows/guards.yml` (avoids paid org-license requirement on `gitleaks-action@v2`).
5. **Sandboxed Builds:** Run `ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run build`.
6. **Vite Bundle Splitting:** Split `three` core vs. `three/examples/jsm/postprocessing` via `vite.build.rollupOptions.output.manualChunks` so no chunk exceeds `500 kB`.

---

## 8. Phased v5 Implementation Order & Acceptance Checklist

### Build Order
1. **Asset & Contract Commit:** Add the 7 `.glb` files to `public/models/` and `src/home/scene/filamentGrowth.ts` to the `v5` branch.
2. **Act 0 $\rightarrow$ Act I Unified Canvas:** Inline the opaque `#act0-curtain` in `index.html`, bind progress to real `Promise.all` + `renderer.compile()`, and verify zero cold-load flash and exact `MATIS` baseline alignment at `360px`, `768px`, and `1440px`.
3. **Act II Integration (`src/home/scene/act2.ts`):** Load the 4 device `.glb`s, attach `createFilamentController`, FeFET dipole cones, and AOS carrier stream via `Anchor_*` nodes, and wire the synchronized SET/RESET oscilloscope (`0.00 -> 0.45` SET, `0.55 -> 0.90` RESET).
4. **Act III Crossbar (`src/home/scene/act3.ts`):** Swap procedural pillars for `buildCrossbarFromUnitCell()` using `siox-volatile-rram.glb` driven by `snn.ts` (`M-A-T-I-S` STDP pattern).
5. **Act IV Cleanroom Bay (`src/home/scene/act4.ts`):** Load `probe-station-4p.glb`, `moorfield-nanopvd-sputter.glb`, and `moorfield-ebeam.glb`, anchor the Act III crossbar pullback into `Anchor_Crossbar_Landing`, and bind plasma/e-beam FX to their socket nodes.
6. **QA, Chunk Split & Playwright Audit:** Verify Vite chunks `< 500 kB`, `< 20 ms` 95th-percentile frame times on throttled CPU, and capture Playwright screenshots across all 6 acts in both themes.

### Launch Acceptance Checklist
- [ ] Cold load with cache disabled shows zero flash of the site behind Act 0.
- [ ] Repeat visit (`sessionStorage`) and `prefers-reduced-motion` skip Act 0 cleanly.
- [ ] Scrolling back to `scrollY = 0` returns cleanly to Act I; zero wheel/scroll-speed hijacking.
- [ ] Act II `hfox-rram.glb` and `siox-volatile-rram.glb` visibly grow (SET) and rupture (RESET) in sync with the corner oscilloscope.
- [ ] Act III $21 \times 7$ crossbar tiles cleanly from the 3-layer cube and converges to spell `MATIS`.
- [ ] Act III $\rightarrow$ Act IV pulls cleanly out of `Anchor_Crossbar_Landing` on the Cascade chuck and pans across the nanoPVD and MiniLab 060.
- [ ] `npm run build`, `astro check`, Vitest I–V parity tests, provenance guard, and `gitleaks` all pass with zero warnings/errors.
- [ ] **PI Sign-Off Items (for final public swap):** Real Keithley 4200A measured I–V exports (to unlock `MEASURED` toggle), public-safe SEM micrographs/equipment photos, and private org repo ownership for `Recipes · auth`.