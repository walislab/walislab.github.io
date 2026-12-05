import * as THREE from 'three';

export interface CameraStop {
  cam: THREE.Vector3;
  look: THREE.Vector3;
  fov: number;
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Section 5.1: Single Timeline Keyframes
 */
export const ACT1_STOP: CameraStop = {
  cam: new THREE.Vector3(-16.2, 0.4, 5.4),
  look: new THREE.Vector3(-15.7, 0.4, 0),
  fov: 28,
};

export const ACT2_STOPS: CameraStop[] = [
  { cam: new THREE.Vector3(-17.4, 2.5, 7.6), look: new THREE.Vector3(-16.5, 0.85, 0), fov: 28 },
  { cam: new THREE.Vector3(-12.4, 2.5, 7.6), look: new THREE.Vector3(-11.5, 0.85, 0), fov: 28 },
  { cam: new THREE.Vector3(-7.4, 2.5, 7.6), look: new THREE.Vector3(-6.5, 0.85, 0), fov: 28 },
  { cam: new THREE.Vector3(-2.4, 2.5, 7.6), look: new THREE.Vector3(-1.5, 0.85, 0), fov: 28 },
];

export const ACT3_STOP: CameraStop = {
  cam: new THREE.Vector3(-8.0, 22.0, 44.0),
  look: new THREE.Vector3(-6.0, 0.5, 0),
  fov: 38,
};

export const ACT4_STOPS: CameraStop[] = [
  { cam: new THREE.Vector3(-26.0, 42.0, 118.0), look: new THREE.Vector3(-22.0, 8.0, 0), fov: 42 },
  { cam: new THREE.Vector3(298.0, 36.0, 122.0), look: new THREE.Vector3(302.0, 16.0, 0), fov: 42 },
  { cam: new THREE.Vector3(622.0, 36.0, 122.0), look: new THREE.Vector3(626.0, 16.0, 0), fov: 42 },
];

/**
 * Dwell plateau (~65% hold, ~35% glide) across equal beats.
 */
export function sampleDwellStops(
  stops: CameraStop[],
  progress: number,
  outCam: THREE.Vector3,
  outLook: THREE.Vector3
): { index: number; fov: number } {
  const n = stops.length;
  const scaled = THREE.MathUtils.clamp(progress, 0, 0.9999) * n;
  const idx = Math.floor(scaled);
  const local = scaled - idx;
  const nextIdx = Math.min(n - 1, idx + 1);
  const glideT = idx < n - 1 ? smoothstep(0.65, 1.0, local) : 0;

  outCam.lerpVectors(stops[idx].cam, stops[nextIdx].cam, glideT);
  outLook.lerpVectors(stops[idx].look, stops[nextIdx].look, glideT);
  const fov = THREE.MathUtils.lerp(stops[idx].fov, stops[nextIdx].fov, glideT);
  return { index: idx, fov };
}

/**
 * Section 5.4 HUD-Sync Rule:
 * Projects an Object3D's world bounding box into NDC to compute focus_i in [0, 1]
 * based on centeredness and viewport coverage (>= 12% of shorter side).
 */
const _box = new THREE.Box3();
const _v = new THREE.Vector3();

export function computeFocusWeight(camera: THREE.Camera, obj: THREE.Object3D | null): number {
  if (!obj) return 0;
  _box.setFromObject(obj);
  if (_box.isEmpty()) return 0;

  const xs = [_box.min.x, _box.max.x];
  const ys = [_box.min.y, _box.max.y];
  const zs = [_box.min.z, _box.max.z];

  let minNdcX = Infinity;
  let maxNdcX = -Infinity;
  let minNdcY = Infinity;
  let maxNdcY = -Infinity;
  let anyInFront = false;

  for (const x of xs) {
    for (const y of ys) {
      for (const z of zs) {
        _v.set(x, y, z).project(camera);
        if (_v.z < 1) anyInFront = true;
        minNdcX = Math.min(minNdcX, _v.x);
        maxNdcX = Math.max(maxNdcX, _v.x);
        minNdcY = Math.min(minNdcY, _v.y);
        maxNdcY = Math.max(maxNdcY, _v.y);
      }
    }
  }
  if (!anyInFront) return 0;

  const cx = (minNdcX + maxNdcX) * 0.5;
  const cy = (minNdcY + maxNdcY) * 0.5;
  const distFromCenter = Math.hypot(cx, cy);
  const centeredness = 1 - smoothstep(0.35, 1.05, distFromCenter);

  const ndcW = Math.max(0, Math.min(1, maxNdcX) - Math.max(-1, minNdcX)) * 0.5;
  const ndcH = Math.max(0, Math.min(1, maxNdcY) - Math.max(-1, minNdcY)) * 0.5;
  const coverage = Math.max(ndcW, ndcH);
  const sizeScore = smoothstep(0.08, 0.16, coverage);

  return centeredness * sizeScore;
}
