/* ================================================================= core */
const $ = id => document.getElementById(id);
const fail = m => { $('load').classList.remove('off'); $('load').dataset.why = 1; $('loadt').textContent = m; };
await new Promise(r => setTimeout(r, 30));
let renderer;
try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' }); }
catch (e) { fail('This browser could not start WebGL, which the game needs.'); throw e; }
document.body.prepend(renderer.domElement);
const canvas = renderer.domElement;
/* after sleep or a driver restart the graphics chip can forget everything. Progress is saved, so the page simply starts afresh */
canvas.addEventListener('webglcontextlost', () => { fail('The graphics chip was reset. One moment…'); setTimeout(fail, 8000, 'The graphics chip was reset. Open the page again to carry on.'); }); canvas.addEventListener('webglcontextrestored', () => location.reload());
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.debug.checkShaderErrors = location.search.includes('debug'); // asking for the log makes the page wait for every shader
/* matt surfaces see only a blur of the sky, which is the diffuse light already looked up: half the sky reads for the whole landscape */
THREE.ShaderChunk.lights_fragment_maps = THREE.ShaderChunk.lights_fragment_maps.replace('radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );', 'radiance += material.roughness > .72 ? iblIrradiance * RECIPROCAL_PI : getIBLRadiance( geometryViewDir, geometryNormal, material.roughness );');
/* every lit thing asks the map of 28_carve.js whether the sun reaches it past the mountains, and how much sky there is to see. Haze thickens with distance, blue first */
const LIT = { uSunMap: { value: (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 255, 255]), 1, 1); t.needsUpdate = true; return t; })() }, uSunO: { value: new THREE.Vector4() }, uCld: { value: null }, uLitS: { value: 0 }, uLitW: { value: new THREE.Vector2() } };
{ const C = THREE.ShaderChunk, put = (k, a, b) => { if (!C[k].includes(a)) console.warn('light: ' + k); C[k] = C[k].replace(a, b); };
  C.lights_pars_begin += '\nuniform sampler2D uSunMap;uniform vec4 uSunO;uniform sampler2D uCld;uniform vec2 uLitW;uniform float uLitS;vec2 litAt(vec3 v){vec3 w=(vec4(v,0.)*viewMatrix).xyz+cameraPosition;vec2 l=texture2D(uSunMap,(w.xz-uSunO.xy)*uSunO.z).ba;l.x*=mix(1.,smoothstep(.34,.60,texture2D(uCld,(w.xz+uLitW)/6100.).r),uLitS);return l;}\n';
  put('lights_fragment_begin', 'vec3 geometryPosition = - vViewPosition;', 'vec3 geometryPosition = - vViewPosition;\nvec2 gLit = litAt( geometryPosition );'); put('lights_fragment_begin', 'getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );directLight.color *= gLit.x;');
  put('lights_fragment_maps', 'iblIrradiance += getIBLIrradiance( geometryNormal );', 'iblIrradiance += getIBLIrradiance( geometryNormal ) * ( .25 + .75 * gLit.y );');
  C.fog_vertex = '#ifdef USE_FOG\nvFogDepth = length( mvPosition.xyz );\n#endif'; C.fog_fragment = '#ifdef USE_FOG\n{ vec3 ft = exp( - vFogDepth * fogDensity * mix( vec3( .88, 1.32, 2.26 ), vec3( 1.32 ), smoothstep( 2e-4, 1.36e-3, fogDensity ) ) ); gl_FragColor.rgb = gl_FragColor.rgb * ft + fogColor * ( 1. - ft ); }\n#endif';
  Object.defineProperty(THREE.Material.prototype, 'onBeforeCompile', { get() { return this._obc || litUp; }, set(f) { const w = function (s, r) { f.call(this, s, r); litUp(s); }; w.toString = () => f.toString(); this._obc = w; } }); }
function litUp(s) { Object.assign(s.uniforms, LIT); }
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xffffff, .001);
const camera = new THREE.PerspectiveCamera(50, 1, .25, 26000);
let seed = 7;
const reseed = s => { seed = (s * 7919 + 13) % 2147483647 || 1; };
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
const rr = (a, b) => a + (b - a) * rnd(), pick = a => a[rnd() * a.length | 0];
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const wrap = a => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const V = (x, y, z) => new THREE.Vector3(x, y, z);

