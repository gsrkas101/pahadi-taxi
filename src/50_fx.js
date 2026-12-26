/* ==================================================== rain, snow, dust, film */
const air = { ...U, uCam: { value: V(0, 0, 0) }, uOff: { value: V(0, 0, 0) }, uDir: { value: V(0, -1, 0) }, uLit: { value: .4 }, uPx: { value: 600 }, uLen: { value: .3 } };
const over = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor };
reseed(3);
const rain = (() => { const N = 6500, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1,0,0, 1,0,0, 1,1,0, -1,1,0], 3)); g.setIndex([0,1,2,0,2,3]); g.setAttribute('s', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N*4 }, rnd), 4)); g.instanceCount = N;
  const m = new THREE.ShaderMaterial({ ...over, uniforms: air, vertexShader: `attribute vec4 s;uniform vec3 uOff,uCam,uDir;uniform float uLen,uPx;varying float a;varying vec2 q;void main(){vec3 B=vec3(26.,12.,26.);vec3 p=mod(s.xyz*B+uOff-uCam+B*.5,B)-B*.5+uCam;vec3 dir=normalize(uDir+vec3(s.y-.5,0.,s.z-.5)*.12);vec3 to=uCam-p;float d=length(to);vec3 side=normalize(cross(dir,to));float w=max(.0011,d*.95/uPx);/* never thinner than two pixels: finer lines break up into dots */vec3 o=p+dir*uLen*(.6+.8*s.w)*(position.y-.5)+side*w*position.x;q=position.xy;a=smoothstep(.7,2.,d)*(1.-smoothstep(9.,13.,d))*(.4+.6*s.w)*.58;gl_Position=projectionMatrix*viewMatrix*vec4(o,1.);}`,
    fragmentShader: `varying float a;varying vec2 q;uniform float uLit;void main(){float e=(1.-q.x*q.x)*smoothstep(0.,.3,q.y)*smoothstep(1.,.6,q.y)*a;gl_FragColor=vec4(vec3(.80,.88,.92)*uLit*e,e*.12);}` });
  const r = new THREE.Mesh(g, m); r.frustumCulled = false; r.renderOrder = 8; r.visible = false; scene.add(r); return r; })();
const snowP = (() => { const N = 5200, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N*3), 3)); g.setAttribute('s', new THREE.BufferAttribute(Float32Array.from({ length: N*4 }, rnd), 4));
  const m = new THREE.ShaderMaterial({ ...over, uniforms: air, vertexShader: `attribute vec4 s;uniform vec3 uOff,uCam;uniform float uPx,uTime;varying float a;void main(){vec3 B=vec3(34.,15.,34.);vec3 p=mod(s.xyz*B+uOff*(.7+.6*s.w)+vec3(sin(uTime*1.3+s.x*40.),0.,cos(uTime*1.1+s.z*40.))*.35-uCam+B*.5,B)-B*.5+uCam;vec4 q=viewMatrix*vec4(p,1.);a=smoothstep(.6,2.,-q.z)*(1.-smoothstep(12.,17.,-q.z));gl_Position=projectionMatrix*q;gl_PointSize=clamp(uPx*(.02+.03*s.w)/-q.z,1.2,9.);}`,
    fragmentShader: `varying float a;uniform float uLit;void main(){vec2 p=gl_PointCoord*2.-1.;float e=smoothstep(1.,.2,dot(p,p))*a*.85;gl_FragColor=vec4(vec3(.95,.97,1.)*uLit*1.4*e,e);}` });
  const r = new THREE.Points(g, m); r.frustumCulled = false; r.renderOrder = 8; r.visible = false; scene.add(r); return r; })();
