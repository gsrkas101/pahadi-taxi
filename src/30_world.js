/* ================================================================ world
   A river valley. The road is surveyed the way a real ghat road is: it follows
   the contour of the hillside at a steady grade, and doubles back on hairpins. */
const DS = 2, HW = 3.6, EDGE = 4.75;           // sample step, half road width, wall / parapet line
const RIGHT = 1;
let M = { tw: 1, off: 0, w: 33, st: .6, pk: 1, sh: 0 }, road = null, world = new THREE.Group(); scene.add(world);
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const riverX = z => 60 * n2(z / 700 + M.off, 3.3);
/* The carved relief of 29_relief.js, unpacked to 512 x 512 heights for the ground and to slope + hollow for the shader. */
const WALL = 1536, RANGE = 7168;
function unpack([step, s]) {
  const N = 256, W2 = 512, D = [], Q = new Int32Array(N*N), A = new Float32Array(N*W2), B = new Float32Array(W2*W2); for (let c = 35, k = -44; c < 127; c++) if (c !== 39 && c !== 60 && c !== 92 && c !== 96) D[c] = k++;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const o = i*N+j; Q[o] = D[s.charCodeAt(o)] + (j ? Q[o-1] : 0) + (i ? Q[o-N] : 0) - (i && j ? Q[o-N-1] : 0); }
  // twice as fine, along a smooth curve
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { const r = i*N, b = Q[r+j], c = Q[r+((j+1)&255)]; A[i*W2+j*2] = (Q[r+((j+255)&255)] + 6*b + c)/8*step; A[i*W2+j*2+1] = (b+c)/2*step; }
  for (let i = 0; i < N; i++) { const p = ((i+255)&255)*W2, q = i*W2, r = ((i+1)&255)*W2; for (let j = 0; j < W2; j++) { const b = A[q+j], c = A[r+j]; B[i*2*W2+j] = (A[p+j] + 6*b + c)/8; B[(i*2+1)*W2+j] = (b+c)/2; } }
  return B; }
function sheet(T, u, v) { u *= 512; v *= 512; const i = Math.floor(u), j = Math.floor(v), f = u-i, g = v-j, a = (i&511)<<9, b = ((i+1)&511)<<9, c = j&511, d = (j+1)&511; return (T[a+c]*(1-f) + T[b+c]*f)*(1-g) + (T[a+d]*(1-f) + T[b+d]*f)*g; }
const wallH = unpack(RELIEF.wall), rangeH = unpack(RELIEF.range);
function slopes(H, P, deep) { // red and green: slope along z and x, blue: how far below its surroundings a place lies
  const n = 512, m = 511, c = P/n, O = new Uint8Array(n*n*4), S = new Float32Array(n*n), F = new Float32Array(n*n), R = 7, w = 1/(2*R+1);
  for (let i = 0; i < n; i++) { let s = 0; for (let j = -R; j <= R; j++) s += H[i*n+(j&m)]; for (let j = 0; j < n; j++) { S[i*n+j] = s*w; s += H[i*n+((j+R+1)&m)] - H[i*n+((j-R)&m)]; } }
  for (let j = 0; j < n; j++) { let s = 0; for (let i = -R; i <= R; i++) s += S[(i&m)*n+j]; for (let i = 0; i < n; i++) { F[i*n+j] = s*w; s += S[((i+R+1)&m)*n+j] - S[((i-R)&m)*n+j]; } }
  const e = v => clamp(Math.round((v/4+.5)*255), 0, 255); for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const o = i*n+j, k = o*4; O[k] = e((H[i*n+((j+1)&m)] - H[i*n+((j-1)&m)])/(2*c)); O[k+1] = e((H[((i+1)&m)*n+j] - H[((i-1)&m)*n+j])/(2*c)); O[k+2] = clamp(Math.round(((F[o]-H[o])/deep*.5+.5)*255), 0, 255); O[k+3] = 255; }
  const t = new THREE.DataTexture(O, n, n, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t; }
/* The ground surfaces of assets/, joined into one picture: rock, turf, scree, forest. Plain grey until they are unpacked. */
const skinT = new THREE.DataTexture(new Uint8Array(4).fill(126), 1, 1); skinT.needsUpdate = true; U.uSkin = { value: skinT };
const skins = Promise.all(['rock', 'turf', 'scree', 'forest'].map(async k => { const i = new Image(); i.src = ASSET[k]; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, 512, 512); return g.getImageData(0, 0, 512, 512).data; }))
  .then(L => { const O = new Uint8Array(512*512*4); for (let k = 0; k < 4; k++) for (let i = k, n = O.length, D = L[k]; i < n; i += 4) O[i] = D[i-k]; const t = new THREE.DataTexture(O, 512, 512); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uSkin.value = t; }).catch(e => console.warn('ground surfaces', e));
Object.assign(U, { uWall: { value: slopes(wallH, WALL, 14) }, uRange: { value: slopes(rangeH, RANGE, 70) }, uOff: { value: new THREE.Vector2() } });

