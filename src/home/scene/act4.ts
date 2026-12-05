import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { upgradeCellMaterials } from './filamentGrowth';
import type { ThemeTokens } from '../tokens';

export interface Act4BenchRig {
  group: THREE.Group;
  toolX: [number, number, number];
  crossbarLandingOffset: THREE.Vector3;
  update: (timeSec: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act IV: 3-Tool Cleanroom Bay (.glb assets, CVD removed per v5 Section 1.4):
 *  x =  0 -> Cascade MicroChamber 4-Probe Station (probe-station-4p.glb)
 *  x = 18 -> Moorfield nanoPVD-S10A Sputterer (moorfield-nanopvd-sputter.glb + Ar+ plasma torus)
 *  x = 36 -> Moorfield MiniLab 060 E-Beam Evaporator (moorfield-ebeam.glb + 270 deg e-beam arc + plume)
 */
export async function loadAct4BenchRig(
  loader: GLTFLoader,
  tokens: ThemeTokens
): Promise<Act4BenchRig> {
  const group = new THREE.Group();
  const toolX: [number, number, number] = [0, 18, 36];
  const geos: THREE.BufferGeometry[] = [];
  const mats: THREE.Material[] = [];

  const [probeGltf, sputterGltf, ebeamGltf] = await Promise.all([
    loader.loadAsync('/models/probe-station-4p.glb'),
    loader.loadAsync('/models/moorfield-nanopvd-sputter.glb'),
    loader.loadAsync('/models/moorfield-ebeam.glb'),
  ]);

  const fxMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.acc),
    emissive: new THREE.Color(tokens.acc),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });
  const plumeMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(tokens.acc),
    emissive: new THREE.Color(tokens.acc),
    emissiveIntensity: 0.65,
    transparent: true,
    opacity: 0.24,
    depthWrite: false,
  });
  mats.push(fxMat, plumeMat);

  // 1. Cascade 4-Probe Station (aligned so Anchor_Crossbar_Landing sits at (0,0,0))
  const probeRoot = probeGltf.scene;
  upgradeCellMaterials(probeRoot);
  const landing = probeRoot.getObjectByName('Anchor_Crossbar_Landing');
  const landingPos = new THREE.Vector3();
  if (landing) {
    landing.getWorldPosition(landingPos);
    probeRoot.position.set(-landingPos.x, -landingPos.y, -landingPos.z);
  }
  group.add(probeRoot);

  // 2. Moorfield nanoPVD-S10A Sputterer (x = 18) + Ar+ plasma torus at Anchor_Plasma_Core
  const sputterRoot = sputterGltf.scene;
  upgradeCellMaterials(sputterRoot);
  sputterRoot.position.set(toolX[1], 0, 0);
  const plasmaAnchor = sputterRoot.getObjectByName('Anchor_Plasma_Core');
  const plasmaGeo = new THREE.TorusGeometry(0.45, 0.06, 12, 32);
  geos.push(plasmaGeo);
  const plasmaRing = new THREE.Mesh(plasmaGeo, fxMat);
  plasmaRing.rotation.x = Math.PI / 2;
  if (plasmaAnchor) {
    plasmaAnchor.add(plasmaRing);
  } else {
    plasmaRing.position.set(0, 1.4, 0);
    sputterRoot.add(plasmaRing);
  }
  group.add(sputterRoot);

  // 3. Moorfield MiniLab 060 E-Beam Evaporator (x = 36) + 270 deg arc & vapor plume
  const ebeamRoot = ebeamGltf.scene;
  upgradeCellMaterials(ebeamRoot);
  ebeamRoot.position.set(toolX[2], 0, 0);
  const ebOrig = ebeamRoot.getObjectByName('Anchor_EBeam_Origin');
  const ebStage = ebeamRoot.getObjectByName('Anchor_Substrate_Stage');
  const p0 = ebOrig ? ebOrig.position.clone() : new THREE.Vector3(-0.35, 0.7, 0);
  const p1 = ebStage ? ebStage.position.clone() : new THREE.Vector3(0, 1.75, 0);

  const arcCurve = new THREE.CatmullRomCurve3([
    p0.clone().add(new THREE.Vector3(-0.35, -0.15, 0)),
    p0.clone().add(new THREE.Vector3(-0.2, 0.22, 0)),
    p0.clone(),
  ]);
  const arcGeo = new THREE.TubeGeometry(arcCurve, 20, 0.035, 8, false);
  const plumeH = Math.max(0.4, p1.y - p0.y);
  const plumeGeo = new THREE.ConeGeometry(0.55, plumeH, 24, 1, true);
  geos.push(arcGeo, plumeGeo);

  const arcMesh = new THREE.Mesh(arcGeo, fxMat);
  const plumeMesh = new THREE.Mesh(plumeGeo, plumeMat);
  plumeMesh.rotation.x = Math.PI;
  plumeMesh.position.set(p0.x, p0.y + plumeH * 0.5, p0.z);
  ebeamRoot.add(arcMesh, plumeMesh);
  group.add(ebeamRoot);

  return {
    group,
    toolX,
    crossbarLandingOffset: landingPos,
    update(timeSec: number) {
      plasmaRing.scale.setScalar(0.92 + 0.1 * Math.sin(timeSec * 6.5));
      plumeMesh.scale.set(
        0.95 + 0.05 * Math.sin(timeSec * 4.2),
        1,
        0.95 + 0.05 * Math.cos(timeSec * 4.2)
      );
    },
    setTheme(t: ThemeTokens) {
      fxMat.color.set(t.acc);
      fxMat.emissive.set(t.acc);
      plumeMat.color.set(t.acc);
      plumeMat.emissive.set(t.acc);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
