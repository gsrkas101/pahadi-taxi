/* ================================================================ ground
   Everything of the land you see is drawn from the maps of 28_carve.js: colour, snow and forest in one, the way the ground faces, sun and sky in the
   other. Close detail comes from three pictures: a broken rock face, grass and gravel. Rock is broken in the same way at every size, so the picture is
   laid on at two sizes at a time, chosen by distance, one fading into the next, and a cliff is as sharp from ten kilometres as from ten metres. */
const grey = (v, a = 255) => { const t = new THREE.DataTexture(new Uint8Array([v, v, v, a]), 1, 1); t.needsUpdate = true; return t; };
Object.assign(U, { uWa: { value: V(.035, .14, .125) }, uGr: { value: 3.6 }, uRock: { value: grey(128) }, uCrag: { value: grey(128) }, uSoil: { value: grey(128) }, uSunD: SKY.uSun, uS1: { value: new THREE.Color() }, uS2: { value: new THREE.Color() }, uSd: { value: new THREE.Color() } });
const bumps = new Float32Array(64*64); // the broken rock once more, coarse, to give the road cuts their shape
const skins = Promise.all([['face', 512], ['grass', 512], ['gravel', 512], ['forest', 512], ['crag', 1024]].map(async ([k, w]) => { const i = new Image(); i.src = ASSET[k]; await i.decode(); const c = document.createElement('canvas'); c.width = w; c.height = 512; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0, w, 512); return g.getImageData(0, 0, w, 512).data; })).then(([F, G, S, W, K]) => {
  const n = 512, A = new Uint8Array(n*n*4), B = new Uint8Array(n*n*4), D = new Uint8Array(n*n*4), at_ = (i, j) => F[((511-(j&511))*n + (i&511))*4], kt = (i, j) => K[((511-(j&511))*1024 + (i&511))*4], c = v => v < 0 ? 0 : v > 255 ? 255 : v;
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) { A[o] = c(127.5 + (at_(i+1, j)-at_(i-1, j))*4.2); A[o+1] = c(127.5 + (at_(i, j+1)-at_(i, j-1))*4.2); A[o+2] = at_(i, j); A[o+3] = 255; B[o] = G[o]; B[o+1] = S[o]; B[o+2] = W[o]; B[o+3] = 255;
    D[o] = c(127.5 + (kt(i+1, j)-kt(i-1, j))*2.4); D[o+1] = c(127.5 + (kt(i, j+1)-kt(i, j-1))*2.4); D[o+2] = K[((511-j)*1024 + 512 + i)*4]; D[o+3] = 255; bumps[(j >> 3)*64 + (i >> 3)] += kt(i, j)/16320 - 1/128; }
  for (const [k, d] of [['uRock', A], ['uSoil', B], ['uCrag', D]]) { const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LEAN ? 2 : 6; t.needsUpdate = true; U[k].value = t; } }).catch(e => console.warn('ground pictures', e));
const bumpAt = (u, v) => { u = (u-Math.floor(u))*64; v = (v-Math.floor(v))*64; const i = u|0, j = v|0, f = u-i, g = v-j, a = i&63, b = (i+1)&63, c = (j&63)*64, d = ((j+1)&63)*64; return (bumps[c+a]*(1-f)+bumps[c+b]*f)*(1-g) + (bumps[d+a]*(1-f)+bumps[d+b]*f)*g; };
/* the air between here and there: blue light is lost first and comes in first, and it thins out with height */
const AIR_GL = `uniform vec3 uHz,uSunD,uSunL;uniform float uHaze;
vec3 through(vec3 c,vec3 w){vec3 v=w-cameraPosition;float d=length(v);v/=d;float y0=max(cameraPosition.y,0.),y1=max(w.y,0.);d*=abs(y1-y0)<1.?exp(-y0/1500.):(exp(-y0/1500.)-exp(-y1/1500.))*1500./(y1-y0);
  vec3 t=exp(-d*3.4e-5*uHaze*mix(vec3(.88,1.32,2.26),vec3(1.32),smoothstep(6.,40.,uHaze)));float m=max(dot(v,uSunD),0.);return c*t+(uHz*(.78+.22*m*m)+uSunL*(.018*pow(m,8.)+.010*m))*(1.-t);}`;
