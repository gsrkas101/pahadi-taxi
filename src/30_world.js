/* ================================================================ world
   A river valley. The road is surveyed the way a real ghat road is: it follows
   the contour of the hillside at a steady grade, and doubles back on hairpins. */
const DS = 2, HW = 3.6, EDGE = 4.75;           // sample step, half road width, wall / parapet line
const RIGHT = 1;
let M = { tw: 1, off: 0, w: 33, st: .6, pk: 1, sh: 0 }, road = null, world = new THREE.Group(); scene.add(world);
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const riverX = z => 60 * n2(z / 700 + M.off, 3.3);
const MX = { X: 0, s: 1, t: 0, f: 0, far: 0 };
function mount(x, z) { // the hill the road is laid on
  let X = x - riverX(z); const side = X < 0 ? 40 : 0; MX.s = X < 0 ? -1 : 1; X = Math.abs(X);
  const t = Math.max(0, X - 3 - M.w), o = M.off + side, sat = sm(0, 130, t); MX.X = X; MX.t = t;
  let h = M.st * t * t / (t + 26);
  h += sat * M.tw * (30 * n2(z / 215 + o, X / 1100 + o) + 8.5 * n2(z / 88 + o, X / 330));
  const f = MX.f = sm(420 + M.w, 1500 + M.w, X); if (f > 0) { const r = 1 - Math.abs(n2(x / 1500 + o, z / 1300 + o)), r2 = 1 - Math.abs(n2(x / 520 + o, z / 480)); MX.far = M.pk * (r * r * 900 + r2 * r2 * 260 - 330) + 60 * n2(x / 190, z / 190); h = h * (1 - f * .45) + f * MX.far; }
  return h;
}
/* the hillside close to the road: below it the ground falls off fast and eases out toward the river, above it stands up */
function foot(x, z) { const m = mount(x, z), y = gridAt(road.lv, x, z), d = m-y; if (y <= 1) return m; if (d >= 0) return y + d*(1 + M.rise/(d+34)); const q = clamp(-d/y, 0, 1); return y*(1 - q*(1+M.gorge)/(1+M.gorge*q)); }
const gridAt = (G, x, z) => { const u = clamp((x-G.x)/G.c, 0, G.nx-1.001), v = clamp((z-G.z)/G.c, 0, G.nz-1.001), i = u|0, j = v|0, f = u-i, g = v-j, o = i*G.nz+j, F = G.F; return (F[o]*(1-f) + F[o+G.nz]*f)*(1-g) + (F[o+1]*(1-f) + F[o+G.nz+1]*f)*g; };
function chart(R) { // how far away the road is, and the height it runs at, all over the map
  let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < R.N; i++) { x0 = Math.min(x0, R.X[i]); x1 = Math.max(x1, R.X[i]); z0 = Math.min(z0, R.Z[i]); z1 = Math.max(z1, R.Z[i]); }
  const c = 12, x = x0-480, z = z0-480, nx = Math.ceil((x1-x0+960)/c/2)*2+1, nz = Math.ceil((z1-z0+960)/c/2)*2+1, I = new Int32Array(nx*nz).fill(-1), D = new Float32Array(nx*nz).fill(1e9);
  const put = (o, i, j, q) => { if (q < 0) return; const d = (x+i*c-R.X[q])**2 + (z+j*c-R.Z[q])**2; if (d < D[o]) { D[o] = d; I[o] = q; } };
  for (let q = 0; q < R.N; q++) { const i = Math.floor((R.X[q]-x)/c), j = Math.floor((R.Z[q]-z)/c); for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) put((i+a)*nz+j+b, i+a, j+b, q); }
  for (let p = 0; p < 2; p++) { for (let i = 0; i < nx; i++) { for (let j = 0; j < nz; j++) { const o = i*nz+j; if (i) { put(o, i, j, I[o-nz]); if (j) put(o, i, j, I[o-nz-1]); if (j < nz-1) put(o, i, j, I[o-nz+1]); } if (j) put(o, i, j, I[o-1]); } for (let j = nz-2; j >= 0; j--) put(i*nz+j, i, j, I[i*nz+j+1]); }
    for (let i = nx-1; i >= 0; i--) { for (let j = nz-1; j >= 0; j--) { const o = i*nz+j; if (i < nx-1) { put(o, i, j, I[o+nz]); if (j) put(o, i, j, I[o+nz-1]); if (j < nz-1) put(o, i, j, I[o+nz+1]); } if (j < nz-1) put(o, i, j, I[o+1]); } for (let j = 1; j < nz; j++) put(i*nz+j, i, j, I[i*nz+j-1]); } }
  const mx = (nx+1)/2, mz = (nz+1)/2, Y = new Float32Array(mx*mz), fix = new Uint8Array(mx*mz); for (let i = 0; i < mx; i++) for (let j = 0; j < mz; j++) { const o = i*2*nz+j*2; Y[i*mz+j] = R.Y[I[o]]; fix[i*mz+j] = D[o] < 260 ? 1 : 0; }
  // between two legs of the road the height runs evenly from one to the other
  for (let p = 0; p < 70; p++) for (let i = 0; i < mx; i++) for (let j = 0; j < mz; j++) { const o = i*mz+j; if (fix[o]) continue; const a = Y[i ? o-mz : o], b = Y[i < mx-1 ? o+mz : o], e = Y[j ? o-1 : o], g = Y[j < mz-1 ? o+1 : o]; Y[o] += ((a+b+e+g)*.25 - Y[o])*1.5; }
  for (let o = 0; o < D.length; o++) D[o] = Math.sqrt(D[o]); R.df = { x, z, c, nx, nz, F: D }; R.lv = { x, z, c: 24, nx: mx, nz: mz, F: Y }; return R; }
