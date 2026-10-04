import { test } from "node:test";
import assert from "node:assert/strict";
import { diverOffset, hullShot, tumbleAngles } from "../src/ninth/departure";
test("diver leaves the doorway and keeps falling away from the ship", () => {
  assert.deepEqual(diverOffset(0), [0, -0, 0]);
  let previous = 0;
  for (let t = 1; t <= 16; t++) {
    const [x, y, z] = diverOffset(t),
      distance = Math.hypot(x, y, z);
    assert.ok(distance > previous);
    assert.ok(y < 0, "drops toward Earth");
    previous = distance;
  }
});
test("helmet tumble starts at the cut and settles level before reentry", () => {
  assert.deepEqual(tumbleAngles(hullShot, false), { pitch: 0, roll: 0 });
  const settled = tumbleAngles(16, false);
  assert.ok(Math.abs(settled.pitch - Math.PI * 2) < 0.01);
  assert.ok(Math.abs(settled.roll) < 0.05);
  const gentle = tumbleAngles(5, true);
  assert.equal(gentle.pitch, 0, "low motion never spins the camera");
});
