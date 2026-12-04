export type RGBA = [number, number, number, number];

const RGB_PATTERN = /rgba?\(([^)]*)\)/i;
// Two distinct sentinels. A raw token is rejected only when it leaves fillStyle
// at a sentinel after both writes; a valid token that normalises to one
// sentinel's colour still moves the value on the other write.
const SENTINEL_A = "rgb(1, 2, 3)";
const SENTINEL_B = "rgb(4, 5, 6)";

function writeAndRead(ctx: CanvasRenderingContext2D, sentinel: string, raw: string): string {
  ctx.fillStyle = sentinel;
  ctx.fillStyle = raw;
  return ctx.fillStyle;
}

function parseChannel(token: string, scale: number): number {
  return token.endsWith("%") ? (parseFloat(token) / 100) * scale : parseFloat(token);
}

/** Parses a computed `rgb()`/`rgba()` string into normalised 0..1 channels. */
export function parseRgb(css: string): RGBA {
  const match = RGB_PATTERN.exec(css);
  if (!match) throw new Error(`parseRgb: unsupported color "${css}"`);
  const parts = match[1]!.split(/[\s,/]+/).filter(Boolean);
  if (parts.length < 3) throw new Error(`parseRgb: unsupported color "${css}"`);
  const r = parseChannel(parts[0]!, 255) / 255;
  const g = parseChannel(parts[1]!, 255) / 255;
  const b = parseChannel(parts[2]!, 255) / 255;
  const a = parts[3] === undefined ? 1 : parseChannel(parts[3], 1);
  const out: RGBA = [r, g, b, a];
  if (!out.every(Number.isFinite)) throw new Error(`parseRgb: non-finite channel in "${css}"`);
  return out;
}

/**
 * Resolves a CSS custom property on `el` and returns it as normalised sRGB.
 * The canvas 2D pass converts any CSS color syntax (e.g. OKLCH tokens) to sRGB.
 */
export function readTokenColor(el: Element, varName: `--${string}`): RGBA {
  const raw = getComputedStyle(el).getPropertyValue(varName).trim();
  if (!raw) throw new Error(`readTokenColor: ${varName} is empty or not defined on the element`);
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("readTokenColor: 2D canvas unavailable");
  ctx.clearRect(0, 0, 1, 1);
  const acceptedA = writeAndRead(ctx, SENTINEL_A, raw) === SENTINEL_A;
  const acceptedB = writeAndRead(ctx, SENTINEL_B, raw) === SENTINEL_B;
  if (acceptedA && acceptedB) {
    throw new Error(`readTokenColor: ${varName} value "${raw}" is not a valid CSS color`);
  }
  ctx.fillRect(0, 0, 1, 1);
  const data = ctx.getImageData(0, 0, 1, 1).data;
  return [data[0]! / 255, data[1]! / 255, data[2]! / 255, data[3]! / 255];
}