function surveyRoute(def) {
  const G_ = REG[def.reg || 0]; M = { tw: def.twist || 1, off: (def.seed % 9973) * 1.37, w: G_.w, st: G_.st, pk: G_.pk, sh: G_.rail && !def.tun ? 3.3 : 0, gorge: G_.gorge ?? 1, rise: G_.rise ?? 26, rl: G_.rl ?? 1, ox: (def.seed*.6180) % 1, oz: (def.seed*.3247) % 1 };
  const N = Math.round(def.len / DS), X = new Float32Array(N), Z = new Float32Array(N), Y = new Float32Array(N), A = new Float32Array(N), K = new Float32Array(N), UP = new Float32Array(N), HP = new Uint8Array(N);
  let x = riverX(0) + def.start + M.w - 33, z = 0, a = Math.PI / 2, k = 0, sg = 1, turn = 0, ts = 0; const hp = [...(def.hairpins || [])];
  for (let i = 0; i < N; i++) {
    const e = 9, gx = (mount(x+e, z) - mount(x-e, z)) / (2*e), gz = (mount(x, z+e) - mount(x, z-e)) / (2*e), G = Math.hypot(gx, gz) || 1e-3, ux = gx/G, uz = gz/G;
    if (hp.length && i * DS > hp[0] * def.len) { hp.shift(); sg = -sg; turn = 1; const upc = Math.cos(a) * uz - Math.sin(a) * ux; ts = Math.sign(upc) * Math.sign(def.grade || 1); }
    // keep clear of the leg below
    let dm = 1e9; if (!turn) for (let j = 0; j < i-55; j += 4) dm = Math.min(dm, (x-X[j])**2 + (z-Z[j])**2); dm = Math.sqrt(dm);
    const off = clamp(Math.asin(clamp(def.grade / G, -.8, .8)) + clamp((46-dm)/30, 0, 1)*.75*Math.sign(def.grade), -1.2, 1.2), cx = -uz * sg, cz = ux * sg, dx = cx * Math.cos(off) + ux * Math.sin(off), dz = cz * Math.cos(off) + uz * Math.sin(off);
    let d = wrap(Math.atan2(dz, dx) - a);
    if (turn) { if (ts > 0 && d < 0) d += 2*Math.PI; if (ts < 0 && d > 0) d -= 2*Math.PI; if (Math.abs(d) < .25 || Math.abs(d) > 5.5) turn = 0; }
    const km = turn ? 1/14 : 1/27, kt = i < 14 ? 0 : clamp(d / 13, -km, km); k += clamp(kt - k, -.011, .011); a += k * DS;
    X[i] = x; Z[i] = z; Y[i] = mount(x, z); A[i] = a; K[i] = k; HP[i] = turn;
    UP[i] = -Math.sin(a) * ux + Math.cos(a) * uz; // >0: hillside is on the right
    x += Math.cos(a) * DS; z += Math.sin(a) * DS;
  }
  const blur = (F, r) => { const O = new Float32Array(N); for (let i = 0; i < N; i++) { let s = 0, w = 0; for (let j = -r*2; j <= r*2; j++) { const q = clamp(i+j, 0, N-1), g = Math.exp(-j*j/(r*r)); s += F[q]*g; w += g; } O[i] = s/w; } return O; };
  let Ys = blur(blur(Y, 15), 8); const UPs = blur(UP, 5), Ks = blur(K, 2);
  // limit the grade to 12 %: cut into the hill or build up the bank until it fits
  for (let p = 0; p < 2500; p++) for (let q = 1; q < N; q++) { const i = p & 1 ? N-q : q, d = Ys[i] - Ys[i-1], m = .12 * DS; if (Math.abs(d) > m) { const c = (Math.abs(d) - m) * .5 * Math.sign(d); Ys[i] -= c; Ys[i-1] += c; } }
  Ys = blur(Ys, 6);
  const grid = new Map(), key = (i, j) => (i + 2000) * 4096 + j + 2000;
  for (let i = 0; i < N; i++) { const q = key(Math.floor(X[i]/16), Math.floor(Z[i]/16)); (grid.get(q) || grid.set(q, []).get(q)).push(i); }
  return { def, N, rav: [], br: new Uint8Array(N), shed: new Uint8Array(N), len: (N-1)*DS, X, Z, Y: Ys, A, K: Ks, UP: UPs, HP, grid, key };
}
const RI = { d: 99, y: 0, i: 0 };
function roadInfo(x, z) {
  const R = road, gi = Math.floor(x/16), gj = Math.floor(z/16); let best = 1e9, w = 0, y = 0, bi = -1;
  for (let i = gi-1; i <= gi+1; i++) for (let j = gj-1; j <= gj+1; j++) { const c = R.grid.get(R.key(i, j)); if (!c) continue;
    for (const q of c) { const dx = x - R.X[q], dz = z - R.Z[q], d = dx*dx + dz*dz; if (d < best) { best = d; bi = q; } const u = d + .4, v = 1/(u*u); w += v; y += v*R.Y[q]; } }
  RI.d = Math.sqrt(best); RI.i = bi; RI.y = w ? y/w : 0; return RI;
}
function roadDist(x, z, r) { const R = road, n = Math.ceil(r/16), gi = Math.floor(x/16), gj = Math.floor(z/16); let b = 1e9; for (let i = gi-n; i <= gi+n; i++) for (let j = gj-n; j <= gj+n; j++) { const c = R.grid.get(R.key(i, j)); if (c) for (let q = 0; q < c.length; q += 2) { const dx = x - R.X[c[q]], dz = z - R.Z[c[q]]; b = Math.min(b, dx*dx+dz*dz); } } return Math.sqrt(b); }
function terrainH(x, z) {
  const q = roadInfo(x, z), far = gridAt(road.df, x, z), e = 1 - sm(60, 150, far); let m = country(x, z); if (e > 0) m += e*(2.6*n2(x/21, z/21) + 1.1*n2(x/8, z/8));
  if (q.i >= 0 && road.tn) { const o = overTun(q, m); if (o != null) return o; }
  // steep on the outside of the shoulder, so the cut face is a cliff and the drop is a drop
  if (q.i >= 0) { const k = sm(EDGE + .35 + M.sh, EDGE + 8.2 + M.sh, q.d); m = lerp(q.y - .28, m, k); if (q.d < 14) m = Math.min(m, road.Y[q.i] - .12 + Math.max(0, q.d - EDGE - 1.35 - M.sh)*2.3); /* never onto the shoulder */ }
  // side streams cut ravines, and the road crosses them on bridges
  for (const b of road.rav) { const dx = x-b.x, dz = z-b.z, u = Math.abs(dx*b.c + dz*b.s), v = Math.abs(dz*b.c - dx*b.s); if (u > 24 || v > 95) continue; let k = 13 * Math.exp(-Math.pow(u/11, 4)) * (1 - sm(40, 95, v)); if (q.i >= 0 && Math.abs(q.i - b.i) > 26) k *= sm(EDGE+1, 13, q.d); m -= k; }
  return Math.max(m, -2);
}
/* position on the road: s metres along, d metres right of centre */
function at(s, d = 0, o = {}) { const R = road, f = clamp(s / DS, 0, R.N - 1.001), i = f | 0, t = f - i, a = R.A[i] + wrap(R.A[i+1] - R.A[i]) * t;
  o.a = a; o.x = lerp(R.X[i], R.X[i+1], t) - Math.sin(a)*d; o.z = lerp(R.Z[i], R.Z[i+1], t) + Math.cos(a)*d; o.y = lerp(R.Y[i], R.Y[i+1], t); o.g = (R.Y[i+1] - R.Y[i]) / DS; o.k = lerp(R.K[i], R.K[i+1], t); o.up = R.UP[i]; o.i = i; return o; }
