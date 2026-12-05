# MATIS Lab Website: Master Plan v6 (Final Build Spec)

**Lab:** MATIS (Materials and Advanced Technologies for Integrated Systems), Dept. of Electrical Engineering, IIT Madras
**Repo / site:** `github.com/walislab/walislab.github.io` → `https://walislab.github.io` (GitHub Pages, static, Astro)
**Role:** public resource hub for students (compact models, simulation codes, EDA guides), complementing the lab's main site `https://bchakrabarti.wixsite.com/matislab`
**Supersedes:** v5 plan, Master Plan v3, the earlier agent brief, `V3_RETROSPECTIVE.md` conclusions. Where files conflict, **this file wins**. Reference only: `matis-flow.html` (2D logic prototype).

---

## 0. Rules for the implementing agent (read first)

1. **Never invent content.** No made-up publications, authors, DOIs, people, dates, measured data, or equipment. Simulated curves are allowed only when generated from the lab's supplied model code and labelled `MODEL`.
2. **Work in phases (Section 9). After phases P1 to P6 you must stop and show screenshots** from the QA script (9.1) and wait for approval before continuing. Never claim a visual result is good without screenshots.
3. **Keep `PROGRESS.md`** at the repo root: done, blocked, assumptions, open questions.
4. **Do not deviate** from tokens, scroll model, privacy rules, or the HUD-sync rule (5.4). If something seems wrong or impossible, stop and ask.
5. **Verify library APIs against installed versions' docs**; pin exact versions. Prefer deleting complexity to adding it.
6. **Nothing private enters this repo, ever** (Section 2.2).

---

## 1. Decisions locked

| # | Decision |
|---|---|
| D1 | **Acts 0 and I are plain inline HTML/SVG/CSS** (no WebGL, no Three.js). They paint in the first network round trip. WebGL is created in the background during Act 0 and takes over at the Act I → II handoff. |
| D2 | Act 0 grows the filament **left to right** between two vertical electrodes (`TE · TiN` and `BE · Pt`). It is a real loading screen, not an overlay on a visible site. |
| D3 | **Writing effect** for the `MATIS` wordmark (5.1). Full name appears below. |
| D4 | **No loader on repeat visits.** Stored flag, versioned only by design changes, plus `Replay intro` in the footer. |
| D5 | **Native scroll only.** One timeline drives camera and UI. Every device/tool box appears exactly when its model is on screen (5.4). |
| D6 | Act II devices: `hfox-rram`, `fefet-hzo`, `aos-fet`, `siox-volatile-rram`. Other supplied models appear on `/models` only. |
| D7 | Act IV tools: Cascade 4-probe station, Moorfield nanoPVD-S10A sputterer, Moorfield MiniLab 060 e-beam evaporator. **No CVD** for now; the bay is extensible. |
| D8 | Theme follows the device (`prefers-color-scheme`) with a persistent manual toggle. |
| D9 | Hosting: `walislab.github.io` only. Preview builds go to a separate preview repo (see P0). |
| D10 | No People page anywhere. `/publications` hidden until real entries exist. |
| D11 | Licenses: MIT (code); CC-BY-4.0 (datasets, pending PI confirmation). |

---

## 2. Hard rules

### 2.1 Content integrity and provenance
- Every `.md/.mdx` entry and `public/data/*.json` carries a `source` field. `scripts/check-content.mjs` fails production builds (`PUBLIC_ALLOW_PLACEHOLDERS=false`) on missing `source`, or on `TODO`, `PLACEHOLDER`, `lorem`, `MATIS-M0`.
- Oscilloscope curves are exported by a reproducible script from the supplied model code (ngspice/OSDI), tagged **`MODEL`**, with provenance (model version, command, date). The `MEASURED` toggle stays disabled until real instrument data arrives.
- Schematic physics visuals (filament growth, dipoles, carrier drift) are allowed but must read as illustration, never as measurements.

