export const corridor = {
  length: 4200,
  width: 420,
  skiLength: 900,
  landingElevation: 4900,
};
export function groundHeight(x: number, z: number): number {
  const slope = 4900 - Math.max(0, z - 4000) * 0.12;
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
  return height;
}
export function groundSlope(z: number): number {
  return z > 4000 ? 0.12 : 0;
}
export interface Obstacle {
  x: number;
  z: number;
  radius: number;
  height: number;
}
export const obstacles: Obstacle[] = [
  { x: -260, z: 1300, radius: 150, height: 850 },
  { x: 280, z: 2600, radius: 150, height: 600 },
  { x: -260, z: 3550, radius: 150, height: 240 },
  { x: -38, z: 4580, radius: 12, height: 14 },
  { x: 42, z: 4820, radius: 14, height: 18 },
  { x: -30, z: 5100, radius: 12, height: 12 },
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
