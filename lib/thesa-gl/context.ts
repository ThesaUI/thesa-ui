export interface GLKitState {
  live: number;
}

const contexts = new WeakSet<WebGL2RenderingContext>();

function state(): GLKitState {
  const g = globalThis as { __THESA_GL__?: GLKitState };
  g.__THESA_GL__ ??= { live: 0 };
  return g.__THESA_GL__;
}

export function clampDpr(dpr: number | undefined, max = 2): number {
  if (dpr === undefined || !Number.isFinite(dpr) || dpr <= 0) return 1;
  return Math.min(dpr, max);
}

export function getWebGL2(
  canvas: HTMLCanvasElement,
  attrs?: WebGLContextAttributes,
): WebGL2RenderingContext | null {
  state();
  const gl = canvas.getContext("webgl2", attrs) as WebGL2RenderingContext | null;
  if (!gl) return null;
  if (!contexts.has(gl)) {
    contexts.add(gl);
    state().live += 1;
  }
  return gl;
}

export function releaseContext(gl: WebGL2RenderingContext): void {
  if (!contexts.has(gl)) return;
  contexts.delete(gl);
  state().live -= 1;
  // Free the real context, but only if the canvas is gone by the next microtask:
  // a StrictMode remount reuses the same canvas, and a lost context cannot be reused.
  queueMicrotask(() => {
    const canvas = gl.canvas as HTMLCanvasElement | undefined;
    if (canvas && canvas.isConnected === false) {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    }
  });
}
