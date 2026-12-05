import * as THREE from 'three';
import {
  buildCrossbarFromUnitCell,
  type FilamentController,
} from './filamentGrowth';
import { CrossbarSNN, SNN_COLS, SNN_ROWS } from '../snn';
import type { ThemeTokens } from '../tokens';

export interface Act3CrossbarRig {
  group: THREE.Group;
  update: (snn: CrossbarSNN, tokens: ThemeTokens, timeSec: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act III: 21x7 Neural Crossbar built directly from siox-volatile-rram.glb unit cells
 * via buildCrossbarFromUnitCell(). STDP weights potentiate "M-A-T-I-S".
 */
export function createAct3CrossbarRig(
  sioxUnitCell: THREE.Object3D,
  tokens: ThemeTokens
): Act3CrossbarRig {
  const pitch = 3.2;
  const { crossbarGroup, cells } = buildCrossbarFromUnitCell(
    sioxUnitCell,
    SNN_ROWS,
    SNN_COLS,
    pitch,
    'diffusive'
  );

  // Traveling spike pulse spheres along active wordlines
  const pulseGeo = new THREE.SphereGeometry(0.18, 10, 10);
  const pulseMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(tokens.acc),
    emissive: new THREE.Color(tokens.acc),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });
  const pulses = new THREE.InstancedMesh(pulseGeo, pulseMat, SNN_ROWS);
  crossbarGroup.add(pulses);

  const xOff = ((SNN_COLS - 1) * pitch) * 0.5;
  const zOff = ((SNN_ROWS - 1) * pitch) * 0.5;
  const dummy = new THREE.Matrix4();

  return {
    group: crossbarGroup,
    update(snn: CrossbarSNN, _t: ThemeTokens, timeSec: number) {
      for (let r = 0; r < SNN_ROWS; r++) {
        for (let c = 0; c < SNN_COLS; c++) {
          const w = snn.weights[r * SNN_COLS + c];
          const ctrl: FilamentController = cells[r][c];
          ctrl.update(w, timeSec);
        }
      }

      for (let r = 0; r < SNN_ROWS; r++) {
        const z = r * pitch - zOff;
        if (snn.rowSpikes[r] === 1) {
          const x = -xOff - 0.5 + ((timeSec * 3.0 + r * 0.14) % 1) * (xOff * 2 + 1.0);
          dummy.makeScale(1, 1, 1);
          dummy.setPosition(x, 1.66, z);
        } else {
          dummy.makeScale(0.001, 0.001, 0.001);
          dummy.setPosition(0, -200, 0);
        }
        pulses.setMatrixAt(r, dummy);
      }
      pulses.instanceMatrix.needsUpdate = true;
    },
    setTheme(t: ThemeTokens) {
      pulseMat.color.set(t.acc);
      pulseMat.emissive.set(t.acc);
    },
    dispose() {
      pulseGeo.dispose();
      pulseMat.dispose();
      for (const row of cells) {
        for (const ctrl of row) ctrl.dispose();
      }
    },
  };
}
