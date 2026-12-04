import {
  BoxGeometry,
  BufferGeometry,
  Color,
  ConeGeometry,
  CylinderGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshStandardMaterial,
  QuadraticBezierCurve3,
  TubeGeometry,
  Vector3,
} from 'three';
import type { ThemeTokens } from '../tokens';

export interface Act4BenchRig {
  group: Group;
  update: (progress: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act IV Bench Pullback:
 * 3D silicon wafer with etched die grid -> wirebonded die with gold TubeGeometry loops ->
 * articulated 3D micro-manipulator probe needles landing on pads.
 */
export function createAct4BenchRig(tokens: ThemeTokens): Act4BenchRig {
  const group = new Group();
  const geos: BufferGeometry[] = [];
  const mats: Array<MeshStandardMaterial | LineBasicMaterial> = [];

  const siliconMat = new MeshStandardMaterial({
    color: new Color(tokens.surface),
    metalness: 0.65,
    roughness: 0.22,
  });
  const waferMat = new MeshStandardMaterial({
    color: new Color(tokens.minor),
    metalness: 0.78,
    roughness: 0.18,
  });
  const goldMat = new MeshStandardMaterial({
    color: new Color('#D4AF37'),
    metalness: 0.88,
    roughness: 0.2,
  });
  const probeMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    metalness: 0.7,
    roughness: 0.25,
  });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink) });
  mats.push(siliconMat, waferMat, goldMat, probeMat, edgeMat);

  // Wirebonded die & package
  const dieGeo = new BoxGeometry(3.2, 0.25, 3.2);
  const dieEdges = new EdgesGeometry(dieGeo);
  const pkgGeo = new BoxGeometry(5.2, 0.18, 5.2);
  const pkgEdges = new EdgesGeometry(pkgGeo);
  const waferGeo = new CylinderGeometry(8.5, 8.5, 0.22, 48);
  const waferEdges = new EdgesGeometry(waferGeo);
  geos.push(dieGeo, dieEdges, pkgGeo, pkgEdges, waferGeo, waferEdges);

  group.add(new Mesh(dieGeo, siliconMat), new LineSegments(dieEdges, edgeMat));

  const pkgMesh = new Mesh(pkgGeo, siliconMat);
  pkgMesh.position.y = -0.2;
  const pkgLines = new LineSegments(pkgEdges, edgeMat);
  pkgLines.position.y = -0.2;
  group.add(pkgMesh, pkgLines);

  const waferMesh = new Mesh(waferGeo, waferMat);
  waferMesh.position.y = -0.46;
  const waferLines = new LineSegments(waferEdges, edgeMat);
  waferLines.position.y = -0.46;
  group.add(waferMesh, waferLines);

  // Etched die grid lines on the 100 mm wafer surface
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
  group.add(new LineSegments(gridGeo, edgeMat));

  // Gold 3D wirebond loops (TubeGeometry along QuadraticBezierCurve3)
  for (let i = -2; i <= 2; i++) {
    const off = i * 0.55;
    const curves = [
      new QuadraticBezierCurve3(
        new Vector3(off, 0.14, -1.4),
        new Vector3(off * 1.25, 0.55, -1.9),
        new Vector3(off * 1.4, -0.1, -2.35)
      ),
      new QuadraticBezierCurve3(
        new Vector3(off, 0.14, 1.4),
        new Vector3(off * 1.25, 0.55, 1.9),
        new Vector3(off * 1.4, -0.1, 2.35)
      ),
    ];
    for (const c of curves) {
      const bGeo = new TubeGeometry(c, 12, 0.024, 6, false);
      geos.push(bGeo);
      group.add(new Mesh(bGeo, goldMat));
    }
  }

  // Articulated 3D micro-manipulator probe needles (arm + tapered tip)
  const needlesGroup = new Group();
  const armGeo = new CylinderGeometry(0.05, 0.08, 5.8, 8);
  const tipGeo = new ConeGeometry(0.05, 0.7, 8);
  geos.push(armGeo, tipGeo);

  const probeAngles = [0.25, Math.PI - 0.25, Math.PI + 0.25, -0.25];
  for (const ang of probeAngles) {
    const holder = new Group();
    holder.rotation.y = ang;

    const arm = new Mesh(armGeo, siliconMat);
    arm.position.set(3.8, 1.45, 0);
    arm.rotation.z = Math.PI * 0.42;

    const tip = new Mesh(tipGeo, probeMat);
    tip.position.set(1.05, 0.35, 0);
    tip.rotation.z = Math.PI * 0.85;

    holder.add(arm, tip);
    needlesGroup.add(holder);
  }
  group.add(needlesGroup);

  return {
    group,
    update(progress: number) {
      const lift = Math.max(0, 1 - progress * 1.4) * 0.8;
      needlesGroup.position.y = lift;
      group.rotation.y = progress * 0.32;
    },
    setTheme(t: ThemeTokens) {
      siliconMat.color.set(t.surface);
      waferMat.color.set(t.minor);
      probeMat.color.set(t.acc);
      edgeMat.color.set(t.ink);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
