# MATIS Lab Website: Master Plan v3 (Build Spec for the Implementing Agent)

**Lab:** MATIS (Materials and Advanced Technologies for Integrated Systems), Dept. of Electrical Engineering, IIT Madras
**Site:** `https://walislab.github.io` (GitHub Pages, static)
**Role:** public resource hub for incoming and current students (compact models, simulation codes, EDA/modeling guides), complementing the lab's main site `https://bchakrabarti.wixsite.com/matislab`
**This document supersedes:** `projectplan.md`, `projectplan_v2.md`, `MATIS_SITE_AGENT_BRIEF.md`, and the earlier master-plan draft. Where they conflict, this file wins.

---

## 0. Rules for the implementing agent (read first)

1. **Never invent content.** No made-up models, papers, authors, DOIs, people, dates, equipment, or numbers presented as real. If something real is missing, stop and ask, or render a clearly marked placeholder that the production build refuses to ship (see 7.3).
2. **Work in small phases** (Section 11). Each phase has a "Done when" check. Run `npm run build` and the listed checks before starting the next phase.
3. **Keep `PROGRESS.md`** at the repo root: what is done, what is blocked, what you assumed. Update it after every phase.
4. **Do not deviate** from the tokens, fonts, scroll model, or privacy rules. If a requirement seems wrong or impossible, stop and ask instead of improvising.
5. **Verify library behavior against the installed version's docs.** Framework APIs move (see the Astro notes in 10.2). Pin exact versions in the lockfile.
6. **Nothing private enters this repo, ever**, not even temporarily (Section 9).
7. Prefer deleting complexity to adding it. If an effect costs frames on a mid-range phone, simplify it.

---

## 1. Decisions locked

| Topic | Decision |
|---|---|
| Theme | Follows the visitor's device setting (`prefers-color-scheme`). Both themes are first-class. A manual toggle overrides and persists (`localStorage`, `data-theme`). |
| Build base | **Fresh Astro project.** Reuse only the content-collection schemas from Run 1. Purge all Run 1 sample content (see 7.4). |
| Rendering | **Three.js/WebGL for the key scenes** (Acts II to IV) with a **2D canvas fallback** and a static fallback (Section 4.2). Loader and hero are 2D/DOM, so first paint never waits on WebGL. |
| Hosting | `walislab.github.io` only. No custom domain. Astro at repo root, `site: 'https://walislab.github.io'`, no `base`. |
| Builder | Another AI agent. This plan is written to be executed step by step with explicit checks. |
| People | **No People page** and no people content anywhere (nav, palette, directory). |
| Real material | Some fitted model curves and photos exist. Other assets will be created only if they have real value (Appendix B). |
| Licenses | Code: MIT. Datasets: CC-BY-4.0 *pending PI confirmation*. |
| Privacy | Recipes live in a separate private org repo. The public site only shows an outbound `Recipes · auth ↗` link. |

**Assumptions to confirm (agent: record them in `PROGRESS.md`):**
- `/publications` ships only if the lab supplies real entries; otherwise it is hidden by a feature flag.
- `/equipment`, `/collaborations`, `/news` are phase 2, populated from verified content on the main lab site.
- Act II chapters are generated from the real data files that exist. A device with no real fitted data does not get a chapter.

---

## 2. Mission and hard constraints

**Dual mission**
1. **Cinematic home page:** one unbroken optical pullback: *one filament, then a device, then an array, then a network, then the bench behind it.*
2. **Fast, plain resource hub:** every inner page is searchable, readable, and free of scroll-jacking. A student must be able to reach a model datasheet in two taps, whatever the home page is doing.

**Constraints**
- Static hosting only (GitHub Pages limits: site under ~1 GB, files under 100 MB, soft ~100 GB/month bandwidth).
- Content integrity and privacy rules in Sections 0, 7, and 9 are non-negotiable.
- Anti-template discipline: no neon gradients, glassmorphism, floating particles, drop-shadow glows, bento grids, emoji icons, centered-hero-over-blobs, or `border-radius` on technical surfaces. Luminescence is reserved for live electrical traces, filaments, and spikes.

---

## 3. Concept and art direction (the Awwwards bar)

