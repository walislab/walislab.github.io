import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  EdgesGeometry,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import type { ThemeTokens } from '../tokens';

export interface Act2DeviceRig {
  group: Group;
  chapterX: [number, number, number];
  update: (localProgress: number, stateFrac: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act II Multi-Chapter PBR + CAD Device Stacks laid out continuously along X:
 *  x = -10 -> 2D MoS2 / HfO2 FET (metallic contacts + translucent oxide + drifting electron spheres)
 *  x =  -5 -> Ag / SiOx / Pt Diffusive Memristor (translucent SiOx + migrating Ag+ spheres)
 *  x =   0 -> TiN / HfOx / Pt Filamentary RRAM (multi-branch 3D dendritic TubeGeometry tree + glowing oxygen-vacancy spheres)
 */
export function createAct2DeviceRig(tokens: ThemeTokens): Act2DeviceRig {
  const group = new Group();
  const chapterX: [number, number, number] = [-10, -5, 0];
  const geos: BufferGeometry[] = [];
  const mats: Array<MeshStandardMaterial | LineBasicMaterial> = [];

  const metalMat = new MeshStandardMaterial({
    color: new Color(tokens.surface),
    metalness: 0.72,
    roughness: 0.28,
  });
  const glassMat = new MeshStandardMaterial({
    color: new Color(tokens.minor),
    metalness: 0.05,
    roughness: 0.12,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
  });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink) });
  const emissiveMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    emissive: new Color(tokens.acc),
    emissiveIntensity: 1.35,
    roughness: 0.2,
  });
  mats.push(metalMat, glassMat, edgeMat, emissiveMat);

  function addCadBox(
    parent: Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: MeshStandardMaterial
  ) {
    const geo = new BoxGeometry(w, h, d);
    const edges = new EdgesGeometry(geo);
    geos.push(geo, edges);
    const mesh = new Mesh(geo, mat);
    mesh.position.set(x, y, z);
    const lines = new LineSegments(edges, edgeMat);
    lines.position.set(x, y, z);
    parent.add(mesh, lines);
  }

  const dummy = new Matrix4();

  // --- Chapter 0 (x = -10): 2D MoS2 / HfO2 Dual-Gate FET ---
  const fetGroup = new Group();
  fetGroup.position.x = chapterX[0];
  addCadBox(fetGroup, 2.8, 0.22, 2.0, 0, -0.52, 0, metalMat); // p++ Si back gate
  addCadBox(fetGroup, 2.8, 0.34, 2.0, 0, -0.22, 0, glassMat); // HfO2 gate oxide
  addCadBox(fetGroup, 2.8, 0.06, 1.8, 0, 0.0, 0, emissiveMat); // 2D MoS2 channel
  addCadBox(fetGroup, 0.45, 0.24, 1.8, -1.15, 0.15, 0, metalMat); // Source
  addCadBox(fetGroup, 0.45, 0.24, 1.8, 1.15, 0.15, 0, metalMat); // Drain
  addCadBox(fetGroup, 1.2, 0.22, 1.8, 0, 0.24, 0, metalMat); // Top gate

  const eGeo = new SphereGeometry(0.045, 8, 8);
  geos.push(eGeo);
  const eCount = 32;
  const electrons = new InstancedMesh(eGeo, emissiveMat, eCount);
  const eSeeds = Array.from({ length: eCount }, (_, i) => ({
    x: -1.1 + (i / eCount) * 2.2,
    z: Math.sin(i * 5.7) * 0.72,
  }));
  fetGroup.add(electrons);
  group.add(fetGroup);

  // --- Chapter 1 (x = -5): Ag / SiOx / Pt Diffusive Memristor ---
  const diffGroup = new Group();
  diffGroup.position.x = chapterX[1];
  addCadBox(diffGroup, 2.2, 0.24, 2.2, 0, -0.48, 0, metalMat);
  addCadBox(diffGroup, 2.2, 0.62, 2.2, 0, 0.0, 0, glassMat);
  addCadBox(diffGroup, 2.2, 0.24, 2.2, 0, 0.48, 0, metalMat);

  const npCount = 28;
  const npGeo = new SphereGeometry(0.055, 10, 10);
  geos.push(npGeo);
  const nanoparticles = new InstancedMesh(npGeo, emissiveMat, npCount);
  const npSeeds = Array.from({ length: npCount }, (_, i) => ({
    x: Math.sin(i * 7.3) * 0.48,
    z: Math.cos(i * 4.1) * 0.48,
    phase: i / npCount,
  }));
  diffGroup.add(nanoparticles);
  group.add(diffGroup);

  // --- Chapter 2 (x = 0): TiN / HfOx / Pt Filamentary RRAM (dendritic TubeGeometry tree + oxygen vacancies) ---
  const rramGroup = new Group();
  rramGroup.position.x = chapterX[2];
  addCadBox(rramGroup, 2.1, 0.24, 2.1, 0, -0.46, 0, metalMat);
  addCadBox(rramGroup, 2.1, 0.6, 2.1, 0, 0.0, 0, glassMat);
  addCadBox(rramGroup, 2.1, 0.24, 2.1, 0, 0.46, 0, metalMat);

  // Multi-branch 3D dendritic filament tree
  const dendriteGroup = new Group();
  const trunkPts = [
    new Vector3(0, 0.32, 0),
    new Vector3(0.06, 0.18, -0.04),
    new Vector3(-0.05, 0.04, 0.05),
    new Vector3(0.04, -0.12, -0.03),
    new Vector3(0, -0.32, 0),
  ];
  const trunkCurve = new CatmullRomCurve3(trunkPts);
  const trunkGeo = new TubeGeometry(trunkCurve, 24, 0.055, 8, false);
  geos.push(trunkGeo);
  dendriteGroup.add(new Mesh(trunkGeo, emissiveMat));

  const branchDefs = [
    [new Vector3(0.04, 0.18, -0.04), new Vector3(0.28, 0.08, 0.14), new Vector3(0.42, -0.02, 0.22)],
    [new Vector3(-0.03, 0.08, 0.02), new Vector3(-0.26, -0.02, -0.16), new Vector3(-0.38, -0.12, -0.24)],
    [new Vector3(0.02, -0.04, 0.03), new Vector3(0.22, -0.16, -0.18), new Vector3(0.32, -0.24, -0.26)],
    [new Vector3(-0.02, 0.14, 0.01), new Vector3(-0.22, 0.05, 0.2), new Vector3(-0.34, -0.04, 0.28)],
    [new Vector3(0.03, -0.12, -0.02), new Vector3(0.18, -0.22, 0.16)],
  ];
  for (const pts of branchDefs) {
    const curve = new CatmullRomCurve3(pts);
    const bGeo = new TubeGeometry(curve, 12, 0.028, 6, false);
    geos.push(bGeo);
    dendriteGroup.add(new Mesh(bGeo, emissiveMat));
  }
  rramGroup.add(dendriteGroup);

  // Glowing oxygen-vacancy spheres pulsing along the filament
  const vacCount = 22;
  const vacGeo = new SphereGeometry(0.038, 8, 8);
  geos.push(vacGeo);
  const vacancies = new InstancedMesh(vacGeo, emissiveMat, vacCount);
  rramGroup.add(vacancies);
  group.add(rramGroup);

  return {
    group,
    chapterX,
    update(localProgress: number, stateFrac: number) {
      // 2D FET electrons
      const speed = 0.4 + stateFrac * 1.2;
      for (let i = 0; i < eCount; i++) {
        const s = eSeeds[i];
        const x = ((s.x + localProgress * 6 * speed + 1.1) % 2.2) - 1.1;
        dummy.makeTranslation(x, 0.03, s.z);
        electrons.setMatrixAt(i, dummy);
      }
      electrons.instanceMatrix.needsUpdate = true;

      // Diffusive Ag+ nanoparticles
      for (let i = 0; i < npCount; i++) {
        const s = npSeeds[i];
        const bridge = Math.sin((localProgress * 3 + s.phase) * Math.PI);
        const y = 0.25 - (0.14 + stateFrac * 0.46) * Math.abs(bridge);
        dummy.makeTranslation(s.x * (1 - stateFrac * 0.5), y, s.z * (1 - stateFrac * 0.5));
        nanoparticles.setMatrixAt(i, dummy);
      }
      nanoparticles.instanceMatrix.needsUpdate = true;

      // RRAM dendritic filament modulation + pulsing oxygen vacancies
      const fScale = 0.55 + stateFrac * 0.7;
      dendriteGroup.scale.set(fScale, 1, fScale);
      for (let i = 0; i < vacCount; i++) {
        const u = (i / vacCount + localProgress * 1.8) % 1;
        const pt = trunkCurve.getPointAt(u);
        const pulse = 0.8 + 0.4 * Math.sin(localProgress * 18 + i);
        dummy.makeScale(pulse, pulse, pulse);
        dummy.setPosition(
          pt.x * fScale + Math.sin(i * 2.1) * 0.06,
          pt.y,
          pt.z * fScale + Math.cos(i * 1.7) * 0.06
        );
        vacancies.setMatrixAt(i, dummy);
      }
      vacancies.instanceMatrix.needsUpdate = true;
    },
    setTheme(t: ThemeTokens) {
      metalMat.color.set(t.surface);
      glassMat.color.set(t.minor);
      edgeMat.color.set(t.ink);
      emissiveMat.color.set(t.acc);
      emissiveMat.emissive.set(t.acc);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
