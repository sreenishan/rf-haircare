/**
 * A live 3D model of one hair in a round piece of scalp, cut open to show the
 * follicle, oil gland, bulb and blood vessels. Plain WebGL, no library.
 * The model is centred on x = z = 0; the skin surface is at y = 1.36 and the root at y = -3.3.
 */
export type Part = "hair" | "surface" | "gland" | "follicle" | "bulb" | "supply";
export type View = {
  /** Height the camera looks at, turn and tilt in radians, distance from the model. */
  y: number;
  turn: number;
  tilt: number;
  distance: number;
  /** Moves the model on screen: 0 is the middle, 1 is the right or top edge. */
  offsetX: number;
  offsetY: number;
  /** The part that glows. */
  part?: Part;
  seconds: number;
};
type Vec = [number, number, number];
/** Turns a point on the model into pixels on the canvas. */
type ToScreen = (p: Vec) => [x: number, y: number];
export type Hair3D = { draw: (view: View) => ToScreen; setQuality: (q: number) => void; dispose: () => void };

const VERTEX = `
attribute vec3 p,n;
uniform mat4 P,V;
uniform vec4 T;
uniform float kind,time;
varying vec3 N,W,M;
varying float Z;
void main(){ vec3 q=p*T.w+T.xyz;
M=q;
if(kind<.5){ float u=max(0.,q.y-1.3);
q.x+=u*u*(.042+.006*sin(time*1.1+q.x*2.));
q.z-=u*u*.012;
}
vec4 w=V*vec4(q,1.);
W=w.xyz;
N=mat3(V)*n;
Z=q.y;
gl_Position=P*w;
}
`;

// kind: 0 hair, 1 follicle wall, 2 skin (surface, middle layer, fat), 3 smooth parts
const FRAGMENT = `
precision highp float;
varying vec3 N,W,M;
uniform vec3 C,C2;
uniform float cut,on;
uniform float kind,time;
float h(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.72)))*43758.5);
}
float ns(vec3 p){ vec3 i=floor(p),f=fract(p);
f=f*f*(3.-2.*f);
return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);
}
vec2 h2(vec2 p){ return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5);
}
vec2 cells(vec2 p){ vec2 i=floor(p),f=fract(p);
float a=9.,b=9.;
for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){ vec2 g=vec2(x,y);
float d=length(g+.15+.7*h2(i+g)-f);
if(d<a){ b=a;
a=d;
}
else if(d<b)b=d;
}
return vec2(a,b-a);
}
void main(){ float a=atan(M.x,M.z),rr=length(M.xz);
if(cut>0.&&abs(a)<cut)discard;
vec3 n=normalize(N),v=normalize(-W);
if(dot(n,v)<0.)n=-n;
float lit=on;
vec3 b;
if(kind<.5){ float t=ns(vec3(sin(a)*7.,M.y*.35,cos(a)*7.));
b=mix(C,C2,t);
}
else if(kind<1.5)b=mix(C,C2,ns(M*vec3(5.,9.,5.))*.6+ns(M*18.)*.4);
else if(kind<2.5){ a=abs(a);
float s=abs(abs(a)-1.28)<.004?rr:a*2.2;
float w=ns(vec3(s*3.,1.,a)),top=1.12+.12*(w-.5),fat=-2.05+.5*(ns(vec3(s*1.6,4.,a))-.5);
vec3 bp=vec3(s*4.,M.y*13.,a*2.);
vec3 bump=vec3(ns(bp),ns(bp+9.),ns(bp+17.))*.7+vec3(ns(bp*2.7),ns(bp*2.7+5.),ns(bp*2.7+11.))*.3-.5;
vec3 derm=mix(vec3(.84,.5,.43),vec3(.95,.68,.6),ns(vec3(s*1.6,M.y*9.,a*3.))*.6+ns(vec3(s*9.,M.y*26.,a))*.4);
vec2 q=cells(vec2(s*2.6,M.y*2.6));
vec3 fc=mix(vec3(.5,.22,.08),mix(vec3(.96,.72,.27),vec3(.8,.5,.14),smoothstep(.0,.6,q.x)),smoothstep(.02,.12,q.y));
vec3 ep=mix(vec3(.86,.58,.4),vec3(.95,.74,.54),ns(M*vec3(9.,30.,9.)));
if(M.y>1.3){ vec2 k=cells(M.xz*4.);
ep*=.86+.14*smoothstep(.0,.1,k.y);
}
b=mix(derm,fc,smoothstep(fat+.05,fat-.05,M.y));
b=mix(b,ep,smoothstep(top-.02,top+.02,M.y));
n=normalize(n+bump*(M.y<fat?.16:.34));
b*=mix(.74,1.,smoothstep(.3,1.,rr));
lit*=.3*smoothstep(top-.05,top+.05,M.y);
}
else b=mix(C,C2,ns(M*4.));
vec3 l=normalize(vec3(.42,.5,1.)),r=normalize(vec3(-.9,.2,-.35));
float d=max(dot(n,l),0.),s=pow(max(dot(n,normalize(l+v)),0.),kind>2.5?60.:26.),rim=pow(1.-max(dot(n,v),0.),3.);
vec3 c=b*(.3+.92*d)+vec3(1.,.93,.82)*s*(kind>2.5?.55:.22)+b*max(dot(n,r),0.)*.5+vec3(.36,.95,.64)*rim*(.14+lit*(.7+.25*sin(time*3.)))+b*lit*.18;
c*=mix(.55,1.,smoothstep(-5.6,-2.,M.y));
gl_FragColor=vec4(pow(c,vec3(.86)),smoothstep(-6.2,-4.4,M.y)*smoothstep(6.2,4.4,M.y));
}
`;

