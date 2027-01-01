export type UniformValue = number | readonly number[];

function compile(gl: WebGL2RenderingContext, type: GLenum, source: string): WebGLShader {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('The WebGL context is lost');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
}

export interface ProgramSource {
  readonly vertex: string;
  readonly fragment: string;
  /** Attribute names in the order of their locations. */
  readonly attributes: readonly string[];
  /** Vertex outputs captured with transform feedback. */
  readonly captured?: readonly string[];
}

export class Program {
  private readonly program: WebGLProgram;
  private readonly locations = new Map<string, WebGLUniformLocation>();

  constructor(
    private readonly gl: WebGL2RenderingContext,
    { vertex, fragment, attributes, captured }: ProgramSource,
  ) {
    const program = gl.createProgram();
    const shaders = [compile(gl, gl.VERTEX_SHADER, vertex), compile(gl, gl.FRAGMENT_SHADER, fragment)];
    for (const shader of shaders) gl.attachShader(program, shader);
    attributes.forEach((name, location) => gl.bindAttribLocation(program, location, name));
    if (captured) gl.transformFeedbackVaryings(program, [...captured], gl.INTERLEAVED_ATTRIBS);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const logs = shaders.map((shader) => gl.getShaderInfoLog(shader)).filter(Boolean);
      throw new Error([gl.getProgramInfoLog(program), ...logs].join('\n'));
    }
    for (const shader of shaders) gl.deleteShader(shader);

    const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS) as number;
    for (let index = 0; index < count; index += 1) {
      const name = gl.getActiveUniform(program, index)?.name;
      const location = name ? gl.getUniformLocation(program, name) : null;
      if (name && location) this.locations.set(name, location);
    }
    this.program = program;
  }

  use(uniforms: Readonly<Record<string, UniformValue>>): void {
    const { gl } = this;
    gl.useProgram(this.program);
    for (const [name, value] of Object.entries(uniforms)) {
      const location = this.locations.get(name);
      if (!location) throw new Error(`Unknown uniform ${name}`);
      if (typeof value === 'number') gl.uniform1f(location, value);
      else if (value.length === 2) gl.uniform2fv(location, value);
      else gl.uniform3fv(location, value);
    }
  }
}
