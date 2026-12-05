import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import {
  createFilamentController,
  upgradeCellMaterials,
  type FilamentController,
} from './filamentGrowth';
import type { ThemeTokens } from '../tokens';

export interface Act2DeviceRig {
  group: THREE.Group;
  chapterX: [number, number, number, number];
  sioxUnitCell: THREE.Object3D;
  update: (act2Progress: number, timeSec: number) => number;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Scroll-synchronized SET / RESET loop:
 *  0.00 -> 0.45: SET (0 -> 1)
 *  0.45 -> 0.55: LRS Hold (1)
 *  0.55 -> 0.90: RESET / Rupture (1 -> 0.05)
 *  0.90 -> 1.00: HRS Hold / Glide (0.05)
 */
export function computeSetResetDrive(localPhase: number): number {
  const t = THREE.MathUtils.clamp(localPhase, 0, 1);
  if (t < 0.45) return t / 0.45;
  if (t < 0.55) return 1.0;
  if (t < 0.90) return 1.0 - ((t - 0.55) / 0.35) * 0.95;
  return 0.05;
}

export async function loadAct2DeviceRig(
  loader: GLTFLoader,
  tokens: ThemeTokens
): Promise<Act2DeviceRig> {
  const group = new THREE.Group();
  const chapterX: [number, number, number, number] = [-15, -10, -5, 0];

  // Shared die chuck beneath all 4 devices
  const chuckGeo = new THREE.BoxGeometry(22.0, 0.26, 6.4);
  const chuckMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.surface),
    metalness: 0.78,
    roughness: 0.28,
  });
  const chuck = new THREE.Mesh(chuckGeo, chuckMat);
  chuck.position.set(-7.5, -0.14, 0);
  group.add(chuck);

  const [hfoxGltf, fefetGltf, aosGltf, sioxGltf] = await Promise.all([
    loader.loadAsync('/models/hfox-rram.glb'),
    loader.loadAsync('/models/fefet-hzo.glb'),
    loader.loadAsync('/models/aos-fet.glb'),
    loader.loadAsync('/models/siox-volatile-rram.glb'),
  ]);

  // 1. HfO2-x Filamentary RRAM (x = -15)
  const hfoxRoot = hfoxGltf.scene;
  upgradeCellMaterials(hfoxRoot);
  hfoxRoot.position.set(chapterX[0], 0, 0);
  const hfoxFilament = createFilamentController(hfoxRoot, { mode: 'filamentary', seed: 1337 });
  group.add(hfoxRoot);

  // 2. FeFET HZO (x = -10) + 25 polarization dipole cones inside Anchor_FE_Cavity_Center
  const fefetRoot = fefetGltf.scene;
  upgradeCellMaterials(fefetRoot);
  fefetRoot.position.set(chapterX[1], 0, 0);
  const feCavity = fefetRoot.getObjectByName('Anchor_FE_Cavity_Center') ?? fefetRoot;
  const dipoleGeo = new THREE.ConeGeometry(0.055, 0.24, 8);
  const dipoleMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.acc),
    emissive: new THREE.Color(tokens.acc),
    emissiveIntensity: 1.4,
  });
  const dipoles = new THREE.InstancedMesh(dipoleGeo, dipoleMat, 25);
  feCavity.add(dipoles);
  group.add(fefetRoot);

  // 3. Back-Gated AOS Transistor (x = -5) + carrier stream Anchor_Source_Edge -> Anchor_Drain_Edge
  const aosRoot = aosGltf.scene;
  upgradeCellMaterials(aosRoot);
  aosRoot.position.set(chapterX[2], 0, 0);
  const srcAnchor = aosRoot.getObjectByName('Anchor_Source_Edge');
  const drnAnchor = aosRoot.getObjectByName('Anchor_Drain_Edge');
  const chAnchor = aosRoot.getObjectByName('Anchor_Channel_Center');
  const srcX = srcAnchor ? srcAnchor.position.x : -0.9;
  const drnX = drnAnchor ? drnAnchor.position.x : 0.9;
  const chY = chAnchor ? chAnchor.position.y : 0.6;

  const carrierGeo = new THREE.SphereGeometry(0.045, 8, 8);
  const carrierMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.acc),
    emissive: new THREE.Color(tokens.acc),
    emissiveIntensity: 1.6,
  });
  const carrierCount = 24;
  const carriers = new THREE.InstancedMesh(carrierGeo, carrierMat, carrierCount);
  aosRoot.add(carriers);
  group.add(aosRoot);

  // 4. SiO2-x Volatile / Diffusive RRAM (x = 0, anchored for Act III)
  const sioxUnitCell = sioxGltf.scene.clone(true);
  const sioxRoot = sioxGltf.scene;
  upgradeCellMaterials(sioxRoot);
  sioxRoot.position.set(chapterX[3], 0, 0);
  const sioxFilament: FilamentController = createFilamentController(sioxRoot, {
    mode: 'diffusive',
    seed: 2026,
  });
  group.add(sioxRoot);

  const dummy = new THREE.Matrix4();
  const quat = new THREE.Quaternion();
  const axisX = new THREE.Vector3(1, 0, 0);

  return {
    group,
    chapterX,
    sioxUnitCell,
    update(act2Progress: number, timeSec: number): number {
      const p = THREE.MathUtils.clamp(act2Progress, 0, 1);
      // Four 0.25 hold-beats across Act II
      const beatIdx = Math.min(3, Math.floor(p * 4));
      const localPhase = (p * 4) - beatIdx;
      const drive = computeSetResetDrive(localPhase);

      // 1. HfOx RRAM SET/RESET filament
      const hfoxDrive = beatIdx === 0 ? drive : 1.0;
      hfoxFilament.update(hfoxDrive, timeSec);

      // 2. FeFET 25 dipoles flip orientation across localPhase
      const feFlip = beatIdx === 1 && localPhase > 0.5 ? Math.PI : 0;
      quat.setFromAxisAngle(axisX, feFlip);
      let idx = 0;
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          dummy.compose(new THREE.Vector3(ix * 0.26, 0, iz * 0.26), quat, new THREE.Vector3(1, 1, 1));
          dipoles.setMatrixAt(idx++, dummy);
        }
      }
      dipoles.instanceMatrix.needsUpdate = true;

      // 3. AOS FET drifting carrier stream
      for (let i = 0; i < carrierCount; i++) {
        const u = (i / carrierCount + timeSec * 0.55) % 1;
        const x = THREE.MathUtils.lerp(srcX, drnX, u);
        const z = Math.sin(i * 3.1) * 0.45;
        dummy.makeTranslation(x, chY, z);
        carriers.setMatrixAt(i, dummy);
      }
      carriers.instanceMatrix.needsUpdate = true;

      // 4. SiOx Diffusive SET/RESET nanoparticles
      const sioxDrive = beatIdx === 3 ? drive : 0.15;
      sioxFilament.update(sioxDrive, timeSec);

      return localPhase;
    },
    setTheme(t: ThemeTokens) {
      chuckMat.color.set(t.surface);
      dipoleMat.color.set(t.acc);
      dipoleMat.emissive.set(t.acc);
      carrierMat.color.set(t.acc);
      carrierMat.emissive.set(t.acc);
    },
    dispose() {
      chuckGeo.dispose();
      chuckMat.dispose();
      dipoleGeo.dispose();
      dipoleMat.dispose();
      carrierGeo.dispose();
      carrierMat.dispose();
      hfoxFilament.dispose();
      sioxFilament.dispose();
    },
  };
}
