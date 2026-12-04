import {
  AmbientLight,
  GridHelper,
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
  const camera = new PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 1000);
  camera.position.set(0, 2.2, 6.5);
  camera.lookAt(0, 0, 0);

  scene.add(new AmbientLight(0xffffff, 1));

  let tokens = readThemeTokens();
  let grid = new GridHelper(32, 32, tokens.major, tokens.minor);
  grid.position.y = -0.65;
  scene.add(grid);

  const act2 = createAct2DeviceRig(tokens);
  const act3 = createAct3CrossbarRig(tokens);
  const act4 = createAct4BenchRig(tokens);

  act3.group.visible = false;
  act4.group.visible = false;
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
    grid = new GridHelper(32, 32, t.major, t.minor);
    grid.position.y = -0.65;
    scene.add(grid);
  });

  // Scroll damping: visual += (target - visual) * (1 - exp(-dt * 5.7))
  let targetProgress = 0;
  let visualProgress = 0;
  let lastTime = performance.now();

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

    const isAct2 = visualProgress < 0.40;
    const isAct3 = visualProgress >= 0.40 && visualProgress < 0.72;
    const isAct4 = visualProgress >= 0.72;

    act2.group.visible = isAct2;
    act3.group.visible = isAct3;
    act4.group.visible = isAct4;

    if (isAct2) {
      const p = visualProgress / 0.40;
      const numChapters = Math.max(1, devices.length || 3);
      const chIdx = Math.min(numChapters - 1, Math.floor(p * numChapters));
      if (chIdx !== activeChapter) {
        activeChapter = chIdx;
        window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: chIdx } }));
      }
      act2.update(p, scopeStateFrac, chIdx);
      camera.position.set(-1.1, 2.0 + p * 0.9, 5.4 + p * 2.2);
      if (scaleEl) scaleEl.textContent = 'SCALE · 50 NM';
    } else if (isAct3) {
      const p = (visualProgress - 0.40) / 0.32;
      snnAccum += dt;
      if (snnAccum >= 0.025) {
        snnAccum = 0;
        snn.step();
        window.dispatchEvent(new CustomEvent('matis:snn-tick', { detail: { snn } }));
      }
      act3.update(snn, tokens, now / 1000);
      camera.position.set(-1.4 + p * 1.4, 4.4 + p * 3.0, 9.5 + p * 6.5);
      if (scaleEl) scaleEl.textContent = p < 0.5 ? 'SCALE · 500 NM' : 'SCALE · 5 µM';
    } else {
      const p = (visualProgress - 0.72) / 0.28;
      act4.update(p);
      camera.position.set(-1.0 + p * 1.0, 6.8 + p * 6.5, 13.0 + p * 14.0);
      if (scaleEl) scaleEl.textContent = p < 0.5 ? 'SCALE · 2 MM DIE' : 'SCALE · 100 MM WAFER';
    }

    camera.lookAt(0, 0, 0);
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