const GROUND_GL = `
uniform sampler2D uA,uL,uRock,uSoil,uCrag,uNoise;uniform vec4 uMap;uniform vec3 uAmb,uS1,uS2,uSd,uWa;uniform float uGr;uniform float uWet,uShade,uTea,uTime;uniform vec2 uWind;varying vec3 vW;${AIR_GL}
#ifdef NEAR
varying vec3 vN;varying float vRd;
#endif
void main(){vec2 u=(vW.xz-uMap.xy)*uMap.z;vec4 A=texture2D(uA,u),W=texture2D(uL,u),nz=texture2D(uNoise,vW.xz/97.);vec3 a=pow(A.rgb,vec3(2.2)),n;n.xz=W.xy*2.-1.;n.y=sqrt(max(1.-dot(n.xz,n.xz),1e-4));float d=length(vW-cameraPosition),sl,rk;
#ifdef NEAR
  // beside the road the hill has been cut, which the maps do not know about
  vec4 nf=texture2D(uNoise,vW.zx/13.);float cut=smoothstep(30.,11.,vRd);n=normalize(mix(n,normalize(vN),cut));
#endif
  sl=length(n.xz)/n.y;rk=smoothstep(.66,1.02,sl+(nz.g-.5)*.5);
#ifdef NEAR
  a=mix(a,mix(uS1,uS2,clamp(.05+.75*nf.r+.5*(nz.r-.5),0.,1.))*mix(vec3(1.),vec3(1.22,1.02,.80),nz.g),rk*cut);
  float turfy=smoothstep(.74,.52,a.b/max(a.r,.001));
  if(uTea>0.){float w=.5+.5*sin(vW.y*5.+(nf.r-.5)*3.);a=mix(a,mix(vec3(.010,.016,.005),vec3(.040,.074,.013),mix(smoothstep(.2,.7,w),.55,smoothstep(60.,240.,d))),uTea*smoothstep(.44,.52,nz.r*.6+nz.b*.4)*smoothstep(8.,11.,vRd)*(1.-rk));}
  float di=smoothstep(7.0,4.9,vRd-uTea*2.+(nf.g-.5)*2.6+(nz.b-.5)*1.6)*(1.-rk*.85);a=mix(a,uSd*(.50+.42*nz.g),di);turfy*=1.-di;
  float bank=smoothstep(uGr+1.4,uGr-.4,vW.y+(nz.g-.5)*3.);a=mix(a,mix(vec3(.170,.166,.155),uSd,.25)*(.62+.76*nf.g),bank*.94);turfy*=1.-bank;a*=1.-.42*smoothstep(1.95,1.35,vW.y);if(vW.y<1.3)a=mix(a,uWa,1.-exp((vW.y-1.3)*.85));
  a*=.80+.40*nf.g;
#else
  float turfy=smoothstep(.74,.52,a.b/max(a.r,.001));
#endif
  vec3 dX=dFdx(vW),dY=dFdy(vW),fc=n;
#ifdef NEAR
  fc=cross(dX,dY);fc/=max(length(fc.xz),1e-9); // the face as it really stands: laid on by the smoothed normal, the picture smears where the two disagree
#endif
  bool ax=abs(fc.x)+(nz.b-.5)*.2>abs(fc.z);vec2 q=ax?vW.zy:vW.xy,qx=ax?dX.zy:dX.xy,qy=ax?dY.zy:dY.xy;
  float L=log2(max(d,20.)*.42),k=floor(L),f=smoothstep(.15,.85,L-k),S=exp2(-k),T=S*.5,slo=smoothstep(.25,.7,1.-n.y*n.y);vec4 r=vec4(.5);
  if(slo+rk>.01)r=mix(textureGrad(uRock,q*S,qx*S,qy*S),textureGrad(uRock,q*T+.37,qx*T,qy*T),f);
#ifdef NEAR
  // within a stone's throw the rock has real blocks and cracks
  float cl=smoothstep(95.,30.,d)*step(.01,slo+rk);if(cl>.01){vec4 r1=textureGrad(uCrag,q/3.9,qx/3.9,qy/3.9),r2=textureGrad(uCrag,q/14.3+.3,qx/14.3,qy/14.3);r=mix(r,vec4((r1.xy-.5)*.85+(r2.xy-.5)*.6+.5,.5+(r1.z-.5)*1.0+(r2.z-.5)*.8,1.),cl);}
#endif
  vec2 g=(r.xy-.5)*2.;vec3 up=normalize(vec3(-n.x*n.y,1.001-n.y*n.y,-n.z*n.y)),so=.5+(texture2D(uSoil,vW.xz/1.25).rgb-.5)*.62+(texture2D(uSoil,vW.zx/9.7).rgb-.5)*.55+(texture2D(uSoil,vW.xz/73.).rgb-.5)*.5;
  #ifdef NEAR
  slo*=mix(1.,.30,smoothstep(75.,30.,d)*(1.-rk)); // earth close by is crumbly, not cracked like rock
#endif
  float bump=-(g.x*(ax?uSunD.z:uSunD.x)+g.y*dot(up,uSunD)),wood=clamp(1.-A.a*2.,0.,1.),snow=smoothstep(.40,.62,A.a*2.-1.+(r.z-.5)*.40*slo-g.y*.30*slo+(so.r-.5)*.10)*step(.5,A.a);
#ifdef NEAR
  snow*=1.-.90*cut*smoothstep(.75,1.15,sl+(r.z-.5)*.8); // little of it stays on a cut face
#endif
  float gr=mix(so.g,so.r,turfy);a*=mix(1.+(gr-.5)*1.7,1.+(r.z-.5)*1.5,max(rk,.35*slo));a=mix(a,a*(.35+1.3*so.b),wood*smoothstep(150.,500.,d));a*=1.-.38*uWet*(1.-snow);a=mix(a,vec3(.80,.85,.92),snow);
  float vis=W.b*mix(1.,smoothstep(.34,.60,texture2D(uNoise,(vW.xz+uWind)/6100.).r),uShade),su=max(dot(n,uSunD),0.);
#ifdef NEAR
  if(d<62.)vis*=getShadowMask();
#endif
  su=max(su+min(su*3.,1.)*bump*mix(.35*slo,.95,rk)*(1.-.55*snow),0.)*vis;float ao=W.a*(1.+(r.z-.5)*.7*rk);
  vec3 c=a*(uSunL*su+uAmb*ao+uSunL*uSunD.y*.05*vec3(1.,.93,.82)*(1.-W.a*.6));
#if defined(NEAR) && NUM_SPOT_LIGHTS > 0
  IncidentLight dl;getSpotLightInfo(spotLights[0],-vViewPosition,dl);c+=a*2.2*dl.color*max(dot(normalize((viewMatrix*vec4(n,0.)).xyz),dl.direction),0.)*RECIPROCAL_PI;
#endif
  gl_FragColor=vec4(through(c,vW),1.);}`;
