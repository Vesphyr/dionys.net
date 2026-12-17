export type SceneRenderer = {
  resize: (width: number, height: number) => void;
  render: (
    ctx: CanvasRenderingContext2D,
    width: number,
    height: number,
    now: number,
    dt: number,
    advance: boolean,
  ) => void;
};

export function createRng(seedValue: number): () => number {
  let seed = seedValue >>> 0;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

const glowSpriteCache = new Map<string, HTMLCanvasElement>();

export function getGlowSprite(
  key: string,
  stops: ReadonlyArray<readonly [number, string]>,
  size = 64,
): HTMLCanvasElement {
  const cached = glowSpriteCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    const half = size * 0.5;
    const grad = ctx.createRadialGradient(half, half, 0, half, half, half);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  glowSpriteCache.set(key, canvas);
  return canvas;
}

export function drawGlowSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  radius: number,
  alpha: number,
): void {
  if (alpha <= 0.002 || radius <= 0) return;
  const prevAlpha = ctx.globalAlpha;
  ctx.globalAlpha = prevAlpha * Math.min(1, alpha);
  const diameter = radius * 2;
  ctx.drawImage(sprite, x - radius, y - radius, diameter, diameter);
  ctx.globalAlpha = prevAlpha;
}