const locate = (x, z, i0) => { const R = road; let b = 1e9, bi = i0; for (let i = Math.max(0, i0-12); i <= Math.min(R.N-1, i0+12); i++) { const q = (x-R.X[i])**2 + (z-R.Z[i])**2; if (q < b) { b = q; bi = i; } }
  const a = R.A[bi], dx = x-R.X[bi], dz = z-R.Z[bi]; return { i: bi, s: bi*DS + dx*Math.cos(a) + dz*Math.sin(a), d: -dx*Math.sin(a) + dz*Math.cos(a), a }; };

/* ------------------------------------------------- the ground, near and far */
const NEAR = 205; // the ground is made of fine squares this far from the road
const tiles_ = (T, I, J, e) => { const k = Math.floor(I/6) + '_' + Math.floor(J/6); (T.get(k) || T.set(k, []).get(k)).push(e); };
/* a square beside the road, twice as fine: where the hill has been cut the rock stands out in blocks */
function craggy(x0, z0, H, D, m, out) { const n = 64, w = n+3, p = new Float32Array(w*w*3), nr = new Float32Array(w*w*3), d = new Float32Array(w*w), ix = [], Y = new Float32Array(w*w), P = new Float32Array(w*w*3), c4 = (a, b, c, d) => (-a+9*b+9*c-d)/16, h = (i, j) => H[clamp(i, 0, m-1)*m + clamp(j, 0, m-1)];
  // i and j count metres, starting one metre outside the square; H knows every second metre, starting two metres outside
  const row = (i, j) => (j+1)&1 ? c4(h(i, ((j+1)>>1)-1), h(i, (j+1)>>1), h(i, ((j+1)>>1)+1), h(i, ((j+1)>>1)+2)) : h(i, (j+1)>>1);
  for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) { const a = (i+1)>>1, o = i*w+j; Y[o] = (i+1)&1 ? c4(row(a-1, j), row(a, j), row(a+1, j), row(a+2, j)) : row(a, j); const b = (j+1)>>1; d[o] = (i+1)&1 ? (D[Math.min(a, m-1)*m+Math.min(b, m-1)] + D[Math.min(a+1, m-1)*m+Math.min(b, m-1)])/2 : D[Math.min(a, m-1)*m+Math.min(b, m-1)]; }
  for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) { const o = i*w+j, i0 = Math.max(0, i-1), i1 = Math.min(w-1, i+1), j0 = Math.max(0, j-1), j1 = Math.min(w-1, j+1), gx = (Y[i1*w+j]-Y[i0*w+j])/(i1-i0), gz = (Y[i*w+j1]-Y[i*w+j0])/(j1-j0), s = Math.hypot(gx, gz), x = x0+i-1, z = z0+j-1; let k = i && j && i < w-1 && j < w-1 ? sm(.5, 1.1, s)*sm(EDGE+.9+M.sh, EDGE+3.2+M.sh, d[o])*sm(29, 21, d[o]) : 0;
    if (k > 0) { const u = Math.abs(gx) > Math.abs(gz) ? z : x; k *= 3.1*bumpAt(u/17.3, Y[o]/17.3) + 1.5*bumpAt(u/6.1+.4, Y[o]/6.1); const l = Math.hypot(s, 1); P[o*3] = -gx/l*k; P[o*3+1] = k/l; P[o*3+2] = -gz/l*k; } P[o*3] += x; P[o*3+1] += Y[o]; P[o*3+2] += z; }
  for (let i = 0; i < w; i++) for (let j = 0; j < w; j++) { const q = (i*w+j), ci = clamp(i, 1, n+1), cj = clamp(j, 1, n+1), c = ci*w+cj, sk = ci !== i || cj !== j; p[q*3] = P[c*3]; p[q*3+1] = P[c*3+1] - (sk ? (road.tn && d[c] < 13 ? 1.1 : out ? 12 : 5) : 0); p[q*3+2] = P[c*3+2]; if (sk) d[q] = d[c];
    const a = (c-w)*3, b = (c+w)*3, e = (c-1)*3, f = (c+1)*3, ax = P[b]-P[a], ay = P[b+1]-P[a+1], az = P[b+2]-P[a+2], bx = P[f]-P[e], by = P[f+1]-P[e+1], bz = P[f+2]-P[e+2], nx = az*by-ay*bz, ny = ax*bz-az*bx, nz = ay*bx-ax*by, l = Math.hypot(nx, ny, nz) || 1, u = ny < 0 ? -1 : 1; nr[q*3] = -nx/l*-u; nr[q*3+1] = Math.abs(ny)/l; nr[q*3+2] = -nz/l*-u;
    if (i < w-1 && j < w-1 && !(road.tn && tunHole(x0+i-.5, z0+j-.5))) (i+j)&1 ? ix.push(q, q+1, q+w, q+1, q+w+1, q+w) : ix.push(q, q+1, q+w+1, q, q+w+1, q+w); }
  return [p, nr, d, ix]; }
