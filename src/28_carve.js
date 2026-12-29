/* ============================================================ mountains
   The land is worn into shape while a road loads, on the graphics chip. A range that rivers and glaciers have carved beforehand (tools/massif.py)
   gives the big shape. Then gullies of every size are cut down its slopes, rock breaks along its beds, and loose stone slides until it lies still.
   After that the sun and the sky are followed over the finished land, and rock, scree, snow, grass and forest are laid where they belong. */
const LEAN = /Android|iPhone|iPad|Mobile/.test(navigator.userAgent) || (navigator.deviceMemory || 8) < 4;
const LAND = { a: null, b: null, wood: null, r: 0 }; // a: 8 km round the road, b: 22 km
const ranges = {}, rangeOf = k => ranges[k] ||= (async () => { const s = atob(RANGES[k]), b = Uint8Array.from(s, c => c.charCodeAt(0)), d = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer()), n = 512*512, z = new Float32Array(n);
  for (let o = 0; o < n; o++) { const m = d[o] | d[o+n] << 8, i = o > 511, j = o & 511; z[o] = ((m >> 1) ^ -(m & 1)) + (i ? z[o-512] : 0) + (j ? z[o-1] : 0) - (i && j ? z[o-513] : 0); }
  const t = new THREE.DataTexture(z, 512, 512, THREE.RedFormat, THREE.FloatType); t.internalFormat = 'R32F'; t.needsUpdate = true; return t; })();
