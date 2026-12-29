/* ------------------------------------------------ the car: shape function
   x forward, y up, z right. Side profile and plan are drawn as curves and
   the fenders, bonnet, cabin and boot are melted together like pressed steel. */
function curve(k) {
  const n = k.length, m = [], N = 1024, A = -2.7, B = 2.4, T = new Float32Array(N + 2);
  for (let i = 0; i < n; i++) { const a = k[Math.max(0, i-1)], b = k[Math.min(n-1, i+1)]; m[i] = (b[1]-a[1]) / (b[0]-a[0]); }
  for (let q = 0; q <= N + 1; q++) {
    const x = A + (B - A) * q / N; let i = 0; while (i < n - 2 && x > k[i+1][0]) i++;
    const h = k[i+1][0] - k[i][0], s = clamp((x - k[i][0]) / h, 0, 1), s2 = s*s, s3 = s2*s;
    T[q] = (2*s3-3*s2+1)*k[i][1] + (s3-2*s2+s)*h*m[i] + (3*s2-2*s3)*k[i+1][1] + (s3-s2)*h*m[i+1];
  }
  return x => { const f = clamp((x - A) / (B - A) * N, 0, N), i = f | 0; return T[i] + (T[i+1] - T[i]) * (f - i); };
}
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };
const hyp = (a, b) => Math.sqrt(a * a + b * b); // Math.hypot is many times slower, and this runs half a million times
const sstep = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

const hullW = curve([[-2.3,.50],[-2,.60],[-1.5,.70],[-1,.76],[-.3,.79],[.3,.78],[.8,.70],[1.2,.57],[1.6,.49],[1.95,.44]]);
const hullT = curve([[-2.3,.66],[-2.15,.775],[-1.95,.885],[-1.7,.972],[-1.4,1.03],[-1,1.05],[0,1.045],[.6,1.05],[.9,1.04],[1.3,1.012],[1.6,.968],[1.78,.915],[1.95,.81]]);
const fendT = curve([[-.6,.62],[-.2,.72],[.3,.83],[.8,.905],[1.2,.935],[1.6,.92],[1.8,.895],[1.95,.845]]);
const fendZ = curve([[-.6,.50],[-.2,.57],[.3,.615],[.8,.638],[1.3,.645],[1.95,.635]]);
const rearT = curve([[-2.3,.825],[-2.1,.90],[-1.8,.948],[-1.4,.95],[-1.1,.90],[-.8,.78],[-.5,.62]]);
const rearZ = curve([[-2.3,.615],[-1.8,.635],[-1.2,.64],[-.8,.61],[-.5,.55]]);
const roofT = curve([[-1.5,1.46],[-1.2,1.515],[-.9,1.558],[-.5,1.588],[-.2,1.592],[.1,1.57],[.35,1.525],[.6,1.46]]);
const AX = 1.232, WY = .325;

function body(x, y, z, recess = true) {
  z = Math.abs(z);
  // centre hull: bonnet, doors, boot
  const w0 = hullW(x), up = Math.max(0, y - .62), dn = Math.max(0, .62 - y);
  let h = smax(y - hullT(x) + .085 * (z / w0) * (z / w0), z - w0 + .36 * up * up + .55 * dn * dn, .17);
  h = smax(h, x - 1.865 + .32 * z * z + .55 * (y - .62) * (y - .62), .12);
  h = smax(h, -2.215 + .16 * z * z + .55 * up * up - x, .15);
  // front fenders, with the round lamp pod at the tip. Each part is left out where it is too far off to matter
  if (x > -.9) {
    const fz = Math.abs(z - fendZ(x)), fy = y - .73;
    let f = smax(y - fendT(x), fz - .188 + .25 * dn * dn, .25);
    f = smax(f, x - 1.915 + .9 * fz * fz + (fy > 0 ? .9 : .35) * fy * fy, .10);
    h = smin(h, smax(f, -.6 - x, .2), .075);
  }
  if (x > 1.35) h = smin(h, Math.max(hyp(y - .748, z - .635) - .112, Math.abs(x - 1.80) - .125), .045);
  // rear fenders
  if (x < -.1) {
    const rz = Math.abs(z - rearZ(x));
    let r = smax(y - rearT(x), rz - .186 + .25 * dn * dn, .19);
    r = smax(r, -2.235 + .7 * rz * rz + .5 * (y - .72) * (y - .72) - x, .09);
    h = smin(h, smax(r, x + .45, .2), .07);
  }
  // cabin
  if (y > .42) {
    const cy = y - 1.0;
    let c = smax(y - roofT(x) + .16 * z * z, z - .722 + (cy > 0 ? .20 * cy + .36 * cy * cy : -.12 * cy), .17);
    c = smax(c, (x - .70 + .93 * (y - 1.03) + .26 * z * z) * .73, .11);
    c = smax(c, (-1.50 + .92 * (y - 1.03) + .24 * z * z + .25 * cy * Math.abs(cy) - x) * .73, .17);
    h = smin(h, Math.max(c, .8 - y), .10);
  }
  // wheel arches with a rolled lip
  if (x > .5) { const a1 = hyp(x - AX, y - WY); h = smin(h, hyp(a1 - .405, z - .822) - .012, .035); h = smax(h, -Math.max(a1 - .392, .47 - z), .014); }
  else if (x < -.5) h = smax(h, -Math.max(smax(hyp(x + AX, y - WY) - .392, y - .575, .10), .47 - z), .014);
  h = smax(h, .285 - y, .05);
  // sunken grille opening
  if (recess && x > 1.5) h += .045 * (1 - sstep(-.012, .004, grille(y, z)));
  return h;
}
const grille = (y, z) => smax(smax(z - .515 + .34 * (y - .47), y - .705, .06), .475 - y, .06);
const surfX = (y, z, d = 1) => { let b = 2.4 * d; while (Math.abs(b) > .02 && body(b, y, z, false) > 0) b -= .02 * d; let a = b; b += .02 * d; for (let i = 0; i < 14; i++) { const m = (a + b) / 2; body(m, y, z, false) < 0 ? a = m : b = m; } return a; };
const surfZ = (x, y) => { let a = 0, b = 1.1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; body(x, y, m, false) < 0 ? a = m : b = m; } return a; };
const surfY = (x, z) => { let a = .7, b = 1.8; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; body(x, m, z, false) < 0 ? a = m : b = m; } return a; };