function noiseTex(N = 256) { // tileable: R broad, G medium, B fine, A white
  const layer = (f, oct) => { const out = new Float32Array(N * N); let amp = 1;
    for (let o = 0; o < oct; o++, f *= 2, amp *= .5) { const g = Float32Array.from({ length: f * f }, rnd);
      for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = x / N * f, v = y / N * f, i = u | 0, j = v | 0; let a = u - i, b = v - j; a = a*a*(3-2*a); b = b*b*(3-2*b); const i1 = (i+1)%f, j1 = (j+1)%f;
        out[y*N+x] += amp * ((g[j*f+i]*(1-a)+g[j*f+i1]*a)*(1-b) + (g[j1*f+i]*(1-a)+g[j1*f+i1]*a)*b); } }
    let lo = 9, hi = -9; for (const v of out) { lo = Math.min(lo, v); hi = Math.max(hi, v); } return out.map(v => (v-lo)/(hi-lo)); };
  const a = layer(4, 5), b = layer(16, 4), c = layer(64, 2), d = new Uint8Array(N*N*4);
  for (let i = 0; i < N*N; i++) { d[i*4] = a[i]*255; d[i*4+1] = b[i]*255; d[i*4+2] = c[i]*255; d[i*4+3] = rnd()*255; }
  const t = new THREE.DataTexture(d, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
const U = { uNoise: { value: noiseTex() }, uTime: { value: 0 }, uScroll: { value: 0 }, uWipe: { value: 0 }, uPaint: { value: new THREE.Color() }, uTaxi: { value: 1 }, uRain: { value: 0 }, uCan: { value: .3 },
  uWet: { value: 0 }, uSnow: { value: 700 }, uSnowRoad: { value: 0 }, uG1: { value: new THREE.Color() }, uG2: { value: new THREE.Color() }, uLod: { value: 118 } };
LIT.uCld.value = U.uNoise.value; Object.assign(U, LIT, { uShade: LIT.uLitS, uWind: LIT.uLitW, uSunL: { value: new THREE.Color() }, uAmb: { value: new THREE.Color() }, uHz: { value: new THREE.Color() }, uHaze: { value: 1 } });

/* gradient noise, -1..1 */
const PG = new Float32Array(512), PI_ = new Uint8Array(512);
{ reseed(99); const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = rnd() * (i + 1) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) PI_[i] = p[i & 255]; for (let i = 0; i < 256; i++) { const a = rnd() * 6.2832; PG[i*2] = Math.cos(a); PG[i*2+1] = Math.sin(a); } }
function n2(x, y) { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, I = i & 255, J = j & 255, a = PI_[I] + J, b = PI_[I + 1] + J, f = u*u*u*(u*(u*6-15)+10), g = v*v*v*(v*(v*6-15)+10);
  const q = (h, x, y) => { h = PI_[h & 511] * 2; return PG[h] * x + PG[h+1] * y; };
  return 1.5 * lerp(lerp(q(a, u, v), q(b, u-1, v), f), lerp(q(a+1, u, v-1), q(b+1, u-1, v-1), f), g); }

