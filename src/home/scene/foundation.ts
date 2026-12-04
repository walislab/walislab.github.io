import {
  DirectionalLight,
  GridHelper,
  HemisphereLight,
  PerspectiveCamera,
  Scene,
  WebGLRenderer,
} from 'three';
import { FpsGovernor, type QualityTier } from '../tiers';
import { onThemeTokensChange, readThemeTokens } from '../tokens';
import { createAct2DeviceRig } from './act2';
import { createAct3CrossbarRig } from './act3';
import { createAct4BenchRig } from './act4';
import { CrossbarSNN } from '../snn';

export interface SceneController {
  snn: CrossbarSNN;
  dispose: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * One Continuous Pullback (Acts II -> III -> IV):
 * No .visible hard cuts. All scales live nested in one world:
 *  - Act II pans across 2D FET (-10) -> Diffusive (-5) -> RRAM (0)
 *  - Act III pulls back exponentially around (0,0,0) revealing the 8x5 Crossbar
 *  - Act IV continues pulling back to reveal the Wirebonded Die -> 100mm Wafer + Needles
 */
export function mountSceneFoundation(
  canvas: HTMLCanvasElement,
  sceneZone: HTMLElement,
  initialTier: QualityTier,
  devices: Array<{ id: string; family: string; name: string; stack: string[] }> = []
): SceneController {
  let tier: QualityTier = initialTier;
  let disposed = false;
  let isVisible = false;
  let rafId = 0;

  const renderer = new WebGLRenderer({
    canvas,
    antialias: tier === 'T3',
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier === 'T3' ? 2 : 1.5));

  const scene = new Scene();
  const camera = new PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 1500);

  const hemi = new HemisphereLight(0xffffff, 0x333844, 0.95);
  const keyLight = new DirectionalLight(0xffffff, 1.35);
  keyLight.position.set(8, 16, 12);
  scene.add(hemi, keyLight);

  let tokens = readThemeTokens();
  let grid = new GridHelper(140, 56, tokens.major, tokens.minor);
  grid.position.y = -0.7;
  scene.add(grid);

  const act2 = createAct2DeviceRig(tokens);
  const act3 = createAct3CrossbarRig(tokens);
  const act4 = createAct4BenchRig(tokens);

  // Nested physical scale hierarchy around origin (0, 0, 0):
  // RRAM cell at (0,0,0) sits inside Crossbar (scale 1.8), which sits inside Die/Wafer (scale 7.5)
  act3.group.scale.setScalar(2.4);
  act3.group.position.set(0, 0, 0);
  act4.group.scale.setScalar(7.5);
  act4.group.position.set(0, -0.5, 0);

  scene.add(act2.group, act3.group, act4.group);

  const snn = new CrossbarSNN();
  let snnAccum = 0;
  let scopeStateFrac = 0.5;
  let activeChapter = -1;

  const onScrub = (e: Event) => {
    const detail = (e as CustomEvent<{ frac: number }>).detail;
    if (detail) scopeStateFrac = detail.frac;
  };
  window.addEventListener('matis:scope-scrub', onScrub, true);

  const unsubTokens = onThemeTokensChange((t) => {
    tokens = t;
    act2.setTheme(t);
    act3.setTheme(t);
    act4.setTheme(t);
    scene.remove(grid);
    grid.dispose();
    grid = new GridHelper(140, 56, t.major, t.minor);
    grid.position.y = -0.7;
    scene.add(grid);
  });

