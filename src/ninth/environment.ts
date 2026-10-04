import {
  Scene,
  Mesh,
  MeshBuilder,
  StandardMaterial,
  Color3,
  Vector3,
  VertexData,
  TransformNode,
  Texture,
  DynamicTexture,
  FreeCamera,
  SceneLoader,
  ShadowGenerator,
  ShaderMaterial,
  DirectionalLight,
} from "@babylonjs/core";
import { obstacles, groundHeight } from "./terrain";
import "@babylonjs/loaders/glTF";
import { ElevationGrid } from "./elevation";
import { SnowEffects } from "./skiing";
import { createOrbit } from "./orbit";
import { createPlasma } from "./plasma";
import { Landscape } from "./landscape";
import { createSky } from "./sky";
import { createCloudSea } from "./cloud-sea";
import { Viewpoint } from "./viewpoint";
import { createGear } from "./first-person-gear";
import { sunDirection } from "./scenery";
import type { State } from "./simulation";
export function material(scene: Scene, name: string, hex: string) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = new Color3(0.06, 0.07, 0.08);
  return m;
}
export class Environment {
  readonly orbital: TransformNode;
  readonly valley: TransformNode;
  readonly suit: TransformNode;
  readonly airlock: TransformNode;
  readonly viewpoint: Viewpoint;
  private readiness?: Promise<void>;
  private landscape: Landscape;
  private cloudSea: ReturnType<typeof createCloudSea>;
  private rock: StandardMaterial;
  private warming = false;
  private snowEffects: SnowEffects;
  private modelReady?: Promise<void>;
  private equipment = new Map<string, TransformNode>();
  private hands: TransformNode;
  private shell!: TransformNode;
  private helmet!: TransformNode;
  private wings: Mesh;
  private skis: Mesh[];
  private orbit: ReturnType<typeof createOrbit>;
  private plasma: ReturnType<typeof createPlasma>;
  private textureReady: Promise<void>;
  private cloudTexture: DynamicTexture;
  private cloudLayers: Mesh[] = [];
  private sky: Mesh;
  constructor(
    private scene: Scene,
    camera: FreeCamera,
  ) {
    const snow = material(scene, "snow", "#d6e4eb"),
      rock = material(scene, "rock", "#2a2522"),
      ice = material(scene, "ice", "#98c9df"),
      steel = material(scene, "steel", "#5f6b71"),
      dark = material(scene, "thermal-tiles", "#10171e"),
      white = material(scene, "pressure-suit", "#d6d9d6"),
      orange = material(scene, "seams", "#cf662e");
    steel.specularColor.set(0.45, 0.48, 0.5);
    white.specularColor.set(0.06, 0.06, 0.06);
    white.diffuseColor.set(0.5, 0.53, 0.55);
    this.rock = rock;
    this.orbital = new TransformNode("orbital-scale", scene);
    this.valley = new TransformNode("local-metres", scene);
    this.sky = createSky(scene, camera);

    this.orbit = createOrbit(scene, this.orbital);
    this.textureReady = this.orbit.ready;
    this.plasma = createPlasma(scene, camera);
    this.airlock = new TransformNode("airlock", scene);
    this.airlock.scaling.setAll(0.7);
    this.suit = new TransformNode("reentry-suit", scene);
    const gear = createGear(scene, camera, { white, dark, steel, orange });
    this.hands = gear.hands;
    this.wings = gear.wings;
    this.skis = gear.skis;
    this.landscape = new Landscape(scene, this.valley);
    this.cloudSea = createCloudSea(scene, this.valley);
    this.viewpoint = new Viewpoint(scene);
    for (const o of obstacles) {
      const m = MeshBuilder.CreateCylinder(
        "rock-face",
        {
          height: o.height,
          diameterTop: o.radius * 0.8,
          diameterBottom: o.radius * 2,
          tessellation: 9,
        },
        scene,
      );
      m.position.set(o.x, groundHeight(o.x, o.z) + o.height / 2, o.z);
      m.parent = this.valley;
      m.material = o.height > 200 ? ice : rock;
    }
    this.cloudTexture = new DynamicTexture(
      "cloud-falloff",
      { width: 128, height: 128 },
      scene,
      false,
    );
    const ctx = this.cloudTexture.getContext();
    const grad = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, "rgba(240,247,255,.85)");
    grad.addColorStop(0.45, "rgba(235,243,251,.6)");
    grad.addColorStop(1, "rgba(230,240,250,0)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    this.cloudTexture.update();
    this.cloudTexture.hasAlpha = true;
    const cloud = material(scene, "cloud", "#ffffff");
    cloud.diffuseTexture = this.cloudTexture;
    cloud.opacityTexture = this.cloudTexture;
    cloud.emissiveColor.set(0.3, 0.34, 0.4);
    cloud.backFaceCulling = false;
    cloud.alpha = 0.35;
    for (let n = 0; n < 24; n++) {
      const m = MeshBuilder.CreatePlane("cloud-bank", { size: 1900 }, scene);
      m.parent = this.valley;
      m.position.set(
        Math.sin(n * 8) * 2200,
        6600 + (n % 2) * 1300,
        Math.floor(n / 2) * 800 - 1000,
      );
      m.rotation.x = Math.PI / 2;
      m.material = cloud;
      this.cloudLayers.push(m);
    }
    this.snowEffects = new SnowEffects(scene, this.valley);
  }
  ready() {
    this.readiness ??= this.prepare();
    return this.readiness;
  }
  private async prepare() {
    await this.textureReady;
    this.modelReady ??= Promise.all([
      this.loadModels(),
      this.loadElevation(),
    ]).then(() => {});
    await this.modelReady;
    this.warming = true;
    const previousFog = this.scene.fogMode;
    for (const fog of [Scene.FOGMODE_NONE, Scene.FOGMODE_EXP2]) {
      this.scene.fogMode = fog;
      await Promise.all(
        this.scene.meshes.map((mesh) =>
          mesh.material?.forceCompilationAsync(mesh),
        ),
      );
    }
    this.scene.fogMode = previousFog;
    this.warming = false;
    await this.scene.whenReadyAsync();
  }
  private async loadElevation() {
    this.landscape.build(await ElevationGrid.load());
  }
  private async loadModels() {
    const results = await Promise.all(
      ["suit", "airlock", "icewall", "rock", "cornice"].map((name) =>
        SceneLoader.ImportMeshAsync("", "models/", `${name}.glb`, this.scene),
      ),
    );
    for (const [index, parent] of [this.suit, this.airlock].entries()) {
      for (const node of parent.getChildren()) node.dispose();
      results[index].meshes[0].parent = parent;
    }
    const sun = this.scene.getLightByName("sun") as DirectionalLight;
    sun.position.set(8, 10, -14);
    sun.shadowMinZ = 0.1;
    sun.shadowMaxZ = 60;
    sun.shadowFrustumSize = 18;
    const shadows = new ShadowGenerator(2048, sun);
    shadows.usePercentageCloserFiltering = true;
    shadows.bias = 0.0005;
    shadows.normalBias = 0.015;
    for (const root of [this.suit, this.airlock])
      for (const mesh of root.getChildMeshes()) {
        mesh.receiveShadows = true;
        shadows.addShadowCaster(mesh, false);
      }
    for (const node of results[0].transformNodes)
      this.equipment.set(node.name, node);
    this.shell = this.equipment.get("Shell")!;
    this.helmet = this.equipment.get("Helmet")!;
    for (const name of ["WingLeft", "WingRight", "SkiLeft", "SkiRight"])
      this.equipment.get(name)?.setEnabled(false);
    for (const mesh of this.valley.getChildMeshes())
      if (mesh.name === "rock-face") mesh.dispose();
    for (const [n, o] of obstacles.entries()) {
      if (o.height > 200) continue;
      const source = results[o.height > 200 ? 2 : 3].meshes[0],
        clone = source.clone(`route-prop-${n}`, this.valley)!;
      clone.scaling.multiplyInPlace(
        new Vector3(o.radius, o.height / 1.6, o.radius),
      );
      clone.position.set(o.x, groundHeight(o.x, o.z), o.z);
      clone.setEnabled(true);
      for (const mesh of clone.getChildMeshes()) mesh.material = this.rock;
    }
    const cornice = results[4].meshes[0].clone(
      "wind-snow-cornice",
      this.valley,
    )!;
    cornice.scaling.multiplyInPlace(new Vector3(50, 25, 25));
    cornice.position.set(190, groundHeight(190, 3300), 3300);
    cornice.setEnabled(true);
    for (let n = 2; n < results.length; n++)
      results[n].meshes[0].setEnabled(false);
  }