/* heights go from pass to pass as plain numbers, or, on a chip that cannot draw those, as metres and 1024ths in three bytes */
const FLOATS = !!renderer.getContext().getExtension('EXT_color_buffer_float');
const NOISE_GL = `precision highp float;precision highp int;precision highp sampler2D;
${FLOATS ? 'float HR(vec4 t){return t.r;}vec4 HW(float h){return vec4(h,0.,0.,1.);}' : 'float HR(vec4 t){t=floor(t*255.+.5);return (t.r*65536.+t.g*256.+t.b)/1024.-512.;}vec4 HW(float h){float v=clamp(floor((h+512.)*1024.+.5),0.,16777215.),a=floor(v/65536.),b=floor((v-a*65536.)/256.);return vec4(a,b,v-a*65536.-b*256.,255.)/255.;}'}
#define PI 3.14159265
vec3 h3(ivec2 p,int s){uvec3 q=uvec3(uint(p.x),uint(p.y),uint(s))*uvec3(1597334673u,3812015801u,2798796415u);uint n=q.x^q.y^q.z;q=uvec3(n*1597334673u,n*3812015801u,n*2798796415u);q^=q>>15;return vec3(q*uvec3(2654435761u))*(1./4294967295.);}
float vn(vec2 p,int s){ivec2 i=ivec2(floor(p));vec2 f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h3(i,s).x,h3(i+ivec2(1,0),s).x,f.x),mix(h3(i+ivec2(0,1),s).x,h3(i+ivec2(1,1),s).x,f.x),f.y)*2.-1.;}
float v3(vec3 p,int s){ivec3 i=ivec3(floor(p));vec3 f=fract(p);f=f*f*(3.-2.*f);int a=s+i.z*131,b=a+131;ivec2 q=i.xy;const ivec2 x=ivec2(1,0),y=ivec2(0,1),w=ivec2(1,1);return mix(mix(mix(h3(q,a).x,h3(q+x,a).x,f.x),mix(h3(q+y,a).x,h3(q+w,a).x,f.x),f.y),mix(mix(h3(q,b).x,h3(q+x,b).x,f.x),mix(h3(q+y,b).x,h3(q+w,b).x,f.x),f.y),f.z)*2.-1.;}
float f3(vec3 p,int s,int o){float a=1.,t=0.,r=0.;for(int k=0;k<o;k++){r+=a*v3(p,s+k*17);t+=a;a*=.55;p=p*2.03+5.1;}return r/t;}
float fb(vec2 p,int s,int o){float a=1.,t=0.,r=0.;for(int k=0;k<o;k++){r+=a*vn(p,s+k);t+=a;a*=.5;p=mat2(1.6,1.2,-1.2,1.6)*p+7.3;}return r/t;}
float ss(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
`, HGET = `uniform sampler2D uH;uniform vec4 uO;uniform int uN;float H(ivec2 p){return HR(texelFetch(uH,clamp(p,ivec2(0),ivec2(uN-1)),0));}
vec2 slope(ivec2 P){return vec2(H(P+ivec2(1,0))-H(P-ivec2(1,0)),H(P+ivec2(0,1))-H(P-ivec2(0,1)))/(2.*uO.z);}`;
/* uO: corner of the map and metres per point. uK: map of the road's own hillside: height, distance from the road, 1 below the road, height of the road */
const PASS = {
  base: `uniform sampler2D uSheet,uRiv,uK;uniform vec4 uO,uKO,uV,uZ;/* uV: floor on the far side, floor on this side, height, flip; uZ: where on the range, this side and that, half the width of the water */out vec4 o;
float S(ivec2 p){return texelFetch(uSheet,ivec2(p.y&511,clamp(p.x,0,511)),0).r;}
void B(float f,out vec4 w){float g=1.-f,a=g*g*g/6.,b=(4.-6.*f*f+3.*f*f*f)/6.,d=f*f*f/6.;w=vec4(a,b,1.-a-b-d,d);}
float sheet(vec2 q){q-=.5;ivec2 i=ivec2(floor(q));vec4 a,b;B(fract(q.x),a);B(fract(q.y),b);float r=0.;for(int k=0;k<4;k++)r+=a[k]*(b.x*S(i+ivec2(k-1,-1))+b.y*S(i+ivec2(k-1,0))+b.z*S(i+ivec2(k-1,1))+b.w*S(i+ivec2(k-1,2)));return r;}
vec4 near(vec2 q){vec2 L=vec2(textureSize(uK,0));q=clamp((q-uKO.xy)/uKO.z,vec2(0.),L-1.);ivec2 i=ivec2(floor(q));vec4 a,b;B(fract(q.x),a);B(fract(q.y),b);vec4 r=vec4(0.);for(int k=0;k<4;k++)for(int l=0;l<4;l++)r+=a[k]*b[l]*texelFetch(uK,clamp(i+ivec2(k-1,l-1),ivec2(0),ivec2(L)-1),0);return r;}
float smin(float a,float b,float k){float h=clamp(.5+.5*(b-a)/k,0.,1.);return mix(b,a,h)-k*h*(1.-h);}
void main(){vec2 p=uO.xy+gl_FragCoord.xy*uO.z;float z=(p.y+16384.)/16.;int zi=int(floor(z));float rv=mix(texelFetch(uRiv,ivec2(zi,0),0).r,texelFetch(uRiv,ivec2(zi+1,0),0).r,fract(z));
  float X=p.x-rv;bool far=X<0.;X=abs(X);float t=X-(far?uV.x*(1.+.3*vn(vec2(p.y/800.,3.),9)):uV.y),h=0.;if(t>0.)h=sheet(vec2(t,((far?-1.:1.)*uV.w*p.y+(far?uZ.y:uZ.x)))/${BIG_()}.)*uV.z;
  // the shore wanders, long islands of gravel lie in the stream, and the flat beside it rises slowly
  float sd=far?3.:8.,bk=uZ.z-5.+10.*vn(vec2(p.y/150.,sd),41)+5.*vn(vec2(p.y/49.,sd+9.),42),bar=vn(vec2(p.x/30.,p.y/170.),43)+.55*vn(vec2(p.x/14.,p.y/63.),44),bed=mix(-2.6,2.2,ss(.42,.72,bar-.55*uZ.w)*ss(uZ.z*.98,uZ.z*.7,X));h=max(h,1.55+.022*(X-bk));
  vec4 k=near(p);float m=ss(80.,430.,k.y);vec2 L=vec2(textureSize(uK,0)),e=max(max(uKO.xy-p,p-uKO.xy-(L-1.)*uKO.z),vec2(0.));h=mix(h,smin(h,k.w-.30*(k.y+length(e)),40.),clamp(k.z,0.,1.)*ss(500.,60.,length(e)));h=mix(k.x,h,m);o=HW(mix(bed,h,ss(bk-11.,bk+5.,X)));}`,
  /* one size of gullies: they run down the slope that the size before left behind, so they branch the way water makes them. uC: spacing, depth, sharpness, seed */
  gully: HGET + `uniform vec4 uC,uKO;uniform sampler2D uK;out vec4 o;
void main(){ivec2 P=ivec2(gl_FragCoord.xy);vec2 p=uO.xy+gl_FragCoord.xy*uO.z;float h=H(P);int r=max(1,int(uC.x*.14/uO.z+.5));float e=2.*float(r)*uO.z,x1=H(P+ivec2(r,0)),x0=H(P-ivec2(r,0)),y1=H(P+ivec2(0,r)),y0=H(P-ivec2(0,r));
  vec2 g=vec2(x1-x0,y1-y0)/e;float G=length(g)+1e-4;vec2 s=vec2(-g.y,g.x)/G*2.*PI,q=p/uC.x;ivec2 c=ivec2(floor(q));float A=0.,B=0.;
  for(int a=-1;a<=2;a++)for(int b=-1;b<=2;b++){ivec2 k=c+ivec2(a,b);vec3 j=h3(k,int(uC.w));vec2 v=q-vec2(k)-(j.xy-.5)*.95;float d=dot(v,v);if(d>4.)continue;float t=exp(-2.1*d)-.00022,f=dot(v,s)+j.z*2.*PI;A+=cos(f)*t;B+=sin(f)*t;}
  float v=asin(A/max(length(vec2(A,B)),.05)*uC.z)/asin(uC.z),lap=(x1+x0+y1+y0-4.*h)/(e*.5),fade=1.-.55*ss(.35,1.1,-lap),st=ss(.42,.95,G)*(1.-.35*ss(1.8,3.2,G))+.16*ss(.08,.42,G),vary=.55+.9*ss(-.5,.6,fb(p/(uC.x*7.),int(uC.w)+40,2));
  vec2 L=vec2(textureSize(uK,0));float rd=texelFetch(uK,ivec2(clamp((p-uKO.xy)/uKO.z+.5,vec2(0.),L-1.)),0).y;o=HW(h+v*uC.y*st*fade*vary*ss(16.,60.+uC.x*.6,rd));}`,
  /* broken rock on the steep faces: ledges where hard beds stick out, and blocks */
  crag: HGET + `uniform vec4 uKO;uniform sampler2D uK;out vec4 o;void main(){ivec2 P=ivec2(gl_FragCoord.xy);vec2 p=uO.xy+gl_FragCoord.xy*uO.z;float h=H(P),G=length(slope(P)),k=ss(.75,1.5,G),y=h+dot(p,vec2(.13,.07))+26.*fb(p/420.,81,2),a=0.;
  for(int i=0;i<3;i++){float w=i==0?74.:i==1?31.:13.;if(w<uO.z*1.6)break;float t=y/w+.35*vn(p/(w*5.),84+i),f=t-floor(t);a+=(ss(.55,.95,f)-f)*w*(.34+.25*vn(p/(w*9.),90+i));}
  a+=9.*(1.-abs(vn(p/31.,95)))*vn(p/58.,96)+5.*vn(p/15.,97);vec2 L=vec2(textureSize(uK,0));float rd=texelFetch(uK,ivec2(clamp((p-uKO.xy)/uKO.z+.5,vec2(0.),L-1.)),0).y;o=HW(h+a*k*ss(20.,90.,rd));}`,
  slide: HGET + `out vec4 o;void main(){ivec2 P=ivec2(gl_FragCoord.xy);vec2 p=uO.xy+gl_FragCoord.xy*uO.z;float h=H(P),d=0.,T=(1.25+.35*fb(p/260.,33,3))*uO.z;for(int a=-1;a<=1;a++)for(int b=-1;b<=1;b++){if(a==0&&b==0)continue;float l=length(vec2(a,b)),e=H(P+ivec2(a,b))-h,m=T*l;d+=(max(e-m,0.)+min(e+m,0.))/l;}o=HW(h+d*.11);}`,
  /* which way the ground faces, whether the sun gets there past the other mountains, and how much sky it sees */
  light: HGET + `uniform sampler2D uF;uniform vec4 uP;uniform int uM;uniform vec3 uSun;out vec4 o;
float B(sampler2D t,vec2 q,int n){q=clamp(q-.5,vec2(0.),vec2(float(n)-1.01));ivec2 i=ivec2(q);vec2 f=q-vec2(i);return mix(mix(HR(texelFetch(t,i,0)),HR(texelFetch(t,i+ivec2(1,0),0)),f.x),mix(HR(texelFetch(t,i+ivec2(0,1),0)),HR(texelFetch(t,i+ivec2(1,1),0)),f.x),f.y);}
float Y(vec2 p){vec2 a=(p-uO.xy)/uO.z;float e=float(uN)-1.;if(a.x>1.&&a.y>1.&&a.x<e&&a.y<e)return B(uH,a,uN);return B(uF,(p-uP.xy)/uP.z,uM);}
void main(){ivec2 P=ivec2(gl_FragCoord.xy);vec2 p=uO.xy+gl_FragCoord.xy*uO.z;float h=H(P);vec2 g=slope(P);vec3 n=normalize(vec3(-g.x,1.,-g.y));
  vec2 d=normalize(uSun.xz);float tn=uSun.y/length(uSun.xz),m=1.,t=uO.z*1.5;for(int i=0;i<80;i++){float y=h+1.+t*tn-Y(p+d*t);m=min(m,y/t);if(m<-.02||h+t*tn>3600.||t>14000.)break;t=t*1.065+uO.z*.6;}
  float V=0.,a0=h3(P,3).x;for(int k=0;k<8;k++){float a=(float(k)+a0)*PI*.25;vec2 e=vec2(cos(a),sin(a));float hz=-1.5,r=uO.z*1.6;for(int i=0;i<10;i++){hz=max(hz,atan((Y(p+e*r)-h)/r));r*=1.95;}float s=sin(hz);V+=n.y*(1.-s*s)*.5+dot(n.xz,e)*(PI*.5-hz-s*cos(hz))*.5;}
  o=vec4(n.x*.5+.5,n.z*.5+.5,ss(-.011,.011,m),clamp(V*.25,0.,1.));}`,
  /* what grows and lies where. Colour, and in the fourth place: above a half snow, below it forest */
  paint: HGET + `uniform sampler2D uL;uniform vec4 uK_;/* snow line, tree line, dryness, woods */uniform vec3 uR1,uR2,uG1,uG2,uDt,uFo,uWa,uSun;uniform float uGr;out vec4 o;
float ring(ivec2 P,int r){int q=int(float(r)*.7+.5);return (H(P+ivec2(r,0))+H(P-ivec2(r,0))+H(P+ivec2(0,r))+H(P-ivec2(0,r))+H(P+ivec2(q,q))+H(P-ivec2(q,q))+H(P+ivec2(q,-q))+H(P-ivec2(q,-q)))*.125;}
void main(){ivec2 P=ivec2(gl_FragCoord.xy);vec2 p=uO.xy+gl_FragCoord.xy*uO.z;float h=H(P);vec4 l=texelFetch(uL,P,0);vec3 n;n.xz=l.xy*2.-1.;n.y=sqrt(max(1.-dot(n.xz,n.xz),1e-4));float sl=length(n.xz)/n.y;
  float c1=clamp((ring(P,max(1,int(12./uO.z)))-h)/9.,-1.,1.),c2=clamp((ring(P,max(2,int(50./uO.z)))-h)/26.,-1.,1.),c3=clamp((ring(P,max(3,int(170./uO.z)))-h)/70.,-1.,1.); // above nought: a hollow
  vec3 q=vec3(p.x,h,p.y);float a=f3(q/900.,201,3),b=f3(q/210.,207,3),d=f3(q/52.,213,3),e=v3(q/12.,219);vec2 an=abs(n.xz)/max(length(n.xz),1e-3);
  // rock: beds of different stone; dark where water runs down it, rusty and pale where it broke off lately
  float y=h+dot(p,vec2(.13,.07))+30.*a,bed=vn(vec2(y/46.,p.x/2600.),221)*.55+vn(vec2((y+14.*b)/12.,p.y/1700.),222)*.45,run=mix(fb(vec2(p.y/17.,h/210.),231,3),fb(vec2(p.x/17.,h/210.),232,3),ss(.35,.65,an.y));
  vec3 rock=mix(uR1,uR2,clamp(.40+.34*bed+.42*b+.30*d,0.,1.));rock=mix(rock,rock*vec3(1.32,1.02,.74),ss(.05,.55,a+.5*b)*.7);rock*=1.-.34*ss(.0,.55,run+.2*c1)+.20*ss(.15,.6,-run);rock*=(1.+.22*d+.16*e)*(1.-.30*max(c1,0.)-.22*max(c2,0.)+.20*max(-c1,0.));
  float rk=ss(.66,1.,sl+.26*d+.12*e-.22*c1+.16*b),sc=ss(.36,.52,sl)*ss(1.02,.80,sl+.06*d)*ss(-.10,.35,c3*.8+c2*.5+.35*b+.10+.35*uK_.z);
  float dry=clamp(.5+.55*b+.45*a+.25*d-.45*c2-.2*c1+uK_.z*.4+(h-uK_.y)/2600.,0.,1.);
  vec3 gr=mix(uG1,uG2,dry)*(1.+.26*d+.16*e);gr=mix(gr,uDt*(.85+.3*d),ss(.35,.85,.5*sl+.30*d+.25*b+(h-uK_.y)/1500.)*.65);
  vec3 col=mix(gr,mix(uDt,uR2,.6)*(.92+.25*d+.16*e+.25*run),sc);col=mix(col,rock,rk);
  float tr=ss(.02,.30,.30*b+.22*d+.42*a+.30*c2+.20*c3-.05+uK_.w)*ss(1.10,.82,sl+.1*d)*ss(uK_.y+130.*b+60.*d,uK_.y-190.+130.*b+60.*d,h)*ss(4.,16.,h);
  // where snow would lie: on what is flat enough, lowest in gullies and on the shady side. The last word is spoken when it is drawn, crack by crack
  float line=uK_.x+170.*a+120.*b+50.*d+210.*dot(n.xz,normalize(uSun.xz))-190.*c2-170.*c1-120.*c3,sn=clamp(.5+(h-line)/420.,0.,1.)*ss(1.75,.75,sl+.10*d-.50*c1-.28*c2-.30*ss(300.,1100.,h-uK_.x));
  // the gravel that floods leave, wet along the water, and the bed seen through it, bluer the deeper it lies
  float gb=ss(uGr+1.6,uGr-.4,h+1.1*d+1.3*b+.5*e);col=mix(col,mix(vec3(.170,.166,.155),uDt,.25+.3*d)*(1.+.30*d+.34*e+.25*b),gb*.94);tr*=1.-gb;col*=1.-.42*ss(1.95,1.35,h+.15*e);if(h<1.3)col=mix(col,uWa,1.-exp(-(1.3-h)*.85));
  o=vec4(pow(clamp(col,0.,1.),vec3(1./2.2)),sn>.03?.5+.5*sn:.5-.5*tr);}`,
  /* the heights on their way back to the game, in three bytes */
  pack: HGET + `out vec4 o;void main(){float v=clamp((H(ivec2(gl_FragCoord.xy))+64.)*1024.,0.,16777215.);float a=floor(v/65536.),b=floor((v-a*65536.)/256.);o=vec4(a,b,floor(v-a*65536.-b*256.),255.)/255.;}` };
