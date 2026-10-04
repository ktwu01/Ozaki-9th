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
import { terrainGrid, obstacles, groundHeight } from "./terrain";
import "@babylonjs/loaders/glTF";
import { ElevationGrid } from "./elevation";
import { SnowEffects } from "./skiing";
import { createOrbit } from "./orbit";
import { createPlasma } from "./plasma";
import { mountainMaterial } from "./mountain-material";
import type { State } from "./simulation";
export function material(scene: Scene, name: string, hex: string) {
  const m = new StandardMaterial(name, scene);
  m.diffuseColor = Color3.FromHexString(hex);
  m.specularColor = new Color3(0.06, 0.07, 0.08);
  return m;
}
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
let measuredElevation: ElevationGrid | undefined;
function mountainHeight(x: number, z: number) {
  const base = groundHeight(x, z);
  const shoulder = Math.max(0, Math.abs(x) - 800);
  const rise = 1 - Math.exp((-shoulder * shoulder) / 1000000);
  if (measuredElevation)
    return base + rise * (measuredElevation.sample(x, z) - base);
  const peaks = [
    [1300, 13000, 3750, 2400],
    [-4800, 15500, 3300, 3200],
    [5700, 10500, 2900, 2700],
    [-1800, 5800, 1800, 1900],
    [1600, 3000, 1250, 1700],
  ];
  let height = 700;
  for (const [px, pz, h, w] of peaks)
    height = Math.max(
      height,
      h * Math.exp(-Math.abs(x - px) / w - Math.abs(z - pz) / (w * 1.7)),
    );
  const ridges =
    Math.abs(Math.sin(x * 0.0013 + z * 0.0007)) * 280 +
    Math.abs(Math.sin(x * 0.0037 - z * 0.0012)) * 95 +
    Math.sin(x * 0.018 + z * 0.009) * 18;
  return base + rise * (height + ridges);
}
export class Environment {
  readonly orbital: TransformNode;
  readonly valley: TransformNode;
  readonly suit: TransformNode;
  readonly airlock: TransformNode;
  private readiness?: Promise<void>;
  private backdrops: Mesh[] = [];
  private warming = false;
  private snowEffects: SnowEffects;
  private modelReady?: Promise<void>;
  private equipment = new Map<string, TransformNode>();
  private hands: TransformNode;
  private shell!: TransformNode;
  private helmet!: TransformNode;
  private wings: Mesh;
  private skis: Mesh[] = [];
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
      rock = material(scene, "rock", "#4d5864"),
      ice = material(scene, "ice", "#98c9df"),
      steel = material(scene, "steel", "#5f6b71"),
      dark = material(scene, "thermal-tiles", "#10171e"),
      white = material(scene, "pressure-suit", "#d6d9d6"),
      orange = material(scene, "seams", "#cf662e");
    steel.specularColor.set(0.45, 0.48, 0.5);
    white.specularColor.set(0.06, 0.06, 0.06);
    white.diffuseColor.set(0.5, 0.53, 0.55);
    this.orbital = new TransformNode("orbital-scale", scene);
    this.valley = new TransformNode("local-metres", scene);
    this.sky = MeshBuilder.CreateSphere(
      "high-altitude-sky",
      { diameter: 30000, segments: 24 },
      scene,
    );
    this.sky.parent = camera;
    const skyMat = new ShaderMaterial(
      "mountain-sky",
      scene,
      {
        vertexSource: `precision highp float;attribute vec3 position;uniform mat4 worldViewProjection;varying vec3 direction;void main(){direction=normalize(position);gl_Position=worldViewProjection*vec4(position,1.);}`,
        fragmentSource: `precision highp float;varying vec3 direction;void main(){vec3 d=normalize(direction);float height=max(0.,d.y);vec3 color=mix(vec3(.66,.76,.84),vec3(.16,.34,.53),pow(height,.45));float sun=pow(max(0.,dot(d,normalize(vec3(.4,.6,1.)))),700.);gl_FragColor=vec4(color+sun*.6,1.);}`,
      },
      { attributes: ["position"], uniforms: ["worldViewProjection"] },
    );
    skyMat.backFaceCulling = false;
    skyMat.disableDepthWrite = true;
    this.sky.material = skyMat;

