export type Random = () => number;
/** Packed x, y, z triples. */
export type Points = Float32Array<ArrayBuffer>;

const TAU = Math.PI * 2;

function fill(count: number, place: (index: number) => readonly [number, number, number]): Points {
  const points = new Float32Array(count * 3);
  for (let index = 0; index < count; index += 1) points.set(place(index), index * 3);
  return points;
}

/** Ellipsoid that is denser in the middle, the resting shape of the free flock. */
export function cloud(count: number, random: Random): Points {
  return fill(count, () => {
    const radius = random() ** 0.62;
    const height = random() * 2 - 1;
    const angle = random() * TAU;
    const ring = Math.sqrt(1 - height * height);
    return [radius * ring * Math.cos(angle) * 1.5, radius * height * 0.5, radius * ring * Math.sin(angle) * 0.62];
  });
}

/** Tube around a (2, 3) torus knot. */
export function knot(count: number, random: Random): Points {
  return fill(count, () => {
    const t = random() * TAU;
    const angle = random() * TAU;
    const tube = 0.2 * Math.sqrt(random());
    const ring = 0.95 + 0.42 * Math.cos(3 * t) + tube * Math.cos(angle);
    return [ring * Math.cos(2 * t), ring * Math.sin(2 * t), 0.5 * Math.sin(3 * t) + tube * Math.sin(angle)];
  });
}

/** Globe drawn with meridians and parallels. */
export function globe(count: number, random: Random): Points {
  const radius = 1.3;
  return fill(count, () => {
    const isMeridian = random() < 0.6;
    const longitude = isMeridian ? (Math.floor(random() * 16) / 16) * TAU : random() * TAU;
    const sine = random() * 2 - 1;
    const latitude = isMeridian ? Math.asin(sine) : ((Math.floor(random() * 9) - 4) / 5) * (Math.PI / 2);
    const distance = radius * (1 + (random() - 0.5) * 0.03);
    return [
      distance * Math.cos(latitude) * Math.cos(longitude),
      distance * Math.sin(latitude),
      distance * Math.cos(latitude) * Math.sin(longitude),
    ];
  });
}

export interface Mask {
  readonly width: number;
  readonly height: number;
  /** One alpha byte per pixel. */
  readonly alpha: Uint8Array | Uint8ClampedArray;
}

/** Spreads points evenly over the opaque pixels of a mask. Returns null for an empty mask. */
export function fromMask(mask: Mask, count: number, random: Random, targetWidth: number): Points | null {
  const { width, height, alpha } = mask;
  const filled: number[] = [];
  for (let pixel = 0; pixel < alpha.length; pixel += 1) if (alpha[pixel]! > 127) filled.push(pixel);
  if (filled.length === 0) return null;
  const scale = targetWidth / width;
  return fill(count, () => {
    const pixel = filled[Math.floor(random() * filled.length)]!;
    return [
      ((pixel % width) + random() - width / 2) * scale,
      (height / 2 - Math.floor(pixel / width) - random()) * scale,
      (random() - 0.5) * 0.16,
    ];
  });
}
