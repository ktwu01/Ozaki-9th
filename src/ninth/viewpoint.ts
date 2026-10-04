import {
  Color3,
  Color4,
  DynamicTexture,
  FreeCamera,
  Mesh,
  MeshBuilder,
  ParticleSystem,
  Scene,
  StandardMaterial,
  Vector3,
} from "@babylonjs/core";

export type View = "helmet" | "chase" | "far";
const order: View[] = ["helmet", "chase", "far"];
export const viewLabel: Record<View, string> = {
  helmet: "HELMET",
  chase: "CHASE",
  far: "FAR · METEOR",
};

function glow(scene: Scene, name: string) {
  const texture = new DynamicTexture(name, { width: 128, height: 128 }, scene, true);
  const ctx = texture.getContext(),
    g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.18, "rgba(255,255,255,.75)");
  g.addColorStop(0.5, "rgba(255,255,255,.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  texture.update();
  texture.hasAlpha = true;
  return texture;
}

// Third-person cameras for the fall. "Far" pulls back kilometres so the
// diver reads as a meteor: a white-hot core with a plasma or smoke trail.
export class Viewpoint {
  mode: View = "helmet";
  private zoom = 1;
  private flare: Mesh;
  private flareMaterial: StandardMaterial;
  private plasma: ParticleSystem;
  private smoke: ParticleSystem;
  private emitter = new Vector3();
  private trail = new Vector3();
  constructor(private scene: Scene) {
    const texture = glow(scene, "flare-glow");
    this.flare = MeshBuilder.CreatePlane("meteor-flare", { size: 1 }, scene);
    this.flare.billboardMode = Mesh.BILLBOARDMODE_ALL;
    this.flare.isPickable = false;
    this.flareMaterial = new StandardMaterial("meteor-flare", scene);
    this.flareMaterial.diffuseTexture = texture;
    this.flareMaterial.opacityTexture = texture;
    this.flareMaterial.emissiveColor = new Color3(1, 0.9, 0.8);
    this.flareMaterial.disableLighting = true;
    this.flareMaterial.fogEnabled = false;
    this.flareMaterial.alphaMode = 1; // additive
    this.flareMaterial.disableDepthWrite = true;
    this.flare.material = this.flareMaterial;
    this.flare.setEnabled(false);
    this.plasma = this.particles("plasma-trail", texture, ParticleSystem.BLENDMODE_ADD);
    this.plasma.color1 = new Color4(1, 0.82, 0.55, 1);
    this.plasma.color2 = new Color4(0.75, 0.55, 1, 1);
    this.plasma.colorDead = new Color4(0.25, 0.08, 0.35, 0);
    this.smoke = this.particles("smoke-flare", texture, ParticleSystem.BLENDMODE_STANDARD);
    this.smoke.color1 = new Color4(1, 0.42, 0.2, 0.75);
    this.smoke.color2 = new Color4(0.95, 0.3, 0.16, 0.6);
    this.smoke.colorDead = new Color4(0.75, 0.72, 0.7, 0);
    this.smoke.minLifeTime = 5;
    this.smoke.maxLifeTime = 8;
    this.smoke.emitRate = 120;
  }
  private particles(name: string, texture: DynamicTexture, blend: number) {
    const p = new ParticleSystem(name, 1500, this.scene);
    p.particleTexture = texture;
    p.blendMode = blend;
    p.emitter = this.emitter;
    p.minEmitBox = p.maxEmitBox = Vector3.Zero();
    p.emitRate = 240;
    p.minLifeTime = 1.2;
    p.maxLifeTime = 2.4;
    p.gravity = Vector3.Zero();
    p.updateSpeed = 1 / 60;
    return p;
  }
  cycle() {
    this.mode = order[(order.indexOf(this.mode) + 1) % order.length];
  }
  reset() {
    this.mode = "helmet";
    this.zoom = 1;
  }
  wheel(delta: number) {
    if (this.mode === "helmet") return;
    this.zoom = Math.max(0.2, Math.min(6, this.zoom * Math.exp(delta * 0.0012)));
  }

  /**
   * Moves the camera off the helmet when a third-person view is active.
   * `eye` is the helmet position already placed by the environment; `scale`
   * is metres per scene unit (4000 in orbit, 1 in the valley).
   */
  apply(
    camera: FreeCamera,
    options: {
      flying: boolean;
      scale: number;
      heat: number;
      smoke: boolean;
      lookX: number;
      lookY: number;
      floor?: (x: number, z: number) => number;
    },
  ) {
    const active = options.flying && this.mode !== "helmet";
    const eye = camera.position.clone(),
      yaw = camera.rotation.y;
    const far = active && this.mode === "far";
    this.flare.setEnabled(far);
    this.emitter.copyFrom(eye);
    const plasmaOn = far && options.heat > 0.03,
      smokeOn = far && options.smoke;
    if (plasmaOn !== this.plasma.isStarted()) plasmaOn ? this.plasma.start() : this.plasma.stop();
    if (smokeOn !== this.smoke.isStarted()) smokeOn ? this.smoke.start() : this.smoke.stop();
    if (!active) return false;
    // Chase stays at human scale in both scenes (props near the camera are
    // metre-sized even in orbit); far is kilometres of real distance.
    const distance =
      this.mode === "chase"
        ? 7 * this.zoom
        : ((options.scale > 1 ? 30000 : 1400) * this.zoom) / options.scale;
    const orbit = yaw + (this.mode === "far" ? 2.1 : Math.PI) + options.lookX * 4,
      pitch = Math.max(0.06, (this.mode === "far" ? 0.32 : 0.22) + options.lookY * 2.5);
    camera.position.set(
      eye.x + Math.sin(orbit) * Math.cos(pitch) * distance,
      eye.y + Math.sin(pitch) * distance,
      eye.z + Math.cos(orbit) * Math.cos(pitch) * distance,
    );
    if (options.floor) {
      const clearance = this.mode === "far" ? 25 : 1.5,
        ground = options.floor(camera.position.x, camera.position.z) + clearance;
      camera.position.y = Math.max(camera.position.y, ground);
    }
    camera.setTarget(eye);
    // The flare keeps a readable size on screen at any distance.
    const size = distance * (0.018 + options.heat * 0.03);
    this.flare.position.copyFrom(eye);
    this.flare.scaling.setAll(size);
    this.flareMaterial.emissiveColor.set(1, 0.75 + 0.2 * (1 - options.heat), 0.55 + 0.4 * (1 - options.heat));
    // Trail: in orbit the diver is fixed in scene space, so particles stream
    // back along the flight path; in the valley they stay where emitted.
    this.trail.set(-Math.sin(yaw), 0.22, -Math.cos(yaw)).normalize();
    const stream = options.scale > 1 ? distance * 0.5 : 0;
    for (const p of [this.plasma, this.smoke]) {
      p.direction1 = this.trail.scale(stream * 0.9);
      p.direction2 = this.trail.scale(stream * 1.1);
      p.minEmitPower = p.maxEmitPower = 1;
    }
    this.plasma.minSize = distance * 0.006 * (1 + options.heat * 2);
    this.plasma.maxSize = distance * 0.014 * (1 + options.heat * 2);
    this.smoke.minSize = Math.max(1.5, distance * 0.009);
    this.smoke.maxSize = this.smoke.minSize * 2.5;
    return true;
  }
}
