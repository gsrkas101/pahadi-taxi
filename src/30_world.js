/* ================================================================ world
   A river valley. The road is surveyed the way a real ghat road is: it follows
   the contour of the hillside at a steady grade, and doubles back on hairpins. */
const DS = 2, HW = 3.6, EDGE = 4.75;           // sample step, half road width, wall / parapet line
const RIGHT = 1;
let M = { tw: 1, off: 0, w: 33, st: .6, pk: 1, sh: 0 }, road = null, world = new THREE.Group(); scene.add(world);
const sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const riverX = z => 60 * n2(z / 700 + M.off, 3.3);
function mount(x, z) {
  let X = x - riverX(z); const side = X < 0 ? 40 : 0; X = Math.abs(X);
  const t = Math.max(0, X - 3 - M.w), o = M.off + side, sat = sm(0, 130, t);
  let h = M.st * t * t / (t + 26);
  h += sat * M.tw * (30 * n2(z / 215 + o, X / 1100 + o) + 8.5 * n2(z / 88 + o, X / 330));
  const f = sm(420 + M.w, 1500 + M.w, X); if (f > 0) { const r = 1 - Math.abs(n2(x / 1500 + o, z / 1300 + o)), r2 = 1 - Math.abs(n2(x / 520 + o, z / 480)); h = h * (1 - f * .45) + f * M.pk * (r * r * 900 + r2 * r2 * 260 - 330) + f * 60 * n2(x / 190, z / 190); }
  return h;
}
function surveyRoute(def) {
  const G_ = REG[def.reg || 0]; M = { tw: def.twist || 1, off: (def.seed % 9973) * 1.37, w: G_.w, st: G_.st, pk: G_.pk, sh: G_.rail && !def.tun ? 3.3 : 0 };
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
  const q = roadInfo(x, z); let m = mount(x, z) + 2.6*n2(x/21, z/21) + 1.1*n2(x/8, z/8);
  if (q.i >= 0 && road.tn) { const o = overTun(q, m); if (o != null) return o; }
  // steep on the outside of the shoulder, so the cut face is a cliff and the drop is a drop
  if (q.i >= 0) m = lerp(q.y - .28, m, sm(EDGE + .35 + M.sh, EDGE + 8.2 + M.sh, q.d));
  // side streams cut ravines, and the road crosses them on bridges
  for (const b of road.rav) { const dx = x-b.x, dz = z-b.z, u = Math.abs(dx*b.c + dz*b.s), v = Math.abs(dz*b.c - dx*b.s); if (u > 24 || v > 95) continue; let k = 13 * Math.exp(-Math.pow(u/11, 4)) * (1 - sm(40, 95, v)); if (q.i >= 0 && Math.abs(q.i - b.i) > 26) k *= sm(EDGE+1, 13, q.d); m -= k; }
  return Math.max(m, -2);
}
/* position on the road: s metres along, d metres right of centre */
function at(s, d = 0, o = {}) { const R = road, f = clamp(s / DS, 0, R.N - 1.001), i = f | 0, t = f - i, a = R.A[i] + wrap(R.A[i+1] - R.A[i]) * t;
  o.a = a; o.x = lerp(R.X[i], R.X[i+1], t) - Math.sin(a)*d; o.z = lerp(R.Z[i], R.Z[i+1], t) + Math.cos(a)*d; o.y = lerp(R.Y[i], R.Y[i+1], t); o.g = (R.Y[i+1] - R.Y[i]) / DS; o.k = lerp(R.K[i], R.K[i+1], t); o.up = R.UP[i]; o.i = i; return o; }
const locate = (x, z, i0) => { const R = road; let b = 1e9, bi = i0; for (let i = Math.max(0, i0-12); i <= Math.min(R.N-1, i0+12); i++) { const q = (x-R.X[i])**2 + (z-R.Z[i])**2; if (q < b) { b = q; bi = i; } }
  const a = R.A[bi], dx = x-R.X[bi], dz = z-R.Z[bi]; return { i: bi, s: bi*DS + dx*Math.cos(a) + dz*Math.sin(a), d: -dx*Math.sin(a) + dz*Math.cos(a), a }; };