**Concept: "One Pullback."** The home page is a single continuous camera move through scales (nm to mm to cm). Nothing cuts. Every act hands its subject to the next: the loader's filament becomes the hero's baseline; the last RRAM cell becomes one pixel of the crossbar; the crossbar becomes one die on a wafer on a probe-station chuck. The scroll bar is the zoom knob.

**What makes it feel award-grade (all must be present):**
- **Continuity:** no hard cuts or section-to-section fades. Handoffs are choreographed (see Section 5).
- **Physical honesty:** every animation is driven by a real or physically faithful variable (voltage, conductance, tunnel gap, spike time). Readouts show those variables.
- **Instrument typography:** monumental light serif against micro-tracked mono telemetry, with tabular figures.
- **Restraint:** flat fills, 1px hairlines, one accent color. Light comes only from live traces.
- **Craft in the small things:** custom probe cursor (desktop), considered hover and focus states, tuned easing, perfect loading and fallback states.
- **Usability under the show:** persistent skip control, chapter rail, command palette, and a plain directory at the end.

**Awwwards criteria mapping** (design, usability, creativity, content): design = tokens and typography below; usability = skip/index/palette, a11y, mobile performance; creativity = the pullback concept and interactive physics; content = real data and real equipment only. (This is the quality bar; an award is never guaranteed.)

### 3.1 Design tokens

Define as CSS custom properties on `:root`. Dark values apply under `prefers-color-scheme: dark` (guarded `:root:not([data-theme="light"])`) **and** under `:root[data-theme="dark"]`.

| Token | Dark-field | Archival light | Role |
|---|---|---|---|
| `--paper` | `#07080A` | `#F4F2EA` | stage / background |
| `--surface` | `#0D0F13` | `#ECE9DF` | panels, code blocks |
| `--minor` | `#12141A` | `#E7E4D9` | 10px fine grid |
| `--major` | `#222630` | `#D3CFC0` | 50px coarse grid, 1px rules |
| `--ink` | `#F2EFE9` | `#141414` | text, electrode strokes |
| `--mute` | `#8E8C84` | `#5E5C55` | telemetry, metadata |
| `--acc` | `#5B7CFF` | `#1F3BD1` | the only accent: live traces, active states |

- WebGL and 2D canvases **read these tokens at runtime** (`getComputedStyle`) and update on theme change. No hard-coded colors in scene code.
- Light mode shows a millimeter-graph-paper background; dark mode shows a faint instrument grid at lower contrast.

### 3.2 Typography
- **Newsreader** (light/regular, italic accent) for display and prose. **DM Mono** (400/500) for labels, indices, readouts. `font-variant-numeric: tabular-nums` on all numbers.
- Self-host via `@fontsource` (Latin subset, `font-display: swap`, preload only the display face). No external font CDN.
- Display scale: `clamp(72px, 19vw, 260px)` / line-height `.86` / tracking `-.045em`. Section titles: `clamp(34px, 6vw, 72px)`. Telemetry: 11px uppercase, tracking `.08em`.

### 3.3 Motion language
- Scroll uses **native scroll**. Only the *visual* progress is damped: `visual += (target - visual) * (1 - exp(-dt * 5.7))` (frame-rate independent, equals ~0.09 lerp at 60fps). Never hijack or rescale scroll speed.
- Easing: smoothstep for staged transitions, exponential for zoom (log-scale), linear only for physical sweeps.
- Durations: UI micro-transitions 180 to 350ms; handoffs between acts are scroll-driven, not timed.
- Cursor (fine pointers only): a small crosshair "probe tip" that snaps to oscilloscope plots and shows `V, I` there. Never replace the cursor on touch.
- Everything respects `prefers-reduced-motion` (Section 4.2).

### 3.4 Orientation UI
- **Chapter rail** on desktop (right edge, vernier ticks): `00 FORM · 01 HERO · 02 MODELS · 03 CROSSBAR · 04 BENCH · 05 INDEX`. Clicking a tick scrolls to that act.
- **Skip to index** button, visible from the moment the loader ends: jumps to the plain directory.
- **Command palette** (`Cmd/Ctrl+K`, and a visible "Search" control on mobile).
- Respect `env(safe-area-inset-*)` and `viewport-fit=cover`.

---

## 4. Experience architecture

