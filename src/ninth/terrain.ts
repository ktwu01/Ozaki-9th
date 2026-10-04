export const corridor = {
  length: 4200,
  width: 420,
  skiLength: 1130,
  landingElevation: 4900,
};

// Ski run below the touchdown apron. Drop per metre of z at each knot: a
// gentle apron, a first steep pitch, a roller bench, the couloir between ice
// walls, then a run-out onto a nearly flat finish bench (ski-01, ski-08).
const knots: [number, number][] = [
  [4000, 0],
  [4120, 0.04],
  [4220, 0.34],
  [4420, 0.4],
  [4500, 0.14],
  [4580, 0.16],
  [4680, 0.47],
  [4900, 0.5],
  [5000, 0.22],
  [5120, 0.1],
  [5220, 0.015],
  [9000, 0.015],
];
const drops = knots.map(() => 0);
for (let k = 1; k < knots.length; k++)
  drops[k] =
    drops[k - 1] +
    ((knots[k][0] - knots[k - 1][0]) * (knots[k][1] + knots[k - 1][1])) / 2;

/** Total height lost along the run by distance z (piecewise-linear grade). */
export function runDrop(z: number) {
  if (z <= knots[0][0]) return 0;
  for (let k = 1; k < knots.length; k++) {
    const [z1, g1] = knots[k],
      [z0, g0] = knots[k - 1];
    if (z <= z1) {
      const t = z - z0,
        g = g0 + ((g1 - g0) * t) / (z1 - z0);
      return drops[k - 1] + (t * (g0 + g)) / 2;
    }
  }
  const [zl, gl] = knots[knots.length - 1];
  return drops[knots.length - 1] + (z - zl) * gl;
}

const smooth = (a: number, b: number, t: number) => {
  const x = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return x * x * (3 - 2 * x);
};
export const skiStart = 4100;
/** Bench where the run flattens; the skier is brought to a stop past it. */
export const finishZ = 5230;
const inRun = (z: number) => smooth(4030, 4200, z) * (1 - smooth(5500, 5800, z));

/** Centre of the fall line: three linked S-turns down the run. */
export function skiLine(z: number) {
  return 28 * Math.sin(((z - skiStart) * Math.PI * 2) / 380) * inRun(z);
}

// Cross-section of the run: a shallow bowl around the fall line with ice
// walls (seracs) breaking out on one side in the couloir and the first pitch.
function runShape(x: number, z: number) {
  const w = inRun(z);
  if (w === 0) return 0;
  const d = x - skiLine(z),
    bowl = 0.0011 * d * d,
    left = 62 * smooth(4600, 4660, z) * (1 - smooth(4930, 4990, z)),
    right = 42 * smooth(4290, 4340, z) * (1 - smooth(4500, 4550, z)),
    walls =
      left * smooth(94, 104, -d) +
      right * smooth(90, 99, d) +
      // A broken second step above each wall reads as stacked seracs.
      left * 0.55 * smooth(122, 128, -d) +
      right * 0.6 * smooth(116, 121, d);
  return w * (bowl + walls);
}

export function groundHeight(x: number, z: number): number {
  const slope = 4900 - runDrop(z);
  const shoulder = Math.max(0, Math.abs(x) - 170);
  let height = slope + 600 * (1 - Math.exp((-shoulder * shoulder) / 250000));
  for (const cliff of obstacles) {
    if (cliff.height < 200) continue;
    const across = (Math.sign(cliff.x) * x - 110) / 650;
    const along = (z - cliff.z) / 650;
    if (across > 0 && across < 1 && Math.abs(along) < 1) {
      height +=
        cliff.height *
        Math.pow(Math.sin(across * Math.PI), 0.8) *
        Math.pow(Math.cos((along * Math.PI) / 2), 2);
    }
  }
  return height + runShape(x, z);
}
export interface Obstacle {
  x: number;
  z: number;
  radius: number;
  height: number;
}
// Rocks on the ski run sit just off the fall line, so following the line
// means carving around them.
const rock = (z: number, offset: number, radius: number, height: number) => ({
  x: skiLine(z) + offset,
  z,
  radius,
  height,
});
export const obstacles: Obstacle[] = [
  { x: -260, z: 1300, radius: 150, height: 850 },
  { x: 280, z: 2600, radius: 150, height: 600 },
  { x: -260, z: 3550, radius: 150, height: 240 },
  rock(4470, -12, 4, 4),
  rock(4580, 15, 5, 5),
  rock(4790, 13, 4.5, 4.5),
  rock(5060, -11, 5, 5),
];
export interface Position {
  x: number;
  z: number;
  altitude: number;
}
// Closest approach on the entire motion segment prevents tunneling at high speed.
export function sweptObstacle(a: Position, b: Position): boolean {
  return obstacles.some((o) => {
    const dx = b.x - a.x,
      dz = b.z - a.z,
      den = dx * dx + dz * dz;
    const t =
      den === 0
        ? 0
        : Math.max(0, Math.min(1, ((o.x - a.x) * dx + (o.z - a.z) * dz) / den));
    const x = a.x + dx * t,
      z = a.z + dz * t,
      y = a.altitude + (b.altitude - a.altitude) * t;
    return (
      Math.hypot(x - o.x, z - o.z) < o.radius + 1 &&
      y < groundHeight(o.x, o.z) + o.height + 1
    );
  });
}
export function terrainGrid(
  width = 1600,
  length = 7500,
  columns = 100,
  rows = 750,
) {
  const positions: number[] = [],
    indices: number[] = [];
  for (let row = 0; row <= rows; row++)
    for (let col = 0; col <= columns; col++) {
      const x = -width / 2 + (width * col) / columns,
        z = (length * row) / rows;
      positions.push(x, groundHeight(x, z), z);
    }
  for (let row = 0; row < rows; row++)
    for (let col = 0; col < columns; col++) {
      const a = row * (columns + 1) + col,
        b = a + 1,
        c = a + columns + 1,
        d = c + 1;
      indices.push(a, b, c, b, d, c);
    }
  return { positions, indices };
}
