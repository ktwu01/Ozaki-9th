import { test } from "node:test";
import assert from "node:assert/strict";
import { Run, fresh, step, velocity, surface } from "../src/ninth/simulation";
test("skip climbs then descends without resetting heading", () => {
  const s = {
    ...fresh(),
    stage: "skip" as const,
    altitude: 90000,
    heading: -0.2,
  };
  step(s, { pitch: 1, bank: -1, brake: false }, 3);
  const bearing = s.heading,
    low = s.altitude;
  for (let n = 0; n < 6 * 120; n++)
    step(s, { pitch: 0, bank: 0, brake: false }, 1 / 120);
  assert.ok(s.altitude > low);
  assert.equal(s.heading, bearing);
  const high = s.altitude;
  for (let n = 0; n < 12 * 120; n++)
    step(s, { pitch: 0, bank: 0, brake: false }, 1 / 120);
  assert.ok(s.altitude < high);
  assert.equal(s.skipUsed, true);
  assert.equal(s.stage, "cloud");
});
test("steering recenters safely without ongoing heading drift", () => {
  const s = {
    ...fresh(),
    stage: "wingsuit" as const,
    altitude: 6100,
    speed: 60,
  };
  for (let n = 0; n < 120; n++)
    step(s, { pitch: 0, bank: 1, brake: false }, 1 / 120);
  assert.ok(s.x > 0);
  for (let n = 0; n < 120 * 12; n++)
    step(s, { pitch: 0, bank: 0, brake: false }, 1 / 120);
  assert.ok(Math.abs(s.x) < 35);
  assert.notEqual(s.stage, "failed");
});
const neutral = { pitch: 0, bank: 0, brake: false };
test("airlock waits for the player", () => {
  const s = fresh();
  step(s, neutral, 5);
  step(s, neutral, 100);
  assert.equal(s.stage, "airlock");
  step(s, { ...neutral, brake: true }, 0.01);
  assert.equal(s.stage, "tumble");
});
test("course correction completes without a timed key combination", () => {
  const s = { ...fresh(), stage: "skip" as const, altitude: 80000 };
  for (let n = 0; n < 120 * 25; n++) step(s, neutral, 1 / 120);
  assert.equal(s.skipUsed, true);
  assert.equal(s.stage, "cloud");
});
test("checkpoint restores complete state", () => {
  const r = new Run();
  r.checkpoint = {
    ...fresh(),
    stage: "wingsuit",
    skipUsed: true,
    heat: 0.1,
    speed: 60,
  };
  r.state.stage = "failed";
  r.retry();
  assert.deepEqual(r.state, r.checkpoint);
  assert.notEqual(r.state, r.checkpoint);
});
test("fixed simulation agrees at 30 60 and 120 fps", () => {
  const states = [30, 60, 120].map((fps) => {
    const r = new Run();
    for (let n = 0; n < fps * 7; n++) r.update(neutral, 1 / fps);
    return r.state;
  });
  assert.deepEqual(states[0], states[1]);
  assert.deepEqual(states[1], states[2]);
});
test("landing assist reduces speed before a safe touchdown", () => {
  const s = {
    ...fresh(),
    stage: "wingsuit" as const,
    altitude: 6100,
    speed: 60,
  };
  for (let n = 0; n < 120 * 110 && s.stage === "wingsuit"; n++)
    step(s, neutral, 1 / 120);
  assert.equal(s.stage, "ski");
  assert.ok(s.speed < 23);
  assert.ok(s.landingZ >= 4100);
});
test("first-time player can finish after pressing jump once", () => {
  const r = new Run();
  for (let n = 0; n < 120 * 300 && String(r.state.stage) !== "ending"; n++) {
    r.update({ ...neutral, brake: r.state.stage === "airlock" }, 1 / 120);
    assert.notEqual(r.state.stage, "failed");
  }
  assert.equal(r.state.stage, "ending");
  assert.ok(r.state.skiTime >= 40);
});
test("holding turn through clouds cannot spawn player facing the map edge", () => {
  const r = new Run();
  r.state = {
    ...fresh(),
    stage: "cloud",
    altitude: 50000,
    speed: 700,
    heading: -2,
    routeBearing: 0,
  };
  for (let n = 0; n < 120 * 31; n++)
    r.update({ pitch: 1, bank: -1, brake: false }, 1 / 120);
  assert.equal(r.state.stage, "wingsuit");
  assert.ok(Math.abs(r.state.heading - r.state.routeBearing) < 0.4);
  assert.ok(Math.abs(r.state.x) < 30);
  for (let n = 0; n < 120 * 200 && String(r.state.stage) !== "ending"; n++) {
    r.update({ pitch: 0, bank: 1, brake: false }, 1 / 120);
    assert.notEqual(r.state.stage, "failed");
    assert.ok(Math.abs(r.state.x) <= 110);
  }
  assert.equal(r.state.stage, "ending");
});
test("velocity uses phase units", () => {
  const s = fresh();
  assert.equal(velocity(s), "7.4 KM/S");
  s.stage = "ski";
  s.speed = 20;
  assert.equal(velocity(s), "72 KM/H");
});
test("complete route can be flown with control inputs", () => {
  const r = new Run();
  const visited = new Set<string>();
  for (let n = 0; n < 120 * 400; n++) {
    const s = r.state;
    visited.add(s.stage);
    let i = neutral;
    if (s.stage === "airlock" || s.stage === "tumble")
      i = { ...neutral, brake: true };
    if (s.stage === "skip" && !s.skipUsed)
      i = { pitch: 1, bank: -1, brake: false };
    if (s.stage === "wingsuit" && s.altitude - surface(s.z) < 120)
      i = { pitch: 1, bank: 0, brake: true };
    if (s.stage === "ski") i = { ...neutral, brake: s.skiTime >= 41 };
    r.update(i, 1 / 120);
    assert.notEqual(s.stage, "failed", s.reason);
    if (s.stage === "ending") break;
  }
  assert.equal(r.state.stage, "ending");
  for (const stage of ["tumble", "reentry", "skip", "cloud", "wingsuit", "ski"])
    assert.ok(visited.has(stage));
});
test("skiing carves on the slope: tuck is faster, braking slower", () => {
  const ski = (input: { pitch: number; bank: number; brake: boolean }) => {
    const s = {
      ...fresh(),
      stage: "ski" as const,
      speed: 20,
      z: 4100,
      landingZ: 4100,
    };
    for (let n = 0; n < 120 * 20; n++) step(s, input, 1 / 120);
    return s;
  };
  const free = ski(neutral),
    tuck = ski({ ...neutral, pitch: -1 }),
    brake = ski({ ...neutral, brake: true }),
    carve = ski({ ...neutral, bank: -1 });
  assert.ok(tuck.z > free.z && free.z > brake.z);
  assert.ok(carve.x < free.x - 20, "A carves the skier to the left");
  assert.ok(free.altitude < 4900 - 80, "the run descends a real slope");
});
test("a rock strike costs speed once and pushes the skier clear", async () => {
  const { obstacles } = await import("../src/ninth/terrain");
  const rock = obstacles.find((o) => o.height < 200)!;
  const s = {
    ...fresh(),
    stage: "ski" as const,
    speed: 20,
    x: rock.x,
    z: rock.z - rock.radius - 3,
    landingZ: 4100,
    heading: 0,
  };
  for (let n = 0; n < 30; n++)
    step(s, { ...neutral, bank: rock.x > 0 ? 1 : -1 }, 1 / 120);
  assert.ok(s.impact > 0);
  assert.ok(Math.hypot(s.x - rock.x, s.z - rock.z) >= rock.radius);
  assert.ok(s.speed > 8);
});