### 4.1 Technical approach
- **One persistent WebGL canvas** (fixed, full viewport) for Acts II to IV, with DOM text and an HTML/2D oscilloscope overlaid. One renderer, one scene, one camera path: this is what makes the pullback truly continuous.
- **Load order:** HTML/CSS/fonts first. The loader and hero are DOM + 2D canvas (no Three.js). Three.js and the scene chunk load via dynamic `import()` after first paint, while the loader runs, and are ready before the hero ends.
- Import only what is used from `three` (named imports, tree-shaken). No `EffectComposer`. No full-screen bloom. Glow is a cheap additive pass limited to traces.
- Render **only while the scene's sections intersect the viewport** (`IntersectionObserver`); pause otherwise. Cap DPR at 2.
- On `astro:before-swap`/page leave, dispose geometries, materials, textures, and the renderer (no leaks across navigations).

### 4.2 Quality tiers and fallback ladder

| Tier | Used when | Behavior |
|---|---|---|
| **T3 Full** | WebGL2, strong GPU, fine pointer | DPR ≤ 2, MSAA, ghost cycles, trace glow pass, all particles |
| **T2 Lite** | most phones/tablets, mid GPUs | DPR ≤ 1.5, no MSAA, no glow pass, ~half instance counts |
| **T1 2D** | no WebGL, or failed context | 2D canvas versions of every act (logic reference: `matis-flow.html`) |
| **T0 Static** | no JS, `prefers-reduced-motion`, Save-Data | one static SVG/PNG frame per act with the same text; every link and datasheet reachable |

- **Detection:** WebGL2 support, `deviceMemory`, `hardwareConcurrency`, `pointer: coarse`, `Save-Data`.
- **FPS governor:** measure the first ~90 frames after scene start, then every ~5s. Below ~40fps, step down one tier and remember it (`sessionStorage`). **Never step up automatically** (no flapping).
- Debug overlay (press `D`): tier, fps, draw calls, current scale. Used for QA.

### 4.3 Performance budgets (hard limits)
- Critical path (HTML + CSS + inline JS + display font) before the loader paints: ≤ 150 KB transferred.
- Initial JS excluding the lazy Three chunk: ≤ 90 KB gzipped. Lazy 3D chunk: ≤ 200 KB gzipped.
- Home: LCP ≤ 2.5s, CLS ≤ 0.05, TBT ≤ 200ms on a throttled mid-range mobile profile; sustained ≥ 50fps on a mid-range Android (T2).
- Inner pages: Lighthouse mobile Performance ≥ 90, Accessibility ≥ 95, SEO ≥ 95.
- Images: AVIF/WebP with explicit sizes, lazy-loaded; no autoplay video over 1 MB.

---

## 5. Home page storyboard (6 acts)

Pinned sections use plain CSS `position: sticky`. Approximate scroll lengths: Act II 520vh, Act III 420vh, Act IV 360vh. A phone user passes ~13 screens, so the skip control and rail are mandatory.

### Act 0: Electroforming loader
- **See:** a horizontal dielectric gap between a `TE · TiN  +V` electrode (left) and a `GND  BE · Pt` electrode (right). A voltage ramps (`V_FORM +0.00 → +2.40 V`), current clamps at compliance (`I_CC = 100 µA`), pre-breakdown current jitters, and a dendritic filament grows by recursive midpoint displacement.
- **Honest progress:** filament growth is tied to real loading (fonts ready + window load + Three chunk fetched), with a minimum on-screen time of ~2.2s.
- **Handoff:** on `SET · FILAMENT BRIDGED` the electrodes retract outward while the filament drops to the lower third of the viewport and becomes the **hero's live baseline**.
- **Controls:** `Skip`, and `Replay intro` (footer). Skipped automatically for reduced motion; optionally skipped on repeat visits (`sessionStorage`).
- Implementation: 2D canvas + DOM. Scroll locked until done.
- **Done when:** progress tracks real load; handoff has no visible jump; skip works; reduced motion bypasses it.

### Act I: Hero (100svh)
- Monumental serif **MATIS *Lab*** (italic accent on *Lab*), full lab name, `Department of Electrical Engineering · IIT Madras`.
- The filament baseline stays alive: faint micro-grid, a traveling electron pulse, subtle breathing. It leads the eye down into the device stack.
- Persistent `Skip to index ↓`, chapter rail, header nav (`Models · Guides · Research · Search`, plus `Recipes · auth ↗`).
- **Done when:** the hero is pure DOM (LCP element is the title) and fully readable with the 3D chunk not yet loaded.

