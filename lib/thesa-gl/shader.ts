export type ShaderStage = "vertex" | "fragment" | "link";

export class GLKitError extends Error {
  readonly stage: ShaderStage;
  readonly log: string;

  constructor(message: string, stage: ShaderStage, log: string) {
    super(message);
    this.name = "GLKitError";
    this.stage = stage;
    this.log = log;
  }
}

export function compileShader(
  gl: WebGL2RenderingContext,
  type: number,
  source: string,
): WebGLShader {
  const stage: ShaderStage = type === gl.VERTEX_SHADER ? "vertex" : "fragment";
  const shader = gl.createShader(type);
  if (!shader) throw new GLKitError("createShader failed", stage, "");
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const log = gl.getShaderInfoLog(shader) ?? "";
    gl.deleteShader(shader);
    throw new GLKitError(`${stage} shader failed to compile`, stage, log);
  }
  return shader;
}

export function createProgram(
  gl: WebGL2RenderingContext,
  vertex: string,
  fragment: string,
): WebGLProgram {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vertex);
  let fs: WebGLShader;
  try {
    fs = compileShader(gl, gl.FRAGMENT_SHADER, fragment);
  } catch (e) {
    gl.deleteShader(vs);
    throw e;
  }
  const program = gl.createProgram();
  if (!program) {
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    throw new GLKitError("createProgram failed", "link", "");
  }
  gl.attachShader(program, vs);
  gl.attachShader(program, fs);
  gl.linkProgram(program);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(program) ?? "";
    gl.deleteProgram(program);
    throw new GLKitError("program failed to link", "link", log);
  }
  return program;
}
