import { groundHeight, skiLine } from "./terrain";
import { ElevationGrid } from "./elevation";
import { fbm, ridged } from "./noise";

// One sun for terrain, sky and props: about 55 degrees up and to the
// front-right, so walls split into lit rock and blue shade while the run
// itself stays in sunlight.
export const sunDirection = (() => {
  const v = [0.4, 0.85, 0.34],
    l = Math.hypot(...v);
  return v.map((c) => c / l) as [number, number, number];
})();

const smooth = (a: number, b: number, t: number) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
// Groomed snow along the playable line: the straight wingsuit valley floor,
// then a narrower band that follows the S-turns of the ski run.
export function runMask(x: number, z: number) {
  const ski = smooth(4050, 4200, z),
    d = Math.abs(x - skiLine(z)),
    valley = 1 - smooth(105, 160, d),
    piste = 1 - smooth(78, 94, d);
  return (valley + (piste - valley) * ski) * smooth(5800, 5450, z) * smooth(-600, -200, z);
}
// Measured-terrain extent, matching public/ninth/terrain/everest.json.
const dem = { west: -14000, east: 14000, south: -1000, north: 22000 };

export class Scenery {
  constructor(private elevation: ElevationGrid) {}

  // Smooth gameplay surface blended into the Copernicus DEM away from the run.
  // The run ends near z = 5300; beyond it the real massif (Everest stands at
  // x = 0, z = 10 km) closes the valley instead of a trench cutting through it.
  base(x: number, z: number) {
    const ground = groundHeight(x, z),
      shoulder = Math.max(0, Math.abs(x) - 800),
      across = 1 - Math.exp((-shoulder * shoulder) / 1000000),
      rise = Math.max(across, smooth(5700, 8200, z), smooth(-300, -1000, z));
    return ground + rise * (this.elevation.sample(x, z) - ground);
  }

  // Eroded relief the 140 m DEM cannot carry. Zero across the skiable
  // corridor, so physics (which uses groundHeight) and visuals agree there.
  relief(x: number, z: number) {
    // Steep analytic cliffs beside the run get the most extra relief.
    const gx = groundHeight(x + 8, z) - groundHeight(x - 8, z),
      gz = groundHeight(x, z + 8) - groundHeight(x, z - 8),
      steep = Math.min(1.5, Math.hypot(gx, gz) / 16);
    const mask =
        Math.max(smooth(115, 320, Math.abs(x)), smooth(5500, 6500, z), smooth(-300, -900, z)) *
        (1 + 1.6 * steep),
      warp = fbm(x / 2600, z / 2600, 2) * 1.6;
    const crests = Math.pow(ridged(x / 900 + warp, z / 900 - warp, 5), 1.4) - 0.22,
      ribs = ridged(x / 210 - warp, z / 260, 3) - 0.3;
    return mask * (crests * 330 + ribs * 34);
  }

  // Distant ranges beyond the measured tile: procedural peaks to the horizon.
  horizon(x: number, z: number) {
    const cx = Math.max(dem.west, Math.min(dem.east, x)),
      cz = Math.max(dem.south, Math.min(dem.north, z)),
      outside = Math.hypot(x - cx, z - cz);
    const warp = fbm(x / 18000, z / 18000, 2) * 2;
    const peaks =
      2500 +
      Math.pow(ridged(x / 6500 + warp, z / 6500 - warp, 6), 1.25) * 7000 +
      ridged(x / 1800, z / 1800, 3) * 420;
    // Clamped DEM edge values would extrude into straight plateaus; give the
    // margin its own relief and hand over to the procedural ranges quickly.
    const edge = this.base(cx, cz) + this.relief(x, z) * 1.4;
    const r = Math.hypot(x, z - 3000);
    return edge + (peaks - edge) * smooth(0, 2600, outside) - (r * r) / 12742000;
  }