async function buildTerrain(pg = () => 0) {
  const R = road, C = 64; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < R.N; i++) { x0 = Math.min(x0, R.X[i]); x1 = Math.max(x1, R.X[i]); z0 = Math.min(z0, R.Z[i]); z1 = Math.max(z1, R.Z[i]); }
  const I0 = Math.floor((x0-NEAR-30)/C), I1 = Math.ceil((x1+NEAR+30)/C), J0 = Math.floor((z0-NEAR-30)/C), J1 = Math.ceil((z1+NEAR+30)/C), nj = J1-J0; R.box = [I0*C, I1*C, J0*C, J1*C]; wearMaps();
  const on = new Uint8Array((I1-I0)*nj), dist = new Float32Array(on.length); for (let I = I0; I < I1; I++) for (let J = J0; J < J1; J++) { const o = (I-I0)*nj+J-J0; dist[o] = roadDist((I+.5)*C, (J+.5)*C, 260); on[o] = dist[o] < NEAR ? 1 : 0; }
  const has = (I, J) => I >= I0 && I < I1 && J >= J0 && J < J1 && on[(I-I0)*nj+J-J0];
  const tiles = new Map(); // squares of 64 m, joined six by six
  let t0 = performance.now(); for (let I = I0; I < I1; I++) for (let J = J0; J < J1; J++) { if (!has(I, J)) continue;
    if (performance.now() - t0 > 90) { await pg((I-I0)/(I1-I0)*.7); t0 = performance.now(); }
    const dc = dist[(I-I0)*nj+J-J0], st = dc < 62 ? 2 : dc < 125 ? 4 : 8, n = C/st, m = n+3, H = new Float32Array(m*m), D = new Float32Array(m*m), out = !(has(I-1, J) && has(I+1, J) && has(I, J-1) && has(I, J+1));
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const q = i*m+j; H[q] = terrainH(I*C+(i-1)*st, J*C+(j-1)*st); D[q] = Math.min(RI.d, 30); }
    let mn = 99; if (st === 2) for (const d of D) mn = Math.min(mn, d); if (mn < 29) { tiles_(tiles, I, J, [...craggy(I*C, J*C, H, D, m, out)]); continue; }
    const p = new Float32Array(m*m*3), nr = new Float32Array(m*m*3), ix = [];
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const q = i*m+j, ci = clamp(i, 1, n+1), cj = clamp(j, 1, n+1), c = ci*m+cj, sk = ci !== i || cj !== j;
      p[q*3] = I*C+(ci-1)*st; p[q*3+1] = H[c] - (sk ? (R.tn && D[c] < 13 ? 1.1 : out ? 12 : 5) : 0); p[q*3+2] = J*C+(cj-1)*st;
      const nx = H[c-m]-H[c+m], nz = H[c-1]-H[c+1], l = Math.hypot(nx, 2*st, nz); nr[q*3] = nx/l; nr[q*3+1] = 2*st/l; nr[q*3+2] = nz/l; if (sk) D[q] = D[c];
      if (i < m-1 && j < m-1 && !(R.tn && st === 2 && tunHole(I*C+(i-.5)*st, J*C+(j-.5)*st))) (i+j)&1 ? ix.push(q, q+1, q+m, q+1, q+m+1, q+m) : ix.push(q, q+1, q+m+1, q, q+m+1, q+m); }
    tiles_(tiles, I, J, [p, nr, D, ix]);
  }
  for (const l of tiles.values()) { const g = new THREE.BufferGeometry(), n = l.reduce((a, e) => a + e[2].length, 0), F = [3, 3, 1].map(k => new Float32Array(n*k)), ix = new Uint32Array(l.reduce((a, e) => a + e[3].length, 0)); let v = 0, i = 0; for (const e of l) { F[0].set(e[0], v*3); F[1].set(e[1], v*3); F[2].set(e[2], v); for (const q of e[3]) ix[i++] = q + v; v += e[2].length; }
    g.setAttribute('position', new THREE.BufferAttribute(F[0], 3)); g.setAttribute('normal', new THREE.BufferAttribute(F[1], 3)); g.setAttribute('rd', new THREE.BufferAttribute(F[2], 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const o = new THREE.Mesh(g, groundMat); o.receiveShadow = true; o.matrixAutoUpdate = false; world.add(o); }
  // from there to the horizon
  const a = LAND.a, b = LAND.b, e = a.m*1.01, wide = (a.n-1)*a.m, under = (x, z) => { const i0 = Math.floor((x-e)/C), i1 = Math.floor((x+e)/C), j0 = Math.floor((z-e)/C), j1 = Math.floor((z+e)/C); return has(i0, j0) && has(i1, j0) && has(i0, j1) && has(i1, j1) ? 40 : 0; }, f = b.m*2;
  R.tri = [await farLand(a, farMat[0], under, v => pg(.7+v*.2)), await farLand(b, farMat[1], (x, z) => x > a.x+f && x < a.x+wide-f && z > a.z0+f && z < a.z0+wide-f ? 150 : 0, v => pg(.9+v*.1))];
  // river
  { const p = [], ix = []; let n = 0; for (let z = b.z0+60; z <= b.z0+b.n*b.m-60; z += 45) { const x = riverAt(z); p.push(x-M.w, 1.3, z, x+M.w, 1.3, z); if (n) ix.push(n*2-2, n*2, n*2-1, n*2-1, n*2, n*2+1); n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = new THREE.Mesh(g, riverMat); o.frustumCulled = false; world.add(o); }
}
const riverMat = new THREE.MeshStandardMaterial({ color: 0x3e6f72, roughness: .22, side: THREE.DoubleSide });
riverMat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;uniform float uTime,uCalm;varying vec3 vW;').replace('#include <color_fragment>', `vec2 q=vW.xz;float f1=texture2D(uNoise,vec2(q.x/37.,q.y/151.+uTime*.018)).g,f2=texture2D(uNoise,vec2(q.x/12.7+.31,q.y/47.+uTime*.055)).r,f3=texture2D(uNoise,vec2(q.x/4.3,q.y/11.9+uTime*.17)).b,pa=texture2D(uNoise,q.yx/vec2(613.,271.)).r,sw=texture2D(uNoise,q/233.).g;
float foam=smoothstep(.55,.80,f1*.40+f2*.32+f3*.32+(pa-.5)*.60)*(1.-uCalm);
diffuseColor.rgb=mix(diffuseColor.rgb*(.42+.40*f1+.22*sw)*(.75+.5*f3*(1.-uCalm)),vec3(.62,.68,.68)*(.7+.5*f3),foam*.8);`); };

/* ---------------------------------------------------------------- road */
const roadMat = new THREE.MeshStandardMaterial({ roughness: .92 });
roadMat.onBeforeCompile = s => { Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 sd;varying vec2 vS;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvS=sd;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform sampler2D uNoise,uSoil;uniform float uWet,uSnowRoad,uTime,uDirt;uniform vec3 uSd;varying vec2 vS;float rGloss,rH,rSnow;
float hs(float a){return fract(sin(a*91.7)*4375.85);}
// cracks that were filled with tar: across the road every so often, and wandering along it
float seams(vec2 q){float r=9.,c=floor(q.x/11.),h=hs(c);if(h>.38){float w=textureLod(uNoise,vec2(q.y*.045+h,c*.37),0.).g+.35*textureLod(uNoise,vec2(q.y*.21+h,c*.11),0.).g-.67;r=abs(q.x-(c+.25+.5*h)*11.-w*2.6)/(.030+.018*h)+step(hs(c+.5)*7.5-3.4,q.y)*9.*step(h,.8);}
  c=floor(q.x/34.);h=hs(c+.3);if(h>.3){float w=textureLod(uNoise,vec2(q.x*.012,h),0.).g+.25*textureLod(uNoise,vec2(q.x*.07,h),0.).g-.62,e=fract(q.x/34.);r=min(r,abs(q.y-(h-.65)*7.-w*2.2)/.034+9.*(smoothstep(.12,.06,e)+smoothstep(.70+.25*h,.76+.25*h,e)));}return smoothstep(1.35,.65,r);}
vec3 roadCol(){vec2 q=vS.yx;float d=vS.x,ad=abs(d);vec4 a=texture2D(uNoise,q/8.),b=texture2D(uNoise,q/37.);
  // the stones in the tar, worn bright on top
  float g1=texture2D(uSoil,q/.46).g,g2=texture2D(uSoil,q.yx/1.37+.3).g,g=.5+(g1-.5)*.80+(g2-.5)*.45,tr=exp(-pow((abs(ad-1.8)-.72)/.34,2.));
  vec3 tar=vec3(.158,.156,.152)*(.42+1.16*g)*(.80+.26*b.g+.14*a.g)*(1.-.10*tr);
  // squares that were dug up and filled again
  float c=floor(q.x/23.),h=hs(c+.7),pt=0.;if(h>.62){vec2 o=vec2((c+.3+.4*hs(c+.2))*23.,(hs(c+.4)-.5)*4.6),e=abs(q-o)-vec2(.8+2.2*hs(c+.9),.7+.7*hs(c+.1));pt=smoothstep(.03,-.03,max(e.x,e.y)+(a.b-.5)*.03);}tar=mix(tar,tar*.66,pt);
  float ck=seams(q);tar=mix(tar,vec3(.030,.030,.031)*(.8+.5*g),ck*.86);
  float rough=smoothstep(.5-uDirt*.62,.62-uDirt*.5,1.-(b.g*.55+a.r*.45)+uDirt*.12)*step(.01,uDirt);vec3 dt=uSd*1.72*(.62+.5*b.g+.2*a.g)*(1.+(g-.5)*1.3);
  tar=mix(tar,dt*(1.-.18*tr),rough);
  float worn=smoothstep(.16,.42,a.g*.75+g*.42)*(1.-rough);vec3 wh=vec3(.66,.655,.63)*(.72+.42*g);
  tar=mix(tar,wh,smoothstep(.072,.056,ad)*step(fract(vS.y/9.),.40)*worn*.92);tar=mix(tar,wh,smoothstep(.066,.052,abs(ad-3.28))*worn*.90);
  float e=smoothstep(-.05,.05,ad-3.62-(a.g-.5)*.42-(g1-.5)*.16);vec3 col=mix(tar,dt,e);col=mix(col,dt,smoothstep(3.2,3.7,ad+(b.r-.5)*.5)*smoothstep(.50,.74,g+.1)*.5);
  float pud=smoothstep(.52,.66,b.r*.62+a.r*.3+tr*.13)*uWet;
  rSnow=smoothstep(.30,.62,b.g*.5+a.g*.35+ad*.09-tr*.32+uSnowRoad*.5-.18)*step(.01,uSnowRoad);
  col*=1.-.45*uWet*(1.-e*.4);col*=1.-.35*pud;col=mix(col,vec3(.78,.82,.88)*(.8+.2*g),rSnow);
  rGloss=mix(uWet*.55*(1.-e*.6),1.,pud)*(1.-rSnow)+ck*.25*(1.-e);rH=g*.9-ck*.3+pt*.06;rH*=1.-pud;return col;}
vec3 bump(vec3 nr,vec3 vp,float h,float k){vec3 px=dFdx(vp),py=dFdy(vp);vec3 r1=cross(py,nr),r2=cross(nr,px);float d=dot(px,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*nr-k*g);}`)
    .replace('#include <color_fragment>', 'diffuseColor.rgb=roadCol();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.07,rGloss);')
    .replace('#include <normal_fragment_maps>', 'normal=bump(normal,-vViewPosition,rH,.022*smoothstep(20.,4.,length(vViewPosition)));'); };
