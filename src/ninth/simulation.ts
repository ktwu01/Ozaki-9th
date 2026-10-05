import { groundHeight, sweptObstacle, obstacles, skiStart } from "./terrain";
import { skiStep, skiEye } from "./ski-physics";
export type Stage =
  | "black"
  | "airlock"
  | "tumble"
  | "reentry"
  | "skip"
  | "cloud"
  | "wingsuit"
  | "ski"
  | "ending"
  | "failed";
export interface Input {
  pitch: number;
  bank: number;
  brake: boolean;
}
export interface State {
  stage: Stage;
  time: number;
  elapsed: number;
  altitude: number;
  speed: number;
  roll: number;
  pitch: number;
  heading: number;
  routeBearing: number;
  skipArc: number;
  heat: number;
  stable: number;
  skipHold: number;
  skipUsed: boolean;
  x: number;
  z: number;
  skiTime: number;
  landingZ: number;
  sinkRate: number;
  /** Rock-strike jolt, 1 at contact decaying to 0. */
  impact: number;
  reason: string;
}
export const cloudDuration = 42;

export const fresh = (): State => ({
  stage: "black",
  time: 0,
  elapsed: 0,
  altitude: 143200,
  speed: 7400,
  roll: 1.2,
  pitch: 0,
  heading: 0,
  routeBearing: 0,
  skipArc: 0,
  heat: 0,
  stable: 0,
  skipHold: 0,
  skipUsed: false,
  x: 0,
  z: 0,
  skiTime: 0,
  landingZ: 0,
  sinkRate: 0,
  impact: 0,
  reason: "",
});
export function enter(s: State, stage: Stage) {
  s.stage = stage;
  s.time = 0;
  if (stage === "cloud" || stage === "wingsuit") {
    s.routeBearing = s.heading;
    s.roll = 0;
    s.pitch = 0;
  }
}
export function fail(s: State, reason: string) {
  s.reason = reason;
  enter(s, "failed");
}
export function surface(z: number) {
  return groundHeight(0, z);
}
export function step(s: State, i: Input, dt: number) {
  if (s.stage === "failed" || s.stage === "ending") {
    s.time += dt;
    return;
  }
  s.time += dt;
  s.elapsed += dt;
  if (s.stage === "black") {
    if (s.time >= 5) enter(s, "airlock");
    return;
  }
  if (s.stage === "airlock") {
    if (i.brake) enter(s, "tumble");
    return;
  }
  if (s.stage === "ski") {
    if (skiStep(s, i, dt)) enter(s, "ending");
    return;
  }
  const damping = i.brake ? 3 : 1.8;
  s.roll += (i.bank * 0.85 - s.roll * damping) * dt;
  s.pitch += (i.pitch * 0.65 - s.pitch * 0.5) * dt;
  if (s.stage === "wingsuit") {
    const center = Math.sin(s.z * 0.001) * 20;
    let desiredX = center + i.bank * 35;
    for (const rock of obstacles)
      if (
        rock.z > s.z - 20 &&
        rock.z < s.z + 180 &&
        Math.abs(desiredX - rock.x) < rock.radius + 22
      )
        desiredX = rock.x + (center >= rock.x ? 1 : -1) * (rock.radius + 25);
    const steering = Math.max(-0.35, Math.min(0.35, (desiredX - s.x) * 0.014));
    const target = s.routeBearing + steering;
    s.heading += (target - s.heading) * (1 - Math.exp(-dt * 1.8));
  } else if (s.stage !== "cloud") s.heading += i.bank * 0.035 * dt;
  if (s.stage === "tumble") {
    s.altitude -= 1450 * dt;
    s.stable =
      Math.abs(s.roll) < 0.18 && Math.abs(s.pitch) < 0.3 ? s.stable + dt : 0;
    if (s.time >= 16) enter(s, "reentry");
    return;
  }
  if (s.stage === "reentry" || s.stage === "skip") {
    s.altitude -=
      s.stage === "skip" && s.skipUsed
        ? (s.skipArc < 7 ? -350 : 650) * dt
        : (s.stage === "reentry" ? 1800 : 600) * dt;
    s.speed = Math.max(1100, s.speed - 105 * dt);
    s.heat = Math.max(
      0,
      s.heat + (Math.abs(s.roll) > 0.6 ? 0.07 : -0.008) * dt,
    );
    s.heat = Math.min(0.75, s.heat);
    if (s.stage === "reentry" && s.time >= 30) enter(s, "skip");
    else if (s.stage === "skip") {
      if (!s.skipUsed) {
        s.skipHold =
          i.pitch > 0 && i.bank < 0
            ? s.skipHold + dt
            : Math.max(0, s.skipHold - dt);
        if (i.brake || s.skipHold >= 0.5 || s.time >= 7) {
          s.skipUsed = true;
          s.skipArc = 0;
        }
      } else {
        s.skipArc += dt;
        if (s.skipArc >= 17) enter(s, "cloud");
      }
    }
    return;
  }
  if (s.stage === "cloud") {
    // Fast through the stratosphere to 15 km, then a long, slow approach so
    // the peaks have time to rise out of the cloud sea.
    const [floor, until] = s.time < 12 ? [15000, 12] : [6100, cloudDuration];
    s.altitude -=
      Math.max(0, (s.altitude - floor) / Math.max(dt, until - s.time + dt)) * dt;
    s.speed = Math.max(60, s.speed - 90 * dt);
    s.heat = Math.max(0, s.heat - 0.06 * dt);
    if (s.time >= cloudDuration && s.speed <= 67 && s.heat < 0.2) {
      enter(s, "wingsuit");
    }
    return;
  }
  if (s.stage === "wingsuit") {
    const remaining = Math.max(0, skiStart - s.z);
    const targetSpeed = remaining < 320 ? 20 : i.brake ? 43 : 60;
    s.speed += (targetSpeed - s.speed) * (1 - Math.exp(-dt * 1.7));
    const previous = { x: s.x, z: s.z, altitude: s.altitude };
    s.x += Math.sin(s.heading - s.routeBearing) * s.speed * dt;
    s.z += Math.max(0.8, Math.cos(s.heading - s.routeBearing)) * s.speed * dt;
    const flightHeight =
      groundHeight(s.x, s.z) +
      skiEye +
      1200 * Math.pow(Math.max(0, 1 - s.z / skiStart), 1.12);
    s.sinkRate = Math.max(0, (s.altitude - flightHeight) / Math.max(dt, 0.001));
    s.altitude = Math.min(s.altitude, flightHeight);
    if (sweptObstacle(previous, s)) {
      s.heading = s.routeBearing + (s.x > 0 ? -0.3 : 0.3);
      s.speed = Math.max(20, s.speed * 0.85);
    }
    s.x = Math.max(-110, Math.min(110, s.x));
    if (s.z >= skiStart) {
      s.altitude = groundHeight(s.x, s.z) + skiEye;
      s.landingZ = s.z;
      s.roll *= 0.3;
      enter(s, "ski");
    }
    return;
  }
}
export class Run {
  state = fresh();
  checkpoint = structuredClone(this.state);
  private accumulator = 0;
  update(input: Input, dt: number) {
    this.accumulator += Math.min(dt, 0.25);
    while (this.accumulator >= 1 / 120) {
      const previous = this.state.stage;
      step(this.state, input, 1 / 120);
      this.accumulator -= 1 / 120;
      if (previous !== this.state.stage && this.state.stage !== "failed")
        this.checkpoint = structuredClone(this.state);
    }
  }
  retry() {
    this.state = structuredClone(this.checkpoint);
    this.accumulator = 0;
  }
  restart() {
    this.state = fresh();
    this.checkpoint = structuredClone(this.state);
    this.accumulator = 0;
  }
}
export function velocity(s: State) {
  return ["black", "airlock", "tumble"].includes(s.stage)
    ? `${(s.speed / 1000).toFixed(1)} KM/S`
    : ["reentry", "skip", "cloud"].includes(s.stage)
      ? `MACH ${(s.speed / 343).toFixed(1)}`
      : `${Math.round(s.speed * 3.6)} KM/H`;
}