/* sends only the first n entries of a list to the graphics chip */
const freshen = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n*a.itemSize); a.needsUpdate = true; };
/* pooled puffs: dust, spray, tyre smoke, sparks */
const PN = 420, puffs = Array.from({ length: PN }, () => ({ l: 0, m: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, s: 0, g: 0 })); let pi_ = 0;
const puffG = new THREE.BufferGeometry(); for (const [k, n] of [['position', 3], ['c', 4], ['z', 2]]) puffG.setAttribute(k, new THREE.BufferAttribute(new Float32Array(PN*n), n).setUsage(THREE.DynamicDrawUsage));
const puffO = new THREE.Points(puffG, new THREE.ShaderMaterial({ ...over, uniforms: air, vertexShader: 'attribute vec4 c;attribute vec2 z;uniform float uPx;varying vec4 k;varying float r;void main(){k=c;r=z.y;vec4 q=viewMatrix*vec4(position,1.);k.a*=smoothstep(.4,2.,-q.z);gl_Position=projectionMatrix*q;gl_PointSize=min(uPx*z.x/-q.z,380.);}', fragmentShader: 'uniform sampler2D uNoise;varying vec4 k;varying float r;void main(){vec2 p=gl_PointCoord*2.-1.;float n=texture2D(uNoise,gl_PointCoord*.24+r).r*.7+texture2D(uNoise,gl_PointCoord*.7+r).g*.5;float e=smoothstep(1.,.1,dot(p,p))*mix(smoothstep(.2,.85,n),1.,step(9.,r))*k.a;if(e<.003)discard;gl_FragColor=vec4(k.rgb*e,e);}' })); puffO.frustumCulled = false; puffO.renderOrder = 7; scene.add(puffO);
function puff(x, y, z, vx, vy, vz, life, size, grow, col, al, grav = 0) { const p = puffs[pi_ = (pi_+1)%PN]; Object.assign(p, { x, y, z, vx, vy, vz, l: life, m: life, s: size, g: grow, col, al, gr: grav, r: grow < 0 ? 9.5 : Math.random()*8 }); }
function stepPuffs(dt) { const P = puffG.attributes.position.array, C = puffG.attributes.c.array, Z = puffG.attributes.z.array; let i = 0; for (const p of puffs) if ((p.l -= dt) > 0) { p.vy -= p.gr*dt; const d = 1 - dt*(p.gr ? .2 : 1.8); p.vx *= d; p.vz *= d; p.x += p.vx*dt; p.y += p.vy*dt; p.z += p.vz*dt; p.s = Math.max(.01, p.s + Math.max(p.g, 0)*dt); const t = p.l/p.m; P[i*3] = p.x; P[i*3+1] = p.y; P[i*3+2] = p.z; C[i*4] = p.col[0]; C[i*4+1] = p.col[1]; C[i*4+2] = p.col[2]; C[i*4+3] = p.al*Math.min(1, (1-t)*8)*t; Z[i*2] = p.s; Z[i*2+1] = p.r||0; i++; } puffO.visible = i > 0; puffG.setDrawRange(0, i); if (i) for (const k in puffG.attributes) freshen(puffG.attributes[k], i); }
/* skid marks */
const SK = 500, skG = new THREE.BufferGeometry(), skP = new Float32Array(SK*18), skA = new Float32Array(SK*6); skG.setAttribute('position', new THREE.BufferAttribute(skP, 3)); skG.setAttribute('a', new THREE.BufferAttribute(skA, 1)); let ski = 0; const skL = [null, null];
const skO = new THREE.Mesh(skG, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, side: THREE.DoubleSide, vertexShader: 'attribute float a;varying float v;void main(){v=a;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', fragmentShader: 'varying float v;void main(){gl_FragColor=vec4(vec3(.012),v);}' })); skO.frustumCulled = false; skO.renderOrder = 1; scene.add(skO);
function skid(k, x, y, z, nx, nz, a) { const c = [x-nx*.075, y+.02, z-nz*.075, x+nx*.075, y+.02, z+nz*.075], l = skL[k]; if (a <= 0) { skL[k] = null; return; } if (l) { if ((l[0]-c[0])**2 + (l[2]-c[2])**2 < .09) return; const o = ski*18; skP.set([l[0],l[1],l[2], l[3],l[4],l[5], c[0],c[1],c[2], l[3],l[4],l[5], c[3],c[4],c[5], c[0],c[1],c[2]], o); skA.fill(a, ski*6, ski*6+6); ski = (ski+1)%SK; skG.attributes.position.needsUpdate = skG.attributes.a.needsUpdate = true; } skL[k] = c; }
function clearFx() { skA.fill(0); skG.attributes.a.needsUpdate = true; skL[0] = skL[1] = null; for (const p of puffs) p.l = 0; }

/* the final pass: exposure, glow and grade. The glow is read from a picture a quarter of the size and its smaller copies */
const glx = renderer.getContext(), HDR = glx.getExtension('EXT_color_buffer_float') ? { type: THREE.HalfFloatType, format: THREE.RGBFormat, internalFormat: 'R11F_G11F_B10F' } : { type: THREE.HalfFloatType };
const rt = new THREE.WebGLRenderTarget(4, 4, HDR), glow = new THREE.WebGLRenderTarget(4, 4, { ...HDR, depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
const FULL = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const shrink = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture }, px: { value: new THREE.Vector2() } }, vertexShader: FULL,
  fragmentShader: 'varying vec2 u;uniform sampler2D t;uniform vec2 px;void main(){gl_FragColor=vec4(min((texture2D(t,u+px).rgb+texture2D(t,u-px).rgb+texture2D(t,u+px*vec2(1.,-1.)).rgb+texture2D(t,u+px*vec2(-1.,1.)).rgb)*.25,vec3(60.)),1.);}' });
