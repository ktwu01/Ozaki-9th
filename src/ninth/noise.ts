// Deterministic value noise for terrain relief. Matches nothing on the GPU;
// the shader adds its own finer detail on top of this geometry.
function hash(x: number, z: number) {
  let h = (x * 374761393 + z * 668265263) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}
export function valueNoise(x: number, z: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    fx = x - ix,
    fz = z - iz,
    u = fx * fx * (3 - 2 * fx),
    v = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz),
    b = hash(ix + 1, iz),
    c = hash(ix, iz + 1),
    d = hash(ix + 1, iz + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// Ridged multifractal: sharp crests and V-shaped gullies like eroded rock.
export function ridged(x: number, z: number, octaves = 5) {
  let sum = 0,
    amplitude = 0.5,
    weight = 1,
    frequency = 1;
  for (let n = 0; n < octaves; n++) {
    let r = 1 - Math.abs(valueNoise(x * frequency, z * frequency) * 2 - 1);
    r *= r * weight;
    weight = Math.min(1, r * 1.8);
    sum += r * amplitude;
    frequency *= 2.03;
    amplitude *= 0.5;
  }
  return sum;
}
export function fbm(x: number, z: number, octaves = 4) {
  let sum = 0,
    amplitude = 0.5,
    frequency = 1;
  for (let n = 0; n < octaves; n++) {
    sum += valueNoise(x * frequency, z * frequency) * amplitude;
    frequency *= 2.01;
    amplitude *= 0.5;
  }
  return sum;
}