/* ------------------------------------------------------------ sky, light */
const SKY = { uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uGnd: { value: new THREE.Color() }, uSun: { value: V(0, 1, 0) }, uSunC: { value: new THREE.Color() }, uCloud: { value: .5 }, uCloudC: { value: new THREE.Color() }, uStar: { value: 0 }, uNoise: U.uNoise, uTime: U.uTime };
const skyMat = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SKY,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*modelViewMatrix*vec4(position,1.)).xyww;}', // drawn last, at the far plane, so hidden sky costs nothing
  fragmentShader: `uniform sampler2D uNoise,uClouds;uniform vec3 uTop,uHor,uGnd,uSun,uSunC,uCloudC;uniform float uCloud,uStar,uTime,uFair;varying vec3 d;
  float h(vec3 p){p=fract(p*vec3(443.9,397.3,491.2));p+=dot(p,p.yxz+19.19);return fract((p.x+p.y)*p.z);}
  void main(){vec3 n=normalize(d);float y=n.y;vec3 c=mix(uHor,uTop,1.-exp(-max(y,0.)*3.6));c=mix(c,uGnd,smoothstep(0.,-.12,y));
    float s=max(dot(n,uSun),0.),m=0.;c+=uSunC*(pow(s,1400.)*24.+pow(s,60.)*.16+pow(s,8.)*.07*exp(-max(y,0.)*2.));
    if(uFair>0.){ // clouds that were marched through as volumes, turned so that they are lit from where the sun stands
      if(y>.002){float a=atan(n.z,n.x)-atan(uSun.z,uSun.x)+uTime*.00012,u=fract(a/6.2831853+1.),v=min(pow(y/.70,1./1.35),.995);vec2 e=vec2(u,v*.5),w=vec2(fwidth(a),fwidth(v)*.5);if(w.x>1.)w.x=.0004;else w.x/=6.2831853;
        float t=textureGrad(uClouds,e,vec2(w.x,0.),vec2(0.,w.y)).r,l=textureGrad(uClouds,vec2(e.x,clamp(e.y,.001,.498)+.5),vec2(w.x,0.),vec2(0.,w.y)).r*1.6;m=smoothstep(.02,.98,t)*uFair*smoothstep(.70,.60,y);vec3 k=uCloudC*(uSunC*l*.92+uTop*.35+uHor*.24);c=mix(c,mix(k,uHor,.45*exp(-y*14.)),m);}
    }else{vec2 p=n.xz/(max(y,0.)+.16);float k=texture2D(uNoise,p*.045+uTime*.0009).r*.62+texture2D(uNoise,p*.15-uTime*.0006).g*.30+texture2D(uNoise,p*.6).b*.08;
      m=smoothstep(1.02-uCloud,1.30-uCloud*.8,k+.22)*smoothstep(.0,.16,y);float lit=.72+.5*smoothstep(.75,.3,k)+pow(s,8.)*.5;c=mix(c,uCloudC*lit,m*.9);}
    if(uStar>0.&&y>0.){vec3 g=floor(n*190.),f=n*190.-g-.5;float st=step(.9972,h(g))*smoothstep(.62,.12,length(f))*1.5;c+=uStar*st*(1.-m)*vec3(.8,.88,1.)*(.4+.6*h(g+3.));}
    gl_FragColor=vec4(c,1.);}` });
/* the picture of tools/clouds.py: light above, thickness below, both grey */
SKY.uClouds = { value: U.uNoise.value }; SKY.uFair = { value: 0 }; const cloudPic = (async () => { const i = new Image(); i.src = ASSET.clouds; await i.decode(); const t = new THREE.Texture(i); t.format = THREE.RedFormat; t.internalFormat = 'R8'; t.wrapS = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; SKY.uClouds.value = t; })().catch(e => console.warn('clouds', e));
const sky = new THREE.Mesh(new THREE.SphereGeometry(20000, 40, 24), skyMat); sky.renderOrder = 9; sky.frustumCulled = false; scene.add(sky);
const sun = new THREE.DirectionalLight(0xffffff, 3); sun.castShadow = true; const SHADE = { r: 42, n: 1152 }; /* metres each way, and pixels */ sun.shadow.mapSize.set(SHADE.n, SHADE.n); sun.shadow.bias = -.0007; sun.shadow.normalBias = .07;
{ const c = sun.shadow.camera; c.left = c.bottom = -SHADE.r; c.right = c.top = SHADE.r; c.near = 1; c.far = 260; } scene.add(sun, sun.target);
const lamp = new THREE.SpotLight(0xffdca8, 0, 95, .52, .75, 1.7); scene.add(lamp, lamp.target);
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;