const post = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { t: { value: rt.texture }, b: { value: glow.texture }, res: { value: new THREE.Vector2() }, ex: { value: 1 }, fade: { value: 0 }, sp: { value: 0 }, hurt: { value: 0 } },
  vertexShader: FULL,
  fragmentShader: `varying vec2 u;uniform sampler2D t,b;uniform vec2 res;uniform float ex,fade,sp,hurt;const vec3 Y=vec3(.2126,.7152,.0722);vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
  vec3 T(vec2 p){vec3 c=texture2D(t,p).rgb*ex;return c/(1.+dot(c,Y));}float L(vec3 c){return sqrt(dot(c,Y));}
  // smooths the stair steps along edges, leaves and wires included, for a quarter of what multisampling costs. Works on squeezed colours, so that a lamp does not drown its edge
  vec3 edge(vec2 px){vec3 m=T(u);float M=L(m),a=L(T(u-px)),b=L(T(u+vec2(px.x,-px.y))),c=L(T(u+vec2(-px.x,px.y))),d=L(T(u+px)),lo=min(M,min(min(a,b),min(c,d))),hi=max(M,max(max(a,b),max(c,d)));
    if(hi-lo>max(.02,hi*.07)){vec2 v=vec2(c+d-a-b,a+c-b-d);v=clamp(v/(min(abs(v.x),abs(v.y))+max((a+b+c+d)*.03,.008)),-6.,6.)*px;vec3 n=(T(u-v/6.)+T(u+v/6.))*.5,w=n*.5+(T(u-v*.5)+T(u+v*.5))*.25;float l=L(w);m=l<lo||l>hi?n:w;}
    return m/(max(1.-dot(m,Y),.004)*ex);}
  void main(){vec2 px=1./res,c=u-.5;float r2=dot(c,c);vec3 col=vec3(0.);
    if(sp>.03&&r2>.03){for(int i=0;i<6;i++){float f=float(i)/6.;col+=texture2D(t,u-(c-vec2(0.,.02))*f*sp*(r2-.03)*1.6).rgb;}col/=6.;}else col=edge(px);
    vec3 g=vec3(0.);for(int i=0;i<4;i++){vec2 k=vec2(i<2?-.5:.5,(i==0||i==2)?-.5:.5);g+=textureLod(b,u+k*12.*px,1.4).rgb+textureLod(b,u+k.yx*vec2(-1.,1.)*52.*px,3.4).rgb;}g/=8.;
    col=mix(col,g,.07)+vec3(1.,.72,.48)*max(g-1.1/ex*.55,0.)*.28;col*=ex*1.32*(1.-r2*.55);col=aces(col);
    float y=dot(col,Y);col=mix(vec3(y),col,1.04);col=mix(col*vec3(.96,1.,1.04),col*vec3(1.035,1.,.94),smoothstep(.12,.75,y));col=pow(col,vec3(1./2.2));
    col+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/200.; // hides steps in the sky, too fine to see
    col=mix(col,vec3(.55,.05,.03),hurt*smoothstep(.12,.6,r2)*.7);gl_FragColor=vec4(col*(1.-fade),1.);}` });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), post), postScene = new THREE.Scene(), postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; postScene.add(quad);
/* the picture is as sharp as the graphics chip can manage at 60 a second. Its own clock is read where the browser
   allows it, because the time between frames also holds the page and the screen, which a smaller picture does not help. */