### 2.2 Privacy
- GitHub Pages is always public. No SOPs, recipes, travelers, masks, unpublished data, or credentials in any commit.
- CI blocks `*.gds`, `*.oas`, `*traveler*`, `*recipe*`, `*sop*`, `/people`, and runs the open-source `gitleaks` CLI (`v8.24.2`) directly (not `gitleaks-action`).
- The site only shows an outbound `Recipes · auth ↗` link to the private org repo. Never embed its content or gate with client-side passwords.
- Photos: PI-approved only, EXIF stripped.

### 2.3 Visual and scroll discipline
- No neon gradients, glassmorphism, floating dust, bento grids, rounded SaaS cards, emoji icons, millimeter grid on the cinematic home page. `border-radius: 0`, 1px hairlines. Bloom only on live traces, filaments, dipoles, plasma, spikes.
- **Never intercept `wheel`/`touch` scrolling, never change scroll speed, no Lenis.**

---

## 3. Visual system and rendering

### 3.1 Tokens (`src/styles/tokens.css`)
| Token | Dark-field | Archival light | Role |
|---|---|---|---|
| `--paper` | `#07080A` | `#F4F2EA` | stage, fog, background |
| `--surface` | `#0D0F13` | `#ECE9DF` | HUD boxes, code blocks |
| `--major` | `#222630` | `#D3CFC0` | 1px rules |
| `--ink` | `#F2EFE9` | `#141414` | primary text |
| `--mute` | `#8E8C84` | `#5E5C55` | telemetry |
| `--acc` | `#5B7CFF` | `#1F3BD1` | only accent: traces, SET flash, active states |

Dark values apply under `prefers-color-scheme: dark` (guarded by `:root:not([data-theme="light"])`) **and** `:root[data-theme="dark"]`. 3D and 2D scenes read tokens at runtime and repaint on theme change.

**Type:** Newsreader (display, prose), DM Mono (telemetry, labels, tabular figures). Self-hosted via `@fontsource`, Latin subset, preload the display face only.

### 3.2 Three.js pipeline
- `RoomEnvironment` through `PMREMGenerator`, `HemisphereLight` + key `DirectionalLight`, `FogExp2` matching `--paper`.
- `upgradeCellMaterials` by material prefix: `MAT_Glass_*` → `MeshPhysicalMaterial` (opacity ~0.16, transmission ~0.55, `depthWrite:false`, `renderOrder:2`); `MAT_Emissive_*` → tuned emissive for selective bloom; `MAT_Wafer_*` → metallic silicon sheen.
- Postprocessing (`three/examples/jsm/postprocessing/*`) is dynamically imported on tier T3 only. Split `three` core and postprocessing with `manualChunks` so no chunk exceeds 500 kB.
- Use `renderer.compileAsync` (when available) so shader compilation never blocks the loader animation.

### 3.3 Tiers and FPS governor (`src/home/tiers.ts`)
| Tier | When | Behavior |
|---|---|---|
| T3 | desktop WebGL2 | PBR + bloom |
| T2 | most phones/tablets | WebGL2, no bloom, DPR ≤ 1.5, fewer instances |
| T1 | no WebGL / failure | 2D canvas versions of Acts II to IV (logic from `matis-flow.html`) |
| T0 | no JS, `prefers-reduced-motion`, Save-Data | static frame per act, same text, all links work |

Governor: measure first ~90 frames and every ~5s; below 40fps step down one tier, persist in `sessionStorage`, never step up automatically. Target: 95th-percentile frame time < 20 ms. Debug overlay on key `D` (tier, fps, draw calls, scroll progress, per-model focus).

---

## 4. Asset manifest (`public/models/`)

Generated reproducibly (`geom_core.py`, `build_act2_devices.py`, `build_nanopvd.py`, `build_minilab060_ebeam.py`, `build_probe_station.py`). Every asset rests at `y = 0`, centered at `x = 0, z = 0`, faces `+Z`, exposes empty `Anchor_*` nodes.

