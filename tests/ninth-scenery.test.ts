import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ElevationGrid } from "../src/ninth/elevation";
import { Scenery, sunDirection } from "../src/ninth/scenery";
import { panoramaBoundary, panoramaPoint, panoramaRows } from "../src/ninth/panorama";
import { fresh, step } from "../src/ninth/simulation";

const metadata = JSON.parse(readFileSync("public/ninth/terrain/everest.json", "utf8"));
const values = new Float32Array(Uint8Array.from(readFileSync("public/ninth/terrain/everest.f32")).buffer);
const scenery = new Scenery(new ElevationGrid(metadata, values));

test("measured terrain joins the outer ranges without a height jump", () => {
  for (const z of [-1000, 0, 10000, 22000])
    for (const x of [-14000, 0, 14000]) {
      const center = scenery.height(x, z);
      for (const [dx, dz] of [[0.01, 0], [-0.01, 0], [0, 0.01], [0, -0.01]])
        assert.ok(Math.abs(scenery.height(x + dx, z + dz) - center) < 1);
    }
});

test("outer ranges cover all bearings with varied finite elevations", () => {
  for (const radius of [25000, 50000, 100000, 180000]) {
    const heights = Array.from({ length: 72 }, (_, i) => {
      const angle = i * Math.PI / 36;
      return scenery.height(Math.cos(angle) * radius, 3000 + Math.sin(angle) * radius);
    });
    assert.ok(heights.every(Number.isFinite));
    assert.ok(Math.max(...heights) - Math.min(...heights) > 1500);
  }
  assert.ok(Math.asin(sunDirection[1]) < Math.PI / 12, "sun stays below 15 degrees");
});

test("panorama lasts a sustained clear view above ten kilometres above sea level", () => {
  const state = { ...fresh(), stage: "cloud" as const, altitude: 50000, speed: 1100 };
  let panorama = 0;
  for (let i = 0; i < 120 * 45 && state.stage === "cloud"; i++) {
    step(state, { pitch: 0, bank: 0, brake: false }, 1 / 120);
    if (state.altitude > 10000 && state.altitude < 14000) panorama += 1 / 120;
  }
  assert.ok(panorama >= 13, "clear reveal spans the high-altitude approach");
  assert.equal(state.stage, "wingsuit");
  assert.ok(Math.abs(state.altitude - 6100) < 0.01);
});


test("outer mesh stitches to the tile and never overlaps its interior", () => {
  assert.deepEqual(panoramaBoundary[0], panoramaBoundary.at(-1));
  for (let c = 0; c < panoramaBoundary.length; c++) {
    assert.deepEqual(panoramaPoint(c, 0), panoramaBoundary[c]);
    for (let r = 1; r < panoramaRows; r++) {
      const [x, z] = panoramaPoint(c, r);
      assert.ok(x <= -14000 || x >= 14000 || z <= -1000 || z >= 22000);
    }
    const [x, z] = panoramaPoint(c, panoramaRows - 1);
    assert.ok(Math.abs(Math.hypot(x, z - 3000) - 180000) < 0.001);
  }
  // South-edge vertices match both the ridge grid and the finer valley.
  assert.deepEqual(panoramaBoundary[200], [-800, -1000]);
  assert.deepEqual(panoramaBoundary[360], [800, -1000]);
});
