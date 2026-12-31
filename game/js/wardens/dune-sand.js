// Sand that the dune warden moves: the heap round the foot of its fin. Real ground, lit like the land, made anew every frame.
// Places are kept on a flat map round a fixed point: X and Z in metres along two level directions, and the height of the land above that plane.
import { HEAD } from '../shaders.js';
import { anyPerp, cross, mix } from '../math.js';
const { sin, floor, hypot, max } = Math;

const CELL = 1.5, MOST = 3000, VERT = 9; // metres between two known heights; the buffers: corners, and numbers for each
const VS = HEAD + `
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec3 aU; uniform vec3 uO;
out vec3 vRel,vN,vU; void main(){ vRel=uO+aP; vN=aN; vU=aU; gl_Position=uVP*vec4(vRel,1); }`;
const FS = HEAD + `in vec3 vRel,vN,vU; layout(location=0) out vec4 o0; layout(location=1) out vec4 o1; layout(location=2) out vec4 o2; uniform float uId; uniform vec3 uSandC,uEX,uEZ,uUpW; uniform sampler2DArray uDet;
void main(){ vec2 p=vU.xy; vec4 a=texture(uDet,vec3(p*.25,2.)),b=texture(uDet,vec3(mat2(.81,.59,-.59,.81)*p*1.1,2.)),c=texture(uDet,vec3(p.yx*.061+.3,1.)); float near=smoothstep(26.,5.,length(vRel)),fr=1.-vU.z; if(fr<.004) discard; /* its rim is no cut: it dips into the land, a little unevenly */
 vec3 N=normalize(vN); float ph=dot(p,vec2(4.4,2.6))+a.w*.6+c.w*13.,t=fract(ph); vec2 d=(a.xy*2.-1.)*.42+(b.xy*2.-1.)*.3*near+vec2(.86,.51)*(t<.66?-.2*sin(t/.66*PI):.46*sin((t-.66)/.34*PI))*.42*smoothstep(.15,.6,vU.z)*smoothstep(60.,20.,length(vRel)); N=normalize(N+uEX*d.x+uEZ*d.y);
 vec3 al=uSandC*vec3(.98,.94,.96)*(.74+.5*a.w)*(1.+(b.w-.5)*.3*near)*(1.+(c.w-.5)*.25)*mix(1.08,.96,fr*fr); /* what was turned up last is a little darker */
 o0=vec4(sqrt(clamp(al,0.,1.)),.93); o1=vec4(N*.5+.5,0.); o2=vec4(0.,0.,mix(1.,.6,smoothstep(.86,1.,fr))*(.7+.3*a.z),uId); }`;