const TAU = Math.PI * 2;
/** Half the angle of the wedge that is cut out of the skin. */
const CUT = 1.28;
const FOLLICLE_CUT = 1.05;
const TOP = 1.36;
const BOTTOM = -4.3;

const FOLLICLE_OUT = [[0.36, 1.36], [0.34, 1], [0.33, 0], [0.34, -1.4], [0.4, -2], [0.62, -2.6], [0.66, -3], [0.5, -3.35], [0.12, -3.5], [0, -3.52]];
const FOLLICLE_IN = [[0.27, 1.36], [0.26, 0], [0.27, -1.5], [0.32, -2.05], [0.51, -2.62], [0.55, -3], [0.4, -3.28], [0.1, -3.4], [0, -3.42]];

const BROWN: [Vec, Vec] = [[0.24, 0.12, 0.06], [0.5, 0.28, 0.15]];
const SKIN: [Vec, Vec] = [[0.86, 0.52, 0.42], [0.86, 0.52, 0.42]];
const RED: [Vec, Vec] = [[0.66, 0.05, 0.05], [0.85, 0.14, 0.12]];
const BLUE: [Vec, Vec] = [[0.12, 0.2, 0.52], [0.2, 0.32, 0.7]];
const YELLOW: [Vec, Vec] = [[0.88, 0.62, 0.16], [1, 0.82, 0.38]];

type Mesh = { vertices: WebGLBuffer; indices: WebGLBuffer; count: number };
type Item = { mesh: Mesh; colors: [Vec, Vec]; place: [number, number, number, number]; cut: number; kind: number; part: Part };

/** A smooth curve through the given points. */
function curve(points: number[][], t: number): Vec {
  const last = points.length - 1;
  const at = Math.min(last - 1e-6, Math.max(0, t * last));
  const i = Math.floor(at);
  const f = at - i;
  const p = (k: number) => points[Math.min(last, Math.max(0, k))];
  return [0, 1, 2].map((c) => {
    const [a, b, d, e] = [p(i - 1)[c], p(i)[c], p(i + 1)[c], p(i + 2)[c]];
    return 0.5 * (2 * b + (d - a) * f + (2 * a - 5 * b + 4 * d - e) * f * f + (3 * b - a - 3 * d + e) * f * f * f);
  }) as Vec;
}

