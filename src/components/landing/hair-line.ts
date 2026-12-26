/**
 * The hair that runs through the lower half of the home page: the 3D root from the
 * sign-in page, upside down, with one long hair that follows a line down the page.
 */
import { HAIR, KEY, lookAt, mul, prepare } from "@/components/auth/hair-root";

/** Where the model is: its middle in page pixels, pixels for each of its units, and its lean. */
export type Root = { px: number; py: number; S: number; lean: number };
/** x, y, z and radius, in page pixels. */
export type Point = [x: number, y: number, z: number, r: number];
/** The height in the model that sits at (px, py). */
export const MIDDLE = -0.62;
const SIDES = 24;
const SUN = new Float32Array([1 / 2.6, 0, 0, 0, 0, 1 / 2.6, 0, 0, 0, 0, -2 / 9, 0, 0, 0, -12 / 9, 1]);

export async function startHairLine(el: HTMLCanvasElement, phone: boolean, stop: () => boolean) {
  const made = await prepare(el, phone, stop, true);
  if (!made) return null;
  const { gl, at, program, parts, buffer, mapSize } = made;
  const array = gl.createVertexArray();
  const points = gl.createBuffer();
  const order = gl.createBuffer();
  gl.bindVertexArray(array);
  gl.bindBuffer(gl.ARRAY_BUFFER, points);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, order);
  for (const [i, n, o] of [[0, 3, 0], [1, 3, 12], [2, 4, 24]]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, n, gl.FLOAT, false, 40, o);
  }
  let root: Root | null = null;
  let line: Point[] = [];

  return {
    /** The line starts where the model's own hair ends. */
    setLine(next: Point[], o: Root) {
      const m = Math.sin(o.lean), k = Math.cos(o.lean);
      const v = new Float32Array(next.length * (SIDES + 1) * 10);
      const idx = new Uint32Array((next.length - 1) * SIDES * 6);
      let len = 1, tex = 1, a = 0, b = 0;
      next.forEach((p, i) => {
        const from = next[Math.max(0, i - 1)], to = next[Math.min(next.length - 1, i + 1)];
        const l = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
        const tx = (to[0] - from[0]) / l, ty = -(to[1] - from[1]) / l;
        if (i) {
          const d = Math.hypot(p[0] - from[0], p[1] - from[1]) / o.S;
          len += d;
          tex += (d * HAIR * o.S) / p[3];
        }
        for (let s = 0; s <= SIDES; s++) {
          v.set([(p[0] - o.px) / o.S + MIDDLE * m, -(p[1] - o.py) / o.S + MIDDLE * k, p[2] / o.S, ty, -tx, 0, tex, len, s / SIDES, p[3] / o.S], a);
          a += 10;
          if (s < SIDES && i < next.length - 1) {
            const q = i * (SIDES + 1) + s;
            idx.set([q, q + SIDES + 1, q + 1, q + 1, q + SIDES + 1, q + SIDES + 2], b);
            b += 6;
          }
        }
      });
      gl.bindVertexArray(array);
      gl.bindBuffer(gl.ARRAY_BUFFER, points);
      gl.bufferData(gl.ARRAY_BUFFER, v, gl.STATIC_DRAW);
      gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, idx, gl.STATIC_DRAW);
      root = o;
      line = next;
    },

    /** `top` is the page place of the canvas, `grow` how long the hair is, `sharp` canvas pixels for each page pixel. */
    draw(time: number, mouse: number, top: number, grow: number, sharp: number) {
      const w = el.width, h = el.height, o = root;
      if (!w || !h || !o || gl.isContextLost()) return;
      const a = time * 0.22 + 0.35 + mouse * 0.5, c = Math.cos(a), s = Math.sin(a), k = Math.cos(o.lean), m = Math.sin(o.lean);
      const sx = o.px * sharp, sy = (o.py - top) * sharp, S = o.S * sharp;
      const eye = [MIDDLE * m, MIDDLE * k, 9];
      const mid: [number, number, number] = [-0.8 * m, -0.8 * k, 0];
      gl.useProgram(program);
      gl.uniformMatrix4fv(at.uView, false, new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -eye[0], -eye[1], -eye[2], 1]));
      gl.uniformMatrix4fv(at.uProj, false, new Float32Array([(18 * S) / w, 0, 0, 0, 0, (18 * S) / h, 0, 0, 1 - (sx / w) * 2, (sy / h) * 2 - 1, -1.5, -1, 0, 0, -12.5, 0]));
      gl.uniformMatrix4fv(at.uSun, false, mul(SUN, lookAt([KEY[0] * 6 + mid[0], KEY[1] * 6 + mid[1], KEY[2] * 6], mid)));
      gl.uniformMatrix3fv(at.uTurn, false, new Float32Array([k * c, -m * c, -s, m, k, 0, k * s, -m * s, c]));
      gl.uniform3fv(at.uEye, eye);
      gl.uniform3fv(at.uKey, KEY);
      gl.uniform1f(at.uTime, time);
      gl.uniform1f(at.uSpin, a);
      gl.uniform1f(at.uGrow, grow);
      gl.uniform1f(at.uTaper, 260 / o.S);
      gl.uniform1f(at.uFlat, 0);
      gl.uniform2f(at.uUnit, 2 / w, 2 / h);
      gl.uniform1i(at.uLine, 0);

      const model = (shadow: boolean) => {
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
      };
      const seen = sy > -3 * S && sy < h + 4 * S;
      gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
      gl.viewport(0, 0, mapSize, mapSize);
      gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(at.uShadow, 1);
      gl.uniform1i(at.uMap, 2);
      if (seen) model(true);

      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform1i(at.uShadow, 0);
      gl.uniform1i(at.uMap, 1);
      // Only the parts of the long hair that are on screen
      const runs: [number, number][] = [];
      const wide = w / sharp;
      line.forEach((p, i) => {
        if (i === line.length - 1 || p[1] < top - 60 || p[1] > top + h / sharp + 60 || p[0] < -60 || p[0] > wide + 60) return;
        const last = runs[runs.length - 1];
        if (last && last[0] + last[1] === i) last[1]++;
        else runs.push([i, 1]);
      });
      const strand = (dx: number, dy: number) => {
        gl.uniform3f(at.uPan, ((sx + dx * sharp - MIDDLE * m * S) / w) * 2 - 1, 1 - ((sy + dy * sharp + MIDDLE * k * S) / h) * 2, S);
        for (const [from, n] of runs) gl.drawElements(gl.TRIANGLES, n * SIDES * 6, gl.UNSIGNED_INT, from * SIDES * 24);
      };
      gl.uniform1i(at.uLine, 1);
      gl.uniform1i(at.uPart, 0);
      gl.bindVertexArray(array);
      // Its soft shadow on the page: a few see-through copies, each a little wider
      gl.enable(gl.BLEND);
      gl.enable(gl.CULL_FACE);
      gl.depthMask(false);
      gl.uniform1f(at.uFlat, 0.05);
      for (let i = 0; i < 7; i++) {
        gl.uniform1f(at.uFat, 0.5 + i * 0.22);
        strand(9, 15);
      }
      gl.depthMask(true);
      gl.disable(gl.CULL_FACE);
      gl.disable(gl.BLEND);
      gl.uniform1f(at.uFlat, 0);
      gl.uniform1f(at.uFat, 1);
      strand(0, 0);
      gl.uniform1i(at.uLine, 0);
      if (seen) model(false);
    },
  };
}
export type HairLine = NonNullable<Awaited<ReturnType<typeof startHairLine>>>;