| Act | File | Size | Tris | Key anchors |
|---|---|---|---|---|
| II | `hfox-rram.glb` | 36.5 KB | 284 | `Anchor_TE_Interface`, `Anchor_BE_Interface`, `Anchor_Cavity_Center` |
| II | `fefet-hzo.glb` | 68.5 KB | 576 | `Anchor_FE_Cavity_Center`, `Anchor_Channel_Center`, `Anchor_Gate_Top` |
| II | `aos-fet.glb` | 148.3 KB | 1,028 | `Anchor_Channel_Center`, `Anchor_Source_Edge`, `Anchor_Drain_Edge` |
| II | `siox-volatile-rram.glb` | 36.5 KB | 284 | `Anchor_TE_Interface`, `Anchor_BE_Interface`, `Anchor_Crossbar_Origin` |
| IV | `probe-station-4p.glb` | 674.7 KB | 8,918 | `Anchor_Crossbar_Landing`, `Anchor_Aperture_Center`, `Anchor_Objective_Tip`, `Anchor_Chuck_Stage` |
| IV | `moorfield-nanopvd-sputter.glb` | 813.9 KB | 13,176 | `Anchor_Plasma_Core`, `Anchor_Substrate_Platen`, `Anchor_Viewport_Center`, `Anchor_HMI_Center` |
| IV | `moorfield-ebeam.glb` | 813.8 KB | 9,522 | `Anchor_EBeam_Origin`, `Anchor_Substrate_Stage`, `Anchor_Viewport_Lower`, `Anchor_LoadLock_Center` |

Total ~2.59 MB (compress with Draco/meshopt if the budget requires). **Act IV files load only after Act I settles.**

**Asset gate (P1):** before any scene wiring, render a turntable contact sheet of all 7 models (4 angles each, both themes, with the real materials/environment) and get approval. Models that look like toy blocks are fixed or replaced before moving on.

---

## 5. Scroll and timeline engine (the core of "great scrolling")

### 5.1 Principles
- **Scene = f(scroll).** Camera, model state, and UI are pure functions of one damped progress value, so scrolling backward is exactly the reverse, and Act I is always reachable by scrolling to the top (Act 0 is never re-entered).
- **One timeline file** (`src/home/timeline.ts`) holds keyframes (progress → camera pose, per-model state, HUD targets). Never scatter scroll thresholds across components.
- Damping applies to the *visual* progress, not the scroll position: `visual += (target − visual) · (1 − exp(−dt · 5.7))`.
- **Teleport rule:** when the target jumps more than ~0.15 (anchor links, palette, skip, restored scroll), do not crawl through every beat. Run a ~450 ms critically damped glide, freeze HUD updates during it, and release on arrival.
- **Dwell zones:** each beat has a hold plateau (~65% of its stretch) with a still camera so the box can be read, then eased glides between beats. Gentle `scroll-snap-type: y proximity` on beat anchors is allowed; mandatory snapping is not.
- **Restoration:** the first frame must reflect the current `scrollY` (reloads and back/forward). Per-act and per-device hash anchors (`#models`, `#device-fefet`, `#bench`) are supported.
- Use `svh/dvh` units and a `ResizeObserver` so mobile URL-bar changes never jump the scene.

### 5.2 Writing effect (Act I wordmark)
- `scripts/make-wordmark.mjs` converts the "MATIS" glyphs from Newsreader to SVG path data (opentype.js) at build time, so the wordmark is inline SVG and needs no font load.
- Effect: outline draws on (`stroke-dashoffset`), a bright e-beam "write head" dot follows the leading edge, then the fill fades in (~1.4 s). The full name and department line fade/type in below it once the fonts are ready.
- Reduced motion: instant. Repeat visits: short ~0.6 s version.

### 5.3 Smoothness engineering
- Act 0 progress uses compositor-friendly animation (CSS transform/clip on a mask that slides), so heavy parsing on the main thread cannot freeze it.
- No layout reads inside the render loop. Cache rects; update on resize.
- Render the WebGL canvas only while its sections intersect the viewport; pause otherwise. DPR ≤ 2.

