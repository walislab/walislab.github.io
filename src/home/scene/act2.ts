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
 *  x = -15 -> HfOx RRAM cross-point (starts with NO filament, grows TE -> BE as you scroll)
 *  x = -10 -> FeCAP circular/octagonal mesa (25 3D dipole arrows flipping polarization)
 *  x =  -5 -> MoS2 2D FET (two-tone hexagonal lattice + drifting electrons)
 *  x =   0 -> Ag/SiOx Diffusive Memristor cross-point (hands off into 21x7 Neural Crossbar)
 */
export function createAct2DeviceRig(tokens: ThemeTokens): Act2DeviceRig {
  const group = new Group();
  const chapterX: [number, number, number, number] = [-15, -10, -5, 0];
  const geos: BufferGeometry[] = [];
  const mats: Array<MeshStandardMaterial | MeshPhysicalMaterial | LineBasicMaterial> = [];

  const metalMat = new MeshStandardMaterial({
    color: new Color(tokens.surface),
    metalness: 0.85,
    roughness: 0.2,
  });
  const altMetalMat = new MeshStandardMaterial({
    color: new Color(tokens.mute),
    metalness: 0.8,
    roughness: 0.25,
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
  mats.push(metalMat, altMetalMat, glassMat, edgeMat, emissiveMat);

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

  // Shared wafer/chuck die platform beneath all 4 devices so they visibly sit on one chuck
  const chuckGeo = new BoxGeometry(22.0, 0.28, 6.5);
  const chuckEdges = new EdgesGeometry(chuckGeo);
  geos.push(chuckGeo, chuckEdges);
  const chuckMesh = new Mesh(chuckGeo, altMetalMat);
  chuckMesh.position.set(-7.5, -0.78, 0);
  const chuckLines = new LineSegments(chuckEdges, edgeMat);
  chuckLines.position.set(-7.5, -0.78, 0);
  group.add(chuckMesh, chuckLines);

  // --- 0. x = -15: HfOx RRAM Cross-Point (no filament initially; grows TE -> BE as you scroll) ---
  const rramGroup = new Group();
  rramGroup.position.x = chapterX[0];
  const rramBE = makePlate(rramGroup, 2.8, 0.22, 1.1, 0, -0.48, 0, altMetalMat); // Bitline BE
  makePlate(rramGroup, 1.8, 0.62, 1.8, 0, 0.0, 0, glassMat, false); // HfOx dielectric
  const rramTE = makePlate(rramGroup, 1.1, 0.22, 2.8, 0, 0.48, 0, metalMat); // Orthogonal Wordline TE

  const trunkPts = [
    new Vector3(0, 0.34, 0),
    new Vector3(0.08, 0.18, -0.05),
    new Vector3(-0.07, 0.02, 0.06),
    new Vector3(0.05, -0.14, -0.04),
    new Vector3(0, -0.34, 0),
  ];
  const trunkCurve = new CatmullRomCurve3(trunkPts);
  const filSegments = 18;
  const filGeo = new SphereGeometry(0.052, 8, 8);
  geos.push(filGeo);
  const rramFilament = new InstancedMesh(filGeo, emissiveMat, filSegments);
  rramGroup.add(rramFilament);
  group.add(rramGroup);

  // --- 1. x = -10: FeCAP Circular/Octagonal Mesa (25 3D dipole arrows flipping polarization) ---
  const fecapGroup = new Group();
  fecapGroup.position.x = chapterX[1];
  const mesaGeo = new CylinderGeometry(1.25, 1.35, 0.22, 16);
  const mesaEdges = new EdgesGeometry(mesaGeo, 22);
  const hzoGeo = new CylinderGeometry(1.18, 1.18, 0.56, 16);
  const hzoEdges = new EdgesGeometry(hzoGeo, 22);
  geos.push(mesaGeo, mesaEdges, hzoGeo, hzoEdges);

  const feBE = new Group();
  feBE.position.y = -0.46;
  feBE.add(new Mesh(mesaGeo, altMetalMat), new LineSegments(mesaEdges, edgeMat));
  const feHZO = new Group();
  feHZO.add(new Mesh(hzoGeo, glassMat), new LineSegments(hzoEdges, edgeMat));
  const feTE = new Group();
  feTE.position.y = 0.46;
  feTE.add(new Mesh(mesaGeo, metalMat), new LineSegments(mesaEdges, edgeMat));
  fecapGroup.add(feBE, feHZO, feTE);

  const dipoleGeo = new ConeGeometry(0.055, 0.26, 8);
  geos.push(dipoleGeo);
  const dipoleCount = 25;
  const dipoles = new InstancedMesh(dipoleGeo, emissiveMat, dipoleCount);
  fecapGroup.add(dipoles);
  group.add(fecapGroup);

  // --- 2. x = -5: MoS2 2D FET (two-tone hexagonal lattice + drifting electrons) ---
  const mosGroup = new Group();
  mosGroup.position.x = chapterX[2];
  makePlate(mosGroup, 2.8, 0.22, 2.0, 0, -0.52, 0, altMetalMat);
  makePlate(mosGroup, 2.75, 0.32, 1.95, 0, -0.22, 0, glassMat, false);
  makePlate(mosGroup, 0.45, 0.24, 1.8, -1.15, 0.15, 0, metalMat);
  makePlate(mosGroup, 0.45, 0.24, 1.8, 1.15, 0.15, 0, metalMat);
  const mosGate = makePlate(mosGroup, 1.2, 0.22, 1.8, 0, 0.28, 0, metalMat);

  const moGeo = new SphereGeometry(0.048, 8, 8);
  const sGeo = new SphereGeometry(0.032, 8, 8);
  geos.push(moGeo, sGeo);
  const hexPositions: Array<[number, number]> = [];
  for (let ix = -5; ix <= 5; ix++) {
    for (let iz = -3; iz <= 3; iz++) {
      hexPositions.push([ix * 0.22 + (iz % 2) * 0.11, iz * 0.21]);
    }
  }
  const moAtoms = new InstancedMesh(moGeo, emissiveMat, hexPositions.length);
  const sAtoms = new InstancedMesh(sGeo, altMetalMat, hexPositions.length);
  hexPositions.forEach(([hx, hz], idx) => {
    dummy.makeTranslation(hx, 0.0, hz);
    moAtoms.setMatrixAt(idx, dummy);
    dummy.makeTranslation(hx + 0.07, 0.05, hz + 0.05);
    sAtoms.setMatrixAt(idx, dummy);
  });
  moAtoms.instanceMatrix.needsUpdate = true;
  sAtoms.instanceMatrix.needsUpdate = true;
  mosGroup.add(moAtoms, sAtoms);

  const eGeo = new SphereGeometry(0.045, 8, 8);
  geos.push(eGeo);
  const eCount = 24;
  const electrons = new InstancedMesh(eGeo, emissiveMat, eCount);
  mosGroup.add(electrons);
  group.add(mosGroup);

  // --- 3. x = 0: Ag/SiOx Diffusive Memristor Cross-Point (hands off into 21x7 Crossbar) ---
  const diffGroup = new Group();
  diffGroup.position.x = chapterX[3];
  const diffBE = makePlate(diffGroup, 2.8, 0.22, 1.1, 0, -0.48, 0, altMetalMat);
  makePlate(diffGroup, 1.8, 0.62, 1.8, 0, 0.0, 0, glassMat, false);
  const diffTE = makePlate(diffGroup, 1.1, 0.22, 2.8, 0, 0.48, 0, metalMat);

  const npCount = 30;
  const npGeo = new SphereGeometry(0.055, 10, 10);
  geos.push(npGeo);
  const nanoparticles = new InstancedMesh(npGeo, emissiveMat, npCount);
  const npSeeds = Array.from({ length: npCount }, (_, i) => ({
    x: Math.sin(i * 7.3) * 0.45,
    z: Math.cos(i * 4.1) * 0.45,
    phase: i / npCount,
  }));
  diffGroup.add(nanoparticles);
  group.add(diffGroup);

  return {
    group,
    chapterX,
    update(act2Progress: number, stateFrac: number) {
      const explode0 = Math.sin(Math.min(1, act2Progress * 4) * Math.PI) * 0.16;
      rramTE.position.y = 0.48 + explode0;
      rramBE.position.y = -0.48 - explode0;

      // 0. RRAM filament grows TE -> BE as you scroll into Act II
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

      // 1. FeCAP 25 dipoles flip polarization
      const feLocal = Math.min(1, Math.max(0, (act2Progress - 0.25) / 0.25));
      feTE.position.y = 0.46 + Math.sin(feLocal * Math.PI) * 0.16;
      feBE.position.y = -0.46 - Math.sin(feLocal * Math.PI) * 0.16;
      const flip = stateFrac > 0.5 ? 0 : Math.PI;
      quat.setFromAxisAngle(new Vector3(1, 0, 0), flip);
      let dIdx = 0;
      for (let ix = -2; ix <= 2; ix++) {
        for (let iz = -2; iz <= 2; iz++) {
          dummy.compose(new Vector3(ix * 0.34, 0, iz * 0.34), quat, new Vector3(1, 1, 1));
          dipoles.setMatrixAt(dIdx++, dummy);
        }
      }
      dipoles.instanceMatrix.needsUpdate = true;

      // 2. MoS2 drifting electrons
      const mosLocal = Math.min(1, Math.max(0, (act2Progress - 0.5) / 0.25));
      mosGate.position.y = 0.28 + Math.sin(mosLocal * Math.PI) * 0.14;
      for (let i = 0; i < eCount; i++) {
        const x = (((i / eCount) * 2.2 + act2Progress * 8) % 2.2) - 1.1;
        const z = Math.sin(i * 3.1) * 0.65;
        dummy.makeTranslation(x, 0.04, z);
        electrons.setMatrixAt(i, dummy);
      }
      electrons.instanceMatrix.needsUpdate = true;

      // 3. Diffusive Ag+ nanoparticles
      const diffLocal = Math.min(1, Math.max(0, (act2Progress - 0.75) / 0.25));
      diffTE.position.y = 0.48 + Math.sin(diffLocal * Math.PI) * 0.14;
      diffBE.position.y = -0.48 - Math.sin(diffLocal * Math.PI) * 0.14;
      for (let i = 0; i < npCount; i++) {
        const s = npSeeds[i];
        const bridge = Math.sin((act2Progress * 5 + s.phase) * Math.PI);
        const y = 0.24 - (0.14 + stateFrac * 0.44) * Math.abs(bridge);
        dummy.makeTranslation(s.x * (1 - stateFrac * 0.4), y, s.z * (1 - stateFrac * 0.4));
        nanoparticles.setMatrixAt(i, dummy);
      }
      nanoparticles.instanceMatrix.needsUpdate = true;
    },
    setTheme(t: ThemeTokens) {
      metalMat.color.set(t.surface);
      altMetalMat.color.set(t.mute);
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
