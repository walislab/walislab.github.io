# Project Plan v2: MATIS Lab Web Ecosystem (`walislab.github.io` & `fab-recipes`)

## 1. Current Baseline & Lessons Learned (Run 1 Findings)

During the initial implementation and live refinement of the MATIS Lab site (`Lab_iitm/`), several technical and design constraints surfaced that supersede the assumptions in `projectplan.md`:

### Technical Findings (Astro v7 + Tailwind v4 Stack)
- **Subfolder Hosting Architecture:** The Astro project lives in `Lab_iitm/` while GitHub Actions runs from `.github/workflows/deploy.yml` at the repository root using `withastro/action@v5` with `path: ./Lab_iitm`.
- **Astro v7 Markdown Processor Change:** Installed `astro@^7.4.14`. In Astro 7, `Sätteri` is the default Markdown processor; using `remark-math` and `rehype-katex` requires installing `@astrojs/markdown-remark` explicitly and passing `processor: unified({ remarkPlugins: [remarkMath], rehypePlugins: [rehypeKatex] })` in `astro.config.mjs` (passing `remarkPlugins` directly on `markdown` or `mdx()` is deprecated).
- **Content Layer API & Zod v4:** `src/content.config.ts` uses `defineCollection` from `astro:content`, `glob()` from `astro/loaders`, `z` from `astro/zod`, and `entry.id` + `render(entry)` (legacy `slug` and `entry.render()` are removed).
- **Shiki Language Mapping:** Shiki's bundled languages do not include `"spice"` (`[Shiki] The language "spice" doesn't exist`). SPICE and ADS netlists in `<Code />` and MDX fences are mapped to `"ini"` cleanly via `mapShikiLang`.
- **Offline Font Bundling:** All fonts are bundled locally via `@fontsource` rather than external CDNs so builds and offline/sandbox previews are deterministic.
- **Persistent Workspace Skill:** Architecture, design tokens, content schemas, and build/deploy steps are saved in `.agents/skills/matis-site/SKILL.md` for future sessions.

### Design Evolution (Anti-AI-Template Overhaul)
- **Typography Shift:** Replaced `Instrument Serif` + `IBM Plex Mono` micro-badge clutter with **`Space Grotesk`** (display headings with tight `-0.04em` tracking), **`Inter`** (technical prose), and **`JetBrains Mono`** (`tabular-nums` strictly for telemetry, units, parameter cards, and code).
- **Structural Restraint:** Replaced boxed 3-column card grids, pill tags, and decorative `[01 /]` markers with generous negative space, single-axis `1px` hairlines (`border-t`, `border-b`, `border-l`), `.link-sweep` hover underlines, and subtle `[data-reveal]` scroll transitions.
- **Interactive Hardware Instruments:**
  - `IVCurvePlot.astro` upgraded to a live SVG Keithley 4200A-SCS trace with **pointer-tracking crosshair probing** ($(V, I)$ coordinate readout), **`Sweep` / `Hold` animation playback**, and mechanical vernier sliders (`V_sweep`, `R_off / R_on`).
  - `MiniIVSparkline.astro` renders accurate miniature pinched hysteresis thumbnails per compact model row on `/` and `/models`.
  - `/people` replaces placeholder initials boxes with algorithmic **Lissajous phase-portrait SVG emblems** that shift from graphite to vermilion on hover.

---

## 2. Public Site Architecture (`Lab_iitm/` → `walislab.github.io`)

### Visual System
- **Paper Mode (Default):** `#F6F5F0` canvas, `#ECEAE2` secondary surface, `#111111` ink, `#5F5D57` graphite, `#D8D5CC` hairlines, `#D9381E` photolithography vermilion.
- **CAD / Oscilloscope Mode (`html.cad`):** `#0F0F0E` matte obsidian, `#181816` surface, `#EAE8E1` bone ink, `#939188` graphite, `#282825` hairlines, `#E24429` vermilion.