/* ------------------------------------------------------ ground material */
const GROUND_GLSL = `
uniform sampler2D uNoise;uniform float uSnow,uWet,uWd,uTea;uniform vec3 uG1,uG2,uR1,uR2,uDt,uFar;varying vec3 vW,vNw;varying float vRd;float gH;float gSn;
vec3 groundCol(){vec3 n=normalize(vNw);float sl=1.-n.y;vec2 p=n.y>.60?vW.xz:(abs(n.x)>abs(n.z)?vW.zy:vW.xy);
  float big=vRd>50.?1.:0.;vec4 a=texture2D(uNoise,(big>0.?mat2(.82,.57,-.57,.82)*p:p)/mix(9.7,71.,big)),b=texture2D(uNoise,p/mix(63.,263.,big)),c=texture2D(uNoise,p/mix(2.1,19.,big));vec4 e=texture2D(uNoise,vW.xz/430.);
  float det=a.g*.55+c.b*.45;
  vec3 grass=mix(uG1,uG2,b.r)*(.45+.95*det);float dist=length(cameraPosition-vW);
  // conifer forest seen from far away
  float wood=smoothstep(.40,.56,e.r*.7+b.g*.3)*smoothstep(90.,320.,dist)*smoothstep(uSnow+30.,uSnow-150.,vW.y);
  grass=mix(grass,uFar*(.5+1.0*b.g*a.r*2.),wood*.88*uWd);
  vec3 rock=mix(uR1,uR2,a.r)*(.35+1.1*det);
  float str=texture2D(uNoise,vec2((vW.x+vW.z)/80.,vW.y/9.)).g;rock*=.72+.56*smoothstep(.35,.65,str);
  rock=mix(rock,vec3(.10,.115,.055),smoothstep(.56,.72,b.g+a.g*.25)*.55*uWd);
  float rk=smoothstep(.17,.33,sl+(a.r-.5)*.20+(b.g-.5)*.12);
  vec3 dirt=uDt*(.5+.9*det);
  if(uTea>0.){ // clipped tea bushes in rows along the contour
    float w=.5+.5*sin(vW.y*5.0+(a.r-.5)*3.),far=smoothstep(60.,240.,dist);vec3 tea=mix(vec3(.020,.032,.010),vec3(.085,.155,.028),mix(smoothstep(.2,.7,w),.55,far))*(.55+.9*det);
    grass=mix(grass,tea,uTea*smoothstep(.44,.52,b.r*.6+e.g*.4)*(1.-wood*.9)*smoothstep(8.,11.,vRd));}
  vec3 col=mix(grass,rock,rk);col=mix(col,dirt,smoothstep(8.5,5.,vRd-uTea*2.+(a.g-.5)*5.)*(1.-rk*.75));
  gSn=smoothstep(uSnow-20.,uSnow+110.,vW.y+(b.r-.5)*170.+(a.r-.5)*50.)*smoothstep(.52,.24,sl+(a.g-.5)*.18);
  col=mix(col,vec3(.80,.84,.90)*(.86+.2*b.g),gSn);col*=1.-.38*uWet*(1.-gSn);
  gH=(a.g*.45+a.r*.55)*mix(.25,1.,rk)*(1.-gSn*.8);return col;}
vec3 bump(vec3 nr,vec3 vp,float h,float k){vec3 px=dFdx(vp),py=dFdy(vp);vec3 r1=cross(py,nr),r2=cross(nr,px);float d=dot(px,r1);vec3 g=sign(d)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(d)*nr-k*g);}`;
const groundMat = new THREE.MeshStandardMaterial({ roughness: 1, envMapIntensity: .75 });
groundMat.onBeforeCompile = s => { Object.assign(s.uniforms, U);
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float rd;varying vec3 vW,vNw;varying float vRd;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;vNw=normal;vRd=rd;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + GROUND_GLSL).replace('#include <color_fragment>', 'diffuseColor.rgb=groundCol();')
    .replace('#include <normal_fragment_maps>', 'normal=bump(normal,-vViewPosition,gH,.55*smoothstep(70.,8.,length(vViewPosition)));'); };

