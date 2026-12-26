import { HAIR_LIGHT, HEAD, RIBBON, blend, dice, input, program, strip } from "./hair-gl";

/** A head seen from above and behind, with combed 3D hair and a parting (WebGL2, no library). */

export type PartingView = {
  width: number; height: number; scale: number;
  /** 0 is a wide parting with thin hair, 1 a narrow one with full hair. */ grown: number;
  /** Turns the head, in radians. */ turn: number;
  /** Where the head is, and its size. */ x: number; y: number; size: number;
};
export type Parting = { paint(v: PartingView): boolean };

const HAIRS = 12000, PARTS = 26;

/**
 * The head is an egg cut into slices from front (`th` below 0) to back. In every slice the
 * hair leaves the parting (`ph` = 0), follows the head to the side, and then hangs down.
 */
const SHAPE = `
uniform float uGrown, uTurn; uniform vec3 uPlace;
const vec3 EGG = vec3(0.98, 1.16, 1.20);
float gapFirst(float th) { return 0.045 + 0.29 * exp(-pow((th + 0.05) / 0.58, 2.0)); }
float gapNow(float th) { return mix(gapFirst(th), 0.012, smoothstep(0.0, 1.0, uGrown)); }
vec3 place(vec3 p) {
  float c = cos(uTurn), s = sin(uTurn); p = vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  const float A = 0.80; p = vec3(p.x, p.y * cos(A) - p.z * sin(A), p.y * sin(A) + p.z * cos(A));
  return p * uPlace.z + vec3(uPlace.xy, 0.0);
}`;

const HAIR_VS = HEAD + SHAPE + `
layout(location = 0) in vec2 aAt;
layout(location = 1) in vec4 aRoot;                    // slice, distance from the parting (minus is left), length, layer
layout(location = 2) in vec4 aLook;                    // lock, lock offset, when it comes, shade
out vec2 vEdge; out vec3 vPos, vAlong; out float vSide, vT, vShade, vLayer, vFall, vIn;` + RIBBON + `
float long_;
vec3 at(float t) {
  float side = sign(aRoot.y), ph = abs(aRoot.y) + t * long_, layer = 1.012 + 0.075 * aRoot.w * smoothstep(0.0, 0.5, t * long_ + 0.12 * aRoot.w);
  // Hairs of one lock come closer together towards their ends.
  float th = aRoot.x + aLook.y * 0.060 * (1.0 - 0.40 * smoothstep(0.3, 2.4, t * long_)) + 0.13 * ph + 0.010 * sin(ph * 2.0 + aLook.x * 6.28) + 0.012 * sin(ph * 5.0 + aLook.w * 40.0) * aRoot.w;
  float c = cos(th), on = min(ph, 1.42), down = max(0.0, ph - 1.42);
  vec3 p = vec3(EGG.x * c * sin(on), EGG.y * c * cos(on), EGG.z * sin(th)) * layer;
  p.y -= down * 1.12; p.x += 0.05 * sin(down * 1.7 + aLook.x * 5.0) * down + 0.04 * down * (aLook.x - 0.5); p.z -= 0.10 * down * down;
  p.x *= side; return place(p);
}
void main() {
  float ph = abs(aRoot.y), first = gapFirst(aRoot.x), inside = 1.0 - smoothstep(first - 0.03, first + 0.02, ph);
  // In the parting new hairs come one after another, from its edges to the middle.
  float start = mix(aLook.z * 0.5, 0.08 + 0.50 * (1.0 - ph / first) + 0.22 * aLook.z, inside), here = step(mix(0.42, 0.93, inside), aLook.z + 0.0001);
  float come = max(clamp((uGrown - start) / 0.30, 0.0, 1.0), mix(1.0 - here, here, inside));
  long_ = aRoot.z * mix(1.0, 0.16 + 0.34 * uGrown, inside) * mix(1.0, come, inside);
  float width = (0.0024 + 0.0018 * aLook.w) * uPlace.z * smoothstep(0.0, 0.25, come) * mix(1.0, 0.8, inside);
  ribbon(at(aAt.x), at(aAt.x + 0.012), aAt.y, width * (1.0 - 0.75 * pow(aAt.x, 3.0)) * (0.35 + 0.65 * smoothstep(0.0, 0.10, aAt.x * long_)));
  if (come <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vSide = aAt.y; vT = aAt.x * long_; vIn = inside; vShade = aLook.w; vLayer = aRoot.w; vFall = (vPos.y - uPlace.y) / uPlace.z;
}`;

const HAIR_FS = HEAD + `
in vec2 vEdge; in vec3 vPos, vAlong; in float vSide, vT, vShade, vLayer, vFall, vIn; out vec4 color;` + HAIR_LIGHT.replace("* edge * 0.20", "* edge * 0.05") + `
void main() {
  vec4 c = hairLight(mix(vec3(0.007, 0.0045, 0.0035), vec3(0.032, 0.0155, 0.009), vShade), vec3(0.62, 0.40, 0.26) * (0.45 + 0.75 * vShade), vSide);
  c.rgb *= mix(0.42, 1.12, smoothstep(0.0, 0.8, vLayer)) * mix(0.50, 1.0, smoothstep(0.0, 0.35, vT));
  color = vec4(pow(c.rgb, vec3(0.4545)), c.a * smoothstep(-1.02, -0.34, vFall) * mix(0.35, 1.0, smoothstep(0.0, 0.05, vT)));
}`;