function BIG_() { return 28; } // metres between two points of the worn range
const passM = {}, passS = new THREE.Scene(), passC = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), passO = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const m = new THREE.Mesh(g); m.frustumCulled = false; passS.add(m); return m; })();
for (const k in PASS) passM[k] = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: 'in vec3 position;void main(){gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: NOISE_GL + PASS[k], uniforms: {}, depthTest: false, depthWrite: false, blending: THREE.NoBlending });
/* long work is handed to the chip in pieces, and the page breathes between them */
const chipDone = async () => { const f = glx.fenceSync(glx.SYNC_GPU_COMMANDS_COMPLETE, 0); glx.flush(); for (let i = 0; i < 400; i++) { if (glx.clientWaitSync(f, 0, 0) !== glx.TIMEOUT_EXPIRED) break; await new Promise(r => setTimeout(r, 4)); } glx.deleteSync(f); };
async function pass(k, u, to, parts = 1) { const m = passM[k]; for (const n in u) (m.uniforms[n] ||= { value: null }).value = u[n]; m.uniformsNeedUpdate = true; passO.material = m; const n = to.width; to.scissorTest = parts > 1;
  for (let i = 0; i < parts; i++) { if (parts > 1) to.scissor.set(0, Math.floor(n*i/parts), n, Math.ceil(n/parts)); renderer.setRenderTarget(to); renderer.render(passS, passC); renderer.setRenderTarget(null); if (parts > 1) await chipDone(); } to.scissorTest = false; to.scissor.set(0, 0, n, n); }
