# MATIS Lab v3 — Implementation Progress

**Spec:** `MATIS_MASTER_PLAN_v3.md`

## Phase Log

- **Phase 1 — Scaffold:** Done. Astro 7 static config at repo root (`site: https://walislab.github.io`), `tokens.css`, `base.css`, `BaseLayout`, `Header`, `Footer`, `ThemeToggle`, `.github/workflows/deploy.yml`.
- **Phase 2 — Guards:** Done. `scripts/check-content.mjs` and `.github/workflows/guards.yml` (provenance `source`, `PUBLIC_ALLOW_PLACEHOLDERS=false`, path blocklist, Gitleaks, no `/people`).
- **Phase 3 — Content layer & inner pages:** Done. `src/content.config.ts`, `shiki.ts`, `Palette.astro`, `/models`, `/models/[slug]`, `/resources`, `/resources/[slug]`, `/research`, `/research/[slug]`, `/publications` (flagged).
- **Phase 4 — Home DOM layer:** Done. Act 0 `loader.ts`, Act I Newsreader hero, `Rail.astro`, Skip to index, Act V static directory, T0 static fallback.
- **Phase 5 — Scene foundation:** Done. `tiers.ts` (T3–T0 + FPS governor), `tokens.ts`, `scene/foundation.ts` (`IntersectionObserver`, `exp(-dt * 5.7)` damping, `D` debug overlay).
- **Phase 6 — Act II:** Done. `public/data/devices.json`, `Scope.astro` (LIN/LOG `|I|–V`, 4 ghost cycles, horizontal drag-to-scrub with `touch-action: pan-y`, Measured/Model toggle, conditional state readout), `scene/act2.ts`.
- **Phase 7 — Act III:** Done. `src/home/snn.ts` (8×5 LIF + STDP), `scene/act3.ts` (`InstancedMesh` pillars, wires, neurons), row burst buttons, `Pulse pattern (R0–R3)`, `Reset weights`, spike raster, dynamic scale bar.
- **Phase 8 — Act IV:** Done. `scene/act4.ts` (wirebonded die, 100 mm wafer chuck, converging probe needles) + lab capability callouts.
- **Phase 9 — 2D fallback (T1):** Done. `src/home/fallback2d/engine.ts` rendering Acts II–IV on 2D canvas.
- **Phase 10 — Model pipeline:** Done. `scripts/sync-models.mjs`, `.github/workflows/sync-models.yml`, `src/lib/models/hfoxRram.ts`, `tests/models.test.ts` + `tests/fixtures/hfox_reference.json`.
- **Phase 11 — Search & polish:** Done. Open Graph meta tags in `BaseLayout.astro`, keyboard-accessible `Palette.astro`, reduced-motion & fine-pointer support.

## Assumptions Recorded (Section 1)

- `/publications` is feature-flagged (`PUBLIC_ENABLE_PUBLICATIONS=false` by default) until the lab supplies real entries.
- `/equipment`, `/collaborations`, `/news` are deferred to Phase 2.
- Act II chapters are generated from `public/data/devices.json`; no sample/invented devices are shipped as real.
- No People page or people content anywhere.

## Blocked / Open Items (Section 14)

- Awaiting PI confirmation on CC-BY-4.0 for datasets and MIT for model code.
- Awaiting real fitted device datasets (`public/data/devices.json`), real model repos, real guides, and approved die/wafer/probe-station/SEM photos.
