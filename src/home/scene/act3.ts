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
  MeshStandardMaterial,
  SphereGeometry,
} from 'three';
import { CrossbarSNN, SNN_COLS, SNN_ROWS } from '../snn';
import type { ThemeTokens } from '../tokens';

export interface Act3CrossbarRig {
  group: Group;
  update: (snn: CrossbarSNN, tokens: ThemeTokens, timeSec: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

export function createAct3CrossbarRig(tokens: ThemeTokens): Act3CrossbarRig {
  const group = new Group();
  const pitch = 0.85;
  const xOff = ((SNN_COLS - 1) * pitch) / 2;
  const zOff = ((SNN_ROWS - 1) * pitch) / 2;

  const pillarGeo = new BoxGeometry(0.28, 1.0, 0.28);
  const pillarMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    metalness: 0.35,
    roughness: 0.35,
  });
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
  group.add(new LineSegments(wireGeo, wireMat));

  // Glowing 3D pulse spheres racing along active wordlines
  const pulseGeo = new SphereGeometry(0.085, 10, 10);
  const pulseMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    emissive: new Color(tokens.acc),
    emissiveIntensity: 1.6,
    roughness: 0.2,
  });
  const pulses = new InstancedMesh(pulseGeo, pulseMat, SNN_ROWS);
  group.add(pulses);

  // Bitline LIF neurons
  const neuronGeo = new SphereGeometry(0.16, 14, 14);
  const neuronMats: MeshStandardMaterial[] = [];
  for (let c = 0; c < SNN_COLS; c++) {
    const mat = new MeshStandardMaterial({
      color: new Color(tokens.mute),
      emissive: new Color(tokens.acc),
      emissiveIntensity: 0,
      metalness: 0.3,
      roughness: 0.3,
    });
    const mesh = new Mesh(neuronGeo, mat);
    mesh.position.set(c * pitch - xOff, -0.45, zOff + 1.15);
    neuronMats.push(mat);
    group.add(mesh);
  }

  const dummy = new Matrix4();
  const cLow = new Color(tokens.mute);
  const cHigh = new Color(tokens.acc);
  const cWork = new Color();

  return {
    group,
    update(snn: CrossbarSNN, t: ThemeTokens, timeSec: number) {
      cLow.set(t.mute);
      cHigh.set(t.acc);
      let idx = 0;
      for (let r = 0; r < SNN_ROWS; r++) {
        for (let c = 0; c < SNN_COLS; c++) {
          const w = snn.weights[idx];
          const h = 0.25 + w * 0.85;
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

      for (let r = 0; r < SNN_ROWS; r++) {
        const z = r * pitch - zOff;
        const active = snn.rowSpikes[r] === 1;
        if (active) {
          const x = -xOff - 0.6 + ((timeSec * 3.5 + r * 0.17) % 1) * (xOff * 2 + 1.2);
          dummy.makeScale(1, 1, 1);
          dummy.setPosition(x, 0.55, z);
        } else {
          dummy.makeScale(0.001, 0.001, 0.001);
          dummy.setPosition(0, -100, 0);
        }
        pulses.setMatrixAt(r, dummy);
      }
      pulses.instanceMatrix.needsUpdate = true;

      for (let c = 0; c < SNN_COLS; c++) {
        const fired = snn.colSpikes[c] === 1;
        neuronMats[c].color.set(fired ? t.acc : t.mute);
        neuronMats[c].emissive.set(t.acc);
        neuronMats[c].emissiveIntensity = fired ? 1.8 : 0.05;
      }
    },
    setTheme(t: ThemeTokens) {
      wireMat.color.set(t.major);
      pillarMat.color.set(t.acc);
      pulseMat.color.set(t.acc);
      pulseMat.emissive.set(t.acc);
    },
    dispose() {
      pillarGeo.dispose();
      pillarMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      neuronGeo.dispose();
      neuronMats.forEach((m) => m.dispose());
    },
  };
}
