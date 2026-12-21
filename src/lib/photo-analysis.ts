/**
 * Photo quality check and alignment, run in the browser before a photo is saved.
 *
 * Both work on the image, never on the diagnosis: the quality check measures
 * light, sharpness and resolution; alignment finds the shift, tilt and zoom
 * that best lays a new photo over the baseline of the same view. Neither
 * grades hair loss or measures density (held back pending regulatory review).
 */

import type { PhotoAlignment, PhotoQuality } from "./types";

export const QUALITY_LIMITS = {
  minBrightness: 70,
  maxBrightness: 205,
  minContrast: 22,
  minSharpness: 40,
  minSide: 600,
  minAlignScore: 0.45,
};

function grayscale(src: CanvasImageSource, w: number, h: number, sw: number, sh: number): Float32Array {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  // Cover-crop to the target aspect, centred, like the 4:3 frames on screen.
  const target = w / h;
  let cw = sw;
  let ch = sw / target;
  if (ch > sh) {
    ch = sh;
    cw = sh * target;
  }
  ctx.drawImage(src, (sw - cw) / 2, (sh - ch) / 2, cw, ch, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  const g = new Float32Array(w * h);
  for (let i = 0; i < w * h; i++) g[i] = 0.299 * d[i * 4] + 0.587 * d[i * 4 + 1] + 0.114 * d[i * 4 + 2];
  return g;
}

export function checkQuality(src: CanvasImageSource, width: number, height: number): PhotoQuality {
  const w = 320;
  const h = 240;
  const g = grayscale(src, w, h, width, height);
  let sum = 0;
  for (const v of g) sum += v;
  const mean = sum / g.length;
  let varSum = 0;
  for (const v of g) varSum += (v - mean) ** 2;
  const contrast = Math.sqrt(varSum / g.length);

  // Variance of the Laplacian: low values mean a blurred image.
  let lapSum = 0;
  let lapSq = 0;
  let n = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      const lap = g[i - w] + g[i + w] + g[i - 1] + g[i + 1] - 4 * g[i];
      lapSum += lap;
      lapSq += lap * lap;
      n++;
    }
  }
  const lapMean = lapSum / n;
  const sharpness = lapSq / n - lapMean * lapMean;

  const L = QUALITY_LIMITS;
  const issues: string[] = [];
  if (mean < L.minBrightness) issues.push("Too dark. Turn on the overhead light or move to a brighter spot.");
  if (mean > L.maxBrightness) issues.push("Too bright or washed out. Avoid direct sunlight or flash glare.");
  if (contrast < L.minContrast) issues.push("Very low contrast. Check the lighting and that the lens is clean.");
  if (sharpness < L.minSharpness) issues.push("Blurred. Hold the phone steady and tap to focus before capturing.");
  if (Math.min(width, height) < L.minSide) issues.push(`Resolution too low (${width}×${height}). Use the main camera.`);

  return {
    brightness: Math.round(mean),
    sharpness: Math.round(sharpness),
    width,
    height,
    passed: issues.length === 0,
    issues,
  };
}

/**
 * Finds the CSS transform `scale(s) rotate(r) translate(dx%, dy%)` that lays the
 * new photo over the baseline, by normalised cross-correlation on a small
 * grayscale grid: a coarse search, then a finer one around the best match.
 */
export function alignToBaseline(
  newSrc: CanvasImageSource,
  newW: number,
  newH: number,
  baseSrc: CanvasImageSource,
  baseW: number,
  baseH: number
): PhotoAlignment {
  const W = 96;
  const H = 72;
  const a = normalise(grayscale(baseSrc, W, H, baseW, baseH));
  const b = normalise(grayscale(newSrc, W, H, newW, newH));
  const cx = (W - 1) / 2;
  const cy = (H - 1) / 2;

  const score = (s: number, rDeg: number, dx: number, dy: number) => {
    const r = (-rDeg * Math.PI) / 180;
    const cos = Math.cos(r);
    const sin = Math.sin(r);
    const tx = (dx / 100) * W;
    const ty = (dy / 100) * H;
    let acc = 0;
    let cnt = 0;
    for (let y = 0; y < H; y += 1) {
      const qy = y - cy;
      for (let x = 0; x < W; x += 1) {
        const qx = x - cx;
        const px = (cos * qx - sin * qy) / s - tx + cx;
        const py = (sin * qx + cos * qy) / s - ty + cy;
        const ix = Math.round(px);
        const iy = Math.round(py);
        if (ix < 0 || iy < 0 || ix >= W || iy >= H) continue;
        acc += a[y * W + x] * b[iy * W + ix];
        cnt++;
      }
    }
    return cnt > W * H * 0.5 ? acc / cnt : -1;
  };

  let best = { s: 1, r: 0, dx: 0, dy: 0, v: score(1, 0, 0, 0) };
  for (const s of [0.9, 0.95, 1, 1.05, 1.1])
    for (const r of [-6, -3, 0, 3, 6])
      for (let dx = -8; dx <= 8; dx += 2)
        for (let dy = -8; dy <= 8; dy += 2) {
          const v = score(s, r, dx, dy);
          if (v > best.v) best = { s, r, dx, dy, v };
        }
  const c = best;
  for (const s of [c.s - 0.025, c.s, c.s + 0.025])
    for (const r of [c.r - 1.5, c.r, c.r + 1.5])
      for (let dx = c.dx - 1; dx <= c.dx + 1; dx += 0.5)
        for (let dy = c.dy - 1; dy <= c.dy + 1; dy += 0.5) {
          const v = score(s, r, dx, dy);
          if (v > best.v) best = { s, r, dx, dy, v };
        }
  return {
    dx: Math.round(best.dx * 10) / 10,
    dy: Math.round(best.dy * 10) / 10,
    scale: Math.round(best.s * 1000) / 1000,
    rotation: Math.round(best.r * 10) / 10,
    score: Math.round(Math.max(0, best.v) * 100) / 100,
  };
}

function normalise(g: Float32Array): Float32Array {
  let m = 0;
  for (const v of g) m += v;
  m /= g.length;
  let sd = 0;
  for (const v of g) sd += (v - m) ** 2;
  sd = Math.sqrt(sd / g.length) || 1;
  const out = new Float32Array(g.length);
  for (let i = 0; i < g.length; i++) out[i] = (g[i] - m) / sd;
  return out;
}

/** Downscales to at most `max` px on the long side and encodes as JPEG. */
export function toJpeg(src: CanvasImageSource, w: number, h: number, max = 1600, quality = 0.86): string {
  const k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement("canvas");
  c.width = Math.round(w * k);
  c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", quality);
}

export function loadImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Image could not be loaded"));
    img.src = url;
  });
}