/** Radius of an outline, given as [radius, height] from top to bottom, at one height. */
function radiusAt(outline: number[][], y: number) {
  for (let i = 0; i < outline.length - 1; i++) {
    const [a, b] = [outline[i], outline[i + 1]];
    if (y <= a[1] && y >= b[1]) return a[0] + ((b[0] - a[0]) * (a[1] - y)) / (a[1] - b[1]);
  }
  return y > outline[0][1] ? outline[0][0] : 0;
}

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const minus = (a: Vec, b: Vec): Vec => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const unit = (a: Vec): Vec => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

function buildItems(gl: WebGLRenderingContext): Item[] {
  const mesh = (rows: number, cols: number, at: (u: number, w: number) => Vec): Mesh => {
    const v: number[] = [];
    const ix: number[] = [];
    const e = 1e-3;
    for (let i = 0; i <= rows; i++) {
      for (let j = 0; j <= cols; j++) {
        const u = i / rows;
        const w = j / cols;
        const n = unit(cross(minus(at(u, w + e), at(u, w - e)), minus(at(Math.min(1, u + e), w), at(Math.max(0, u - e), w))));
        v.push(...at(u, w), ...n);
        if (i < rows && j < cols) {
          const k = i * (cols + 1) + j;
          ix.push(k, k + 1, k + cols + 1, k + 1, k + cols + 2, k + cols + 1);
        }
      }
    }
    const vertices = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
    const indices = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(ix), gl.STATIC_DRAW);
    return { vertices, indices, count: ix.length };
  };
  /** Spins an outline around the middle, like clay on a wheel. */
  const lathe = (outline: number[][]) => {
    const points = outline.map((p) => [p[0], p[1], 0]);
    return mesh(140, 72, (u, w) => {
      const [r, y] = curve(points, u);
      const a = w * TAU;
      return [Math.sin(a) * Math.max(0, r), y, Math.cos(a) * Math.max(0, r)];
    });
  };
  const tube = (points: number[][], from: number, to: number, rows: number) =>
    mesh(rows, 14, (u, w) => {
      const c = curve(points, u);
      const along = unit(minus(curve(points, Math.min(1, u + 0.01)), curve(points, Math.max(0, u - 0.01))));
      const side = unit(cross(along, Math.abs(along[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      const up = cross(along, side);
      const r = from + (to - from) * u;
      const x = Math.cos(-w * TAU) * r;
      const y = Math.sin(-w * TAU) * r;
      return [c[0] + side[0] * x + up[0] * y, c[1] + side[1] * x + up[1] * y, c[2] + side[2] * x + up[2] * y];
    });
  /** The flat face left by the cut, between two outlines. */
  const face = (y0: number, y1: number, angle: number, inner: (y: number) => number, outer: (y: number) => number) =>
    mesh(60, 26, (u, w) => {
      const y = y0 + (y1 - y0) * u;
      const r = inner(y) + (outer(y) - inner(y)) * w;
      return [Math.sin(angle) * r, y, Math.cos(angle) * r];
    });

  const items: Item[] = [];
  const add = (part: Part, m: Mesh, colors: [Vec, Vec], more: Partial<Item> = {}) => items.push({ mesh: m, colors, place: [0, 0, 0, 1], cut: 0, kind: 3, part, ...more });

  // The main hair, its bulb, and the follicle around it
  add("hair", lathe([[0.14, 6], [0.15, 4], [0.16, 2], [0.17, 0], [0.18, -1.6], [0.22, -2.1], [0.38, -2.65], [0.4, -2.95], [0.25, -3.2], [0, -3.27]]), BROWN, { kind: 0 });
  add("follicle", lathe(FOLLICLE_OUT), [[0.78, 0.36, 0.32], [0.92, 0.55, 0.48]], { kind: 1, cut: FOLLICLE_CUT });
  add("follicle", lathe(FOLLICLE_IN), [[0.6, 0.2, 0.2], [0.75, 0.32, 0.3]], { kind: 1, cut: FOLLICLE_CUT });

  // The round piece of skin, closed on both sides of the cut
  add("surface", lathe([[0.3, TOP - 0.05], [0.42, TOP], [1.1, TOP], [1.9, TOP], [2.14, TOP - 0.02], [2.2, TOP - 0.1], [2.2, 0.6], [2.2, -1], [2.2, -2.6], [2.2, -4.1], [2.14, BOTTOM], [1, BOTTOM], [0, BOTTOM]]), SKIN, { kind: 2, cut: CUT });
  for (const side of [1, -1]) {
    add("surface", face(TOP - 0.01, BOTTOM, side * CUT, (y) => (y < -3.5 ? 0 : radiusAt(FOLLICLE_OUT, y) - 0.02), (y) => (y > TOP - 0.1 ? 2.14 : 2.2)), SKIN, { kind: 2 });
    add("follicle", face(TOP, -3.42, side * FOLLICLE_CUT, (y) => radiusAt(FOLLICLE_IN, y), (y) => radiusAt(FOLLICLE_OUT, y)), [[0.9, 0.5, 0.46], [0.98, 0.68, 0.62]], { kind: 1 });
  }

  // The hairs behind it
  for (const [x, z, lean] of [[-1.15, -0.8, 0], [1.3, -0.75, 0.1], [-1.75, 0.2, 0], [0.15, -1.55, 0.1], [1.75, 0.2, 0.1], [-0.75, -1.7, 0], [1, -1.65, 0.1], [-1.75, -0.85, 0]]) {
    add("hair", tube([[x, 1.2, z], [x + 0.02, 2.6, z], [x + lean * 0.5, 4.2, z], [x + lean, 6.3, z]], 0.085, 0.05, 40), BROWN, { kind: 0 });
  }

  // Oil gland and its duct
  const ball = mesh(28, 36, (u, w) => [Math.sin(u * Math.PI) * Math.sin(w * TAU), Math.cos(u * Math.PI), Math.sin(u * Math.PI) * Math.cos(w * TAU)]);
  for (const [x, y, z, r] of [[0.95, 0.02, 0.1, 0.34], [1.25, -0.2, 0.02, 0.3], [0.9, -0.36, 0.14, 0.33], [1.2, -0.55, 0.1, 0.27], [1.12, 0.2, -0.15, 0.25], [0.98, -0.18, -0.25, 0.32], [1.4, 0.02, -0.18, 0.22], [1.06, -0.66, -0.1, 0.22]]) {
    add("gland", ball, YELLOW, { place: [x * 0.98, y, z * 0.7 + 0.34, r * 0.92] });
  }
  add("gland", tube([[0.28, 0.62, 0.16], [0.5, 0.52, 0.26], [0.72, 0.28, 0.34], [0.95, 0.05, 0.38]], 0.09, 0.17, 30), YELLOW);

  // The bulb, and the blood vessels that feed it
  add("bulb", ball, [[0.78, 0.12, 0.1], [0.95, 0.3, 0.22]], { place: [0, -3.32, 0, 0.2] });
  const vessel = (side: number, away: number, wave: number, thick: number) =>
    tube(
      Array.from({ length: 12 }, (_, i) => {
        const r = away + wave * Math.sin(i * 0.95);
        const a = side * (CUT - 0.045);
        return [Math.sin(a) * r, -4.35 + i * 0.42, Math.cos(a) * r];
      }),
      thick,
      0.025,
      90
    );
  add("supply", vessel(1, 1.62, 0.1, 0.075), RED);
  add("supply", vessel(1, 1.86, 0.08, 0.07), BLUE);
  add("supply", vessel(-1, 1.15, 0.13, 0.085), RED);
  add("supply", vessel(-1, 1.5, 0.1, 0.08), BLUE);
  add("supply", tube([[0.35, -6.4, -0.3], [0.28, -5, -0.1], [0.1, -4.1, 0], [0, -3.45, 0]], 0.11, 0.07, 40), RED);
  add("supply", tube([[-0.4, -6.4, 0.1], [-0.26, -5.1, 0.12], [-0.12, -4.2, 0.04], [-0.02, -3.45, 0.02]], 0.11, 0.07, 40), BLUE);
  return items;
}

/** Returns null when the browser cannot show WebGL. */
export function createHair3D(canvas: HTMLCanvasElement): Hair3D | null {
  const gl = canvas.getContext("webgl", { antialias: true, alpha: true, premultipliedAlpha: false });
  if (!gl) return null;

  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const u = (name: string) => gl.getUniformLocation(program, name);
  const loc = { P: u("P"), V: u("V"), T: u("T"), C: u("C"), C2: u("C2"), cut: u("cut"), kind: u("kind"), on: u("on"), time: u("time") };
  const position = gl.getAttribLocation(program, "p");
  const normal = gl.getAttribLocation(program, "n");
  const items = buildItems(gl);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enableVertexAttribArray(position);
  gl.enableVertexAttribArray(normal);
  gl.clearColor(0, 0, 0, 0);
  let quality = 1;

  return {
    setQuality: (q) => {
      quality = q;
    },
    dispose: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
    draw: ({ y, turn, tilt, distance, offsetX, offsetY, part, seconds }) => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      const scale = Math.min(window.devicePixelRatio || 1, 1.75) * quality;
      const pw = Math.max(1, Math.round(w * scale));
      const ph = Math.max(1, Math.round(h * scale));
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw;
        canvas.height = ph;
      }
      gl.viewport(0, 0, pw, ph);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const f = 1 / Math.tan(0.36);
      const P = [(f * h) / w, 0, 0, 0, 0, f, 0, 0, -offsetX, -offsetY, -1.02, -1, 0, 0, -0.4, 0];
      const [c, s, ct, st] = [Math.cos(turn), Math.sin(turn), Math.cos(tilt), Math.sin(tilt)];
      const V = [c, s * st, -s * ct, 0, 0, ct, st, 0, s, -c * st, c * ct, 0, 0, -y * ct, -y * st - distance, 1];
      gl.uniformMatrix4fv(loc.P, false, P);
      gl.uniformMatrix4fv(loc.V, false, V);
      gl.uniform1f(loc.time, seconds);
      for (const o of items) {
        gl.bindBuffer(gl.ARRAY_BUFFER, o.mesh.vertices);
        gl.vertexAttribPointer(position, 3, gl.FLOAT, false, 24, 0);
        gl.vertexAttribPointer(normal, 3, gl.FLOAT, false, 24, 12);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, o.mesh.indices);
        gl.uniform4fv(loc.T, o.place);
        gl.uniform3fv(loc.C, o.colors[0]);
        gl.uniform3fv(loc.C2, o.colors[1]);
        gl.uniform1f(loc.cut, o.cut);
        gl.uniform1f(loc.kind, o.kind);
        gl.uniform1f(loc.on, o.part === part ? 1 : 0);
        gl.drawElements(gl.TRIANGLES, o.mesh.count, gl.UNSIGNED_SHORT, 0);
      }
      return (p) => {
        const at = (r: number) => V[r] * p[0] + V[4 + r] * p[1] + V[8 + r] * p[2] + V[12 + r];
        const [vx, vy, vz] = [at(0), at(1), at(2)];
        return [(((P[0] * vx + P[8] * vz) / -vz) * 0.5 + 0.5) * w, (0.5 - ((P[5] * vy + P[9] * vz) / -vz) * 0.5) * h];
      };
    },
  };
}