const landU = () => ({ uA: { value: null }, uL: { value: null }, uMap: { value: new THREE.Vector4() } });
const groundMat = new THREE.ShaderMaterial({ lights: true, defines: { NEAR: 1 }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, ...landU() }, extensions: {},
  vertexShader: '#include <common>\n#include <shadowmap_pars_vertex>\nattribute float rd;varying vec3 vW,vN,vViewPosition;varying float vRd;void main(){vW=position;vN=normal;vRd=rd;vec3 transformedNormal=normalMatrix*normal;vec4 worldPosition=vec4(position,1.),mv=viewMatrix*worldPosition;vViewPosition=-mv.xyz;gl_Position=projectionMatrix*mv;\n#include <shadowmap_vertex>\n}',
  fragmentShader: '#include <common>\n#include <packing>\nvarying vec3 vViewPosition;\n#include <lights_pars_begin>\n#include <shadowmap_pars_fragment>\n#include <shadowmask_pars_fragment>\n' + GROUND_GL });
const farMat = [0, 1].map(() => new THREE.ShaderMaterial({ uniforms: { ...U, ...landU() }, vertexShader: 'varying vec3 vW;void main(){vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: GROUND_GL }));
function wearMaps() { for (const [m, l] of [[groundMat, LAND.a], [farMat[0], LAND.a], [farMat[1], LAND.b]]) { m.uniforms.uA.value = l.A.texture; m.uniforms.uL.value = l.L.texture; m.uniforms.uMap.value.set(l.O.x, l.O.y, 1/(l.n*l.m), 0); } U.uSunMap.value = LAND.a.L.texture; U.uSunO.value.copy(groundMat.uniforms.uMap.value); }
/* The far land as triangles: large ones where it is smooth or far from the road, small ones along every crest, so that the skylines are as jagged as the
   land is. Each triangle is halved until it lies within about a pixel of the land, and a halving is never missing on its neighbour's side.
   hole(x, z): nought where this map shows, else how far to sink out of sight under the finer ground that lies there */
async function farLand(l, mat, hole, pg = () => 0) {
  const N = l.n, W = N+1, H = new Float32Array(W*W), E = new Float32Array(W*W), z = l.z, c = 16, C = N/c+1, D = new Float32Array(C*C), R = road, P = []; for (let i = 0; i < R.N; i += 60) P.push(R.X[i], R.Z[i]);
  // what no place on the road can see, behind the first ridges, is made five times coarser
  const hit = new Uint8Array(C*C), seen = new Uint8Array(C*C), zc = new Float32Array(C*C), cm = c*l.m; for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) zc[j*C+i] = z[Math.min(N-1, j*c)*N + Math.min(N-1, i*c)];
  for (let k = 0; k < R.N; k += Math.max(60, R.N/9|0)) { const x = (R.X[k]-l.x)/cm, y = (R.Z[k]-l.z0)/cm, h = R.Y[k]+9; for (let a = 0; a < 420; a++) { const u = Math.cos(a/66.845), v = Math.sin(a/66.845); let top = -9; for (let t = 1, X = x+u, Y = y+v; X >= 0 && Y >= 0 && X <= C-1 && Y <= C-1; t++, X += u, Y += v) { const o = (Y+.5|0)*C + (X+.5|0), e = (zc[o]-h)/(t*cm); if (e > top-.04) { hit[o] = 1; if (e > top) top = e; } } } }
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) if (hit[j*C+i]) for (let q = Math.max(0, j-2); q < Math.min(C, j+3); q++) for (let e = Math.max(0, i-2); e < Math.min(C, i+3); e++) seen[q*C+e] = 1;
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { const x = l.x+i*cm, y = l.z0+j*cm; let b = 1e12; for (let k = 0; k < P.length; k += 2) b = Math.min(b, (P[k]-x)**2 + (P[k+1]-y)**2); D[j*C+i] = (seen[j*C+i] ? 1 : .2)/(Math.max(150, Math.sqrt(b) - 50)*(LEAN ? .0036 : .0021)); if (Math.abs(x - riverAt(y)) < M.w + 1.5*cm) D[j*C+i] *= 3; /* the river must not sink into the ground far away */ }
  for (let j = 0; j < W; j++) for (let i = 0, y = l.z0+j*l.m; i < W; i++) H[j*W+i] = z[Math.min(j, N-1)*N + Math.min(i, N-1)] - hole(l.x+i*l.m, y);
  await pg(.2); const w = (i, j) => D[(j >> 4)*C + (i >> 4)];
  for (let h = 1; h < N; h *= 2) { const s = 2*h, q = h >> 1;
    for (let j = 0; j <= N; j += h) { const odd = (j/h)&1; for (let i = odd ? 0 : h; i <= N; i += s) { const o = j*W+i, a = odd ? h*W : h; let e = Math.abs(H[o] - (H[o-a]+H[o+a])*.5)*w(i, j); if (q) { const u = i >= q, v = i+q <= N; if (j >= q) { if (u) e = Math.max(e, E[o-q*W-q]); if (v) e = Math.max(e, E[o-q*W+q]); } if (j+q <= N) { if (u) e = Math.max(e, E[o+q*W-q]); if (v) e = Math.max(e, E[o+q*W+q]); } } E[o] = e; } }
    for (let j = h; j < N; j += s) for (let i = h; i < N; i += s) { const o = j*W+i, d = ((((i-h)/s)&1) === (((j-h)/s)&1)) ? h*W+h : h*W-h; E[o] = Math.max(Math.abs(H[o] - (H[o-d]+H[o+d])*.5)*w(i, j), E[o-1*h], E[o+h], E[o-h*W], E[o+h*W]); } }
  await pg(.6); const B = l.n*l.m > 12000 ? 4 : 8, bs = N/B, T = Array.from({ length: B*B }, () => []);
  const cut = (ax, ay, bx, by, cx, cy) => { const mx = (ax+bx) >> 1, my = (ay+by) >> 1; if (Math.abs(ax-cx) + Math.abs(ay-cy) > 1 && E[my*W+mx] > 1) { cut(cx, cy, ax, ay, mx, my); cut(bx, by, cx, cy, mx, my); } else { const X = l.x, Z = l.z0, m = l.m; if (hole(X+ax*m, Z+ay*m) && hole(X+bx*m, Z+by*m) && hole(X+cx*m, Z+cy*m)) return; T[Math.min(B-1, Math.floor((ay+by+cy)/3/bs))*B + Math.min(B-1, Math.floor((ax+bx+cx)/3/bs))].push(ay*W+ax, by*W+bx, cy*W+cx); } };
  cut(0, 0, N, N, N, 0); cut(N, N, 0, 0, 0, N); await pg(.8); const S = new Int32Array(E.buffer).fill(-1); let n = 0;
  for (const t of T) { if (!t.length) continue; const p = [], ix = new Uint32Array(t.length), used = []; for (let k = 0; k < t.length; k++) { const o = t[k]; let v = S[o]; if (v < 0) { v = S[o] = p.length/3; used.push(o); const j = (o/W)|0; p.push(l.x+(o-j*W)*l.m, H[o], l.z0+j*l.m); } ix[k] = v; } for (const o of used) S[o] = -1; n += t.length/3;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.userData.land = 1; world.add(m); }
  return n; }