### 5.4 HUD-sync rule (every box appears exactly with its model)
- For each model *i*, compute a **focus weight** from the same camera each frame: `focus_i = smoothstep(...)` of (a) how centered the model's projected bounding box is, and (b) whether it covers at least ~12% of the shorter viewport side.
- HUD box opacity: `smoothstep(0.55, 0.85, focus_i)`. Never time-based, never scroll-threshold-based.
- Box anchors to the model's projected bounds (using `Anchor_*` nodes), clamped inside the viewport; on phones it becomes a bottom sheet.
- Hidden boxes get `inert`/`visibility:hidden`, so only visible boxes are focusable. At most one device box is above 0.2 opacity at any time.
- **Playwright assertion:** at ≥5 scroll samples per beat, `window.__matis.debug()` returns per-model focus and HUD opacity. The test fails if a box is visible while its model is not, or the reverse.
- Content of a device box: model name, `Open Compact Model →` link (only if the page exists, otherwise disabled), chapter tabs, and the MODEL oscilloscope (added in P7).

---

## 6. Home page storyboard (~950vh total)

### Act 0: True loading buffer (left-to-right electroforming)
- **First paint:** inline `#act0` (opaque curtain + SVG electrodes + filament mask + percentage), critical HTML+CSS+script ≤ ~14 KB compressed, so it appears in the first round trip. A 3-line synchronous `<head>` script decides: skip on repeat visits (`localStorage` key `matis:intro:v1`, bumped only on intentional redesign), skip on `prefers-reduced-motion`, force with `?intro=1`.
- **Never visible behind it:** the page is hidden and scroll-locked until Act 0 ends. The site is not an overlay; it simply does not exist yet visually.
- **Visual:** vertical `TE · TiN` (left) and `BE · Pt` (right) electrodes with insulator between. A dendritic filament grows left to right. Readouts: `V_FORM +0.00 → +2.40 V`, `I_CC = 100 µA`, and a percentage.
- **Filament shape:** realistic dielectric-breakdown dendrites **baked at build time** (`scripts/bake-filament.mjs` runs the 120 × 48 DBM solve and writes 3 variants as inline SVG path data). No runtime solver, nothing to jank.
- **Real progress (milestones, not bytes):** `document.fonts.ready`, Three.js chunk fetched, 4 Act II GLBs fetched (weighted by size), HDR/environment ready, `renderer.compileAsync` done. Floor 2.2 s on first visit, 6.0 s timeout fallback (anything unfinished streams in later; Act II shows a poster frame until ready).
- **End:** `SET · FILAMENT BRIDGED` flash in `--acc`, electrodes retract outward, curtain releases. The filament eases to the exact baseline of the wordmark, measured from the inline SVG.
- **Done when:** cold load with cache disabled shows no flash of the site; repeat visit skips cleanly; the loader stays smooth while the 3D chunk parses.

### Act I: Hero and landing (`100svh`)
- `MATIS` wordmark writes itself (5.2) above the settled filament; the full lab name and "Department of Electrical Engineering · IIT Madras" appear below.
- **Header (student-first):** `Models · Guides · Research · Equipment · Publications (if live) · Search · Recipes · auth ↗`, theme toggle. The bar fades in as the text writes.
- **`Skip to Resource Hub ↓`** button jumps to Act V (teleport rule applies).
- Scrolling back to `scrollY = 0` always returns here.
- **Act I → II handoff:** scrolling down, the hero text lifts away; the hidden WebGL canvas (already warmed up) fades in showing an orthographic side view whose ground line is **pixel-matched to the SVG filament baseline**; the pristine `hfox-rram` cube rises out of that line while the camera tilts from orthographic to perspective. Zero cross-fade of different imagery; the only swap is a flat line replaced by the identical flat line.
- **Done when:** the swap is invisible at 360, 768, and 1440 px widths (screenshot diff of the frames before/after).

