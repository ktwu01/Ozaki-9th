import { Mesh, Scene, ShaderMaterial, TransformNode, VertexData } from "@babylonjs/core";
import { ElevationGrid } from "./elevation";
import { LightBake, Scenery } from "./scenery";
import { mountainMaterial } from "./mountain-material";

// Builds every terrain surface after the DEM loads: the run, the measured
// Khumbu tile and a procedural ring of ranges out to the horizon.
export class Landscape {
  readonly material: ShaderMaterial;
  private scenery?: Scenery;
  constructor(
    private scene: Scene,
    private parent: TransformNode,
  ) {
    this.material = mountainMaterial(scene);
    this.material.backFaceCulling = false;
  }

  build(elevation: ElevationGrid) {
    const scenery = (this.scenery = new Scenery(elevation)),
      bake = new LightBake(scenery),
      h = (x: number, z: number) => scenery.height(x, z);
    // Skiable valley: 10 m cells where the player is close to the ground.
    this.grid("valley-near", 161, 491, (c, r) => [-800 + c * 10, -1000 + r * 10], h, bake);
    // The ski run needs 5 m cells to carry rollers, the bowl and serac walls;
    // the flanking slopes share its rows so the seams have no cracks.
    this.grid("ski-run", 121, 361, (c, r) => [-300 + c * 5, 3900 + r * 5], h, bake);
    for (const side of [-1, 1])
      this.grid("ski-flank", 51, 361, (c, r) => [side * (300 + c * 10), 3900 + r * 5], h, bake);
    this.grid("valley-end", 161, 181, (c, r) => [-800 + c * 10, 5700 + r * 10], h, bake);
    this.grid("valley-far", 81, 181, (c, r) => [-800 + c * 20, 7500 + r * 80], h, bake);
    for (const side of [-1, 1])
      this.grid(
        "khumbu-ridges",
        201,
        300,
        (c, r) => [side * (800 + c * 66), -1000 + (r * 23000) / 299],
        h,
        bake,
      );
    // Overlap the measured tile and cover the approach behind it. The outer
    // edge stays beyond the far clip even from the far-camera view.
    this.grid(
      "distant-ranges",
      769,
      220,
      (c, r) => {
        const a = (c / 768) * Math.PI * 2,
          radius = 1000 * Math.pow(180000 / 1000, r / 219);
        return [Math.cos(a) * radius, 3000 + Math.sin(a) * radius];
      },
      (x, z) => {
        const inset = Math.max(0, Math.min(x + 14000, 14000 - x, z + 1000, 22000 - z));
        // Bury overlapping coarse triangles, tapering to the same height at
        // the measured tile boundary so the overlap cannot form a cliff.
        const t = Math.min(1, inset / 800);
        return h(x, z) - 120 * t * t * (3 - 2 * t);
      },
      bake,
    );
  }

  heightAt(x: number, z: number) {
    return this.scenery?.height(x, z) ?? 0;
  }

  private grid(
    name: string,
    columns: number,
    rows: number,
    at: (column: number, row: number) => [number, number],
    height: (x: number, z: number) => number,
    bake: LightBake,
  ) {
    const positions = new Float32Array(columns * rows * 3),
      indices: number[] = [];
    for (let r = 0, i = 0; r < rows; r++)
      for (let c = 0; c < columns; c++, i += 3) {
        const [x, z] = at(c, r);
        positions[i] = x;
        positions[i + 1] = height(x, z);
        positions[i + 2] = z;
      }
    for (let r = 0; r < rows - 1; r++)
      for (let c = 0; c < columns - 1; c++) {
        const a = r * columns + c,
          b = a + 1,
          d = a + columns,
          e = d + 1;
        indices.push(a, b, d, b, e, d);
      }
    const normals: number[] = [];
    VertexData.ComputeNormals(positions, indices, normals);
    // Ensure upward-facing normals regardless of winding.
    for (let n = 1; n < normals.length; n += 3)
      if (normals[n] < 0) {
        normals[n - 1] *= -1;
        normals[n] *= -1;
        normals[n + 1] *= -1;
      }
    const data = new VertexData();
    data.positions = positions;
    data.indices = indices;
    data.normals = normals;
    data.colors = bake.colors(positions);
    const mesh = new Mesh(name, this.scene);
    data.applyToMesh(mesh);
    mesh.parent = this.parent;
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    return mesh;
  }
}