/* weather and time of day */
const W = {
  morning: { n: 'Clear morning', hz: 1, sun: [-.62, .50, -.35], sc: '#ffeed8', si: 3.7, top: '#2f5f9e', hor: '#9db8d6', gnd: '#5f6f62', cloud: .38, cc: '#ffffff', fog: '#b4cddd', fd: .00034, env: .85, exp: .62 },
  autumn: { n: 'Bright autumn noon', hz: .8, sun: [-.50, .66, .40], sc: '#fff3e2', si: 3.8, top: '#28599c', hor: '#9fbad6', gnd: '#6f6a50', cloud: .30, cc: '#ffffff', fog: '#bfd2dc', fd: .00030, env: .85, exp: .60, dry: 1 },
  evening: { n: 'Golden evening', hz: 1.9, sun: [-.86, .24, .30], sc: '#ffb066', si: 4.2, top: '#40659a', hor: '#f3c190', gnd: '#6a5848', cloud: .52, cc: '#ffd9b4', fog: '#e2b48c', fd: .00055, env: .80, exp: .66, lamps: .5 },
  rain: { n: 'Monsoon rain', sun: [-.3, .85, .2], sc: '#cfdde2', si: .7, top: '#6d7f88', hor: '#93a4aa', gnd: '#46504c', cloud: .95, cc: '#8f9fa6', fog: '#8d9ea4', fd: .0042, env: .95, exp: .74, wet: 1, rain: 1, lamps: 1 },
  fog: { n: 'Thick fog', sun: [-.4, .6, .2], sc: '#e6e9e6', si: .9, top: '#a9b4b6', hor: '#bcc5c5', gnd: '#6d7672', cloud: .9, cc: '#c3cbcb', fog: '#b4bebe', fd: .0125, env: .95, exp: .66, wet: .55, lamps: 1 },
  night: { n: 'Moonlit night', hz: 1.2, sun: [-.5, .62, -.4], sc: '#9db8e8', si: .42, top: '#050b1c', hor: '#152238', gnd: '#070b10', cloud: .30, cc: '#1c2940', fog: '#111c2e', fd: .0011, env: .9, exp: 1.25, lamps: 1, star: 1.2, night: 1 },
  snow: { n: 'Snowfall', sun: [-.4, .7, .25], sc: '#e8f0f6', si: 1.2, top: '#8fa1b0', hor: '#c3ced6', gnd: '#8d979c', cloud: .9, cc: '#c9d3da', fog: '#b9c5ce', fd: .0040, env: .9, exp: .62, wet: .35, snowing: 1, road: .55, lamps: 1 },
};
let wx = W.morning; const GAIN = 2.24; // the maps of the land hold true colours, which are darker than the paint of the older things
function applyWeather(k, snowline) {
  wx = W[k]; const C = (u, v) => u.value.set(v);
  C(SKY.uTop, wx.top); C(SKY.uHor, wx.hor); C(SKY.uGnd, wx.gnd); C(SKY.uSunC, wx.sc); if (wx.rain || k === 'fog' || wx.snowing) SKY.uSunC.value.multiplyScalar(.05); C(SKY.uCloudC, wx.cc);
  if (wx.night) SKY.uSunC.value.multiplyScalar(.30);
  SKY.uCloud.value = wx.cloud; SKY.uFair.value = wx.hz && !wx.night ? wx.fair ?? 1 : 0; SKY.uStar.value = wx.star || 0; SKY.uSun.value.set(...wx.sun).normalize();
  sun.color.set(wx.sc); sun.intensity = wx.si; scene.environmentIntensity = wx.env; const hz = U.uHaze.value = wx.hz || wx.fd*.63/3.4e-5; if (wx.hz) scene.fog.color.copy(SKY.uHor.value); else scene.fog.color.set(wx.fog); scene.fog.density = hz*3.4e-5; U.uHz.value.copy(scene.fog.color);
  U.uSunL.value.copy(sun.color).multiplyScalar(wx.si/Math.PI*GAIN); U.uAmb.value.copy(SKY.uTop.value).multiplyScalar(.5*wx.env*GAIN).add(new THREE.Color().copy(SKY.uHor.value).multiplyScalar(.3*wx.env*GAIN)); U.uShade.value = wx.hz && !wx.night ? .75 : 0;
  U.uWet.value = wx.wet || 0; U.uRain.value = wx.rain ? 1 : (wx.wet ? .25 : 0); U.uSnow.value = snowline; U.uSnowRoad.value = wx.road || 0;
  U.uG1.value.set(wx.dry ? '#6b5a2c' : '#3a3f22'); U.uG2.value.set(wx.dry ? '#8a7038' : '#5d5c33');
  lamp.intensity = wx.lamps ? (wx.night ? 1500 : 420 * wx.lamps) : 0; lamp.visible = !!wx.lamps;
  const e = new THREE.Scene(); const m = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), skyMat); e.add(m); if (envRT) envRT.dispose(); envRT = pmrem.fromScene(e, .015, 1, 100); scene.environment = envRT.texture;
}
const cv = (w, h, f, srgb = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
