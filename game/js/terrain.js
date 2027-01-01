// Planet surface function. Runs identically in the workers (meshes) and on the main thread (collision).
export const GRID = 64;
const SAMPLES = GRID + 1;
const sat = x => (x < 0 ? 0 : x > 1 ? 1 : x);
const ss = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Cube faces: [normal, u axis, v axis], with u x v = normal.
export const FACES = [
  [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]],
  [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
export function faceDir(f, u, v, o) {
  const [N, U, V] = FACES[f], a = Math.tan(u * Math.PI / 4), b = Math.tan(v * Math.PI / 4);
  const x = N[0] + U[0] * a + V[0] * b, y = N[1] + U[1] * a + V[1] * b, z = N[2] + U[2] * a + V[2] * b;
  const l = 1 / Math.sqrt(x * x + y * y + z * z);
  o[0] = x * l; o[1] = y * l; o[2] = z * l; return o;
}
export function dirFace(d) {
  const ax = Math.abs(d[0]), ay = Math.abs(d[1]), az = Math.abs(d[2]);
  const f = ax >= ay && ax >= az ? (d[0] > 0 ? 0 : 1) : ay >= az ? (d[1] > 0 ? 2 : 3) : (d[2] > 0 ? 4 : 5);
  const [N, U, V] = FACES[f], n = d[0] * N[0] + d[1] * N[1] + d[2] * N[2];
  return { f, u: Math.atan((d[0] * U[0] + d[1] * U[1] + d[2] * U[2]) / n) * 4 / Math.PI, v: Math.atan((d[0] * V[0] + d[1] * V[1] + d[2] * V[2]) / n) * 4 / Math.PI };
}

export function makeTerrain(T) {
  const R = T.R, P = new Uint8Array(512), GX = new Float64Array(256), GY = new Float64Array(256), GZ = new Float64Array(256);
  let s = (T.seed >>> 0) || 1;
  const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < 256; i++) {
    P[i] = i; const z = rnd() * 2 - 1, a = rnd() * 6.2831853, q = Math.sqrt(1 - z * z);
    GX[i] = q * Math.cos(a) * 1.55; GY[i] = z * 1.55; GZ[i] = q * Math.sin(a) * 1.55;
  }
  for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)), t = P[i]; P[i] = P[j]; P[j] = t; }
  for (let i = 0; i < 256; i++) P[256 + i] = P[i];
  const ox = rnd() * 200, oy = rnd() * 200, oz = rnd() * 200;

  let dX = 0, dY = 0, dZ = 0;
  // Gradient noise with analytic derivatives (left in dX,dY,dZ).
  function nd(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const X = xi & 255, Y = yi & 255, Z = zi & 255, fx = x - xi, fy = y - yi, fz = z - zi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const du = 30 * fx * fx * (fx * (fx - 2) + 1), dv = 30 * fy * fy * (fy * (fy - 2) + 1), dw = 30 * fz * fz * (fz * (fz - 2) + 1);
    const A = P[X] + Y, B = P[X + 1] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, BA = P[B] + Z, BB = P[B + 1] + Z;
    const a = P[AA], b = P[BA], c = P[AB], d = P[BB], e = P[AA + 1], f = P[BA + 1], g = P[AB + 1], h = P[BB + 1];
    const gx = fx - 1, gy = fy - 1, gz = fz - 1;
    const va = GX[a] * fx + GY[a] * fy + GZ[a] * fz, vb = GX[b] * gx + GY[b] * fy + GZ[b] * fz;
    const vc = GX[c] * fx + GY[c] * gy + GZ[c] * fz, vd = GX[d] * gx + GY[d] * gy + GZ[d] * fz;
    const ve = GX[e] * fx + GY[e] * fy + GZ[e] * gz, vf = GX[f] * gx + GY[f] * fy + GZ[f] * gz;
    const vg = GX[g] * fx + GY[g] * gy + GZ[g] * gz, vh = GX[h] * gx + GY[h] * gy + GZ[h] * gz;
    const k1 = vb - va, k2 = vc - va, k3 = ve - va, k4 = va - vb - vc + vd, k5 = va - vc - ve + vg, k6 = va - vb - ve + vf, k7 = -va + vb + vc - vd + ve - vf - vg + vh;
    const uv = u * v, vw = v * w, wu = w * u, uvw = uv * w;
    const wa = 1 - u - v - w + uv + vw + wu - uvw, wb = u - uv - wu + uvw, wc = v - uv - vw + uvw, wd = uv - uvw, we = w - vw - wu + uvw, wf = wu - uvw, wg = vw - uvw;
    dX = wa * GX[a] + wb * GX[b] + wc * GX[c] + wd * GX[d] + we * GX[e] + wf * GX[f] + wg * GX[g] + uvw * GX[h] + du * (k1 + v * k4 + w * k6 + vw * k7);
    dY = wa * GY[a] + wb * GY[b] + wc * GY[c] + wd * GY[d] + we * GY[e] + wf * GY[f] + wg * GY[g] + uvw * GY[h] + dv * (k2 + w * k5 + u * k4 + wu * k7);
    dZ = wa * GZ[a] + wb * GZ[b] + wc * GZ[c] + wd * GZ[d] + we * GZ[e] + wf * GZ[f] + wg * GZ[g] + uvw * GZ[h] + dw * (k3 + u * k6 + v * k5 + uv * k7);
    return va + u * k1 + v * k2 + w * k3 + uv * k4 + vw * k5 + wu * k6 + uvw * k7;
  }
  function n0(x, y, z) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    const X = xi & 255, Y = yi & 255, Z = zi & 255, fx = x - xi, fy = y - yi, fz = z - zi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10), w = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const A = P[X] + Y, B = P[X + 1] + Y, AA = P[A] + Z, AB = P[A + 1] + Z, BA = P[B] + Z, BB = P[B + 1] + Z;
    const a = P[AA], b = P[BA], c = P[AB], d = P[BB], e = P[AA + 1], f = P[BA + 1], g = P[AB + 1], h = P[BB + 1];
    const gx = fx - 1, gy = fy - 1, gz = fz - 1;
    const va = GX[a] * fx + GY[a] * fy + GZ[a] * fz, vb = GX[b] * gx + GY[b] * fy + GZ[b] * fz;
    const vc = GX[c] * fx + GY[c] * gy + GZ[c] * fz, vd = GX[d] * gx + GY[d] * gy + GZ[d] * fz;
    const ve = GX[e] * fx + GY[e] * fy + GZ[e] * gz, vf = GX[f] * gx + GY[f] * fy + GZ[f] * gz;
    const vg = GX[g] * fx + GY[g] * gy + GZ[g] * gz, vh = GX[h] * gx + GY[h] * gy + GZ[h] * gz;
    const p = va + u * (vb - va), q = vc + u * (vd - vc), r = ve + u * (vf - ve), t = vg + u * (vh - vg);
    const m = p + v * (q - p), n = r + v * (t - r);
    return m + w * (n - m);
  }
  const fbm = (x, y, z, wave, minW, oct) => {
    let s = 0, a = 0.55, f = 1 / wave;
    for (let i = 0; i < oct && wave > minW; i++) { s += a * n0(x * f + i * 7.7, y * f - i * 3.1, z * f + i * 11.3); f *= 2.07; wave /= 2.07; a *= 0.5; }
    return s;
  };
  // Ridged noise that warps along its own slope: reads as water-carved ridgelines.
  function swiss(x, y, z, wave, minW, gain, warp) {
    x /= wave; y /= wave; z /= wave;
    let sum = 0, out = 0, amp = 1, fr = 1, sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < 14 && wave / fr > minW; i++) {
      const n = nd((x + warp * sx) * fr + i * 17.3, (y + warp * sy) * fr - i * 9.1, (z + warp * sz) * fr + i * 5.7), r = 1 - Math.abs(n);
      sum += amp * r; out += amp * (i ? r - 0.7 : r);
      const k = -amp * n; sx += k * dX; sy += k * dY; sz += k * dZ;
      fr *= 2.03; amp *= gain * (sum > 1 ? 1 : sum);
    }
    return out;
  }
  // Slope-damped noise: smooth flanks, detailed crests.
  function erode(x, y, z, wave, minW, k) {
    x /= wave; y /= wave; z /= wave;
    let sum = 0, a = 1, fr = 1, sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < 13 && wave / fr > minW; i++) {
      const n = nd(x * fr + i * 13.7, y * fr + i * 4.3, z * fr - i * 8.9);
      sx += dX * 0.6; sy += dY * 0.6; sz += dZ * 0.6;
      sum += a * n / (1 + k * (sx * sx + sy * sy + sz * sz));
      fr *= 2.02; a *= 0.5;
    }
    return sum;
  }
  // Nearest feature points in a jittered grid. Leaves distance, id and id2 in cD, cI, cJ, and the lead over the runner-up in cE.
  let cD = 0, cI = 0, cJ = 0, cE = 0, cX = 0, cY = 0, cZ = 0;
  function cell(x, y, z, jit) {
    const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z); let best = 9, sec = 9;
    for (let k = -1; k <= 1; k++) for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const h = P[(P[(P[(xi + i) & 255] + yi + j) & 255] + zi + k) & 255], h2 = P[h ^ 91], h3 = P[h ^ 173];
      const ax = xi + i + 0.5 + (h / 255 - 0.5) * jit - x, ay = yi + j + 0.5 + (h2 / 255 - 0.5) * jit - y, az = zi + k + 0.5 + (h3 / 255 - 0.5) * jit - z;
      const d = ax * ax + ay * ay + az * az;
      if (d < best) { sec = best; best = d; cI = h / 255; cJ = h2 / 255; cX = ax; cY = ay; cZ = az; } else if (d < sec) sec = d;
    }
    cE = Math.sqrt(sec); cD = Math.sqrt(best); cE -= cD; return cD;
  }

  const out = { h: 0, moist: 0.5, temp: 0.5, forest: 0, mtn: 0 };
  // d: unit direction. minW: shortest wavelength worth evaluating, in metres.
  function sample(ux, uy, uz, minW, wantMasks) {
    if (T.gas) { out.h = 0; out.moist = out.temp = 0.5; out.forest = 0; return 0; }
    const x = ux * R + ox * 1000, y = uy * R + oy * 1000, z = uz * R + oz * 1000;
    nd(x / T.warpW, y / T.warpW, z / T.warpW);
    const qx = x + dX * T.warpA, qy = y + dY * T.warpA, qz = z + dZ * T.warpA;
    const c = T.bias + fbm(qx, qy, qz, T.contW, minW, 7);
    const land = ss(0, 0.1, c), m0 = n0(qx / T.mMaskW + 40, qy / T.mMaskW, qz / T.mMaskW) * 0.8 + n0(qx / T.mMaskW * 2.7, qy / T.mMaskW * 2.7 + 9, qz / T.mMaskW * 2.7) * 0.35;
    let h = c < 0 ? -T.ocean * ss(0, 0.75, -c) - 26 * ss(0, 0.06, -c) : T.plain * c + 5 * ss(0, 0.02, c);
    let mm = ss(T.mLo, T.mHi, m0) * ss(0, 0.16, c + T.coastMtn), hot = 0;
    if (T.hill) h += T.hill * (0.12 + 0.88 * land) * (1 - 0.55 * mm) * erode(qx, qy, qz, T.hillW, minW, T.hillK);
    let rl = 0; // rolling downs a few hundred metres across: they catch low sun, and their hollows hold the water
    if (T.roll && c > 0.004) {
      const a = n0(x / 540 + 5, y / 540, z / 540), b = minW < 90 ? n0(x / 205 + a * 0.5, y / 205 + 8, z / 205) : 0; rl = 0.8 * a + 0.36 * b * (0.75 + 0.5 * a);
      h += T.roll * rl * (0.35 + 0.95 * ss(-0.25, 0.3, n0(x / 3300, y / 3300 + 21, z / 3300))) * ss(0.004, 0.03, c) * (1 - mm);
    }
    if (T.volc) { // lone fire mountains: concave flanks cut by gullies, a crater with a lake of lava, and streams that run down to the plain
      const W = T.volcW; cell(x / W + 3, y / W, z / W, 0.75);
      const o = cX * ux + cY * uy + cZ * uz, tx = cX - o * ux, ty = cY - o * uy, tz = cZ - o * uz, d = Math.sqrt(tx * tx + ty * ty + tz * tz), rad = 0.25 + 0.1 * cJ, q = d / rad, id = cI * 97, k = ss(0, 0.1, cE) * (1 - ss(0.3, 0.55, Math.abs(o)));
      if (q < 1.25 && k > 0) {
        const s = 1 / Math.max(d, 1e-5), ex = tx * s, ey = ty * s, ez = tz * s, e = Math.max(0, 1 - q), H = T.volc * (0.62 + 0.5 * cI) * k, rim = 0.075 + 0.02 * n0(ex * 1.7, ey * 1.7, ez * 1.7 + id);
        const p = e * e * (0.55 + 0.45 * e), pr = (1 - rim) * (1 - rim) * (0.55 + 0.45 * (1 - rim)), la = d * W; let gl = -0.3, am = 1, fr = 4.6;
        for (let i = 0; i < 6 && la / fr > minW * 2.2; i++) { const g = n0(ex * fr + i * 5 + q * 1.3, ey * fr + id, ez * fr + q * fr * 0.4); gl += am * Math.sqrt(g * g + 0.012); fr *= 2.1; am *= 0.55; } // gullies, finer ones between the wide ones
        h = h * (1 - 0.7 * k * ss(0, 0.35, e)); h += H * (q < rim ? pr - 0.075 * ss(rim, rim * 0.62, q) : p) + H * 0.12 * gl * ss(rim, 0.24, q) * ss(1.1, 0.35, q); mm *= 1 - k * (1 - ss(0, 0.5, q - 0.75));
        const wa = 0.75 * q * n0(x / 1900, y / 1900, z / 1900) + 0.1 * q * n0(x / 420, y / 420, z / 420), f = Math.abs(n0(ex * 2.1 + wa, ey * 2.1 + id, ez * 2.1 - wa + q * 0.25)) * la * 0.55, w0 = 8 + 40 * q, w = Math.max(w0, minW * 0.8), dim = Math.pow(Math.min(1, 1.6 * w0 / w), 0.6), run = ss(1.15, 0.6, q + 0.5 * n0(ex * 2.6 + 9, ey * 2.6, ez * 2.6 + id));
        hot = Math.max(1 - ss(rim * 0.6, rim * 0.68, q), Math.max((1 - ss(w * 0.4, w * 1.7, f)), 0.2 * (1 - ss(w, w * 5, f))) * run * dim) * k; if (q > rim) h -= 9 * hot * ss(rim, rim * 1.2, q);
      }
    }
    if (mm > 0.001) { const r = swiss(qx + 5000, qy, qz, T.mtnW, minW, T.mGain, T.mWarp); h += T.mtn * (mm - 0.001) * (r * r * 0.42 + r * 0.12); }
    const sea = T.dune ? ss(-0.12, 0.14, n0(x / 8200 + 31, y / 8200, z / 8200)) * (1 - ss(0.06, 0.4, mm)) : 0; let dn = 0; // where the sand lies deep
    if (T.dune) {
      const n = n0(x / T.duneW / 5, y / T.duneW / 5, z / T.duneW / 5) * 2.2 + n0(x / T.duneW / 1.4, y / T.duneW / 1.4, z / T.duneW / 1.4) * 0.32;
      const ph = (x * 0.62 + y * 0.35 + z * 0.7) / T.duneW + n; let t = ph - Math.floor(ph);
      { const a = Math.pow(t / 0.74, 1.55), b = Math.pow((1 - t) / 0.26, 1.12), k = 0.05 + 1.1 * minW / T.duneW; t = Math.max(0, 0.5 * (a + b - Math.sqrt((a - b) * (a - b) + k * k)) + k * 0.2); } const big = 0.45 + 0.75 * n0(x / 2600, y / 2600, z / 2600);
      dn = T.dune * t * Math.max(0.1, big) * land * (0.35 + 1.15 * sea); // long back, sharp crest, steep slip face
    }
    if (T.canyon) {
      const n = Math.abs(n0(qx / T.canyonW, qy / T.canyonW + 71, qz / T.canyonW) + 0.22 * n0(qx / T.canyonW * 4, qy / T.canyonW * 4, qz / T.canyonW * 4)), g = 1 - ss(0.02, 0.2, n);
      h -= T.canyon * g * land * (1 - mm * 0.5);
    }
    if (T.terr) {
      const st = T.terrH * (1 + 0.25 * n0(x / 9000, y / 9000, z / 9000)), k = h / st + 0.35 * n0(x / 700, y / 700, z / 700), f = Math.floor(k), t = k - f;
      const w = T.terr * land * (1 - 0.93 * sea); h = h * (1 - w) + w * (f + ss(0.68, 0.9, t) * 0.86 + t * 0.14 - 0.35 * n0(x / 700, y / 700, z / 700)) * st;
    }
    h += dn;
    if (T.spire && minW < T.spireW * 0.5) {
      const w = ss(0.02, 0.3, n0(qx / 16000 + 13, qy / 16000, qz / 16000)) * ss(-0.05, 0.04, c) * (1 - ss(0.2, 0.6, mm)) - 0.01;
      if (w > 0) for (let o = 0; o < (minW < T.spireW * 0.12 ? 2 : 1); o++) {
        const cs = T.spireW * (o ? 0.45 : 1), wob = (T.talus ? 0.1 : 0.2) * n0(x / cs * (T.talus ? 3 : 1.7), y / cs * (T.talus ? 3 : 1.7), z / cs * (T.talus ? 3 : 1.7)) + (cs / 14 > minW ? 0.035 * n0(x / cs * 11, y / cs * 11, z / cs * 11) : 0);
        cell(x / cs, y / cs, z / cs, 0.8);
        const rad = 0.24 + 0.17 * cJ, q = (cD + wob) / rad, e = (T.talus ? 0.3 * (1 - ss(0.55, 1.12, q)) + 0.7 * (1 - ss(0.56, 0.68, q)) : 1 - ss(0.62, 1.12, q)) * ss(0, 0.12, cE);
        if (cI < (T.talus ? 0.75 : 0.5)) h += T.spire * w * (o ? 0.4 : 1) * (0.35 + cI) * (e * 0.86 + 0.14 * e * (1 - sat(cD / rad)));
      }
    }
    let ray = 0;
    if (T.crater) {
      let cw = T.craterW, a = T.crater;
      for (let o = 0; o < 5 && cw > minW * 3; o++, cw *= 0.36, a *= 0.4) {
        cell(x / cw + o * 31, y / cw, z / cw, 0.9); if (cI > 0.72) continue;
        const r = 0.2 + 0.26 * cJ, d = cD / r;
        if (wantMasks && o < 2 && cI < 0.17 - 0.09 * o) { const s = 1 / Math.max(cD, 1e-5), a = n0(cX * s * 5.5 + o * 9, cY * s * 5.5, cZ * s * 5.5 + cJ * 60) + 0.6 * n0(cX * s * 13, cY * s * 13 + cJ * 40, cZ * s * 13); ray = Math.max(ray, (ss(1.7, 0.9, d) * 0.6 + ss(0.05, 0.6, a) * ss(5, 0.9, d)) * ss(0, 0.2, cE)); } // young craters lie in a star of pale dust
        if (o < 2 && d < 1.7) { const wl = sat((d - 0.5) / 0.5), k = wl * 4 + (cw / 60 > minW ? 0.9 * n0(x / cw * 9, y / cw * 9, z / cw * 9) : 0), f = Math.floor(k), tr = sat(wl * 0.35 + 0.65 * sat((f + ss(0.45, 0.95, k - f)) / 4)); h += a * ss(0, 0.1, cE) * (d < 1 ? -0.92 + tr * 1.2 + 0.42 * Math.exp(-d * d * 55) * (1 + 0.9 * n0(x / cw * 26, y / cw * 26, z / cw * 26)) : 0.28 * Math.exp(-(d - 1) * 4.5) * (1 - ss(1.2, 1.7, d))); } // the great ones: flat floor, slumped walls in steps, a peak in the middle
        else if (d < 1.7) h += a * ss(0, 0.1, cE) * (d < 1 ? (d * d * d * 1.2 - 1) * (0.7 + 0.3 * ss(0, 0.35, d)) + 0.08 : 0.28 * Math.exp(-(d - 1) * 4.5) * (1 - ss(1.2, 1.7, d)));
      }
    }
    if (T.river && c > 0) {
      const n = Math.abs(n0(qx / T.riverW + 50, qy / T.riverW, qz / T.riverW) + 0.28 * n0(qx / T.riverW * 3.3, qy / T.riverW * 3.3, qz / T.riverW * 3.3) + 0.05 * n0(qx / T.riverW * 13, qy / T.riverW * 13, qz / T.riverW * 13));
      const o = ss(0, 0.004, c), v = (1 - ss(0.012, 0.13, n)) * (1 - ss(160, 520, h)) * o, b = (1 - ss(0.012, 0.035, n)) * o;
      h = h * (1 - 0.86 * v) + (4 + (h > 0 ? 0 : h)) * 0.86 * v; h -= b * v * 13 * T.river;
    }
    if (T.shelf && minW < 7 && h > 2.5) { const k = ss(-0.2, 0.25, n0(x / 150, y / 150 + 6, z / 150)), a = n0(x / 47, y / 47, z / 47), v = 1 - Math.abs(n0(x / 11 + a * 1.6, y / 34, z / 11 - a * 1.6)); h += (0.75 * k * v * v * v + 0.8 * a) * ss(2.5, 6, h) * (1 - ss(3, 7, minW)); } // drifts the wind has carved into ridges
    if (T.shelf) { // glaciers: a broken ice front at the sea, and crevasse fields inland
      h += T.shelf * (0.7 + 0.5 * n0(x / 900, y / 900, z / 900)) * ss(0.003, 0.0036, c + 0.0024 * n0(x / 620, y / 620, z / 620) + (minW < 60 ? 0.0011 * n0(x / 95, y / 95, z / 95) + (minW < 9 ? 0.00035 * n0(x / 17, y / 17, z / 17) : 0) : 0));
      if (minW < 24 && h > 12) { const k = ss(0.02, 0.22, n0(x / 2300, y / 2300 + 17, z / 2300)); if (k > 0) { const p = (x * 0.62 + y * 0.35 + z * 0.7) / 58 + 3.2 * n0(x / 640, y / 640, z / 640) + 0.35 * n0(x / 75, y / 75, z / 75), id = Math.floor(p), f = Math.abs(p - id - 0.5), ln = ss(-0.12, 0.2, n0(x / 210 + id * 3.7, y / 210, z / 210)); h -= Math.min(24, (h - 12) * 0.8) * k * ln * (1 - ss(0.02, 0.05 + 0.1 * ln + minW / 90, f)); } } // sets of parallel cracks, bent the way the ice flows
    }
    if (T.flats && h > -30 && h < 15) { const k = ss(-30, -9, h) * (1 - ss(5, 15, h)); h += k * (h * 0.05 + 1.1 * n0(x / 230 + 3, y / 230, z / 230) + (minW < 30 ? 0.55 * n0(x / 58, y / 58, z / 58) : 0) - 0.12 - h); } // tidal flats: sand bars a hand's breadth above the water
    if (T.spires) { // black glass: crystals with flat sides, each leaning its own way, in three sizes
      const k = ss(0.004, 0.06, c); if (k > 0) for (let i = 0, w = T.spires, a = w * 0.62; i < 3 && w > minW * 0.7; i++, w *= 0.34, a *= 0.36) {
        cell(x / w + i * 9.1, y / w, z / w, 0.9); const s = cI * 6.2832, t = cJ * 6.2832, ex = Math.sin(s), ey = Math.cos(s) * 0.8, ez = Math.cos(t); let m = 0; const A = [ex, ey, ez, ez, -ex, ey, ey, ez, -ex]; for (let j = 0; j < 9; j += 3) m = Math.max(m, Math.abs(cX * A[j] + cY * A[j + 1] + cZ * A[j + 2]));
        h += k * a * (0.35 + 0.9 * cI) * Math.max(0, 1 - m * 2.3) * (i ? 1 : ss(0.1, 0.5, cJ));
      }
    }
    out.h = h; out.mtn = mm;
    if (wantMasks) {
      const mo = sat(0.5 + T.moist + 0.75 * n0(x / 34000, y / 34000 + 30, z / 34000) + 0.3 * n0(x / 5200, y / 5200, z / 5200) - ss(200, 2600, h) * 0.25 - 0.3 * rl);
      const lat = Math.abs(uy); out.moist = mo;
      out.temp = sat(T.temp + 0.35 - 0.75 * lat * lat - h / 3900 + 0.1 * n0(x / 9000, y / 9000, z / 9000));
      const f = 0.55 * n0(x / 1500, y / 1500, z / 1500) + 0.4 * n0(x / 360, y / 360, z / 360) + (minW < 60 ? 0.2 * n0(x / 90, y / 90, z / 90) : 0);
      out.forest = sat(ss(0.12, 0.62, f + (mo - 0.5) * 1.3 + T.forest) * ss(3, 14, h) * (1 - ss(T.treeLine * 0.8, T.treeLine, h)));
      if (T.volc) out.forest = hot; else if (T.crater) out.forest = sat(ray);
    }
    return h;
  }

  const tmp = [0, 0, 0], S = SAMPLES + 2, PX = new Float64Array(S * S), PY = new Float64Array(S * S), PZ = new Float64Array(S * S), HH = new Float64Array(S * S);
  function patch(f, l, px, py) {
    const n = 2 / (1 << l), arc = (T.F * n) / 2, step = arc / GRID, minW = step * 1.7;
    const pos = new Float32Array(SAMPLES * SAMPLES * 4), nrm = new Uint32Array(SAMPLES * SAMPLES), msk = new Uint8Array(SAMPLES * SAMPLES * 4);
    faceDir(f, -1 + n * (px + 0.5), -1 + n * (py + 0.5), tmp);
    const hc = sample(tmp[0], tmp[1], tmp[2], minW, false), cx = tmp[0] * (R + hc), cy = tmp[1] * (R + hc), cz = tmp[2] * (R + hc);
    let lo = 1e9, hi = -1e9, rad = 0;
    for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k++) {
      faceDir(f, -1 + n * (px + (i - 1) / GRID), -1 + n * (py + (j - 1) / GRID), tmp);
      const inner = i > 0 && j > 0 && i <= SAMPLES && j <= SAMPLES, h = sample(tmp[0], tmp[1], tmp[2], minW, inner);
      PX[k] = tmp[0] * (R + h) - cx; PY[k] = tmp[1] * (R + h) - cy; PZ[k] = tmp[2] * (R + h) - cz; HH[k] = h;
      if (inner) {
        const q = ((j - 1) * SAMPLES + i - 1) * 4;
        pos[q] = PX[k]; pos[q + 1] = PY[k]; pos[q + 2] = PZ[k]; pos[q + 3] = h;
        msk[q] = out.forest * 255; msk[q + 1] = out.moist * 255; msk[q + 2] = out.temp * 255;
        if (h < lo) lo = h; if (h > hi) hi = h;
        const d = PX[k] * PX[k] + PY[k] * PY[k] + PZ[k] * PZ[k]; if (d > rad) rad = d;
      }
    }
    for (let j = 1; j <= SAMPLES; j++) for (let i = 1; i <= SAMPLES; i++) {
      const k = j * S + i, a = k + 1, b = k - 1, c = k + S, d = k - S, q = (j - 1) * SAMPLES + i - 1;
      const ux = PX[a] - PX[b], uy = PY[a] - PY[b], uz = PZ[a] - PZ[b], vx = PX[c] - PX[d], vy = PY[c] - PY[d], vz = PZ[c] - PZ[d];
      let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; const m = 1 / Math.sqrt(x * x + y * y + z * z);
      x = (x * m * 0.5 + 0.5) * 1023 + 0.5 | 0; y = (y * m * 0.5 + 0.5) * 1023 + 0.5 | 0; z = (z * m * 0.5 + 0.5) * 1023 + 0.5 | 0;
      nrm[q] = (x | (y << 10) | (z << 20) | (3 << 30)) >>> 0;
      msk[q * 4 + 3] = sat(0.5 + ((HH[a] + HH[b] + HH[c] + HH[d]) * 0.25 - HH[k]) / step * 1.6) * 255;
    }
    return { pos, nrm, msk, c: [cx, cy, cz], r: Math.sqrt(rad), lo, hi };
  }

  // Trees of one grove share an age: old stands are tall, forest edges and clearings are young, and one in thirty is a veteran.
  const size = (a, b, grove, fo) => Math.pow(a, 3.2 - 2.2 * sat(0.5 + 1.1 * grove + 0.5 * (fo - 0.5))) * (0.55 + 0.45 * fo) * (fract(b * 41) < 0.03 ? 1.75 : 1);
  const fract = x => x - Math.floor(x);

  // Plants, trees, rocks and crystals for one square tile. rules: list of {slot,dens,...}.
  function scatter(f, l, px, py, rules, count) {
    const n = 2 / (1 << l), arc = (T.F * n) / 2, res = rules.map(() => []);
    let s = (T.seed ^ Math.imul(px + 7, 73856093) ^ Math.imul(py + 3, 19349663) ^ (f * 83492791) ^ (l * 4256249)) >>> 0;
    const rnd = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    faceDir(f, -1 + n * (px + 0.5), -1 + n * (py + 0.5), tmp); const cx = tmp[0] * R, cy = tmp[1] * R, cz = tmp[2] * R, eps = 1.5 / R, floor = Math.min(0.6, ...rules.filter(u => u.wet).map(u => Math.max(u.h0, u.afloat ? -900 : -1.4)));
    for (let j = 0; j < count; j++) for (let i = 0; i < count; i++) {
      const a = (i + rnd()) / count, b = (j + rnd()) / count, r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
      faceDir(f, -1 + n * (px + a), -1 + n * (py + b), tmp); const x = tmp[0], y = tmp[1], z = tmp[2];
      const h = sample(x, y, z, 2, true); if (h < floor && !T.dry) continue;
      const fo = out.forest, wood = ss(0.16, 0.5, fo), mo = out.moist, te = out.temp, clump = n0(x * R / 46, y * R / 46, z * R / 46), grove = rules[0] && rules[0].age ? n0(x * R / 150 + 9, y * R / 150, z * R / 150) : 0, thick = 0.12 + 1.75 * ss(-0.3, 0.38, clump * 0.75 + 0.55 * n0(x * R / 19, y * R / 19 + 5, z * R / 19));
      let acc = r1, k = -1;
      for (let q = 0; q < rules.length; q++) {
        const u = rules[q]; if (h < 0.6 && !u.wet && !T.dry) continue; let d = u.dens * (u.forest ? (u.age ? wood : fo) * u.forest + (1 - u.forest) : 1) * ss(u.mo0, u.mo0 + 0.15, mo) * (1 - ss(u.mo1 - 0.15, u.mo1, mo));
        d *= ss(u.h0, u.h0 + 3, h) * (1 - ss(u.h1 * 0.8, u.h1, h)); if (u.clump) d *= ss(0.05, 0.35, clump * u.clump + (q % 2 ? 0.1 : -0.02)); if (u.cold) d *= ss(0.05, 0.2, te); if (u.age) d *= thick; if (u.open) d *= 1 - u.open * fo; if (u.zone && d > 0) { const z0 = u.z0 ?? -0.12, zm = u.zmin ?? 0.12; d *= zm + (1.7 - zm) * ss(z0, z0 + 0.4, n0(x * R / u.zone + u.zo, y * R / u.zone, z * R / u.zone) + 0.12 * clump); }
        if (u.row && d > 0) { const p = (x * u.dir[0] + y * u.dir[1] + z * u.dir[2]) * R / u.row + 0.5 * n0(x * R / 420, y * R / 420, z * R / 420); d *= ss(0.9, 0.985, Math.cos(p * 6.2831853)); }
        if (acc < d) { k = q; break; } acc -= d;
      }
      if (k < 0) continue; const u = rules[k]; let turn = r3 * 6.2831853;
      const ax = Math.abs(y) < 0.9 ? 0 : 1, tx = ax ? 0 : z, ty = ax ? -z : 0, tz = ax ? y : -x, tl = 1 / Math.hypot(tx, ty, tz), e1 = tx * tl * eps, e2 = ty * tl * eps, e3 = tz * tl * eps;
      const h1 = sample(x + e1, y + e2, z + e3, 2, false), gx = y * e3 - z * e2, gy = z * e1 - x * e3, gz = x * e2 - y * e1; if (u.row) turn = Math.atan2(u.dir[0] * gx + u.dir[1] * gy + u.dir[2] * gz, u.dir[0] * e1 + u.dir[1] * e2 + u.dir[2] * e3) + (r3 - 0.5) * 0.5; // rows face one way
      const h2 = sample(x + gx, y + gy, z + gz, 2, false);
      const sl = Math.hypot(h1 - h, h2 - h) / 1.5; if (sl > u.slope) continue;
      const rr = R + (u.afloat ? Math.max(0, Math.min(h, h1, h2)) : Math.min(h, h1, h2)) - (u.sink || 0) * u.s1;
      res[k].push(x * rr - cx, y * rr - cy, z * rr - cz, u.s0 + (u.s1 - u.s0) * (u.age ? size(r2, r4, grove, fo) : r2 * r2), turn, r4);
    }
    return { c: [cx, cy, cz], lists: res.map(a => new Float32Array(a)), arc };
  }
  const height = d => sample(d[0], d[1], d[2], 1.7, false);
  const info = d => { sample(d[0], d[1], d[2], 1.7, true); return { ...out }; };
  return { sample, patch, scatter, height, info, R };
}
