import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  EdgesGeometry,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Quaternion,
  Shape,
  SphereGeometry,
  Vector3,
} from 'three';
import type { ThemeTokens } from '../tokens';

export interface Act2DeviceRig {
  group: Group;
  chapterX: [number, number, number, number];
  update: (act2Progress: number, stateFrac: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

function createChamferedPlate(w: number, h: number, d: number, bevel = 0.035): ExtrudeGeometry {
  const hw = w * 0.5 - bevel;
  const hd = d * 0.5 - bevel;
  const shape = new Shape();
  shape.moveTo(-hw, -hd);
  shape.lineTo(hw, -hd);
  shape.lineTo(hw, hd);
  shape.lineTo(-hw, hd);
  shape.closePath();

  const geo = new ExtrudeGeometry(shape, {
    depth: Math.max(0.02, h - bevel * 2),
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
  });
  geo.rotateX(Math.PI / 2);
  geo.center();
  return geo;
}

/**
 * Act II 4-Device Sequence across the wafer:
 *  x = -15 -> HfOx RRAM (starts with NO filament, forms TE -> BE as you scroll)
 *  x = -10 -> FeCAP (HZO ferroelectric dipole array flipping polarization)
 *  x =  -5 -> MoS2 2D FET (hexagonal honeycomb lattice + drifting electrons)
 *  x =   0 -> Ag/SiOx Diffusive Memristor (hands off into 21x7 Neural Crossbar)
 */
export function createAct2DeviceRig(tokens: ThemeTokens): Act2DeviceRig {
  const group = new Group();
  const chapterX: [number, number, number, number] = [-15, -10, -5, 0];
  const geos: BufferGeometry[] = [];
  const mats: Array<MeshStandardMaterial | MeshPhysicalMaterial | LineBasicMaterial> = [];

  const metalMat = new MeshStandardMaterial({
    color: new Color(tokens.surface),
    metalness: 0.84,
    roughness: 0.22,
  });
  const glassMat = new MeshPhysicalMaterial({
    color: new Color(tokens.minor),
    metalness: 0.05,
    roughness: 0.08,
    transparent: true,
    opacity: 0.28,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink), transparent: true, opacity: 0.45 });
  const emissiveMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    emissive: new Color(tokens.acc),
    emissiveIntensity: 1.65,
    roughness: 0.18,
  });
  mats.push(metalMat, glassMat, edgeMat, emissiveMat);

  function makePlate(
    parent: Group,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: MeshStandardMaterial | MeshPhysicalMaterial,
    chamfer = true
  ): Group {
    const holder = new Group();
    holder.position.set(x, y, z);
    const geo = chamfer ? createChamferedPlate(w, h, d) : new BoxGeometry(w, h, d);
    const edges = new EdgesGeometry(geo, 22);
    geos.push(geo, edges);
    holder.add(new Mesh(geo, mat), new LineSegments(edges, edgeMat));
    parent.add(holder);
    return holder;
  }

  const dummy = new Matrix4();
  const quat = new Quaternion();
  const upVec = new Vector3(0, 1, 0);

  // --- 0. x = -15: HfOx RRAM (no filament initially; grows TE -> BE as you scroll) ---
  const rramGroup = new Group();
  rramGroup.position.x = chapterX[0];
  const rramBE = makePlate(rramGroup, 2.1, 0.24, 2.1, 0, -0.46, 0, metalMat);
  makePlate(rramGroup, 2.05, 0.6, 2.05, 0, 0.0, 0, glassMat, false);
  const rramTE = makePlate(rramGroup, 2.1, 0.24, 2.1, 0, 0.46, 0, metalMat);

  const trunkPts = [
    new Vector3(0, 0.34, 0),
    new Vector3(0.07, 0.18, -0.04),
    new Vector3(-0.06, 0.02, 0.05),
    new Vector3(0.04, -0.14, -0.03),
    new Vector3(0, -0.34, 0),
  ];
  const trunkCurve = new CatmullRomCurve3(trunkPts);
  const filSegments = 16;
  const filGeo = new SphereGeometry(0.052, 8, 8);
  geos.push(filGeo);
  const rramFilament = new InstancedMesh(filGeo, emissiveMat, filSegments);
  rramGroup.add(rramFilament);
  group.add(rramGroup);

  // --- 1. x = -10: FeCAP (Ferroelectric HZO Capacitor with flipping 3D dipoles) ---
  const fecapGroup = new Group();
  fecapGroup.position.x = chapterX[1];
  const feBE = makePlate(fecapGroup, 2.2, 0.24, 2.2, 0, -0.46, 0, metalMat);
  makePlate(fecapGroup, 2.15, 0.58, 2.15, 0, 0.0, 0, glassMat, false);
  const feTE = makePlate(fecapGroup, 2.2, 0.24, 2.2, 0, 0.46, 0, metalMat);

  const dipoleGeo = new ConeGeometry(0.055, 0.24, 8);
  geos.push(dipoleGeo);
  const dipoleCount = 16;
  const dipoles = new InstancedMesh(dipoleGeo, emissiveMat, dipoleCount);
  fecapGroup.add(dipoles);
  group.add(fecapGroup);

  // --- 2. x = -5: MoS2 2D FET (hexagonal honeycomb lattice + drifting electrons) ---
  const mosGroup = new Group();
  mosGroup.position.x = chapterX[2];
  makePlate(mosGroup, 2.8, 0.22, 2.0, 0, -0.52, 0, metalMat);
  makePlate(mosGroup, 2.75, 0.32, 1.95, 0, -0.22, 0, glassMat, false);
  makePlate(mosGroup, 0.45, 0.24, 1.8, -1.15, 0.15, 0, metalMat);
  makePlate(mosGroup, 0.45, 0.24, 1.8, 1.15, 0.15, 0, metalMat);
  const mosGate = makePlate(mosGroup, 1.2, 0.22, 1.8, 0, 0.26, 0, metalMat);

  const hexGeo = new CylinderGeometry(0.08, 0.08, 0.04, 6);
  geos.push(hexGeo);
  const hexPositions: Array<[number, number]> = [];
  for (let ix = -5; ix <= 5; ix++) {
    for (let iz = -3; iz <= 3; iz++) {
      hexPositions.push([ix * 0.22 + (iz % 2) * 0.11, iz * 0.22]);
    }
  }
  const hexLattice = new InstancedMesh(hexGeo, emissiveMat, hexPositions.length);
  hexPositions.forEach(([hx, hz], idx) => {
    dummy.makeTranslation(hx, 0.0, hz);
    hexLattice.setMatrixAt(idx, dummy);
  });
  hexLattice.instanceMatrix.needsUpdate = true;
  mosGroup.add(hexLattice);

  const eGeo = new SphereGeometry(0.045, 8, 8);
  geos.push(eGeo);
  const eCount = 24;
  const electrons = new InstancedMesh(eGeo, emissiveMat, eCount);
  mosGroup.add(electrons);
  group.add(mosGroup);

  // --- 3. x = 0: Ag/SiOx Diffusive Memristor (hands off into 21x7 Crossbar) ---
  const diffGroup = new Group();
  diffGroup.position.x = chapterX[3];
  const diffBE = makePlate(diffGroup, 2.1, 0.24, 2.1, 0, -0.46, 0, metalMat);
  makePlate(diffGroup, 2.05, 0.6, 2.05, 0, 0.0, 0, glassMat, false);
  const diffTE = makePlate(diffGroup, 2.1, 0.24, 2.1, 0, 0.46, 0, metalMat);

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

  return {
    group,
    chapterX,
    update(act2Progress: number, stateFrac: number) {
      // Exploded-view subtle lift when active
      const explode0 = Math.sin(Math.min(1, act2Progress * 4) * Math.PI) * 0.16;
      rramTE.position.y = 0.46 + explode0;
      rramBE.position.y = -0.46 - explode0;

      // 0. RRAM filament grows from TE (u=0) -> BE (u=1) as you scroll into Act II
      const growth = Math.min(1, Math.max(0, (act2Progress - 0.03) / 0.18));
      for (let i = 0; i < filSegments; i++) {
        const u = i / (filSegments - 1);
        if (u <= growth) {
          const pt = trunkCurve.getPointAt(u);
          const s = 0.7 + 0.5 * stateFrac;
          dummy.makeScale(s, s, s);
          dummy.setPosition(pt.x, pt.y, pt.z);
        } else {
          dummy.makeScale(0.001, 0.001, 0.001);
          dummy.setPosition(0, -50, 0);
        }
        rramFilament.setMatrixAt(i, dummy);
      }
      rramFilament.instanceMatrix.needsUpdate = true;

      // 1. FeCAP dipoles flip polarization with scrub/scroll
      const feLocal = Math.min(1, Math.max(0, (act2Progress - 0.25) / 0.25));
      feTE.position.y = 0.46 + Math.sin(feLocal * Math.PI) * 0.16;
      feBE.position.y = -0.46 - Math.sin(feLocal * Math.PI) * 0.16;
      const flip = stateFrac > 0.5 ? 0 : Math.PI;
      quat.setFromAxisAngle(new Vector3(1, 0, 0), flip);
      let dIdx = 0;
      for (let ix = -1.5; ix <= 1.5; ix += 1) {
        for (let iz = -1.5; iz <= 1.5; iz += 1) {
          dummy.compose(new Vector3(ix * 0.42, 0, iz * 0.42), quat, new Vector3(1, 1, 1));
          dipoles.setMatrixAt(dIdx++, dummy);
        }
      }
      dipoles.instanceMatrix.needsUpdate = true;

      // 2. MoS2 drifting electrons
      const mosLocal = Math.min(1, Math.max(0, (act2Progress - 0.5) / 0.25));
      mosGate.position.y = 0.26 + Math.sin(mosLocal * Math.PI) * 0.14;
      for (let i = 0; i < eCount; i++) {
        const x = (((i / eCount) * 2.2 + act2Progress * 8) % 2.2) - 1.1;
        const z = Math.sin(i * 3.1) * 0.65;
        dummy.makeTranslation(x, 0.04, z);
        electrons.setMatrixAt(i, dummy);
      }
      electrons.instanceMatrix.needsUpdate = true;

      // 3. Diffusive Ag+ nanoparticles
      const diffLocal = Math.min(1, Math.max(0, (act2Progress - 0.75) / 0.25));
      diffTE.position.y = 0.46 + Math.sin(diffLocal * Math.PI) * 0.14;
      diffBE.position.y = -0.46 - Math.sin(diffLocal * Math.PI) * 0.14;
      for (let i = 0; i < npCount; i++) {
        const s = npSeeds[i];
        const bridge = Math.sin((act2Progress * 5 + s.phase) * Math.PI);
        const y = 0.24 - (0.14 + stateFrac * 0.44) * Math.abs(bridge);
        dummy.makeTranslation(s.x * (1 - stateFrac * 0.4), y, s.z * (1 - stateFrac * 0.4));
        nanoparticles.setMatrixAt(i, dummy);
      }
      nanoparticles.instanceMatrix.needsUpdate = true;

      void upVec;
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