  // Scroll damping & subtle mouse-parallax
  let targetProgress = 0;
  let visualProgress = 0;
  let targetMouseX = 0;
  let targetMouseY = 0;
  let mouseX = 0;
  let mouseY = 0;
  let lastTime = performance.now();

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    targetMouseX = (e.clientX / window.innerWidth - 0.5) * 2;
    targetMouseY = (e.clientY / window.innerHeight - 0.5) * 2;
  };
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const debugEl = document.getElementById('matis-debug');
  const scaleEl = document.querySelector('[data-scale-bar]');
  const governor = new FpsGovernor(
    () => tier,
    (next) => {
      tier = next;
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier === 'T3' ? 2 : 1.5));
    }
  );

  function updateSize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h, false);
  }
  updateSize();
  window.addEventListener('resize', updateSize);

  function updateScrollTarget() {
    const rect = sceneZone.getBoundingClientRect();
    const total = Math.max(1, rect.height - window.innerHeight);
    targetProgress = Math.min(1, Math.max(0, -rect.top / total));
  }
  window.addEventListener('scroll', updateScrollTarget, { passive: true });
  updateScrollTarget();

  const observer = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting);
      if (isVisible && !rafId && !disposed) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    },
    { threshold: 0.01 }
  );
  observer.observe(sceneZone);

  function loop(now: number) {
    if (disposed || !isVisible) {
      rafId = 0;
      return;
    }

    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    visualProgress += (targetProgress - visualProgress) * (1 - Math.exp(-dt * 5.7));
    mouseX += (targetMouseX - mouseX) * (1 - Math.exp(-dt * 4.5));
    mouseY += (targetMouseY - mouseY) * (1 - Math.exp(-dt * 4.5));

    // Act II: 0.00 -> 0.40 (smooth pan across 3 device stacks: -10 -> -5 -> 0)
    const pAct2 = Math.min(1, visualProgress / 0.40);
    const numChapters = Math.max(1, devices.length || 3);
    const chIdx = Math.min(numChapters - 1, Math.floor(pAct2 * numChapters));
    if (visualProgress < 0.45 && chIdx !== activeChapter) {
      activeChapter = chIdx;
      window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: chIdx } }));
    }

    // Smoothly pan target X across chapterX (-10 -> -5 -> 0), then lock on 0 for pullback
    let lookX = 0;
    if (pAct2 < 0.5) {
      lookX = lerp(act2.chapterX[0], act2.chapterX[1], smoothstep(0.15, 0.5, pAct2));
    } else {
      lookX = lerp(act2.chapterX[1], act2.chapterX[2], smoothstep(0.55, 0.9, pAct2));
    }

    // Exponential pullback zoom + subtle mouse-parallax tilt
    const pullbackT = smoothstep(0.32, 1.0, visualProgress);
    const camZ = 4.6 * Math.exp(pullbackT * 3.15); // 4.6 -> ~107
    const camY = 1.6 * Math.exp(pullbackT * 3.05); // 1.6 -> ~34
    const camX = lookX - 0.8 * (1 - pullbackT);

    const parallaxScale = 1 + pullbackT * 3.5;
    camera.position.set(
      camX + mouseX * 0.45 * parallaxScale,
      camY - mouseY * 0.25 * parallaxScale,
      camZ
    );
    camera.lookAt(lookX, 0, 0);

    // Update all rigs continuously (never toggle .visible)
    act2.update(pAct2, scopeStateFrac);

    snnAccum += dt;
    if (snnAccum >= 0.025) {
      snnAccum = 0;
      snn.step();
      if (visualProgress >= 0.35 && visualProgress <= 0.78) {
        window.dispatchEvent(new CustomEvent('matis:snn-tick', { detail: { snn } }));
      }
    }
    act3.update(snn, tokens, now / 1000);

    const pAct4 = smoothstep(0.68, 1.0, visualProgress);
    act4.update(pAct4);

    // Continuous Zeiss-style scale readout
    if (scaleEl) {
      if (visualProgress < 0.40) scaleEl.textContent = 'SCALE · 50 NM';
      else if (visualProgress < 0.56) scaleEl.textContent = 'SCALE · 500 NM';
      else if (visualProgress < 0.72) scaleEl.textContent = 'SCALE · 5 µM';
      else if (visualProgress < 0.86) scaleEl.textContent = 'SCALE · 2 MM DIE';
      else scaleEl.textContent = 'SCALE · 100 MM WAFER';
    }

    renderer.render(scene, camera);

    const fps = governor.tick(now);
    if (debugEl && !debugEl.hidden) {
      debugEl.textContent = `TIER ${tier} | ${fps.toFixed(0)} FPS | CALLS ${renderer.info.render.calls} | P ${visualProgress.toFixed(3)}`;
    }

    rafId = requestAnimationFrame(loop);
  }

  return {
    snn,
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('scroll', updateScrollTarget);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('matis:scope-scrub', onScrub, true);
      unsubTokens();
      grid.dispose();
      act2.dispose();
      act3.dispose();
      act4.dispose();
      renderer.dispose();
    },
  };
}