    this.orbit = createOrbit(scene, this.orbital);
    this.textureReady = this.orbit.ready;
    this.plasma = createPlasma(scene, camera);
    this.airlock = new TransformNode("airlock", scene);
    this.airlock.scaling.setAll(0.7);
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
    this.suit = new TransformNode("reentry-suit", scene);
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
    this.hands = new TransformNode("helmet-hands", scene);
    this.hands.parent = camera;
    for (const side of [-1, 1]) {
      const sleeve = capsule(
        "forearm",
        0.8,
        0.13,
        side * 0.65,
        -0.83,
        0.7,
        white,
        this.hands,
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
        this.hands,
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
          this.hands,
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
        this.hands,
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
        this.hands,
      );
      cuff.rotation.x = Math.PI / 2;
    }
    this.wings = geometry(
      scene,
      "tensioned-wings",
      [
        -1.3, -0.6, 0.9, -0.25, -0.95, 0.8, -0.2, -1.1, -0.2, 1.3, -0.6, 0.9,
        0.25, -0.95, 0.8, 0.2, -1.1, -0.2,
      ],
      [0, 1, 2, 3, 5, 4],
    );
    this.wings.parent = camera;
    this.wings.material = white;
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
      this.skis.push(ski);
    }
    const grid = terrainGrid();
    const floor = geometry(scene, "snow-valley", grid.positions, grid.indices);
    floor.parent = this.valley;
    floor.material = mountainMaterial(scene,this.orbit.region);
    for (const side of [-1, 1]) {
      const positions: number[] = [],
        indices: number[] = [],
        colors: number[] = [];
      const cols = 100,
        rows = 130;
      for (let row = 0; row <= rows; row++)
        for (let col = 0; col <= cols; col++) {
          const x = side * (800 + col * 132),
            z = -1000 + (row * 23000) / rows;
          const y = mountainHeight(x, z);
          positions.push(x, y, z);
          const relief = mountainHeight(x + 15, z) - y;
          const snowy = y > 6500 || Math.abs(relief) < 11;
          const shade = 0.85 + 0.15 * Math.sin(z * 0.003 + x * 0.009);
          const c = snowy
            ? new Color3(0.78 * shade, 0.85 * shade, 0.9 * shade)
            : new Color3(0.24 * shade, 0.29 * shade, 0.33 * shade);
          colors.push(c.r, c.g, c.b, 1);
        }
      for (let row = 0; row < rows; row++)
        for (let col = 0; col < cols; col++) {
          const a = row * (cols + 1) + col,
            b = a + 1,
            c = a + cols + 1,
            d = c + 1;
          indices.push(
            ...(side === 1 ? [a, b, c, b, d, c] : [a, c, b, b, c, d]),
          );
        }
      const mountain = geometry(
        scene,
        "Himalayan-ridges",
        positions,
        indices,
        colors,
      );
      this.backdrops.push(mountain);
      mountain.parent = this.valley;
      mountain.material = floor.material;
    }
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
    measuredElevation = await ElevationGrid.load();
    for (const mesh of this.backdrops) {
      const positions = Array.from(mesh.getVerticesData("position")!),
        indices = Array.from(mesh.getIndices()!),
        normals: number[] = [],
        colors: number[] = [];
      for (let n = 0; n < positions.length; n += 3) {
        const x = positions[n],
          z = positions[n + 2];
        positions[n + 1] = mountainHeight(x, z);
        const snow =
          positions[n + 1] > 6500 ||
          Math.abs(mountainHeight(x + 15, z) - positions[n + 1]) < 11;
        const color = snow
          ? new Color3(0.78, 0.85, 0.9)
          : new Color3(0.24, 0.29, 0.33);
        colors.push(color.r, color.g, color.b, 1);
      }
      VertexData.ComputeNormals(positions, indices, normals);
      const data = new VertexData();
      data.positions = positions;
      data.indices = indices;
      data.normals = normals;
      data.colors = colors;
      data.applyToMesh(mesh);
    }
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
      for (const mesh of clone.getChildMeshes())
        mesh.material = this.backdrops[0].material;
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
    const local =
      ["wingsuit", "ski"].includes(s.stage) ||
      (s.stage === "cloud" && s.altitude < 13000) ||
      (s.stage === "failed" && s.altitude < 13000);
    this.valley.setEnabled(local);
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
    if (local) {
      camera.position.set(s.x, s.altitude, s.z);
      camera.rotation.set(0.06 + lookY, lookX + s.heading - s.routeBearing, 0);
      this.scene.fogMode = Scene.FOGMODE_EXP2;
      this.scene.fogDensity = s.stage === "cloud" ? 0.0006 : 0.00012;
      this.scene.fogColor.set(0.56, 0.68, 0.76);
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
  }
}