function ribbon(prof, s0, s1, mat, uvS = 1, attr = 'uv', step = 1) { // prof: [d, dy] pairs; returns mesh following the road
  const i0 = Math.max(0, Math.round(s0/DS)), i1 = Math.min(road.N-1, Math.round(s1/DS)), p = [], uv = [], ix = [], m = prof.length; let n = 0, len = 0; const cum = [0]; for (let j = 1; j < m; j++) cum[j] = len += Math.hypot(prof[j][0]-prof[j-1][0], prof[j][1]-prof[j-1][1]);
  for (let i = i0; i <= i1; i += step) { const a = road.A[i], nx = -Math.sin(a), nz = Math.cos(a); prof.forEach(([d, y], j) => { p.push(road.X[i]+nx*d, road.Y[i]+y, road.Z[i]+nz*d); attr === 'sd' ? uv.push(d, i*DS) : uv.push(i*DS*uvS, cum[j]*uvS); });
    if (n) for (let j = 0; j < m-1; j++) { const q = n*m+j; ix.push(q-m, q-m+1, q, q, q-m+1, q+1); } n++; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute(attr, new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
  const o = new THREE.Mesh(g, mat); o.receiveShadow = true; world.add(o); return o; }

/* ---------------------------------------------------------- vegetation */
reseed(5);
const pineTex = cv(256, 256, g => { // a deodar bough from above: twigs set close, thick with needles, lighter toward the tips
  g.strokeStyle = '#2a2118'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 128); g.lineTo(232, 128); g.stroke();
  for (let t = 0; t < 27; t++) for (const s of [-1, 1]) { const f = t/27, x0 = 2+t*8.5, l = 122*(.34+.66*Math.sin(Math.min(1, f*2.4+.22)*1.57))*(1-f*.88)*rr(.74, 1.04), a = rr(.74, 1.02), c = Math.cos(a), q = Math.sin(a);
    for (let k = 0; k < l; k += 2.7) { const e = k/l, x = x0+k*c, y = 128+s*k*q; for (let n = 0; n < 4; n++) { g.strokeStyle = `hsl(${rr(90, 138)} ${rr(15, 31)}% ${8+15*e*rnd()+8*rnd()}%)`; g.lineWidth = rr(1.1, 2.4); g.beginPath(); g.moveTo(x, y); g.lineTo(x+rr(0, 11), y+rr(-9, 9)); g.stroke(); } } } });
const barkT = cv(64, 256, g => { g.fillStyle = '#41352a'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${rnd()<.6?'18,14,10':'128,112,92'},${rr(.1,.45)})`; g.fillRect(rnd()*64, rnd()*256, rr(1, 4), rr(6, 34)); } }); barkT.wrapS = barkT.wrapT = THREE.RepeatWrapping;
/* leaves and grass: lit alike from both sides, and without the shine of the sky that a smooth surface has at a flat angle */
const noFlip = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')).replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.specularColor*=.35;material.specularF90=.05;'); };
const snowy = (s, but) => { if (typeof but !== 'string') but = ''; /* used as onBeforeCompile too, where three.js passes the renderer here */ Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHy;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvHy=(modelMatrix*wq).y;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow;varying float vHy;').replace('#include <color_fragment>', `#include <color_fragment>\nfloat sg=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.77,.83),smoothstep(uSnow-10.,uSnow+130.,vHy)*smoothstep(.008,.032,sg)*.8${but});`); };
const boughMat = new THREE.MeshStandardMaterial({ map: pineTex, alphaTest: .38, side: THREE.DoubleSide, roughness: .85, vertexColors: true, envMapIntensity: .8 });
const barkMat = new THREE.MeshStandardMaterial({ map: barkT, roughness: .9 });
function makeDeodar() {
  const H = rr(11, 15), wood = new THREE.CylinderGeometry(.03, .27, H, 7, 1); wood.translate(0, H/2, 0); const P = [], N = [], T = [], C = [], I = [];
  for (let y = H*.12, w = 0; y < H*.985; w++) { const f = 1 - y/H, L = (.35 + 3.4*Math.pow(f, .78)) * rr(.80, 1.12), n = f > .55 ? 7 : f > .2 ? 6 : 4;
    for (let k = 0; k < n; k++) { const a = k/n*6.283 + w*.62 + rr(-.25, .25), dr = rr(.12, .38), l = L*rr(.70, 1.12), hw = l*.50, ca = Math.cos(a), sa = Math.sin(a), b = P.length/3;
      for (const [u, v] of [[0,-1],[1,-1],[1,1],[0,1]]) { const r = u*l, q = v*hw; P.push(ca*r - sa*q, y - u*u*l*dr + .12 - Math.abs(v)*u*l*.12, sa*r + ca*q); const nn = V(ca*.75, .8, sa*.75).normalize(); N.push(nn.x, nn.y, nn.z); T.push(u, (v+1)/2); const sh = (.30 + .90*u) * (.72 + .38*(1-f)); C.push(sh, sh, sh); }
      I.push(b, b+1, b+2, b, b+2, b+3); }
    y += .30 + .66*f*rr(.7, 1.15); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return { wood, leaf: g, H }; }
const trees = [0, 1, 2].map(makeDeodar);
for (const t of trees) Object.assign(t, { k: 'deodar', leafMat: boughMat, woodMat: barkMat, w: 4.4 });
/* each kind of tree is photographed once into one shared picture, for the flat cards that stand in for it far away.
   A tree changes into its card by itself, at its own distance, so no clump of them is ever seen to change at once. */
const cardRT = new THREE.WebGLRenderTarget(2048, 1024, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, colorSpace: THREE.SRGBColorSpace }); let cardN = 0;
const swapAt = (s, test) => { s.uniforms.uLod = U.uLod; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uLod;').replace('#include <begin_vertex>', `#include <begin_vertex>\n#ifdef USE_INSTANCING\n{vec3 q=instanceMatrix[3].xyz;float away=distance(q,cameraPosition)*(.94+.12*fract(q.x*.37+q.z*.71));if(${test})transformed=vec3(0.);}\n#endif`); };
/* leaves and wood of a near tree are one mesh. Wood keeps its texture place four units to the right, which tells the two apart */
const barky = (m, bark, tone = new THREE.Color(1, 1, 1)) => { const pick = c => c.replace('#include <map_fragment>', 'if(vMapUv.x>2.)diffuseColor=vec4(texture2D(uBark,vMapUv).rgb*uTone,1.);else diffuseColor*=texture2D(map,vMapUv);'), add = s => { s.uniforms.uBark = { value: bark }; s.uniforms.uTone = { value: tone }; s.fragmentShader = pick(s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uBark;uniform vec3 uTone;')); };
  m.onBeforeCompile = s => { noFlip(s); snowy(s, '*step(vMapUv.x,2.)*.6'); swapAt(s, 'away>uLod'); add(s); }; const d = m.userData.shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if(vMapUv.x>2.)diffuseColor.a=1.;else diffuseColor*=texture2D(map,vMapUv);'); }; return m; };
function oneTree(t) { const w = t.wood.index ? t.wood.toNonIndexed() : t.wood.clone(), n = w.attributes.position.count, u = w.attributes.uv; for (let i = 0; i < n; i++) u.setX(i, u.getX(i) + 4); w.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n*3).fill(1), 3)); t.all = mergeGeometries([t.leaf.index ? t.leaf.toNonIndexed() : t.leaf, w]); KEEP.add(t.all); }
const cardM = new THREE.MeshStandardMaterial({ map: cardRT.texture, alphaTest: .34, side: THREE.DoubleSide, roughness: .9, envMapIntensity: .8 }); // kd: half width, height, place in the picture, 1 if a full tree stands here too
cardM.onBeforeCompile = s => { noFlip(s); snowy(s, '*.6'); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 kd;').replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv=(vec2(mod(kd.z,8.),floor(kd.z/8.))+clamp(uv,.015,.985))/vec2(8.,2.);').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=transformed*vec3(kd.x,kd.y,kd.x)-vec3(0.,.2,0.);'); swapAt(s, 'kd.w>.5&&away<=uLod'); };
const cardG = (() => { const a = new THREE.PlaneGeometry(2, 1); a.translate(0, .5, 0); const g = mergeGeometries([a, a.clone().rotateY(Math.PI/2)]), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); g.boundingSphere = new THREE.Sphere(V(0, 8, 0), 12); return g; })();
function cardField(list, cell = 400) { const cells = new Map(), white = new THREE.Color(1, 1, 1); for (const o of list) { const k = Math.floor(o.x/cell) + '_' + Math.floor(o.z/cell); (cells.get(k) || cells.set(k, []).get(k)).push(o); }
  for (const l of cells.values()) { const g = new THREE.BufferGeometry(), kd = new Float32Array(l.length*4), im = new THREE.InstancedMesh(g, cardM, l.length); g.setIndex(cardG.index); for (const k in cardG.attributes) g.setAttribute(k, cardG.attributes[k]); g.boundingSphere = cardG.boundingSphere; l.forEach((o, i) => { im.setMatrixAt(i, _m.compose(V(o.x, o.y, o.z), _q.setFromEuler(_e.set(0, o.ry, 0, 'YXZ')), V(o.s, o.s, o.s))); im.setColorAt(i, o.t.tint || white); kd.set([o.t.w, o.t.H+.5, o.t.slot, o.near ? 1 : 0], i*4); }); g.setAttribute('kd', new THREE.InstancedBufferAttribute(kd, 4)); im.computeBoundingSphere(); im.userData.big = .7; world.add(im); } }
function makeCard(t) {
  const s = new THREE.Scene(), w = t.w, c = new THREE.OrthographicCamera(-w, w, t.H+.3, -.2, -20, 20), n = t.slot = cardN++; cardRT.viewport.set(n%8*256, (n>>3)*512, 256, 512); cardRT.scissor.copy(cardRT.viewport); cardRT.scissorTest = true;
  s.add(new THREE.Mesh(t.leaf, new THREE.MeshBasicMaterial({ map: t.leafMat.map, alphaTest: .3, side: THREE.DoubleSide, vertexColors: true })), new THREE.Mesh(t.wood, new THREE.MeshBasicMaterial({ map: t.woodMat.map, color: t.woodMat.color })));
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); renderer.setClearColor(0x10160d, 0); renderer.setRenderTarget(cardRT); renderer.render(s, c); renderer.setRenderTarget(null); renderer.setClearColor(cc, ca);
  oneTree(t); }
barky(boughMat, barkT); for (const t of trees) makeCard(t);
// a tuft: thin blades, dark at the foot and light at the tip. Its colour comes from the ground it stands on
const grassT = cv(256, 256, g => { for (let i = 0; i < 210; i++) { const k = rnd(), x = 128+(rnd()+rnd()-1)*96, h = 46+190*Math.pow(rnd(), 1.5)*(1-Math.abs(x-128)/190), b = (x-128)*rr(.1, .75)+rr(-26, 26), l = rr(52, 96), q = g.createLinearGradient(0, 256, 0, 256-h), c = (v, a) => `rgb(${v*(k < .3 ? 1.06 : .97)|0},${v|0},${v*(k < .3 ? .80 : .90)|0})`; q.addColorStop(0, c(l*.62)); q.addColorStop(.45, c(l*1.35)); q.addColorStop(1, c(l*2.35)); g.strokeStyle = q; g.lineWidth = rr(1.6, 4.2); g.lineCap = 'round'; g.beginPath(); g.moveTo(128+(x-128)*.72, 258); g.quadraticCurveTo(x, 256-h*.6, x+b, 256-h); g.stroke(); } });
const grassM = new THREE.MeshStandardMaterial({ map: grassT, alphaTest: .36, side: THREE.DoubleSide, roughness: 1, envMapIntensity: .7 }); grassM.onBeforeCompile = s => { noFlip(s); snowy(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n{vec3 q=instanceMatrix[3].xyz;transformed.x+=position.y*position.y*(.09*sin(uTime*1.9+q.x*.35+q.z*.22)+.05*sin(uTime*4.3+q.x*1.7));}\n#endif'); };
const grassG = (() => { const a = new THREE.PlaneGeometry(1.15, 1); a.translate(0, .47, 0); const g = mergeGeometries([a, a.clone().rotateY(1.5)]), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; })();
// a boulder: a lump split along flat faces, edges worn round
const rockG = (() => { const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, N = new Float32Array(p.count*3), cuts = [...Array(11)].map((_, i) => { const a = i*2.39996, y = 1-2*(i+.5)/11, r = Math.sqrt(1-y*y); return [r*Math.cos(a)+.35*n2(i*3.1, 1.7), y+.35*n2(i*2.3, 9.1), r*Math.sin(a)+.35*n2(i*1.9, 4.4), .74+.30*(.5+.5*n2(i*5.7, 2.2))]; });
  const at_ = (x, y, z, o) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; let s = 0; for (const c of cuts) { const k = Math.hypot(c[0], c[1], c[2]), d = Math.max(.05, (x*c[0]+y*c[1]+z*c[2])/k); s += Math.pow(d/c[3], 14); } const r = Math.pow(s, -1/14)*(1 + .055*n2(x*2.3+5, y*2.3+z*1.7) + .025*n2(x*6.1, z*6.1+y*4)); o.set(x*r*1.08, y*r*.78, z*r); return o; };
  const a = V(), b = V(), c = V(), t = V(), u = V(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); t.set(Math.abs(y) > .9 ? 1 : 0, Math.abs(y) > .9 ? 0 : 1, 0).cross(u.set(x, y, z)).normalize(); const e = .03; at_(x, y, z, a); at_(x+t.x*e, y+t.y*e, z+t.z*e, b); u.cross(t).normalize(); at_(x+u.x*e, y+u.y*e, z+u.z*e, c); b.sub(a); c.sub(a); b.cross(c).normalize(); if (b.dot(a) < 0) b.negate(); N.set([b.x, b.y, b.z], i*3); p.setXYZ(i, a.x, a.y, a.z); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; })();
const rockM = new THREE.MeshStandardMaterial({ color: 0x9a9084, roughness: .95 }); rockM.onBeforeCompile = s => { snowy(s); s.uniforms.uCrag = U.uCrag; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ,vQn;varying float vQs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;vQn=normal;vQs=1.;\n#ifdef USE_INSTANCING\nvQs=length(instanceMatrix[0].xyz);vQ=position*vQs+instanceMatrix[3].xyz*.37;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise,uCrag;varying vec3 vQ,vQn;varying float vQs;')
  .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 an=abs(vQn),dx=dFdx(vQ),dy=dFdy(vQ);bool A=an.x>an.y&&an.x>an.z,B=!A&&an.y>an.z;vec2 q=A?vQ.zy:B?vQ.xz:vQ.xy,qx=A?dx.zy:B?dx.xz:dx.xy,qy=A?dy.zy:B?dy.xz:dy.xy;float st=texture2DGradEXT(uCrag,q/2.7,qx/2.7,qy/2.7).b,ch=texture2D(uNoise,vQ.xz*.21+vQ.y*.13).g;diffuseColor.rgb*=(.10+1.75*st)*(.62+.7*ch);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.10,.05),smoothstep(.55,.72,ch)*smoothstep(.1,.6,vQn.y)*.45);`); };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(1, 1, 1);
/* list entries: {x,y,z,ry,s,(rx,rz,sy),c}; split into cells so off-screen ones are skipped */
function scatter(geo, mat, list, { cell = 128, cast = false, recv = false, color = false, lod = null } = {}) {
  const cells = new Map(); for (const o of list) { const k = Math.floor(o.x/cell) + '_' + Math.floor(o.z/cell); (cells.get(k) || cells.set(k, []).get(k)).push(o); }
  for (const l of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((o, i) => { im.setMatrixAt(i, _m.compose(V(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.rx||0, o.ry||0, o.rz||0, 'YXZ')), V(o.s, o.s*(o.sy||1), o.s*(o.sz||1)))); if (color) im.setColorAt(i, o.c); }); im.castShadow = cast; im.receiveShadow = recv; if (mat.userData.shade) im.customDepthMaterial = mat.userData.shade; if (lod) im.userData.far = lod; im.computeBoundingSphere(); im.userData.big = l.reduce((a, o) => Math.max(a, o.s), 0); world.add(im); }
}
/* single still things of one material are joined with their neighbours: every separate object costs the page time, however small it is */
function joinWorld(cell = 260) { world.updateMatrixWorld(true); const by = new Map(), moves = new Set([...hazards.map(h => h.o), ...stops.flatMap(q => q.ppl)]), l = [];
  world.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.frustumCulled && !Array.isArray(o.material) && !o.userData.live && !o.userData.land && !o.geometry.attributes.rd && !moves.has(o)) l.push(o); });
  for (const o of l) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), r = g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis(); if (r > 60) continue; const k = [o.material.uuid, !!g.index, Object.keys(g.attributes).sort(), o.castShadow, o.receiveShadow, o.renderOrder, Math.floor(c.x/cell), Math.floor(c.z/cell)].join(); (by.get(k) || by.set(k, []).get(k)).push([o, r]); }
  for (const q of by.values()) { if (q.length < 2) continue; const [o] = q[0], m = new THREE.Mesh(mergeGeometries(q.map(([e]) => { const g = e.geometry.clone(); g.clearGroups(); return g.applyMatrix4(e.matrixWorld); })), o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.userData.far = Math.max(...q.map(e => e[1]))/.0052; for (const [e] of q) e.removeFromParent(); world.add(m); }
  for (const o of [...world.children]) if (o.isGroup && !o.children.length) world.remove(o); }
/* leave out what is too small to see from here.
   layers are used so that nothing else that toggles .visible is disturbed */
let lodL = [];
function lodList() { lodL = []; const live = []; world.updateMatrixWorld(true); world.traverse(o => { if (!o.userData.live) o.matrixAutoUpdate = false; else live.push(o); }); world.updateMatrixWorld = f => { for (const o of live) o.updateMatrixWorld(f); }; // the rest stands still
  world.traverse(o => { if (!o.isMesh || !o.frustumCulled || o.userData.live || o.parent.userData.live || o.userData.land || o.geometry.attributes.rd) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const gs = o.geometry.boundingSphere, c = new THREE.Vector3(); let R, r; if (o.isInstancedMesh) { c.copy(o.boundingSphere.center); R = o.boundingSphere.radius; r = gs.radius*o.userData.big; } else { c.copy(gs.center).applyMatrix4(o.matrixWorld); R = r = gs.radius*o.matrixWorld.getMaxScaleOnAxis(); } const f = o.userData.far; if (r > 40 && !f) return; lodL.push({ o, c, R, b: f || r/.0052 }); }); }
function lodStep() { U.uLod.value = 118*reach; for (const e of lodL) e.o.layers.mask = camera.position.distanceTo(e.c) - e.R < e.b*reach ? 1 : 0; }