const SKIN_VS = HEAD + SHAPE + `
layout(location = 0) in vec2 aAt; out vec3 vPos, vN; out vec2 vWhere; out float vFall;
void main() {
  float th = aAt.x, ph = aAt.y, c = cos(th); vec3 d = vec3(c * sin(ph), c * cos(ph), sin(th));
  vPos = place(d * EGG); vN = place(d / EGG) - vec3(uPlace.xy, 0.0); vWhere = vec2(th, ph); vFall = (vPos.y - uPlace.y) / uPlace.z; gl_Position = project(vPos);
}`;
const SKIN_FS = HEAD + SHAPE + `
in vec3 vPos, vN; in vec2 vWhere; in float vFall; out vec4 color;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y); }
void main() {
  vec3 N = normalize(vN), V = normalize(vec3(0.0, 0.0, EYE) - vPos), sun = normalize(vec3(0.65, 0.55, 0.6));
  float lit = max(0.0, dot(N, sun) * 0.8 + 0.2), shine = pow(max(0.0, dot(N, normalize(sun + V))), 22.0), fine = noise(vWhere * 60.0) * 0.6 + noise(vWhere * 150.0) * 0.4;
  float g = gapNow(vWhere.x), hair = smoothstep(g * 0.7, g + mix(0.12, 0.07, uGrown), abs(vWhere.y) + (noise(vWhere * vec2(26.0, 5.0)) - 0.5) * 0.06);
  vec3 skin = vec3(0.60, 0.315, 0.205) * (0.10 + 0.95 * lit) * (0.90 + 0.18 * fine) + vec3(1.0, 0.8, 0.65) * shine * 0.10;
  skin *= 0.93 + 0.12 * noise(vWhere * vec2(9.0, 12.0));
  color = vec4(pow(mix(skin, vec3(0.008, 0.005, 0.004), hair), vec3(0.4545)), max(smoothstep(-0.98, -0.34, vFall), max(1.0 - smoothstep(0.10, 0.45, abs(vWhere.y)), smoothstep(0.85, 1.15, vWhere.x)) * smoothstep(-1.10, -0.86, vFall)));
}`;

export async function createParting(canvas: HTMLCanvasElement): Promise<Parting | null> {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: true });
  if (!gl) return null;
  const names = ["uSize", "uGrown", "uTurn", "uPlace"];
  const [hair, skin] = await Promise.all([program(gl, HAIR_VS, HAIR_FS, names), program(gl, SKIN_VS, SKIN_FS, names)]);
  if (!hair || !skin) return null;

  const next = dice(97);
  const rows = Array.from({ length: HAIRS }, () => {
    const lock = Math.floor(next() * 90), th = -1.15 + (lock / 90) * 2.55;
    const near = next() < 0.55; // most hairs that are seen start near the parting
    const ph = near ? 0.004 + 0.42 * next() : 0.4 + 0.95 * next();
    return [th, ph * (next() < 0.5 ? -1 : 1), 2.1 + next() * 1.1, near ? 0.35 + 0.65 * next() : 0.6 * next(), ((lock * 37) % 90) / 90, next() + next() - 1, next(), next()];
  }).sort((a, b) => a[3] - b[3]); // the lower layers first
  const hairs = gl.createVertexArray();
  gl.bindVertexArray(hairs);
  input(gl, 0, strip(PARTS), 2, 0);
  input(gl, 1, new Float32Array(rows.flatMap((r) => r.slice(0, 4))), 4, 1);
  input(gl, 2, new Float32Array(rows.flatMap((r) => r.slice(4))), 4, 1);

  const A = 60, B = 60, at: number[] = [], faces: number[] = [];
  for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) at.push(-1.56 + (i / A) * 3.12, -3.1 + (j / B) * 6.2);
  for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) {
    const k = i * (B + 1) + j;
    faces.push(k, k + 1, k + B + 1, k + 1, k + B + 2, k + B + 1);
  }
  const head = gl.createVertexArray();
  gl.bindVertexArray(head);
  input(gl, 0, new Float32Array(at), 2, 0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(faces), gl.STATIC_DRAW);

  return {
    paint(v) {
      if (gl.isContextLost()) return false;
      const w = Math.round(v.width * v.scale), h = Math.round(v.height * v.scale);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.depthMask(true);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST);
      for (const it of [skin, hair]) {
        gl.useProgram(it.p);
        gl.uniform2f(it.u.uSize, w, h);
        gl.uniform1f(it.u.uGrown, v.grown);
        gl.uniform1f(it.u.uTurn, v.turn);
        gl.uniform3f(it.u.uPlace, v.x, v.y, v.size);
        if (it === skin) {
          blend(gl);
          gl.bindVertexArray(head);
          gl.drawElements(gl.TRIANGLES, faces.length, gl.UNSIGNED_SHORT, 0);
        } else {
          blend(gl);
          gl.depthMask(false);
          gl.bindVertexArray(hairs);
          gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (PARTS + 1) * 2, HAIRS);
        }
      }
      return true;
    },
  };
}
