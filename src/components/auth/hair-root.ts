/**
 * One hair with its root in real 3D, very close up: the hair with its scales, the
 * soft sleeve around it, the bulb, the oil glands and the small blood vessels.
 * The shapes are worked out here and drawn by the graphics card. No model file
 * is loaded. y is up; the bulb is at the bottom and the hair leaves at the top.
 */
export type V3 = [number, number, number];
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const len = (a: number, b: number, c: number) => Math.sqrt(a * a + b * b + c * c);
const norm = (v: V3): V3 => { const l = len(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const join = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

/* ---------- The soft parts, as a distance to their skin ---------- */
/** Oil glands: small round lobes, a large group on one side and a small one on the other. */
const LOBES: [number, number, number, number][] = [
  [0.47, 0.3, 0.0, 0.17], [0.6, 0.42, 0.06, 0.135], [0.63, 0.22, -0.08, 0.15], [0.5, 0.12, 0.13, 0.135], [0.74, 0.32, 0.03, 0.11], [0.52, 0.45, -0.12, 0.11], [0.46, 0.14, -0.13, 0.12], [0.66, 0.26, 0.17, 0.105],
  [-0.43, 0.02, 0.05, 0.125], [-0.54, 0.1, -0.03, 0.105], [-0.53, -0.06, 0.02, 0.11], [-0.44, -0.06, -0.11, 0.095], [-0.42, 0.1, 0.13, 0.085],
];
export const HAIR = 0.135;
/** Two edges that meet in a round corner. */
const lip = (a: number, b: number) => { const k = 0.11, x = Math.max(a + k, 0), y = Math.max(b + k, 0); return Math.min(Math.max(a, b), -k) + Math.sqrt(x * x + y * y); };
const sleeve = (y: number) => 0.255 + 0.03 * Math.exp(-((y + 0.45) ** 2) * 9) - 0.035 * Math.exp(-((y + 1.02) ** 2) * 14) + 0.035 * smooth(0.55, 0.76, y);
const glands = (x: number, y: number, z: number) => {
  if (y > 0.78 || y < -0.4) return Math.max(y - 0.6, -0.2 - y);
  let d = 9;
  for (const [a, b, c, r] of LOBES) d = join(d, len(x - a, y - b, z - c) - r, 0.045);
  // The short duct from each group into the sleeve.
  const t = clamp((x - 0.2) / 0.3), u = clamp((-x - 0.2) / 0.25);
  d = join(d, len(x - 0.2 - 0.3 * t, y - 0.5 + 0.2 * t, z) - 0.07, 0.1);
  return join(d, len(x + 0.2 + 0.25 * u, y - 0.2 + 0.18 * u, z) - 0.055, 0.1);
};
function flesh(x: number, y: number, z: number) {
  const r = Math.sqrt(x * x + z * z);
  const tube = Math.max(-1.7 - y, lip(r - sleeve(y), y - 0.84));
  const a = r / 0.56, b = (y + 1.72) / (y > -1.72 ? 0.74 : 0.5), k = Math.sqrt(a * a + b * b);
  const bulb = (k - 1) * 0.5;
  // The bulb is hollow below, where the papilla with its vessels goes in.
  const cup = len(x, (y + 2.27) * 0.85, z) - 0.2;
  const h = Math.max(0.12 - Math.abs(bulb + cup), 0) / 0.12;
  const cupped = Math.max(bulb, -cup) + h * h * 0.03;
  return join(join(tube, cupped, 0.3), glands(x, y, z), 0.07);
}
const papilla = (x: number, y: number, z: number) => join(len(x, (y + 2.13) * 0.8, z) - 0.15, Math.max(Math.sqrt(x * x + z * z) - 0.085 - 0.06 * smooth(-2.45, -2.9, y), y + 2.1, -3.3 - y), 0.12);
type Field = (x: number, y: number, z: number) => number;
const slope = (f: Field, x: number, y: number, z: number): V3 => {
  const e = 0.006;
  return norm([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
};

/** Points per corner: place 3, direction 3, extra 4. */
type Mesh = { v: Float32Array; i: Uint32Array };
type Rest = () => Promise<boolean>;

/** Turns a distance field into a smooth surface. */
async function surface(f: Field, lo: V3, hi: V3, cell: number, extra: (x: number, y: number, z: number, n: V3) => [number, number, number, number], rest: Rest): Promise<Mesh | null> {
  const n = [0, 1, 2].map((k) => Math.ceil((hi[k] - lo[k]) / cell) + 1);
  const at = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const d = new Float32Array(n[0] * n[1] * n[2]);
  for (let k = 0; k < n[2]; k++) {
    for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) d[at(i, j, k)] = f(lo[0] + i * cell, lo[1] + j * cell, lo[2] + k * cell);
    if (!(await rest())) return null;
  }
  const id = new Int32Array(d.length).fill(-1);
  const v: number[] = [], t: number[] = [];
  let count = 0;
  for (let k = 0; k < n[2] - 1; k++) {
    for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
      let x = 0, y = 0, z = 0, m = 0;
      for (let e = 0; e < 12; e++) {
        const axis = e >> 2, p = e & 1, q = (e >> 1) & 1;
        const o = axis === 0 ? [0, p, q] : axis === 1 ? [p, 0, q] : [p, q, 0];
        const a = d[at(i + o[0], j + o[1], k + o[2])];
        const b = d[at(i + o[0] + (axis === 0 ? 1 : 0), j + o[1] + (axis === 1 ? 1 : 0), k + o[2] + (axis === 2 ? 1 : 0))];
        if (a < 0 === b < 0) continue;
        const s = a / (a - b);
        x += o[0] + (axis === 0 ? s : 0); y += o[1] + (axis === 1 ? s : 0); z += o[2] + (axis === 2 ? s : 0); m++;
      }
      if (!m) continue;
      let p: V3 = [lo[0] + (i + x / m) * cell, lo[1] + (j + y / m) * cell, lo[2] + (k + z / m) * cell];
      let g = slope(f, ...p);
      const off = clamp(f(...p), -cell, cell) * 0.8;
      p = [p[0] - g[0] * off, p[1] - g[1] * off, p[2] - g[2] * off];
      g = slope(f, ...p);
      v.push(...p, ...g, ...extra(...p, g));
      id[at(i, j, k)] = count++;
    }
    if (!(await rest())) return null;
  }
  const quad = (a: number, b: number, c: number, e: number, flip: boolean) => { if (a < 0 || b < 0 || c < 0 || e < 0) return; if (flip) t.push(a, c, b, a, e, c); else t.push(a, b, c, a, c, e); };
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) {
    const a = d[at(i, j, k)] < 0;
    if (a !== d[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
    if (a !== d[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
    if (a !== d[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
  }
  return { v: new Float32Array(v), i: new Uint32Array(t) };
}

/** A tube along a line, with its own width at each point. */
function tube(line: V3[], width: (t: number) => number, sides: number, extra: (t: number) => [number, number, number, number], v: number[], idx: number[]) {
  const start = v.length / 10;
  let side: V3 = [1, 0, 0.01];
  line.forEach((p, i) => {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)];
    const along = norm([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
    const up = norm(cross(along, side));
    side = norm(cross(up, along));
    const t = i / (line.length - 1), w = width(t);
    for (let s = 0; s <= sides; s++) {
      const q = (s / sides) * Math.PI * 2, c = Math.cos(q), e = Math.sin(q);
      const n: V3 = [side[0] * c + up[0] * e, side[1] * c + up[1] * e, side[2] * c + up[2] * e];
      v.push(p[0] + n[0] * w, p[1] + n[1] * w, p[2] + n[2] * w, ...n, ...extra(t));
      if (s < sides && i < line.length - 1) { const o = start + i * (sides + 1) + s; idx.push(o, o + 1, o + sides + 1, o + 1, o + sides + 2, o + sides + 1); }
    }
  });
}

/** Small arteries and veins that climb from below, around the bulb and up the sleeve. */
function vessels(): Mesh {
  let seed = 23;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const v: number[] = [], idx: number[] = [];
  const reach = (y: number, a: number) => {
    const c = Math.cos(a), s = Math.sin(a);
    for (let r = 1.05; r > 0.05; r -= 0.012) if (flesh(c * r, y, s * r) < 0.012) return r;
    return 0.05;
  };
  const climb = (from: number, to: number, a0: number, twist: number, wide: number, kind: number, seedling: number) => {
    const N = 84;
    const r: number[] = [], a: number[] = [], ys: number[] = [];
    const [w1, w2] = [rnd() * 6.28, rnd() * 6.28];
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1), y = from + (to - from) * t;
      const q = a0 + twist * t + Math.sin(t * 9 + w1) * 0.13 + Math.sin(t * 21 + w2) * 0.05;
      ys.push(y); a.push(q);
      // Below the bulb they run together in a loose bunch.
      const free = 0.13 + 0.12 * Math.sin(a0 * 3 + y * 1.4) ** 2 + smooth(-2.4, -3.3, y) * 0.16;
      r.push(y < -2.18 ? free : y < -2.0 ? free + (reach(-2.0, q) + 0.01 - free) * smooth(-2.18, -2.0, y) : reach(y, q) + wide * 0.35);
    }
    for (let k = 0; k < 4; k++) for (let i = 1; i < N - 1; i++) r[i] = Math.max(r[i], (r[i - 1] + r[i] * 2 + r[i + 1]) / 4);
    for (let k = 0; k < 3; k++) for (let i = 1; i < N - 1; i++) r[i] = (r[i - 1] + r[i] * 2 + r[i + 1]) / 4;
    const line = ys.map((y, i): V3 => [Math.cos(a[i]) * r[i], y, Math.sin(a[i]) * r[i]]);
    tube(line, (t) => wide * (1 - 0.62 * t) * (0.12 + 0.88 * smooth(1, 0.8, t)) * (1 + 0.1 * Math.sin(t * 40 + w1)), 9, (t) => [kind, 1, from + (to - from) * t, seedling], v, idx);
    return (t: number) => { const i = Math.round(t * (N - 1)); return { y: ys[i], a: a[i], w: wide * (1 - 0.72 * t) }; };
  };
  for (let i = 0; i < 9; i++) {
    const kind = i % 2, a0 = (i / 9) * 6.28 + rnd() * 0.4, s = rnd();
    const main = climb(-3.3, -0.95 + rnd() * 1.0, a0, (rnd() - 0.35) * 2.6, 0.034 + rnd() * 0.012, kind, s);
    for (const t of [0.42 + rnd() * 0.06, 0.55 + rnd() * 0.06, 0.68 + rnd() * 0.08]) {
      const b = main(t);
      climb(b.y, Math.min(0.0, b.y + 0.5 + rnd() * 0.55), b.a, (rnd() < 0.5 ? -1 : 1) * (0.55 + rnd() * 0.8), b.w * 0.72, kind, s);
    }
  }
  return { v: new Float32Array(v), i: new Uint32Array(idx) };
}

/** The hair: real scales on its surface, soft and wide inside the bulb. */
function hair(top: number): Mesh {
  const v: number[] = [], idx: number[] = [];
  const sides = 72, low = -2.0, rows = Math.round((top - low) * 140);
  for (let j = 0; j <= rows; j++) {
    const y = low + (top - low) * (j / rows);
    const wide = HAIR + 0.17 * smooth(-1.15, -1.72, y) - 0.2 * smooth(-1.8, -2.0, y);
    for (let s = 0; s <= sides; s++) {
      const a = (s / sides) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a);
      v.push(c * wide, y, e * wide, c, 0, e, 0, 1, s / sides, wide);
      if (s < sides && j < rows) { const o = j * (sides + 1) + s; idx.push(o, o + sides + 1, o + 1, o + 1, o + sides + 1, o + sides + 2); }
    }
  }
  return { v: new Float32Array(v), i: new Uint32Array(idx) };
}

/* ---------- Drawing ---------- */
const HEAD = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DShadow;
uniform mat4 uView, uProj, uSun; uniform mat3 uTurn; uniform vec3 uEye, uKey; uniform float uTime; uniform int uPart; uniform bool uShadow;
#ifdef LINE
uniform bool uLine; uniform float uSpin, uGrow, uTaper, uFat, uFlat; uniform vec3 uPan; uniform vec2 uUnit;
#endif
float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float hash3(vec3 p) { p = fract(p * vec3(127.1, 311.7, 74.7)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
float noise(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash3(i), hash3(i + vec3(1,0,0)), f.x), mix(hash3(i + vec3(0,1,0)), hash3(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash3(i + vec3(0,0,1)), hash3(i + vec3(1,0,1)), f.x), mix(hash3(i + vec3(0,1,1)), hash3(i + vec3(1,1,1)), f.x), f.y), f.z); }
/* Overlapping scales of the hair: height 0 to 1, open towards the tip. */
float scales(float u, float y) {
  float best = 0.0;
  for (int k = 0; k < 2; k++) {
    float n = k == 0 ? 7.0 : 6.0, tall = 0.088, x = u * n + (k == 0 ? 0.0 : 0.37);
    float edge = 0.022 * sin(u * 6.2832 * 3.0 + float(k) * 2.0) + 0.016 * sin(u * 6.2832 * 7.0 + y * 3.0) + 0.008 * sin(u * 6.2832 * 17.0);
    float q = (y + edge + float(k) * 0.044) / tall; float row = floor(q);
    float jag = 0.16 * (hash(vec2(mod(floor(x + hash(vec2(row, 3.0)) * n), n), row)) - 0.5);
    float f = fract(q + jag); best = max(best, pow(f, 1.25) * (1.0 - smoothstep(0.80, 1.0, f)));
  }
  return best;
}`;
const VERT = `${HEAD}
layout(location = 0) in vec3 aPos; layout(location = 1) in vec3 aN; layout(location = 2) in vec4 aX;
out vec3 vPos, vN, vRaw, vAxis; out vec4 vX, vSun; out float vLen;
void main() {
  vec3 p = aPos; vRaw = aPos; vX = aX; vLen = 0.0; vAxis = uTurn * vec3(0, 1, 0);
#ifdef LINE
  // The long hair of the home page. aPos is its middle, aN points to its side, aX: place in the scales, length so far, place around it, radius.
  if (uLine) {
    float q = 6.2832 * aX.z - uSpin; vec3 n = vec3(aN.xy * cos(q), sin(q));
    float r = aX.w * sqrt(clamp((uGrow - aX.y) / uTaper, 0.0, 1.0)) * uFat * (1.0 + 0.06 * scales(aX.z, aX.x));
    p.xy += aN.xy * sin(uTime * 0.7 + aX.y * 0.55) * 0.3 * aX.w * smoothstep(1.5, 5.0, aX.y);
    p += n * r; vPos = p; vN = n; vRaw = vec3(0, aX.x, 0); vX = vec4(0, 1, aX.z, aX.w * 2.0 * uPan.z); vLen = aX.y; vAxis = vec3(-aN.y, aN.x, 0); vSun = uSun * vec4(p, 1.0);
    float zv = p.z - 9.0; gl_Position = vec4(p.xy * uPan.z * uUnit + uPan.xy, (-1.5 * zv - 12.5) / -zv, 1.0); return;
  }
#endif
  if (uPart == 0) p.xz += aN.xz * scales(aX.z, aPos.y) * 0.008 * smoothstep(-0.9, 0.4, aPos.y);
  // The hair leans and moves a little, more towards its tip.
  float up = max(p.y - 0.3, 0.0);
#ifdef LINE
  // Straight at its end, where the long hair takes over.
  float hold = 1.0 - smoothstep(0.2, 0.98, p.y); p.x += 0.045 * sin(p.y * 1.25 + 0.6) * hold; p.z += 0.035 * cos(p.y * 1.05) * hold;
#else
  p.x += 0.045 * sin(p.y * 1.25 + 0.6) + up * up * 0.045 + sin(uTime * 0.7 + p.y * 0.8) * up * 0.022;
  p.z += 0.035 * cos(p.y * 1.05) + sin(uTime * 0.53 + p.y) * up * 0.015;
#endif
  p = uTurn * p; vPos = p; vN = uTurn * aN; vSun = uSun * vec4(p, 1.0);
  gl_Position = uShadow ? vSun : uProj * uView * vec4(p, 1.0);
}`;
const FRAG = `${HEAD}
in vec3 vPos, vN, vRaw, vAxis; in vec4 vX, vSun; in float vLen; out vec4 color; uniform sampler2DShadow uMap;
float sun(float bias) {
  vec3 c = vSun.xyz * 0.5 + 0.5; float l = 0.0, r = 6.2832 * hash(gl_FragCoord.xy);
  for (int k = 0; k < 7; k++) { float a = r + float(k) * 2.4, d = sqrt((float(k) + 0.5) / 7.0) * 0.011; l += texture(uMap, vec3(c.xy + vec2(cos(a), sin(a)) * d, c.z - bias)); }
  return l / 7.0;
}
/* A photo studio around the model: a large warm window, a green strip light and a dark green room. */
float box(vec3 d, vec3 to, vec2 size, float rough) {
  vec3 x = normalize(cross(vec3(0, 1, 0), to)), y = cross(to, x); float f = dot(d, to); if (f <= 0.0) return 0.0;
  vec2 p = abs(vec2(dot(d, x), dot(d, y)) / f); float s = 0.03 + rough * 0.9; vec2 k = 1.0 - smoothstep(size - s * 0.5, size + s, p); return k.x * k.y / (1.0 + rough * 2.2);
}
vec3 room(vec3 d, float rough) {
  vec3 c = mix(vec3(0.012, 0.050, 0.034), vec3(0.055, 0.150, 0.105), smoothstep(-0.8, 0.9, d.y));
  c += vec3(1.0, 0.93, 0.82) * 5.2 * box(d, normalize(vec3(0.75, 0.62, 0.62)), vec2(0.34, 0.62), rough);
  c += vec3(0.80, 0.95, 1.0) * 1.7 * box(d, normalize(vec3(-0.85, 0.28, 0.50)), vec2(0.13, 0.95), rough);
  c += vec3(0.20, 1.0, 0.50) * 3.4 * box(d, normalize(vec3(-0.70, 0.15, -0.85)), vec2(0.34, 1.2), rough);
  c += vec3(0.45, 1.0, 0.66) * 1.5 * box(d, normalize(vec3(0.95, -0.15, -0.60)), vec2(0.22, 0.9), rough);
  return c;
}
vec3 bump(vec3 n, float h, float k) { vec3 x = dFdx(vPos), y = dFdy(vPos); vec3 a = cross(y, n), b = cross(n, x); float e = dot(x, a); vec3 g = sign(e) * (dFdx(h) * a + dFdy(h) * b); return normalize(abs(e) * n - k * g); }
float cells(vec3 p) { vec3 i = floor(p), f = fract(p); float a = 9.0, b = 9.0;
  for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) { vec3 g = vec3(x, y, z); vec3 q = i + g; vec3 o = g + vec3(hash3(q), hash3(q + 7.7), hash3(q + 13.1)) * 0.8 - f; float d = dot(o, o); if (d < a) { b = a; a = d; } else b = min(b, d); }
  return sqrt(b) - sqrt(a); }
void main() {
  if (uShadow) { color = vec4(1.0); return; }
#ifdef LINE
  if (uFlat > 0.0) { color = vec4(vec3(0.02, 0.09, 0.05) * uFlat, uFlat); return; }
#endif
  vec3 N = normalize(vN), V = normalize(uEye - vPos), L = uKey; float alpha = 1.0;
  vec3 base, deep; float rough, coat, soft, open = vX.y; vec3 glow = vec3(0.0);
  float lit = sun(uPart == 1 ? 0.012 : 0.006), fine = 1.0;
#ifdef LINE
  if (uLine) { lit = mix(lit, 1.0, smoothstep(1.0, 2.6, vLen)); V = normalize(mix(V, vec3(0, 0, 1), smoothstep(1.0, 3.0, vLen))); fine = smoothstep(5.0, 22.0, vX.w); }
#endif
  if (uPart == 0) {
    float u = vX.z, up = smoothstep(-1.2, -0.2, vRaw.y), h = mix(0.45, scales(u, vRaw.y), fine);
    // Slope of the scales, measured over a small step so edges stay calm from far away.
    float eu = 0.006, ey = 0.006; float hu = scales(u + eu, vRaw.y) - scales(u - eu, vRaw.y), hy = scales(u, vRaw.y + ey) - scales(u, vRaw.y - ey);
    hu *= fine; hy *= fine; vec3 axis = normalize(vAxis), round_ = cross(axis, N);
    N = normalize(N + up * (round_ * clamp(hu * 0.5, -0.35, 0.35) - axis * clamp(hy * 0.55, -0.45, 0.45)));
    float line = noise(vec3(u * 90.0, vRaw.y * 3.0, 1.0));
    base = mix(vec3(0.045, 0.017, 0.008), vec3(0.125, 0.050, 0.020), 0.35 * line + 0.65 * h);
    base = mix(vec3(0.105, 0.036, 0.016), base, up);
    deep = vec3(0.42, 0.16, 0.05); rough = mix(0.42, 0.27, h); coat = 0.055; soft = 0.12;
    open *= mix(1.0, 0.50 + 0.50 * smoothstep(0.0, 0.35, h), up);
  } else if (uPart == 1) {
    float oil = vX.x, bulb = vX.z, c = cells(vRaw * mix(12.0, 8.5, oil) + 0.35 * noise(vRaw * 9.0));
    float wall = smoothstep(0.0, 0.42, c), n = noise(vRaw * 7.0);
    N = bump(N, wall + 0.8 * noise(vRaw * 13.0), mix(0.0042, 0.0085, oil) * smoothstep(0.22, 0.62, dot(N, V)));
    base = mix(vec3(0.66, 0.24, 0.105), vec3(0.82, 0.40, 0.19), n);
    base = mix(base, vec3(0.64, 0.185, 0.085), bulb * 0.8);
    base = mix(base, vec3(0.90, 0.56, 0.16), oil); base *= mix(0.86, 1.0, wall);
    deep = mix(vec3(1.0, 0.36, 0.16), vec3(1.0, 0.66, 0.22), oil); rough = 0.34 + 0.12 * n; coat = 0.040; soft = 0.6;
    // The sleeve is thin: the dark hair shows through in the middle.
    float side = 1.0 - abs(dot(normalize(vN), V)); float thin = (1.0 - oil) * (1.0 - bulb * 0.72);
    alpha = mix(1.0, mix(0.36, 0.96, smoothstep(0.08, 0.80, side)), thin);
  } else if (uPart == 2) {
    float n = noise(vRaw * 30.0); base = mix(vec3(0.42, 0.018, 0.014), vec3(0.020, 0.095, 0.150), vX.x) * (0.8 + 0.4 * n);
    deep = mix(vec3(0.9, 0.10, 0.04), vec3(0.05, 0.42, 0.50), vX.x); rough = 0.20; coat = 0.06; soft = 0.3;
    // Food for the hair: a soft light that climbs the vessels.
    float q = fract(vRaw.y * 0.42 - uTime * 0.16 + vX.w); q = pow(q, 7.0) * smoothstep(1.0, 0.94, q); base = mix(base, vec3(0.06, 0.80, 0.34), q); glow = vec3(0.05, 0.75, 0.30) * q * 0.7;
  } else {
    float n = noise(vRaw * 16.0); N = bump(N, n, 0.02 * smoothstep(0.22, 0.62, dot(N, V))); base = mix(vec3(0.66, 0.15, 0.10), vec3(0.80, 0.27, 0.17), n); deep = vec3(1.0, 0.2, 0.1); rough = 0.3; coat = 0.05; soft = 0.4;
  }
  float nl = dot(N, L), nv = clamp(dot(N, V), 0.001, 1.0);
  // Light goes into soft parts, turns warm and comes out around the edge of the shadow.
  vec3 wrap = clamp((nl + soft * vec3(1.0, 0.55, 0.35)) / (1.0 + soft * vec3(1.0, 0.55, 0.35)), 0.0, 1.0);
  vec3 shade = mix(mix(vec3(0.10, 0.03, 0.02), vec3(0.0), 1.0 - soft), vec3(1.0), lit);
  vec3 c = base * wrap * shade * vec3(1.0, 0.94, 0.86) * 1.45;
  vec3 sky = mix(vec3(0.050, 0.060, 0.042), vec3(0.27, 0.27, 0.22), N.y * 0.5 + 0.5) + vec3(0.12, 0.15, 0.14) * clamp(dot(N, normalize(vec3(-0.85, 0.28, 0.5))), 0.0, 1.0);
  c += base * sky * open * 1.0;
  // Light from behind that shines through thin parts.
  float edge = 1.0 - nv; c += deep * base * soft * (pow(edge, 2.0) * 1.1 + pow(clamp(dot(-V, normalize(L + N * 0.4)), 0.0, 1.0), 3.0)) * (0.35 + 0.65 * open);
  // The wet surface mirrors the studio.
  float fres = coat + (1.0 - coat) * pow(edge, 5.0); vec3 R = reflect(-V, N);
  float hide = mix(open, 1.0, 0.25) * mix(0.35, 1.0, lit * 0.5 + 0.5);
  vec3 mirror = room(R, rough) * fres * hide * (uPart == 1 ? 0.62 : 1.0);
  if (uPart == 1) mirror += room(R, 0.09) * fres * 0.30 * hide;
  if (uPart == 0) { mirror *= mix(0.42, 1.0, fine); vec3 T = normalize(vAxis); vec3 H = normalize(L + V); float d = dot(T + N * 0.12, H); mirror += vec3(1.0, 0.72, 0.45) * pow(max(0.0, 1.0 - d * d), 60.0) * max(nl, 0.0) * lit * 0.42; }
  c += mirror; c += glow;
  c = clamp(c * (2.51 * c + 0.03) / (c * (2.43 * c + 0.59) + 0.14), 0.0, 1.0);
  c = pow(c, vec3(1.0 / 2.2));
  alpha = clamp(alpha + dot(mirror, vec3(0.25)), 0.0, 1.0) * smoothstep(-3.25, -2.55, vRaw.y);
  color = vec4(c * alpha, alpha);
}`;

type M4 = Float32Array;
export const mul = (a: M4, b: M4) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
export const lookAt = (e: V3, at: V3): M4 => {
  const z = norm([e[0] - at[0], e[1] - at[1], e[2] - at[2]]);
  const x = norm(cross([0, 1, 0], z)), y = cross(z, x);
  const d = (v: V3) => -(v[0] * e[0] + v[1] * e[1] + v[2] * e[2]);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, d(x), d(y), d(z), 1]);
};
export const KEY = norm([0.72, 0.66, 0.68]);

export type Place = { /** Middle of the bulb-to-gland part, 0 to 1 from the left and the top. */ x: number; y: number; /** 1 shows about 4 units over the full height. */ size: number; /** Lean to the right, in radians. */ lean: number };
export type HairRoot = { draw(time: number, mouse: number): void };

/** Builds the model and gets the graphics card ready. `line`: for the long hair of the home page (landing/hair-line.ts). */
export async function prepare(el: HTMLCanvasElement, phone: boolean, stop: () => boolean, line = false) {
  const gl = el.getContext("webgl2", { antialias: true, alpha: true, premultipliedAlpha: true });
  if (!gl || gl.isContextLost()) return null;

  // In small steps, so typing in the form is never held up.
  let pause = performance.now() + 12;
  const rest: Rest = async () => {
    if (performance.now() > pause) {
      await new Promise((r) => setTimeout(r));
      pause = performance.now() + 12;
    }
    return !stop();
  };
  /** How open a place is: less light reaches folds. */
  const air = (f: Field, x: number, y: number, z: number, n: V3) => {
    let o = 0;
    for (const [d, w] of [[0.05, 5], [0.12, 2.6], [0.26, 1.1]]) o += Math.max(0, d - f(x + n[0] * d, y + n[1] * d, z + n[2] * d)) * w;
    return clamp(1 - o, 0.18, 1);
  };
  const cell = phone ? 0.034 : 0.026;
  const soft = await surface(flesh, [-0.76, -2.36, -0.64], [0.92, 0.96, 0.64], cell, (x, y, z, n) => [smooth(0.05, -0.02, glands(x, y, z)), air(flesh, x, y, z, n), smooth(-1.0, -1.55, y), 0], rest);
  const core = soft && (await surface(papilla, [-0.24, -3.34, -0.24], [0.24, -1.9, 0.24], 0.03, (x, y, z, n) => [0, air(flesh, x, y, z, n), 0, 0], rest));
  if (!soft || !core) return null;
  const meshes: [number, Mesh][] = [[0, hair(line ? 1 : 4.4)], [3, core], [2, vessels()], [1, soft]];
  if (!(await rest())) return null;

  const program = gl.createProgram()!;
  for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, line ? code.replace("\n", "\n#define LINE\n") : code);
    gl.compileShader(s);
    gl.attachShader(program, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error("[hair root]", gl.getShaderInfoLog(s));
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  const at: Record<string, WebGLUniformLocation | null> = {};
  for (const n of ["uView", "uProj", "uSun", "uTurn", "uEye", "uKey", "uTime", "uPart", "uShadow", "uMap", "uLine", "uSpin", "uGrow", "uTaper", "uFat", "uFlat", "uPan", "uUnit"]) at[n] = gl.getUniformLocation(program, n);

  const parts = meshes.map(([part, m]) => {
    const array = gl.createVertexArray();
    gl.bindVertexArray(array);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, m.v, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, m.i, gl.STATIC_DRAW);
    for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o); }
    return { part, array, count: m.i.length };
  });

  const mapSize = 1024;
  const depth = (unit: number, size: number) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, t);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT24, size, size, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_INT, null);
    return t;
  };
  const map = depth(1, mapSize);
  depth(2, 1); // stands in while the shadow itself is being drawn
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, map, 0);
  gl.drawBuffers([gl.NONE]);
  gl.enable(gl.DEPTH_TEST);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  return { gl, at, program, parts, buffer, mapSize };
}

export async function startHairRoot(el: HTMLCanvasElement, phone: boolean, place: () => Place, stop: () => boolean): Promise<HairRoot | null> {
  const made = await prepare(el, phone, stop);
  if (!made) return null;
  const { gl, at, program, parts, buffer, mapSize } = made;
  const sunView = lookAt([KEY[0] * 6, KEY[1] * 6 - 0.8, KEY[2] * 6], [0, -0.8, 0]);
  const sunM = mul(new Float32Array([1 / 2.5, 0, 0, 0, 0, 1 / 2.5, 0, 0, 0, 0, -2 / 9, 0, 0, 0, -12 / 9, 1]), sunView);

  return {
    draw(time, mouse) {
      const w = el.width, h = el.height;
      if (!w || !h || gl.isContextLost()) return;
      const p = place();
      // Round and round, slowly; the mouse turns it a little further.
      const a = time * 0.22 + 0.35 + mouse * 0.5, [c, s] = [Math.cos(a), Math.sin(a)];
      const [k, m] = [Math.cos(p.lean + Math.sin(time * 0.4) * 0.025), Math.sin(p.lean + Math.sin(time * 0.4) * 0.025)];
      // First the turn around the hair, then the lean.
      const turn = new Float32Array([k * c, -m * c, -s, m, k, 0, k * s, -m * s, c]);
      const eye: V3 = [0, 0.1, 9];
      const mid = -0.62; // the height that sits at `place`
      const f = 4.5 * p.size;
      const proj = new Float32Array([(f * h) / w, 0, 0, 0, 0, f, 0, 0, -(p.x * 2 - 1), p.y * 2 - 1, -1.5, -1, 0, 0, -12.5, 0]);
      const view = lookAt(eye, [mid * m, mid * k, 0]);
      gl.useProgram(program);
      gl.uniformMatrix4fv(at.uView, false, view);
      gl.uniformMatrix4fv(at.uProj, false, proj);
      gl.uniformMatrix4fv(at.uSun, false, sunM);
      gl.uniformMatrix3fv(at.uTurn, false, turn);
      gl.uniform3fv(at.uEye, eye);
      gl.uniform3fv(at.uKey, KEY);
      gl.uniform1f(at.uTime, time);
      for (const shadow of [true, false]) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, shadow ? buffer : null);
        gl.viewport(0, 0, shadow ? mapSize : w, shadow ? mapSize : h);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(shadow ? gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.uniform1i(at.uShadow, shadow ? 1 : 0);
        gl.uniform1i(at.uMap, shadow ? 2 : 1);
        for (const it of parts) {
          // The see-through sleeve comes last and lays itself over the hair.
          if (it.part === 1 && !shadow) { gl.enable(gl.BLEND); gl.enable(gl.CULL_FACE); }
          gl.uniform1i(at.uPart, it.part);
          gl.bindVertexArray(it.array);
          gl.drawElements(gl.TRIANGLES, it.count, gl.UNSIGNED_INT, 0);
          gl.disable(gl.CULL_FACE);
          if (!shadow && it.part !== 1) gl.enable(gl.BLEND);
        }
        gl.disable(gl.BLEND);
      }
    },
  };
}