  update(
    s: State,
    camera: FreeCamera,
    lowMotion: boolean,
    lookX: number,
    lookY: number,
    dt: number,
  ) {
    if (this.warming) return;
    this.snowEffects.update(s, dt);
    this.cloudSea.update(dt);
    const local =
      ["wingsuit", "ski"].includes(s.stage) ||
      (s.stage === "cloud" && s.altitude < 13000) ||
      (s.stage === "failed" && s.altitude < 13000);
    this.valley.setEnabled(local);
    for (const cloud of this.cloudLayers) cloud.setEnabled(s.stage === "cloud");
    this.sky.setEnabled(local);
    this.orbital.setEnabled(!local);
    this.airlock.setEnabled(
      s.stage === "airlock" || (s.stage === "tumble" && s.time < 5),
    );
    const third =
      s.stage === "airlock" || (s.stage === "tumble" && s.time < 3.5);
    this.suit.setEnabled(third);
    this.hands.setEnabled(s.stage === "wingsuit");
    this.wings.setEnabled(s.stage === "wingsuit");
    this.skis.forEach((m) => m.setEnabled(s.stage === "ski"));
    this.orbit.update(s.altitude);
    const hot =
      s.stage === "reentry"
        ? Math.min(1, s.time / 8)
        : s.stage === "skip"
          ? 0.8
          : s.stage === "cloud"
            ? Math.max(0, 1 - s.time / 9)
            : 0;
    this.plasma.update(s.elapsed, hot);
    const sun = this.scene.getLightByName("sun") as DirectionalLight;
    if (local) sun.direction.set(-sunDirection[0], -sunDirection[1], -sunDirection[2]);
    else sun.direction.set(-0.5, -0.8, 0.4);
    if (local) {
      camera.position.set(s.x, s.altitude, s.z);
      camera.rotation.set(0.06 + lookY, lookX + s.heading - s.routeBearing, 0);
      this.scene.fogMode = Scene.FOGMODE_EXP2;
      this.scene.fogDensity = s.stage === "cloud" ? 0.0006 : 0.00004;
      this.scene.fogColor.set(0.66, 0.76, 0.87);
    } else {
      camera.position.set(0, 0, -8);
      camera.rotation.set(
        0.18 + lookY + (s.stage === "cloud" ? Math.min(0.3, s.time * 0.01) : 0),
        lookX,
        0,
      );
      this.scene.fogMode = Scene.FOGMODE_NONE;
    }
    const departure = s.stage === "tumble" ? Math.min(1, s.time / 3.5) : 0;
    const lift =
      s.stage === "tumble"
        ? 0.3 * Math.sin(Math.min(1, s.time / 0.8) * Math.PI) -
          Math.max(0, s.time - 0.8) * 0.12
        : 0;
    this.suit.position.set(0, -0.81 + lift, -3.6 + departure * 12);
    this.suit.rotation.set(Math.max(0, departure - 0.25) * 0.35, 0, 0);
    this.airlock.position.set(0, 0, -3);
    if (s.stage === "tumble") {
      const travel = Math.min(3.5, Math.max(0, s.time - 1)) * 4;
      camera.position.z = -8 + travel;
    }
    this.thirdPerson(s, camera, local, hot, lookX, lookY);
  }