### Act II: Compact-model chapters (sticky, ~520vh)
- **Chapters are data-driven** from `public/data/devices.json` (Section 7.2). Planned order, ReRAM always last: other emerging device (2D/AOS FET) → non-filamentary/diffusive memristor → **filamentary RRAM**. If only one device has real data, only that chapter ships.
- **3D look:** orthographic isometric camera; flat-shaded extruded layers with `EdgesGeometry` hairlines (CAD feel), no lighting realism. Filament as a tube with animated growth; diffusive particles as an instanced mesh; carriers as points in the channel.
- **Physics driven by data:** state variable comes from the device's fitted data (e.g. overdrive `V_GS − V_th`, relaxation `τ` in ms, tunnel gap `g` in nm). Where only conductance is available, derive visuals from it and label that.
- **Oscilloscope overlay (HTML/2D, crisp):** Linear / Log `|I|–V` toggle; 4 faint cycle-to-cycle ghost curves; live state-variable readout; probe-tip crosshair readout `(V, I)`; **horizontal drag-to-scrub** (`touch-action: pan-y`; scrolling releases the scrub).
- **Info box:** family tag, device name, one-line description, `Open compact model datasheet →` linking to `/models/[slug]`.
- **Measured vs. Model toggle** when both exist; optional **SEM layer** fading behind the diagram when a real micrograph exists.
- **Done when:** scrub and scroll never fight on touch; the toggle and ghosts work; every number shown comes from a data file.

### Act III: Crossbar and living SNN (sticky, ~420vh)
- **Handoff:** the last chapter's RRAM cell stays on screen and the camera pulls back (`50 nm → 500 nm → 5 µm`) into an **8 × 5 isometric crossbar** with a Zeiss-style dynamic scale bar. The cell becomes one pillar of the array.
- **SNN (~40 Hz, in JS):** rows 0 to 3 fire periodically as a pattern; rows 4 to 7 fire randomly as noise; bitline neurons are leaky integrate-and-fire (`v = 0.9·v + Σ w·spike`, threshold 0.9, winner-take-all reset); online STDP (`+0.06·(1−w)` potentiation, `−0.02·w` depression) drives pillar height and luminescence.
- **Interaction:** tap/click a row to inject a spike burst; `Pulse pattern (R0–R3)` and `Reset weights` buttons; a hairline **spike raster** strip. Hint text: "tap a row to send a spike".
- **Implementation:** `InstancedMesh` pillars, wires as line segments, pulses as `Points`, neurons as emissive spheres. Keep the sim independent of the renderer so T1 and T0 reuse it.
- **Done when:** the network visibly learns the pattern within ~10s; resets work; the scale bar matches the camera zoom.

### Act IV: Pullback to the bench (sticky, ~360vh)
- **Continues the same zoom:** `5 µm crossbar → 2 mm wirebonded die → 100 mm wafer on a probe-station chuck`, with micro-manipulator needles converging onto pads.
- **Prefer real photographs** (die, wafer, probe station) as depth-layered planes in the same scene, with line-art needles animated over them. If no approved photo exists, use a stylized vector version and mark it as placeholder (blocked in production).
- **Callouts (real infrastructure only):** Cleanroom fabrication, Electrical characterization (I–V / pulsed), Multi-scale EDA (Verilog-A / ngspice / AI-ML). Wording must match the lab's real capabilities.
- **Done when:** the zoom is unbroken from Act III, labels are accurate, and photos are PI-approved.

### Act V: Directory and footer (static, calm)
- A plain structured grid, no animation required: **Compact models, Guides, Research, Equipment & facilities (if live), Publications (if live), Recipes · auth ↗, MATIS Lab main site ↗**. No People.
- Footer: license note (MIT code, dataset license once confirmed), link to the GitHub org, `Replay intro`, theme toggle.
- **Done when:** this section is fully usable with JS disabled.

---

## 6. Site map and inner pages

All inner pages: no scroll-jacking, no WebGL, same tokens, instant `Cmd/Ctrl+K`.