### Act II: Four device chapters (`360vh` sticky)
Devices share a die chuck at `y = 0`; the camera glides along `+X`. Order: **HfO₂-ₓ RRAM → FeFET (HZO) → AOS FET → SiO₂-ₓ volatile RRAM** (the last stays anchored for Act III). Each beat ≈ 90vh.

| Local progress | Content |
|---|---|
| 0.00 to 0.45 | **SET / forming** (RRAM, diffusive): filament grows `Anchor_TE → Anchor_BE`, `--acc` flash on LRS. FeFET: dipoles flip up. AOS: carrier wave starts. |
| 0.45 to 0.55 | **Hold** (LRS / on state) |
| 0.55 to 0.90 | **RESET / rupture**: filament ruptures (RRAM) or particles diffuse apart (diffusive, below `V_hold`). FeFET: dipoles flip down. AOS: carriers recede. |
| 0.90 to 1.00 | Camera glide to the next device |

- 25 polarization cones flip inside `Anchor_FE_Cavity_Center`; carrier density wave drifts `Anchor_Source_Edge → Anchor_Drain_Edge`; `createFilamentController(cell, { mode: 'filamentary' | 'diffusive' })` in `src/home/scene/filamentGrowth.ts`.
- HUD per 5.4. The **MODEL oscilloscope** (I–V, `MODEL` badge, `MEASURED` disabled) is added in P7 and must stay in sync with the SET/RESET phases above.
- **Done when:** each box appears and disappears exactly with its model (Playwright test), and scrolling backward undoes every state.

### Act III: 21 × 7 SNN crossbar spelling MATIS (`300vh` sticky)
- The camera pulls back from `siox-volatile-rram` (`Anchor_Crossbar_Origin`). The cell lays into place and `buildCrossbarFromUnitCell()` tiles the exact 3-layer cell across wordlines/bitlines (`pitch = 3.2`).
- `src/home/snn.ts`: 147-junction LIF + online STDP at ~40 Hz, with a **teacher signal** that potentiates the target pixels and depresses the rest. Label it "illustrative training", never "emergent learning".
- **Pixel font (3 × 5), exactly fitting 21 × 7** (1-column margins, 1-column gaps):
```
M     A     T     I     S
X.X   .X.   XXX   XXX   XXX
XXX   X.X   .X.   .X.   X..
XXX   XXX   .X.   .X.   XXX
X.X   X.X   .X.   .X.   ..X
X.X   X.X   .X.   XXX   XXX
```
- Time-driven (not scrub-driven): scrolling back must not corrupt it. Keep the sim state deterministic from a seed and replay quickly on re-entry.
- **Done when:** the array visibly converges to MATIS in ~10 s of dwell and resets cleanly on re-entry.

### Act IV: Scale pull-back to the cleanroom bay (`260vh` sticky)
- The crossbar scales down into `Anchor_Crossbar_Landing` on the central die of `Wafer_200mm_DieGrid` inside `probe-station-4p.glb`. The camera rises through `Anchor_Aperture_Center` between the four tungsten needles and clears `Anchor_Objective_Tip`; the needles land on pads (probing).
- **Bay pan:** native vertical scroll pans the camera along `+X` across three tools, each with a minimal title box synced by 5.4 and linked to `/equipment` (when live): `x=0` Cascade MicroChamber 4-probe station; `x=12` Moorfield nanoPVD-S10A (Ar⁺ plasma torus at `Anchor_Plasma_Core`); `x=24` Moorfield MiniLab 060 e-beam (270° beam arc and plume `Anchor_EBeam_Origin → Anchor_Substrate_Stage`).
- **Extra controls so horizontal exploration is never a trap:** swipe/drag, left/right arrow buttons, and ←/→ keys, all mapped to the same timeline.
- Adding a tool later means adding a GLB and an entry in `equipment.json`; the layout spaces tools automatically.
- **Done when:** the zoom is continuous from Act III and tool boxes obey 5.4.

