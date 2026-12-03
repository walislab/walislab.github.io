# Project Plan: MATIS Lab Website (Swiss Technical Datasheet Edition)

## 1. Objective
Build a crisp, publication-grade static website for **MATIS (Materials and Advanced Technology for Integrated Systems)** hosted on GitHub Pages (`walislab.github.io`). The site must feel like an interactive engineering monograph and semiconductor datasheet—not a startup SaaS template—while supporting a scalable "pages inside pages" architecture for compact models, simulation workflows, and publications.

## 2. Design Direction: "Swiss Editorial × Semiconductor Datasheet"
Base the entire visual system on architectural grid typography, technical manuals (Braun / Bell Labs), and interactive scientific essays (Distill.pub).

### Strict Anti-AI-Slop Rules (DO NOT VIOLATE)
- **NO** dark-mode neon gradients (no cyan/purple/indigo glow).
- **NO** glassmorphism (`backdrop-blur` translucent cards), drop-shadow card glows, or floating particle animations.
- **NO** generic "Bento Grid" marketing layouts or stock-style emoji icons.
- **NO** centered hero text over abstract glowing blobs.

### Visual System
- **Light-First Palette (Archival Paper & Ink):**
  - Background: Warm technical paper (`#F6F5F0`) with subtle secondary surface (`#ECEAE2`).
  - Ink / Primary Text: High-contrast carbon black (`#111111`) and muted graphite (`#55544F`).
  - Structural Lines: Crisp `1px` exposed architectural rules (`#D6D3C9`) dividing columns, headers, and rows—zero heavy shadows.
  - Single Accent Color: **Photolithography Vermilion (`#D9381E`)** used sparingly for active states, figure labels, live curves, and primary links.
  - Optional Dark Mode ("CAD / Oscilloscope Mode"): Pure matte charcoal (`#121212`), crisp bone text (`#EAE8E1`), hairline borders (`#2A2A28`), same vermilion accent.
- **Typography:**
  - Display Headings: `Instrument Serif` or `IBM Plex Serif` (editorial authority) OR `IBM Plex Sans` (Swiss precision).
  - Body Copy: `IBM Plex Sans` (clean, legible technical prose).
  - Metadata, Indices, Equations & Code: `IBM Plex Mono` with `font-variant-numeric: tabular-nums` for section indices (`01`, `02`), years, parameter tables, and model IDs (`MATIS-M01`).
- **Signature Interactive Element (Hero & Model Pages):**
  - Instead of decorative art, build a **lightweight, interactive SVG/Canvas Pinched I–V Hysteresis Plot** (styled like a crisp vector Keithley parameter analyzer trace on fine millimeter graph paper).
  - Include two minimal mechanical-style sliders (`V_sweep`, `R_on/R_off` or `Compliance`) right beneath the plot so visitors can sweep a real memristive hysteresis loop live in the browser. Zero heavy charting libraries—pure clean SVG/Canvas math.

## 3. Tech Stack (Up-to-Date 2026 Static Architecture)
- **Framework:** Astro (v6, `output: 'static'`) configured for GitHub Pages (`site: 'https://walislab.github.io'`).
- **Styling:** Tailwind CSS v4 via the official `@tailwindcss/vite` plugin (`@import "tailwindcss";` and `@plugin "@tailwindcss/typography";` in `src/styles/global.css`).
- **Content Engine:** Astro Content Layer API (`src/content.config.ts` with `glob()` loaders and Zod schemas) for type-safe "pages inside pages" Markdown/MDX routing.
- **Math & Code:** `remark-math` + `rehype-katex` for LaTeX equations; Shiki with a clean light/dark technical theme for Verilog-A, SPICE, and Python.
- **Navigation:** Instant keyboard Command Palette (`Cmd+K` / `Ctrl+K`) to jump straight to any model, research area, or publication, plus `<ClientRouter />` view transitions.

## 4. Site Map & Nested "Pages Inside Pages" Structure
Use exposed hairline grids, numbered index headers (`01 / RESEARCH`, `02 / MODELS`), and Tufte/Distill-style sticky sidebars on inner pages.