| Route | Content |
|---|---|
| `/models` | Filterable table (device family, simulator: ngspice/OSDI, Keysight ADS). Tiny sparkline per row from real data. |
| `/models/[slug]` | Datasheet: spec strip (ID, version, MIT license, simulators, repo link, Zenodo DOI), KaTeX governing equations, **3-slider JS I–V playground**, parameter table (symbol, name, default, units), tabbed Shiki code (Verilog-A, SPICE, Python) with Copy buttons, `Copy BibTeX`. |
| `/resources`, `/resources/[slug]` | Student-facing walkthroughs: ngspice, Verilog-A with OpenVAF/OSDI, Keysight ADS setup. Real, tested instructions only. |
| `/research`, `/research/[slug]` | Three real pillars with sticky TOC: **Materials and Devices** (2D materials, high-k dielectrics, AOS for RRAM, ferroelectric memories, AOS transistors); **Circuits and Systems** (emerging-device circuits, neural-network simulation, monolithic logic-memory integration); **Multi-scale modeling** (digital twins, AI/ML-based multi-scale modeling). |
| `/publications` | *Feature-flagged.* Year/type filters and inline BibTeX drawers. Real entries only. |
| `/equipment`, `/collaborations`, `/news` | *Phase 2.* Verified content from the main lab site. |
| ~~`/people`~~ | **Removed.** |

**Command palette:** Pagefind or a prebuilt JSON index over models, guides, research, and the home acts (it can jump to any act). Fully keyboard-accessible; focus is trapped and restored.

---

## 7. Data and content contracts

