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
  update: (progress: number, stateFrac: number, chapterIndex: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act II Multi-Chapter CAD Device Stacks:
 *  0 -> 2D / AOS FET (channel + drifting carrier points)
 *  1 -> Diffusive Memristor (Ag+ nanoparticle InstancedMesh)
 *  2 -> Filamentary RRAM (dendritic conductive filament + tunnel gap)
 */
export function createAct2DeviceRig(tokens: ThemeTokens): Act2DeviceRig {
  const group = new Group();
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

  // --- Chapter 0: 2D MoS2 / HfO2 Dual-Gate FET ---
  const fetGroup = new Group();
  makeBox(fetGroup, 2.8, 0.25, 2.2, -0.5, fillMat); // p++ Si back gate
  makeBox(fetGroup, 2.8, 0.35, 2.2, -0.2, oxideMat); // HfO2
  makeBox(fetGroup, 2.8, 0.08, 2.0, 0.02, accMat); // 2D MoS2 monolayer channel
  makeBox(fetGroup, 1.4, 0.25, 2.0, 0.25, fillMat); // Top gate

  const carrierCount = 36;
  const carrierPos = new Float32Array(carrierCount * 3);
  for (let i = 0; i < carrierCount; i++) {
    carrierPos[i * 3] = (Math.random() - 0.5) * 2.6;
    carrierPos[i * 3 + 1] = 0.05;
    carrierPos[i * 3 + 2] = (Math.random() - 0.5) * 1.8;
  }
  const carrierGeo = new BufferGeometry();
  carrierGeo.setAttribute('position', new Float32BufferAttribute(carrierPos, 3));
  geos.push(carrierGeo);
  const carriers = new Points(carrierGeo, carrierMat);
  fetGroup.add(carriers);
  group.add(fetGroup);

  // --- Chapter 1: Ag / SiOx / Pt Diffusive Memristor ---
  const diffGroup = new Group();
  makeBox(diffGroup, 2.4, 0.25, 2.4, -0.45, fillMat);
  makeBox(diffGroup, 2.4, 0.6, 2.4, 0.0, oxideMat);
  makeBox(diffGroup, 2.4, 0.25, 2.4, 0.45, fillMat);

  const npCount = 24;
  const npGeo = new SphereGeometry(0.06, 8, 8);
  geos.push(npGeo);
  const nanoparticles = new InstancedMesh(npGeo, accMat, npCount);
  const npSeeds = Array.from({ length: npCount }, (_, i) => ({
    x: (Math.sin(i * 7.3) * 0.5),
    z: (Math.cos(i * 4.1) * 0.5),
    phase: i / npCount,
  }));
  diffGroup.add(nanoparticles);
  group.add(diffGroup);

  // --- Chapter 2: TiN / HfOx / Pt Filamentary RRAM (always last) ---
  const rramGroup = new Group();
  makeBox(rramGroup, 2.4, 0.25, 2.4, -0.45, fillMat);
  makeBox(rramGroup, 2.4, 0.55, 2.4, 0.0, oxideMat);
  makeBox(rramGroup, 2.4, 0.25, 2.4, 0.45, fillMat);

  const filUpperGeo = new CylinderGeometry(0.06, 0.1, 0.32, 8);
  const filLowerGeo = new CylinderGeometry(0.09, 0.05, 0.22, 8);
  geos.push(filUpperGeo, filLowerGeo);
  const filUpper = new Mesh(filUpperGeo, accMat);
  const filLower = new Mesh(filLowerGeo, accMat);
  filUpper.position.y = 0.14;
  filLower.position.y = -0.18;
  rramGroup.add(filUpper, filLower);
  group.add(rramGroup);

  const dummy = new Matrix4();

  return {
    group,
    update(progress: number, stateFrac: number, chapterIndex: number) {
      group.rotation.y = 0.55 + progress * Math.PI * 0.75;
      fetGroup.visible = chapterIndex === 0;
      diffGroup.visible = chapterIndex === 1;
      rramGroup.visible = chapterIndex >= 2;

      if (chapterIndex === 0) {
        const attr = carrierGeo.getAttribute('position') as Float32BufferAttribute;
        const speed = 0.015 + stateFrac * 0.04;
        for (let i = 0; i < carrierCount; i++) {
          let x = attr.getX(i) + speed;
          if (x > 1.3) x = -1.3;
          attr.setX(i, x);
        }
        attr.needsUpdate = true;
      } else if (chapterIndex === 1) {
        for (let i = 0; i < npCount; i++) {
          const s = npSeeds[i];
          const bridge = Math.sin((progress * 3 + s.phase) * Math.PI);
          const y = 0.25 - (0.15 + stateFrac * 0.45) * Math.abs(bridge);
          dummy.makeTranslation(s.x * (1 - stateFrac * 0.5), y, s.z * (1 - stateFrac * 0.5));
          nanoparticles.setMatrixAt(i, dummy);
        }
        nanoparticles.instanceMatrix.needsUpdate = true;
      } else {
        const scale = 0.35 + stateFrac * 0.85;
        filUpper.scale.set(scale, 1, scale);
        filLower.position.y = -0.22 + stateFrac * 0.09;
      }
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
