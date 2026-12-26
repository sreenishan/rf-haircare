/** What the 3D hair of the home page shares: the camera, one hair as a ribbon, and its light. */

export const HEAD = `#version 300 es
precision highp float;
uniform vec2 uSize, uMouse; uniform float uTime, uPage;
const float F = 2.2, EYE = 5.0, HALF = 2.2727;
float wide() { return HALF * uSize.x / uSize.y; }
vec4 project(vec3 p) { float w = EYE - p.z; return vec4(p.x * F * uSize.y / uSize.x, p.y * F, (w * 12.4 - 9.6) / 11.6, w); }
float rnd(float n) { return fract(sin(n * 91.345) * 47453.5453); }
`;

/** Turns a line in space into a ribbon that faces the camera. */
export const RIBBON = `
void ribbon(vec3 a, vec3 b, float side, float width) {
  vec4 p = project(a), q = project(b); vec2 h = uSize * 0.5;
  vec2 way = normalize((q.xy / q.w - p.xy / p.w) * h + vec2(1e-5, 0.0));
  float px = width * F / p.w * h.y, r = max(px, 0.6) + 0.8;
  gl_Position = vec4(p.xy + vec2(way.y, -way.x) * side * r / h * p.w, p.z, p.w);
  vEdge = vec2(r, px); vPos = a; vAlong = normalize(b - a);
}`;

export const HAIR_LIGHT = `
vec4 hairLight(vec3 base, vec3 shineColor, float side) {
  float cover = 1.0 - smoothstep(max(vEdge.y, 0.6) - 0.6, max(vEdge.y, 0.6) + 0.7, abs(side) * vEdge.x); cover *= min(1.0, vEdge.y / 0.6);
  vec3 sun = normalize(vec3(0.65, 0.55, 0.6)), V = normalize(vec3(0.0, 0.0, EYE) - vPos), T = normalize(vAlong), S = normalize(cross(T, V)), C = cross(S, T);
  float u = clamp(side * vEdge.x / max(vEdge.y, 0.6), -1.0, 1.0); vec3 N = normalize(S * u + C * sqrt(max(0.0, 1.0 - u * u)));
  float lit = max(0.0, dot(N, sun)), d = dot(T, normalize(sun + V)), shine = pow(max(0.0, 1.0 - d * d), 46.0), edge = pow(1.0 - max(0.0, dot(N, V)), 2.0);
  vec3 c = base * (0.25 + 2.4 * lit) + shineColor * shine * lit * 0.55 + vec3(0.10, 0.42, 0.27) * edge * 0.20;
  return vec4(c, cover);
}`;

/** The outline of one ribbon with this many parts. */
export const strip = (parts: number) => new Float32Array(Array.from({ length: parts + 1 }, (_, i) => [i / parts, -1, i / parts, 1]).flat());

/** Random numbers that are the same on every visit. */
export function dice(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

/** Prepares a program. Where the browser can, it does so in the background, so scrolling never waits. */
export async function program(gl: WebGL2RenderingContext, vs: string, fs: string, names: string[]) {
  const background = gl.getExtension("KHR_parallel_shader_compile");
  const p = gl.createProgram()!;
  for (const [type, code] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, code);
    gl.compileShader(s);
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  while (background && !gl.isContextLost() && !gl.getProgramParameter(p, background.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 30));
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    if (process.env.NODE_ENV !== "production") console.error(gl.getProgramInfoLog(p), gl.getAttachedShaders(p)?.map((s) => gl.getShaderInfoLog(s)).join("\n"));
    return null;
  }
  return { p, u: Object.fromEntries(names.map((n) => [n, gl.getUniformLocation(p, n)])) };
}

/** Fills one input of the vertex shader. `each` is 1 for a value per hair. */
export function input(gl: WebGL2RenderingContext, at: number, data: Float32Array, size: number, each: 0 | 1) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, size, gl.FLOAT, false, 0, 0);
  gl.vertexAttribDivisor(at, each);
}

/** Hair is laid over what is already there. */
export function blend(gl: WebGL2RenderingContext) {
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
}