/* Surface nets: turn the shape function into a smooth mesh. Both sides of the car are alike, so the slow part is done for one */
function meshBody(h = .0175) {
  const x0 = -2.4, y0 = .2, nz2 = Math.ceil(.92 / h), nx = Math.ceil(4.5 / h), ny = Math.ceil(1.48 / h), nz = nz2 * 2 + 1, B = 4;
  const F = new Float32Array(nx * ny * nz), id = (i, j, k) => (i * ny + j) * nz + k;
  // one look is enough for a block of points that lies well clear of the surface
  for (let I = 0; I < nx; I += B) for (let J = 0; J < ny; J += B) for (let Q = 0; Q <= nz2; Q += B) {
    const v0 = body(x0 + (I + 1.5) * h, y0 + (J + 1.5) * h, (Q + 1.5) * h), clear = Math.abs(v0) > B * h * 1.9;
    for (let i = I; i < Math.min(nx, I + B); i++) for (let j = J; j < Math.min(ny, J + B); j++) for (let k = Q; k <= Math.min(nz2, Q + B - 1); k++) { const v = clear ? v0 : body(x0 + i * h, y0 + j * h, k * h); F[id(i, j, nz2 + k)] = v; F[id(i, j, nz2 - k)] = v; }
  }
  const map = new Int32Array(nx * ny * nz).fill(-1), pos = [], idx = [], twin = [], c = new Float32Array(8);
  for (let i = 0; i < nx-1; i++) for (let j = 0; j < ny-1; j++) for (let k = 0; k < nz-1; k++) {
    let neg = 0; for (let q = 0; q < 8; q++) { c[q] = F[id(i + (q&1), j + (q>>1&1), k + (q>>2))]; if (c[q] < 0) neg++; }
    if (!neg || neg === 8) continue;
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (let q = 0; q < 8; q++) for (let b = 0; b < 3; b++) { const r = q | 1 << b; if (r === q || c[q] < 0 === c[r] < 0) continue;
      const t = c[q] / (c[q] - c[r]); sx += (q&1) + (b===0?t:0); sy += (q>>1&1) + (b===1?t:0); sz += (q>>2) + (b===2?t:0); n++; }
    twin.push(k < nz2 ? -1 : map[id(i, j, 2 * nz2 - 1 - k)]); map[id(i, j, k)] = pos.length / 3;
    pos.push(x0 + (i + sx/n) * h, y0 + (j + sy/n) * h, (k - nz2 + sz/n) * h);
  }
  const quad = (a, b, c, d, f) => f ? idx.push(a, b, c, a, c, d) : idx.push(a, c, b, a, d, c);
  for (let i = 1; i < nx-1; i++) for (let j = 1; j < ny-1; j++) for (let k = 1; k < nz-1; k++) {
    const s = F[id(i,j,k)] < 0;
    if (s !== F[id(i+1,j,k)] < 0) quad(map[id(i,j-1,k-1)], map[id(i,j,k-1)], map[id(i,j,k)], map[id(i,j-1,k)], s);
    if (s !== F[id(i,j+1,k)] < 0) quad(map[id(i-1,j,k-1)], map[id(i-1,j,k)], map[id(i,j,k)], map[id(i,j,k-1)], s);
    if (s !== F[id(i,j,k+1)] < 0) quad(map[id(i-1,j-1,k)], map[id(i,j-1,k)], map[id(i,j,k)], map[id(i-1,j,k)], s);
  }
  const n = pos.length / 3, nor = new Float32Array(n * 3), ao = new Float32Array(n), e = .005;
  for (let v = 0; v < n; v++) {
    const w = twin[v]; if (w < 0) continue;
    let [x, y, z] = [pos[v*3], pos[v*3+1], pos[v*3+2]], gx, gy, gz, g;
    { const b = body(x, y, z); gx = body(x+e,y,z) - b; gy = body(x,y+e,z) - b; gz = body(x,y,z+e) - b; g = Math.sqrt(gx*gx + gy*gy + gz*gz) || 1; const d = clamp(b / (g / e), -h*.6, h*.6); x -= gx/g*d; y -= gy/g*d; z -= gz/g*d; }
    gx = body(x+e,y,z) - body(x-e,y,z); gy = body(x,y+e,z) - body(x,y-e,z); gz = body(x,y,z+e) - body(x,y,z-e); g = Math.sqrt(gx*gx + gy*gy + gz*gz) || 1;
    pos[v*3] = x; pos[v*3+1] = y; pos[v*3+2] = z;
    gx /= g; gy /= g; gz /= g; nor[v*3] = gx; nor[v*3+1] = gy; nor[v*3+2] = gz;
    let o = 0; for (let s = 1; s <= 4; s++) { const d = .045 * s; o += Math.max(0, d - body(x+gx*d, y+gy*d, z+gz*d)) / d / 4; }
    ao[v] = clamp(1 - o * 1.25, .08, 1) * (.35 + .65 * sstep(.2, .75, y + gy * .3));
    pos[w*3] = x; pos[w*3+1] = y; pos[w*3+2] = -z; nor[w*3] = gx; nor[w*3+1] = gy; nor[w*3+2] = -gz; ao[w] = ao[v];
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('ao', new THREE.BufferAttribute(ao, 1)); geo.setIndex(idx); return geo;
}

/* -------------------------------------------------------- car materials */
const CAR_GLSL = `
uniform sampler2D uNoise; uniform float uTime,uScroll,uWipe,uTaxi,uRain,uCan; uniform vec3 uPaint;
varying vec3 vObj, vWP; varying float vAo;
float hash1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float sMax(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return max(a,b)+h*h*k*.25;}
// sky seen between the roadside trees, sliding over the bodywork
float canopy(vec3 r){
  if(r.y<.0)return 1.;
  vec2 p=vWP.xz+r.xz/max(r.y,.06)*7.;
  float n=texture2D(uNoise,vec2(p.x+uScroll,p.y)/36.).r, m=texture2D(uNoise,vec2(p.x+uScroll,p.y)/12.).g;
  float t=smoothstep(2.6,5.4,abs(p.y-1.75)+(n-.5)*7.+(m-.5)*3.);
  return mix(1.,mix(1.15,.25,t*smoothstep(0.,.12,r.y)),uCan);
}
// signed distances to the glass, in metres
float gSide(vec3 p){
  float a=sMax(sMax(p.x-.475+.93*(p.y-1.085),-.205-p.x,.05),0.-.0+(1.095-p.y),.05);
  float b=sMax(sMax(p.x+.285,-1.085+.62*(p.y-1.085)-p.x,.10),1.095-p.y,.05);
  return sMax(min(a,b),p.y-1.435,.05);
}
float gFront(vec3 p){return sMax(sMax(abs(p.z)-.595+.22*(p.y-1.1),p.y-1.452,.10),1.118-p.y,.08);}
float gRear(vec3 p){return sMax(sMax(abs(p.z)-.53+.25*(p.y-1.1),p.y-1.415,.13),1.135-p.y,.10);}
float glassD(vec3 p,out float kind){
  float s=gSide(p),f=p.x>.12?gFront(p):9.,r=p.x<-.9?gRear(p):9.;
  if(abs(p.z)<.40)s=9.;
  kind=s<min(f,r)?0.:(f<r?1.:2.); return min(s,min(f,r));
}
// rain beads: returns normal offset (xy) and coverage (z)
vec3 beads(vec2 p,float s,float dens){
  vec2 g=p*s,i=floor(g),f=fract(g)-.5; float h=hash1(i),far=smoothstep(.22,.6,length(fwidth(g))); // drops smaller than a pixel are only a haze
  vec3 haze=vec3(0.,0.,.16*dens*uRain*far); if(h>dens*uRain||far>.99)return haze;
  vec2 c=vec2(hash1(i+7.1),hash1(i+3.7))-.5; f-=c*.5;
  float r=.12+.24*hash1(i+1.9),d=length(f)/r; float m=1.-smoothstep(.7,1.,d);
  return mix(vec3(f/r*m,m),haze,far);
}
float seg(float d,float w){float a=fwidth(d)*.8;return 1.-smoothstep(w-a,w+a,abs(d));}
`;
function patch(mat, {main = '', normal = '', ao = false} = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, mat.userData.u || {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj,vWP;varying float vAo;${ao ? 'attribute float ao;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj=position;vWP=(modelMatrix*vec4(position,1.)).xyz;vAo=${ao ? 'ao' : '1.'};`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + CAR_GLSL)
      .replace('#include <envmap_physical_pars_fragment>', THREE.ShaderChunk.envmap_physical_pars_fragment
        .replace('return envMapColor.rgb * envMapIntensity;', 'return envMapColor.rgb * envMapIntensity * canopy(reflectVec) * mix(.25,1.,vAo);')
        .replace('return PI * envMapColor.rgb * envMapIntensity;', 'return PI * envMapColor.rgb * envMapIntensity * vAo;'))
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n' + main)
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + normal);
    if (mat.userData.tail) s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', mat.userData.tail);
  };
  const key = main + normal + ao; mat.customProgramCacheKey = () => key;
  return mat;
}
const BEAD_N = `
{ float fade=1.-smoothstep(.0015,.006,fwidth(vObj.x)+fwidth(vObj.y)+fwidth(vObj.z));
  if(fade>0.&&gl_FrontFacing){
    vec3 on=normalize(cross(dFdx(vObj),dFdy(vObj))); vec3 an=abs(on);
    vec2 q=an.y>.6?vObj.xz:(an.z>an.x?vObj.xy:vObj.zy);
    if(an.y<=.6)q.y+=floor(uTime*.6+hash1(floor(q.xx*70.))*9.)*.013;
    vec3 b=beads(q,75.,.55)+beads(q+3.3,140.,.5)*.8;
    vec3 t1=an.y>.6?vec3(1,0,0):(an.z>an.x?vec3(1,0,0):vec3(0,0,1)), t2=an.y>.6?vec3(0,0,1):vec3(0,1,0);
    vec3 off=(viewMatrix*vec4(t1*b.x+t2*b.y,0.)).xyz;
    normal=normalize(normal+off*.55*fade);
  } }
`;
const makePaint = u => { const paint = patch(new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: .42, clearcoat: 1, clearcoatRoughness: .07 }), { ao: true, main: `
  float kind; float gd=glassD(vObj,kind);
  if(gd<0.)discard;
  vec3 pc=uPaint; float az=abs(vObj.z);
  // Kolkata taxi: blue band under the windows
  pc=mix(pc,vec3(.010,.035,.16),uTaxi*(1.-smoothstep(.020,.022,abs(vObj.y-.80)))*step(.5,az)*step(-1.0,vObj.x)*step(vObj.x,.60));
  // road grime thrown up along the sills
  float dirt=smoothstep(.62,.28,vObj.y+(texture2D(uNoise,vObj.xy*.9).g-.5)*.22)*.55;
  pc=mix(pc,vec3(.075,.062,.045),dirt);
  diffuseColor.rgb=pc; metalnessFactor=0.;
  // bright trim round the glass, on a thin rubber seal
  float trim=smoothstep(.020,.017,gd),seal=smoothstep(.007,.005,gd);
  if(kind<.5)trim=smoothstep(.013,.010,gd);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62),trim); metalnessFactor=trim; roughnessFactor=mix(roughnessFactor,.16,trim);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012),seal); metalnessFactor*=1.-seal; roughnessFactor=mix(roughnessFactor,.6,seal);
  // shut lines
  float L=0.;
  if(az>.45){
    float below=step(vObj.y,1.47)*step(.355,vObj.y);
    float A=vObj.x-.585+.12*smoothstep(.6,.3,vObj.y);
    if(vObj.y>1.06)A=vObj.x-.565+.93*(vObj.y-1.06);
    float C=length(vObj.xy-vec2(-1.232,.36))-.455; float Cc=vObj.y>.66?vObj.x+1.005-.10*smoothstep(.95,.66,vObj.y):(vObj.x>-1.1?C:9.);
    if(vObj.y>1.0)Cc=vObj.x+1.165-.62*(vObj.y-1.0)-.16*(1.-smoothstep(1.,1.08,vObj.y));
    L=max(L,max(seg(A,.0035),max(seg(vObj.x+.245,.0035),seg(Cc,.0035)))*below);
    L=max(L,max(seg(vObj.y-.355,.004),seg(vObj.y-1.472,.003))*step(-.80,vObj.x)*step(vObj.x,vObj.y>1.?.17:.49));
  }
  if(vObj.x>.74&&vObj.y>.74){ float bz=az-mix(.60,.415,smoothstep(.74,1.8,vObj.x)); L=max(L,seg(bz,.004)); }
  if(vObj.y>.9&&az<.60&&vObj.x>.6) L=max(L,seg(vObj.x-.765+.18*az*az,.004));
  if(vObj.x<-1.5&&vObj.y>.50) L=max(L,seg(az-.47+.12*smoothstep(.8,.5,vObj.y),.004));
  if(vObj.x<-1.4&&vObj.x>-1.7&&az<.47) L=max(L,seg(vObj.x+1.585-.1*az*az,.004));
  if(vObj.x<-2.&&az<.36) L=max(L,seg(vObj.y-.51,.004));
  if(vObj.x>1.5&&grilleIn(vObj)<0.){diffuseColor.rgb=vec3(.008);roughnessFactor=.8;}
  { vec2 wq=vec2(abs(vObj.x)-1.232,vObj.y-.325); float well=(1.-smoothstep(.404,.410,length(wq)))*(1.-smoothstep(.79,.80,az)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.010,.009,.008),well); dirt=max(dirt,well*1.6); if(well>.5)roughnessFactor=.9; }
  if(!gl_FrontFacing){diffuseColor.rgb=vec3(.030,.027,.024);roughnessFactor=1.;metalnessFactor=0.;}
  diffuseColor.rgb*=1.-.93*L; float shut=1.-L*.9;`, normal: BEAD_N });
{ const f = paint.onBeforeCompile; paint.onBeforeCompile = s => { f(s);
  s.fragmentShader = s.fragmentShader.replace('// rain beads', 'float grilleIn(vec3 p){return sMax(sMax(abs(p.z)-.515+.34*(p.y-.47),p.y-.705,.06),.475-p.y,.06);}\n// rain beads')
    .replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=shut*(gl_FrontFacing?1.:0.)*(1.-metalnessFactor)*step(.3,roughnessFactor)*(1.-dirt*.6);'); }; }
paint.userData.u = u; return paint; };
const paint = makePaint({});

const glass = new THREE.MeshPhysicalMaterial({ color: 0x050606, roughness: .05, transparent: true, depthWrite: false,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor });
glass.userData.tail = `
  float a=.36+wet.z*.16; gl_FragColor=vec4(outgoingLight+vec3(.10,.115,.12)*wet.z*.55+vec3(.09,.10,.105)*film,clamp(a+film*.35,0.,1.));`;
patch(glass, { ao: true, main: 'float kind; if(glassD(vObj,kind)>.001)discard; vec3 wet=vec3(0.); float film=0.;', normal: `
{ vec2 q=kind<.5?vObj.xy:vec2(vObj.z,vObj.y*1.35); float dens=.62;
  if(kind>.5&&kind<1.5){ // cleared by the wipers
    vec2 a=vec2(vObj.z,(vObj.y-1.085)*1.37), p1=a-vec2(.30,0.), p2=a-vec2(-.26,0.);
    float r1=length(p1), r2=length(p2), sw=max(step(.10,r1)*step(r1,.47)*step(0.,p1.y),step(.10,r2)*step(r2,.47)*step(0.,p2.y));
    dens*=mix(1.,.20,sw); film=(1.-sw)*.25;
  } else film=.10*texture2D(uNoise,q*vec2(3.,.7)+vec2(0.,uTime*.05)).g;
  float run=floor(uTime*2.+hash1(floor(q.xx*55.))*9.)*.011; if(kind<.5)q.x+=uTime*.02; else q.y+=run*.4;
  film*=uRain; wet=beads(q,60.,dens)+beads(q+1.7,115.,dens)*.8;
  normal=normalize(normal+(viewMatrix*vec4(wet.x*.5,wet.y*.5,wet.x*.3,0.)).xyz);
}` });
const chrome = patch(new THREE.MeshStandardMaterial({ color: 0xc9ccca, metalness: 1, roughness: .13 }), { normal: BEAD_N });
const steel = patch(new THREE.MeshStandardMaterial({ color: 0x8d908c, metalness: .6, roughness: .4 }));
const rubber = patch(new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: .42 }));
const dark = new THREE.MeshStandardMaterial({ color: 0x17130f, roughness: .9, envMapIntensity: .5 });

