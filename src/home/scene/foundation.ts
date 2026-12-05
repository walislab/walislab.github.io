import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { FpsGovernor, type QualityTier } from '../tiers';
import { onThemeTokensChange, readThemeTokens } from '../tokens';
import { loadAct2DeviceRig, type Act2DeviceRig } from './act2';
import { createAct3CrossbarRig, type Act3CrossbarRig } from './act3';
import { loadAct4BenchRig, type Act4BenchRig } from './act4';
import { CrossbarSNN } from '../snn';
import type { DbmCell } from '../dbm.worker';

export interface SceneController {
  snn: CrossbarSNN;
  dispose: () => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Computes exact section-local progress [0, 1] from scrollY and DOM bounds.
 */
function sectionProgress(el: HTMLElement | null): number {
  if (!el) return 0;
  const rect = el.getBoundingClientRect();
  const scrollable = Math.max(1, rect.height - window.innerHeight);
  return THREE.MathUtils.clamp(-rect.top / scrollable, 0, 1);
}

/**
 * Given a list of waypoints [camPos, lookPos] and a local progress [0, 1],
 * holds dead-center on each waypoint for 70% of its beat, then smoothly glides (30%) to the next.
 */
function sampleHoldAndGlide(
  stops: Array<{ cam: THREE.Vector3; look: THREE.Vector3 }>,
  progress: number,
  outCam: THREE.Vector3,
  outLook: THREE.Vector3
): number {
  const n = stops.length;
  if (n === 0) return 0;
  if (n === 1) {
    outCam.copy(stops[0].cam);
    outLook.copy(stops[0].look);
    return 0;
  }
  const scaled = THREE.MathUtils.clamp(progress, 0, 0.9999) * n;
  const idx = Math.floor(scaled);
  const local = scaled - idx;
  const nextIdx = Math.min(n - 1, idx + 1);
  const glideT = idx < n - 1 ? smoothstep(0.70, 1.0, local) : 0;

  outCam.lerpVectors(stops[idx].cam, stops[nextIdx].cam, glideT);
  outLook.lerpVectors(stops[idx].look, stops[nextIdx].look, glideT);
  return idx;
}

/**
 * v6 Section-Locked Three.js Engine:
 * Every act (#act-1, #act-2, #act-3, #act-4) drives its own exact camera stops & hold-beats,
 * eliminating arc-length spline drift so the exact model is always framed on screen.
 */
export async function mountSceneFoundation(opts: {
  canvas: HTMLCanvasElement;
  sceneZone: HTMLElement;
  curtain: HTMLElement;
  hud: HTMLElement;
  pctEl: HTMLElement;
  statusEl: HTMLElement;
  voltageEl: HTMLElement;
  heroSvg: SVGSVGElement | null;
  heroTitleSlot: HTMLElement;
  initialTier: QualityTier;
}): Promise<SceneController> {
  const {
    canvas,
    curtain,
    hud,
    pctEl,
    statusEl,
    voltageEl,
    heroSvg,
    heroTitleSlot,
    initialTier,
  } = opts;

  let tier: QualityTier = initialTier;
  let disposed = false;
  let rafId = 0;

  const act2El = document.getElementById('act-2');
  const act3El = document.getElementById('act-3');
  const act4El = document.getElementById('act-4');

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

  // --- Act 0 / Act I 3D Dendrite + Electrodes ---
  const openingGroup = new THREE.Group();
  openingGroup.position.set(-22, 0, 0);
  scene.add(openingGroup);

  const elecGeo = new THREE.BoxGeometry(0.18, 1.4, 0.18);
  const elecMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.surface),
    metalness: 0.85,
    roughness: 0.22,
  });
  const leftElec = new THREE.Mesh(elecGeo, elecMat);
  const rightElec = new THREE.Mesh(elecGeo, elecMat);
  leftElec.position.set(-2.4, 0, 0);
  rightElec.position.set(2.4, 0, 0);
  openingGroup.add(leftElec, rightElec);

  const filLineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(tokens.acc) });
  const filGeo = new THREE.BufferGeometry();
  const filLine = new THREE.Line(filGeo, filLineMat);
  openingGroup.add(filLine);

  const eGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const eMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.acc),
    emissive: new THREE.Color(tokens.acc),
    emissiveIntensity: 2.0,
  });
  const electronMesh = new THREE.InstancedMesh(eGeo, eMat, 4);
  openingGroup.add(electronMesh);

  let trunkPoints: THREE.Vector3[] = [new THREE.Vector3(-2.3, 0, 0), new THREE.Vector3(2.3, 0, 0)];
  let dbmReady = false;
  const worker = new Worker(new URL('../dbm.worker.ts', import.meta.url), { type: 'module' });
  const dbmPromise = new Promise<void>((resolve) => {
    worker.onmessage = (e: MessageEvent<{ cells: DbmCell[] }>) => {
      const trunk = e.data.cells.filter((c) => c.order === 0).sort((a, b) => a.x - b.x);
      if (trunk.length > 1) {
        trunkPoints = trunk.map((c) => new THREE.Vector3(c.x * 2.35, c.y * 1.15, 0));
        filGeo.setFromPoints(trunkPoints);
        filGeo.setDrawRange(0, 0);
      }
      dbmReady = true;
      resolve();
    };
    worker.postMessage({ seed: 4219 });
  });

  const gltfLoader = new GLTFLoader();
  let act2: Act2DeviceRig | null = null;
  let act3: Act3CrossbarRig | null = null;
  let act4: Act4BenchRig | null = null;

  const act2Promise = loadAct2DeviceRig(gltfLoader, tokens).then((rig) => {
    if (disposed) {
      rig.dispose();
      return;
    }
    act2 = rig;
    scene.add(rig.group);

    const c3 = createAct3CrossbarRig(rig.sioxUnitCell, tokens);
    c3.group.scale.setScalar(0.75);
    act3 = c3;
    scene.add(c3.group);

    renderer.compile(scene, camera);
  });

  loadAct4BenchRig(gltfLoader, tokens).then((rig) => {
    if (disposed) {
      rig.dispose();
      return;
    }
    rig.group.scale.setScalar(18.0);
    rig.group.position.set(0, -1.8, 0);
    act4 = rig;
    scene.add(rig.group);
  });

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(window.location.search);
  const forceReplay = params.get('replay') === '1';
  const alreadySeen = sessionStorage.getItem('matis-intro-seen') === '1';

  let act0Phase: 'forming' | 'settling' | 'done' =
    reduced || (alreadySeen && !forceReplay) ? 'done' : 'forming';
  const act0Start = performance.now();
  let settleStart = 0;

  function finishCurtain() {
    curtain.classList.add('is-lifted');
    canvas.style.zIndex = '1';
    hud.hidden = true;
    document.body.style.overflow = '';
    if (heroSvg) heroSvg.classList.add('is-writing');
  }

  if (act0Phase === 'done') {
    finishCurtain();
  } else {
    document.body.style.overflow = 'hidden';
  }

  let allAct0AssetsReady = false;
  Promise.race([
    Promise.all([document.fonts?.ready ?? Promise.resolve(), dbmPromise, act2Promise]),
    new Promise((res) => setTimeout(res, 6000)),
  ]).then(() => {
    allAct0AssetsReady = true;
  });

  // Exact per-act camera stops (models framed cleanly to the right of the left HUD card)
  const act1Stop = {
    cam: new THREE.Vector3(-22.0, 0.25, 6.2),
    look: new THREE.Vector3(-22.0, 0.15, 0),
  };

  const act2Stops = [
    { cam: new THREE.Vector3(-16.2, 2.2, 5.4), look: new THREE.Vector3(-15.7, 0.85, 0) }, // HfOx RRAM
    { cam: new THREE.Vector3(-11.2, 2.2, 5.4), look: new THREE.Vector3(-10.7, 0.85, 0) }, // FeFET HZO
    { cam: new THREE.Vector3(-6.2, 2.2, 5.4), look: new THREE.Vector3(-5.7, 0.85, 0) },   // AOS FET
    { cam: new THREE.Vector3(-1.2, 2.2, 5.4), look: new THREE.Vector3(-0.7, 0.85, 0) },   // SiOx Diffusive
  ];

  const act3Stop = {
    cam: new THREE.Vector3(-2.5, 19.0, 36.0),
    look: new THREE.Vector3(-2.0, 0.5, 0),
  };

  const act4Stops = [
    { cam: new THREE.Vector3(-4.0, 34.0, 68.0), look: new THREE.Vector3(-2.0, 2.0, 0) },  // Cascade 4-Probe
    { cam: new THREE.Vector3(318, 28.0, 68.0), look: new THREE.Vector3(322, 12.0, 0) },   // Moorfield Sputter
    { cam: new THREE.Vector3(642, 28.0, 68.0), look: new THREE.Vector3(646, 12.0, 0) },   // Moorfield E-Beam
  ];

  const snn = new CrossbarSNN();
  let snnAccum = 0;
  let activeChapter = -1;
  let activeTool = -1;

  const unsubTokens = onThemeTokensChange((t) => {
    tokens = t;
    scene.fog = new THREE.FogExp2(new THREE.Color(t.paper).getHex(), 0.0026);
    elecMat.color.set(t.surface);
    filLineMat.color.set(t.acc);
    eMat.color.set(t.acc);
    eMat.emissive.set(t.acc);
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

  const desiredCam = new THREE.Vector3().copy(act1Stop.cam);
  const desiredLook = new THREE.Vector3().copy(act1Stop.look);
  const smoothCam = new THREE.Vector3().copy(act1Stop.cam);
  const smoothLook = new THREE.Vector3().copy(act1Stop.look);
  const dummy = new THREE.Matrix4();
  let lastTime = performance.now();
  let lastFov = 28;

  function loop(now: number) {
    if (disposed) return;

    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;
    const damp = 1 - Math.exp(-dt * 6.5);

    mouseX += (targetMouseX - mouseX) * (1 - Math.exp(-dt * 4.5));
    mouseY += (targetMouseY - mouseY) * (1 - Math.exp(-dt * 4.5));

    // --- Act 0 Buffer & SET Transition ---
    if (act0Phase === 'forming') {
      const elapsed = now - act0Start;
      const minDone = elapsed >= 2200;
      const prog = Math.min(1, elapsed / 2200) * (allAct0AssetsReady ? 1 : 0.9);
      pctEl.textContent = `${Math.floor(prog * 100)}%`;
      voltageEl.textContent = `V_FORM +${(prog * 2.4).toFixed(2)} V · I_CC 100 µA`;
      if (dbmReady) filGeo.setDrawRange(0, Math.floor(prog * trunkPoints.length));
      if (minDone && allAct0AssetsReady) {
        act0Phase = 'settling';
        settleStart = now;
        statusEl.textContent = 'SET · FILAMENT BRIDGED';
        pctEl.textContent = '100%';
        sessionStorage.setItem('matis-intro-seen', '1');
        finishCurtain();
      }
    } else if (act0Phase === 'settling') {
      const sT = smoothstep(0, 1, (now - settleStart) / 680);
      leftElec.position.x = -2.4 - sT * 4.5;
      rightElec.position.x = 2.4 + sT * 4.5;
      elecMat.opacity = 1 - sT;
      elecMat.transparent = true;
      if (sT >= 1) {
        act0Phase = 'done';
        leftElec.visible = false;
        rightElec.visible = false;
      }
    } else {
      leftElec.visible = false;
      rightElec.visible = false;
      if (dbmReady) filGeo.setDrawRange(0, trunkPoints.length);
    }

    if (!reduced && trunkPoints.length > 1) {
      for (let i = 0; i < 4; i++) {
        const u = (now * 0.00032 + i * 0.25) % 1;
        const pt = trunkPoints[Math.min(trunkPoints.length - 1, Math.floor(u * trunkPoints.length))];
        dummy.makeTranslation(pt.x, pt.y, pt.z);
        electronMesh.setMatrixAt(i, dummy);
      }
      electronMesh.instanceMatrix.needsUpdate = true;
    }

    // Measure exact DOM section bounds
    const r2 = act2El?.getBoundingClientRect();
    const r3 = act3El?.getBoundingClientRect();
    const r4 = act4El?.getBoundingClientRect();
    const vh = Math.max(1, window.innerHeight);

    let targetFov = 28;
    let parallaxScale = 0.35;

    if (r2 && r2.top > vh * 0.15) {
      // Act I -> transitioning toward Act II.1
      const heroExit = smoothstep(vh, vh * 0.15, r2.top);
      desiredCam.lerpVectors(act1Stop.cam, act2Stops[0].cam, heroExit);
      desiredLook.lerpVectors(act1Stop.look, act2Stops[0].look, heroExit);
      const slotRect = heroTitleSlot.getBoundingClientRect();
      const slotNormY = 0.5 - (slotRect.bottom + 14) / vh;
      openingGroup.position.y = slotNormY * 3.2;
      if (scaleEl) scaleEl.textContent = heroExit < 0.3 ? 'SCALE · ELECTROFORMING' : 'SCALE · 50 NM';
    } else if (r3 && r3.top > vh * 0.5) {
      // Act II: 4 equal hold-beats across the 4 .glb devices
      const p2 = sectionProgress(act2El);
      const chIdx = sampleHoldAndGlide(act2Stops, p2, desiredCam, desiredLook);
      if (chIdx !== activeChapter) {
        activeChapter = chIdx;
        window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: chIdx } }));
      }
      if (act2) {
        const localPhase = act2.update(p2, now / 1000);
        window.dispatchEvent(new CustomEvent('matis:scope-phase', { detail: { phase: localPhase } }));
      }
      if (scaleEl) scaleEl.textContent = 'SCALE · 50 NM';
    } else if (r4 && r4.top > vh * 0.5) {
      // Act III: Pullback from siox-volatile-rram.glb (act2Stops[3]) into 21x7 Crossbar
      const p3 = sectionProgress(act3El);
      const pullT = smoothstep(0.0, 0.45, p3);
      desiredCam.lerpVectors(act2Stops[3].cam, act3Stop.cam, pullT);
      desiredLook.lerpVectors(act2Stops[3].look, act3Stop.look, pullT);
      targetFov = 28 + pullT * 10;
      parallaxScale = 0.8 + pullT * 1.6;
      if (scaleEl) scaleEl.textContent = pullT < 0.4 ? 'SCALE · 500 NM' : 'SCALE · 5 µM (21×7 SNN)';
    } else {
      // Act IV: Pullback to Cascade 4-Probe -> Moorfield Sputter -> Moorfield E-Beam
      const p4 = sectionProgress(act4El);
      const toolIdx = sampleHoldAndGlide(act4Stops, p4, desiredCam, desiredLook);
      if (toolIdx !== activeTool) {
        activeTool = toolIdx;
        window.dispatchEvent(new CustomEvent('matis:act4-tool', { detail: { index: toolIdx } }));
      }
      targetFov = 42;
      parallaxScale = 3.2;
      if (scaleEl) scaleEl.textContent = toolIdx === 0 ? 'SCALE · 200 MM WAFER' : 'SCALE · CLEANROOM BAY';
    }

    if (act3) {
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
    act4?.update(now / 1000);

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

    if (tier === 'T3' && composer) {
      composer.render();
    } else {
      renderer.render(scene, camera);
    }

    const fps = governor.tick(now);
    if (debugEl && !debugEl.hidden) {
      debugEl.textContent = `TIER ${tier} | ${fps.toFixed(0)} FPS | FOV ${lastFov.toFixed(1)}° | CH ${activeChapter}`;
    }

    rafId = requestAnimationFrame(loop);
  }

  rafId = requestAnimationFrame(loop);

  return {
    snn,
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      worker.terminate();
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('pointermove', onPointerMove);
      unsubTokens();
      envTex.dispose();
      pmrem.dispose();
      composer?.dispose();
      elecGeo.dispose();
      elecMat.dispose();
      filGeo.dispose();
      filLineMat.dispose();
      eGeo.dispose();
      eMat.dispose();
      act2?.dispose();
      act3?.dispose();
      act4?.dispose();
      renderer.dispose();
    },
  };
}