### 7.1 Provenance (the anti-invention guard)
Every content entry and data file carries a `source` field (a URL on the lab's main site, or `provided by <person>, <date>`). A build-time script **fails the build** if `source` is missing, if any text contains `TODO`, `PLACEHOLDER`, `lorem`, or `MATIS-M0`, or if a model has no matching real repo/data file.

### 7.2 Device data files (`public/data/`)
`devices.json` lists devices in chapter order; each device has one data file, for example:
```json
{
  "id": "hfox-rram",
  "family": "filamentary-rram",
  "name": "<real device name>",
  "stack": ["TiN", "HfOx", "Pt"],
  "units": { "V": "V", "I": "A" },
  "cycles": [{ "V": [], "I": [], "state": [] }],
  "fit": { "tool": "ngspice+Verilog-A", "model": "<model id>", "version": "", "rmse": null, "date": "" },
  "state_label": "tunnel gap g (nm)",
  "source": "provided by <name>, <date>",
  "sem_image": null
}
```
Rules: SI units in files, formatting at display time; arrays equal length; at least 4 cycles for ghost curves; if `state` is absent the UI hides the state readout instead of faking it.

### 7.3 Placeholder guard
Placeholder visuals are allowed only in development, always rendered with a visible `PLACEHOLDER` label. `PUBLIC_ALLOW_PLACEHOLDERS=false` in the production workflow makes the build fail if any placeholder is referenced.

### 7.4 Run 1 clean-up (mandatory)
Delete all Run 1 sample content: `MATIS-M01/M02/M03`, sample people (also removed by decision), sample publications, sample guides with unverified claims. Reuse **only** the Zod content-collection schemas, adapted with the `source` field.

### 7.5 Collections
`models`, `research`, `resources`, `publications` (flagged), `equipment` and `news` (phase 2). Use the Content Layer API (`glob()` loaders, Zod).

---

## 8. Model repository pipeline

- **One repo per model** under the GitHub org, created from a template: `README.md`, `LICENSE` (MIT), `CITATION.cff`, `model.yml` (name, version, device family, simulators, license, DOI), `examples/`, `tests/`.
- **Site aggregation:** `scripts/sync-models.mjs` reads each repo's `model.yml` at build time via the GitHub API using `GITHUB_TOKEN` (not committed). The site rebuilds on a schedule and on `repository_dispatch` sent by model repos on release. No hand-maintained index.
- **Model CI (per repo):** compile Verilog-A with OpenVAF to OSDI and run an ngspice testbench on every push. A failing model is excluded from the site.
- **Playground parity tests (this repo):** each JS playground model in `src/lib/models/*.ts` is tested (`vitest`) against reference ngspice curves stored in `tests/fixtures/`. Max normalized error must stay under a threshold set with the lab; otherwise the playground is hidden for that model.
- **Releases and DOIs:** Zenodo integration for versioned DOIs; large datasets and images in Releases, Git LFS, or Zenodo.

---

## 9. Privacy and security guardrails

- GitHub Pages is always public. The public repo contains **no** fab recipes, travelers, SOPs, masks (GDS), unpublished data, or credentials, in any commit.
- **Recipes** live in a separate **private** org repo (suggested layout: `travelers/`, `tools/`, `masks/`, `metrology/`). The public site shows only the `Recipes · auth ↗` outbound link. No client-side password gating, no embedded content.
- **CI guards on the public repo:** secret scanning (e.g. gitleaks), and a path/extension block list (`*.gds`, `*.oas`, `*traveler*`, `*recipe*`, `*sop*`) that fails the build.
- Photos: only PI-approved, public-safe images. Strip EXIF/location metadata. No identifiable people (no People page anyway).
- Deciding on a styled private portal for recipes (Cloudflare Access, Enterprise Pages, or campus VPN) is **out of scope for this build**.

---

## 10. Stack and repository layout

### 10.1 Stack
Astro (static output), TypeScript, Content Layer + Zod, Three.js (lazy), Canvas 2D, KaTeX (`remark-math` + `rehype-katex`), Shiki, Pagefind (or JSON index), `@fontsource` fonts, Vitest, GitHub Actions (`withastro/action`). Styling: plain CSS custom properties; Tailwind only if it genuinely helps and does not add runtime cost.

### 10.2 Run 1 lessons to carry over (verify against installed versions)
- Astro 7 uses a different default Markdown processor. Using `remark-math`/`rehype-katex` required installing `@astrojs/markdown-remark` and passing a unified processor in `astro.config.mjs`; the old `remarkPlugins` option on `markdown`/`mdx()` was deprecated.
- Content Layer API with Zod v4: `defineCollection` from `astro:content`, `glob()` from `astro/loaders`, `z` from `astro/zod`; use `entry.id` and `render(entry)` (no legacy `slug` or `entry.render()`).
- Shiki has no `spice` language: map SPICE/ADS netlists to `ini` (`mapShikiLang`).
- Bundle fonts locally for deterministic builds.
- Pages deploy: Settings → Pages → Source = **GitHub Actions**.

### 10.3 Layout
```
/
├─ .github/workflows/{deploy.yml, sync-models.yml, guards.yml}
├─ PROGRESS.md
├─ astro.config.mjs
├─ public/data/{devices.json, <device>.json}
├─ public/img/            (approved, stripped, optimized images only)
├─ scripts/{sync-models.mjs, check-content.mjs}
├─ src/
│  ├─ content/{models,research,resources,publications}/
│  ├─ content.config.ts
│  ├─ components/{Palette, Rail, Scope, ThemeToggle, ...}
│  ├─ home/{loader.ts, hero.ts, scene/*.ts, snn.ts, tiers.ts, tokens.ts, fallback2d/*.ts}
│  ├─ lib/models/*.ts
│  ├─ pages/
│  └─ styles/{tokens.css, base.css}
└─ tests/{fixtures/, models.test.ts}
```

---

## 11. Build order (each phase ends with its check)

1. **Scaffold:** Astro at repo root, deploy workflow, `tokens.css` (both themes), fonts, header/footer, theme toggle. *Check:* builds, deploys to `walislab.github.io`, theme follows the device and the toggle persists.
2. **Guards:** `check-content.mjs`, secret scan, path block list, placeholder flag. *Check:* intentionally adding a `TODO` or a `.gds` file fails CI.
3. **Content layer and inner pages with real content only:** `/models`, `/resources`, `/research` (and flagged pages). *Check:* no placeholder text; Lighthouse targets met.
4. **Home DOM layer:** loader (2D), hero, chapter rail, skip control, directory, T0 static version. *Check:* the whole page works with JS disabled; LCP target met.
5. **Scene foundation:** tier detection, FPS governor, token reader, persistent canvas, scroll damping, debug overlay. *Check:* empty scene runs at 60fps on desktop and mid-range mobile.
6. **Act II:** data-driven chapters, oscilloscope overlay, scrub, toggles. *Check:* works with two sample data files and with only one.
7. **Act III:** pullback, crossbar, SNN, interactions, scale bar. *Check:* learning visible, resets work.
8. **Act IV:** bench pullback with approved photos or vector fallback. *Check:* zoom continuous from Act III.
9. **2D fallback (T1):** port logic from `matis-flow.html` for all acts. *Check:* forcing T1 via debug flag renders every act.
10. **Model pipeline:** template repo, model CI, sync workflow, playground and parity tests. *Check:* a deliberately broken model drops off the site.
11. **Search and polish:** palette, Open Graph, a11y audit, cursor details, reduced-motion pass. *Check:* all acceptance items below.

---

## 12. QA matrix and acceptance checklist

**Test on:** latest Chrome, Safari (iOS), Firefox; one mid-range Android phone; one low-end/throttled profile; both themes; reduced motion on; JS off; WebGL force-disabled; slow 3G.

- [ ] No invented content anywhere; `check-content` passes; no placeholders in production.
- [ ] No private material in the repo or its history; `Recipes · auth ↗` links out only; guards are active.
- [ ] Loader progress is real, hands off to the hero without a jump, and is skippable and reduced-motion safe.
- [ ] Full 6-act flow is continuous; no hard cuts; sustained ≥ 50fps on the mid-range Android (T2).
- [ ] Drag-to-scrub works with touch and mouse without blocking vertical scroll.
- [ ] Crossbar tap-to-spike, Pulse pattern, Reset weights, and the spike raster work.
- [ ] Measured-vs-model and Linear/Log toggles work; every plotted number comes from a data file.
- [ ] Skip control, chapter rail, and `Cmd/Ctrl+K` (and mobile Search) work by keyboard and touch.
- [ ] Both themes are correct in DOM **and** canvases, and a theme change repaints live.
- [ ] Model pages: license, equations, parameter table, copyable code, BibTeX, playground (parity-tested).
- [ ] Tier fallbacks (T3 → T0) all render; the governor downgrades and does not flap.
- [ ] Budgets in 4.3 met; accessibility checks pass (focus order, labels, contrast, `aria` text for canvases, keyboard palette).
- [ ] No People content anywhere.
- [ ] `npm run build` has zero errors and warnings; the Pages deploy succeeds.

---

## 13. Risks and mitigations

| Risk | Mitigation |
|---|---|
| WebGL jank on phones | Tiering, FPS governor, instance caps, no full-screen post effects, T1/T0 fallbacks |
| Long home page frustrates people who just want a model | Skip control, rail, palette, plain directory, direct nav links |
| Invented or wrong science shown as real | Data-driven visuals, provenance guard, parity tests, PI review before launch |
| Private recipe leak | Separate private repo, CI block list, secret scanning, no embedded content |
| Scroll feels hijacked | Native scroll only, damping applied to visuals not scroll position |
| Memory leaks on navigation | Dispose renderer and resources on leave; test repeated route changes |
| Library API drift | Pin versions, verify against installed docs, keep `PROGRESS.md` notes |
| Photos reveal sensitive info | PI approval, EXIF stripping, review for visible screens or labels |

---

## 14. Open items (answers needed; agent: ask if blocked)

1. **PI:** confirm CC-BY-4.0 for datasets, and the MIT license for model code.
2. **Featured devices:** which real devices and fitted datasets headline Act II, and where do they live (formats, units)?
3. **Photos:** which die, wafer, probe-station, and SEM images are approved for public use?
4. **Private repo:** who owns the recipes repo and manages team access?
5. **Publications:** will the lab supply real entries (if not, the page stays hidden)?
6. **Equipment page:** which facts from the main lab site are approved to republish?
7. **Cell pitch:** the real cell dimensions to use for the scale bar in Act III.
8. **Optional sound design:** default is none; confirm if wanted (off by default, mute toggle).

---

## Appendix A: Private `fab-recipes` repo (out of scope here, reference only)
`travelers/` (end-to-end process travelers), `tools/` (equipment recipes and SOPs), `masks/` (GDS, floorplans, pinouts), `metrology/` (probe calibration, sweep presets). Works in GitHub's web UI for org members; a styled portal is a later decision.

## Appendix B: Real assets worth creating (only if the lab agrees)
- Export cycle-resolved I–V and state data from the lab's own **fitting and retention/endurance testbench runs** into the `devices.json` format (7.2), so every scene shows real model-vs-measurement behavior.
- One clean, annotated **SEM or TEM cross-section** per featured device, with scale bars.
- A short, silent **probe-station clip or photo series** showing needles landing on a pad (for Act IV).
- A **die and wafer photo** with real dimensions for the scale ladder.
- One **ngspice testbench per featured model**, published in its repo and referenced from its datasheet.
