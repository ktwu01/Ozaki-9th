export interface ElevationMetadata {
  columns: number;
  rows: number;
  west: number;
  east: number;
  south: number;
  north: number;
  verticalDatum: string;
}
export class ElevationGrid {
  constructor(
    readonly metadata: ElevationMetadata,
    readonly values: Float32Array,
  ) {
    const m = metadata;
    if (
      !Number.isInteger(m.columns) ||
      !Number.isInteger(m.rows) ||
      m.columns < 2 ||
      m.rows < 2 ||
      m.east <= m.west ||
      m.north <= m.south ||
      values.length !== m.columns * m.rows ||
      m.verticalDatum !== "EGM2008"
    )
      throw Error("Invalid elevation grid");
    for (const value of values)
      if (!Number.isFinite(value) || value < 1000 || value > 10000)
        throw Error("Invalid elevation sample");
  }
  sample(x: number, z: number) {
    const m = this.metadata,
      c = Math.max(
        0,
        Math.min(
          m.columns - 1,
          ((x - m.west) / (m.east - m.west)) * (m.columns - 1),
        ),
      ),
      r = Math.max(
        0,
        Math.min(
          m.rows - 1,
          ((z - m.south) / (m.north - m.south)) * (m.rows - 1),
        ),
      ),
      col = Math.min(m.columns - 2, Math.floor(c)),
      row = Math.min(m.rows - 2, Math.floor(r)),
      tx = c - col,
      tz = r - row;
    const at = (dr: number, dc: number) =>
      this.values[(row + dr) * m.columns + col + dc];
    return (
      (at(0, 0) * (1 - tx) + at(0, 1) * tx) * (1 - tz) +
      (at(1, 0) * (1 - tx) + at(1, 1) * tx) * tz
    );
  }
  static async load() {
    const responses = await Promise.all([
      fetch("terrain/everest.json"),
      fetch("terrain/everest.f32"),
    ]);
    if (responses.some((r) => !r.ok))
      throw Error("Mountain data could not load");
    const [metadata, buffer] = await Promise.all([
      responses[0].json(),
      responses[1].arrayBuffer(),
    ]);
    return new ElevationGrid(metadata, new Float32Array(buffer));
  }
}
