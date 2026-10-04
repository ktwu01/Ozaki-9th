import { finishZ, groundHeight, obstacles, skiLine } from "./terrain";
import type { Input, State } from "./simulation";

const g = 9.81;
/** Eye height above the snow while skiing. */
export const skiEye = 1.7;
const maxCarve = 1.0; // rad from the fall line; never point uphill
const edge = 80; // metres from the line the run stays skiable

const clamp = (v: number, lo: number, hi: number) =>
  Math.max(lo, Math.min(hi, v));

/** Downhill grade along a ground direction (positive means descending). */
export function grade(x: number, z: number, angle: number) {
  const gx = (groundHeight(x + 1, z) - groundHeight(x - 1, z)) / 2,
    gz = (groundHeight(x, z + 1) - groundHeight(x, z - 1)) / 2;
  return -(gx * Math.sin(angle) + gz * Math.cos(angle));
}

// Heading the run suggests: the tangent of the line, pulled back toward it,
// stepping around any rock that sits on the way.
function assistAngle(s: State) {
  const line = skiLine(s.z),
    tangent = Math.atan((skiLine(s.z + 4) - skiLine(s.z - 4)) / 8);
  let target = line;
  for (const rock of obstacles)
    if (
      rock.height < 200 &&
      rock.z > s.z - 5 &&
      rock.z < s.z + 70 &&
      Math.abs(target - rock.x) < rock.radius + 6
    )
      target = rock.x + (line >= rock.x ? 1 : -1) * (rock.radius + 8);
  return clamp(tangent + (target - s.x) * 0.02, -0.7, 0.7);
}

/**
 * Carving on the real slope. A/D roll onto an edge and the skis carve the
 * turn; with no input the run's line takes over. Gravity along the direction
 * of travel accelerates, air drag and carving scrub speed, W tucks, S sits
 * back, Space skids to slow down. Past the finish bench the skier stops.
 */
export function skiStep(s: State, i: Input, dt: number) {
  s.skiTime += dt;
  s.impact = Math.max(0, s.impact - dt * 2.5);
  const finishing = s.z >= finishZ;
  const assist = assistAngle(s),
    d = s.x - skiLine(s.z);
  let a = s.heading - s.routeBearing;
  const previous = a;
  // Carve rate grows with edge angle and falls off a little at speed.
  const rate = 1.15 / (1 + s.speed * 0.012);
  // Steering further out past the edge of the run is ignored.
  const outward = Math.sign(i.bank) === Math.sign(d) && Math.abs(d) > 55,
    carving = i.bank !== 0 && !finishing && !outward;
  if (carving) a += i.bank * rate * dt;
  else a += (assist - a) * (1 - Math.exp(-dt * 1.6));
  // Near the edge of the run the skis come back toward the line.
  if (Math.abs(d) > 55)
    a += (assist - a) * (1 - Math.exp(-dt * (Math.abs(d) - 55) * 0.12));
  a = clamp(a, -maxCarve, maxCarve);
  const turnRate = (a - previous) / dt;
  s.heading = s.routeBearing + a;

  const drag = 0.0045 * (i.pitch < 0 ? 0.55 : i.pitch > 0 ? 1.7 : 1);
  let accel =
    g * grade(s.x, s.z, a) -
    0.05 * g -
    drag * s.speed * s.speed -
    Math.abs(turnRate) * s.speed * 0.06 -
    (i.brake ? 4.5 : 0);
  if (finishing) accel = Math.min(accel, -Math.max(2.2, s.speed * 0.9));
  s.speed = clamp(s.speed + accel * dt, 0, 32);
  // Skating keeps a first-time skier moving until the finish bench.
  if (!finishing) s.speed = Math.max(s.speed, 5.5);
  // Lean into the turn from the lateral acceleration it produces.
  const lean = clamp(Math.atan((s.speed * turnRate) / g), -0.75, 0.75);
  s.roll += (lean - s.roll) * (1 - Math.exp(-dt * 6));
  s.pitch += ((i.pitch < 0 ? -0.25 : i.pitch > 0 ? 0.2 : 0) - s.pitch) * (1 - Math.exp(-dt * 4));

  const step = s.speed * dt;
  s.x += Math.sin(a) * step;
  s.z += Math.max(0.25, Math.cos(a)) * step;
  const line = skiLine(s.z);
  s.x = clamp(s.x, line - edge, line + edge);
  // Clipping a rock throws the skier off it with a jolt and lost speed.
  for (const rock of obstacles) {
    if (rock.height >= 200) continue;
    const dx = s.x - rock.x,
      dz = s.z - rock.z,
      gap = Math.hypot(dx, dz),
      reach = rock.radius + 0.8;
    if (gap < reach) {
      const push = (reach - gap) / Math.max(gap, 0.01);
      s.x += dx * push;
      s.z += dz * push;
      // Speed and the jolt are lost once per strike, not every frame in contact.
      if (s.impact < 0.5) {
        s.speed *= 0.6;
        s.heading =
          s.routeBearing +
          clamp(-a * 0.5 + Math.sign(dx || 1) * 0.35, -maxCarve, maxCarve);
        s.impact = 1;
      }
    }
  }
  s.altitude = groundHeight(s.x, s.z) + skiEye;
  s.sinkRate = 0;
  if (s.skiTime >= 40 && finishing && s.speed < 0.8) return true;
  return false;
}
