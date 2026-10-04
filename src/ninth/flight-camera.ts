import { FreeCamera, Vector3 } from "@babylonjs/core";
import { hullCamera, hullShot, tumbleAngles } from "./departure";
import { grade } from "./ski-physics";
import type { State } from "./simulation";

/** Below this altitude the descent is drawn in the local metric valley. */
export const valleyCeiling = 16000;
export const isLocal = (s: State) =>
  ["wingsuit", "ski"].includes(s.stage) ||
  ((s.stage === "cloud" || s.stage === "failed") && s.altitude < valleyCeiling);
/** Where the helmet sits in orbital scenes, metres from the scene origin. */
export const orbitEye = new Vector3(0, 0, -8);

const smooth = (a: number, b: number, t: number) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};

/**
 * Glide path for the end of the cloud stage: the simulation only descends,
 * so the view approaches the valley mouth from behind along the valley
 * axis, ending exactly where the wingsuit stage begins.
 */
export function cloudApproach(altitude: number) {
  return -Math.max(0, altitude - 6100) * 0.6;
}

export interface Look {
  x: number;
  y: number;
  lowMotion: boolean;
}

/** Helmet camera for every stage; third-person views start from this pose. */
export function placeHelmet(camera: FreeCamera, s: State, look: Look) {
  const shake = look.lowMotion ? 0 : 1;
  if (isLocal(s)) {
    const a = s.heading - s.routeBearing;
    if (s.stage === "ski") {
      // Look down the fall line, lean into the turn, crouch when tucked.
      const jolt = (Math.pow(s.speed / 30, 2) * 0.004 + s.impact * 0.05) * shake;
      camera.position.set(s.x, s.altitude + s.pitch * 1.3, s.z);
      camera.rotation.set(
        0.34 + Math.atan(grade(s.x, s.z, a)) * 0.75 + look.y + jolt * Math.sin(s.elapsed * 37),
        look.x + a,
        -s.roll * 0.3 * (look.lowMotion ? 0.4 : 1) + jolt * Math.sin(s.elapsed * 29),
      );
      return;
    }
    const approach = s.stage === "cloud" ? cloudApproach(s.altitude) : 0;
    const dive = s.stage === "cloud" ? 0.32 * smooth(6100, 15000, s.altitude) : 0;
    camera.position.set(s.x, s.altitude, s.z + approach);
    camera.rotation.set(0.06 + dive + look.y, look.x + a, -s.roll * 0.2 * shake);
    return;
  }
  if (s.stage === "tumble" && s.time < hullShot) {
    camera.position.fromArray(hullCamera.position);
    camera.setTarget(Vector3.FromArray(hullCamera.target));
    camera.rotation.x += look.y * 0.5;
    camera.rotation.y += look.x * 0.5;
    return;
  }
  camera.position.copyFrom(orbitEye);
  const tumble = s.stage === "tumble" ? tumbleAngles(s.time, look.lowMotion) : { pitch: 0, roll: 0 };
  // Reentry buffets the body; the skip adds one sharp kick.
  const buffet =
    (["reentry", "skip"].includes(s.stage) ? 0.006 : 0) * shake * Math.sin(s.elapsed * 23) +
    (s.stage === "skip" && s.skipUsed && s.skipArc < 0.4 ? 0.05 * (1 - s.skipArc / 0.4) * shake : 0);
  const settle = s.stage === "cloud" ? Math.min(0.3, s.time * 0.01) : 0;
  camera.rotation.set(0.18 + look.y + settle + tumble.pitch + buffet, look.x, tumble.roll + buffet * 0.5);
}