async function buildTerrain(pg = () => 0) {
  const R = road; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < R.N; i++) { x0 = Math.min(x0, R.X[i]); x1 = Math.max(x1, R.X[i]); z0 = Math.min(z0, R.Z[i]); z1 = Math.max(z1, R.Z[i]); }
  const C = 64, I0 = Math.floor((x0-230)/C), I1 = Math.ceil((x1+230)/C), J0 = Math.floor((z0-230)/C), J1 = Math.ceil((z1+230)/C); R.box = [I0*C, I1*C, J0*C, J1*C];
  const tiles = new Map(); // squares of 64 m, joined six by six
  let t0 = performance.now(); for (let I = I0; I < I1; I++) for (let J = J0; J < J1; J++) {
    if (performance.now() - t0 > 90) { await pg((I-I0)/(I1-I0)); t0 = performance.now(); }
    const dc = roadDist((I+.5)*C, (J+.5)*C, 150), st = dc < 62 ? 2 : dc < 125 ? 4 : 8, n = C/st, m = n+3, H = new Float32Array(m*m), D = new Float32Array(m*m);
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { H[i*m+j] = terrainH(I*C+(i-1)*st, J*C+(j-1)*st); D[i*m+j] = Math.min(RI.d, 30); }
    const p = new Float32Array(m*m*3), nr = new Float32Array(m*m*3), ix = [];
    for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) { const q = i*m+j, ci = clamp(i, 1, n+1), cj = clamp(j, 1, n+1), c = ci*m+cj, sk = ci !== i || cj !== j;
      p[q*3] = I*C+(ci-1)*st; p[q*3+1] = H[c] - (sk ? (R.tn && D[c] < 13 ? 1.1 : 5) : 0); p[q*3+2] = J*C+(cj-1)*st;
      const nx = H[c-m]-H[c+m], nz = H[c-1]-H[c+1], l = Math.hypot(nx, 2*st, nz); nr[q*3] = nx/l; nr[q*3+1] = 2*st/l; nr[q*3+2] = nz/l; D[q] = D[c];
      if (i < m-1 && j < m-1 && !(R.tn && st === 2 && tunHole(I*C+(i-.5)*st, J*C+(j-.5)*st))) (i+j)&1 ? ix.push(q, q+1, q+m, q+1, q+m+1, q+m) : ix.push(q, q+1, q+m+1, q, q+m+1, q+m); }
    const k = Math.floor((I-I0)/6) + '_' + Math.floor((J-J0)/6); (tiles.get(k) || tiles.set(k, []).get(k)).push([p, nr, D, ix]);
  }
  for (const l of tiles.values()) { const g = new THREE.BufferGeometry(), n = l.reduce((a, e) => a + e[2].length, 0), F = [3, 3, 1].map(k => new Float32Array(n*k)), ix = new Uint32Array(l.reduce((a, e) => a + e[3].length, 0)); let v = 0, i = 0; for (const e of l) { F[0].set(e[0], v*3); F[1].set(e[1], v*3); F[2].set(e[2], v); for (const q of e[3]) ix[i++] = q + v; v += e[2].length; }
    g.setAttribute('position', new THREE.BufferAttribute(F[0], 3)); g.setAttribute('normal', new THREE.BufferAttribute(F[1], 3)); g.setAttribute('rd', new THREE.BufferAttribute(F[2], 1)); g.setIndex(new THREE.BufferAttribute(ix, 1)); const o = new THREE.Mesh(g, groundMat); o.receiveShadow = true; o.matrixAutoUpdate = false; world.add(o); }
  // the far ranges: a fan of rings out to nine kilometres
  { const cx = (x0+x1)/2, cz = (z0+z1)/2, na = 230, nr_ = 84, p = [], ix = [], inside = [], hh = [];
    const [bx0, bx1, bz0, bz1] = R.box; for (let r = 0; r < nr_; r++) { const q = 120 * Math.pow(75, r/(nr_-1)); for (let a = 0; a <= na; a++) { const t = a/na*Math.PI*2, x = cx+Math.cos(t)*q, z = cz+Math.sin(t)*q, ins = x > bx0+9 && x < bx1-9 && z > bz0+9 && z < bz1-9; p.push(x, mount(x, z) - (x > bx0-60 && x < bx1+60 && z > bz0-60 && z < bz1+60 ? 5 : 0), z); inside.push(ins); } }
    const m = na+1; for (let r = 0; r < nr_-1; r++) for (let a = 0; a < na; a++) { const q = r*m+a; if (inside[q] && inside[q+1] && inside[q+m] && inside[q+m+1]) continue; ix.push(q, q+1, q+m, q+1, q+m+1, q+m); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('rd', new THREE.BufferAttribute(new Float32Array(p.length/3).fill(99), 1)); g.setIndex(ix); g.computeVertexNormals();
    const N = g.attributes.normal; if (N.getY(5000) < 0) { for (let i = 0; i < ix.length; i += 3) [ix[i+1], ix[i+2]] = [ix[i+2], ix[i+1]]; g.setIndex(ix); g.computeVertexNormals(); }
    const o = new THREE.Mesh(g, groundMat); o.frustumCulled = false; world.add(o); }
  // river
  { const p = [], ix = []; let n = 0; for (let z = -5000; z <= 6500; z += 45) { const x = riverX(z); p.push(x-M.w, 1.3, z, x+M.w, 1.3, z); if (n) ix.push(n*2-2, n*2, n*2-1, n*2-1, n*2, n*2+1); n++; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); const o = new THREE.Mesh(g, riverMat); o.frustumCulled = false; world.add(o); }
}
const riverMat = new THREE.MeshStandardMaterial({ color: 0x3e6f72, roughness: .22, side: THREE.DoubleSide });
riverMat.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW=position;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;uniform float uTime,uCalm;varying vec3 vW;').replace('#include <color_fragment>', `float w1=texture2D(uNoise,vec2(vW.x/16.,vW.z/50.+uTime*.05)).g,w2=texture2D(uNoise,vec2(vW.x/7.+.3,vW.z/21.+uTime*.12)).r;diffuseColor.rgb=mix(diffuseColor.rgb*.6,vec3(.72,.78,.77),smoothstep(.55,.85,w1*.6+w2*.55)*(1.-uCalm*.93));`); };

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
const pineTex = cv(256, 256, g => { // one drooping deodar bough
  for (let t = 0; t < 17; t++) { const y = 128 + (t-8)*3, L = 118; const s = t%2 ? 1 : -1, x0 = 8 + t*13.5; g.strokeStyle = '#2a2118'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 128); g.lineTo(240, 128); g.stroke();
    for (const s of [-1, 1]) { const l = (1 - t/18) * 96 + 16; for (let k = 0; k < l; k += 3) { const px = x0 + k*.55, py = 128 + s*k*.85; for (let n = 0; n < 3; n++) { g.strokeStyle = `hsl(${rr(88,132)} ${rr(18,34)}% ${rr(9,25)}%)`; g.lineWidth = rr(1.2, 2.6); g.beginPath(); g.moveTo(px, py); g.lineTo(px+rr(2, 13), py+rr(-9, 9)); g.stroke(); } } } } });