const MX = { X: 0, s: 1, t: 0, f: 0, far: 0 };
function mount(x, z) { // the hill the road is laid on
  let X = x - riverX(z); const side = X < 0 ? 40 : 0; MX.s = X < 0 ? -1 : 1; X = Math.abs(X);
  const t = Math.max(0, X - 3 - M.w), o = M.off + side, sat = sm(0, 130, t); MX.X = X; MX.t = t;
  let h = M.st * t * t / (t + 26);
  h += sat * M.tw * (30 * n2(z / 215 + o, X / 1100 + o) + 8.5 * n2(z / 88 + o, X / 330));
  const f = MX.f = sm(420 + M.w, 1500 + M.w, X); if (f > 0) { const r = 1 - Math.abs(n2(x / 1500 + o, z / 1300 + o)), r2 = 1 - Math.abs(n2(x / 520 + o, z / 480)); MX.far = M.pk * (r * r * 900 + r2 * r2 * 260 - 330) + 60 * n2(x / 190, z / 190); h = h * (1 - f * .45) + f * MX.far; }
  return h;
}
/* The mountainside as you see it. Close to the road it is the hill above. Away from it the wall below falls off fast and eases out toward
   the river, the slope above stands up, and ribs, gullies, cliffs and peaks come in. LD keeps how much of each carved sheet is in it. */
const LD = { a: 0, b: 0, c: 0, sum: 0 };
function land(x, z, rd) {
  const m = mount(x, z), y = gridAt(road.lv, x, z), d = m - y, X = MX.X, v = z/WALL + M.oz + (MX.s < 0 ? .5 : 0), u = X/WALL + M.ox, near = sm(9 + M.sh, 80, rd), out = sm(70, 460, rd); let h = m;
  if (y > 1) { if (d < 0) { const q = clamp(-d/y, 0, 1); h = y*(1 - q*(1+M.gorge)/(1+M.gorge*q)); } else h = y + d*(1 + M.rise/(d+34)); }
  LD.a = near*sm(0, 120, MX.t)*M.rl; LD.b = out*sm(20, 420, MX.t)*M.rl; LD.c = out*MX.f*M.pk*1.1;
  LD.sum = LD.a*sheet(wallH, u, v) + (LD.b ? LD.b*2.5*sheet(wallH, u/2.5+.37, v/2.5+.37) : 0) + (LD.c ? LD.c*(sheet(rangeH, x/RANGE + M.ox, z/RANGE + M.oz) - 380) : 0);
  if (LD.c) h -= out*MX.f*MX.far; return h + LD.sum; }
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
  const G_ = REG[def.reg || 0]; M = { tw: def.twist || 1, off: (def.seed % 9973) * 1.37, w: G_.w, st: G_.st, pk: G_.pk, sh: G_.rail && !def.tun ? 3.3 : 0, gorge: G_.gorge ?? 1, rise: G_.rise ?? 26, rl: G_.rl ?? 1, ox: (def.seed*.6180) % 1, oz: (def.seed*.3247) % 1 }; U.uOff.value.set(M.oz, M.ox);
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
  const q = roadInfo(x, z), far = gridAt(road.df, x, z); let m = land(x, z, q.i >= 0 && q.d < 16 ? lerp(q.d, far, sm(9, 16, q.d)) : far) + 2.6*n2(x/21, z/21) + 1.1*n2(x/8, z/8);
  if (q.i >= 0 && road.tn) { const o = overTun(q, m); if (o != null) { LD.a = LD.b = LD.c = LD.sum = 0; return o; } }
  // steep on the outside of the shoulder, so the cut face is a cliff and the drop is a drop
  if (q.i >= 0) { const k = sm(EDGE + .35 + M.sh, EDGE + 8.2 + M.sh, q.d); m = lerp(q.y - .28, m, k); if (q.d < 14) m = Math.min(m, road.Y[q.i] - .12 + Math.max(0, q.d - EDGE - 1.35 - M.sh)*2.3); /* never onto the shoulder */ LD.a *= k; LD.b *= k; LD.c *= k; LD.sum *= k; }
  // side streams cut ravines, and the road crosses them on bridges
  for (const b of road.rav) { const dx = x-b.x, dz = z-b.z, u = Math.abs(dx*b.c + dz*b.s), v = Math.abs(dz*b.c - dx*b.s); if (u > 24 || v > 95) continue; let k = 13 * Math.exp(-Math.pow(u/11, 4)) * (1 - sm(40, 95, v)); if (q.i >= 0 && Math.abs(q.i - b.i) > 26) k *= sm(EDGE+1, 13, q.d); m -= k; }
  if (m < -2) { LD.a = LD.b = LD.c = LD.sum = 0; return -2; } return m;
}
/* position on the road: s metres along, d metres right of centre */
function at(s, d = 0, o = {}) { const R = road, f = clamp(s / DS, 0, R.N - 1.001), i = f | 0, t = f - i, a = R.A[i] + wrap(R.A[i+1] - R.A[i]) * t;
  o.a = a; o.x = lerp(R.X[i], R.X[i+1], t) - Math.sin(a)*d; o.z = lerp(R.Z[i], R.Z[i+1], t) + Math.cos(a)*d; o.y = lerp(R.Y[i], R.Y[i+1], t); o.g = (R.Y[i+1] - R.Y[i]) / DS; o.k = lerp(R.K[i], R.K[i+1], t); o.up = R.UP[i]; o.i = i; return o; }
