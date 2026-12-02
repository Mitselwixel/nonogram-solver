// Nonogram solver: exact line DP to a fixed point, full probing (each unknown
// cell tried both ways; a contradicting value is ruled out, cells both trials
// agree on are kept), then DFS branching on the whole line with the fewest
// placements (single cell if too many). Budgets are counted in work units,
// never wall time, so runs are byte-deterministic.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
const U = 0, F = 1, E = 2, LM = 64, BC = 6, BB = 2e4, PC = 150, GB = 45e4, BIG = 6e4;
let sL = 0, sK = 0, fw = new Uint8Array(0), bw = new Uint8Array(0), fp = new Int32Array(0), xp = new Int32Array(0);
function sc(L, k) {
  if (L > sL || k > sK) {
    sL = Math.max(sL, L); sK = Math.max(sK, k);
    fw = new Uint8Array((sK + 1) * (sL + 1)); bw = new Uint8Array((sK + 1) * (sL + 2));
    fp = new Int32Array(sL + 1); xp = new Int32Array(sL + 1);
  }
}
function pr(c) {
  const L = c.length; fp[0] = xp[0] = 0;
  for (let i = 0; i < L; i++) { fp[i + 1] = fp[i] + (c[i] === F ? 1 : 0); xp[i + 1] = xp[i] + (c[i] === E ? 1 : 0); }
}
// Exact line solve: out[] gets each cell's forced value (U if undecided). 0 = no placement fits.
function sl(c, q, o) {
  const L = c.length, k = q.length; sc(L, k); pr(c);
  const A = L + 1, B = L + 2;
  for (let j = 1; j <= k; j++) fw[j * A] = 0; // j blocks never fit in 0 cells
  for (let j = 0; j < k; j++) bw[j * B + L] = 0; // blocks j.. never fit past the end
  for (let i = 0; i <= L; i++) fw[i] = fp[i] ? 0 : 1;
  for (let j = 1; j <= k; j++) {
    const n = q[j - 1], r = j * A, p = (j - 1) * A;
    for (let i = 1; i <= L; i++) {
      let v = 0;
      if (c[i - 1] !== F && fw[r + i - 1]) v = 1;
      else {
        const s = i - n;
        if (s >= 0 && xp[i] - xp[s] === 0) {
          if (j === 1) v = fw[s];
          else if (s >= 1 && c[s - 1] !== F && fw[p + s - 1]) v = 1;
        }
      }
      fw[r + i] = v;
    }
  }
  if (!fw[k * A + L]) return 0;
  for (let i = 0; i <= L; i++) bw[k * B + i] = fp[L] - fp[i] ? 0 : 1;
  for (let j = k - 1; j >= 0; j--) {
    const n = q[j], r = j * B, nx = (j + 1) * B;
    for (let i = L - 1; i >= 0; i--) {
      let v = 0;
      if (c[i] !== F && bw[r + i + 1]) v = 1;
      else {
        const e = i + n;
        if (e <= L && xp[e] - xp[i] === 0) {
          if (j === k - 1) v = bw[k * B + e];
          else if (e < L && c[e] !== F && bw[nx + e + 1]) v = 1;
        }
      }
      bw[r + i] = v;
    }
  }
  const cf = new Uint8Array(L);
  for (let j = 0; j < k; j++) {
    const n = q[j];
    for (let s = 0; s + n <= L; s++) {
      if (xp[s + n] - xp[s]) continue;
      if (!(j === 0 ? fw[s] : s >= 1 && c[s - 1] !== F && fw[j * A + s - 1])) continue;
      const e = s + n;
      if (!(j === k - 1 ? bw[k * B + e] : e < L && c[e] !== F && bw[(j + 1) * B + e + 1])) continue;
      for (let t = s; t < e; t++) cf[t] = 1;
    }
  }
  for (let t = 0; t < L; t++) {
    if (c[t] !== U) { o[t] = c[t]; continue; }
    let ce = 0;
    for (let j = 0; j <= k; j++) if (fw[j * A + t] && bw[j * B + t + 1]) { ce = 1; break; }
    const f = cf[t] === 1;
    if (!f && !ce) return 0;
    o[t] = f && ce ? U : f ? F : E;
  }
  return 1;
}
// All placements of q consistent with c, left-to-right, at most lim of them.
function en(c, q, lim) {
  const L = c.length, k = q.length; pr(c);
  const out = [], cur = new Int8Array(L);
  const rec = (j, pos) => {
    if (out.length >= lim) return;
    if (j === k) {
      if (pos <= L && fp[L] - fp[pos] > 0) return; // pos > L: trailing region is empty
      for (let i = pos; i < L; i++) cur[i] = E;
      out.push(cur.slice()); return;
    }
    const n = q[j];
    let mt = 0;
    for (let t = j + 1; t < k; t++) mt += q[t] + 1;
    for (let s = pos; s + n + mt <= L; s++) {
      if (xp[s + n] - xp[s]) continue;
      if (fp[s] - fp[pos] > 0) break; // a filled cell left in the gap is uncoverable
      if (s + n < L && fp[s + n + 1] - fp[s + n] > 0) continue; // separator after the block must be empty
      for (let i = pos; i < s; i++) cur[i] = E;
      for (let i = s; i < s + n; i++) cur[i] = F;
      if (s + n < L) cur[s + n] = E;
      rec(j + 1, s + n + 1);
      if (out.length >= lim) return;
    }
  };
  rec(0, 0);
  return out;
}
function lc(c, n) {
  const o = []; let r = 0;
  for (let i = 0; i < n; i++) { if (c[i] === F) r++; else if (r) { o.push(r); r = 0; } }
  if (r) o.push(r);
  return o;
}
function vf(p, g) {
  const W = p.w, H = p.h, ln = new Int8Array(Math.max(W, H));
  for (let y = 0; y < H; y++) {
    for (let t = 0; t < W; t++) ln[t] = g[y * W + t];
    const a = lc(ln, W), b = p.r[y];
    if (a.length !== b.length) return 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return 0;
  }
  for (let t = 0; t < W; t++) {
    for (let y = 0; y < H; y++) ln[y] = g[y * W + t];
    const a = lc(ln, H), b = p.c[t];
    if (a.length !== b.length) return 0;
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return 0;
  }
  return 1;
}
// Line solving to a fixed point. cl=-1: all lines dirty; else only cl's row+col.
// 0 stuck, 1 solved, 2 budget, 3 contradiction. Changed cells land in x.cg.
function pg(p, g, x, cl) {
  const W = p.w, H = p.h, rd = x.rd, cd = x.cd;
  x.st++; x.cn = 0;
  if (cl < 0) { rd.fill(1); cd.fill(1); }
  else { rd.fill(0); cd.fill(0); rd[(cl / W) | 0] = 1; cd[cl % W] = 1; }
  const mark = (j) => { if (x.mk[j] !== x.st) { x.mk[j] = x.st; x.cg[x.cn++] = j; } };
  for (;;) {
    let ch = 0;
    for (let y = 0; y < H; y++) {
      if (!rd[y]) continue; rd[y] = 0;
      let u = 0;
      for (let t = 0; t < W; t++) { x.lb[t] = g[y * W + t]; if (x.lb[t] === U) u++; }
      if (!u) continue;
      if (++x.wk > x.bg) return 2;
      if (!sl(x.lb.subarray(0, W), p.r[y], x.lo)) return 3;
      for (let t = 0; t < W; t++) if (x.lo[t] !== x.lb[t]) { const j = y * W + t; g[j] = x.lo[t]; cd[t] = 1; ch = 1; mark(j); }
    }
    for (let t = 0; t < W; t++) {
      if (!cd[t]) continue; cd[t] = 0;
      let u = 0;
      for (let y = 0; y < H; y++) { x.lb[y] = g[y * W + t]; if (x.lb[y] === U) u++; }
      if (!u) continue;
      if (++x.wk > x.bg) return 2;
      if (!sl(x.lb.subarray(0, H), p.c[t], x.lo)) return 3;
      for (let y = 0; y < H; y++) if (x.lo[y] !== x.lb[y]) { const j = y * W + t; g[j] = x.lo[y]; rd[y] = 1; ch = 1; mark(j); }
    }
    if (!ch) break;
  }
  for (let i = 0; i < g.length; i++) if (g[i] === U) return 0;
  return vf(p, g) ? 1 : 3;
}
// Probing: every unknown cell tried both ways. A contradicting value is ruled
// out (the other trial's grid is adopted); cells both trials agree on are set.
function pb(p, g, x) {
  for (;;) {
    const s = pg(p, g, x, -1);
    if (s !== 0) return s;
    let moved = 0;
    for (let i = 0; i < g.length; i++) {
      if (g[i] !== U) continue;
      const a = g.slice(); a[i] = F;
      const sa = pg(p, a, x, i);
      if (sa === 1) { g.set(a); return 1; }
      x.na = x.cn; x.ca.set(x.cg.subarray(0, x.cn));
      const b = g.slice(); b[i] = E;
      const sb = pg(p, b, x, i);
      if (sb === 1) { g.set(b); return 1; }
      if (x.wk > x.bg) return 2;
      if (sa === 3 && sb === 3) return 3;
      if (sa === 3) { g.set(b); moved = 1; }
      else if (sb === 3) { g.set(a); moved = 1; }
      else {
        for (let n = 0; n < x.na; n++) { const j = x.ca[n]; if (g[j] === U && a[j] !== U && a[j] === b[j]) { g[j] = a[j]; moved = 1; } }
        for (let n = 0; n < x.cn; n++) { const j = x.cg[n]; if (g[j] === U && a[j] !== U && a[j] === b[j]) { g[j] = a[j]; moved = 1; } }
      }
    }
    if (!moved) return 0;
  }
}
// Branch: the line with the fewest placements (its placements included), or a
// single cell of the most constrained line when placements are too many.
function ch(p, g, x) {
  const W = p.w, H = p.h, cd = [];
  for (let y = 0; y < H; y++) { let n = 0; for (let t = 0; t < W; t++) if (g[y * W + t] === U) n++; if (n) cd.push([n, 1, y]); }
  for (let t = 0; t < W; t++) { let n = 0; for (let y = 0; y < H; y++) if (g[y * W + t] === U) n++; if (n) cd.push([n, 0, t]); }
  if (!cd.length) return null;
  cd.sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2]);
  let best = null;
  for (let i = 0; i < Math.min(BC, cd.length); i++) {
    const [n, rw, ix] = cd[i], L = rw ? W : H, q = rw ? p.r[ix] : p.c[ix];
    if (rw) for (let t = 0; t < W; t++) x.lb[t] = g[ix * W + t];
    else for (let y = 0; y < H; y++) x.lb[y] = g[y * W + ix];
    if (++x.wk > x.bg) return null;
    const pl = en(x.lb.subarray(0, L), q, LM + 1);
    x.wk += pl.length;
    if (!pl.length) return { bad: 1 };
    if (!best || pl.length < best.pl.length) { best = { rw, ix, pl }; if (pl.length <= 2) break; }
  }
  if (!best) return null;
  if (best.pl.length > LM) {
    const [n, rw, ix] = cd[0];
    let cell = -1;
    if (rw) for (let t = 0; t < W; t++) if (g[ix * W + t] === U) { cell = ix * W + t; break; }
    else for (let y = 0; y < H; y++) if (g[y * W + ix] === U) { cell = y * W + ix; break; }
    return { cell };
  }
  return best;
}
function df(p, g, x, d) {
  if (d > 600 || x.wk > x.bg) return 0;
  const s = pb(p, g, x);
  if (s === 1) { x.sol = g.slice(); return 1; }
  if (s !== 0) return 0;
  const b = ch(p, g, x);
  if (!b || b.bad) return 0;
  const W = p.w, H = p.h;
  if (b.cell !== undefined) {
    for (const v of [F, E]) {
      if (x.wk > x.bg) return 0;
      const g2 = g.slice(); g2[b.cell] = v;
      if (df(p, g2, x, d + 1)) return 1;
    }
    return 0;
  }
  for (const pl of b.pl) {
    if (x.wk > x.bg) return 0;
    const g2 = g.slice();
    if (b.rw) for (let t = 0; t < W; t++) g2[b.ix * W + t] = pl[t];
    else for (let y = 0; y < H; y++) g2[y * W + b.ix] = pl[y];
    if (df(p, g2, x, d + 1)) return 1;
  }
  return 0;
}
function sv(p, bg) {
  const W = p.w, H = p.h, N = W * H;
  const x = { wk: 0, bg, sol: null, rd: new Uint8Array(H), cd: new Uint8Array(W), lb: new Int8Array(Math.max(W, H)), lo: new Int8Array(Math.max(W, H)), cg: new Int32Array(N), ca: new Int32Array(N), mk: new Int32Array(N), st: 0, cn: 0, na: 0 };
  const g = new Int8Array(N);
  const ok = df(p, g, x, 0);
  // On failure g still holds the root propagation's partial grid.
  if (ok && x.sol && vf(p, x.sol)) return { g: x.sol, s: 1, wk: x.wk };
  return { g, s: 0, wk: x.wk };
}
function ps(t) {
  const l = t.split('\n').map(s => s.trim()).filter(s => s.length);
  const [w, h] = l[0].split(/\s+/).map(Number);
  const pc = s => s === '0' ? [] : s.split(/\s+/).map(Number);
  const r = [], c = [];
  for (let y = 0; y < h; y++) r.push(pc(l[1 + y]));
  for (let t = 0; t < w; t++) c.push(pc(l[1 + h + t]));
  return { w, h, r, c };
}
const I = process.env.MAKEFUN_INPUT_DIR || '/input', O = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const items = readdirSync(I).sort().map(id => ({ id, p: ps(readFileSync(join(I, id, 'puzzle.txt'), 'utf8')) }));
items.sort((a, b) => a.p.w * a.p.h - b.p.w * b.p.h);
let gw = 0;
for (const { id, p } of items) {
  let bg = BB + PC * p.w * p.h;
  if (p.w * p.h > 2500 && bg > BIG) bg = BIG; // 60-70 puzzles need >>2M work (kit fails at 2M); fail them fast
  bg = Math.max(1e3, Math.min(bg, GB - gw));
  const { g, wk } = sv(p, bg);
  gw += wk;
  const o = [];
  for (let y = 0; y < p.h; y++) {
    let ln = '';
    for (let t = 0; t < p.w; t++) ln += g[y * p.w + t] === F ? '#' : '.';
    o.push(ln);
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), o.join('\n') + '\n');
}
