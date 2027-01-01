import { DensityTarget } from '../gl/density-target';
import { Program } from '../gl/program';
import birdsFragment from '../shaders/birds.frag?raw';
import birdsVertex from '../shaders/birds.vert?raw';
import emptyFragment from '../shaders/empty.frag?raw';
import screenVertex from '../shaders/screen.vert?raw';
import simulateVertex from '../shaders/simulate.vert?raw';
import skyFragment from '../shaders/sky.frag?raw';
import type { Points } from './shapes';

type Color = readonly [number, number, number];

export interface Sky {
  readonly top: Color;
  readonly middle: Color;
  readonly horizon: Color;
  readonly bird: Color;
}

export interface Pointer {
  /** Position in the plane of the flock. */
  x: number;
  y: number;
  velocityX: number;
  velocityY: number;
  /** 0 when the pointer is away, 1 when it scares birds. */
  force: number;
}

export interface FrameState {
  readonly time: number;
  readonly delta: number;
  /** 1 lets the flock fly freely, 0 holds it in a shape. */
  readonly freedom: number;
  readonly yaw: number;
  readonly pointer: Pointer;
  readonly sky: Sky;
  readonly birdCount: number;
}

const FLOATS_PER_BIRD = 6;
const STRIDE = FLOATS_PER_BIRD * Float32Array.BYTES_PER_ELEMENT;
const POSITION = 0;
const VELOCITY = 1;
const TARGET = 2;
/** World units visible from the centre of the screen to its nearest edge. */
const VIEW_RADIUS = { x: 2.15, y: 1.95 } as const;
const VERTICAL_SHIFT = 0.14;

interface StateBuffer {
  readonly buffer: WebGLBuffer;
  readonly vertexArray: WebGLVertexArrayObject;
  readonly feedback: WebGLTransformFeedback;
}

export class Flock {
  private readonly simulation: Program;
  private readonly birds: Program;
  private readonly sky: Program;
  private readonly density: DensityTarget;
  private readonly targets: WebGLBuffer;
  private readonly emptyVertexArray: WebGLVertexArrayObject;
  private states: readonly [StateBuffer, StateBuffer];
  private width = 1;
  private height = 1;

  constructor(
    private readonly gl: WebGL2RenderingContext,
    readonly capacity: number,
    initial: Points,
  ) {
    this.simulation = new Program(gl, {
      vertex: simulateVertex, fragment: emptyFragment,
      attributes: ['aPosition', 'aVelocity', 'aTarget'], captured: ['vPosition', 'vVelocity'],
    });
    this.birds = new Program(gl, { vertex: birdsVertex, fragment: birdsFragment, attributes: ['aPosition', 'aVelocity'] });
    this.sky = new Program(gl, { vertex: screenVertex, fragment: skyFragment, attributes: [] });
    this.density = new DensityTarget(gl);

    this.targets = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.targets);
    gl.bufferData(gl.ARRAY_BUFFER, initial, gl.DYNAMIC_DRAW);
    this.emptyVertexArray = gl.createVertexArray();

    const state = new Float32Array(capacity * FLOATS_PER_BIRD);
    for (let bird = 0; bird < capacity; bird += 1) {
      state.set(initial.subarray(bird * 3, bird * 3 + 3), bird * FLOATS_PER_BIRD);
    }
    this.states = [this.createState(state), this.createState(state)];
  }

  setTargets(points: Points): void {
    if (points.length !== this.capacity * 3) throw new RangeError('Every bird needs exactly one target');
    this.gl.bindBuffer(this.gl.ARRAY_BUFFER, this.targets);
    this.gl.bufferSubData(this.gl.ARRAY_BUFFER, 0, points);
  }

  resize(width: number, height: number): void {
    this.width = width;
    this.height = height;
    this.density.resize(width, height);
  }

  /** Converts a point in clip space to the plane of the flock. */
  toWorld(clipX: number, clipY: number): { x: number; y: number } {
    const [scaleX, scaleY] = this.scale();
    return { x: clipX / scaleX, y: (clipY - VERTICAL_SHIFT) / scaleY };
  }

  render(frame: FrameState): void {
    this.simulate(frame);
    this.draw(frame);
  }

  private simulate({ time, delta, freedom, pointer, birdCount }: FrameState): void {
    const { gl } = this;
    const [source, destination] = this.states;
    this.simulation.use({
      uTime: time, uDelta: delta, uFreedom: freedom,
      uPointer: [pointer.x, pointer.y, 0], uPointerVelocity: [pointer.velocityX, pointer.velocityY, 0], uPointerForce: pointer.force,
    });
    gl.bindVertexArray(source.vertexArray);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, destination.feedback);
    gl.enable(gl.RASTERIZER_DISCARD);
    gl.beginTransformFeedback(gl.POINTS);
    gl.drawArrays(gl.POINTS, 0, birdCount);
    gl.endTransformFeedback();
    gl.disable(gl.RASTERIZER_DISCARD);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    this.states = [destination, source];
  }

  private draw({ time, yaw, sky, birdCount }: FrameState): void {
    const { gl } = this;
    const pixelsPerUnit = (this.scale()[1] * this.height) / 2;
    this.density.accumulate(() => {
      this.birds.use({
        uScale: this.scale(), uShift: [0, VERTICAL_SHIFT], uYaw: yaw, uPointSize: pixelsPerUnit * 0.0105,
        // Fewer birds are drawn darker, so the flock keeps its weight on slow devices.
        uOpacity: this.density.unit * 0.55 * Math.sqrt(160_000 / birdCount),
      });
      gl.bindVertexArray(this.states[0].vertexArray);
      gl.drawArrays(gl.POINTS, 0, birdCount);
    });

    gl.viewport(0, 0, this.width, this.height);
    this.density.bind();
    this.sky.use({
      uDensityScale: 1 / this.density.unit, uAspect: this.width / this.height, uTime: time,
      uTop: sky.top, uMiddle: sky.middle, uHorizon: sky.horizon, uBird: sky.bird, uSun: [0.76, 0.31],
    });
    gl.bindVertexArray(this.emptyVertexArray);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindVertexArray(null);
  }

  private scale(): readonly [number, number] {
    const aspect = this.width / this.height;
    const vertical = Math.min(1 / VIEW_RADIUS.y, aspect / VIEW_RADIUS.x);
    return [vertical / aspect, vertical];
  }

  private createState(data: Float32Array<ArrayBuffer>): StateBuffer {
    const { gl } = this;
    const buffer = gl.createBuffer();
    const vertexArray = gl.createVertexArray();
    const feedback = gl.createTransformFeedback();

    gl.bindVertexArray(vertexArray);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.DYNAMIC_COPY);
    gl.enableVertexAttribArray(POSITION);
    gl.vertexAttribPointer(POSITION, 3, gl.FLOAT, false, STRIDE, 0);
    gl.enableVertexAttribArray(VELOCITY);
    gl.vertexAttribPointer(VELOCITY, 3, gl.FLOAT, false, STRIDE, STRIDE / 2);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.targets);
    gl.enableVertexAttribArray(TARGET);
    gl.vertexAttribPointer(TARGET, 3, gl.FLOAT, false, 0, 0);
    gl.bindVertexArray(null);
    // A buffer must not stay bound here while it receives transform feedback.
    gl.bindBuffer(gl.ARRAY_BUFFER, null);

    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, feedback);
    gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buffer);
    gl.bindTransformFeedback(gl.TRANSFORM_FEEDBACK, null);
    return { buffer, vertexArray, feedback };
  }
}
