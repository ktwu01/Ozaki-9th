import {
  FreeCamera,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  VertexData,
} from "@babylonjs/core";

function geometry(
  scene: Scene,
  name: string,
  positions: number[],
  indices: number[],
  colors?: number[],
) {
  const mesh = new Mesh(name, scene),
    data = new VertexData(),
    normals: number[] = [];
  data.positions = positions;
  data.indices = indices;
  VertexData.ComputeNormals(positions, indices, normals);
  data.normals = normals;
  if (colors) data.colors = colors;
  data.applyToMesh(mesh);
  return mesh;
}

// Camera-parented gloves, wingsuit membrane and skis for the helmet view.
export function createGear(
  scene: Scene,
  camera: FreeCamera,
  { white, dark, steel, orange }: Record<"white" | "dark" | "steel" | "orange", StandardMaterial>,
) {
  const skis: Mesh[] = [];
  const box = (
    name: string,
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    mat: StandardMaterial,
    parent: TransformNode,
  ) => {
    const m = MeshBuilder.CreateBox(
      name,
      { width: w, height: h, depth: d },
      scene,
    );
    m.position.set(x, y, z);
    m.material = mat;
    m.parent = parent;
    return m;
  };
  const capsule = (
    name: string,
    height: number,
    radius: number,
    x: number,
    y: number,
    z: number,
    mat: StandardMaterial,
    parent: TransformNode,
  ) => {
    const m = MeshBuilder.CreateCapsule(
      name,
      { height, radius, tessellation: 12, subdivisions: 2 },
      scene,
    );
    m.position.set(x, y, z);
    m.material = mat;
    m.parent = parent;
    return m;
  };
  const hands = new TransformNode("helmet-hands", scene);
  hands.parent = camera;
  for (const side of [-1, 1]) {
    const sleeve = capsule(
      "forearm",
      0.8,
      0.13,
      side * 0.65,
      -0.83,
      0.7,
      white,
      hands,
    );
    sleeve.rotation.z = side * -0.7;
    sleeve.rotation.x = 1.1;
    const palm = capsule(
      "glove-palm",
      0.23,
      0.075,
      side * 0.74,
      -0.69,
      1.02,
      white,
      hands,
    );
    palm.rotation.x = Math.PI / 2;
    palm.scaling.x = 1.2;
    for (let finger = 0; finger < 4; finger++) {
      const digit = capsule(
        "glove-finger",
        0.12,
        0.022,
        side * 0.74 + (finger - 1.5) * 0.041,
        -0.69,
        1.15,
        white,
        hands,
      );
      digit.rotation.x = Math.PI / 2;
    }
    const thumb = capsule(
      "glove-thumb",
      0.11,
      0.031,
      side * 0.64,
      -0.7,
      1.06,
      white,
      hands,
    );
    thumb.rotation.x = Math.PI / 2;
    thumb.rotation.z = side * 0.6;
    const cuff = capsule(
      "wrist-seal",
      0.055,
      0.087,
      side * 0.74,
      -0.69,
      0.9,
      dark,
      hands,
    );
    cuff.rotation.x = Math.PI / 2;
  }
  const wings = geometry(
    scene,
    "tensioned-wings",
    [
      -1.3, -0.6, 0.9, -0.25, -0.95, 0.8, -0.2, -1.1, -0.2, 1.3, -0.6, 0.9,
      0.25, -0.95, 0.8, 0.2, -1.1, -0.2,
    ],
    [0, 1, 2, 3, 5, 4],
  );
  wings.parent = camera;
  wings.material = white;
  white.backFaceCulling = false;
  for (const side of [-1, 1]) {
    const ski = box(
      "ski",
      0.15,
      0.06,
      1.9,
      side * 0.32,
      -1.15,
      1.9,
      dark,
      new TransformNode("ski-binding", scene),
    );
    ski.parent = camera;
    const boot = box(
      "ski-boot",
      0.22,
      0.23,
      0.4,
      0,
      0.15,
      -0.35,
      dark,
      new TransformNode("boot-bind", scene),
    );
    boot.parent = ski;
    const clasp = box(
      "boot-clasp",
      0.23,
      0.03,
      0.06,
      0,
      0.25,
      -0.3,
      steel,
      new TransformNode("clasp-bind", scene),
    );
    clasp.parent = ski;
    const tip = box(
      "raised-tip",
      0.15,
      0.06,
      0.32,
      0,
      0.07,
      0.85,
      orange,
      new TransformNode("tip", scene),
    );
    tip.parent = ski;
    tip.rotation.x = -0.3;
    skis.push(ski);
  }
  return { hands, wings, skis };
}