const PIC = { auto: 0, sharp: 1.3, balanced: 1, fast: .7 }, picMax = () => Math.min(devicePixelRatio || 1, 1.5), picFix = () => PIC[opt.pic] || 0;
/* the time one picture may take is a whole number of the screen's own beats, the first above 11 ms: 60 Hz gives 16.7, 90 Hz 11.1, 120 Hz 16.7, 144 Hz 13.9 */
const beat = { ms: 16.7, n: 0, sum: 0 }, budget = () => beat.ms*Math.ceil(10.9/beat.ms);
function seeBeat(gap) { if (gap > 3.5 && gap < beat.ms*.86) { beat.sum += gap; if (++beat.n >= 24) { beat.ms = beat.sum/24; beat.n = beat.sum = 0; } } }
let scale = 1, reach = 1; const chip = { ext: glx.getExtension('EXT_disjoint_timer_query_webgl2'), q: null, on: false, ms: 0, n: 0, js: 0, gap: 16, wait: 0, tried: null };
function chipStart() { if (!chip.ext || chip.q) return; chip.q = glx.createQuery(); glx.beginQuery(chip.ext.TIME_ELAPSED_EXT, chip.q); chip.on = true; }
function chipStop() { if (chip.on) { glx.endQuery(chip.ext.TIME_ELAPSED_EXT); chip.on = false; } }
function chipRead() { if (!chip.q || chip.on || !glx.getQueryParameter(chip.q, glx.QUERY_RESULT_AVAILABLE)) return; if (!glx.getParameter(chip.ext.GPU_DISJOINT_EXT)) { const ms = glx.getQueryParameter(chip.q, glx.QUERY_RESULT)/1e6; chip.ms += (ms - chip.ms)*(chip.n++ < 3 ? .6 : .12); } glx.deleteQuery(chip.q); chip.q = null; }
/* called once a frame while driving; js: milliseconds of page work, gap: milliseconds since the last frame */
function tunePicture(js, gap) { chipRead(); seeBeat(gap); if (gap > 200) return; const F = budget(); chip.js += (js - chip.js)*.05; chip.gap += (gap - chip.gap)*.05; if ((chip.wait -= gap) > 0) return; chip.wait = 900;
  const d = chip.js > F*.72 ? Math.max(.55, reach-.15) : chip.js < F*.5 && reach < 1 ? Math.min(1, reach+.1) : reach; if (d !== reach) { reach = d; chip.wait = 2500; }
  if (picFix()) return; let s = scale;
  if (chip.ext) { if (chip.n < 6) return; if (chip.ms > F*.82) s = scale*Math.max(.78, Math.sqrt(F*.7/chip.ms)); else if (chip.ms < F*.58) s = scale*Math.min(1.14, Math.sqrt(F*.69/chip.ms)); }
  else if (chip.tried) { if (chip.gap > chip.tried.gap*.93) { s = chip.tried.s; chip.floor = s; } chip.tried = null; } // no faster for being smaller: put it back
  else if (chip.gap > F*1.4 && scale > (chip.floor || 0)) { chip.tried = { s: scale, gap: chip.gap }; s = scale*.85; } else if (chip.gap < F*1.05 && scale < 1) s = scale*1.05;
  s = clamp(s, .62, picMax()); if (Math.abs(s/scale-1) < .045) return; scale = s; opt.sc = +s.toFixed(3); chip.n = 0; chip.wait = chip.ext ? 1100 : 2200; resize(); }
/* on a phone held upright the page can be turned a quarter, so the game is always played sideways */
let turned = false; const sideWanted = () => document.body.classList.contains('touch') && (opt.side ?? 1) === 1;
const pt = e => turned ? [e.clientY, innerWidth - e.clientX] : [e.clientX, e.clientY], boxOf = el => { const r = el.getBoundingClientRect(); return turned ? { left: r.top, right: r.bottom, top: innerWidth - r.right, width: r.height, height: r.width } : r; };
function layout() { const W_ = innerWidth, H_ = innerHeight, b = document.body, c = b.classList; turned = sideWanted() && H_ > W_; const w = turned ? H_ : W_, h = turned ? W_ : H_; c.toggle('side', turned); b.style.width = turned ? w + 'px' : ''; b.style.height = turned ? h + 'px' : ''; b.style.setProperty('--vw', w/100 + 'px'); b.style.setProperty('--vh', h/100 + 'px'); c.toggle('nar', w <= 640); c.toggle('mid', w <= 820); c.toggle('low', h <= 520); const t = document.getElementById('bturn'); t.hidden = !c.contains('touch') || W_ > H_; return [w, h]; }
function resize() { if (!innerWidth || !innerHeight) return; const [w, h] = layout(), d = Math.min(picFix() || scale, picMax()), a = Math.max(2, Math.round(w*d)), b = Math.max(2, Math.round(h*d)); camera.aspect = w/h; camera.updateProjectionMatrix(); if (rt.width === a && rt.height === b && canvas.width === a) return;
  renderer.setPixelRatio(1); renderer.setSize(a, b, false); rt.setSize(a, b); glow.setSize(a >> 2 || 1, b >> 2 || 1); post.uniforms.res.value.set(a, b); shrink.uniforms.px.value.set(1/a, 1/b); }
addEventListener('resize', resize);
let lodN = 0;
function draw() { if (lodN++ % 6 === 0) lodStep(); air.uPx.value = rt.height/(2*Math.tan(camera.fov*Math.PI/360)); post.uniforms.ex.value = wx.exp*1.55*(1 + (bolt > .55 || (bolt > .1 && bolt < .3) ? 1.5 : 0));
  chipStart(); renderer.setRenderTarget(rt); renderer.render(scene, camera); quad.material = shrink; renderer.setRenderTarget(glow); renderer.render(postScene, postCam); quad.material = post; renderer.setRenderTarget(null); renderer.render(postScene, postCam); chipStop(); }
