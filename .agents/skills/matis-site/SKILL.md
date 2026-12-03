---
name: matis-site
description: >-
  Architecture, Swiss-technical design system, content schemas, interactive I-V
  oscilloscope widget, and GitHub Pages deployment runbook for the MATIS Lab
  website in Lab_iitm/. Use when refining the layout, adding compact models,
  research monographs, publications, people, or deploying updates to GitHub Pages.
---

# MATIS Lab Website Skill

This skill captures the structure, aesthetic standards, content schemas, and build/deploy workflow for the MATIS Laboratory website (`https://walislab.github.io`), located in `Lab_iitm/`.

## Project Layout

- **Astro Root:** `Lab_iitm/` (`astro` v7, `output: 'static'`, `site: 'https://walislab.github.io'`)
- **GitHub Pages Workflow:** `.github/workflows/deploy.yml` (`withastro/action@v5` with `path: ./Lab_iitm`)
- **Design Tokens & Styles:** `Lab_iitm/src/styles/global.css`
- **Content Schemas:** `Lab_iitm/src/content.config.ts`
- **Core Components:**
  - `Lab_iitm/src/layouts/BaseLayout.astro` — `<ClientRouter />`, Paper/CAD persistence, `[data-reveal]` observer
  - `Lab_iitm/src/components/Header.astro` — Minimal navigation, `⌘K` search trigger, Paper/CAD toggle
  - `Lab_iitm/src/components/CommandPalette.astro` — Build-time search index across all collections
  - `Lab_iitm/src/components/IVCurvePlot.astro` — Pure SVG Keithley I–V oscilloscope with cursor probe crosshair, `Sweep` playback animation, and `V_sweep` / `R_off / R_on` vernier sliders
  - `Lab_iitm/src/components/MiniIVSparkline.astro` — Miniature hysteresis signature per compact model
  - `Lab_iitm/src/components/ResearchDiagram.astro` — Cross-section schematics (`filamentary`, `diffusive`, `2d-fet`)

## Aesthetic & Anti-AI-Slop Rules

Follow these design rules strictly when editing or extending the site:

1. **Typography:** Use `Space Grotesk` (tight negative tracking `-0.04em` on headings), `Inter` for prose, and `JetBrains Mono` (`tabular-nums`) strictly for telemetry, equations, units, parameters, and code—never as decorative pill badges.
2. **Surface & Color:** Archival Paper (`#F6F5F0` / `#ECEAE2` / `#111111` ink) and CAD Oscilloscope mode (`#0F0F0E` / `#181816` / `#EAE8E1` bone ink), with `#D9381E` (`#E24429` in CAD) photolithography vermilion used sparingly.
3. **Structural Restraint:** Prefer generous negative space, asymmetric 12-column editorial grids, and single-axis `1px` hairlines (`border-t`, `border-b`, `border-l`) over nested 4-sided card boxes, drop shadows, glassmorphism, or rounded pill tags.
4. **Motion:** Keep animations purposeful—kinetic underline sweeps (`.link-sweep`), staggered `[data-reveal]` entrance transitions, cursor-tracked I–V crosshair probing, and live sweep tracing.

## Adding or Refining Content

All collections use Astro's Content Layer `glob()` loaders under `Lab_iitm/src/content/`:

- **Research Monograph (`research/*.mdx`):** Requires `code`, `title`, `subtitle`, `summary`, `order`, `status`, `tags`, `relatedModels`, `figureCaption`, and `diagramType` (`filamentary` | `diffusive` | `2d-fet`).
- **Compact Model Datasheet (`models/*.mdx`):** Requires `modelId`, `title`, `deviceType`, `deviceClass` (`Filamentary RRAM` | `Diffusive Memristor` | `2D Material`), `simulator` array, `version`, `license`, `repoUrl`, `researchArea`, `summary`, `ivPreset`, `parameters`, `codeSnippets`, and `bibtex`.
  - Note: For SPICE/ADS netlists inside `<Code />`, map `"spice"` to `"ini"` in Shiki (`mapShikiLang`) or use `ini` fenced blocks in MDX to avoid unknown-language warnings.
- **Resource Guide (`resources/*.mdx`):** Requires `code`, `title`, `category`, `updated`, `summary`, `order`.
- **Publication (`publications/*.md`):** Requires `title`, `authors`, `venue`, `year`, `type`, `bibtex`, and optional `doi`, `codeUrl`, `researchArea`, `modelId`.
- **Person (`people/*.md`):** Requires `name`, `role` (`Principal Investigator` | `PhD & Pre-Doc Researchers` | `Alumni`), `title`, `initials`, `focus`, `order`, `bio`, and optional `email`, `scholar`, `github`, `orcid`.

## Verification & Deployment Checklist

1. Run static typecheck and production build from `Lab_iitm/`:
   ```bash
   cd Lab_iitm
   npm run check && npm run build
   ```
   Confirm `0 errors`, `0 warnings`, and clean static output in `Lab_iitm/dist/`.
2. Preview locally if needed:
   ```bash
   cd Lab_iitm
   npm run dev -- --host 127.0.0.1 --port 4321
   ```
3. Commit changes and push `main` to GitHub (`origin` -> `walislab/walislab.github.io`) to trigger `.github/workflows/deploy.yml`.

## Private Cleanroom Repo & Portal (`fab-recipes/`)

- **Isolation:** `fab-recipes/` is gitignored at the workspace root (`.gitignore`) and maintains its own independent git repository so private travelers never leak into `walislab.github.io`.
- **Hybrid Structure:** Plain GitHub-readable Markdown SOPs in `travelers/`, `tools/`, `metrology/`, and `masks/` are consumed directly by the styled Astro portal in `fab-recipes/portal/` via `glob()` loaders (`noindex, nofollow` via `public/_headers` and `public/robots.txt`).
- **Build & Preview Portal:**
  ```bash
  cd fab-recipes/portal
  npm run check && npm run build
  ```
- **Deploy Private Portal:** Host `fab-recipes/portal/dist/` behind Cloudflare Access (GitHub Org SSO), GitHub Enterprise Private Pages, or IITM Campus Intranet, and push `fab-recipes/` to the private `walislab/fab-recipes` GitHub repo.
