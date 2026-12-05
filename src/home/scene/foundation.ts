import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FpsGovernor, type QualityTier } from '../tiers';
import { onThemeTokensChange, readThemeTokens } from '../tokens';
import { loadAct2DeviceRig, type Act2DeviceRig } from './act2';
import { createAct3CrossbarRig, type Act3CrossbarRig } from './act3';
import { loadAct4BenchRig, type Act4BenchRig } from './act4';
import { CrossbarSNN } from '../snn';
import {
  ACT1_STOP,
  ACT2_STOPS,
  ACT3_STOP,
  ACT4_STOPS,
  computeFocusWeight,
  sampleDwellStops,
  smoothstep,
} from '../timeline';

export interface SceneController {
  snn: CrossbarSNN;
  dispose: () => void;
}

function sectionProgress(el: HTMLElement | null): number {
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  const scrollable = Math.max(1, rect.height - window.innerHeight);
  return THREE.MathUtils.clamp(-rect.top / scrollable, 0, 1);
}

/**
 * v6 WebGL Engine (Acts I->II handoff, II, III, IV):
 * - Act 0 & Act I are inline HTML/SVG/CSS; WebGL warms up in background via compileAsync()
 * - Teleport rule (|delta| > 0.15 -> ~450ms glide, HUD frozen during glide)
 * - Section 5.4 focus_i HUD-sync + window.__matis.debug()
 */
