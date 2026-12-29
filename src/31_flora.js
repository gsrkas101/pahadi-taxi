/* ================================================= trees: crowns hung with the sprigs drawn by tools/foliage.py */
const barkOf = (base, dark, pale, n) => { const t = cv(64, 256, g => { g.fillStyle = base; g.fillRect(0, 0, 64, 256); for (let i = 0; i < n; i++) { g.fillStyle = `rgba(${rnd() < .6 ? dark : pale},${rr(.12, .5)})`; g.fillRect(rnd()*64, rnd()*256, rr(1, 5), rr(6, 44)); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }, greyBark = barkOf('#5d5348', '30,25,20', '150,140,124', 420), whiteBark = barkOf('#a19888', '78,68,56', '196,188,174', 260);
/* a plane tree sheds its bark in flakes: grey-brown, with olive and pale patches where one has just fallen */
const flakeBark = (() => { const t = cv(128, 256, g => { g.fillStyle = '#6f6656'; g.fillRect(0, 0, 128, 256); for (let i = 0; i < 420; i++) { const x = rnd()*128, y = rnd()*256, q = rr(3, 11), k = rnd(), c = k < .45 ? '84,75,61' : k < .72 ? '112,108,84' : k < .92 ? '132,122,102' : '164,154,130'; g.fillStyle = `rgba(${c},${rr(.45, .9)})`; for (const ox of [-128, 0, 128]) for (const oy of [-256, 0, 256]) { g.beginPath(); for (let a = 0; a < 9; a++) g.lineTo(x+ox+Math.cos(a*.698)*q*(.65+.5*n2(i, a*.9)), y+oy+Math.sin(a*.698)*q*(1.1+.8*n2(i+40, a*.9))); g.fill(); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const LEAF = {}, trees = [], CARD = { w: 256, h: 512, nx: 8, ny: 2, n: 0 };
/* one sprig: its colour with the cover in alpha, and how each leaf is tilted */
async function sprigPic(k) { const i = new Image(); i.src = ASSET['leaf_' + k]; await i.decode(); const n = 512, c = document.createElement('canvas'); c.width = n*3; c.height = n; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, 0, 0); return bindLeaf(k, g.getImageData(0, 0, n*3, n).data, n); }
function bindLeaf(k, d, n) { const A = new Uint8Array(n*n*4), T = new Uint8Array(n*n*2); let r = 0, g = 0, b = 0, w = 0;
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o++) { const q = ((n-1-j)*n*3 + i)*4, a = d[q+n*4]; A[o*4] = d[q]; A[o*4+1] = d[q+1]; A[o*4+2] = d[q+2]; A[o*4+3] = a; T[o*2] = d[q+n*8]; T[o*2+1] = d[q+n*8+1]; if (a > 128) { r += d[q]; g += d[q+1]; b += d[q+2]; w++; } }
  const tex = (D, f, s) => { const t = new THREE.DataTexture(D, n, n, f); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = LEAN ? 1 : 4; if (s) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return LEAF[k] = { map: tex(A, THREE.RGBAFormat, true), tilt: tex(T, THREE.RGFormat), mean: new THREE.Color().setRGB(r/w/255, g/w/255, b/w/255, THREE.SRGBColorSpace), n }; }
/* everything that has leaves is drawn by one shader: trees (leaves and wood in one mesh, the wood keeps its texture place four units to the right), the flat
   cards that stand in for them far away, and the meadow. Light, shadow and haze are the ground's own. A plant is lit by the sun or lies in a mountain's
   shadow as a whole, so that is worked out once for each, and the haze too */
const LEAF_GL = { cover: 'vec2 lx=dFdx(vMapUv)*512.,ly=dFdy(vMapUv)*512.;lc.a*=1.+.25*max(0.,.5*log2(max(max(dot(lx,lx),dot(ly,ly)),1e-6)));if(uMono>0.)lc.rgb=vec3(dot(lc.rgb,vec3(.30,.60,.10))*uMono);', // a sprig keeps its cover when it is drawn small
  tilt: 'vec3 a0=dFdx(P),a1=dFdy(P);vec2 s0=dFdx(vMapUv),s1=dFdy(vMapUv);float dt=s0.x*s1.y-s0.y*s1.x>0.?1.:-1.;vec3 T=(a0*s1.y-a1*s0.y)*dt,B=(a1*s0.x-a0*s1.x)*dt;vec2 tl=texture2D(uTilt,vMapUv).rg*2.-1.;normal=normalize(normal+(T*tl.x/max(length(T),1e-9)+B*tl.y/max(length(B),1e-9))*uTk);' };
const LEAF_VS = `#include <common>
#if NUM_DIR_LIGHT_SHADOWS > 0
#include <packing>
struct DirectionalLightShadow{float shadowIntensity;float shadowBias;float shadowNormalBias;float shadowRadius;vec2 shadowMapSize;};uniform mat4 directionalShadowMatrix[NUM_DIR_LIGHT_SHADOWS];uniform DirectionalLightShadow directionalLightShadows[NUM_DIR_LIGHT_SHADOWS];uniform sampler2D directionalShadowMap[NUM_DIR_LIGHT_SHADOWS];
float sunAt(vec3 w){vec4 c=directionalShadowMatrix[0]*vec4(w,1.);vec3 q=c.xyz/c.w;vec2 e=2.2/directionalLightShadows[0].shadowMapSize;float s=0.;if(q.x<.01||q.x>.99||q.y<.01||q.y>.99||q.z>1.)s=5.;else for(int i=0;i<5;i++){vec2 o=i==0?vec2(0.):vec2(i<3?-1.:1.,(i==1||i==3)?-1.:1.);s+=step(q.z,unpackRGBAToDepth(textureLod(directionalShadowMap[0],q.xy+o*e,0.)));}return s*.2;}
#endif
uniform sampler2D uSunMap,uCld;uniform vec4 uSunO;uniform vec2 uLitW;uniform float uTime,uLod,uLitS;varying vec2 vMapUv,vLit;varying vec3 vW,vN,vC,vHin,vHex,vViewPosition;varying float vMir;${AIR_GL}
#ifdef CARD
attribute vec4 kd;
#endif
#ifdef TURF
attribute vec4 to,tc;
#endif
#ifdef TREE
attribute vec3 color;
#endif
void main(){vec3 w,q;vMapUv=uv;vMir=1.;
#ifdef TURF
  q=to.xyz;float s=to.w*smoothstep(84.,60.,distance(q,cameraPosition)),c=cos(tc.w),n=sin(tc.w);w=vec3(position.x*c-position.z*n,position.y,position.x*n+position.z*c)*s;w.xz+=position.y*position.y*s*(vec2(.12,.05)*sin(uTime*1.9+q.x*.35+q.z*.22)+vec2(.05,.07)*sin(uTime*4.3+q.x*1.7));w+=q;vC=tc.rgb;vN=vec3(0.,1.,0.);
#else
  q=instanceMatrix[3].xyz;float away=distance(q,cameraPosition)*(.94+.12*fract(q.x*.37+q.z*.71));vC=instanceColor;
#endif
#ifdef CARD
  vec3 to=cameraPosition-q,F=normalize(vec3(to.x,0.,to.z)),R=vec3(F.z,0.,-F.x);vN=normalize(F+vec3(0.,clamp(to.y/max(length(to.xz),1.),-.7,.9)*.45,0.));vMapUv=(vec2(mod(kd.z,8.),floor(kd.z/8.))+clamp(uv,.012,.988))/vec2(8.,2.);vMir=sign(kd.x);
  w=q+(R*position.x*kd.x+cross(vN,R)*position.y*kd.y)*vec3(instanceMatrix[0].x,instanceMatrix[1].y,instanceMatrix[0].x)-vec3(0.,.2,0.);if(kd.w>.5&&away<=uLod)w=q;
#endif
#ifdef TREE
  vec3 p=position;float h=p.y*p.y*.00042,f=uv.x<2.?length(p.xz)*.010:0.;p.x+=h*(1.+.9*sin(uTime*.9+q.x*.05+q.z*.03))+f*sin(uTime*2.7+p.y*1.7+q.x);p.y+=f*sin(uTime*3.3+p.x*2.1+p.z*1.3+q.z);if(away>uLod)p=vec3(0.);w=(instanceMatrix*vec4(p,1.)).xyz;vN=normalize(mat3(instanceMatrix)*normal);vC*=color;
#endif
  vW=w;vLit=textureLod(uSunMap,(q.xz-uSunO.xy)*uSunO.z,0.).ba;vLit.x*=mix(1.,smoothstep(.34,.60,textureLod(uCld,(q.xz+uLitW)/6100.,0.).r),uLitS);vHin=through(vec3(0.),w);vHex=through(vec3(1.),w)-vHin;
#ifdef CARD
  vLit.x*=.84; // a crown shades itself, which the card cannot
#endif
  vec4 mv=viewMatrix*vec4(w,1.);vViewPosition=-mv.xyz;gl_Position=projectionMatrix*mv;
#if !defined(CARD)&&NUM_DIR_LIGHT_SHADOWS>0
  float far=length(mv.xyz);if(far<66.)vLit.x*=mix(.34+.66*sunAt(w+uSunD*.35),1.,smoothstep(54.,66.,far));
#endif
}`;
const LEAF_FS = `#include <common>
#include <packing>
varying vec3 vViewPosition;
#include <lights_pars_begin>
uniform sampler2D uLeaf,uTilt,uBark,uCn;uniform vec3 uTint,uAmb,uSunD,uSunL;uniform float uMono,uTk,uThru,uCut,uSnow,uWet;varying vec2 vMapUv,vLit;varying vec3 vW,vN,vC,vHin,vHex;varying float vMir;
void main(){vec3 a,normal=normalize(vN);float th=uThru;
#ifdef CARD
  vec4 lc=texture2D(uLeaf,vMapUv);vec2 lx=dFdx(vMapUv)*2048.,ly=dFdy(vMapUv)*2048.;lc.a*=1.+.22*max(0.,.5*log2(max(max(dot(lx,lx),dot(ly,ly)),1e-6)));vec3 cn=normal,cr=normalize(cross(vec3(0.,1.,0.),cn)),ct=texture2D(uCn,vMapUv).xyz*2.-1.;if(lc.a<uCut)discard;a=lc.rgb;normal=normalize(cr*ct.x*vMir+cross(cn,cr)*ct.y+cn*ct.z);
#else
  if(vMapUv.x>2.){a=texture2D(uBark,vMapUv).rgb;th=0.;}else{vec4 lc=texture2D(uLeaf,vMapUv);vec3 P=vW;${LEAF_GL.cover}${LEAF_GL.tilt}if(lc.a<uCut)discard;a=lc.rgb*uTint;}
#endif
  a*=vC;a=mix(a,vec3(.72,.77,.83),smoothstep(uSnow-10.,uSnow+130.,vW.y)*smoothstep(-.2,.7,normal.y)*.62);a*=${(1/2.24).toFixed(4)}*(1.-.25*uWet);
  float d=length(vViewPosition),k=dot(normal,uSunD),vis=vLit.x;
  vec3 V=(cameraPosition-vW)/d,H=normalize(V+uSunD),c=a*(uSunL*max(k,0.)*vis+uAmb*(.62+.38*normal.y)*(.25+.75*vLit.y)+uSunL*uSunD.y*.05*vec3(.9,1.,.7));
  c+=a*vec3(1.25,1.12,.42)*uSunL*clamp(.18-k,0.,1.)*th*vis+uSunL*vis*max(k,0.)*.030*pow(max(dot(normal,H),0.),18.)*step(.01,th); // through the leaf from behind, and its waxy shine
#if NUM_SPOT_LIGHTS > 0
  IncidentLight dl;getSpotLightInfo(spotLights[0],-vViewPosition,dl);float kl=dot(normalize((viewMatrix*vec4(normal,0.)).xyz),dl.direction);c+=a*2.2*dl.color*(max(kl,0.)+.35*th)*RECIPROCAL_PI;
#endif
  gl_FragColor=vec4(c*vHex+vHin,1.);}`;
function plantMat(way, own) { const m = new THREE.ShaderMaterial({ lights: true, side: THREE.DoubleSide, defines: { [way]: 1 }, uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), ...U, uLeaf: { value: null }, uTilt: { value: null }, uBark: { value: null }, uCn: { value: null }, uTint: { value: new THREE.Color(1, 1, 1) }, uMono: { value: 0 }, uTk: { value: .75 }, uThru: { value: .62 }, uCut: { value: .4 }, ...own }, vertexShader: LEAF_VS, fragmentShader: LEAF_FS }); m.color = m.uniforms.uTint.value; return m; }
function leafMat(k, bark, { mono = 0, cut = .40, tk = .75, thru = .62 } = {}) { const L = LEAF[k], own = { uLeaf: { value: L.map }, uBark: { value: bark }, uTilt: { value: L.tilt }, uMono: { value: mono }, uTk: { value: tk }, uThru: { value: thru }, uCut: { value: cut } }, m = plantMat('TREE', own);
  const d = m.userData.shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', 'if(vMapUv.x>2.)diffuseColor.a=1.;else diffuseColor*=texture2D(map,vMapUv);'); }; m.userData.own = own; m.map = L.map; m.alphaTest = cut; return m; }
/* each kind of tree is photographed once, its colours into one picture and the way its leaves face into another. Far away a flat card that turns to the eye
   stands in for it, and still has a sunny and a shady side. A tree changes into its card by itself, at its own distance, so no clump is seen to change at once. */
const cardRT = [1, 0].map(c => new THREE.WebGLRenderTarget(CARD.w*CARD.nx, CARD.h*CARD.ny, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false, colorSpace: c ? THREE.SRGBColorSpace : THREE.NoColorSpace })), cardShot = new THREE.WebGLRenderTarget(CARD.w*2, CARD.h*2, { type: THREE.HalfFloatType });
const photoM = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexColors: true, uniforms: { map: { value: null }, uTilt: { value: null }, uBark: { value: null }, uMono: { value: 0 }, uTk: { value: 1 }, uPale: { value: 1 }, way: { value: 0 }, cut: { value: .4 } }, vertexShader: 'varying vec2 vMapUv;varying vec3 c,n,P;void main(){vMapUv=uv;c=color;n=normal;P=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec2 vMapUv;varying vec3 c,n,P;uniform sampler2D map,uTilt,uBark;uniform float uMono,uTk,uPale,way,cut;void main(){vec3 normal=normalize(n),q;if(vMapUv.x>2.)q=min(texture2D(uBark,vMapUv).rgb*uPale,1.);else{vec4 lc=texture2D(map,vMapUv);${LEAF_GL.cover}if(lc.a<cut)discard;q=lc.rgb*c;${LEAF_GL.tilt}}gl_FragColor=vec4(way<.5?q:normal*.5+.5,1.);}` });
const fitM = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: cardShot.texture }, back: { value: new THREE.Color() } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec3 back;void main(){vec2 e=vec2(.25/${CARD.w}.,.25/${CARD.h}.);vec4 s=vec4(back*.004,.004);for(int i=0;i<4;i++){vec4 v=texture2D(t,u+e*vec2(i<2?-1.:1.,i==0||i==2?-1.:1.));s+=vec4(v.rgb*v.a,v.a);}gl_FragColor=vec4(s.rgb/s.a,(s.a-.004)*.25);}` });
function makeCard(t) { const w = t.wood.clone(), n = w.attributes.position.count, u = w.attributes.uv; for (let i = 0; i < n; i++) u.setX(i, u.getX(i) + 4); w.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n*3).fill(1), 3)); t.all = mergeGeometries([t.leaf, w]); KEEP.add(t.all);
  const own = t.leafMat.userData.own, s = new THREE.Scene(), c = new THREE.OrthographicCamera(-t.w, t.w, t.H+.3, -.2, -30, 30), o = t.slot = CARD.n++, q = new THREE.Mesh(t.all, photoM), f = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fitM); q.frustumCulled = f.frustumCulled = false; s.add(q); for (const k of ['uTilt', 'uBark', 'uMono', 'uTk']) photoM.uniforms[k].value = own[k].value; photoM.uniforms.map.value = t.leafMat.map; photoM.uniforms.uPale.value = t.sum ? 1.3 : 1; /* the season's tint of the leaves falls on the card's trunk too */ photoM.uniforms.cut.value = t.leafMat.alphaTest;
  const cc = renderer.getClearColor(new THREE.Color()), ca = renderer.getClearAlpha(); for (const way of [0, 1]) { photoM.uniforms.way.value = way; renderer.setClearColor(0, 0); renderer.setRenderTarget(cardShot); renderer.clear(); renderer.render(s, c); if (way) fitM.uniforms.back.value.setRGB(.5, .7, .8); else fitM.uniforms.back.value.copy(t.mean || LEAF[t.lk].mean).multiplyScalar(.7);
    const r = cardRT[way]; r.viewport.set(o%CARD.nx*CARD.w, (o/CARD.nx|0)*CARD.h, CARD.w, CARD.h); r.scissor.copy(r.viewport); r.scissorTest = true; renderer.setRenderTarget(r); renderer.render(f, c); } renderer.setRenderTarget(null); renderer.setClearColor(cc, ca); trees.push(t); return t; }
const cardM = plantMat('CARD', { uLeaf: { value: cardRT[0].texture }, uCn: { value: cardRT[1].texture }, uThru: { value: .45 }, uCut: { value: .36 } }); // kd: half width, height, place in the picture, 1 if a full tree stands here too. Negative width: mirrored
const cardG = (() => { const g = new THREE.PlaneGeometry(2, 1); g.translate(0, .5, 0); g.boundingSphere = new THREE.Sphere(V(0, 8, 0), 12); KEEP.add(g); return g; })();
function cardField(list, cell = 1500) { const cells = new Map(); for (const o of list) { const k = Math.floor(o.x/cell) + '_' + Math.floor(o.z/cell); (cells.get(k) || cells.set(k, []).get(k)).push(o); }
  for (const l of cells.values()) { const g = new THREE.BufferGeometry(), kd = new Float32Array(l.length*4), im = new THREE.InstancedMesh(g, cardM, l.length); g.setIndex(cardG.index); for (const k in cardG.attributes) g.setAttribute(k, cardG.attributes[k]); g.boundingSphere = cardG.boundingSphere; l.forEach((o, i) => { im.setMatrixAt(i, _m.compose(V(o.x, o.y, o.z), _q.identity(), V(o.s, o.s*(o.sy||1), o.s))); im.setColorAt(i, _c.copy(o.c).multiply(o.t.leafMat.color)); kd.set([o.t.w*(o.ry > 3.14 ? 1 : -1), o.t.H+.5, o.t.slot, o.near ? 1 : 0], i*4); }); g.setAttribute('kd', new THREE.InstancedBufferAttribute(kd, 4)); im.computeBoundingSphere(); im.userData.big = .7; world.add(im); } }
const _c = new THREE.Color();
/* gathers the four sided or finer patches of a crown */
const crownBag = () => { const P = [], N = [], T = [], C = [], I = []; return { P, N, T, C, I, geo() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); return g; } }; };
const limb = (a, b, r0, r1, seg = 5) => { const d = b.clone().sub(a), l = d.length(), g = new THREE.CylinderGeometry(r1, r0, l, seg, 1, true); g.translate(0, l/2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return g; };
/* a deodar: whorls of boughs, each a sheet folded down along its middle, its tip hanging */
function deodar(H, wide, mat) { const wood = new THREE.CylinderGeometry(.03, .017*H+.05, H, 8, 1, true), b = crownBag(); wood.translate(0, H/2, 0);
  const sheet = (y, a, l, rise, dr, f) => { const ca = Math.cos(a), sa = Math.sin(a), o = b.P.length/3, hw = l*.50*rr(.85, 1.1), fold = rr(.35, .65); for (let i = 0; i < 3; i++) for (let j = -1; j < 2; j++) { const u = i/2, r = u*l, q = j*hw, x = ca*.62+(-sa)*j*.5, z = sa*.62+ca*j*.5, n = V(x, .72, z).normalize(), sh = (.26+.86*u)*(.66+.42*(1-f))*(j ? 1.04 : .92); b.P.push(ca*r-sa*q*.9, y+rise*r-dr*u*u*l-Math.abs(j)*hw*fold*(.35+.65*u), sa*r+ca*q*.9); b.N.push(n.x, n.y, n.z); b.T.push(u, (j+1)/2); b.C.push(sh, sh, sh); }
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const v = o+i*3+j; b.I.push(v, v+1, v+4, v, v+4, v+3); } };
  for (let y = H*rr(.08, .13), w = 0; y < H*.975; w++) { const f = 1-y/H, L = (.34+wide*Math.pow(f, .80)*(f > .84 ? .72 : 1))*rr(.80, 1.12), n = f > .5 ? 7 : f > .16 ? 6 : 4; for (let k = 0; k < n; k++) sheet(y+rr(-.14, .14), k/n*6.283+w*.62+rr(-.28, .28), L*rr(.60, 1.16), rr(-.02, .26)+(1-f)*.22, rr(.16, .42), f); y += .27+.52*f*rr(.7, 1.15); }
  for (let k = 0; k < 4; k++) sheet(H*.955, k*1.6, H*.055, 1.1, .1, 0);
  return makeCard({ k: 'deodar', lk: 'needle', H, w: wide*1.05+.4, wood, leaf: b.geo(), leafMat: mat }); }
/* a leafy tree: limbs that carry a handful of round heads, and sprigs over every head, looking outwards and up */
function leafy(k, lk, { rx, ry, cb, n, q, nl = 9, tr = .2, up = .85, out = .5, fill = .55, hd = 1, vs = 1, lw = 1, sum, aut }, mat) { const cy = cb+ry, sk = [rr(-.16, .16), rr(-.16, .16)], W_ = [limb(V(0, -.3, 0), V(rr(-.1, .1), cb*.9, rr(-.1, .1)), tr, tr*.72, 8), limb(V(0, cb*.88, 0), V(rr(-.2, .2)*rx*.4, cy+ry*.55, rr(-.2, .2)*rx*.4), tr*.72, tr*.12, 6)], b = crownBag(), L = [];
  for (let i = 0; i < nl; i++) { const a = i*2.39996+rr(-.35, .35), h = (i+.5)/nl*1.9-.95+rr(-.14, .14), w = Math.sqrt(Math.max(.10, 1-h*h))*(i === nl-1 ? .12 : rr(.50, .82))*lw, r = rr(.27, .47)*(1.10-.25*h)*hd, c = V((Math.cos(a)*w+sk[0]*(h+1))*rx, cy+h*ry*.78, (Math.sin(a)*w+sk[1]*(h+1))*rx); L.push([c, r]); W_.push(limb(V(0, Math.max(cb*.7, c.y-(.5+.9*w)*Math.min(ry, rx*1.6)*.75), 0), c, tr*.34, tr*.07)); }
  for (let i = 0; i < n; i++) { const [c, r] = L[i%nl], v = 1-2*((Math.floor(i/nl)+.5)/Math.ceil(n/nl)), a = i*2.39996*1.7+rr(-.3, .3), s = Math.sqrt(1-v*v), o = V(Math.cos(a)*s, v, Math.sin(a)*s), d = r*rr(fill, 1.0), R = Math.min(ry, rx*1.35), p = V(c.x+o.x*d*rx, c.y+o.y*d*R*.92*vs, c.z+o.z*d*rx), C = V(p.x/rx, (p.y-cy)/ry, p.z/rx), e = Math.min(1.1, C.length()), g = C.clone().normalize();
    const N = o.clone().multiplyScalar(.62).addScaledVector(g, .55).add(V(0, .30, 0)).normalize(), y = V(rr(-.45, .45), up, rr(-.45, .45)).addScaledVector(o, out).normalize(), z = N.clone().add(V(rr(-.5, .5), rr(-.3, .3), rr(-.5, .5))).addScaledVector(y, 0); z.addScaledVector(y, -z.dot(y)).normalize(); const x = y.clone().cross(z), hw = q*rr(.78, 1.18)*.5, f0 = rnd() < .5 ? 1 : -1, sh = clamp((.42+.62*Math.pow(e, 1.5))*(.82+.30*(o.y*.5+.5))*(.84+.26*(g.y*.5+.5)), .28, 1.25)*rr(.88, 1.14), m = b.P.length/3;
    for (const [i_, j] of [[-1,-1],[1,-1],[1,1],[-1,1]]) { b.P.push(p.x+(x.x*i_+y.x*j)*hw, p.y+(x.y*i_+y.y*j)*hw, p.z+(x.z*i_+y.z*j)*hw); const nn = N.clone().addScaledVector(x, i_*.28).addScaledVector(y, j*.22).normalize(), t = sh*(1+.14*j); b.N.push(nn.x, nn.y, nn.z); b.T.push((i_*f0+1)/2, (j+1)/2); b.C.push(t, t, t); } b.I.push(m, m+1, m+2, m, m+2, m+3); }
  if (sum) mat.color.set(sum); return makeCard({ k, lk, H: cy+ry+q*.35, w: rx+q*.55, wood: mergeGeometries(W_), leaf: b.geo(), leafMat: mat, sum, aut }); }
const grove = (async () => { await Promise.all(['needle', 'oval', 'hand', 'lance', 'apple', 'euca', 'tuft', 'frond'].map(sprigPic)); reseed(61);
  const fir = leafMat('needle', barkT, { cut: .36, tk: .55, thru: .25 }); deodar(15, 3.3, fir); deodar(18.5, 3.5, fir); deodar(12, 2.7, fir);
  const oak = leafMat('oval', greyBark); leafy('broad', 'oval', { rx: 3.9, ry: 3.5, cb: 1.5, n: 190, q: 1.6, nl: 12 }, oak); leafy('broad', 'oval', { rx: 3.0, ry: 4.4, cb: 1.7, n: 200, q: 1.5, nl: 14 }, oak);
  leafy('chinar', 'hand', { rx: 5.6, ry: 5.2, cb: 2.2, n: 270, q: 2.1, nl: 15, lw: .86, tr: .46, sum: '#8d9a58', aut: '#c8703a' }, leafMat('hand', flakeBark)); leafy('chinar', 'hand', { rx: 4.4, ry: 4.6, cb: 1.9, n: 210, q: 2.0, nl: 14, tr: .36, sum: '#99a560', aut: '#d8954a' }, leafMat('hand', flakeBark));
  leafy('poplar', 'oval', { rx: 1.05, ry: 7.4, cb: 1.2, n: 250, q: 1.2, nl: 25, tr: .17, up: 1.6, out: .42, vs: 1.7, hd: 1.55, lw: .42, sum: '#8c9e52', aut: '#f2bd3c' }, leafMat('oval', whiteBark, { mono: 3.4 }));
  leafy('burans', 'lance', { rx: 2.8, ry: 2.4, cb: 1.0, n: 150, q: 1.45, nl: 11, tr: .17 }, leafMat('lance', greyBark, { thru: .35 })); leafy('apple', 'apple', { rx: 2.2, ry: 1.7, cb: .8, n: 135, q: 1.15, nl: 11, tr: .14 }, leafMat('apple', greyBark));
  leafy('euca', 'euca', { rx: 2.9, ry: 5.0, cb: 7.4, n: 96, q: 1.8, nl: 13, tr: .25, fill: .3, hd: .72 }, leafMat('euca', whiteBark)); palms(); turfM.uniforms.uLeaf.value = LEAF.tuft.map; turfM.uniforms.uTilt.value = LEAF.tuft.tilt; })();
grove.catch(e => console.warn('trees', e));
function palms() { reseed(77);
  // coconut palm
  const mat = leafMat('frond', whiteBark, { tk: .5, cut: .34 });
  for (const [H, ln] of [[9, 1.5], [11.5, -2]]) { const cu = new THREE.CatmullRomCurve3([V(0, -.3, 0), V(ln*.12, H*.35, 0), V(ln*.45, H*.7, 0), V(ln, H, 0)]), wood = new THREE.TubeGeometry(cu, 10, .17, 6), P = [], N = [], T = [], C = [], I = [];
    for (let i = 0; i < 17; i++) { const a = i*2.4, up = rr(-.1, .85), L = rr(3.0, 3.9), ca = Math.cos(a), sa = Math.sin(a); for (let j = 0; j <= 4; j++) { const u = j/4, r = L*u*(1-.10*u), y = H + up*L*u*.75 - 2.3*u*u*(1.15-up*.3), b = P.length/3; for (const s of [-1, 0, 1]) { P.push(ln+ca*r-sa*s*.95, y-(s ? .30 : 0), sa*r+ca*s*.95); const e = V(ca*.35-sa*s*.5, .85, sa*.35+ca*s*.5).normalize(); N.push(e.x, e.y, e.z); T.push(u, (s+1)/2); const c = .72+.45*u; C.push(c, c, c); } if (j) for (const e of [0, 1]) I.push(b-3+e, b-2+e, b+e, b+e, b-2+e, b+1+e); } }
    const leaf = new THREE.BufferGeometry(); leaf.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); leaf.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); leaf.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); leaf.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); leaf.setIndex(I);
    makeCard({ k: 'palm', H: H+1.8, w: 4.6, wood, leaf, leafMat: mat, lk: 'frond' }); } }
const teaG = (() => { const g = new THREE.SphereGeometry(.78, 8, 4, 0, 6.283, 0, 1.5); g.scale(1, .78, .86); const p = g.attributes.position, c = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setY(i, Math.min(y, .50) + .05*n2(p.getX(i)*4, p.getZ(i)*4)); const k = .35+1.0*clamp(y/.5, 0, 1); c.push(k, k, k); } g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.computeVertexNormals(); KEEP.add(g); return g; })();
const teaM = std_({ map: cv(128, 128, g => { g.fillStyle = '#26401a'; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 900; i++) { g.fillStyle = `hsl(${rr(76, 104)} ${rr(38, 56)}% ${rr(16, 42)}%)`; g.beginPath(); g.ellipse(rnd()*128, rnd()*128, rr(2, 5), rr(1.2, 2.4), rnd()*3.1, 0, 7); g.fill(); } }), roughness: .8, vertexColors: true });
teaM.onBeforeCompile = s => swapAt(s, 'away>uLod*.76');
function std_(o) { return new THREE.MeshStandardMaterial(o); }
for (const g of [grassG, rockG, pebbleG]) KEEP.add(g);

/* a meadow that travels with the taxi: tufts are sown ahead of it, a few in every picture, and taken up behind it */
const TURF = { per: LEAN ? 34 : 110, back: 24, fore: 86, lo: 0, on: false, free: null, bare: false }; TURF.n = TURF.per*(TURF.back + TURF.fore);
const turfM = plantMat('TURF', { uThru: { value: .5 }, uCut: { value: .34 }, uTk: { value: .6 }, uTint: { value: new THREE.Color(2.1, 2.1, 2.1) } });
const turf = (() => { const g = new THREE.InstancedBufferGeometry(); g.setIndex(grassG.index); for (const k in grassG.attributes) g.setAttribute(k, grassG.attributes[k]); g.setAttribute('to', new THREE.InstancedBufferAttribute(new Float32Array(TURF.n*4), 4).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('tc', new THREE.InstancedBufferAttribute(new Float32Array(TURF.n*4), 4).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = TURF.n; KEEP.add(g); const o = new THREE.Mesh(g, turfM); o.frustumCulled = false; o.receiveShadow = true; o.visible = false; scene.add(o); return o; })();
const _tq = {}, h01 = (k, a) => { let h = Math.imul(k ^ (a*0x9E3779B1), 0x85EBCA6B); h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35); return ((h ^ (h >>> 16)) >>> 0)/4294967296; };
/* how much of the ground is grass, told by its colour: rock is grey, soil brown, grass has little blue */
const grassy = c => clamp((c.g-c.b)/Math.max(c.g, .001)*2.3 - .55, 0, 1);
function sow(k) { const P = turf.geometry.attributes.to.array, K = turf.geometry.attributes.tc.array, o = (k % TURF.n)*4, s = (k + h01(k, 1))/TURF.per; P[o+3] = 0; if (s < 3 || s > road.len-3) return; const sd = h01(k, 2) < .5 ? 1 : -1, h = h01(k, 3), d = 4.75 + 17*Math.pow(h, 1.45), p = at(s, sd*d, _tq); if (road.br[p.i] || inTun(p.i) || (M.sh && sd > 0 && d < 8.6)) return;
  const x = p.x, z = p.z, c = tintAt(x, z, 1, _c), y = terrainH(x, z), rd = RI.d; if (rd < 4.7 || y < 1.2) return; const sl = Math.hypot(terrainH(x+.9, z)-y, terrainH(x, z+.9)-y)/.9; if (sl > 1.5) return; const n = n2(x/6.1, z/6.1)*.6 + n2(x/2.3+7, z/2.3)*.4, g = Math.max(grassy(c), TURF.bare ? 0 : .80)*sm(1.55, 1.0, sl); if (n*.5+.5 < 1.02-g*(wx.snowing ? .30 : .92) + sm(6.0, 4.8, rd)*.20 || !TURF.free(x, z, .3)) return;
  const v = h01(k, 4), l = .92+.62*h01(k, 5); let R = c.r, G = c.g, B = c.b; if (!TURF.bare && G < R*1.02 + .01 && grassy(c) < .3) { const e = (R+G+B)*.40; R = e*.98; G = e; B = e*.42; } if (v > .72) { const e = (R+G+B)/2.3; R += (e*1.22-R)*.6; G += (e*.98-G)*.6; B += (e*.42-B)*.6; }
  { const e = R*.3+G*.6+B*.1, w = .42; R += (e*1.04-R)*w; G += (e-G)*w; B += (e*.62-B)*w; }
  P[o] = x; P[o+1] = y-.035; P[o+2] = z; P[o+3] = (.20+.26*h01(k, 6))*(rd > 6.6 ? 1.25 : .55+.35*(rd-4.7))*(1+.45*n); K[o] = R*l; K[o+1] = G*l; K[o+2] = B*l; K[o+3] = v*6.28; }
function turfStep(s, all) { if (!TURF.on) return; const lo = Math.max(0, Math.floor((s - TURF.back)*TURF.per)), A = turf.geometry.attributes, n = TURF.n; if (all || Math.abs(lo - TURF.lo) > n) { for (let k = lo; k < lo+n; k++) sow(k); TURF.lo = lo; for (const a of [A.to, A.tc]) { a.clearUpdateRanges(); a.needsUpdate = true; } return; }
  if (lo === TURF.lo) return; let m = Math.min(Math.abs(lo - TURF.lo), Math.max(70, Math.abs(lo - TURF.lo)/12|0)), a, b; if (lo > TURF.lo) { a = TURF.lo+n; b = a+m; TURF.lo += m; } else { b = TURF.lo; a = b-m; TURF.lo = a; } for (let k = a; k < b; k++) sow(k);
  const i = a%n, j = (b-1)%n; for (const q of [A.to, A.tc]) { q.clearUpdateRanges(); if (j >= i) q.addUpdateRange(i*4, (j-i+1)*4); else { q.addUpdateRange(i*4, (n-i)*4); q.addUpdateRange(0, (j+1)*4); } q.needsUpdate = true; } }
const _dry = new THREE.Color(.42, .33, .14);
async function plant(def, blockers, pg = () => 0) {
  const G = REG[def.reg || 0], sh = M.sh, kinds = [], fall = wx === W.autumn || wx === W.evening; let tot = 0; for (const [k, w] of G.trees) { if (wx.snowing && (k === 'apple' || k === 'burans')) continue; const v = trees.filter(t => t.k === k); tot += w; kinds.push({ v, w }); for (const t of v) if (t.sum) t.leafMat.color.set(fall ? t.aut : t.sum); }
  const choose_ = (x, z) => { let u = clamp(.5 + .55*n2(x/60+3, z/60) + (rnd()-.5)*.5, 0, .999)*tot; for (const q of kinds) { if (u < q.w) return pick(q.v); u -= q.w; } return kinds[0].v[0]; };
  reseed(def.seed + 40); const [x0, x1, z0, z1] = road.box, near = new Map(), far = new Map(), ro = [], gr = [], st = 6.8, tl = def.snow + 40, put_ = (m, t, o) => (m.get(t) || m.set(t, []).get(t)).push(o);
  const free = (x, z, r) => !blockers.some(b => (b.x-x)**2 + (b.z-z)**2 < (b.r+r)**2);
  let t0 = performance.now(); for (let x = x0+6; x < x1-6; x += st) { if (performance.now() - t0 > 90) { await pg((x-x0)/(x1-x0)); t0 = performance.now(); }
    for (let z = z0+6; z < z1-6; z += st) { const X = x + rr(-3, 3), Z = z + rr(-3, 3), f = n2(X/95+9, Z/95) + .35*n2(X/30, Z/30) + (def.wood || 0); const u = rnd(); if (f < -.22 || u > .80) continue;
    // woods fill the hollows and leave the ribs and cliffs bare
    const y = terrainH(X, Z), d = Math.min(RI.d, 99); if (f*.6 + woodAt(X, Z)*1.1 - .28 < .02) continue; if (d < 9+sh || y > tl + rr(-90, 30) || y < 5) continue; const e = 3, sl = Math.hypot(terrainH(X+e, Z)-y, terrainH(X, Z+e)-y)/e; if (sl > 1.42 || !free(X, Z, 3)) continue;
    const o = { x: X, y: y-.3, z: Z, ry: rnd()*6.28, s: rr(.62, 1.22) * (d < 14 ? .85 : d > 45 ? 1.3 : 1) }; put_(d < 20 ? near : far, choose_(X, Z), o); } }
  // a loose row of trees right on the valley edge
  const bare = (def.wood || 0) < -.3; for (let s = 20; s < road.len-10; s += rr(14, 52)*(bare ? 4 : 1)) { const p = at(s), sd = p.up > 0 ? -1 : 1; if (road.HP[p.i] || road.br[p.i] || inTun(p.i) || Math.abs(p.up) < .35) continue; const d = sd*(rr(8.5, 12)+sh), X = p.x - Math.sin(p.a)*d, Z = p.z + Math.cos(p.a)*d, y = terrainH(X, Z); if (RI.d < 7.5+sh || y > tl || !free(X, Z, 3)) continue; put_(near, choose_(X, Z), { x: X, y: y-.4, z: Z, ry: rnd()*6.28, s: rr(.5, 1.1) }); }
  const wide = new Map(); { const X = road.X, Z = road.Z, C = 96, reach_ = LEAN ? 620 : 1250, ax = x0-reach_, az = z0-reach_, W_ = Math.ceil((x1-x0+2*reach_)/C), H_ = Math.ceil((z1-z0+2*reach_)/C); let t1 = performance.now();
    for (let j = 0; j < H_; j++) for (let i = 0; i < W_; i++) { if (performance.now() - t1 > 60) { await pg(1); t1 = performance.now(); } const cx = ax+(i+.5)*C, cz = az+(j+.5)*C; let b = 1e12, bk = 0; for (let k = 0; k < road.N; k += 24) { const e = (X[k]-cx)**2 + (Z[k]-cz)**2; if (e < b) { b = e; bk = k; } } b = Math.sqrt(b); if (b > reach_) continue; const m = Math.round((LEAN ? 90 : 170)*(1-.80*b/reach_)*clamp(woodAt(cx, cz)*1.4+.25, .25, 1)); // the thinner the farther
      const ey = road.Y[bk]+4, ex = X[bk], ez = Z[bk]; for (let k = 0; k < m; k++) { const x = cx+(rnd()-.5)*C, z = cz+(rnd()-.5)*C; if (x > x0+6 && x < x1-6 && z > z0+6 && z < z1-6) continue; const w = woodAt(x, z); if (w*1.15 + n2(x/41, z/41)*.30 + n2(x/13+5, z/13)*.12 < .40) continue; const y = country(x, z); if (y > tl+rr(-110, 40)) continue; let hid = 0; for (let q = 1; q < 5; q++) if (country(ex+(x-ex)*q/5, ez+(z-ez)*q/5) > ey+(y+14-ey)*q/5+8) hid++; if (hid > 1) continue; put_(wide, choose_(x, z), { x, y: y-.4, z, ry: rnd()*6.28, s: rr(.8, 1.35)*(1+.35*b/reach_) }); } } }
  const hue = (o, t) => { const a = rr(-.16, .16), b = rr(-.10, .10); o.c = new THREE.Color(1+a+b, 1+a, 1+a-b*.6); if (fall && !t.sum && t.k === 'broad' && rnd() < .45) o.c.multiply(_c.setRGB(rr(1.5, 2.3), rr(.95, 1.15), .6)); };
  const cards = []; for (const m of [near, far, wide]) for (const [t, l] of m) for (const o of l) { o.t = t; o.near = m === near; hue(o, t); cards.push(o); } cardField(cards);
  for (const [t, l] of near) scatter(t.all, t.leafMat, l, { cell: 80, cast: true, recv: true, color: true, lod: 86 });
  // grass in patches along the road, and stones: most of them small, a few as big as the taxi, where they would not roll away
  const seat = (X, Z) => { const y = terrainH(X, Z), d = RI.d; seat.sl = Math.hypot(terrainH(X+1.2, Z)-y, terrainH(X, Z+1.2)-y)/1.2; seat.d = d; return y; }, lean = LEAN ? 2.2 : 1;
  TURF.free = free; TURF.bare = bare; TURF.on = turf.visible = true; TURF.lo = -1e9;
  for (let s = 6; s < road.len; s += (bare ? .75 : 1.5)*lean) { const sd = rnd() < .5 ? 1 : -1, d = sd*(5.5 + 60*Math.pow(rnd(), 2.2)), p = at(s, d); if (road.br[p.i] || inTun(p.i) || (sh && d > 0 && d < 9)) continue; const y = seat(p.x, p.z), a = seat.d; if (a < 5.3 || seat.sl > .85 || !free(p.x, p.z, 1)) continue; const r = Math.min(.10*Math.pow(rnd()+.004, -.62), 2.4, .12+(a-5)*.20); ro.push({ x: p.x, y: y-r*.12, z: p.z, ry: rnd()*6.28, rx: rr(-.35, .35), rz: rr(-.3, .3), s: r, sy: rr(.62, 1) }); }
  rockM.color.copy(U.uS1.value).lerp(U.uS2.value, .72).multiplyScalar(GAIN*1.15);
  scatter(pebbleG, rockM, ro.filter(o => o.s < .42), { cell: 96, cast: false, recv: true }); scatter(rockG, rockM, ro.filter(o => o.s >= .42), { cast: true, recv: true });
  if (G.tea) { const l = []; for (let s = 10; s < road.len-10; s += 1.18) { const p = at(s); if (road.HP[p.i] || road.br[p.i] || inTun(p.i)) continue; for (const sd of [-1, 1]) { if (n2(s/70 + sd*9, def.seed%97) < -.12) continue; let py = null, run = []; const flush = () => { if (run.length > 2) l.push(...run); run = []; }; for (let k = 0; k < 9; k++) { const d = sd*(9.4 + sh + k*1.6), X = p.x - Math.sin(p.a)*d, Z = p.z + Math.cos(p.a)*d, y = terrainH(X, Z), ok = py == null || Math.abs(y-py) < 1.7; py = y; if (!ok || RI.d < 9.2+sh || y < 4 || !free(X, Z, 1)) { flush(); continue; } run.push({ x: X+rr(-.12, .12), y: y-.12, z: Z+rr(-.12, .12), ry: -p.a+rr(-.2, .2), s: rr(.82, 1.12) }); } flush(); } }
    scatter(teaG, teaM, l, { cell: 72, recv: true, lod: 96 }); }
}
