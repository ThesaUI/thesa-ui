import { clampDpr, getWebGL2, releaseContext } from "./context";
import { createProgram } from "./shader";

export interface Renderer {
  gl: WebGL2RenderingContext;
  resize(cssW: number, cssH: number, dpr: number): void;
  setUniform(name: string, v: number | readonly number[]): void;
  render(timeMs: number): void;
  restore(): void;
  dispose(): void;
}

export interface RendererOptions {
  fragment: string;
  vertex?: string;
  maxDpr?: number;
}

export const DEFAULT_VERTEX = `#version 300 es
in vec2 a_position;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

// One oversized triangle covers the whole clip space.
const FULLSCREEN_TRIANGLE = new Float32Array([-1, -1, 3, -1, -1, 3]);

function assertUniform(name: string, v: number | readonly number[]): void {
  if (typeof v === "number") return;
  if (v.length < 2 || v.length > 4) {
    throw new RangeError(`setUniform("${name}"): expected 1-4 components, got ${v.length}`);
  }
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  opts: RendererOptions,
): Renderer | null {
  const gl = getWebGL2(canvas);
  if (!gl) return null;

  const vertex = opts.vertex ?? DEFAULT_VERTEX;
  const fragment = opts.fragment;
  const maxDpr = opts.maxDpr ?? 2;
  const uniformValues = new Map<string, number | readonly number[]>();
  const locations = new Map<string, WebGLUniformLocation | null>();
  let program: WebGLProgram;
  let vao: WebGLVertexArrayObject;
  let buffer: WebGLBuffer;
  let disposed = false;

  const build = (): void => {
    program = createProgram(gl, vertex, fragment);
    vao = gl.createVertexArray()!;
    buffer = gl.createBuffer()!;
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, FULLSCREEN_TRIANGLE, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(program, "a_position");
    if (loc >= 0) {
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }
    gl.bindVertexArray(null);
    locations.clear();
  };

  const location = (name: string): WebGLUniformLocation | null => {
    if (!locations.has(name)) locations.set(name, gl.getUniformLocation(program, name));
    return locations.get(name) ?? null;
  };

  const writeUniform = (name: string, v: number | readonly number[]): void => {
    const loc = location(name);
    if (typeof v === "number") {
      gl.uniform1f(loc, v);
      return;
    }
    if (v.length === 2) gl.uniform2fv(loc, v as number[]);
    else if (v.length === 3) gl.uniform3fv(loc, v as number[]);
    else if (v.length === 4) gl.uniform4fv(loc, v as number[]);
    else throw new RangeError(`setUniform("${name}"): expected 1-4 components, got ${v.length}`);
  };

  try {
    build();
  } catch (e) {
    releaseContext(gl);
    throw e;
  }

  return {
    gl,
    resize(cssW, cssH, dpr) {
      const d = clampDpr(dpr, maxDpr);
      canvas.width = Math.round(cssW * d);
      canvas.height = Math.round(cssH * d);
    },
    setUniform(name, v) {
      assertUniform(name, v);
      uniformValues.set(name, typeof v === "number" ? v : [...v]);
      if (disposed || gl.isContextLost()) return;
      gl.useProgram(program);
      writeUniform(name, v);
    },
    render(timeMs) {
      if (disposed || gl.isContextLost()) return;
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      writeUniform("u_time", timeMs / 1000);
      writeUniform("u_resolution", [canvas.width, canvas.height]);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    restore() {
      if (disposed) return;
      build();
      gl.useProgram(program);
      for (const [name, v] of uniformValues) writeUniform(name, v);
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      gl.deleteProgram(program);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      releaseContext(gl);
    },
  };
}