/* ------------------------------------------------------------ car parts */
const car = new THREE.Group(), shell = new THREE.Group(); scene.add(car); car.add(shell);
const bodyGeo = meshBody(.03), bodyLow = meshBody(.05);
// only the triangles around the windows, for the glass pass
function glassOnly(g) { const p = g.attributes.position, ix = g.index.array, o = []; for (let i = 0; i < ix.length; i += 3) { const y = p.getY(ix[i]); if (y > 1.03 && y < 1.52) o.push(ix[i], ix[i+1], ix[i+2]); } const n = new THREE.BufferGeometry(); for (const k in g.attributes) n.setAttribute(k, g.attributes[k]); n.setIndex(o); return n; }
const glassGeo = glassOnly(bodyGeo), glassLow = glassOnly(bodyLow);
shell.add(new THREE.Mesh(bodyGeo, paint));
const glassMesh = new THREE.Mesh(glassGeo, glass); glassMesh.renderOrder = 3; shell.add(glassMesh);
const add = (g, m, x = 0, y = 0, z = 0, p = shell) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); p.add(o); return o; };
const tube = (pts, r, seg = 40, rad = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, rad);
const cr = []; // chrome pieces, merged at the end
const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = null) => {
  g = g.index ? g.toNonIndexed() : g; if (s) g.scale(...s); g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1))); g.deleteAttribute('uv'); return g; };

