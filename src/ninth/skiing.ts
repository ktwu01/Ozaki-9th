import {
  Scene,
  Mesh,
  MeshBuilder,
  VertexData,
  VertexBuffer,
  Color3,
  StandardMaterial,
  TransformNode,
} from "@babylonjs/core";
import { groundHeight } from "./terrain";
import type { State } from "./simulation";
export class SnowEffects {
  private trail: Mesh;
  private positions = new Float32Array(512 * 4 * 3);
  private count = 0;
  private previousTime = 0;
  private lastX = 0;
  private lastZ = 0;
  private powder: Mesh;
  private particles = Array.from({ length: 48 }, () => ({
    x: 0,
    y: 0,
    z: 0,
    life: 0,
    vx: 0,
  }));
  private matrices = new Float32Array(48 * 16);
  private cursor = 0;
  constructor(scene: Scene, parent: TransformNode) {
    this.trail = new Mesh("paired-ski-tracks", scene);
    this.trail.parent = parent;
    const data = new VertexData();
    data.positions = this.positions;
    data.normals = Array.from({ length: this.positions.length }, (_, n) =>
      n % 3 === 1 ? 1 : 0,
    );
    const indices: number[] = [];
    for (let n = 0; n < 511; n++)
      for (let side = 0; side < 2; side++) {
        const a = n * 4 + side * 2,
          b = a + 1,
          c = a + 4,
          d = c + 1;
        indices.push(a, b, c, b, d, c);
      }
    data.indices = indices;
    data.applyToMesh(this.trail, true);
    const track = new StandardMaterial("pressed-snow", scene);
    track.diffuseColor = new Color3(0.37, 0.52, 0.64);
    track.specularColor = Color3.Black();
    track.alpha = 0.32;
    this.trail.material = track;
    this.powder = MeshBuilder.CreateSphere(
      "snow-powder",
      { diameter: 0.14, segments: 3 },
      scene,
    );
    this.powder.parent = parent;
    const snow = new StandardMaterial("powder", scene);
    snow.diffuseColor = new Color3(0.85, 0.92, 0.98);
    snow.alpha = 0.22;
    this.powder.material = snow;
    this.powder.thinInstanceSetBuffer("matrix", this.matrices, 16, false);
  }
  reset() {
    this.positions.fill(0);
    this.trail.updateVerticesData(VertexBuffer.PositionKind, this.positions);
    this.count = 0;
    this.previousTime = 0;
    for (const p of this.particles) p.life = 0;
  }
  update(s: State, dt: number) {
    this.trail.setEnabled(s.stage === "ski");
    this.powder.setEnabled(s.stage === "ski");
    if (s.stage !== "ski") {
      if (s.elapsed < 1) this.reset();
      return;
    }
    if (s.skiTime < this.previousTime) this.reset();
    this.previousTime = s.skiTime;
    if (
      this.count === 0 ||
      Math.hypot(s.x - this.lastX, s.z - this.lastZ) > 2.2
    ) {
      const n = Math.min(511, this.count),
        angle = s.heading - s.routeBearing;
      for (let side = 0; side < 2; side++)
        for (let edge = 0; edge < 2; edge++) {
          const offset =
              (side === 0 ? -0.3 : 0.3) + (edge === 0 ? -0.055 : 0.055),
            x = s.x + Math.cos(angle) * offset,
            z = s.z - Math.sin(angle) * offset;
          const index = (n * 4 + side * 2 + edge) * 3;
          this.positions[index] = x;
          this.positions[index + 1] = groundHeight(x, z) + 0.025;
          this.positions[index + 2] = z;
        }
      // Park unused slots on the first point so they draw nothing.
      if (this.count === 0)
        for (let slot = 4; slot < 512 * 4; slot++)
          this.positions.copyWithin(slot * 3, (slot % 4) * 3, (slot % 4) * 3 + 3);
      this.count++;
      this.lastX = s.x;
      this.lastZ = s.z;
      this.trail.updateVerticesData(
        VertexBuffer.PositionKind,
        this.positions,
        false,
        false,
      );
    }
    if (s.speed > 2) {
      const p = this.particles[this.cursor++ % this.particles.length];
      p.x = s.x;
      p.z = s.z - 1;
      p.y = groundHeight(p.x, p.z) + 0.2;
      p.life = 0.7;
      p.vx = Math.sin(this.cursor * 17) * 2 - s.roll * 3;
    }
    for (let n = 0; n < this.particles.length; n++) {
      const p = this.particles[n];
      p.life = Math.max(0, p.life - dt);
      p.x += p.vx * dt;
      p.y += dt * 0.8;
      const offset = n * 16;
      this.matrices.fill(0, offset, offset + 16);
      const scale = p.life * 1.1;
      this.matrices[offset] =
        this.matrices[offset + 5] =
        this.matrices[offset + 10] =
          scale;
      this.matrices[offset + 12] = p.x;
      this.matrices[offset + 13] = p.y;
      this.matrices[offset + 14] = p.z;
      this.matrices[offset + 15] = 1;
    }
    this.powder.thinInstanceBufferUpdated("matrix");
    this.powder.thinInstanceRefreshBoundingInfo();
  }
}
