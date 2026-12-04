import {
  CatmullRomCurve3,
  Color,
  DirectionalLight,
  FogExp2,
  HemisphereLight,
  PMREMGenerator,
  PerspectiveCamera,
  Scene,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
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

/**
 * v4 Open-Space Cinematic 3D Engine (100% Native Scroll):
 * - RoomEnvironment PMREM for PBR metallic/glass/iridescent reflections
 * - Selective UnrealBloomPass on T3
 * - Macro-to-Wide FOV breathing (28 deg -> 42 deg)
 * - CatmullRomCurve3 spline: RRAM -> FeCAP -> MoS2 -> Diffusive -> 21x7 Crossbar -> 4-Probe -> Moorfield Sputter -> Moorfield E-Beam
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
  let tokens = readThemeTokens();
  scene.fog = new FogExp2(new Color(tokens.paper).getHex(), 0.0022);

  const pmrem = new PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.1, 2000);
  const hemi = new HemisphereLight(0xffffff, 0x222630, 0.8);
  const keyLight = new DirectionalLight(0xffffff, 1.3);
  keyLight.position.set(14, 22, 18);
  scene.add(hemi, keyLight);

  const act2 = createAct2DeviceRig(tokens);
  const act3 = createAct3CrossbarRig(tokens);
  const act4 = createAct4BenchRig(tokens);

  act3.group.scale.setScalar(2.4);
  act4.group.scale.setScalar(7.5);
  act4.group.position.set(0, -0.5, 0);
  scene.add(act2.group, act3.group, act4.group);

  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  const bloomPass = new UnrealBloomPass(
    new Vector2(window.innerWidth, window.innerHeight),
    0.42,
    0.35,
    0.82
  );
  const outputPass = new OutputPass();
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(outputPass);

  // Spline across Act II (4 devices on chuck) -> Act III (21x7 Crossbar) -> Act IV (4-Probe -> Sputter -> E-Beam -> CVD)
  const camSpline = new CatmullRomCurve3([
    new Vector3(-15.5, 2.2, 6.2), // 0.00: HfOx RRAM
    new Vector3(-10.5, 2.2, 6.2), // 0.14: FeCAP
    new Vector3(-5.5, 2.2, 6.2),  // 0.28: MoS2
    new Vector3(-0.5, 2.2, 6.2),  // 0.42: Diffusive Memristor
    new Vector3(-0.4, 7.6, 18.5), // 0.55: 21x7 Crossbar (MATIS)
    new Vector3(0.0, 28.0, 74.0), // 0.68: 4-Probe Station
    new Vector3(180, 26.0, 78.0), // 0.79: Moorfield Sputtering
    new Vector3(360, 26.0, 78.0), // 0.90: Moorfield E-Beam Evaporator
    new Vector3(540, 24.0, 78.0), // 1.00: CVD 3-Zone Tube Furnace
  ]);

  const lookSpline = new CatmullRomCurve3([
    new Vector3(-15, 0, 0),
    new Vector3(-10, 0, 0),
    new Vector3(-5, 0, 0),
    new Vector3(0, 0, 0),
    new Vector3(0, 0, 0),
    new Vector3(0, -0.5, 0),
    new Vector3(180, 2.0, 0),
    new Vector3(360, 2.0, 0),
    new Vector3(540, 0.5, 0),
  ]);

  const snn = new CrossbarSNN();
  let snnAccum = 0;
  let scopeStateFrac = 0.5;
  let activeChapter = -1;
  let activeTool = -1;

  const onScrub = (e: Event) => {
    const detail = (e as CustomEvent<{ frac: number }>).detail;
    if (detail) scopeStateFrac = detail.frac;
  };
  window.addEventListener('matis:scope-scrub', onScrub, true);

  const unsubTokens = onThemeTokensChange((t) => {
    tokens = t;
    scene.fog = new FogExp2(new Color(t.paper).getHex(), 0.0022);
    act2.setTheme(t);
    act3.setTheme(t);
    act4.setTheme(t);
  });

  // 100% Native scroll -> damped visual progress + clean fade-in after Act I
  let targetProgress = 0;
  let visualProgress = 0;
  function updateScrollTarget() {
    const rect = sceneZone.getBoundingClientRect();
    const total = Math.max(1, rect.height - window.innerHeight);
    targetProgress = Math.min(1, Math.max(0, -rect.top / total));
    const heroExit = smoothstep(0.22, 0.72, window.scrollY / Math.max(1, window.innerHeight));
    canvas.style.opacity = String(heroExit);
  }
  window.addEventListener('scroll', updateScrollTarget, { passive: true });
  updateScrollTarget();

  let targetMouseX = 0;
  let targetMouseY = 0;
  let mouseX = 0;
  let mouseY = 0;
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
    composer.setSize(w, h);
  }
  updateSize();
  window.addEventListener('resize', updateSize);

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

  const camPos = new Vector3();
  const lookPos = new Vector3();
  let lastTime = performance.now();
  let lastFov = 28;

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

    const p = visualProgress;
    const pAct2 = Math.min(1, p / 0.44);
    const numChapters = Math.max(1, devices.length || 4);
    const chIdx = Math.min(numChapters - 1, Math.floor(pAct2 * numChapters));
    if (p < 0.46 && chIdx !== activeChapter) {
      activeChapter = chIdx;
      window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: chIdx } }));
    }

    if (p >= 0.66) {
      const pAct4 = (p - 0.66) / 0.34;
      const toolIdx = Math.min(3, Math.floor(pAct4 * 4));
      if (toolIdx !== activeTool) {
        activeTool = toolIdx;
        window.dispatchEvent(new CustomEvent('matis:act4-tool', { detail: { index: toolIdx } }));
      }
    }

    // Macro-to-Wide FOV shift (28 deg -> 42 deg)
    const nextFov = 28 + smoothstep(0.36, 0.72, p) * 14;
    if (Math.abs(nextFov - lastFov) > 0.05) {
      lastFov = nextFov;
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    camSpline.getPointAt(p, camPos);
    lookSpline.getPointAt(p, lookPos);

    const parallaxScale = 1 + smoothstep(0.35, 1, p) * 4.0;
    camera.position.set(
      camPos.x + mouseX * 0.4 * parallaxScale,
      camPos.y - mouseY * 0.22 * parallaxScale,
      camPos.z
    );
    camera.lookAt(lookPos);

    act2.update(pAct2, scopeStateFrac);

    snnAccum += dt;
    if (snnAccum >= 0.025) {
      snnAccum = 0;
      snn.step();
      if (p >= 0.38 && p <= 0.74) {
        window.dispatchEvent(new CustomEvent('matis:snn-tick', { detail: { snn } }));
      }
    }
    act3.update(snn, tokens, now / 1000);
    act4.update(smoothstep(0.66, 1.0, p), now / 1000);

    if (scaleEl) {
      if (p < 0.44) scaleEl.textContent = 'SCALE · 50 NM';
      else if (p < 0.56) scaleEl.textContent = 'SCALE · 500 NM';
      else if (p < 0.68) scaleEl.textContent = 'SCALE · 5 µM (21×7 SNN)';
      else if (p < 0.80) scaleEl.textContent = 'SCALE · 100 MM WAFER';
      else scaleEl.textContent = 'SCALE · CLEANROOM BAY';
    }

    if (tier === 'T3') {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    const fps = governor.tick(now);
    if (debugEl && !debugEl.hidden) {
      debugEl.textContent = `TIER ${tier} | ${fps.toFixed(0)} FPS | FOV ${lastFov.toFixed(1)}° | P ${p.toFixed(3)}`;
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
      envTex.dispose();
      pmrem.dispose();
      composer.dispose();
      act2.dispose();
      act3.dispose();
      act4.dispose();
      renderer.dispose();
    },
  };
}