const locate = (x, z, i0) => { const R = road; let b = 1e9, bi = i0; for (let i = Math.max(0, i0-12); i <= Math.min(R.N-1, i0+12); i++) { const q = (x-R.X[i])**2 + (z-R.Z[i])**2; if (q < b) { b = q; bi = i; } }
  const a = R.A[bi], dx = x-R.X[bi], dz = z-R.Z[bi]; return { i: bi, s: bi*DS + dx*Math.cos(a) + dz*Math.sin(a), d: -dx*Math.sin(a) + dz*Math.cos(a), a }; };

/* ------------------------------------------------------ ground material */
const GROUND_GLSL = `
uniform sampler2D uNoise,uWall,uRange,uSkin;uniform vec2 uOff;uniform float uSnow,uWet,uWd,uTea,uLush;uniform vec3 uG1,uG2,uR1,uR2,uDt,uFar;varying vec3 vW,vNw;varying float vRd;varying vec4 vAm;float gH;float gSn;vec3 gN;float gCav;
// uSkin: rock, turf, scree and forest seen from above, one grey picture each. The steps from pixel to pixel are worked out once and
// handed over, so each picture is read only where it shows, and nothing flickers where the direction of view changes.
#define TAP(q,x,y,m) texture2DGradEXT(uSkin,(q)/m,(x)/m,(y)/m)
vec3 dX,dY;
// the slope of every carved sheet, read per pixel, so that ribs and gullies stay sharp however coarse the mesh is
void carved(){dX=dFdx(vW);dY=dFdy(vW);vec3 n=normalize(vNw);vec2 g=-n.xz/max(n.y,.12);float sd=vAm.w<0.?-1.:1.;gCav=0.;
  if(vAm.x+vAm.y>.004){vec2 p=vec2(vW.z,abs(vAm.w))/1536.+uOff+vec2(sd<0.?.5:0.,0.),px=vec2(dX.z,dX.x)/1536.,py=vec2(dY.z,dY.x)/1536.;vec3 a=texture2DGradEXT(uWall,p,px,py).xyz-.5;g+=4.*vAm.x*vec2(sd*a.y,a.x);gCav+=2.*a.z*vAm.x;
    // the same sheet once more, small, for the runnels that are too fine for the mesh
    float fine=smoothstep(35.,140.,length(cameraPosition-vW))*vAm.x;if(fine>.01){vec3 d=texture2DGradEXT(uWall,p*3.7+.13,px*3.7,py*3.7).xyz-.5;g+=1.7*fine*vec2(sd*d.y,d.x);gCav+=.6*d.z*fine;}
    if(vAm.y>.004){vec3 b=texture2DGradEXT(uWall,p/2.5+.37,px/2.5,py/2.5).xyz-.5;g+=4.*vAm.y*vec2(sd*b.y,b.x);gCav+=2.*b.z*vAm.y;}}
  if(vAm.z>.004){vec3 c=texture2DGradEXT(uRange,vW.zx/7168.+uOff,dX.zx/7168.,dY.zx/7168.).xyz-.5;g+=4.*vAm.z*c.yx;gCav+=2.*c.z*min(vAm.z,1.);vec3 d=texture2DGradEXT(uRange,vW.zx/1667.+uOff.yx,dX.zx/1667.,dY.zx/1667.).xyz-.5;g+=1.5*vAm.z*d.yx;gCav+=.7*d.z*min(vAm.z,1.);}
  gN=normalize(vec3(-g.x,1.,-g.y));}
vec3 groundCol(){carved();vec3 n=gN;float sl=1.-n.y,dist=length(cameraPosition-vW);
  vec2 p=vW.xz,px=dX.xz,py=dY.xz;const mat2 T=mat2(.82,.57,-.57,.82);vec2 r=T*p,rx=T*px,ry=T*py;
  vec4 a=texture2D(uNoise,p/13.),b=texture2D(uNoise,r/97.),e=texture2D(uNoise,p/430.);
  // rock: the face is seen from the side it looks to. Close by all of the picture counts, further off only its broad shapes
  float r1=1.,r2=1.,r3=1.,rk=0.;
  if(sl>.09){bool ax=abs(n.x)+(a.r-.5)*.10>abs(n.z);vec2 q=ax?vW.zy:vW.xy,qx=ax?dX.zy:dX.xy,qy=ax?dY.zy:dY.xy;q+=(a.rg-.5)*.5;
    if(dist<170.)r1=mix(TAP(q,qx,qy,6.5).r*2.,1.,smoothstep(110.,170.,dist));float bl=mix(4.,1.6,smoothstep(180.,520.,dist));vec2 q3=qx*bl,q4=qy*bl;r2=TAP(q,q3,q4,47.).r*2.;if(dist>140.)r3=mix(1.,texture2DGradEXT(uSkin,T*q/270.,T*q3/270.,T*q4/270.).r*2.,smoothstep(140.,420.,dist));
    rk=smoothstep(.19,.35,sl-uLush+(1.-r1*.45-r2*.55)*.16+(b.g-.5)*.22-gCav*.07);}
  float tf=1.,s1=1.,s2=1.,sc=0.;vec3 col=vec3(0.);
  if(rk<.99){ // turf, with the soil showing between the tussocks
    float t1=.47,tb=.5;if(dist<150.){vec4 t=TAP(p,px,py,7.);float f=smoothstep(90.,150.,dist);t1=mix(t.g,.47,f);tb=mix(t.b,.5,f);}tf=t1*2.13;float tw=mix(1.,TAP(r,rx,ry,53.).g*2.13,.55)*mix(1.,.55+.9*b.g,.8);
    col=mix(uG1,uG2,clamp(b.r*.75+a.r*.35-.05,0.,1.))*(.12+.82*tf)*tw;col=mix(vec3(dot(col,vec3(.3,.55,.15))),col,.80);
    col=mix(col,uDt*(.30+t1+.5*tb)*.8,smoothstep(.40,.27,t1+(b.g-.5)*.25)*.75);
    // conifer forest seen from far away: it likes the hollows
    float wood=smoothstep(.40,.54,e.r*.62+b.g*.30+gCav*.14+.02)*smoothstep(90.,320.,dist)*smoothstep(uSnow+30.,uSnow-150.,vW.y)*uWd;
    if(wood>.01)col=mix(col,uFar*(.10+2.0*TAP(r,rx,ry,88.).a)*(.65+.7*b.r),wood*.94);
    if(uTea>0.){ // clipped tea bushes in rows along the contour
      float w=.5+.5*sin(vW.y*5.0+(a.r-.5)*3.),far=smoothstep(60.,240.,dist);vec3 tea=mix(vec3(.020,.032,.010),vec3(.085,.155,.028),mix(smoothstep(.2,.7,w),.55,far))*(.35+.65*tf);
      col=mix(col,tea,uTea*smoothstep(.44,.52,b.r*.6+e.g*.4)*(1.-wood*.9)*smoothstep(8.,11.,vRd));}
    // fallen stone fills the gullies and lies under the cliffs
    sc=smoothstep(.12,.55,gCav+(b.r-.5)*.8+(1.-uWd)*.22)*smoothstep(.10,.17,sl)*smoothstep(.40,.29,sl);
    if(sc>.01){if(dist<150.)s1=mix(TAP(r,rx,ry,5.6).b*2.,1.,smoothstep(90.,150.,dist));s2=TAP(p,px,py,39.).b*2.;col=mix(col,mix(uR1,uDt,.35)*1.25*(.15+.85*s1)*(.4+.6*s2),sc*.85);}}
  if(rk>.01){float bed=texture2D(uNoise,vec2((vW.x+vW.z)/1300.,(vW.y+b.r*16.)/61.)).g;
    vec3 rock=mix(uR1,uR2,clamp(bed*1.1-.05+(b.r-.5)*.5,0.,1.))*(.10+.90*r1)*(.28+.72*r2)*(.30+.70*r3)*mix(.58,.92,smoothstep(.30,.68,e.g*.55+b.b*.45));
    rock=mix(rock,vec3(.10,.115,.055)*(.3+.34*r1+.41*r2),smoothstep(.54,.70,b.g*.8+a.g*.25+max(uLush,0.))*smoothstep(1.25,.8,r2)*(.55+1.8*max(uLush,0.))*uWd);col=mix(col,rock,rk);}
  float di=smoothstep(8.5,5.,vRd-uTea*2.+(a.g-.5)*5.)*(1.-rk*.85);if(di>.01){vec4 v=TAP(r,rx,ry,1.15);col=mix(col,uDt*(.34+.62*v.b+.42*v.g+.38*a.g)*(.8+.4*b.g),di);}
  gSn=smoothstep(uSnow-20.,uSnow+110.,vW.y+(b.r-.5)*170.+(a.r-.5)*50.)*smoothstep(.56,.30,sl-(r2-1.)*.22-(r1-1.)*.10+(a.g-.5)*.12);
  col=mix(col,vec3(.80,.84,.90)*(.80+.2*b.g+.10*tf),gSn);col*=1.-.38*uWet*(1.-gSn);col*=1.-.42*clamp(gCav,-.22,1.);
  // gravel banks along the river
  float bank=smoothstep(7.5,2.6,vW.y+(b.g-.5)*7.)*(1.-gSn);if(bank>.01)col=mix(col,mix(uDt,vec3(.27,.265,.25),.6)*(.15+1.15*TAP(p,px,py,3.1).b)*(.55+.45*s2),bank*.9);
  gH=mix(mix(tf*.35,s1*.8,sc),r1*1.1+r2*.8,rk)*(1.-gSn*.8);return col;}
vec3 bump(vec3 nr,vec3 vp,float h,float k){vec3 px=dFdx(vp),py=dFdy(vp);vec3 r1=cross(py,nr),r2=cross(nr,px);float d=dot(px,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*nr-k*g);}`;
const groundMat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .75 });
groundMat.onBeforeCompile = s => { Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rd;attribute vec4 am;varying vec3 vW,vNw;varying float vRd;varying vec4 vAm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vNw=normal;vRd=rd;vAm=am;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GROUND_GLSL).replace('#include <color_fragment>', 'diffuseColor.rgb=groundCol();')
    .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(gN,0.)).xyz);').replace('#include <lights_fragment_maps>', THREE.ShaderChunk.lights_fragment_maps.replace(/radiance \+= getIBLRadiance\([^;]*;/, '')).replace('#include <normal_fragment_maps>', 'normal=bump(normal,-vViewPosition,gH,.030*smoothstep(60.,6.,length(vViewPosition)));'); };

