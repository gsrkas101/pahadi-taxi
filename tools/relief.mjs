// Carves the two height maps the mountains are made of and writes src/29_relief.js.   node tools/relief.mjs
// wall:  1.5 km of valley side falling toward the river along -x: ribs, side gullies, cliff bands and scree
// range: 7 km of high mountains with sharp ridges and fluted faces
// Each octave of ribs runs down the slope that the octave before it left behind, so the gullies branch the way water makes them.
import fs from 'node:fs';
function carve(which) {
const C = { wall: { P: 1536, lean: .62, base: [[3, 13], [6, 7]], oct: [[4, 27, .90, 0], [9, 11.5, .88, 1], [21, 4.8, .84, 1], [47, 1.9, .75, 1]], warp: [70, 26], band: 15, bh: 4.6, seed: 11 },
  range: { P: 7168, lean: 0, sh: 1.35, pre: .92, tal: 1.9, ridged: [[3, 700], [5, 330], [11, 130]], oct: [[9, 78, .94, 1], [19, 40, .92, 1], [40, 17, .88, 1], [84, 6, .75, 1]], warp: [260, 90], seed: 23 } }[which];
const N = 256, m = 255, RC = C.P/N, n2 = N*N; let q = C.seed*7919+3; const R = () => (q = (q*16807)%2147483647)/2147483647; for (let i = 0; i < 9; i++) R();
const lat = p => { const a = Float32Array.from({ length: p*p }, () => R()*2-1), g = t => t*t*t*(t*(t*6-15)+10); return (x, z) => { const X = x*p, Z = z*p, i = Math.floor(X), j = Math.floor(Z), f = g(X-i), k = g(Z-j), w = v => ((v%p)+p)%p, i0 = w(i)*p, i1 = w(i+1)*p, j0 = w(j), j1 = w(j+1); return (a[i0+j0]*(1-f)+a[i1+j0]*f)*(1-k) + (a[i0+j1]*(1-f)+a[i1+j1]*f)*k; }; };
let h = new Float32Array(n2); const t0 = performance.now();
if (C.base) for (const [p, A] of C.base) { const f = lat(p); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) h[i*N+j] += A*f(i/N, j/N); }
if (C.ridged) { let w = null; for (const [p, A] of C.ridged) { const f = lat(p), g = lat(p*2), W = new Float32Array(n2); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = i*N+j, r = Math.exp(-Math.abs(f(i/N, j/N)*1.9 + g(i/N, j/N)*.75)*C.sh); h[o] += A*r*(w ? .2+1.1*w[o] : 1); W[o] = r; } w = W; } }
const slide = (k, T) => { for (let r = 0; r < k; r++) for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = i*N+j; for (let e = 0; e < 2; e++) { const p = e ? i*N+((j+1)&m) : ((i+1)&m)*N+j, d = h[p]-h[o]+(e ? 0 : C.lean*RC), lim = T*RC, a = Math.abs(d); if (a > lim) { const z = (a-lim)*.24*Math.sign(d); h[o] += z; h[p] -= z; } } } }; if (C.pre) slide(60, C.pre);
let prev = null; const gx = new Float32Array(n2), gz = new Float32Array(n2), V = new Float32Array(n2);
for (const [n, amp, sharp, br] of C.oct) { const c = N/n, jx = Float32Array.from({ length: n*n }, R), jz = Float32Array.from({ length: n*n }, R), ph = Float32Array.from({ length: n*n }, () => R()*6.2832), w = Math.max(1, Math.round(c*.15)), as = Math.asin(sharp);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = i*N+j; gx[o] = (h[((i+w)&m)*N+j] - h[((i-w)&m)*N+j])/(2*w*RC) + C.lean; gz[o] = (h[i*N+((j+w)&m)] - h[i*N+((j-w)&m)])/(2*w*RC); }
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = i*N+j, X = i/c, Z = j/c, ci = Math.floor(X), cj = Math.floor(Z), G = Math.hypot(gx[o], gz[o]) || 1e-3; let sx = -gz[o]*(br ? 1 : .5)/G, sz = gx[o]/G; const l = Math.hypot(sx, sz) || 1; sx = sx/l*6.2832; sz = sz/l*6.2832; let A = 0, B = 0;
    for (let a = -1; a <= 2; a++) { const I = ((ci+a)%n+n)%n; for (let b = -1; b <= 2; b++) { const e = I*n + ((cj+b)%n+n)%n, vx = X-(ci+a)-(jx[e]-.5)*.95, vz = Z-(cj+b)-(jz[e]-.5)*.95, d = vx*vx+vz*vz; if (d > 4) continue; const t = Math.exp(-2.1*d)-.00022; if (t <= 0) continue; const f = vx*sx+vz*sz+ph[e]; A += Math.cos(f)*t; B += Math.sin(f)*t; } }
    const L = Math.hypot(A, B), s = Math.asin(A/Math.max(L, .05)*sharp)/as; let k = 1, p = 0; if (prev) { p = prev[o]; const e = Math.max(0, Math.min(1, (Math.abs(p)-.60)/.40)); k = 1-e*e; } V[o] = s*k + Math.sign(p)*(1-k); const st = Math.min(1, G/.42); h[o] += V[o]*amp*(C.lean ? 1 : st*st*(3-2*st)); }
  prev = V.slice(); }
