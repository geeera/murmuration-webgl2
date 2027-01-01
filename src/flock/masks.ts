import type { Mask } from './shapes';

const WIDTH = 900;
const HEIGHT = 420;

function rasterize(draw: (context: CanvasRenderingContext2D) => void): Mask {
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('Canvas 2D is not available');
  draw(context);
  const { data } = context.getImageData(0, 0, WIDTH, HEIGHT);
  const alpha = new Uint8Array(WIDTH * HEIGHT);
  for (let pixel = 0; pixel < alpha.length; pixel += 1) alpha[pixel] = data[pixel * 4 + 3]!;
  return { width: WIDTH, height: HEIGHT, alpha };
}

export function wordMask(word: string): Mask {
  return rasterize((context) => {
    const family = '"Unbounded Variable", sans-serif';
    context.font = `800 200px ${family}`;
    const size = Math.min(230, (200 * (WIDTH - 30)) / context.measureText(word).width);
    context.font = `800 ${size}px ${family}`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(word, WIDTH / 2, HEIGHT / 2);
  });
}

/** A starling seen from below, wings spread. */
export function birdMask(): Mask {
  return rasterize((context) => {
    const half = new Path2D(
      'M0 -150 C10 -148 18 -135 20 -112 C70 -135 130 -150 200 -132 C290 -108 370 -50 430 45 C330 -10 240 -20 150 0 C100 12 60 34 38 70 C40 110 60 150 84 190 C50 172 20 160 0 150 Z',
    );
    context.translate(WIDTH / 2, HEIGHT / 2 - 10);
    context.fill(half);
    context.scale(-1, 1);
    context.fill(half);
  });
}