// bumpers: a pressed blade swept round the corners
function bumper(dir, xm, y) {
  const path = [], S = 56, pr = [];
  for (let i = 0; i <= S; i++) { const s = i / S * 2 - 1, a = Math.abs(s), e = Math.max(0, a - .82) / .18;
    path.push([xm - .10 * (Math.min(a, .82) / .82) ** 2 - e * e * .24, Math.sign(s) * (Math.min(a, .82) / .82 * .74 + .125 * Math.sin(Math.min(1, e * 1.0) * Math.PI / 2))]); }
  for (let i = 0; i <= 14; i++) { const t = i / 14 * Math.PI * 2; const c = Math.cos(t), s = Math.sin(t); pr.push([Math.sign(c) * Math.abs(c) ** .8 * .026 + (Math.abs(s) < .5 ? .004 : 0), Math.sign(s) * Math.abs(s) ** .7 * .062]); }
  const pos = [], idx = [], m = pr.length;
  path.forEach((p, i) => { const a = path[Math.max(0, i-1)], b = path[Math.min(S, i+1)]; let tx = b[0]-a[0], tz = b[1]-a[1]; const l = Math.hypot(tx, tz); tx /= l; tz /= l;
    for (const [o, h] of pr) pos.push((p[0] + tz * o) * dir, y + h, p[1] - tx * o); });
  for (let i = 0; i < S; i++) for (let j = 0; j < m-1; j++) { const a = i*m+j, b = a+1, c = a+m, d = c+1; dir > 0 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  cr.push(put(g));
  for (const z of [-.36, .36]) cr.push(put(new THREE.CapsuleGeometry(.034, .13, 6, 14), dir * (xm + .012), y + .025, z, 0, 0, 0, [1.25, 1, 1]));
}
bumper(1, 2.03, .39); bumper(-1, 2.335, .42);
// grille: frame plus egg-crate bars that follow the nose
{
  const gw = y => .515 - .34 * (y - .47) - .01, F = [];
  const G = (y, z, o = .004) => V(surfX(y, z) + o, y, z);
  for (let i = 0; i <= 14; i++) F.push(G(.487, -gw(.487) + .02 + i / 14 * 2 * (gw(.487) - .02), .008));
  for (let i = 1; i < 6; i++) { const y = .487 + i / 6 * .205; F.push(G(y, gw(y), .008)); }
  for (let i = 0; i <= 14; i++) F.push(G(.695, gw(.695) - .02 - i / 14 * 2 * (gw(.695) - .02), .008));
  for (let i = 1; i < 6; i++) { const y = .692 - i / 6 * .205; F.push(G(y, -gw(y), .008)); }
  cr.push(put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(F, true), 160, .013, 8, true)));
  for (let r = 1; r < 6; r++) { const y = .487 + r * .0345, p = []; for (let i = 0; i <= 16; i++) p.push(G(y, (i / 8 - 1) * gw(y), -.004)); cr.push(put(tube(p, .0062, 40, 6))); }
  for (let i = -12; i <= 12; i++) { const z = i * .0385, p = []; for (let j = 0; j <= 4; j++) p.push(G(.49 + j * .05, z, -.012)); cr.push(put(tube(p, .0036, 6, 5))); }
}
// bonnet spine and mascot, gutters, handles, mirrors
{
  const p = []; for (let x = .82; x <= 1.80; x += .07) p.push(V(x, surfY(x, 0) + .002, 0)); cr.push(put(tube(p, .0085)));
  cr.push(put(new THREE.SphereGeometry(1, 20, 12), 1.70, surfY(1.70, 0) + .022, 0, 0, 0, -.35, [.095, .017, .017]));
  for (const s of [-1, 1]) {
    const g = []; for (const [x, y] of [[.50,1.13],[.36,1.29],[.22,1.425],[.08,1.488],[-.2,1.505],[-.6,1.498],[-.85,1.46],[-1.02,1.37],[-1.13,1.23]]) g.push(V(x, y, s * (surfZ(x, y) + .004)));
    cr.push(put(tube(g, .0075, 60, 6)));
    for (const x of [-.13, -.88]) { const z = surfZ(x, .945); cr.push(put(new THREE.CapsuleGeometry(.0105, .10, 4, 10), x, .945, s * (z + .026), 0, 0, Math.PI / 2)); cr.push(put(new THREE.CylinderGeometry(.013, .017, .03, 12), x + .04, .945, s * (z + .01), Math.PI / 2)); }
    // quarter-light bars
    for (const [x, y1] of [[.17, 1.41], [-.83, 1.42]]) cr.push(put(tube([V(x, 1.09, s * surfZ(x, 1.09)), V(x - .01, 1.25, s * surfZ(x, 1.25)), V(x - .02, y1, s * surfZ(x, y1))], .008, 8, 6)));
    const mz = surfZ(.46, 1.05); cr.push(put(tube([V(.46, 1.04, s * (mz - .01)), V(.47, 1.09, s * (mz + .07)), V(.47, 1.12, s * (mz + .11))], .006, 10, 6)));
    cr.push(put(new THREE.SphereGeometry(.058, 22, 14), .478, 1.135, s * (mz + .13), 0, 0, 0, [.45, 1, 1]));
    // headlamp bezels and side-lamp rings
    cr.push(put(new THREE.TorusGeometry(.101, .0145, 12, 44), 1.928, .748, s * .635, 0, Math.PI / 2));
    cr.push(put(new THREE.TorusGeometry(.047, .009, 10, 28), surfX(.555, .635) + .004, .555, s * .635, 0, Math.PI / 2));
    cr.push(put(new THREE.TorusGeometry(.046, .008, 10, 32), -surfZRear(.74, .625) - .006, .74, s * .625, 0, Math.PI / 2, 0, [1, 1.9, 1]));
  }
  cr.push(put(new THREE.CapsuleGeometry(.013, .14, 4, 10), -2.238, .80, 0, Math.PI / 2));
  cr.push(put(new THREE.CylinderGeometry(.022, .022, .42, 12), -2.30, .29, -.42, 0, 0, Math.PI / 2 - .05));
}
function surfZRear(y, z) { return -surfX(y, z, -1); }
const chromeGeo = mergeGeometries(cr); shell.add(new THREE.Mesh(chromeGeo, chrome));