// uneven spacing: bend the whole sheet
{ const a = lat(3), b = lat(3), c = lat(8), d = lat(8), O = new Float32Array(n2); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const u = i/N, v = j/N, x = i + (C.warp[0]*a(u, v) + C.warp[1]*c(u, v))/RC, z = j + (C.warp[0]*b(u, v) + C.warp[1]*d(u, v))/RC, I = Math.floor(x), J = Math.floor(z), f = x-I, g = z-J, A = (I&m)*N, B = ((I+1)&m)*N, D = J&m, E = (J+1)&m; O[i*N+j] = (h[A+D]*(1-f)+h[B+D]*f)*(1-g) + (h[A+E]*(1-f)+h[B+E]*f)*g; } h = O; }
// hard and soft beds: cliffs with ledges between them
if (C.band) { const T = C.lean*C.P, nb = Math.round(T/52), per = T/nb, s = lat(5), k = lat(4); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = i*N+j, u = i/N, v = j/N, y = C.lean*i*RC + h[o] + C.band*k(u, v), f = y/per - Math.floor(y/per), g = Math.max(0, Math.min(1, (f-.5)/.32+.5)), e = Math.max(0, Math.min(1, .55 + 1.1*s(u, v))); h[o] += (g*g*(3-2*g) - f)*per*.42*e; } }
// rockfall and scree
slide(26, C.tal || 1.55);
let mn = 0, lo = 1e9, hi = -1e9, sd = 0; for (const v of h) mn += v; mn /= n2; if (which === 'wall') for (let i = 0; i < n2; i++) h[i] -= mn; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); sd += (v-(which === 'wall' ? 0 : mn))**2; }
console.log(which, 'from', lo.toFixed(0), 'to', hi.toFixed(0), 'metres');
return h; }

// One character for each of 256 x 256 heights: the difference from what the three neighbours already read lead you to expect.
const abc = []; for (let c = 35; c < 127; c++) if (![39, 60, 92, 96].includes(c)) abc.push(String.fromCharCode(c));
function pack(h, step) { const N = 256, Q = new Int32Array(N*N); let s = ''; for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = i*N+j, L = j ? Q[o-1] : 0, U = i ? Q[o-N] : 0, p = i && j ? L+U-Q[o-N-1] : L+U, r = Math.max(-44, Math.min(43, Math.round(h[o]/step)-p)); Q[o] = p+r; s += abc[r+44]; } return s; }
fs.writeFileSync(new URL('../src/29_relief.js', import.meta.url), `/* Written by tools/relief.mjs. Heights of the carved valley side and of the far mountains, packed as text. */\nconst RELIEF = { wall: [.5, '${pack(carve('wall'), .5)}'],\n  range: [4, '${pack(carve('range'), 4)}'] };\n`);
