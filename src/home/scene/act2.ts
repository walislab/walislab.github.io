import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  EdgesGeometry,
  Group,
  LineBasicMaterial,
  LineSegments,
  Mesh,
  MeshBasicMaterial,
} from 'three';
import type { ThemeTokens } from '../tokens';

export interface Act2DeviceRig {
  group: Group;
  update: (progress: number, stateFrac: number) => void;
  setTheme: (tokens: ThemeTokens) => void;
  dispose: () => void;
}

/**
 * Act II CAD Device Stack (flat-shaded extruded layers + EdgesGeometry hairlines + filament).
 */
export function createAct2DeviceRig(tokens: ThemeTokens): Act2DeviceRig {
  const group = new Group();

  const geos: Array<BoxGeometry | CylinderGeometry | EdgesGeometry> = [];
  const mats: Array<MeshBasicMaterial | LineBasicMaterial> = [];

  const fillMat = new MeshBasicMaterial({ color: new Color(tokens.surface) });
  const oxideMat = new MeshBasicMaterial({ color: new Color(tokens.minor) });
  const edgeMat = new LineBasicMaterial({ color: new Color(tokens.ink) });
  const filMat = new LineBasicMaterial({ color: new Color(tokens.acc) });
  const filFillMat = new MeshBasicMaterial({ color: new Color(tokens.acc) });
  mats.push(fillMat, oxideMat, edgeMat, filMat, filFillMat);

  function addLayer(y: number, h: number, mat: MeshBasicMaterial) {
    const geo = new BoxGeometry(2.4, h, 2.4);
    const edges = new EdgesGeometry(geo);
    geos.push(geo, edges);
    const mesh = new Mesh(geo, mat);
    mesh.position.y = y;
    const lines = new LineSegments(edges, edgeMat);
    lines.position.y = y;
    group.add(mesh, lines);
  }

  // BE (Pt), Dielectric (HfOx), TE (TiN)
  addLayer(-0.45, 0.25, fillMat);
  addLayer(0.0, 0.55, oxideMat);
  addLayer(0.45, 0.25, fillMat);

  // Conductive filament bridge inside dielectric
  const filGeo = new CylinderGeometry(0.07, 0.11, 0.55, 8);
  geos.push(filGeo);
  const filament = new Mesh(filGeo, filFillMat);
  group.add(filament);

  return {
    group,
    update(progress: number, stateFrac: number) {
      group.rotation.y = 0.55 + progress * Math.PI * 0.6;
      const scale = 0.25 + stateFrac * 0.75;
      filament.scale.set(scale, 1, scale);
    },
    setTheme(t: ThemeTokens) {
      fillMat.color.set(t.surface);
      oxideMat.color.set(t.minor);
      edgeMat.color.set(t.ink);
      filMat.color.set(t.acc);
      filFillMat.color.set(t.acc);
    },
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
