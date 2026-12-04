import * as THREE from "three";
import { clampDpr, getWebGL2, releaseContext } from "./context";

interface Disposable {
  dispose(): void;
}

function isTexture(v: unknown): v is THREE.Texture {
  return !!v && (v as THREE.Texture).isTexture === true;
}

function disposeTextures(value: unknown): void {
  if (Array.isArray(value)) value.forEach(disposeTextures);
  else if (isTexture(value)) value.dispose();
}

function disposeMaterial(material: THREE.Material): void {
  for (const value of Object.values(material)) disposeTextures(value);
  const { uniforms } = material as Partial<THREE.ShaderMaterial>;
  for (const uniform of Object.values(uniforms ?? {})) disposeTextures(uniform.value);
  material.dispose();
}

/** Disposes geometry, materials and textures (maps, uniforms, scene background/environment) under root. */
export function disposeObject3D(root: THREE.Object3D): void {
  const scene = root as Partial<THREE.Scene>;
  disposeTextures(scene.background);
  disposeTextures(scene.environment);
  root.traverse((obj) => {
    const o = obj as THREE.Object3D & {
      geometry?: Disposable;
      material?: THREE.Material | THREE.Material[];
    };
    o.geometry?.dispose();
    // Instance buffers are freed by the mesh itself; without this they outlive a lost context.
    if ((obj as THREE.InstancedMesh).isInstancedMesh) (obj as THREE.InstancedMesh).dispose();
    const mat = o.material;
    if (Array.isArray(mat)) mat.forEach(disposeMaterial);
    else if (mat) disposeMaterial(mat);
  });
}

export function createThreeRenderer(
  canvas: HTMLCanvasElement,
  opts: { maxDpr?: number; alpha?: boolean } = {},
): { renderer: THREE.WebGLRenderer; dispose(): void } | null {
  const gl = getWebGL2(canvas, { alpha: opts.alpha ?? true });
  if (!gl) return null;
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      context: gl,
      alpha: opts.alpha ?? true,
    });
    renderer.setPixelRatio(clampDpr(globalThis.devicePixelRatio, opts.maxDpr));
  } catch (e) {
    releaseContext(gl);
    throw e;
  }
  return {
    renderer,
    dispose() {
      renderer.dispose();
      releaseContext(gl);
    },
  };
}

export * from "./stage";