export async function mountSceneFoundation(opts: {
  canvas: HTMLCanvasElement;
  initialTier: QualityTier;
  onAssetMilestone?: (fraction: number) => void;
}): Promise<SceneController> {
  const { canvas, initialTier, onAssetMilestone } = opts;

  let tier: QualityTier = initialTier;
  let disposed = false;
  let isVisible = true;
  let rafId = 0;

  const act2El = document.getElementById('act-2');
  const act3El = document.getElementById('act-3');
  const act4El = document.getElementById('act-4');
  const act2Panel = document.querySelector('#act-2 .act-panel') as HTMLElement | null;
  const act3Panel = document.querySelector('#act-3 .act-panel') as HTMLElement | null;
  const act4Panel = document.querySelector('#act-4 .act-panel') as HTMLElement | null;

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: tier === 'T3',
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier === 'T3' ? 2 : 1.5));

  const scene = new THREE.Scene();
  let tokens = readThemeTokens();
  scene.fog = new THREE.FogExp2(new THREE.Color(tokens.paper).getHex(), 0.0026);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.1, 2000);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222630, 0.85);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
  keyLight.position.set(14, 24, 18);
  scene.add(hemi, keyLight);

  let composer: { render: () => void; setSize: (w: number, h: number) => void; dispose: () => void } | null = null;
  if (tier === 'T3') {
    Promise.all([
      import('three/examples/jsm/postprocessing/EffectComposer.js'),
      import('three/examples/jsm/postprocessing/RenderPass.js'),
      import('three/examples/jsm/postprocessing/UnrealBloomPass.js'),
      import('three/examples/jsm/postprocessing/OutputPass.js'),
    ]).then(([{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }]) => {
      if (disposed) return;
      const c = new EffectComposer(renderer);
      c.addPass(new RenderPass(scene, camera));
      c.addPass(new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.38, 0.32, 0.84));
      c.addPass(new OutputPass());
      composer = c;
    });
  }

  // Flat reference baseline at Act I -> II handoff (pixel-matched to SVG filament)
  const handoffGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(-24, 0, 0),
    new THREE.Vector3(6, 0, 0),
  ]);
  const handoffMat = new THREE.LineBasicMaterial({ color: new THREE.Color(tokens.acc), transparent: true, opacity: 0.7 });
  const handoffLine = new THREE.Line(handoffGeo, handoffMat);
  scene.add(handoffLine);

  const gltfLoader = new GLTFLoader();
  let act2: Act2DeviceRig | null = null;
  let act3: Act3CrossbarRig | null = null;
  let act4: Act4BenchRig | null = null;
  let act2Models: THREE.Object3D[] = [];
  let act4Models: THREE.Object3D[] = [];

  onAssetMilestone?.(0.25);

  const rig = await loadAct2DeviceRig(gltfLoader, tokens);
  if (disposed) {
    rig.dispose();
    return { snn: new CrossbarSNN(), dispose: () => {} };
  }
  act2 = rig;
  act2Models = rig.group.children.filter((c) => c.type === 'Group');
  scene.add(rig.group);
  onAssetMilestone?.(0.65);

  const c3 = createAct3CrossbarRig(rig.sioxUnitCell, tokens);
  c3.group.scale.setScalar(0.75);
  c3.group.visible = false;
  act3 = c3;
  scene.add(c3.group);

  // Non-blocking shader compile
  const rAny = renderer as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Scene, c: THREE.Camera) => Promise<void> };
  if (typeof rAny.compileAsync === 'function') {
    await rAny.compileAsync(scene, camera);
  } else {
    renderer.compile(scene, camera);
  }
  onAssetMilestone?.(1.0);

  // Act IV GLBs load lazily after Act I/II are ready
  loadAct4BenchRig(gltfLoader, tokens).then((bench) => {
    if (disposed) {
      bench.dispose();
      return;
    }
    bench.group.scale.setScalar(18.0);
    bench.group.position.set(0, -1.8, 0);
    bench.group.visible = false;
    act4 = bench;
    act4Models = bench.group.children.filter((c) => c.type === 'Group');
    scene.add(bench.group);
  });

  const snn = new CrossbarSNN();
  let snnAccum = 0;
  let activeChapter = -1;
  let activeTool = -1;

  const unsubTokens = onThemeTokensChange((t) => {
    tokens = t;
    scene.fog = new THREE.FogExp2(new THREE.Color(t.paper).getHex(), 0.0026);
    handoffMat.color.set(t.acc);
    act2?.setTheme(t);
    act3?.setTheme(t);
    act4?.setTheme(t);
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
    composer?.setSize(w, h);
  }
  updateSize();
  window.addEventListener('resize', updateSize);

  const sceneZone = document.querySelector('[data-scene-zone]');
  const visObs = new IntersectionObserver(
    (entries) => {
      isVisible = entries.some((e) => e.isIntersecting) || window.scrollY < window.innerHeight * 1.2;
      if (isVisible && !rafId && !disposed) {
        lastTime = performance.now();
        rafId = requestAnimationFrame(loop);
      }
    },
    { threshold: 0.01 }
  );
  if (sceneZone) visObs.observe(sceneZone);

  // Global scroll progress & Teleport Rule (|delta| > 0.15 -> ~450ms glide, freeze HUD updates)
  let targetGlobal = 0;
  let visualGlobal = 0;
  let teleportUntil = 0;

  function computeGlobalScroll(): number {
    const maxS = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    return THREE.MathUtils.clamp(window.scrollY / maxS, 0, 1);
  }
  visualGlobal = targetGlobal = computeGlobalScroll();

  window.addEventListener(
    'scroll',
    () => {
      const next = computeGlobalScroll();
      if (Math.abs(next - targetGlobal) > 0.15) {
        teleportUntil = performance.now() + 450;
      }
      targetGlobal = next;
      if (!isVisible && window.scrollY < window.innerHeight * 1.2) {
        isVisible = true;
        if (!rafId && !disposed) rafId = requestAnimationFrame(loop);
      }
    },
    { passive: true }
  );

  const desiredCam = new THREE.Vector3().copy(ACT1_STOP.cam);
  const desiredLook = new THREE.Vector3().copy(ACT1_STOP.look);
  const smoothCam = new THREE.Vector3().copy(ACT1_STOP.cam);
  const smoothLook = new THREE.Vector3().copy(ACT1_STOP.look);
  let lastTime = performance.now();
  let lastFov = 28;
  let focusWeights: number[] = [];
  let hudOpacities: Record<string, number> = { act2: 0, act3: 0, act4: 0 };

  function applyHudOpacity(el: HTMLElement | null, op: number) {
    if (!el) return;
    el.style.opacity = op.toFixed(3);
    const hidden = op < 0.2;
    el.inert = hidden;
    el.style.visibility = hidden ? 'hidden' : 'visible';
  }

  // Expose window.__matis.debug() for Playwright HUD-sync assertions (Section 5.4)
  (window as unknown as { __matis?: { debug: () => unknown } }).__matis = {
    debug: () => ({
      tier,
      fps: Number(governor.fps.toFixed(1)),
      scrollProgress: Number(visualGlobal.toFixed(4)),
      teleporting: performance.now() < teleportUntil,
      activeChapter,
      activeTool,
      focusWeights,
      hudOpacities,
    }),
  };

  function loop(now: number) {
    if (disposed || !isVisible) {
      rafId = 0;
      return;
    }

    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    const isTeleporting = now < teleportUntil;
    const damp = 1 - Math.exp(-dt * (isTeleporting ? 11.0 : 5.7));

    visualGlobal += (targetGlobal - visualGlobal) * damp;
    mouseX += (targetMouseX - mouseX) * (1 - Math.exp(-dt * 4.5));
    mouseY += (targetMouseY - mouseY) * (1 - Math.exp(-dt * 4.5));

    const r2 = act2El?.getBoundingClientRect();
    const r3 = act3El?.getBoundingClientRect();
    const r4 = act4El?.getBoundingClientRect();
    const vh = Math.max(1, window.innerHeight);

    let targetFov = 28;
    let parallaxScale = 0.35;

    // Fade WebGL canvas cleanly in on Act I -> II handoff
    const heroFade = r2 ? smoothstep(vh * 0.95, vh * 0.15, r2.top) : 0;
    canvas.style.opacity = String(heroFade);

    if (r2 && r2.top > vh * 0.15) {
      desiredCam.lerpVectors(ACT1_STOP.cam, ACT2_STOPS[0].cam, heroFade);
      desiredLook.lerpVectors(ACT1_STOP.look, ACT2_STOPS[0].look, heroFade);
      if (scaleEl) scaleEl.textContent = heroFade < 0.3 ? 'SCALE · ELECTROFORMING' : 'SCALE · 50 NM';
    } else if (r3 && r3.top > vh * 0.5) {
      const p2 = sectionProgress(act2El);
      const res = sampleDwellStops(ACT2_STOPS, p2, desiredCam, desiredLook);
      targetFov = res.fov;
      if (!isTeleporting && res.index !== activeChapter) {
        activeChapter = res.index;
        window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: res.index } }));
      }
      if (act2) {
        const localPhase = act2.update(p2, now / 1000);
        window.dispatchEvent(new CustomEvent('matis:scope-phase', { detail: { phase: localPhase } }));
      }
      if (scaleEl) scaleEl.textContent = 'SCALE · 50 NM';
    } else if (r4 && r4.top > vh * 0.5) {
      const p3 = sectionProgress(act3El);
      const pullT = smoothstep(0.0, 0.45, p3);
      desiredCam.lerpVectors(ACT2_STOPS[3].cam, ACT3_STOP.cam, pullT);
      desiredLook.lerpVectors(ACT2_STOPS[3].look, ACT3_STOP.look, pullT);
      targetFov = THREE.MathUtils.lerp(ACT2_STOPS[3].fov, ACT3_STOP.fov, pullT);
      parallaxScale = 0.8 + pullT * 1.6;
      if (scaleEl) scaleEl.textContent = pullT < 0.4 ? 'SCALE · 500 NM' : 'SCALE · 5 µM (21×7 SNN)';
    } else {
      const p4 = sectionProgress(act4El);
      const res = sampleDwellStops(ACT4_STOPS, p4, desiredCam, desiredLook);
      targetFov = res.fov;
      parallaxScale = 3.2;
      if (!isTeleporting && res.index !== activeTool) {
        activeTool = res.index;
        window.dispatchEvent(new CustomEvent('matis:act4-tool', { detail: { index: res.index } }));
      }
      if (scaleEl) scaleEl.textContent = res.index === 0 ? 'SCALE · 200 MM WAFER' : 'SCALE · CLEANROOM BAY';
    }

    if (act3) {
      const inAct3Or4 = Boolean(r3 && r3.top <= vh * 0.65);
      act3.group.visible = inAct3Or4;
      if (inAct3Or4) {
        snnAccum += dt;
        if (snnAccum >= 0.025) {
          snnAccum = 0;
          snn.step();
          if (r3 && r3.top <= vh && r3.bottom >= 0) {
            window.dispatchEvent(new CustomEvent('matis:snn-tick', { detail: { snn } }));
          }
        }
        act3.update(snn, tokens, now / 1000);
      }
    }
    if (act4) {
      act4.group.visible = Boolean(r4 && r4.top <= vh * 0.95);
      act4.update(now / 1000);
    }

    smoothCam.lerp(desiredCam, damp);
    smoothLook.lerp(desiredLook, damp);

    if (Math.abs(targetFov - lastFov) > 0.05) {
      lastFov += (targetFov - lastFov) * damp;
      camera.fov = lastFov;
      camera.updateProjectionMatrix();
    }

    camera.position.set(
      smoothCam.x + mouseX * 0.4 * parallaxScale,
      smoothCam.y - mouseY * 0.22 * parallaxScale,
      smoothCam.z
    );
    camera.lookAt(smoothLook);
    camera.updateMatrixWorld();

    // Section 5.4: Per-model projected bounding box focus weights & HUD opacity
    if (!isTeleporting) {
      const f2 = act2Models.map((m) => computeFocusWeight(camera, m));
      const f3 = computeFocusWeight(camera, act3?.group ?? null);
      const f4 = act4Models.map((m) => computeFocusWeight(camera, m));
      focusWeights = [...f2, f3, ...f4];

      const op2 = heroFade * smoothstep(0.35, 0.75, Math.max(0, ...f2));
      const op3 = r3 && r3.top <= vh * 0.6 && r4 && r4.top > vh * 0.5 ? smoothstep(0.35, 0.75, f3) : 0;
      const op4 = r4 && r4.top <= vh * 0.5 ? smoothstep(0.25, 0.65, Math.max(0, ...f4)) : 0;
      hudOpacities = { act2: op2, act3: op3, act4: op4 };

      applyHudOpacity(act2Panel, op2);
      applyHudOpacity(act3Panel, op3);
      applyHudOpacity(act4Panel, op4);
    }

    if (tier === 'T3' && composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    const fps = governor.tick(now);
    if (debugEl && !debugEl.hidden) {
      debugEl.textContent = `TIER ${tier} | ${fps.toFixed(0)} FPS | P ${visualGlobal.toFixed(3)} | CH ${activeChapter}`;
    }

    rafId = requestAnimationFrame(loop);
  }

  rafId = requestAnimationFrame(loop);

  return {
    snn,
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      visObs.disconnect();
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('pointermove', onPointerMove);
      unsubTokens();
      envTex.dispose();
      pmrem.dispose();
      composer?.dispose();
      handoffGeo.dispose();
      handoffMat.dispose();
      act2?.dispose();
      act3?.dispose();
      act4?.dispose();
      renderer.dispose();
    },
  };
}