export class Sand {
  static of(fx) { return fx.R.duneSand || (fx.R.duneSand = new Sand(fx)); }
  constructor(fx) {
    this.fx = fx; this.h = new Map(); this.v = new Float32Array(MOST * VERT); this.ix = new Uint16Array(MOST * 6); this.n = this.m = 0; this.at = -1; this.o = null; const g = (this.g = fx.g); if (!g) return;
    this.P = g.program('sand', VS, FS); const gl = g.gl, z = fx.R.zoo, d0 = z.draw, me = this; this.a = gl.createVertexArray(); gl.bindVertexArray(this.a); this.b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferData(gl.ARRAY_BUFFER, this.v.byteLength, gl.DYNAMIC_DRAW); [0, 1, 2].forEach(l => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 3, gl.FLOAT, false, VERT * 4, l * 12); }); this.i = gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.i); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, this.ix.byteLength, gl.DYNAMIC_DRAW); gl.bindVertexArray(null);
    z.draw = function (P, U, shadow, ...more) { d0.call(this, P, U, shadow, ...more); if (!shadow) me.draw(U); }; // it casts no shadow: its thin rim would draw a dark line round itself
  }
  // Begins a frame round the point p of the world. The map stays where it is until somebody is far away from its middle.
  begin(p, up) { if (!this.o || hypot(p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]) > 200) { this.o = [...p]; this.up = [...up]; this.ex = anyPerp(up); this.ez = cross(this.ex, up); this.h.clear(); } if (this.h.size > 4000) this.h.clear(); this.n = this.m = 0; this.at = this.fx.seen; this.p = p; const d = [p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]]; this.X = d[0] * this.ex[0] + d[1] * this.ex[1] + d[2] * this.ex[2]; this.Z = d[0] * this.ez[0] + d[1] * this.ez[1] + d[2] * this.ez[2]; this.Y = d[0] * this.up[0] + d[1] * this.up[1] + d[2] * this.up[2]; }
  // A place of the world on the map.
  spot(p) { const { o, ex, ez } = this, d = [p[0] - o[0], p[1] - o[1], p[2] - o[2]]; return [d[0] * ex[0] + d[1] * ex[1] + d[2] * ex[2], d[0] * ez[0] + d[1] * ez[1] + d[2] * ez[2]]; }
  cell(i, j) { const k = i * 4096 + j; let h = this.h.get(k); if (h === undefined) { const { o, ex, ez } = this, x = i * CELL, z = j * CELL; h = this.fx.ground(o[0] + ex[0] * x + ez[0] * z, o[1] + ex[1] * x + ez[1] * z, o[2] + ex[2] * x + ez[2] * z); this.h.set(k, h); } return h; }
  // Height of the land at a place of the map, against the plane.
  land(x, z) { x /= CELL; z /= CELL; const i = floor(x), j = floor(z), f = x - i, g = z - j; return mix(mix(this.cell(i, j), this.cell(i + 1, j), f), mix(this.cell(i, j + 1), this.cell(i + 1, j + 1), f), g); }
  // The same under a place as seen from the warden: x right, z behind, metres against its own foot. B: its axes.
  under(x, z, B) { const { ex, ez } = this, a = B[0] * x - B[6] * z, b = B[1] * x - B[7] * z, c = B[2] * x - B[8] * z; return this.land(this.X + a * ex[0] + b * ex[1] + c * ex[2], this.Z + a * ez[0] + b * ez[1] + c * ez[2]) - this.Y; }
  // Lays a sheet of n by m corners over the land. fn(i, j, o) puts a place of the map into o[0], o[1], the height above the land into o[2] and 0..1 into o[3], 0 where the sand is freshest.
  // ring: the last row joins the first.
  lay(n, m, ring, fn) {
    const { v, ix, ex, ez, up } = this, base = this.n; if (base + n * m > MOST) return; const o = this.q || (this.q = [0, 0, 0, 0]); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { fn(i, j, o); const k = (base + i * m + j) * VERT, y = this.land(o[0], o[1]) + o[2] - this.Y, x = o[0] - this.X, z = o[1] - this.Z; v[k] = ex[0] * x + up[0] * y + ez[0] * z; v[k + 1] = ex[1] * x + up[1] * y + ez[1] * z; v[k + 2] = ex[2] * x + up[2] * y + ez[2] * z; v[k + 6] = o[0]; v[k + 7] = o[1]; v[k + 8] = o[3]; }
    const at = (i, j) => (base + (ring ? (i + n) % n : Math.min(n - 1, max(0, i))) * m + Math.min(m - 1, max(0, j))) * VERT; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = at(i - 1, j), b = at(i + 1, j), c = at(i, j - 1), d = at(i, j + 1), k = at(i, j), x = v[b] - v[a], y = v[b + 1] - v[a + 1], z = v[b + 2] - v[a + 2], X = v[d] - v[c], Y = v[d + 1] - v[c + 1], Z = v[d + 2] - v[c + 2]; let p = y * Z - z * Y, q = z * X - x * Z, r = x * Y - y * X; const u = p * up[0] + q * up[1] + r * up[2], l = (u < 0 ? -1 : 1) / (hypot(p, q, r) || 1); v[k + 3] = p * l; v[k + 4] = q * l; v[k + 5] = r * l; }
    let w = this.m; for (let i = 0; i < (ring ? n : n - 1); i++) for (let j = 0; j < m - 1; j++) { const a = base + i * m + j, b = base + ((i + 1) % n) * m + j; ix[w++] = a; ix[w++] = b; ix[w++] = b + 1; ix[w++] = a; ix[w++] = b + 1; ix[w++] = a + 1; } this.m = w; this.n = base + n * m;
  }
  // Unevenness that belongs to the place, so that the heap does not slide along under the fin.
  static rough(x, z) { return 0.5 * sin(x * 1.31 + 1.7 * sin(z * 0.83)) * sin(z * 1.57 + 1.3 * sin(x * 0.71)) + 0.28 * sin(x * 3.1 + z * 1.9 + 2 * sin(z * 1.3)) + 0.16 * sin(z * 5.3 - x * 2.7); }
  ready() { const p = this.P; if (!p.ready) { if (!this.g.done(p)) return false; this.g.finish(p); } return true; }
  draw(U) {
    const { fx, g } = this; if (!this.m || this.at !== fx.R.frame - 1 || !this.ready()) return; const gl = g.gl, c = fx.c, p = this.p; if (this.sent !== this.at) { this.sent = this.at; gl.bindVertexArray(null); gl.bindBuffer(gl.ARRAY_BUFFER, this.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.v, 0, this.n * VERT); gl.bindVertexArray(this.a); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER, 0, this.ix, 0, this.m); }
    g.use(this.P, { ...U, uO: [p[0] - c[0], p[1] - c[1], p[2] - c[2]], uSandC: fx.body?.pal?.sand || [0.7, 0.4, 0.13], uEX: this.ex, uEZ: this.ez, uUpW: this.up }); gl.bindVertexArray(this.a); gl.drawElements(gl.TRIANGLES, this.m, gl.UNSIGNED_SHORT, 0); gl.bindVertexArray(null);
  }
}
