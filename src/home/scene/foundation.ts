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
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { FpsGovernor, type QualityTier } from '../tiers';
import { onThemeTokensChange, readThemeTokens } from '../tokens';
import { createAct2DeviceRig } from './act2';
import { createAct3CrossbarRig } from './act3';
import { createAct4BenchRig } from './act4';
import { CrossbarSNN } from '../snn';

gsap.registerPlugin(ScrollTrigger);

export interface SceneController {
  snn: CrossbarSNN;
  dispose: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * v4 Open-Space Cinematic 3D Engine:
 * - RoomEnvironment PMREM for genuine PBR metallic/glass/iridescent reflections
 * - Selective UnrealBloomPass on T3 for emissive filaments & SNN pulses
 * - FogExp2 open-space depth (no background grid)
 * - Lenis + GSAP ScrollTrigger driving a 3D CatmullRomCurve3 camera spline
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
  scene.fog = new FogExp2(new Color(tokens.paper).getHex(), 0.0075);

  const pmrem = new PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new PerspectiveCamera(38, window.innerWidth / window.innerHeight, 0.1, 1500);
  const hemi = new HemisphereLight(0xffffff, 0x222630, 0.75);
  const keyLight = new DirectionalLight(0xffffff, 1.25);
  keyLight.position.set(10, 18, 14);
  scene.add(hemi, keyLight);

  const act2 = createAct2DeviceRig(tokens);
  const act3 = createAct3CrossbarRig(tokens);
  const act4 = createAct4BenchRig(tokens);

  act3.group.scale.setScalar(2.4);
  act4.group.scale.setScalar(7.5);
  act4.group.position.set(0, -0.5, 0);
  scene.add(act2.group, act3.group, act4.group);

  // Selective bloom on T3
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

  // 3D CatmullRomCurve3 camera & lookAt splines across Acts II -> III -> IV
  const camSpline = new CatmullRomCurve3([
    new Vector3(-10.8, 1.8, 4.8), // Act II.1: 2D FET
    new Vector3(-5.8, 1.9, 4.9),  // Act II.2: Diffusive
    new Vector3(-0.8, 2.0, 5.0),  // Act II.3: HfOx RRAM
    new Vector3(-0.5, 6.2, 14.5), // Act III: 8x5 Crossbar
    new Vector3(0.0, 18.0, 42.0), // Act IV.1: Wirebonded Die
    new Vector3(0.0, 38.0, 96.0), // Act IV.2: 100mm Wafer + Needles
  ]);

  const lookSpline = new CatmullRomCurve3([
    new Vector3(-10, 0, 0),
    new Vector3(-5, 0, 0),
    new Vector3(0, 0, 0),
    new Vector3(0, 0, 0),
    new Vector3(0, -0.3, 0),
    new Vector3(0, -0.5, 0),
  ]);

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
    scene.fog = new FogExp2(new Color(t.paper).getHex(), 0.0075);
    act2.setTheme(t);
    act3.setTheme(t);
    act4.setTheme(t);
  });

  // Lenis + GSAP ScrollTrigger driving scrollProgress
  const scrollState = { progress: 0 };
  const lenis = new Lenis({ lerp: 0.09, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);

  const st = ScrollTrigger.create({
    trigger: sceneZone,
    start: 'top top',
    end: 'bottom bottom',
    scrub: true,
    onUpdate: (self) => {
      scrollState.progress = self.progress;
    },
  });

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
        rafId = requestAnimationFrame(loop);
      }
    },
    { threshold: 0.01 }
  );
  observer.observe(sceneZone);

  const camPos = new Vector3();
  const lookPos = new Vector3();
  let lastTime = performance.now();

  function loop(now: number) {
    if (disposed) return;
    lenis.raf(now);

    if (!isVisible) {
      rafId = 0;
      return;
    }

    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    mouseX += (targetMouseX - mouseX) * (1 - Math.exp(-dt * 4.5));
    mouseY += (targetMouseY - mouseY) * (1 - Math.exp(-dt * 4.5));

    const p = scrollState.progress;
    const pAct2 = Math.min(1, p / 0.42);
    const numChapters = Math.max(1, devices.length || 3);
    const chIdx = Math.min(numChapters - 1, Math.floor(pAct2 * numChapters));
    if (p < 0.46 && chIdx !== activeChapter) {
      activeChapter = chIdx;
      window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: chIdx } }));
    }

    camSpline.getPointAt(p, camPos);
    lookSpline.getPointAt(p, lookPos);

    const parallaxScale = 1 + smoothstep(0.35, 1, p) * 4.5;
    camera.position.set(
      camPos.x + mouseX * 0.45 * parallaxScale,
      camPos.y - mouseY * 0.25 * parallaxScale,
      camPos.z
    );
    camera.lookAt(lookPos);

    act2.update(pAct2, scopeStateFrac);

    snnAccum += dt;
    if (snnAccum >= 0.025) {
      snnAccum = 0;
      snn.step();
      if (p >= 0.35 && p <= 0.78) {
        window.dispatchEvent(new CustomEvent('matis:snn-tick', { detail: { snn } }));
      }
    }
    act3.update(snn, tokens, now / 1000);
    act4.update(smoothstep(0.68, 1.0, p));

    // Single log-scale readout (50 nm -> 100 mm)
    if (scaleEl) {
      if (p < 0.42) scaleEl.textContent = 'SCALE · 50 NM';
      else if (p < 0.58) scaleEl.textContent = 'SCALE · 500 NM';
      else if (p < 0.72) scaleEl.textContent = 'SCALE · 5 µM';
      else if (p < 0.86) scaleEl.textContent = 'SCALE · 2 MM DIE';
      else scaleEl.textContent = 'SCALE · 100 MM WAFER';
    }

    if (tier === 'T3') {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    const fps = governor.tick(now);
    if (debugEl && !debugEl.hidden) {
      debugEl.textContent = `TIER ${tier} | ${fps.toFixed(0)} FPS | P ${p.toFixed(3)}`;
    }

    rafId = requestAnimationFrame(loop);
  }

  return {
    snn,
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      st.kill();
      lenis.destroy();
      observer.disconnect();
      window.removeEventListener('resize', updateSize);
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
