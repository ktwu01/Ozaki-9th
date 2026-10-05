import {
  Scene,
  Mesh,
  StandardMaterial,
  Color3,
  Vector3,
  TransformNode,
  FreeCamera,
  SceneLoader,
  ShadowGenerator,
  DirectionalLight,
} from "@babylonjs/core";
import { groundHeight } from "./terrain";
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
import { createStarship, orbitSun } from "./starship";
import { doorway, diverOffset, diverSpin, eyeHeight, hullShot } from "./departure";
import { isLocal, orbitEye, placeHelmet } from "./flight-camera";
import { SkiRig } from "./ski-gear";
import { createSkiCourse } from "./ski-course";
import type { State } from "./simulation";
export function material(scene: Scene, name: string, hex: string) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = new Color3(0.06, 0.07, 0.08);
  return m;
}
const smooth = (a: number, b: number, t: number) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export class Environment {
  readonly orbital: TransformNode;
  readonly valley: TransformNode;
  readonly suit: TransformNode;
  readonly airlock: TransformNode;
  /** Starship and its airlock; moves away from the diver after the jump. */
  readonly ship: TransformNode;
  readonly viewpoint: Viewpoint;
  private readiness?: Promise<void>;
  private arrivalAngle = Math.atan2(55, 110);
  private landscape: Landscape;
  private cloudSea: ReturnType<typeof createCloudSea>;
  private warming = false;
  private snowEffects: SnowEffects;
  private skiRig: SkiRig;
  private modelReady?: Promise<void>;
  private equipment = new Map<string, TransformNode>();
  private hands: TransformNode;
  private wings: Mesh;
  private glove: StandardMaterial;
  private orbit: ReturnType<typeof createOrbit>;
  private plasma: ReturnType<typeof createPlasma>;
  private textureReady: Promise<void>;
  private sky: Mesh;
  constructor(
    private scene: Scene,
    camera: FreeCamera,
  ) {
    const steel = material(scene, "steel", "#5f6b71"),
      dark = material(scene, "thermal-tiles", "#10171e"),
      white = material(scene, "pressure-suit", "#d6d9d6"),
      orange = material(scene, "seams", "#cf662e");
    steel.specularColor.set(0.45, 0.48, 0.5);
    white.specularColor.set(0.06, 0.06, 0.06);
    white.diffuseColor.set(0.5, 0.53, 0.55);
    this.glove = white;
    this.orbital = new TransformNode("orbital-scale", scene);
    this.valley = new TransformNode("local-metres", scene);
    this.sky = createSky(scene, camera);

    this.orbit = createOrbit(scene, this.orbital);
    this.textureReady = this.orbit.ready;
    this.plasma = createPlasma(scene, camera);
    this.ship = new TransformNode("starship", scene);
    this.airlock = new TransformNode("airlock", scene);
    this.airlock.parent = this.ship;
    this.airlock.scaling.setAll(0.7);
    this.airlock.position.set(0, 0, -3);
    createStarship(scene, this.ship);
    this.suit = new TransformNode("reentry-suit", scene);
    const gear = createGear(scene, camera, { white, dark, steel, orange });
    this.hands = gear.hands;
    this.wings = gear.wings;
    this.landscape = new Landscape(scene, this.valley);
    this.cloudSea = createCloudSea(scene, this.valley);
    this.viewpoint = new Viewpoint(scene);
    this.snowEffects = new SnowEffects(scene, this.valley);
    this.skiRig = new SkiRig(scene, this.valley);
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
    createSkiCourse(this.scene, this.valley, this.landscape.material);
  }
  private async loadModels() {
    const results = await Promise.all(
      ["suit", "airlock", "cornice"].map((name) =>
        SceneLoader.ImportMeshAsync("", "models/", `${name}.glb`, this.scene),
      ),
    );
    for (const [index, parent] of [this.suit, this.airlock].entries()) {
      for (const node of parent.getChildren()) node.dispose();
      results[index].meshes[0].parent = parent;
    }
    const sun = this.scene.getLightByName("sun") as DirectionalLight;
    // Shadows cover the doorway: the suit and the airlock it stands in.
    sun.position.set(orbitSun[0] * 16, orbitSun[1] * 16, -3 + orbitSun[2] * 16);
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
    for (const name of ["WingLeft", "WingRight", "SkiLeft", "SkiRight"])
      this.equipment.get(name)?.setEnabled(false);
    const cornice = results[2].meshes[0].clone(
      "wind-snow-cornice",
      this.valley,
    )!;
    cornice.scaling.multiplyInPlace(new Vector3(50, 25, 25));
    cornice.position.set(190, groundHeight(190, 3300), 3300);
    cornice.setEnabled(true);
    results[2].meshes[0].setEnabled(false);
  }

  update(
    s: State,
    camera: FreeCamera,
    lowMotion: boolean,
    lookX: number,
    lookY: number,
    dt: number,
    brake = false,
  ) {
    if (this.warming) return;
    this.snowEffects.update(s, dt);
    // The cloud sea stands high for the reveal, then settles into the low
    // valleys slowly enough not to be seen moving.
    this.cloudSea.update(dt, s.stage === "wingsuit" ? 5900 - 1450 * smooth(0, 40, s.time) : s.stage === "ski" ? 4450 : 5900);
    const local = isLocal(s);
    this.valley.setEnabled(local);
    this.sky.setEnabled(local);
    this.orbital.setEnabled(!local);
    const hull = s.stage === "tumble" && s.time < hullShot;
    this.ship.setEnabled(s.stage === "airlock" || s.stage === "tumble");
    this.suit.setEnabled(s.stage === "airlock" || hull);
    const helmet = ["reentry", "skip", "cloud", "wingsuit"].includes(s.stage) || (s.stage === "tumble" && !hull);
    this.hands.setEnabled(helmet);
    this.wings.setEnabled(s.stage === "wingsuit");
    // Stratocumulus builds over the approach as the diver comes down.
    this.orbit.update(s.altitude, smooth(100000, 50000, s.altitude));
    const hot =
      s.stage === "reentry"
        ? Math.min(1, s.time / 8)
        : s.stage === "skip"
          ? 0.8
          : s.stage === "cloud"
            ? Math.max(0, 1 - s.time / 9)
            : 0;
    const shock = s.stage === "skip" && s.skipUsed && s.skipArc < 0.6 ? 1 - s.skipArc / 0.6 : 0;
    this.plasma.update(s.elapsed, hot, lowMotion ? shock * 0.3 : shock);
    // The leading edges of the gloves glow pink inside the sheath.
    this.glove.emissiveColor.set(0.9 * hot, 0.42 * hot, 0.55 * hot);
    const sun = this.scene.getLightByName("sun") as DirectionalLight;
    if (local) sun.direction.set(-sunDirection[0], -sunDirection[1], -sunDirection[2]);
    else sun.direction.set(-orbitSun[0], -orbitSun[1], -orbitSun[2]);
    placeHelmet(camera, s, { x: lookX, y: lookY, lowMotion });
    if (local) {
      this.scene.fogMode = Scene.FOGMODE_EXP2;
      this.scene.fogDensity = 0.00004;
      this.scene.fogColor.set(0.66, 0.76, 0.87);
    } else this.scene.fogMode = Scene.FOGMODE_NONE;
    this.placeShip(s);
    this.skiRig.update(s, brake);
    this.thirdPerson(s, camera, local, hot, lookX, lookY);
  }

  showArrival(camera: FreeCamera, dt: number, lowMotion: boolean) {
    if (!lowMotion && !document.hidden) this.arrivalAngle += dt * 0.018;
    this.ship.setEnabled(true);
    this.ship.position.setAll(0);
    this.suit.setEnabled(false);
    this.hands.setEnabled(false);
    this.wings.setEnabled(false);
    const distance = Math.max(1, 1.3 / this.scene.getEngine().getAspectRatio(camera));
    const radius = Math.hypot(55, 110) * distance;
    camera.position.set(
      -12 + Math.sin(this.arrivalAngle) * radius,
      35 * distance,
      -7 + Math.cos(this.arrivalAngle) * radius,
    );
    camera.setTarget(new Vector3(-12, -12, -7));
  }

  // Before the jump the ship sits at the origin; on the hull shot the suit
  // leaves it; afterwards the ship is placed relative to the helmet so it
  // recedes overhead while the diver tumbles toward Earth.
  private placeShip(s: State) {
    const t = s.stage === "tumble" ? s.time : 0,
      [ox, oy, oz] = diverOffset(t),
      [rx, ry, rz] = diverSpin(t);
    this.suit.position.set(doorway.x + ox, doorway.y + oy, doorway.z + oz);
    this.suit.rotation.set(rx, ry, rz);
    if (s.stage === "tumble" && t >= hullShot)
      this.ship.position.set(
        orbitEye.x - this.suit.position.x,
        orbitEye.y - this.suit.position.y - eyeHeight,
        orbitEye.z - this.suit.position.z,
      );
    else this.ship.position.setAll(0);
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
      flying: flying && !(s.stage === "tumble" && s.time < hullShot),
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
    for (const m of [this.hands, this.wings]) m.setEnabled(false);
    this.skiRig.root.setEnabled(false);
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