const barkT = cv(64, 256, g => { g.fillStyle = '#41352a'; g.fillRect(0, 0, 64, 256); for (let i = 0; i < 420; i++) { g.fillStyle = `rgba(${rnd()<.6?'18,14,10':'128,112,92'},${rr(.1,.45)})`; g.fillRect(rnd()*64, rnd()*256, rr(1, 4), rr(6, 34)); } }); barkT.wrapS = barkT.wrapT = THREE.RepeatWrapping;
const noFlip = s => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0')); };
const snowy = (s, but) => { if (typeof but !== 'string') but = ''; /* used as onBeforeCompile too, where three.js passes the renderer here */ Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vHy;').replace('#include <project_vertex>', '#include <project_vertex>\nvec4 wq=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;\n#endif\nvHy=(modelMatrix*wq).y;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uSnow;varying float vHy;').replace('#include <color_fragment>', `#include <color_fragment>\nfloat sg=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.77,.83),smoothstep(uSnow-10.,uSnow+130.,vHy)*smoothstep(.008,.032,sg)*.8${but});`); };
const boughMat = new THREE.MeshStandardMaterial({ map: pineTex, alphaTest: .38, side: THREE.DoubleSide, roughness: .85, vertexColors: true, envMapIntensity: .8 });
const barkMat = new THREE.MeshStandardMaterial({ map: barkT, roughness: .9 });
function makeDeodar() {
  const H = rr(11, 15), wood = new THREE.CylinderGeometry(.03, .27, H, 7, 1); wood.translate(0, H/2, 0); const P = [], N = [], T = [], C = [], I = [];
  for (let y = H*.14, w = 0; y < H*.985; w++) { const f = 1 - y/H, L = (.35 + 3.5*Math.pow(f, .72)) * rr(.85, 1.1), n = f > .2 ? 6 : 4;
    for (let k = 0; k < n; k++) { const a = k/n*6.283 + w*.62 + rr(-.2, .2), dr = rr(.10, .30), l = L*rr(.8, 1.1), hw = l*.46, ca = Math.cos(a), sa = Math.sin(a), b = P.length/3;
      for (const [u, v] of [[0,-1],[1,-1],[1,1],[0,1]]) { const r = u*l, q = v*hw; P.push(ca*r - sa*q, y - u*u*l*dr + .12 - Math.abs(v)*u*l*.12, sa*r + ca*q); const nn = V(ca*.75, .8, sa*.75).normalize(); N.push(nn.x, nn.y, nn.z); T.push(u, (v+1)/2); const sh = (.45 + .75*u) * (.75 + .35*(1-f)); C.push(sh, sh, sh); }
      I.push(b, b+1, b+2, b, b+2, b+3); }
    y += .42 + 1.0*f*rr(.7, 1.1); }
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
const rockG = (() => { const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = 1 + .30*n2(x*1.3+5, y*1.3+z) + .14*n2(x*3.1, z*3.1+y*2); p.setXYZ(i, x*r, y*r*.72, z*r); } g.computeVertexNormals(); return g; })();
const rockM = new THREE.MeshStandardMaterial({ color: 0x7d7468, roughness: .95 }); rockM.onBeforeCompile = s => { snowy(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ=position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uNoise;varying vec3 vQ;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.4+1.1*texture2D(uNoise,vQ.xy*.35+vQ.z*.2).g;'); };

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
