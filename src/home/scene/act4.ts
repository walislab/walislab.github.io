import {
  BoxGeometry,
  BufferGeometry,
  CatmullRomCurve3,
  Color,
  ConeGeometry,
  CylinderGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  SphereGeometry,
  TorusGeometry,
  TubeGeometry,
  Vector3,
} from 'three';
import type { ThemeTokens } from '../tokens';

export interface Act4BenchRig {
  group: Group;
  toolX: [number, number, number, number];
  update: (act4Progress: number, timeSec: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act IV Bench & Cleanroom Tools (in Act IV local coords, scaled by 7.5 in world):
 *  x =  0 -> 4-Probe Station on iridescent 100mm Silicon Wafer
 *  x = 24 -> Moorfield Sputtering System (cutaway bell jar + glowing Ar+ plasma ring + sputter flux)
 *  x = 48 -> Moorfield E-Beam Evaporator (cutaway chamber + 270 deg e-beam arc + vapor cone + dome)
 *  x = 72 -> CVD 3-Zone Tube Furnace (quartz process tube + glowing heater coils + precursor gas flow)
 */
export function createAct4BenchRig(tokens: ThemeTokens): Act4BenchRig {
  const group = new Group();
  const toolX: [number, number, number, number] = [0, 24, 48, 72];
  const geos: BufferGeometry[] = [];
  const mats: Array<MeshStandardMaterial | MeshPhysicalMaterial | LineBasicMaterial> = [];

  const siliconMat = new MeshStandardMaterial({
    color: new Color(tokens.surface),
    metalness: 0.78,
    roughness: 0.2,
  });
  const waferMat = new MeshPhysicalMaterial({
    color: new Color(tokens.minor),
    metalness: 0.85,
    roughness: 0.14,
    iridescence: 1.0,
    iridescenceIOR: 1.85,
    clearcoat: 0.8,
  });
  const glassMat = new MeshPhysicalMaterial({
    color: new Color(tokens.minor),
    metalness: 0.05,
    roughness: 0.08,
    transparent: true,
    opacity: 0.24,
    clearcoat: 1.0,
    depthWrite: false,
  });
  const goldMat = new MeshStandardMaterial({
    color: new Color('#D4AF37'),
    metalness: 0.92,
    roughness: 0.18,
  });
  const accEmissiveMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    emissive: new Color(tokens.acc),
    emissiveIntensity: 1.5,
    roughness: 0.2,
  });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink), transparent: true, opacity: 0.5 });
  mats.push(siliconMat, waferMat, glassMat, goldMat, accEmissiveMat, edgeMat);

  // =========================================================================
  // 0. x = 0: 4-Probe Station + Iridescent Wafer
  // =========================================================================
  const probeStation = new Group();
  probeStation.position.x = toolX[0];

  const dieGeo = new BoxGeometry(3.2, 0.25, 3.2);
  const dieEdges = new EdgesGeometry(dieGeo);
  const pkgGeo = new BoxGeometry(5.2, 0.18, 5.2);
  const pkgEdges = new EdgesGeometry(pkgGeo);
  const waferGeo = new CylinderGeometry(8.5, 8.5, 0.22, 64);
  const waferEdges = new EdgesGeometry(waferGeo);
  geos.push(dieGeo, dieEdges, pkgGeo, pkgEdges, waferGeo, waferEdges);

  probeStation.add(new Mesh(dieGeo, siliconMat), new LineSegments(dieEdges, edgeMat));
  const pkgMesh = new Mesh(pkgGeo, siliconMat);
  pkgMesh.position.y = -0.2;
  const pkgLines = new LineSegments(pkgEdges, edgeMat);
  pkgLines.position.y = -0.2;
  probeStation.add(pkgMesh, pkgLines);

  const waferMesh = new Mesh(waferGeo, waferMat);
  waferMesh.position.y = -0.46;
  const waferLines = new LineSegments(waferEdges, edgeMat);
  waferLines.position.y = -0.46;
  probeStation.add(waferMesh, waferLines);

  const gridPts: number[] = [];
  const R = 8.2;
  for (let i = -7; i <= 7; i += 1.4) {
    const chord = Math.sqrt(Math.max(0, R * R - i * i));
    gridPts.push(-chord, -0.34, i, chord, -0.34, i);
    gridPts.push(i, -0.34, -chord, i, -0.34, chord);
  }
  const gridGeo = new BufferGeometry();
  gridGeo.setAttribute('position', new Float32BufferAttribute(gridPts, 3));
  geos.push(gridGeo);
  probeStation.add(new LineSegments(gridGeo, edgeMat));

  for (let i = -2; i <= 2; i++) {
    const off = i * 0.55;
    for (const sign of [-1, 1]) {
      const c = new QuadraticBezierCurve3(
        new Vector3(off, 0.14, sign * 1.4),
        new Vector3(off * 1.25, 0.55, sign * 1.9),
        new Vector3(off * 1.4, -0.1, sign * 2.35)
      );
      const bGeo = new TubeGeometry(c, 10, 0.024, 6, false);
      geos.push(bGeo);
      probeStation.add(new Mesh(bGeo, goldMat));
    }
  }

  const needlesGroup = new Group();
  const armGeo = new CylinderGeometry(0.05, 0.08, 5.8, 10);
  const tipGeo = new ConeGeometry(0.05, 0.7, 10);
  geos.push(armGeo, tipGeo);
  for (const ang of [0.25, Math.PI - 0.25, Math.PI + 0.25, -0.25]) {
    const holder = new Group();
    holder.rotation.y = ang;
    const arm = new Mesh(armGeo, siliconMat);
    arm.position.set(3.8, 1.45, 0);
    arm.rotation.z = Math.PI * 0.42;
    const tip = new Mesh(tipGeo, accEmissiveMat);
    tip.position.set(1.05, 0.35, 0);
    tip.rotation.z = Math.PI * 0.85;
    holder.add(arm, tip);
    needlesGroup.add(holder);
  }
  probeStation.add(needlesGroup);
  group.add(probeStation);

  // =========================================================================
  // 1. x = 24: Moorfield Sputtering System (Cutaway Chamber + Ar+ Plasma Ring)
  // =========================================================================
  const sputterGroup = new Group();
  sputterGroup.position.x = toolX[1];

  const baseGeo = new CylinderGeometry(6.2, 6.5, 1.2, 32);
  const jarGeo = new CylinderGeometry(5.6, 5.6, 8.0, 32, 1, true);
  const jarEdges = new EdgesGeometry(jarGeo);
  const chuckGeo = new CylinderGeometry(3.4, 3.4, 0.4, 32);
  const targetGeo = new CylinderGeometry(2.2, 2.2, 0.4, 32);
  const plasmaGeo = new TorusGeometry(1.8, 0.22, 12, 36);
  geos.push(baseGeo, jarGeo, jarEdges, chuckGeo, targetGeo, plasmaGeo);

  const sBase = new Mesh(baseGeo, siliconMat);
  sBase.position.y = -3.4;
  const sJar = new Mesh(jarGeo, glassMat);
  sJar.position.y = 1.2;
  const sJarLines = new LineSegments(jarEdges, edgeMat);
  sJarLines.position.y = 1.2;

  const sChuck = new Mesh(chuckGeo, waferMat);
  sChuck.position.y = -2.0;
  const sTarget = new Mesh(targetGeo, goldMat);
  sTarget.position.y = 4.4;
  const sPlasma = new Mesh(plasmaGeo, accEmissiveMat);
  sPlasma.rotation.x = Math.PI / 2;
  sPlasma.position.y = 3.8;
  sputterGroup.add(sBase, sJar, sJarLines, sChuck, sTarget, sPlasma);

  const atomGeo = new SphereGeometry(0.09, 6, 6);
  geos.push(atomGeo);
  const atomCount = 36;
  const sputterAtoms = new InstancedMesh(atomGeo, accEmissiveMat, atomCount);
  sputterGroup.add(sputterAtoms);
  group.add(sputterGroup);

  // =========================================================================
  // 2. x = 48: Moorfield E-Beam Evaporator (270 deg E-Beam Arc + Vapor Cone)
  // =========================================================================
  const ebeamGroup = new Group();
  ebeamGroup.position.x = toolX[2];

  const eChamberGeo = new CylinderGeometry(5.8, 5.8, 9.0, 32, 1, true);
  const eChamberEdges = new EdgesGeometry(eChamberGeo);
  const hearthGeo = new CylinderGeometry(1.4, 1.6, 0.8, 24);
  const domeGeo = new CylinderGeometry(4.2, 4.8, 1.0, 32);
  const eBeamCurve = new CatmullRomCurve3([
    new Vector3(-2.6, -2.5, 0),
    new Vector3(-2.2, -1.1, 0),
    new Vector3(-0.9, -0.6, 0),
    new Vector3(0.0, -2.1, 0),
  ]);
  const eBeamArcGeo = new TubeGeometry(eBeamCurve, 24, 0.11, 8, false);
  const vaporConeGeo = new ConeGeometry(3.8, 5.4, 24, 1, true);
  geos.push(eChamberGeo, eChamberEdges, hearthGeo, domeGeo, eBeamArcGeo, vaporConeGeo);

  const eChamber = new Mesh(eChamberGeo, glassMat);
  eChamber.position.y = 1.0;
  const eLines = new LineSegments(eChamberEdges, edgeMat);
  eLines.position.y = 1.0;
  const eBase = new Mesh(baseGeo, siliconMat);
  eBase.position.y = -3.8;
  const eHearth = new Mesh(hearthGeo, goldMat);
  eHearth.position.y = -2.6;
  const eDome = new Mesh(domeGeo, waferMat);
  eDome.position.y = 4.4;
  const eArc = new Mesh(eBeamArcGeo, accEmissiveMat);
  const vaporCone = new Mesh(vaporConeGeo, glassMat);
  vaporCone.rotation.x = Math.PI;
  vaporCone.position.y = 0.8;

  ebeamGroup.add(eBase, eChamber, eLines, eHearth, eDome, eArc, vaporCone);
  group.add(ebeamGroup);

  // =========================================================================
  // 3. x = 72: CVD 3-Zone Tube Furnace (Quartz Tube + Heater Coils + Gas Flow)
  // =========================================================================
  const cvdGroup = new Group();
  cvdGroup.position.x = toolX[3];

  const quartzGeo = new CylinderGeometry(2.1, 2.1, 13.0, 32, 1, true);
  quartzGeo.rotateZ(Math.PI / 2);
  const quartzEdges = new EdgesGeometry(quartzGeo);
  const coilGeo = new TorusGeometry(2.55, 0.16, 10, 32);
  coilGeo.rotateY(Math.PI / 2);
  const boatGeo = new BoxGeometry(4.2, 0.3, 1.8);
  const cvdStandGeo = new BoxGeometry(10.5, 1.4, 5.5);
  geos.push(quartzGeo, quartzEdges, coilGeo, boatGeo, cvdStandGeo);

  const cvdStand = new Mesh(cvdStandGeo, siliconMat);
  cvdStand.position.y = -3.2;
  const quartzTube = new Mesh(quartzGeo, glassMat);
  const quartzLines = new LineSegments(quartzEdges, edgeMat);
  const waferBoat = new Mesh(boatGeo, waferMat);
  waferBoat.position.y = -0.7;
  cvdGroup.add(cvdStand, quartzTube, quartzLines, waferBoat);

  for (let z = -4.2; z <= 4.2; z += 1.4) {
    const coil = new Mesh(coilGeo, accEmissiveMat);
    coil.position.x = z;
    cvdGroup.add(coil);
  }

  const gasCount = 28;
  const gasParticles = new InstancedMesh(atomGeo, accEmissiveMat, gasCount);
  cvdGroup.add(gasParticles);
  group.add(cvdGroup);

  const dummy = new Matrix4();

  return {
    group,
    toolX,
    update(act4Progress: number, timeSec: number) {
      const lift = Math.max(0, 1 - act4Progress * 2.5) * 0.8;
      needlesGroup.position.y = lift;
      probeStation.rotation.y = act4Progress * 0.3;

      // Animate Moorfield Sputter chuck & descending atoms
      sChuck.rotation.y = timeSec * 0.8;
      sPlasma.scale.setScalar(0.95 + 0.08 * Math.sin(timeSec * 6));
      for (let i = 0; i < atomCount; i++) {
        const fall = ((timeSec * 1.4 + i / atomCount) % 1);
        const ang = i * 2.1 + timeSec * 0.6;
        const rad = 0.6 + fall * 2.2;
        dummy.makeTranslation(Math.cos(ang) * rad, 3.8 - fall * 5.6, Math.sin(ang) * rad);
        sputterAtoms.setMatrixAt(i, dummy);
      }
      sputterAtoms.instanceMatrix.needsUpdate = true;

      // Animate Moorfield E-Beam planetary dome
      eDome.rotation.y = -timeSec * 0.5;

      // Animate CVD precursor gas flow along quartz tube
      for (let i = 0; i < gasCount; i++) {
        const flow = ((timeSec * 0.9 + i / gasCount) % 1) * 12.0 - 6.0;
        const y = Math.sin(i * 3.7 + timeSec * 2) * 1.1;
        const z = Math.cos(i * 2.3 + timeSec * 2) * 1.1;
        dummy.makeTranslation(flow, y, z);
        gasParticles.setMatrixAt(i, dummy);
      }
      gasParticles.instanceMatrix.needsUpdate = true;
    },
    setTheme(t: ThemeTokens) {
      siliconMat.color.set(t.surface);
      waferMat.color.set(t.minor);
      glassMat.color.set(t.minor);
      accEmissiveMat.color.set(t.acc);
      accEmissiveMat.emissive.set(t.acc);
      edgeMat.color.set(t.ink);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
