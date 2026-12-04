import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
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
 * Wirebonded die with bond pads -> 100 mm wafer on probe-station chuck -> converging micro-manipulator needles.
 */
export function createAct4BenchRig(tokens: ThemeTokens): Act4BenchRig {
  const group = new Group();
  const geos: BufferGeometry[] = [];

  const dieGeo = new BoxGeometry(3.2, 0.25, 3.2);
  const dieEdges = new EdgesGeometry(dieGeo);
  const packageGeo = new BoxGeometry(5.2, 0.18, 5.2);
  const packageEdges = new EdgesGeometry(packageGeo);
  const waferGeo = new CylinderGeometry(8.2, 8.2, 0.2, 48);
  const waferEdges = new EdgesGeometry(waferGeo);
  geos.push(dieGeo, dieEdges, packageGeo, packageEdges, waferGeo, waferEdges);

  const dieMat = new MeshBasicMaterial({ color: new Color(tokens.surface) });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink) });
  const accMat = new LineBasicMaterial({ color: new Color(tokens.acc) });

  const dieMesh = new Mesh(dieGeo, dieMat);
  const dieLines = new LineSegments(dieEdges, edgeMat);
  const pkgLines = new LineSegments(packageEdges, edgeMat);
  pkgLines.position.y = -0.18;
  const waferLines = new LineSegments(waferEdges, edgeMat);
  waferLines.position.y = -0.4;
  group.add(dieMesh, dieLines, pkgLines, waferLines);

  // Wirebond arcs from die perimeter to package leadframe
  const bondPts: number[] = [];
  for (let i = -2; i <= 2; i++) {
    const off = i * 0.55;
    bondPts.push(
      off, 0.14, -1.4, off * 1.35, 0.45, -1.9,
      off * 1.35, 0.45, -1.9, off * 1.45, -0.05, -2.35,
      off, 0.14, 1.4, off * 1.35, 0.45, 1.9,
      off * 1.35, 0.45, 1.9, off * 1.45, -0.05, 2.35
    );
  }
  const bondGeo = new BufferGeometry();
  bondGeo.setAttribute('position', new Float32BufferAttribute(bondPts, 3));
  geos.push(bondGeo);
  group.add(new LineSegments(bondGeo, edgeMat));

  // Four converging micro-manipulator probe needles
  const needlePts = new Float32Array([
    -6.8, 1.6, -1.2, -1.1, 0.16, -0.4,
    6.8, 1.6, 1.2, 1.1, 0.16, 0.4,
    -1.2, 1.6, 6.8, -0.4, 0.16, 1.1,
    1.2, 1.6, -6.8, 0.4, 0.16, -1.1,
  ]);
  const needleGeo = new BufferGeometry();
  needleGeo.setAttribute('position', new Float32BufferAttribute(needlePts, 3));
  geos.push(needleGeo);
  const needles = new LineSegments(needleGeo, accMat);
  group.add(needles);

  return {
    group,
    update(progress: number) {
      const lift = Math.max(0, 1 - progress * 1.4) * 0.7;
      needles.position.y = lift;
      group.rotation.y = progress * 0.35;
    },
    setTheme(t: ThemeTokens) {
      dieMat.color.set(t.surface);
      edgeMat.color.set(t.ink);
      accMat.color.set(t.acc);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      dieMat.dispose();
      edgeMat.dispose();
      accMat.dispose();
    },
  };
}
