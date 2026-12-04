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

/**
 * 21x7 Isometric Neural Crossbar:
 * STDP training potentiates the "MATIS" conductance pattern so pillars rise and glow.
 */
export function createAct3CrossbarRig(tokens: ThemeTokens): Act3CrossbarRig {
  const group = new Group();
  const pitch = 0.52;
  const xOff = ((SNN_COLS - 1) * pitch) / 2;
  const zOff = ((SNN_ROWS - 1) * pitch) / 2;

  const pillarGeo = new BoxGeometry(0.22, 1.0, 0.22);
  const pillarMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    metalness: 0.35,
    roughness: 0.3,
  });
  const pillars = new InstancedMesh(pillarGeo, pillarMat, SNN_ROWS * SNN_COLS);
  group.add(pillars);

  const wirePts: number[] = [];
  for (let r = 0; r < SNN_ROWS; r++) {
    const z = r * pitch - zOff;
    wirePts.push(-xOff - 0.5, 0.55, z, xOff + 0.5, 0.55, z);
  }
  for (let c = 0; c < SNN_COLS; c++) {
    const x = c * pitch - xOff;
    wirePts.push(x, -0.45, -zOff - 0.5, x, -0.45, zOff + 0.75);
  }
  const wireGeo = new BufferGeometry();
  wireGeo.setAttribute('position', new Float32BufferAttribute(wirePts, 3));
  const wireMat = new LineBasicMaterial({ color: new Color(tokens.major), transparent: true, opacity: 0.65 });
  group.add(new LineSegments(wireGeo, wireMat));

  const pulseGeo = new SphereGeometry(0.065, 8, 8);
  const pulseMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    emissive: new Color(tokens.acc),
    emissiveIntensity: 1.7,
    roughness: 0.2,
  });
  const pulses = new InstancedMesh(pulseGeo, pulseMat, SNN_ROWS);
  group.add(pulses);

  const neuronGeo = new SphereGeometry(0.1, 10, 10);
  const neuronMat = new MeshStandardMaterial({
    color: new Color(tokens.acc),
    emissive: new Color(tokens.acc),
    emissiveIntensity: 0.8,
  });
  const neurons = new InstancedMesh(neuronGeo, neuronMat, SNN_COLS);
  group.add(neurons);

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
          const h = 0.2 + w * 0.9;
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
          const x = -xOff - 0.5 + ((timeSec * 3.2 + r * 0.14) % 1) * (xOff * 2 + 1.0);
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
        const s = fired ? 1.45 : 0.75;
        dummy.makeScale(s, s, s);
        dummy.setPosition(c * pitch - xOff, -0.45, zOff + 0.85);
        neurons.setMatrixAt(c, dummy);
      }
      neurons.instanceMatrix.needsUpdate = true;
    },
    setTheme(t: ThemeTokens) {
      wireMat.color.set(t.major);
      pillarMat.color.set(t.acc);
      pulseMat.color.set(t.acc);
      pulseMat.emissive.set(t.acc);
      neuronMat.color.set(t.acc);
      neuronMat.emissive.set(t.acc);
    },
    dispose() {
      pillarGeo.dispose();
      pillarMat.dispose();
      wireGeo.dispose();
      wireMat.dispose();
      pulseGeo.dispose();
      pulseMat.dispose();
      neuronGeo.dispose();
      neuronMat.dispose();
    },
  };
}
