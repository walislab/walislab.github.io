import {
  BoxGeometry,
  BufferGeometry,
  Color,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  LineBasicMaterial,
  LineSegments,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  SphereGeometry,
} from 'three';
import { CrossbarSNN, SNN_COLS, SNN_ROWS } from '../snn';
import type { ThemeTokens } from '../tokens';

export interface Act3CrossbarRig {
  group: Group;
  update: (snn: CrossbarSNN, tokens: ThemeTokens) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

export function createAct3CrossbarRig(tokens: ThemeTokens): Act3CrossbarRig {
  const group = new Group();
  const pitch = 0.85;
  const xOff = ((SNN_COLS - 1) * pitch) / 2;
  const zOff = ((SNN_ROWS - 1) * pitch) / 2;

  const pillarGeo = new BoxGeometry(0.28, 1.0, 0.28);
  const pillarMat = new MeshBasicMaterial({ color: new Color(tokens.acc) });
  const pillars = new InstancedMesh(pillarGeo, pillarMat, SNN_ROWS * SNN_COLS);
  group.add(pillars);

  // Wordline & bitline wire segments
  const wirePts: number[] = [];
  for (let r = 0; r < SNN_ROWS; r++) {
    const z = r * pitch - zOff;
    wirePts.push(-xOff - 0.6, 0.55, z, xOff + 0.6, 0.55, z);
  }
  for (let c = 0; c < SNN_COLS; c++) {
    const x = c * pitch - xOff;
    wirePts.push(x, -0.45, -zOff - 0.6, x, -0.45, zOff + 1.0);
  }
  const wireGeo = new BufferGeometry();
  wireGeo.setAttribute('position', new Float32BufferAttribute(wirePts, 3));
  const wireMat = new LineBasicMaterial({ color: new Color(tokens.major) });
  const wires = new LineSegments(wireGeo, wireMat);
  group.add(wires);

  // Bitline LIF neurons
  const neuronGeo = new SphereGeometry(0.16, 12, 12);
  const neuronMats: MeshBasicMaterial[] = [];
  const neurons: Mesh[] = [];
  for (let c = 0; c < SNN_COLS; c++) {
    const mat = new MeshBasicMaterial({ color: new Color(tokens.mute) });
    const mesh = new Mesh(neuronGeo, mat);
    mesh.position.set(c * pitch - xOff, -0.45, zOff + 1.15);
    neuronMats.push(mat);
    neurons.push(mesh);
    group.add(mesh);
  }

  const dummy = new Matrix4();
  const cLow = new Color(tokens.mute);
  const cHigh = new Color(tokens.acc);
  const cWork = new Color();

  return {
    group,
    update(snn: CrossbarSNN, t: ThemeTokens) {
      cLow.set(t.mute);
      cHigh.set(t.acc);
      let idx = 0;
      for (let r = 0; r < SNN_ROWS; r++) {
        for (let c = 0; c < SNN_COLS; c++) {
          const w = snn.weights[idx];
          const h = 0.25 + w * 0.75;
          dummy.makeScale(1, h, 1);
          dummy.setPosition(c * pitch - xOff, -0.45 + h * 0.5, r * pitch - zOff);
          pillars.setMatrixAt(idx, dummy);
          cWork.copy(cLow).lerp(cHigh, w);
          pillars.setColorAt(idx, cWork);
          idx++;
        }
      }
      pillars.instanceMatrix.needsUpdate = true;
      if (pillars.instanceColor) pillars.instanceColor.needsUpdate = true;

      for (let c = 0; c < SNN_COLS; c++) {
        neuronMats[c].color.set(snn.colSpikes[c] ? t.acc : t.mute);
      }
    },
    setTheme(t: ThemeTokens) {
      wireMat.color.set(t.major);
      pillarMat.color.set(t.acc);
    },
    dispose() {
      pillarGeo.dispose();
      pillarMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      neuronGeo.dispose();
      neuronMats.forEach((m) => m.dispose());
    },
  };
}
