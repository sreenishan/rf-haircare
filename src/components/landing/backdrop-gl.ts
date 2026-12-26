import { HAIR_LIGHT, HEAD, RIBBON, blend, dice, input, program, strip } from "./hair-gl";

/** Two long locks of 3D hair that twist and cross down the page (WebGL2, no library). */

export type BackdropView = {
  width: number; height: number; scale: number; time: number;
  /** How far the page has moved, in screens. */ page: number;
  /** Lower behind words, so that they stay easy to read. */ light: number;
  mouse: [number, number];
};
export type Backdrop = { paint(v: BackdropView): boolean };

const HAIRS = 520, PARTS = 72;

const FLOW_VS = HEAD + `
layout(location = 0) in vec2 aAt; layout(location = 1) in vec4 aOne;
out vec2 vEdge; out vec3 vPos, vAlong; out float vSide, vIn, vShade;` + RIBBON + `
vec3 at(float t) {
  float y = mix(-3.6, 3.6, t), p = y - uPage * 2.6, second = step(0.74, aOne.w), dir = 1.0 - 2.0 * second;
  vec3 mid = vec3(sin(p * 0.62 + 0.6) * wide() * 0.62 * dir, y, cos(p * 0.47 + second * 2.0) * 0.9 - 0.7 - second * 0.9);
  float open = mix(0.08, 0.40, 0.5 + 0.5 * sin(p * 0.83 + second * 1.7)) * (1.0 - 0.45 * second);
  float turn = aOne.y * 6.2832 + p * 1.15 + uTime * 0.10, r = sqrt(aOne.x) * open + step(0.96, aOne.z) * 0.07;
  mid.x += cos(turn) * r * 1.25 + 0.012 * sin(p * 2.1 + aOne.z * 6.0 + uTime * 0.7) + 0.05 * sin(p * 1.3 - uTime * 0.5);
  mid.z += sin(turn) * r;
  vec2 away = mid.xy - uMouse; mid.xy += normalize(away + 1e-4) * 0.42 * exp(-dot(away, away) * 1.6);
  return mid;
}
void main() {
  ribbon(at(aAt.x), at(aAt.x + 0.004), aAt.y, 0.0052 + 0.0042 * rnd(aOne.y * 77.0));
  vSide = aAt.y; vIn = aOne.x; vShade = rnd(aOne.z * 31.0);
}`;
const FLOW_FS = HEAD + `
in vec2 vEdge; in vec3 vPos, vAlong; in float vSide, vIn, vShade; uniform float uLight; out vec4 color;` + HAIR_LIGHT + `
void main() {
  vec4 c = hairLight(mix(vec3(0.010, 0.006, 0.004), vec3(0.060, 0.026, 0.013), vShade), vec3(1.0, 0.62, 0.36), vSide);
  c.rgb *= mix(0.30, 1.0, smoothstep(0.0, 0.75, vIn)) * smoothstep(-2.6, 0.2, vPos.z) * 1.15 * uLight;
  color = vec4(pow(c.rgb, vec3(0.4545)), c.a * 0.96);
}`;

export async function createBackdrop(canvas: HTMLCanvasElement): Promise<Backdrop | null> {
  const gl = canvas.getContext("webgl2", { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return null;
  const flow = await program(gl, FLOW_VS, FLOW_FS, ["uSize", "uMouse", "uTime", "uPage", "uLight"]);
  if (!flow) return null;
  const next = dice(1234);
  // The inner hairs first, so that the outer ones lie over them.
  const rows = Array.from({ length: HAIRS }, () => [next(), next(), next(), next()]).sort((a, b) => a[0] - b[0]);
  gl.bindVertexArray(gl.createVertexArray());
  input(gl, 0, strip(PARTS), 2, 0);
  input(gl, 1, new Float32Array(rows.flat()), 4, 1);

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
      gl.clear(gl.COLOR_BUFFER_BIT);
      blend(gl);
      gl.useProgram(flow.p);
      gl.uniform2f(flow.u.uSize, w, h);
      gl.uniform2f(flow.u.uMouse, v.mouse[0], v.mouse[1]);
      gl.uniform1f(flow.u.uTime, v.time);
      gl.uniform1f(flow.u.uPage, v.page);
      gl.uniform1f(flow.u.uLight, v.light);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, (PARTS + 1) * 2, HAIRS);
      return true;
    },
  };
}
