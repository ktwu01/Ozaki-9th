import { test } from "node:test";
import assert from "node:assert/strict";
import { ElevationGrid } from "../src/ninth/elevation";
import { readFileSync } from "node:fs";
test("packaged elevation data validates and preserves measured height range", () => {
  const meta = JSON.parse(
    readFileSync("public/ninth/terrain/everest.json", "utf8"),
  );
  const buffer = readFileSync("public/ninth/terrain/everest.f32");
  const copy = Uint8Array.from(buffer).buffer;
  const grid = new ElevationGrid(meta, new Float32Array(copy));
  assert.ok(grid.sample(0, 10000) > 7000);
  assert.ok(Math.max(...grid.values) > 8500);
});
test("height sampling interpolates and rejects invalid data", () => {
  const m = {
    columns: 2,
    rows: 2,
    west: 0,
    east: 10,
    south: 0,
    north: 10,
    verticalDatum: "EGM2008",
  };
  const grid = new ElevationGrid(m, new Float32Array([4000, 5000, 6000, 7000]));
  assert.equal(grid.sample(5, 5), 5500);
  assert.equal(grid.sample(-20, -10), 4000);
  assert.throws(
    () => new ElevationGrid(m, new Float32Array([4000, NaN, 6000, 7000])),
  );
});