const heightRT = n => new THREE.WebGLRenderTarget(n, n, { ...(FLOATS ? { type: THREE.FloatType, format: THREE.RedFormat, internalFormat: 'R32F' } : {}), minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false }), paintRT = n => new THREE.WebGLRenderTarget(n, n, { minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: true, depthBuffer: false, anisotropy: LEAN ? 2 : 6 });
/* the colours of a region's stone, grass, soil and forest */
const SOIL = { alpine: { r: [[.040,.043,.050],[.175,.168,.158]], g: [[.060,.075,.022],[.190,.150,.060]], d: [.150,.125,.095], f: [.020,.031,.015] }, desert: { r: [[.075,.058,.047],[.275,.215,.160]], g: [[.130,.105,.062],[.235,.185,.110]], d: [.205,.160,.112], f: [.05,.06,.03] }, green: { r: [[.030,.030,.027],[.115,.104,.085]], g: [[.038,.075,.013],[.100,.120,.030]], d: [.130,.070,.040], f: [.014,.030,.010] } };
const riverBend = { z0: 0, z1: 0, a: 1, b: 1 }, riverAt = z => { const f = (t, s) => t > 0 ? s*(Math.sqrt(t*t + 8e5) - 894.4)*.60 : 0; return riverX(z) + f(z - riverBend.z1 - 420, riverBend.b) + f(riverBend.z0 - 420 - z, riverBend.a); };
async function carve(def, pg = () => 0) {
  const G = REG[def.reg || 0], R = road, kind = G.range || 'alpine', so = { ...SOIL[kind], ...G.soil }, sheet = await rangeOf(kind), t0 = performance.now(); let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < R.N; i++) { x0 = Math.min(x0, R.X[i]); x1 = Math.max(x1, R.X[i]); z0 = Math.min(z0, R.Z[i]); z1 = Math.max(z1, R.Z[i]); }
  const q = def.seed % 97; Object.assign(riverBend, { z0, z1, a: q & 1 ? 1 : -1, b: q & 2 ? 1 : -1 });
  // the river, and the hillside that the road was laid on
  const riv = new Float32Array(2049); for (let i = 0; i < 2049; i++) riv[i] = riverAt(i*16 - 16384); const rivT = new THREE.DataTexture(riv, 2049, 1, THREE.RedFormat, THREE.FloatType); rivT.internalFormat = 'R32F'; rivT.needsUpdate = true;
  const D = R.df, K = new Float32Array(D.nx*D.nz*4); for (let i = 0; i < D.nx; i++) for (let j = 0; j < D.nz; j++) { const x = D.x+i*D.c, z = D.z+j*D.c, rd = D.F[i*D.nz+j], o = (j*D.nx+i)*4, h = foot(x, z), y = gridAt(R.lv, x, z); K[o] = h; K[o+1] = rd; K[o+2] = MX.s > 0 && x > riverX(z) ? sm(2, -22, h-y) : 0; K[o+3] = y; }
  const kT = new THREE.DataTexture(K, D.nx, D.nz, THREE.RGBAFormat, THREE.FloatType); kT.needsUpdate = true; const kO = new THREE.Vector4(D.x, D.z, D.c, 0);
  // two maps: a fine one round the road and a coarse one to the horizon. Their points meet the squares of 64 m that the near ground is made of
  const need = Math.max(x1-x0, z1-z0) + 3400, n1 = LEAN ? 1024 : 2048, m1 = [4, 16/3, 8, 32/3, 16].find(m => n1*m >= Math.min(need, n1*16) && (!LEAN || m >= 8)), m2 = 64/3, n2_ = 1024, c0 = [(x0+x1)/2, (z0+z1)/2].map(c => Math.round((c - n1*m1/2)/64)*64), pad = Math.round((n2_ - n1*m1/m2)/2)*m2;
  for (const k of ['a', 'b']) if (LAND[k]) for (const t of ['A', 'L']) LAND[k][t].dispose();
  const lv = [[n1, m1, c0[0], c0[1]], [n2_, m2, c0[0]-pad, c0[1]-pad]].map(([n, m, x, z]) => ({ n, m, x, z0: z, O: new THREE.Vector4(x-m/2, z-m/2, m, 0) })), sunV = SKY.uSun.value, V4 = (a, b, c, d) => new THREE.Vector4(a, b, c, d), wide = 14336;
  for (const l of lv) { let a = heightRT(l.n), b = heightRT(l.n); const at_ = { uO: l.O, uN: l.n, uK: kT, uKO: kO }, sw = () => { [a, b] = [b, a]; }, big = l.n > 1024 ? 4 : 1;
    await pass('base', { ...at_, uSheet: sheet, uRiv: rivT, uV: V4(G.floor ?? 120, M.w*.5, G.high ?? .85, q & 4 ? -1 : 1), uZ: V4(M.oz*wide, M.ox*wide + 5000, M.w, G.lake ? 1 : 0) }, a, big);
    for (const [c, d, s, i] of [[420, 30, .94, 1], [215, 21, .94, 2], [110, 12.5, .93, 3], [56, 6.6, .92, 4], [29, 3.4, .90, 5], [18, 1.9, .85, 6]]) if (c > l.m*2.9) { await pass('gully', { ...at_, uH: a.texture, uC: V4(c, d*(G.gully ?? 1), s, i) }, b, big); sw(); }
    await pass('crag', { ...at_, uH: a.texture }, b, big); sw(); for (let i = 0; i < 14; i++) { await pass('slide', { ...at_, uH: a.texture }, b); sw(); } await chipDone(); b.dispose(); l.H = a; await pg(.35); }
  U.uS1.value.setRGB(...so.r[0]); U.uS2.value.setRGB(...so.r[1]); U.uSd.value.setRGB(...so.d); { const c = new THREE.Color(G.water || '#4f9890').multiplyScalar(1/GAIN); U.uWa.value.set(c.r, c.g, c.b); U.uGr.value = { alpine: 3.6, desert: 4.8, green: 2.6 }[kind]; }
  for (const l of lv) { l.L = paintRT(l.n); l.A = paintRT(l.n); const big = l.n > 1024 ? 16 : 4, f = lv[1]; await pass('light', { uH: l.H.texture, uF: f.H.texture, uO: l.O, uP: f.O, uN: l.n, uM: f.n, uSun: sunV }, l.L, big);
    const C = a => new THREE.Vector3(...a), g = wx.dry && so.gd ? so.gd : so.g, sn = def.snow; await pass('paint', { uH: l.H.texture, uL: l.L.texture, uO: l.O, uN: l.n, uSun: sunV, uK_: V4(wx.snowing ? -400 : sn + 330, wx.snowing ? 700 : sn, (G.dry ?? 0) + (wx.dry ? .6 : 0), G.woods ?? .1), uR1: C(so.r[0]), uR2: C(so.r[1]), uG1: C(g[0]), uG2: C(g[1]), uDt: C(so.d), uFo: C(so.f), uWa: U.uWa.value, uGr: { alpine: 3.6, desert: 4.8, green: 2.6 }[kind] }, l.A, big >> 1); await pg(.7); }
  // back to the game: heights for the ground, the trees and the wheels, and where the forest stands
  const buf = new Uint8Array(n1*n1*4); for (const l of lv) { const t = new THREE.WebGLRenderTarget(l.n, l.n, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); await pass('pack', { uH: l.H.texture, uO: l.O, uN: l.n }, t); await chipDone(); renderer.readRenderTargetPixels(t, 0, 0, l.n, l.n, buf); const N = l.n*l.n, z = l.z = new Float32Array(N); for (let i = 0, o = 0; i < N; i++, o += 4) z[i] = (buf[o]*65536 + buf[o+1]*256 + buf[o+2])/1024 - 64; t.dispose(); l.H.dispose(); l.H = null; }
  renderer.readRenderTargetPixels(lv[0].A, 0, 0, n1, n1, buf); const w = new Uint8Array(n1*n1); for (let i = 0; i < w.length; i++) w[i] = buf[i*4+3]; LAND.wood = w; const c = n1 >> 2, col = LAND.col = new Uint8Array(c*c*3); for (let j = 0; j < c; j++) for (let i = 0; i < c; i++) for (let e = 0; e < 3; e++) col[(j*c+i)*3+e] = buf[((j*4+2)*n1+i*4+2)*4+e]; kT.dispose(); rivT.dispose(); LAND.a = lv[0]; LAND.b = lv[1]; await pg(1); LAND.ms = performance.now()-t0; }