  private thirdPerson(
    s: State,
    camera: FreeCamera,
    local: boolean,
    hot: number,
    lookX: number,
    lookY: number,
  ) {
    const flying = ["tumble", "reentry", "skip", "cloud", "wingsuit", "ski"].includes(s.stage);
    const helmet = camera.position.clone(),
      yaw = camera.rotation.y;
    const outside = this.viewpoint.apply(camera, {
      flying: flying && !(s.stage === "tumble" && s.time < 3.5),
      scale: local ? 1 : 4000,
      heat: hot,
      smoke: s.stage === "wingsuit" || (s.stage === "cloud" && local),
      lookX,
      lookY,
      floor: local ? (x, z) => this.landscape.heightAt(x, z) : undefined,
    });
    if (!outside) {
      for (const name of ["WingLeft", "WingRight", "SkiLeft", "SkiRight"])
        this.equipment.get(name)?.setEnabled(false);
      return;
    }
    for (const m of [this.hands, this.wings, ...this.skis]) m.setEnabled(false);
    this.plasma.update(s.elapsed, 0);
    // The suit model stands in for the diver: prone in flight, upright on skis.
    const prone = s.stage !== "ski";
    this.suit.setEnabled(this.viewpoint.mode === "chase");
    this.suit.position.copyFrom(helmet);
    this.suit.position.y -= prone ? 0.2 : 0.8;
    this.suit.rotation.set(prone ? Math.PI / 2 - 0.25 : 0, yaw, -s.roll * 0.6);
    for (const name of ["WingLeft", "WingRight"])
      this.equipment.get(name)?.setEnabled(s.stage === "wingsuit");
    for (const name of ["SkiLeft", "SkiRight"])
      this.equipment.get(name)?.setEnabled(s.stage === "ski");
  }
}