// lamps
const lens = new THREE.MeshStandardMaterial({ color: 0xfff1d0, emissive: 0xffd9a0, emissiveIntensity: 6, roughness: .15 });
const amber = new THREE.MeshStandardMaterial({ color: 0xffa040, emissive: 0xff8a2a, emissiveIntensity: .55, roughness: .2 });
const red = new THREE.MeshStandardMaterial({ color: 0x8a0b08, emissive: 0xff1508, emissiveIntensity: 2.6, roughness: .2 });
for (const s of [-1, 1]) {
  const l = add(new THREE.SphereGeometry(.098, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), lens, 1.922, .748, s * .635); l.rotation.z = -Math.PI / 2; l.scale.y = .32;
  const a = add(new THREE.SphereGeometry(.043, 20, 12), amber, surfX(.555, .635) + .004, .555, s * .635); a.scale.x = .5;
  const t = add(new THREE.SphereGeometry(.045, 20, 14), red, -surfZRear(.74, .625) - .004, .74, s * .625); t.scale.set(.5, 1.85, 1);
}
// number plates
const plates = [], plateTex = (bg) => { const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, 512, 128); g.strokeStyle = '#111'; g.lineWidth = 7; g.strokeRect(8, 8, 496, 112); g.fillStyle = '#111'; g.font = '700 88px "Arial Narrow",Arial,sans-serif'; g.textAlign = 'center'; g.fillText('WBD 1958', 256, 96, 460);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
const plateW = plateTex('#d9d7cc'), plateY = plateTex('#d8a41c');
for (const d of [1, -1]) { const m = new THREE.MeshStandardMaterial({ map: plateW, roughness: .4 }); plates.push(m);
  const o = add(new THREE.BoxGeometry(.44, .11, .008), m, d > 0 ? 2.075 : -2.265, d > 0 ? .39 : .60, 0); o.rotation.y = d * Math.PI / 2; }
