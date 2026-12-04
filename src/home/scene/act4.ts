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
 * Wirebonded die -> 100 mm wafer on probe-station chuck -> converging micro-manipulator needles.
 */
export function createAct4BenchRig(tokens: ThemeTokens): Act4BenchRig {
  const group = new Group();

  const dieGeo = new BoxGeometry(3.2, 0.25, 3.2);
  const dieEdges = new EdgesGeometry(dieGeo);
  const dieMat = new MeshBasicMaterial({ color: new Color(tokens.surface) });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink) });
  const accMat = new LineBasicMaterial({ color: new Color(tokens.acc) });

  const dieMesh = new Mesh(dieGeo, dieMat);
  const dieLines = new LineSegments(dieEdges, edgeMat);
  group.add(dieMesh, dieLines);

  // 100 mm wafer chuck ring
  const waferGeo = new CylinderGeometry(7.5, 7.5, 0.2, 32);
  const waferEdges = new EdgesGeometry(waferGeo);
  const waferLines = new LineSegments(waferEdges, edgeMat);
  waferLines.position.y = -0.35;
  group.add(waferLines);

  // Four converging probe needles
  const needlePts = new Float32Array([
    -6.0, 1.5, -1.0, -1.2, 0.15, -0.4,
    6.0, 1.5, 1.0, 1.2, 0.15, 0.4,
    -1.0, 1.5, 6.0, -0.4, 0.15, 1.2,
    1.0, 1.5, -6.0, 0.4, 0.15, -1.2,
  ]);
  const needleGeo = new BufferGeometry();
  needleGeo.setAttribute('position', new Float32BufferAttribute(needlePts, 3));
  const needles = new LineSegments(needleGeo, accMat);
  group.add(needles);

  return {
    group,
    update(progress: number) {
      const lift = Math.max(0, 1 - progress) * 0.6;
      needles.position.y = lift;
    },
    setTheme(t: ThemeTokens) {
      dieMat.color.set(t.surface);
      edgeMat.color.set(t.ink);
      accMat.color.set(t.acc);
    },
    dispose() {
      dieGeo.dispose();
      dieEdges.dispose();
      waferGeo.dispose();
      waferEdges.dispose();
      needleGeo.dispose();
      dieMat.dispose();
      edgeMat.dispose();
      accMat.dispose();
    },
  };
}
