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
 * v5 Single Persistent Three.js Canvas (Act 0 -> Act I -> Act II -> Act III -> Act IV):
 * - Act 0: Horizontal left-to-right DBM dendrite inside WebGL + real Promise.all + renderer.compile()
 * - Act I: Electrodes retract; filament settles under MATIS SVG wordmark; scrollY=0 returns cleanly
 * - Act II: 4 .glb devices on shared chuck with SET/RESET oscilloscope sync
 * - Act III: 21x7 SNN crossbar tiled from siox-volatile-rram.glb spelling MATIS
 * - Act IV: 3-tool cleanroom bay (Cascade 4-Probe -> Moorfield nanoPVD -> Moorfield MiniLab 060)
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
    sceneZone,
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

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: tier === 'T3',
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, tier === 'T3' ? 2 : 1.5));

  const scene = new THREE.Scene();
  let tokens = readThemeTokens();
  scene.fog = new THREE.FogExp2(new THREE.Color(tokens.paper).getHex(), 0.0028);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = envTex;

  const camera = new THREE.PerspectiveCamera(28, window.innerWidth / window.innerHeight, 0.1, 2000);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x222630, 0.85);
  const keyLight = new THREE.DirectionalLight(0xffffff, 1.35);
  keyLight.position.set(14, 24, 18);
  scene.add(hemi, keyLight);

  // Lazy-load T3 selective bloom postprocessing dynamically so initial/T2 chunks stay <500 kB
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

  // --- Act 0 / Act I 3D Dendrite + Electrodes (positioned at x = -22, y = 0) ---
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

  // Load Act II 4 .glb devices during Act 0 buffer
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

    // Build Act III 21x7 crossbar directly from siox-volatile-rram.glb
    const c3 = createAct3CrossbarRig(rig.sioxUnitCell, tokens);
    c3.group.scale.setScalar(0.75);
    act3 = c3;
    scene.add(c3.group);

    // Pre-compile shaders during Act 0 to prevent first-scroll stutter
    renderer.compile(scene, camera);
  });

  // Stream Act IV cleanroom .glbs asynchronously after Act I settles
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

  // Spline across Act I (opening) -> Act II (4 .glb devices) -> Act III (21x7 Crossbar) -> Act IV (3 .glb tools)
  const camSpline = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-22.0, 0.25, 6.2), // 0.00: Act I Hero Filament under MATIS
    new THREE.Vector3(-15.5, 2.2, 5.2),  // 0.14: Act II.1 HfOx RRAM
    new THREE.Vector3(-10.5, 2.2, 5.2),  // 0.28: Act II.2 FeFET HZO
    new THREE.Vector3(-5.5, 2.2, 5.2),   // 0.42: Act II.3 AOS FET
    new THREE.Vector3(-0.5, 2.2, 5.2),   // 0.56: Act II.4 SiOx Diffusive
    new THREE.Vector3(0.0, 18.0, 34.0),  // 0.70: Act III 21x7 Crossbar (MATIS)
    new THREE.Vector3(0.0, 34.0, 68.0),  // 0.80: Act IV.1 Cascade 4-Probe Station
    new THREE.Vector3(324, 28.0, 68.0),  // 0.90: Act IV.2 Moorfield nanoPVD-S10A
    new THREE.Vector3(648, 28.0, 68.0),  // 1.00: Act IV.3 Moorfield MiniLab 060 E-Beam
  ]);

  const lookSpline = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-22.0, 0.15, 0),
    new THREE.Vector3(-15.0, 0.8, 0),
    new THREE.Vector3(-10.0, 0.8, 0),
    new THREE.Vector3(-5.0, 0.8, 0),
    new THREE.Vector3(0.0, 0.8, 0),
    new THREE.Vector3(0.0, 0.5, 0),
    new THREE.Vector3(0.0, 2.0, 0),
    new THREE.Vector3(324, 12.0, 0),
    new THREE.Vector3(648, 12.0, 0),
  ]);

  const snn = new CrossbarSNN();
  let snnAccum = 0;
  let activeChapter = -1;
  let activeTool = -1;

  const unsubTokens = onThemeTokensChange((t) => {
    tokens = t;
    scene.fog = new THREE.FogExp2(new THREE.Color(t.paper).getHex(), 0.0028);
    elecMat.color.set(t.surface);
    filLineMat.color.set(t.acc);
    eMat.color.set(t.acc);
    eMat.emissive.set(t.acc);
    act2?.setTheme(t);
    act3?.setTheme(t);
    act4?.setTheme(t);
  });

  // 100% Native scroll across entire document (Hero + Scene Zone)
  let targetProgress = 0;
  let visualProgress = 0;
  function updateScrollTarget() {
    const maxScroll = Math.max(1, sceneZone.offsetTop + sceneZone.offsetHeight - window.innerHeight);
    targetProgress = Math.min(1, Math.max(0, window.scrollY / maxScroll));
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
    composer?.setSize(w, h);
  }
  updateSize();
  window.addEventListener('resize', updateSize);

  const camPos = new THREE.Vector3();
  const lookPos = new THREE.Vector3();
  const dummy = new THREE.Matrix4();
  let lastTime = performance.now();
  let lastFov = 28;

  function loop(now: number) {
    if (disposed) return;

    const dt = Math.min(0.1, (now - lastTime) / 1000);
    lastTime = now;

    visualProgress += (targetProgress - visualProgress) * (1 - Math.exp(-dt * 5.7));
    mouseX += (targetMouseX - mouseX) * (1 - Math.exp(-dt * 4.5));
    mouseY += (targetMouseY - mouseY) * (1 - Math.exp(-dt * 4.5));

    // --- Act 0 Buffer & SET Transition ---
    if (act0Phase === 'forming') {
      const elapsed = now - act0Start;
      const minDone = elapsed >= 2200;
      const prog = Math.min(1, elapsed / 2200) * (allAct0AssetsReady ? 1 : 0.9);
      pctEl.textContent = `${Math.floor(prog * 100)}%`;
      voltageEl.textContent = `V_FORM +${(prog * 2.4).toFixed(2)} V · I_CC 100 µA`;
      if (dbmReady) {
        filGeo.setDrawRange(0, Math.floor(prog * trunkPoints.length));
      }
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

    // Moving electrons along Act I filament
    if (!reduced && trunkPoints.length > 1) {
      for (let i = 0; i < 4; i++) {
        const u = (now * 0.00032 + i * 0.25) % 1;
        const pt = trunkPoints[Math.min(trunkPoints.length - 1, Math.floor(u * trunkPoints.length))];
        dummy.makeTranslation(pt.x, pt.y, pt.z);
        electronMesh.setMatrixAt(i, dummy);
      }
      electronMesh.instanceMatrix.needsUpdate = true;
    }

    // Align openingGroup Y dynamically to heroTitleSlot when at Act I
    const slotRect = heroTitleSlot.getBoundingClientRect();
    const slotNormY = 0.5 - (slotRect.bottom + 14) / Math.max(1, window.innerHeight);
    if (act0Phase === 'done' && visualProgress < 0.08) {
      openingGroup.position.y = slotNormY * 3.2;
    }

    const p = visualProgress;

    // Act II: 0.10 -> 0.58 across 4 devices
    if (act2 && p >= 0.08 && p <= 0.62) {
      const pAct2 = THREE.MathUtils.clamp((p - 0.10) / 0.48, 0, 1);
      const chIdx = Math.min(3, Math.floor(pAct2 * 4));
      if (chIdx !== activeChapter) {
        activeChapter = chIdx;
        window.dispatchEvent(new CustomEvent('matis:chapter-change', { detail: { index: chIdx } }));
      }
      const localPhase = act2.update(pAct2, now / 1000);
      window.dispatchEvent(new CustomEvent('matis:scope-phase', { detail: { phase: localPhase } }));
    }

    // Act III: 21x7 SNN Crossbar
    if (act3) {
      snnAccum += dt;
      if (snnAccum >= 0.025) {
        snnAccum = 0;
        snn.step();
        if (p >= 0.55 && p <= 0.80) {
          window.dispatchEvent(new CustomEvent('matis:snn-tick', { detail: { snn } }));
        }
      }
      act3.update(snn, tokens, now / 1000);
    }

    // Act IV: 3-tool cleanroom bay
    if (act4) {
      act4.update(now / 1000);
      if (p >= 0.76) {
        const pAct4 = THREE.MathUtils.clamp((p - 0.76) / 0.24, 0, 1);
        const toolIdx = Math.min(2, Math.floor(pAct4 * 3));
        if (toolIdx !== activeTool) {
          activeTool = toolIdx;
          window.dispatchEvent(new CustomEvent('matis:act4-tool', { detail: { index: toolIdx } }));
        }
      }
    }

    // Macro-to-Wide FOV shift (28 deg -> 42 deg)
    const nextFov = 28 + smoothstep(0.55, 0.82, p) * 14;
    if (Math.abs(nextFov - lastFov) > 0.05) {
      lastFov = nextFov;
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    camSpline.getPointAt(p, camPos);
    lookSpline.getPointAt(p, lookPos);

    const parallaxScale = 0.35 + smoothstep(0.55, 1, p) * 3.5;
    camera.position.set(
      camPos.x + mouseX * 0.4 * parallaxScale,
      camPos.y - mouseY * 0.22 * parallaxScale,
      camPos.z
    );
    camera.lookAt(lookPos);

    if (scaleEl) {
      if (p < 0.10) scaleEl.textContent = 'SCALE · ELECTROFORMING';
      else if (p < 0.58) scaleEl.textContent = 'SCALE · 50 NM';
      else if (p < 0.76) scaleEl.textContent = 'SCALE · 5 µM (21×7 SNN)';
      else if (p < 0.86) scaleEl.textContent = 'SCALE · 200 MM WAFER';
      else scaleEl.textContent = 'SCALE · CLEANROOM BAY';
    }

    if (tier === 'T3' && composer) {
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

  rafId = requestAnimationFrame(loop);

  return {
    snn,
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      worker.terminate();
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('scroll', updateScrollTarget);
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
