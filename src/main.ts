import './style.css';
import { Flock, type Pointer, type Sky } from './flock/flock';
import { birdMask, wordMask } from './flock/masks';
import { QualityGovernor } from './flock/quality';
import { cloud, fromMask, globe, knot, type Points } from './flock/shapes';

const MAX_PIXEL_RATIO = 1.75;
const MAX_STEP = 1 / 30;
const WORD_WIDTH = 4;

type ShapeId = 'flock' | 'bird' | 'globe' | 'knot' | 'word';

const skies: Readonly<Record<ShapeId, Sky>> = {
  flock: { top: [0.27, 0.25, 0.52], middle: [0.93, 0.5, 0.47], horizon: [1, 0.77, 0.47], bird: [0.1, 0.05, 0.16] },
  bird: { top: [0.13, 0.35, 0.55], middle: [0.5, 0.7, 0.78], horizon: [1, 0.84, 0.66], bird: [0.03, 0.1, 0.2] },
  globe: { top: [0.35, 0.16, 0.42], middle: [0.84, 0.32, 0.47], horizon: [1, 0.64, 0.5], bird: [0.13, 0.03, 0.15] },
  knot: { top: [0.1, 0.38, 0.46], middle: [0.55, 0.78, 0.7], horizon: [1, 0.88, 0.6], bird: [0.02, 0.12, 0.17] },
  word: { top: [0.47, 0.35, 0.68], middle: [0.96, 0.62, 0.62], horizon: [1, 0.85, 0.62], bird: [0.15, 0.05, 0.22] },
};

function requireElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`Missing element #${id}`);
  return element;
}

const blend = (from: readonly [number, number, number], to: readonly [number, number, number], amount: number) =>
  [from[0] + (to[0] - from[0]) * amount, from[1] + (to[1] - from[1]) * amount, from[2] + (to[2] - from[2]) * amount] as const;

const blendSky = (from: Sky, to: Sky, amount: number): Sky => ({
  top: blend(from.top, to.top, amount), middle: blend(from.middle, to.middle, amount),
  horizon: blend(from.horizon, to.horizon, amount), bird: blend(from.bird, to.bird, amount),
});

function start(): void {
  const canvas = requireElement('sky', HTMLCanvasElement);
  const wordField = requireElement('word', HTMLInputElement);
  const counter = requireElement('count', HTMLElement);
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('[data-shape]')];
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 is not available');

  const isSmallScreen = matchMedia('(max-width: 760px)').matches;
  const isMotionReduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const capacity = isSmallScreen ? 70_000 : 160_000;
  const quality = new QualityGovernor(capacity);
  const pointer: Pointer = { x: 0, y: 0, velocityX: 0, velocityY: 0, force: 0 };

  let flock = new Flock(gl, capacity, cloud(capacity, Math.random));
  let shape: ShapeId = 'flock';
  let sky = skies.flock;
  let freedom = 1;
  let isPointerInside = false;
  let time = 0;
  let lastFrame = performance.now();
  let request = 0;

  function pointsFor(id: ShapeId): Points {
    switch (id) {
      case 'flock':
        return cloud(capacity, Math.random);
      case 'globe':
        return globe(capacity, Math.random);
      case 'knot':
        return knot(capacity, Math.random);
      case 'bird':
        return fromMask(birdMask(), capacity, Math.random, WORD_WIDTH) ?? cloud(capacity, Math.random);
      case 'word':
        return fromMask(wordMask(wordField.value.trim()), capacity, Math.random, WORD_WIDTH) ?? cloud(capacity, Math.random);
    }
  }

  function show(id: ShapeId): void {
    shape = id;
    for (const button of buttons) button.setAttribute('aria-pressed', String(button.dataset['shape'] === id));
    flock.setTargets(pointsFor(id));
  }

  function resize(): void {
    const ratio = Math.min(devicePixelRatio, MAX_PIXEL_RATIO);
    canvas.width = Math.max(1, Math.round(canvas.clientWidth * ratio));
    canvas.height = Math.max(1, Math.round(canvas.clientHeight * ratio));
    flock.resize(canvas.width, canvas.height);
  }

  function frame(now: number): void {
    const elapsed = (now - lastFrame) / 1000;
    lastFrame = now;
    const delta = Math.min(elapsed, MAX_STEP);
    quality.addFrame(elapsed);
    time += delta * (isMotionReduced ? 0.25 : 1);

    const ease = 1 - Math.exp(-delta * 2.2);
    freedom += ((shape === 'flock' ? 1 : 0) - freedom) * ease;
    sky = blendSky(sky, skies[shape], ease);
    pointer.force += ((isPointerInside ? 1 : 0) - pointer.force) * (1 - Math.exp(-delta * 6));
    pointer.velocityX *= Math.exp(-delta * 8);
    pointer.velocityY *= Math.exp(-delta * 8);

    // Flat shapes only sway, otherwise a word would turn its edge to the viewer.
    const yaw = shape === 'globe' || shape === 'knot' ? time * 0.35 : Math.sin(time * 0.4) * 0.22;
    flock.render({ time, delta, freedom, yaw, pointer, sky, birdCount: quality.birdCount });
    counter.textContent = quality.birdCount.toLocaleString('en');
    request = requestAnimationFrame(frame);
  }

  function resume(): void {
    cancelAnimationFrame(request);
    lastFrame = performance.now();
    request = requestAnimationFrame(frame);
  }

  canvas.addEventListener('pointermove', (event) => {
    const clipX = (event.offsetX / canvas.clientWidth) * 2 - 1;
    const clipY = 1 - (event.offsetY / canvas.clientHeight) * 2;
    const { x, y } = flock.toWorld(clipX, clipY);
    if (isPointerInside) {
      pointer.velocityX = Math.max(-4, Math.min(4, (x - pointer.x) * 20));
      pointer.velocityY = Math.max(-4, Math.min(4, (y - pointer.y) * 20));
    }
    pointer.x = x;
    pointer.y = y;
    isPointerInside = true;
  });
  for (const type of ['pointerleave', 'pointercancel'] as const) {
    canvas.addEventListener(type, () => {
      isPointerInside = false;
    });
  }

  for (const button of buttons) button.addEventListener('click', () => show(button.dataset['shape'] as ShapeId));
  wordField.addEventListener('input', () => show(wordField.value.trim() ? 'word' : 'flock'));
  wordField.addEventListener('focus', () => {
    if (wordField.value.trim()) show('word');
  });

  canvas.addEventListener('webglcontextlost', (event) => {
    // Without this the browser never tries to restore the context.
    event.preventDefault();
    cancelAnimationFrame(request);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    flock = new Flock(gl, capacity, pointsFor(shape));
    resize();
    resume();
  });

  new ResizeObserver(resize).observe(canvas);
  resize();
  resume();
}

try {
  start();
} catch (error) {
  console.error(error);
  document.body.classList.add('unsupported');
}
