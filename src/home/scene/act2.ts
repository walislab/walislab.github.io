import {
  BoxGeometry,
  BufferGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Points,
  PointsMaterial,
  SphereGeometry,
} from 'three';
import type { ThemeTokens } from '../tokens';

export interface Act2DeviceRig {
  group: Group;
  /** X offset of each chapter in world space so camera pans smoothly without cuts */
  chapterX: [number, number, number];
  update: (localProgress: number, stateFrac: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act II Multi-Chapter CAD Device Stacks laid out continuously along X:
 *  x = -10 -> 2D / AOS FET (channel + drifting carrier points)
 *  x =  -5 -> Diffusive Memristor (Ag+ nanoparticle InstancedMesh)
 *  x =   0 -> Filamentary RRAM (origin, hands off directly to Act III crossbar)
 */
export function createAct2DeviceRig(tokens: ThemeTokens): Act2DeviceRig {
  const group = new Group();
  const chapterX: [number, number, number] = [-10, -5, 0];
  const geos: BufferGeometry[] = [];
  const mats: Array<MeshBasicMaterial | LineBasicMaterial | PointsMaterial> = [];

  const fillMat = new MeshBasicMaterial({ color: new Color(tokens.surface) });
  const oxideMat = new MeshBasicMaterial({ color: new Color(tokens.minor) });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink) });
  const accMat = new MeshBasicMaterial({ color: new Color(tokens.acc) });
  const carrierMat = new PointsMaterial({ color: new Color(tokens.acc), size: 0.09 });
  mats.push(fillMat, oxideMat, edgeMat, accMat, carrierMat);

  function makeBox(parent: Group, w: number, h: number, d: number, y: number, mat: MeshBasicMaterial) {
    const geo = new BoxGeometry(w, h, d);
    const edges = new EdgesGeometry(geo);
    geos.push(geo, edges);
    const mesh = new Mesh(geo, mat);
    mesh.position.y = y;
    const lines = new LineSegments(edges, edgeMat);
    lines.position.y = y;
    parent.add(mesh, lines);
  }

  // --- Chapter 0 (x = -10): 2D MoS2 / HfO2 Dual-Gate FET ---
  const fetGroup = new Group();
  fetGroup.position.x = chapterX[0];
  makeBox(fetGroup, 2.6, 0.24, 2.0, -0.5, fillMat);
  makeBox(fetGroup, 2.6, 0.34, 2.0, -0.2, oxideMat);
  makeBox(fetGroup, 2.6, 0.08, 1.8, 0.02, accMat);
  makeBox(fetGroup, 1.3, 0.24, 1.8, 0.24, fillMat);

  const carrierCount = 36;
  const carrierPos = new Float32Array(carrierCount * 3);
  for (let i = 0; i < carrierCount; i++) {
    carrierPos[i * 3] = (Math.random() - 0.5) * 2.4;
    carrierPos[i * 3 + 1] = 0.05;
    carrierPos[i * 3 + 2] = (Math.random() - 0.5) * 1.6;
  }
  const carrierGeo = new BufferGeometry();
  carrierGeo.setAttribute('position', new Float32BufferAttribute(carrierPos, 3));
  geos.push(carrierGeo);
  fetGroup.add(new Points(carrierGeo, carrierMat));
  group.add(fetGroup);

  // --- Chapter 1 (x = -5): Ag / SiOx / Pt Diffusive Memristor ---
  const diffGroup = new Group();
  diffGroup.position.x = chapterX[1];
  makeBox(diffGroup, 2.2, 0.24, 2.2, -0.45, fillMat);
  makeBox(diffGroup, 2.2, 0.58, 2.2, 0.0, oxideMat);
  makeBox(diffGroup, 2.2, 0.24, 2.2, 0.45, fillMat);

  const npCount = 24;
  const npGeo = new SphereGeometry(0.06, 8, 8);
  geos.push(npGeo);
  const nanoparticles = new InstancedMesh(npGeo, accMat, npCount);
  const npSeeds = Array.from({ length: npCount }, (_, i) => ({
    x: Math.sin(i * 7.3) * 0.45,
    z: Math.cos(i * 4.1) * 0.45,
    phase: i / npCount,
  }));
  diffGroup.add(nanoparticles);
  group.add(diffGroup);

  // --- Chapter 2 (x = 0): TiN / HfOx / Pt Filamentary RRAM (anchored at origin for Act III handoff) ---
  const rramGroup = new Group();
  rramGroup.position.x = chapterX[2];
  makeBox(rramGroup, 2.0, 0.22, 2.0, -0.42, fillMat);
  makeBox(rramGroup, 2.0, 0.52, 2.0, 0.0, oxideMat);
  makeBox(rramGroup, 2.0, 0.22, 2.0, 0.42, fillMat);

  const filUpperGeo = new CylinderGeometry(0.06, 0.1, 0.3, 8);
  const filLowerGeo = new CylinderGeometry(0.09, 0.05, 0.2, 8);
  geos.push(filUpperGeo, filLowerGeo);
  const filUpper = new Mesh(filUpperGeo, accMat);
  const filLower = new Mesh(filLowerGeo, accMat);
  filUpper.position.y = 0.13;
  filLower.position.y = -0.17;
  rramGroup.add(filUpper, filLower);
  group.add(rramGroup);

  const dummy = new Matrix4();

  return {
    group,
    chapterX,
    update(localProgress: number, stateFrac: number) {
      // Animate all three continuously so panning never reveals a frozen device
      const attr = carrierGeo.getAttribute('position') as Float32BufferAttribute;
      const speed = 0.015 + stateFrac * 0.035;
      for (let i = 0; i < carrierCount; i++) {
        let x = attr.getX(i) + speed;
        if (x > 1.2) x = -1.2;
        attr.setX(i, x);
      }
      attr.needsUpdate = true;

      for (let i = 0; i < npCount; i++) {
        const s = npSeeds[i];
        const bridge = Math.sin((localProgress * 3 + s.phase) * Math.PI);
        const y = 0.24 - (0.14 + stateFrac * 0.44) * Math.abs(bridge);
        dummy.makeTranslation(s.x * (1 - stateFrac * 0.5), y, s.z * (1 - stateFrac * 0.5));
        nanoparticles.setMatrixAt(i, dummy);
      }
      nanoparticles.instanceMatrix.needsUpdate = true;

      const scale = 0.35 + stateFrac * 0.85;
      filUpper.scale.set(scale, 1, scale);
      filLower.position.y = -0.2 + stateFrac * 0.08;
    },
    setTheme(t: ThemeTokens) {
      fillMat.color.set(t.surface);
      oxideMat.color.set(t.minor);
      edgeMat.color.set(t.ink);
      accMat.color.set(t.acc);
      carrierMat.color.set(t.acc);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