### Implemented Routes & Content Layer (`src/content.config.ts`)
1. **`/`** — Asymmetric editorial hero + live Keithley I–V oscilloscope, `01` Research Thrusts index, `02` Compact Model Specimens with sparklines, `03` Selected Publications.
2. **`/research` & `/research/[slug]`** — Monographs (`R-01` Filamentary RRAM, `R-02` Diffusive Memristors, `R-03` 2D FETs) with cross-section SVG schematics (`ResearchDiagram.astro`), sticky Tufte TOC, and auto-linked models/papers.
3. **`/models` & `/models/[slug]`** — Specimen catalog with underline filters (`Verilog-A`, `NGSPICE`, `Keysight ADS`, `Python`; `Filamentary RRAM`, `Diffusive Memristor`, `2D Material`) and datasheet views (`MATIS-M01`, `MATIS-M02`, `MATIS-M03`) featuring preset I–V oscilloscopes, KaTeX equations, parameter tables, tabbed Shiki code decks, and `[Copy BibTeX]`.
4. **`/resources` & `/resources/[slug]`** — Public simulation/extraction guides (`G-01` OpenVAF/OSDI, `G-02` Keithley 4200A-SCS extraction) + restricted intranet clearance callout linking to `https://github.com/walislab/fab-recipes`.
5. **`/publications`** — Chronological bibliography with instant search, year/type underline filters, and inline expandable BibTeX drawers.
6. **`/people`** — Roster grouped by Principal Investigator, PhD & Pre-Doc Researchers, and Alumni.
7. **Command Palette (`⌘K`)** — Build-time search index across all 5 collections with `<ClientRouter />` support.

---

## 3. Next Phase: Private Cleanroom & Fab Recipes Portal (`walislab/fab-recipes`)

### Why `fab-recipes` Must Stay Separate from `walislab.github.io`
Standard GitHub Pages (`walislab.github.io`) serves public static files with no server-side authentication; any file built into `Lab_iitm/dist/` is publicly readable. Confidential process travelers, ALD/PVD recipes, and mask GDS files must live in a **separate private repository**.

### Proposed `fab-recipes` Architecture
1. **Repository Structure (Separate Private Repo: `walislab/fab-recipes`):**
   - Works natively in **GitHub's web browser UI** for authorized `walislab` org members (Markdown rendering, revision diffs, GDS/CSV downloads, branch PR review) at $0 cost.
   - Organized into clean engineering directories:
     - `travelers/` — End-to-end device fabrication process travelers (e.g., `TiN-HfOx-Ti-1T1R.md`, `Pt-SiOx-Ag-Diffusive.md`, `1L-MoS2-DualGate.md`).
     - `tools/` — Equipment-specific recipes & SOPs (`ALD-HfO2-250C.md`, `PVD-TiN-Sputter.md`, `EBL-PMMA-Alignment.md`).
     - `masks/` — GDSII layout specs, die floorplans, and pad-frame pinouts.
     - `metrology/` — Probe-station calibration checklists and Keithley 4200A-SCS sweep presets.
2. **Optional Styled Private Web Portal (Using MATIS Design System):**
   - Include a lightweight Astro static site inside `fab-recipes` (sharing the `Space Grotesk` / `JetBrains Mono` Paper & CAD theme) so the recipes can ALSO be deployed as a styled private portal behind **Cloudflare Access (GitHub Org SSO)**, **GitHub Enterprise Private Pages**, or **IITM Campus Intranet/VPN**.

---

## 4. Remaining Execution & Content Handoff Steps
1. **Choose `fab-recipes` Implementation Mode:**
   - Scaffold structured Markdown SOP repo only, styled private Astro portal, or both (hybrid Markdown repo + Astro viewer).
2. **Create & Push Private Repo:**
   - Create **Private** repository `walislab/fab-recipes` on GitHub and grant access to EE3 lab members.
3. **Replace Sample Data in `Lab_iitm/src/content/`:**
   - Update `people/*.md` with actual PI, PhD, and alumni profiles.
   - Update `publications/*.md` with real DOIs, venues, and BibTeX records.
   - Verify `models/*.mdx` parameter tables, Verilog-A decks, and `repoUrl` targets match public `walislab` repositories.
4. **Enable GitHub Pages Deployment:**
   - In `walislab/walislab.github.io` → **Settings → Pages**, set **Source** to **GitHub Actions** so `.github/workflows/deploy.yml` publishes live to `https://walislab.github.io`.
