import { test } from "node:test";
import assert from "node:assert/strict";
import { groundHeight, sweptObstacle, terrainGrid } from "../src/ninth/terrain";
import { fresh, step } from "../src/ninth/simulation";
test("thin obstacle intersects the full high-speed path", () => {
  assert.equal(
    sweptObstacle(
      { x: -38, z: 4500, altitude: 4820 },
      { x: -38, z: 4650, altitude: 4820 },
    ),
    true,
  );
  assert.equal(
    sweptObstacle(
      { x: 0, z: 4500, altitude: 6000 },
      { x: 0, z: 4650, altitude: 6000 },
    ),
    false,
  );
});
test("terrain mesh vertices match collision height", () => {
  const grid = terrainGrid();
  for (let n = 0; n < grid.positions.length; n += 3)
    assert.equal(
      grid.positions[n + 1],
      groundHeight(grid.positions[n], grid.positions[n + 2]),
    );
});
test("cloud handoff preserves position speed and direction", () => {
  const s = {
    ...fresh(),
    stage: "cloud" as const,
    time: 29.999,
    altitude: 6100,
    speed: 60,
    heat: 0,
    heading: 0.1,
    x: 5,
  };
  step(s, { pitch: 0, bank: 0, brake: false }, 1 / 120);
  assert.equal(s.stage, "wingsuit");
  assert.equal(s.altitude, 6100);
  assert.equal(s.speed, 60);
  assert.equal(s.heading, 0.1);
  assert.equal(s.x, 5);
});
test("ski ending needs both travel and time", () => {
  const s = {
    ...fresh(),
    stage: "ski" as const,
    speed: 0,
    skiTime: 45,
    z: 4200,
    landingZ: 4200,
  };
  step(s, { pitch: 0, bank: 0, brake: true }, 1 / 120);
  assert.equal(s.stage, "ski");
});
test("terrain triangle orientation faces the sky in the Babylon scene", async () => {
  const { VertexData } = await import("@babylonjs/core");
  const grid = terrainGrid(20, 20, 2, 2);
  const normals: number[] = [];
  VertexData.ComputeNormals(grid.positions, grid.indices, normals);
  for (let n = 1; n < normals.length; n += 3) assert.ok(normals[n] > 0.9);
});