// taxi roof sign
const sign = new THREE.Group(); shell.add(sign);
{ const c = document.createElement('canvas'); c.width = 256; c.height = 80; const g = c.getContext('2d'); g.fillStyle = '#e8dfc2'; g.fillRect(0, 0, 256, 80); g.fillStyle = '#151515'; g.font = '800 62px Arial,sans-serif'; g.textAlign = 'center'; g.fillText('TAXI', 128, 62);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const f = new THREE.MeshStandardMaterial({ map: t, emissive: 0xffe2a0, emissiveMap: t, emissiveIntensity: .7, roughness: .4 });
  const q = new THREE.BoxGeometry(.09, .10, .32); q.clearGroups(); q.addGroup(0, 12, 0); q.addGroup(12, 24, 1); add(q, [f, dark], .20, 1.612, 0, sign); }
// roof carrier with what the passengers brought: low enough to see the road over it
const cargo = new THREE.Group(); shell.add(cargo);
{ const dye = (g, c) => { g = g.index ? g.toNonIndexed() : g; const k = new THREE.Color(c), a = new Float32Array(g.attributes.position.count*3); for (let i = 0; i < a.length; i += 3) { a[i] = k.r; a[i+1] = k.g; a[i+2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const at_ = (g, x, y, z, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(1, 1, 1)));
  // a bag: a box with round edges, soft by the amount sag; its cloth runs on at one size over every side
  const bag = (c, w, h, d, r, sag = 0, n = 10) => { const g = new THREE.BoxGeometry(2, 2, 2, n, n, n), p = g.attributes.position, N = g.attributes.normal, u = g.attributes.uv, H = [w/2, h/2, d/2], K = [w, h, d].map(q => Math.min(r, q*.48));
    for (let i = 0; i < p.count; i++) { const q = [p.getX(i), p.getY(i), p.getZ(i)], e = q.map((t, j) => { const a = Math.abs(t), I = H[j]-K[j]; return Math.sign(t)*(a < .61 ? a/.6*I : I+K[j]*(a-.6)/.4); }), m = e.map((t, j) => clamp(t, -(H[j]-K[j]), H[j]-K[j])), v = V(e[0]-m[0], e[1]-m[1], e[2]-m[2]); const nx = N.getX(i), ny = N.getY(i); v.normalize(); u.setXY(i, (Math.abs(nx) > .5 ? e[2] : e[0])*2.6, (Math.abs(ny) > .5 ? e[2] : e[1])*2.6);
      const s = sag*(n2(e[0]*7+w*9, e[2]*7+e[1]*9) + .5*n2(e[0]*17, e[1]*17+e[2]*13)); p.setXYZ(i, m[0]+v.x*(K[0]+s), m[1]+v.y*(K[1]+s), m[2]+v.z*(K[2]+s)); N.setXYZ(i, v.x, v.y, v.z); } if (sag) g.computeVertexNormals(); return dye(g, c); };
  const cloth = cv(256, 256, g => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, 256, 256); for (let y = 0; y < 256; y += 4) for (let x = 0; x < 256; x += 4) { const a = ((x+y)/4)%2; g.fillStyle = `rgba(${a ? '255,255,255' : '0,0,0'},${.05+.10*Math.random()})`; g.fillRect(x, y, a ? 4 : 3, a ? 3 : 4); } for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${Math.random() < .6 ? '30,24,18' : '240,232,214'},${Math.random()*.10})`; g.beginPath(); g.ellipse(Math.random()*256, Math.random()*256, 2+Math.random()*26, 1+Math.random()*9, Math.random()*3, 0, 7); g.fill(); } }); cloth.wrapS = cloth.wrapT = THREE.RepeatWrapping;
  const bagM = patch(new THREE.MeshStandardMaterial({ vertexColors: true, map: cloth, bumpMap: cloth, bumpScale: 1.2, roughness: .8, envMapIntensity: .55 })), B = [], y0 = 1.672, S = [];
  // two suitcases side by side, a bedroll behind them, a sack in front
  const case_ = (c, w, h, d, x, z, ry, strap) => { const L = [bag(c, w, h, d, .035)]; for (const q of [-1, 1]) L.push(at_(bag(strap, .034, h+.012, d+.012, .012, 0, 4), q*w*.27, 0, 0), at_(bag('#8d6b32', .042, .012, .03, .004, 0, 2), q*w*.27, h/2+.008, d*.32)); L.push(at_(bag(strap, .15, .022, .03, .01, 0, 4), 0, 0, d/2+.018), dye(at_(new THREE.BoxGeometry(w-.03, .006, d+.004), 0, h*.12, 0), '#1c140d')); for (const g of L) B.push(at_(g, x, y0+h/2, z, 0, ry, 0)); };
  case_('#6b3f22', .60, .185, .43, -.62, .26, .03, '#3a2212'); case_('#2f4a4c', .56, .165, .40, -.60, -.24, -.05, '#20302f');
  { const L = []; for (let i = 0; i <= 9; i++) L.push(new THREE.Vector2(i ? .012+.0125*i : 0, i%2 ? .425 : .432)); L.push(new THREE.Vector2(.132, .41), new THREE.Vector2(.136, .2), new THREE.Vector2(.131, 0)); const h = new THREE.LatheGeometry([...L, ...L.slice(0, -1).reverse().map(q => new THREE.Vector2(q.x, -q.y))].reverse(), 26); h.computeVertexNormals(); const u = h.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i)*2.2, u.getY(i)*3); B.push(at_(dye(h, '#7d7350'), -1.07, y0+.130, -.02, Math.PI/2, 0, 0)); for (const z of [-.24, .20]) B.push(at_(dye(new THREE.CylinderGeometry(.140, .140, .035, 26, 1, true), '#4a2c18'), -1.07, y0+.130, z, Math.PI/2, 0, 0)); }
  B.push(at_(bag('#9a8358', .24, .17, .56, .075, .014), -.17, y0+.088, .10, 0, .06, 0));
  // rope: over the lot and under the rail on both sides
  const top = (x, z) => { let y = y0-.02; if (Math.hypot(x+1.07, 0) < .135 && Math.abs(z+.02) < .44) y = Math.max(y, y0+.13+Math.sqrt(.0196-(x+1.07)**2)); if (Math.abs(x+.62) < .31 && Math.abs(z-.26) < .225) y = Math.max(y, y0+.19); if (Math.abs(x+.60) < .29 && Math.abs(z+.24) < .21) y = Math.max(y, y0+.17); if (Math.abs(x+.17) < .125 && Math.abs(z-.10) < .28) y = Math.max(y, y0+.175); return y+.008; };
  for (const [a, b] of [[-1.13, -1.00], [-.80, -.42], [-.42, -.80], [-.22, -.12]]) { const P = []; for (let i = 0; i <= 26; i++) { const z = lerp(-.545, .545, i/26), x = lerp(a, b, i/26); P.push([x, top(x, z), z]); } P[0][1] = P[26][1] = y0+.045; const Q = P.map(([x, y, z], i) => { let m = y; for (let k = 1; k < 5; k++) for (const j of [i-k, i+k]) if (P[j]) m = Math.max(m, P[j][1] - k*.055); return V(x, m, z); }); B.push(dye(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Q), 60, .0065, 5), '#b59a66')); }
  const load = new THREE.Mesh(mergeGeometries(B.map(g => { g = g.index ? g.toNonIndexed() : g; for (const k in g.attributes) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k); return g; })), bagM); cargo.add(load);
  // the carrier: two rails all round, slats, and feet in the gutter
  const rod = (a, b, r = .0095) => S.push(put(new THREE.TubeGeometry(new THREE.LineCurve3(V(...a), V(...b)), 1, r, 7))), X0 = -1.30, X1 = .02, Z = .55; for (const [y, r] of [[1.655, .011], [1.742, .009]]) { for (const z of [-Z, Z]) rod([X0, y, z], [X1, y, z], r); for (const x of [X0, X1]) rod([x, y, -Z], [x, y, Z], r); }
  for (let i = 1; i < 8; i++) rod([lerp(X0, X1, i/8), 1.657, -Z], [lerp(X0, X1, i/8), 1.657, Z], .008); for (const x of [X0, -.86, -.42, X1]) for (const z of [-Z, Z]) { rod([x, 1.655, z], [x, 1.742, z], .008); rod([x*.96-.03, 1.655, z], [x*.96-.03, roofT(x*.96-.03)-.075, z+Math.sign(z)*.075], .010); }
  add(mergeGeometries(S), steel, 0, 0, 0, cargo); }

// cabin: benches, dash, wheel, driver (right-hand drive)
{
  const seat = (x, w) => { add(new RoundedBoxGeometry(.46, .20, w, 4, .07), dark, x + .22, .70, 0); const b = add(new RoundedBoxGeometry(.15, .56, w, 4, .07), dark, x - .06, .96, 0); b.rotation.z = .17; };
  seat(-.28, 1.18); seat(-1.02, 1.16);
  add(new RoundedBoxGeometry(.22, .14, 1.08, 3, .06), dark, .50, .955, 0);
  const sw = add(new THREE.TorusGeometry(.19, .012, 8, 40), rubber, .30, 1.04, .34); sw.rotation.set(0, Math.PI / 2, 0); sw.rotation.z = 0; sw.rotateX(-.55);
  const skin = new THREE.MeshStandardMaterial({ color: 0x3a241a, roughness: .8 }), shirt = new THREE.MeshStandardMaterial({ color: 0x5d6058, roughness: .95 });
  const T = add(new THREE.CapsuleGeometry(.15, .28, 8, 18), shirt, -.14, 1.02, .34); T.scale.set(.75, 1, 1.25); T.rotation.z = .12;
  const H = add(new THREE.SphereGeometry(.092, 22, 18), skin, -.10, 1.335, .34); H.scale.set(1.05, 1.22, .88);
  const hair = add(new THREE.SphereGeometry(.098, 22, 14, 0, Math.PI * 2, 0, 1.6), rubber, -.118, 1.355, .34); hair.scale.set(1.05, 1.12, .92); hair.rotation.z = .3;
  add(new THREE.CylinderGeometry(.045, .055, .12, 12), skin, -.115, 1.235, .34);
  for (const s of [-1, 1]) add(tube([V(-.14, 1.17, .34 + s * .17), V(.02, 1.0, .34 + s * .22), V(.27, 1.06, .34 + s * .15)], .04, 16, 10), shirt);
  add(new THREE.BoxGeometry(.03, .05, .19), dark, .30, 1.405, 0);
}
{ // passenger on the back seat
  const coat = new THREE.MeshStandardMaterial({ color: 0x6a2f2a, roughness: .95 }), skin = new THREE.MeshStandardMaterial({ color: 0x4a2f22, roughness: .8 });
  const T = add(new THREE.CapsuleGeometry(.15, .26, 6, 14), coat, -.86, 1.0, -.3); T.scale.set(.75, 1, 1.25); const H = add(new THREE.SphereGeometry(.09, 16, 12), skin, -.84, 1.30, -.3); H.scale.y = 1.2; const h = add(new THREE.SphereGeometry(.097, 16, 10, 0, 7, 0, 1.6), rubber, -.855, 1.325, -.3); h.scale.y = 1.1;
}
// wipers, lying in the plane of the windscreen
const wipers = [];
for (const z of [.30, -.26]) {
  const g = new THREE.Group(); g.position.set(surfX(1.095, z) + .012, 1.095, z); g.rotation.z = Math.atan(.93); shell.add(g);
  const a = new THREE.Group(); g.add(a);
  add(mergeGeometries([put(new THREE.CylinderGeometry(.013, .016, .03, 12), 0, 0, 0, 0, 0, Math.PI / 2), put(new THREE.BoxGeometry(.006, .28, .009), .016, .14, 0), put(new THREE.BoxGeometry(.016, .36, .008), .004, .29, 0)]), rubber, 0, 0, 0, a); wipers.push(a);
}
// wheels
const wheels = [];
{
  const tyre = new THREE.LatheGeometry([[.205,-.062],[.235,-.082],[.285,-.085],[.312,-.070],[.323,-.045],[.325,0],[.323,.045],[.312,.070],[.285,.085],[.235,.082],[.205,.062]].map(p => new THREE.Vector2(...p)), 40); tyre.rotateX(Math.PI / 2);
  const rim = new THREE.LatheGeometry([[0,.018],[.10,.02],[.118,.036],[.15,.034],[.172,.012],[.190,.016],[.196,.058],[.212,.066],[.214,.050],[.20,-.06]].map(p => new THREE.Vector2(...p)), 36); rim.rotateX(Math.PI / 2);
  const cap = new THREE.LatheGeometry([[0,.088],[.03,.086],[.05,.074],[.085,.066],[.112,.052],[.122,.034]].map(p => new THREE.Vector2(...p)), 32); cap.rotateX(Math.PI / 2);
  const dye = (g, c, k = new THREE.Color(c)) => { g = put(g); const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = k.r; a[i+1] = k.g; a[i+2] = k.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
  const wheelM = patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .1, envMapIntensity: .6, side: THREE.DoubleSide })), bolts = Array.from({ length: 10 }, (_, i) => dye(new THREE.CylinderGeometry(.016, .016, .006, 8).rotateX(Math.PI / 2).translate(Math.cos(i / 10 * 6.283) * .16, Math.sin(i / 10 * 6.283) * .16, .028), 0x17130f));
  const wheelAll = mergeGeometries([dye(tyre, 0x0c0c0c), dye(rim, 0x85847c), ...bolts]);
  for (const x of [AX, -AX]) for (const s of x > 0 ? [-1, 1] : [0]) { // the back pair turns as one
    const pair = g => s ? g : mergeGeometries([g.clone().translate(0, 0, .672), g.clone().rotateY(Math.PI).translate(0, 0, -.672)]);
    const st = new THREE.Group(); st.position.set(x, WY, s * .672); car.add(st); const w = new THREE.Group(); st.add(w); if (s < 0) st.rotation.y = Math.PI;
    add(pair(wheelAll), wheelM, 0, 0, 0, w); add(pair(cap), chrome, 0, 0, 0, w);
    wheels.push({ w, s: s || 1, st });
  }
}