### Act V: Static directory
Calm grid below the cinema, fully usable without JS: Compact Models, Simulation & EDA Guides, Research, Equipment & Facilities (if live), Publications (if live), `Recipes · auth ↗`, main lab site ↗. Footer: licenses, GitHub org, `Replay intro`, theme toggle.

---

## 7. Inner pages and model pipeline

Plain, fast Astro routes, no WebGL, no scroll-jacking. Lighthouse mobile: Performance ≥ 90, Accessibility ≥ 95, SEO ≥ 95.

- **`/models`, `/models/[slug]`:** filterable table (device family, simulator) and datasheet: spec strip (ID, version, MIT license, simulators, repo, Zenodo DOI), KaTeX equations, 3-slider JS I–V playground (Vitest parity vs. ngspice fixtures, normalized RMSE < 0.01, otherwise hidden), parameter table, tabbed Shiki code (Verilog-A, SPICE, Python) with Copy buttons, `Copy BibTeX`.
- **Model ingestion (first task of P8):** inventory the lab's supplied model code. For each model record name, device, language, simulator, license, testbench status in `PROGRESS.md`; every model gets a `/models` entry (not necessarily a cinema scene). No entry without real code.
- **`/resources`, `/research`:** real content only. Research pillars: Materials and Devices (2D materials, high-k dielectrics, AOS for RRAM, ferroelectric memories, AOS transistors); Circuits and Systems; Multi-scale modeling.
- **`/equipment`:** real facts and approved photos only (probe station, nanoPVD-S10A, MiniLab 060). `/publications`: hidden until real entries exist. `/collaborations`, `/news`: phase 2.
- **Palette (`Cmd/Ctrl+K`, mobile "Search"):** build-time JSON index (models, guides, research, equipment, home acts and device scenes).
- **Model CI:** `scripts/sync-models.mjs` + `sync-models.yml` aggregate `model.yml` from org repos (using `GITHUB_TOKEN`); every model repo runs OpenVAF → OSDI and an ngspice testbench; failing models are excluded. Zenodo for DOIs.
- **Curve export:** `scripts/export-curves.*` runs the supplied model code and writes `public/data/*.json` with provenance and the `MODEL` tag.

---

## 8. Tooling fixes carried forward
1. Astro 7 math: install `@astrojs/markdown-remark`, pass `processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] })`.
2. Shiki: map `spice | ngspice | ads → ini`, `veriloga → verilog` (`src/lib/shiki.ts`).
3. Pin `"overrides": { "rollup": "4.59.0" }` (avoid the 4.70.0 registry 404).
4. gitleaks via the open-source CLI binary, not the paid action.
5. Sandboxed builds: `ASTRO_TELEMETRY_DISABLED=1 XDG_CONFIG_HOME=/tmp npm run build`.
6. `manualChunks` for `three` vs. postprocessing (no chunk over 500 kB).

---

## 9. Build order (stop for approval where marked)

**P0: Safety and scaffolding.** Replace the live site's run 1 content (invented models/people/papers) with a minimal honest holding page. Set up the `v5`/`v6` working branch, tokens, fonts, guards (content check, path block list, gitleaks), and a **preview deployment** in a separate repo (Pages allows one site per repo, so use e.g. `walislab/walislab-preview` with a `base` path) so main stays untouched until approval.
*Check:* guards fail on a planted `TODO`/`.gds`; preview URL works.

**P1: Asset gate.** Contact sheets of all 7 GLBs (Playwright + a minimal viewer). 🛑 *Approval required.*

**P2: Act 0 + Act I vertical slice.** Inline loader, baked filament, writing effect, header, skip button, repeat-visit logic. 🛑 *Approval required.*
*Check:* no flash on cold load (cache disabled); smooth while the 3D chunk loads in the background; correct at 360/768/1440.

**P3: Timeline engine + Act I → II handoff + first device (`hfox-rram`) with HUD-sync.** 🛑 *Approval required.*
*Check:* teleport rule works; reverse scroll is exact; Playwright HUD-sync test passes.