async function buildTerrain(pg = () => 0) {
  const R = road; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < R.N; i++) { x0 = Math.min(x0, R.X[i]); x1 = Math.max(x1, R.X[i]); z0 = Math.min(z0, R.Z[i]); z1 = Math.max(z1, R.Z[i]); }
  const C = 64, I0 = Math.floor((x0-230)/C), I1 = Math.ceil((x1+230)/C), J0 = Math.floor((z0-230)/C), J1 = Math.ceil((z1+230)/C); R.box = [I0*C, I1*C, J0*C, J1*C];
  const tiles = new Map(); // squares of 64 m, joined six by six
  let t0 = performance.now(); for (let I = I0; I < I1; I++) for (let J = J0; J < J1; J++) {
    if (performance.now() - t0 > 90) { await pg((I-I0)/(I1-I0)); t0 = performance.now(); }
    const dc = roadDist((I+.5)*C, (J+.5)*C, 150), st = dc < 62 ? 2 : dc < 125 ? 4 : 8, n = C/st, m = n+3, H = new Float32Array(m*m), S = new Float32Array(m*m), D = new Float32Array(m*m), A = new Float32Array(m*m*4), rim = (i, j) => (I === I0 && !i) || (I === I1-1 && i === m-1) || (J === J0 && !j) || (J === J1-1 && j === m-1);
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const q = i*m+j; H[q] = terrainH(I*C+(i-1)*st, J*C+(j-1)*st); D[q] = Math.min(RI.d, 30); S[q] = H[q]-LD.sum; A[q*4] = LD.a; A[q*4+1] = LD.b; A[q*4+2] = LD.c; A[q*4+3] = MX.s*MX.X; }
    const p = new Float32Array(m*m*3), nr = new Float32Array(m*m*3), ix = [];
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const q = i*m+j, ci = clamp(i, 1, n+1), cj = clamp(j, 1, n+1), c = ci*m+cj, sk = ci !== i || cj !== j;
      p[q*3] = I*C+(ci-1)*st; p[q*3+1] = H[c] - (sk ? (R.tn && D[c] < 13 ? 1.1 : rim(i, j) ? 90 : 5) : 0); p[q*3+2] = J*C+(cj-1)*st;
      const nx = S[c-m]-S[c+m], nz = S[c-1]-S[c+1], l = Math.hypot(nx, 2*st, nz); nr[q*3] = nx/l; nr[q*3+1] = 2*st/l; nr[q*3+2] = nz/l; if (sk) { D[q] = D[c]; for (let e = 0; e < 4; e++) A[q*4+e] = A[c*4+e]; }
      if (i < m-1 && j < m-1 && !(R.tn && st === 2 && tunHole(I*C+(i-.5)*st, J*C+(j-.5)*st))) (i+j)&1 ? ix.push(q, q+1, q+m, q+1, q+m+1, q+m) : ix.push(q, q+1, q+m+1, q, q+m+1, q+m); }
    const k = Math.floor((I-I0)/6) + '_' + Math.floor((J-J0)/6); (tiles.get(k) || tiles.set(k, []).get(k)).push([p, nr, D, ix, A]);
  }
  for (const l of tiles.values()) { const g = new THREE.BufferGeometry(), n = l.reduce((a, e) => a + e[2].length, 0), F = [3, 3, 1, 4].map(k => new Float32Array(n*k)), ix = new Uint32Array(l.reduce((a, e) => a + e[3].length, 0)); let v = 0, i = 0; for (const e of l) { F[0].set(e[0], v*3); F[1].set(e[1], v*3); F[2].set(e[2], v); F[3].set(e[4], v*4); for (const q of e[3]) ix[i++] = q + v; v += e[2].length; }
    g.setAttribute('position', new THREE.BufferAttribute(F[0], 3)); g.setAttribute('normal', new THREE.BufferAttribute(F[1], 3)); g.setAttribute('rd', new THREE.BufferAttribute(F[2], 1)); g.setAttribute('am', new THREE.BufferAttribute(F[3], 4)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const o = new THREE.Mesh(g, groundMat); o.receiveShadow = true; o.matrixAutoUpdate = false; world.add(o); }
  // the far ranges: a fan of rings out to nine kilometres
  { const [bx0, bx1, bz0, bz1] = R.box, cx = (bx0+bx1)/2, cz = (bz0+bz1)/2, q0 = Math.max(120, Math.min(bx1-bx0, bz1-bz0)*.45), na = 300, nr_ = 118, w = na+1, n = w*nr_, p = new Float32Array(n*3), S = new Float32Array(n), A = new Float32Array(n*4), inside = new Uint8Array(n), ix = [];
    for (let r = 0; r < nr_; r++) { const q = q0*Math.pow(9000/q0, r/(nr_-1)); for (let a = 0; a <= na; a++) { const o = r*w+a, t = a/na*Math.PI*2, x = cx+Math.cos(t)*q, z = cz+Math.sin(t)*q, in_ = x > bx0+4 && x < bx1-4 && z > bz0+4 && z < bz1-4; inside[o] = in_ ? 1 : 0;
      const h = land(x, z, gridAt(R.df, x, z)); p[o*3] = x; p[o*3+1] = Math.max(-2, h) - (in_ ? 45 : 0); p[o*3+2] = z; S[o] = h-LD.sum; A[o*4] = LD.a; A[o*4+1] = LD.b; A[o*4+2] = LD.c; A[o*4+3] = MX.s*MX.X; } }
    for (let r = 0; r < nr_-1; r++) for (let a = 0; a < na; a++) { const q = r*w+a; if (inside[q] && inside[q+1] && inside[q+w] && inside[q+w+1]) continue; (r+a)&1 ? ix.push(q, q+w, q+1, q+1, q+w, q+w+1) : ix.push(q, q+w, q+w+1, q, q+w+1, q+1); }
    const g = new THREE.BufferGeometry(), t = p.slice(); for (let o = 0; o < n; o++) t[o*3+1] = S[o]; g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(t, 3)); g.computeVertexNormals();
    const N = g.attributes.normal; if (N.getY(n >> 1) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i+1], ix[i+2]] = [ix[i+2], ix[i+1]]; g.setIndex(ix); g.computeVertexNormals(); }
    for (let r = 0; r < nr_; r++) for (const [i, j] of [[r*w, r*w+na]]) for (let e = 0; e < 3; e++) N.array[i*3+e] = N.array[j*3+e] = (N.array[i*3+e]+N.array[j*3+e])/2; // no seam where the ring closes
    g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('rd', new THREE.BufferAttribute(new Float32Array(n).fill(99), 1)); g.setAttribute('am', new THREE.BufferAttribute(A, 4));
    const o = new THREE.Mesh(g, groundMat); o.frustumCulled = false; world.add(o); }
  // river
  { const p = [], ix = []; let n = 0; for (let z = -5000; z <= 6500; z += 45) { const x = riverX(z); p.push(x-M.w, 1.3, z, x+M.w, 1.3, z); if (n) ix.push(n*2-2, n*2, n*2-1, n*2-1, n*2, n*2+1); n++; }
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
uniform sampler2D uNoise;uniform float uWet,uSnowRoad,uTime,uDirt;uniform vec3 uDt;varying vec2 vS;float rGloss,rH,rSnow;
vec3 roadCol(){vec2 q=vS.yx;float d=vS.x,ad=abs(d);vec4 a=texture2D(uNoise,q/8.),b=texture2D(uNoise,q/37.),c=texture2D(uNoise,q/1.3),f=texture2D(uNoise,q/.47);
  float g=c.b*.5+f.a*.5;vec3 tar=vec3(.088,.088,.090)*(.62+.62*g)*(.78+.5*b.g);
  float pt=smoothstep(.62,.64,b.r);tar=mix(tar,vec3(.052,.052,.054)*(.7+.6*g),pt*.8);
  float ck=smoothstep(.022,.0,abs(a.r-.5))*smoothstep(.45,.6,b.g);tar*=1.-.55*ck;
  float tr=exp(-pow((abs(ad-1.8)-.72)/.3,2.));tar*=1.-.16*tr;
  float rough=smoothstep(.5-uDirt*.62,.62-uDirt*.5,1.-(b.g*.55+a.r*.45)+uDirt*.12)*step(.01,uDirt);
  tar=mix(tar,uDt*(.42+.62*g+.25*a.g)*(1.-.22*tr),rough);
  float worn=smoothstep(.20,.46,a.g+c.b*.3)*(1.-rough);
  tar=mix(tar,vec3(.62,.60,.54)*(.75+.3*g),smoothstep(.075,.058,ad)*step(fract(vS.y/9.),.45)*worn*.9);
  tar=mix(tar,vec3(.60,.59,.55)*(.75+.3*g),smoothstep(.07,.052,abs(ad-3.28))*worn*.8);
  float e=smoothstep(3.48,3.78,ad+(a.g-.5)*.75);vec3 gr=mix(uDt*.95,uDt*1.35,c.b)*(.45+.85*g);
  vec3 col=mix(tar,gr,e);
  float pud=smoothstep(.52,.66,b.r*.62+a.r*.3+tr*.13)*uWet;
  rSnow=smoothstep(.30,.62,b.g*.5+a.g*.35+ad*.09-tr*.32+uSnowRoad*.5-.18)*step(.01,uSnowRoad);
  col*=1.-.45*uWet*(1.-e*.4);col*=1.-.35*pud;col=mix(col,vec3(.78,.82,.88)*(.8+.2*g),rSnow);
  rGloss=mix(uWet*.55*(1.-e*.6),1.,pud)*(1.-rSnow);rH=g*.6+a.g*.3-ck*.5+pt*.12;rH*=1.-pud;return col;}
vec3 bump(vec3 nr,vec3 vp,float h,float k){vec3 px=dFdx(vp),py=dFdy(vp);vec3 r1=cross(py,nr),r2=cross(nr,px);float d=dot(px,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*nr-k*g);}`)
    .replace('#include <color_fragment>', 'diffuseColor.rgb=roadCol();').replace('#include <roughnessmap_fragment>', 'float roughnessFactor=mix(roughness,.07,rGloss);')
    .replace('#include <normal_fragment_maps>', 'normal=bump(normal,-vViewPosition,rH,.045*smoothstep(26.,4.,length(vViewPosition)));'); };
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
const grassT = cv(256, 256, g => { for (let i = 0; i < 120; i++) { const x = rr(30, 226), h = rr(60, 235), b = rr(-46, 46); g.strokeStyle = `hsl(${rr(48, 84)} ${rr(22, 42)}% ${rr(16, 40)}%)`; g.lineWidth = rr(2, 5); g.beginPath(); g.moveTo(128+(x-128)*.6, 256); g.quadraticCurveTo(x, 256-h*.6, x+b, 256-h); g.stroke(); } });
const grassM = new THREE.MeshStandardMaterial({ map: grassT, alphaTest: .4, side: THREE.DoubleSide, roughness: .9 }); grassM.onBeforeCompile = s => { noFlip(s); snowy(s); };
const grassG = (() => { const a = new THREE.PlaneGeometry(1, 1); a.translate(0, .46, 0); const g = mergeGeometries([a, a.clone().rotateY(1.4)]), n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 1, 0); return g; })();
// a boulder: a lump split along flat faces, edges worn round
const rockG = (() => { const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position, N = new Float32Array(p.count*3), cuts = [...Array(11)].map((_, i) => { const a = i*2.39996, y = 1-2*(i+.5)/11, r = Math.sqrt(1-y*y); return [r*Math.cos(a)+.35*n2(i*3.1, 1.7), y+.35*n2(i*2.3, 9.1), r*Math.sin(a)+.35*n2(i*1.9, 4.4), .74+.30*(.5+.5*n2(i*5.7, 2.2))]; });
  const at_ = (x, y, z, o) => { const l = Math.hypot(x, y, z); x /= l; y /= l; z /= l; let s = 0; for (const c of cuts) { const k = Math.hypot(c[0], c[1], c[2]), d = Math.max(.05, (x*c[0]+y*c[1]+z*c[2])/k); s += Math.pow(d/c[3], 14); } const r = Math.pow(s, -1/14)*(1 + .055*n2(x*2.3+5, y*2.3+z*1.7) + .025*n2(x*6.1, z*6.1+y*4)); o.set(x*r*1.08, y*r*.78, z*r); return o; };
  const a = V(), b = V(), c = V(), t = V(), u = V(); for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); t.set(Math.abs(y) > .9 ? 1 : 0, Math.abs(y) > .9 ? 0 : 1, 0).cross(u.set(x, y, z)).normalize(); const e = .03; at_(x, y, z, a); at_(x+t.x*e, y+t.y*e, z+t.z*e, b); u.cross(t).normalize(); at_(x+u.x*e, y+u.y*e, z+u.z*e, c); b.sub(a); c.sub(a); b.cross(c).normalize(); if (b.dot(a) < 0) b.negate(); N.set([b.x, b.y, b.z], i*3); p.setXYZ(i, a.x, a.y, a.z); }
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); return g; })();
const rockM = new THREE.MeshStandardMaterial({ color: 0x9a9084, roughness: .95 }); rockM.onBeforeCompile = s => { snowy(s); s.uniforms.uSkin = U.uSkin; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ,vQn;varying float vQs;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;vQn=normal;vQs=1.;\n#ifdef USE_INSTANCING\nvQs=length(instanceMatrix[0].xyz);vQ=position*vQs+instanceMatrix[3].xyz*.37;\n#endif'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise,uSkin;varying vec3 vQ,vQn;varying float vQs;')
  .replace('#include <color_fragment>', `#include <color_fragment>\nvec3 an=abs(vQn),dx=dFdx(vQ),dy=dFdy(vQ);bool A=an.x>an.y&&an.x>an.z,B=!A&&an.y>an.z;vec2 q=A?vQ.zy:B?vQ.xz:vQ.xy,qx=A?dx.zy:B?dx.xz:dx.xy,qy=A?dy.zy:B?dy.xz:dy.xy;float st=texture2DGradEXT(uSkin,q/2.7,qx/2.7,qy/2.7).r,ch=texture2D(uNoise,vQ.xz*.21+vQ.y*.13).g;diffuseColor.rgb*=(.10+1.75*st)*(.62+.7*ch);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.09,.10,.05),smoothstep(.55,.72,ch)*smoothstep(.1,.6,vQn.y)*.45);`); };

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = V(1, 1, 1);
/* list entries: {x,y,z,ry,s,(rx,rz,sy),c}; split into cells so off-screen ones are skipped */
function scatter(geo, mat, list, { cell = 128, cast = false, recv = false, color = false, lod = null } = {}) {
  const cells = new Map(); for (const o of list) { const k = Math.floor(o.x/cell) + '_' + Math.floor(o.z/cell); (cells.get(k) || cells.set(k, []).get(k)).push(o); }
  for (const l of cells.values()) { const im = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((o, i) => { im.setMatrixAt(i, _m.compose(V(o.x, o.y, o.z), _q.setFromEuler(_e.set(o.rx||0, o.ry||0, o.rz||0, 'YXZ')), V(o.s, o.s*(o.sy||1), o.s*(o.sz||1)))); if (color) im.setColorAt(i, o.c); }); im.castShadow = cast; im.receiveShadow = recv; if (mat.userData.shade) im.customDepthMaterial = mat.userData.shade; if (lod) im.userData.far = lod; im.computeBoundingSphere(); im.userData.big = l.reduce((a, o) => Math.max(a, o.s), 0); world.add(im); }
}
/* single still things of one material are joined with their neighbours: every separate object costs the page time, however small it is */
function joinWorld(cell = 260) { world.updateMatrixWorld(true); const by = new Map(), moves = new Set([...hazards.map(h => h.o), ...stops.flatMap(q => q.ppl)]), l = [];
  world.traverse(o => { if (o.isMesh && !o.isInstancedMesh && o.frustumCulled && !Array.isArray(o.material) && !o.userData.live && !o.geometry.attributes.rd && !moves.has(o)) l.push(o); });
  for (const o of l) { const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const c = g.boundingSphere.center.clone().applyMatrix4(o.matrixWorld), r = g.boundingSphere.radius*o.matrixWorld.getMaxScaleOnAxis(); if (r > 60) continue; const k = [o.material.uuid, !!g.index, Object.keys(g.attributes).sort(), o.castShadow, o.receiveShadow, o.renderOrder, Math.floor(c.x/cell), Math.floor(c.z/cell)].join(); (by.get(k) || by.set(k, []).get(k)).push([o, r]); }
  for (const q of by.values()) { if (q.length < 2) continue; const [o] = q[0], m = new THREE.Mesh(mergeGeometries(q.map(([e]) => { const g = e.geometry.clone(); g.clearGroups(); return g.applyMatrix4(e.matrixWorld); })), o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; m.renderOrder = o.renderOrder; m.userData.far = Math.max(...q.map(e => e[1]))/.0052; for (const [e] of q) e.removeFromParent(); world.add(m); }
  for (const o of [...world.children]) if (o.isGroup && !o.children.length) world.remove(o); }
/* leave out what is too small to see from here.
   layers are used so that nothing else that toggles .visible is disturbed */
let lodL = [];
function lodList() { lodL = []; const live = []; world.updateMatrixWorld(true); world.traverse(o => { if (!o.userData.live) o.matrixAutoUpdate = false; else live.push(o); }); world.updateMatrixWorld = f => { for (const o of live) o.updateMatrixWorld(f); }; // the rest stands still
  world.traverse(o => { if (!o.isMesh || !o.frustumCulled || o.userData.live || o.parent.userData.live || o.geometry.attributes.rd) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); const gs = o.geometry.boundingSphere, c = new THREE.Vector3(); let R, r; if (o.isInstancedMesh) { c.copy(o.boundingSphere.center); R = o.boundingSphere.radius; r = gs.radius*o.userData.big; } else { c.copy(gs.center).applyMatrix4(o.matrixWorld); R = r = gs.radius*o.matrixWorld.getMaxScaleOnAxis(); } const f = o.userData.far; if (r > 40 && !f) return; lodL.push({ o, c, R, b: f || r/.0052 }); }); }
function lodStep() { U.uLod.value = 118*reach; for (const e of lodL) e.o.layers.mask = camera.position.distanceTo(e.c) - e.R < e.b*reach ? 1 : 0; }
