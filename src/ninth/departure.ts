// Leaving the ship, in seconds since the jump (tumble stage time). Orbital
// mechanics are compressed: the diver pushes off and drops toward Earth while
// the ship falls behind and above, as the Stratos exit camera saw it.

/** The first seconds are seen from a camera bolted to the hull. */
export const hullShot = 3.5;
/** Where the suit stands in the airlock before the jump (scene units = m). */
export const doorway = { x: 0, y: -0.81, z: -3.6 };
/** Helmet height above the suit origin. */
export const eyeHeight = 0.85;
/** Hull camera, outside the skin beside the door, looking along the hull. */
export const hullCamera = { position: [7.4, -0.4, 4.6], target: [-1.2, -2.4, -0.8] };

/** Diver displacement from the doorway: a push-off that accelerates away. */
export function diverOffset(t: number): [number, number, number] {
  const s = Math.max(0, t);
  return [0.15 * s, -(0.35 * s + 0.32 * s * s), 3.2 * s + 0.38 * s * s];
}

/** Body orientation while seen from outside: head-over-heels with a twist. */
export function diverSpin(t: number): [number, number, number] {
  const s = Math.max(0, t);
  return [s * s * 0.22 + s * 0.35, Math.sin(s * 0.9) * 0.4, Math.sin(s * 1.3) * 0.35];
}

/**
 * Helmet tumble after the hull shot: one decaying head-over-heels turn that
 * settles exactly level, with a roll wobble. Low motion keeps a gentle sway.
 */
export function tumbleAngles(t: number, lowMotion: boolean) {
  const s = Math.max(0, t - hullShot),
    decay = Math.exp(-s / 1.6),
    wobble = Math.sin(s * 1.9) * Math.exp(-s / 3.2);
  if (lowMotion) return { pitch: 0, roll: wobble * 0.12 };
  return { pitch: Math.PI * 2 * (1 - decay), roll: wobble * 0.55 };
}