**P4: Remaining Act II devices** (FeFET, AOS, SiO₂-ₓ volatile). 🛑 *Approval required.*

**P5: Act III** (crossbar, SNN, MATIS). 🛑 *Approval required.*

**P6: Act IV** (probe landing, tool bay, extra controls). 🛑 *Approval required.*

**P7: MODEL oscilloscope** synced to the Act II phases (`MEASURED` disabled).

**P8: Act V, inner pages, model ingestion and pipeline, palette.**

**P9: Fallbacks and polish:** T1/T0 for all acts, governor, chunk split, accessibility audit, Open Graph, mid-range Android test.

**P10: Launch:** PI sign-offs (Section 11), switch main to the new build, verify live.

### 9.1 QA script (`npm run shots`)
Playwright captures PNGs at fixed scroll stops (every beat start/mid/end of Acts I to IV) in viewports 360×800, 768×1024, 1440×900, both themes, plus a forced-T1 run and a reduced-motion run. Output to `qa/shots/<phase>/` with a contact sheet and the `__matis.debug()` JSON. It also records a frame-time trace for the 95th-percentile check. Every approval gate uses these outputs.

---

## 10. Acceptance checklist
- [ ] Cold load (cache disabled) shows no flash of the site behind Act 0; loader paints in the first round trip.
- [ ] Repeat visit and `prefers-reduced-motion` skip Act 0; `Replay intro` and `?intro=1` work.
- [ ] Wordmark writes itself; full name below; handoff to WebGL has no visible swap.
- [ ] Scrolling to the top always returns cleanly to Act I; no scroll-speed or wheel hijacking; teleport jumps never crawl.
- [ ] Every device/tool box appears and disappears exactly with its model (Playwright HUD-sync test green).
- [ ] RRAM and diffusive devices visibly grow and rupture in sync with the MODEL oscilloscope; FeFET dipoles and AOS carriers animate.
- [ ] Act III array converges to `MATIS` and resets on re-entry; Act IV zoom is continuous and probes land.
- [ ] Act IV horizontal exploration works with scroll, swipe/drag, arrows, and keys.
- [ ] Both themes correct in DOM and canvases; theme change repaints live.
- [ ] Tier fallbacks T3 to T0 render every act; governor downgrades without flapping.
- [ ] No invented content; `check-content`, guards, gitleaks all green; no People content.
- [ ] 95th-percentile frame time < 20 ms (desktop, throttled CPU); sustained ≥ 50 fps on a mid-range Android.
- [ ] `npm run build`, `astro check`, Vitest parity tests pass with zero warnings; no chunk > 500 kB.

---

## 11. Risks and mitigations
| Risk | Mitigation |
|---|---|
| Loader janks while Three.js parses | Compositor-friendly loader animation, `compileAsync`, WebGL created hidden in the background |
| Procedural GLBs look like toy blocks | P1 asset gate, PBR environment map, fix or replace before wiring |
| Handoff seam between SVG and WebGL | Pixel-matched flat line, screenshot-diff test at three widths |
| Boxes drift from their models | Single timeline, focus-weight rule, Playwright assertion |
| Jumpy scroll / restored scroll | Teleport rule, first-frame-from-`scrollY` rule |
| Phones can't take the full scene | Tiers, governor, T1/T0 fallbacks, Act IV models lazy-loaded |
| Invented or wrong science presented as real | `MODEL` tagging, provenance guard, parity tests, PI review |
| Private recipe leak | Separate private repo, CI block list, gitleaks, outbound link only |
| Live site shows invented content | P0 holding page, preview deployment |

---

## 12. Open items (PI / lab sign-off)
1. Real Keithley 4200A exports (to unlock `MEASURED`), plus public-safe SEM micrographs and equipment photos.
2. Confirmation of CC-BY-4.0 for datasets and MIT for code.
3. Owner of the private recipes repo and its access list.
4. Real cell dimensions for the Act III scale bar.
5. Which supplied models become public `/models` entries.
6. Whether `/publications` and `/equipment` go live at launch.
