import {
  Color3,
  Mesh,
  MeshBuilder,
  Scene,
  StandardMaterial,
  TransformNode,
  VertexData,
} from "@babylonjs/core";
import { groundHeight } from "./terrain";
import { grade } from "./ski-physics";
import type { State } from "./simulation";

// One touring ski, tail to tip along +z: sidecut, tip and tail rocker, a
// thin core, a white topsheet with an orange tip panel and dark base edges.
function skiMesh(scene: Scene) {
  const stations = 44,
    length = 1.78,
    positions: number[] = [],
    colors: number[] = [],
    indices: number[] = [];
  for (let n = 0; n < stations; n++) {
    const t = n / (stations - 1),
      z = (t - 0.42) * length,
      round = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, t - 0.93) / 0.07, 2))),
      tailRound = Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, 0.03 - t) / 0.03, 2))),
      w = (0.058 + 0.014 * Math.pow(2 * t - 1, 2)) * Math.min(round, tailRound) + 0.004,
      lift =
        0.075 * Math.pow(Math.max(0, (t - 0.8) / 0.2), 2) +
        0.028 * Math.pow(Math.max(0, (0.1 - t) / 0.1), 2),
      tip = t > 0.78 ? 1 : 0,
      stripe = Math.abs(t - 0.62) < 0.012 ? 1 : 0;
    // top-left, top-right, base-left, base-right
    for (const [x, y] of [
      [-w, lift + 0.02],
      [w, lift + 0.02],
      [-w, lift],
      [w, lift],
    ]) {
      positions.push(x, y, z);
      const top = y > lift + 0.01;
      const c = !top
        ? [0.05, 0.05, 0.06]
        : tip
          ? [0.95, 0.38, 0.08]
          : stripe
            ? [0.1, 0.25, 0.55]
            : [0.9, 0.91, 0.9];
      colors.push(...c, 1);
    }
  }
  for (let n = 0; n < stations - 1; n++) {
    const a = n * 4,
      b = a + 4;
    indices.push(a, b, a + 1, a + 1, b, b + 1); // top
    indices.push(a + 2, a + 3, b + 2, a + 3, b + 3, b + 2); // base
    indices.push(a, a + 2, b, a + 2, b + 2, b); // left edge
    indices.push(a + 1, b + 1, a + 3, a + 3, b + 1, b + 3); // right edge
  }
  const data = new VertexData(),
    normals: number[] = [];
  VertexData.ComputeNormals(positions, indices, normals);
  Object.assign(data, { positions, indices, normals, colors });
  const mesh = new Mesh("touring-ski", scene);
  data.applyToMesh(mesh);
  const m = new StandardMaterial("ski-topsheet", scene);
  m.specularColor = new Color3(0.35, 0.35, 0.35);
  m.specularPower = 48;
  m.backFaceCulling = false;
  m.twoSidedLighting = true;
  mesh.material = m;
  return mesh;
}

/**
 * The skier's own skis and boots, standing on the snow in valley
 * space so they carve, edge and snowplough with the physics state.
 */
export class SkiRig {
  readonly root: TransformNode;
  private skis: TransformNode[] = [];
  constructor(scene: Scene, parent: TransformNode) {
    this.root = new TransformNode("skier-stance", scene);
    this.root.parent = parent;
    const shell = new StandardMaterial("ski-boot-shell", scene);
    shell.diffuseColor = new Color3(0.13, 0.14, 0.16);
    shell.specularColor = new Color3(0.3, 0.3, 0.32);
    const buckle = new StandardMaterial("boot-buckle", scene);
    buckle.diffuseColor = new Color3(0.75, 0.42, 0.12);
    buckle.specularColor = new Color3(0.6, 0.5, 0.4);
    const template = skiMesh(scene);
    for (const side of [-1, 1]) {
      const foot = new TransformNode("ski-foot", scene);
      foot.parent = this.root;
      foot.position.x = side * 0.13;
      const ski = side < 0 ? template : template.clone("touring-ski-right");
      ski.parent = foot;
      const boot = MeshBuilder.CreateBox(
        "ski-boot",
        { width: 0.13, height: 0.17, depth: 0.32 },
        scene,
      );
      boot.parent = foot;
      boot.position.set(0, 0.11, -0.02);
      boot.material = shell;
      const cuff = MeshBuilder.CreateCylinder(
        "boot-cuff",
        { height: 0.2, diameterTop: 0.13, diameterBottom: 0.15, tessellation: 14 },
        scene,
      );
      cuff.parent = foot;
      cuff.position.set(0, 0.27, -0.06);
      cuff.rotation.x = 0.25;
      cuff.material = shell;
      for (const y of [-0.06, 0.04]) {
        const strap = MeshBuilder.CreateBox(
          "boot-buckle",
          { width: 0.155, height: 0.018, depth: 0.05 },
          scene,
        );
        strap.parent = cuff;
        strap.position.set(0, y, 0.05);
        strap.material = buckle;
      }
      this.skis.push(foot);
    }
  }

  update(s: State, brake: boolean) {
    const on = s.stage === "ski";
    this.root.setEnabled(on);
    if (!on) return;
    const a = s.heading - s.routeBearing,
      // The stance sits a little ahead of the eye, as when leaning into the skis.
      x = s.x + Math.sin(a) * 1.0,
      z = s.z + Math.cos(a) * 1.0;
    this.root.position.set(x, groundHeight(x, z) + 0.01, z);
    this.root.rotation.set(Math.atan(grade(x, z, a)), a, 0);
    const plough = brake ? 0.24 : 0;
    for (const [n, foot] of this.skis.entries()) {
      const side = n === 0 ? -1 : 1;
      foot.rotation.set(0, -side * plough, -s.roll * 0.7 + side * plough * 0.6);
    }
  }
}