1. **`/` (Index / Overview)**
   - **Asymmetric 2-Column Editorial Hero:**
     - Left column: Index tag (`IIT MADRAS · EE3`), bold title (**MATIS** — *Materials & Advanced Technology for Integrated Systems*), concise 2-sentence lab abstract, and sharp text links (`[Explore Models →]`, `[Publications →]`).
     - Right column: The interactive **Pinched I–V Hysteresis Plot** with live sweep controls and a crisp figure caption (`Fig. 1 — Idealized Memristive Switching Dynamics`).
   - **Horizontal Index Strips (Separated by `1px` rules):**
     - `01 / Research Areas`: Clean 3-column typographic grid with index numbers (`R-01`, `R-02`, `R-03`).
     - `02 / Featured Compact Models`: Compact datasheet table showing Model ID, Device Type, Simulator (`Verilog-A`, `NGSPICE`, `ADS`), Version, and direct link to its nested doc page.
     - `03 / Recent Publications`: Clean editorial list with tabular years and direct `DOI` / `Code` / `BibTeX` triggers.

2. **`/research` → `/research/[slug]` (Nested Research Monographs)**
   - Clicking any research area opens a dedicated monograph page with breadcrumbs (`Home / Research / Memristive Devices`), sticky right-hand Table of Contents, figure blocks with monospace captions, and auto-linked models/papers from that domain.

3. **`/models` → `/models/[slug]` (Compact Models & Simulation Datasheet Hub)**
   - **Index View (`/models`):** Filterable datasheet table by Simulator (`Verilog-A`, `NGSPICE`, `Keysight ADS`, `Python`) and Device Class (`Filamentary RRAM`, `Diffusive Memristor`, `2D Material`).
   - **Nested Model Page (`/models/[slug]`):** Styled like an actual IEEE / foundry compact model datasheet:
     - Top spec strip: Model ID, Version (`v1.2`), License (`BSD-3-Clause`), and direct `[GitHub Repo ↗]` button pointing to `https://github.com/walislab/...`.
     - Rendered LaTeX governing equations (`KaTeX`).
     - Clean monospace Parameter Table (Symbol, Parameter Name, Default Value, Units).
     - Tabbed copyable code snippet (e.g., `Verilog-A` / `SPICE Netlist`).
     - One-click `[Copy BibTeX]` button.

4. **`/resources` → `/resources/[slug]` (Guides & Gated Lab Intranet)**
   - Public simulation/EDA walkthroughs as nested MDX pages.
   - A clean, restrained **"Internal Lab Access (Restricted)"** block at the top right or bottom—styled like a technical clearance stamp (`AUTH REQUIRED · GITHUB ORG`)—linking to the private repository (`https://github.com/walislab/fab-recipes`) for fab recipes, cleanroom SOPs, and internal scripts.

5. **`/publications`**
   - Chronological academic index with year/type filters, instant search, and inline expandable `BibTeX` drawers (no messy modals).

6. **`/people`**
   - Structured roster (Principal Investigator, PhD & Pre-Doc Researchers, Alumni) with grayscale-to-color hover portraits, research focus tags, and clean text links (`Scholar`, `GitHub`, `ORCID`).

## 5. Execution & Verification Steps
1. Scaffold a clean Astro v6 + Tailwind CSS v4 project (`@tailwindcss/vite`) with `remark-math`, `rehype-katex`, and `@astrojs/mdx`.
2. Define strict Content Layer collections in `src/content.config.ts` using `glob()` loaders for `research`, `models`, `resources`, and `publications`.
3. Build the minimalist interactive SVG/Canvas I–V hysteresis widget in `src/components/IVCurvePlot.astro` with zero external chart dependencies.
4. Populate realistic MATIS sample content: 3 research areas, 2 full compact model datasheets (e.g., an `HfOx` filamentary RRAM Verilog-A model and an `Ag/SiOx` diffusive memristor model with real LaTeX equations and parameter tables), 1 resource guide, and 4–5 sample publications.
5. Add `.github/workflows/deploy.yml` configured for official GitHub Pages deployment (`withastro/action@v5`).
6. Run `npm run build` to verify zero TypeScript/Astro errors, then start `npm run dev` so I can inspect the live prototype.
