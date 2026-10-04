import {
  Color3,
  Matrix,
  Mesh,
  MeshBuilder,
  Quaternion,
  Scene,
  ShaderMaterial,
  StandardMaterial,
  TransformNode,
  Vector3,
  VertexData,
} from "@babylonjs/core";
import { finishZ, groundHeight, obstacles, skiLine, skiStart } from "./terrain";
import { valueNoise } from "./noise";

// Deterministic scatter so the course looks the same on every run.
function random(seed: number) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
}

// A boulder: a noise-displaced icosphere with a flattened base, sunk into the
// snow. Vertex colours feed the terrain shader (full sun and sky, alpha 0 so
// it is never treated as groomed run), so snow settles only on its top.
function boulder(
  scene: Scene,
  out: { positions: number[]; indices: number[]; colors: number[] },
  x: number,
  z: number,
  radius: number,
  height: number,
  seed: number,
) {
  const sphere = MeshBuilder.CreateIcoSphere("tmp", { subdivisions: 2, flat: false }, scene);
  const data = VertexData.ExtractFromMesh(sphere);
  sphere.dispose();
  const base = out.positions.length / 3,
    ground = groundHeight(x, z);
  const p = data.positions!;
  for (let v = 0; v < p.length; v += 3) {
    const nx = p[v] * 2,
      ny = p[v + 1] * 2,
      nz = p[v + 2] * 2;
    // Faceted, fractured rock: blocky low-frequency noise plus sharper chips.
    const n =
      0.75 +
      0.45 * valueNoise(nx * 1.6 + seed, nz * 1.6 + ny * 1.3) +
      0.18 * valueNoise(nx * 4.1 - seed, ny * 4.1 + nz * 2.7);
    const y = Math.max(-0.35, ny);
    out.positions.push(x + nx * radius * n, ground + (y + 0.25) * height * n, z + nz * radius * n);
    out.colors.push(0.95, 0.85, 0.45, -1);
  }
  for (const i of data.indices!) out.indices.push(base + i);
}

/** Bamboo route wands with flags along the line, and rocks around the run. */
export function createSkiCourse(scene: Scene, parent: TransformNode, terrain: ShaderMaterial) {
  const root = new TransformNode("ski-course", scene);
  root.parent = parent;
  const rocks = { positions: [] as number[], indices: [] as number[], colors: [] as number[] };
  let seed = 3;
  for (const o of obstacles)
    if (o.height < 200) boulder(scene, rocks, o.x, o.z, o.radius, o.height, seed++);
  const rand = random(17);
  for (let n = 0; n < 46; n++) {
    const z = skiStart + 60 + rand() * (finishZ + 120 - skiStart),
      side = rand() < 0.5 ? -1 : 1,
      d = 84 + rand() * 70,
      size = 1.5 + Math.pow(rand(), 2.2) * 9;
    boulder(scene, rocks, skiLine(z) + side * d, z, size, size * (0.6 + rand() * 0.5), seed++);
  }
  const normals: number[] = [];
  VertexData.ComputeNormals(rocks.positions, rocks.indices, normals);
  const data = new VertexData();
  Object.assign(data, { ...rocks, normals });
  const mesh = new Mesh("ski-run-rocks", scene);
  data.applyToMesh(mesh);
  mesh.parent = root;
  mesh.material = terrain;
  mesh.isPickable = false;

  // Wands: 2.2 m bamboo with a flag, staggered either side of the line.
  const pole = MeshBuilder.CreateCylinder("route-wand", { height: 2.2, diameter: 0.035, tessellation: 6 }, scene);
  const bamboo = new StandardMaterial("bamboo", scene);
  bamboo.diffuseColor = new Color3(0.62, 0.5, 0.28);
  bamboo.specularColor = Color3.Black();
  pole.material = bamboo;
  pole.parent = root;
  const flag = MeshBuilder.CreatePlane("wand-flag", { width: 0.55, height: 0.36, sideOrientation: Mesh.DOUBLESIDE }, scene);
  const cloth = new StandardMaterial("wand-flag", scene);
  cloth.diffuseColor = new Color3(0.95, 0.32, 0.08);
  cloth.emissiveColor = new Color3(0.25, 0.06, 0.01);
  cloth.specularColor = Color3.Black();
  cloth.backFaceCulling = false;
  flag.material = cloth;
  flag.parent = root;
  const poles: number[] = [],
    flags: number[] = [];
  let k = 0;
  for (let z = skiStart + 50; z < finishZ + 30; z += 32, k++) {
    const x = skiLine(z) + (k % 2 ? 11 : -11),
      y = groundHeight(x, z),
      lean = Quaternion.RotationYawPitchRoll(0, 0.05 * Math.sin(k * 3.1), 0.06 * Math.cos(k * 1.7));
    poles.push(...Matrix.Compose(Vector3.One(), lean, new Vector3(x, y + 1.05, z)).asArray());
    flags.push(
      ...Matrix.Compose(Vector3.One(), Quaternion.RotationYawPitchRoll(0.6 + k, 0, 0), new Vector3(x + 0.27, y + 1.95, z)).asArray(),
    );
  }
  pole.thinInstanceSetBuffer("matrix", new Float32Array(poles), 16, true);
  flag.thinInstanceSetBuffer("matrix", new Float32Array(flags), 16, true);
  for (const m of [pole, flag]) m.isPickable = false;
  return root;
}