const mapAt = (l, F, x, z) => { const u = clamp((x-l.x)/l.m, 0, l.n-1.001), v = clamp((z-l.z0)/l.m, 0, l.n-1.001), i = u|0, j = v|0, f = u-i, g = v-j, o = j*l.n+i; return (F[o]*(1-f) + F[o+1]*f)*(1-g) + (F[o+l.n]*(1-f) + F[o+l.n+1]*f)*g; };
/* the height of the open country, and how thick the forest stands there: 0 to 1 */
const country = (x, z) => { const l = LAND.a; return x > l.x && z > l.z0 && x < l.x+(l.n-1)*l.m && z < l.z0+(l.n-1)*l.m ? mapAt(l, l.z, x, z) : mapAt(LAND.b, LAND.b.z, x, z); };
const woodAt = (x, z) => clamp(1 - mapAt(LAND.a, LAND.wood, x, z)/127.5, 0, 1);
/* the colour of the ground at a place, for the grass and the stones that stand on it */
const tintAt = (x, z, k, to = new THREE.Color()) => { const l = LAND.a, c = l.n >> 2, i = clamp(((x-l.x)/l.m) >> 2, 0, c-1), j = clamp(((z-l.z0)/l.m) >> 2, 0, c-1), o = (j*c+i)*3, f = e => Math.pow(LAND.col[o+e]/255, 2.2)*GAIN*k; return to.setRGB(f(0), f(1), f(2)); };