  height(x: number, z: number) {
    if (x < dem.west || x > dem.east || z < dem.south || z > dem.north)
      return this.horizon(x, z);
    return this.base(x, z) + this.relief(x, z);
  }
}

// Heightfield used only for baking sun visibility and sky occlusion.
class Field {
  readonly values: Float32Array;
  readonly columns: number;
  readonly rows: number;
  constructor(
    private x0: number,
    private z0: number,
    private size: number,
    private step: number,
    rows: number,
    height: (x: number, z: number) => number,
  ) {
    this.columns = Math.round(size / step) + 1;
    this.rows = rows;
    this.values = new Float32Array(this.columns * rows);
    for (let r = 0; r < rows; r++)
      for (let c = 0; c < this.columns; c++)
        this.values[r * this.columns + c] = height(x0 + c * step, z0 + r * step);
  }
  contains(x: number, z: number) {
    const c = (x - this.x0) / this.step,
      r = (z - this.z0) / this.step;
    return c >= 0 && r >= 0 && c < this.columns - 1 && r < this.rows - 1;
  }
  sample(x: number, z: number) {
    const c = (x - this.x0) / this.step,
      r = (z - this.z0) / this.step,
      ci = Math.floor(c),
      ri = Math.floor(r),
      tx = c - ci,
      tz = r - ri,
      i = ri * this.columns + ci,
      v = this.values;
    return (
      (v[i] * (1 - tx) + v[i + 1] * tx) * (1 - tz) +
      (v[i + this.columns] * (1 - tx) + v[i + this.columns + 1] * tx) * tz
    );
  }
}

export class LightBake {
  private fine: Field;
  private mid: Field;
  private coarse: Field;
  constructor(private scenery: Scenery) {
    const h = (x: number, z: number) => scenery.height(x, z);
    this.fine = new Field(-2400, -1200, 4800, 20, 520, h);
    this.mid = new Field(-14000, -1000, 28000, 40, 576, h);
    this.coarse = new Field(-60000, -50000, 120000, 150, 801, h);
  }
  private sample(x: number, z: number) {
    if (this.fine.contains(x, z)) return this.fine.sample(x, z);
    if (this.mid.contains(x, z)) return this.mid.sample(x, z);
    if (this.coarse.contains(x, z)) return this.coarse.sample(x, z);
    return 0;
  }
  // Returns RGBA per vertex: r = soft sun visibility, g = sky visibility,
  // b = concavity (gullies above 0.5 hold snow, crests below shed it).
  colors(positions: ArrayLike<number>) {
    const out = new Float32Array((positions.length / 3) * 4),
      [sx, sy, sz] = sunDirection;
    for (let v = 0, o = 0; v < positions.length; v += 3, o += 4) {
      const x = positions[v],
        y = positions[v + 1] + 2,
        z = positions[v + 2];
      let sun = 1;
      for (let t = 15; t < 14000 && sun > 0; t *= 1.16) {
        const gap = y + sy * t - this.sample(x + sx * t, z + sz * t);
        sun = Math.min(sun, (7 * gap) / t);
      }
      let occlusion = 0;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4;
        for (const radius of [90, 400, 1600]) {
          const rise =
            this.sample(x + Math.cos(a) * radius, z + Math.sin(a) * radius) - y;
          occlusion += Math.max(0, Math.min(1, rise / radius)) / 24;
        }
      }
      let around = 0;
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + 0.4;
        around +=
          this.sample(x + Math.cos(a) * 60, z + Math.sin(a) * 60) / 16 +
          this.sample(x + Math.cos(a) * 160, z + Math.sin(a) * 160) / 16;
      }
      out[o] = Math.max(0, Math.min(1, sun));
      out[o + 2] = Math.max(0, Math.min(1, 0.5 + (around - y + 2) / 50));
      out[o + 1] = Math.max(0.25, 1 - occlusion * 1.6);
      out[o + 3] = runMask(x, z);
    }
    return out;
  }
}
