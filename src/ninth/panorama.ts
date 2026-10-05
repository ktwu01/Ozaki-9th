// Match the boundary vertices of the measured tile, including the finer
// valley grids, so the outer ranges join without overlapping triangles.
export const panoramaBoundary: [number, number][] = [];
const edge = (count: number, at: (i: number) => [number, number]) => {
  for (let i = 0; i < count; i++) panoramaBoundary.push(at(i));
};
edge(200, (i) => [-14000 + i * 66, -1000]);
edge(160, (i) => [-800 + i * 10, -1000]);
edge(200, (i) => [800 + i * 66, -1000]);
edge(299, (i) => [14000, -1000 + i * 23000 / 299]);
edge(200, (i) => [14000 - i * 66, 22000]);
edge(80, (i) => [800 - i * 20, 22000]);
edge(200, (i) => [-800 - i * 66, 22000]);
edge(299, (i) => [-14000, 22000 - i * 23000 / 299]);
panoramaBoundary.push([...panoramaBoundary[0]]);

export const panoramaRows = 160;
export function panoramaPoint(column: number, row: number): [number, number] {
  const [x, z] = panoramaBoundary[column];
  if (row === 0) return [x, z];
  const radius = Math.hypot(x, z - 3000);
  const scale = Math.pow(180000 / radius, row / (panoramaRows - 1));
  return [x * scale, 3000 + (z - 3000) * scale];
}
