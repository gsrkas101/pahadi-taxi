"""Fair-weather clouds all round the sky, marched through as real volumes.   python tools/clouds.py [width height look.png] -> assets/clouds.webp
The picture runs once round the horizon, the sun stands at its left edge. Upper half: how much sun reaches the cloud, lower half: how thick it is."""
import numpy as np, numba as nb, math, sys, os, time
from PIL import Image
nb.set_num_threads(6); OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'clouds.webp'); COV = float(os.environ.get('COV', .70)); OX = float(os.environ.get('OX', 3.3)); T64 = np.random.default_rng(3).random((64, 64, 64)).astype('f4')
@nb.njit(fastmath=True, inline='always')
def vn(T, x, y, z):
    ix, iy, iz = math.floor(x), math.floor(y), math.floor(z); u, v, w = x-ix, y-iy, z-iz; u = u*u*(3-2*u); v = v*v*(3-2*v); w = w*w*(3-2*w); a, b, c = int(ix) & 63, int(iy) & 63, int(iz) & 63; A, B, C = (a+1) & 63, (b+1) & 63, (c+1) & 63
    return ((T[a, b, c]*(1-u)+T[A, b, c]*u)*(1-v)+(T[a, B, c]*(1-u)+T[A, B, c]*u)*v)*(1-w)+((T[a, b, C]*(1-u)+T[A, b, C]*u)*(1-v)+(T[a, B, C]*(1-u)+T[A, B, C]*u)*v)*w
B0, TOP = 1700., 3500.
@nb.njit(fastmath=True)
def dens(T, x, y, z, o, cov, ox):                      # y is up
    if y < B0 or y > TOP: return 0.
    h = (y-B0)/(TOP-B0); w = vn(T, x/4600+ox, z/4600+9.1, 1.5)*.66+vn(T, x/1800+1.2, z/1800+5.2, 7.5)*.34; pf = min(h/.08, 1.)*(1-h)**.55; c = w-cov+.13*(pf-.62)
    if c < -.17: return 0.
    s = 0.; a = .5; f = 1/640.
    for k in range(o): s += a*(1-abs(2*vn(T, x*f+k*7.7, z*f+k*3.1, y*f*1.15+k*5.3)-1)); a *= .53; f *= 2.13
    return max(0., (c*2.7+(s-.60)*.95)*pf)*.022
@nb.njit(parallel=True, fastmath=True)
def render(T, w, h, se, cov, ox, J):
    S = np.zeros((h, w), np.float32); O = np.zeros((h, w), np.float32); cs, ss = math.cos(se), math.sin(se)
    for j in nb.prange(h):
        y = .70*((h-1-j+.5)/h)**1.35; r = math.sqrt(1-y*y); t0 = B0/max(y, .01); t1 = min(TOP/max(y, .01), 52000.)
        if t0 > 48000.: continue
        for i in range(w):
            a = (i+.5)/w*2*math.pi; dx, dz = r*math.cos(a), r*math.sin(a); n = 90; st = (t1-t0)/n; t = t0+J[j & 63, i & 63]*st; tr = 1.; L = 0.; al = 0.; mu = dx*cs+y*ss; ph = .55*(1-.36)/(1+.36-1.2*mu)**1.5+.45*(1-.09)/(1+.09+.6*mu)**1.5; ph = min(ph, 2.2)
            for k in range(n):
                px, py, pz = dx*t, y*t, dz*t; d = dens(T, px, py, pz, 6, cov, ox)
                if d > 1e-5:
                    od = 0.; q = 45.
                    for m in range(5): od += dens(T, px+cs*q, py+ss*q, pz, 4, cov, ox)*q*.9; q *= 1.95
                    li = (.45+.55*ph)*(math.exp(-od)*.74+.46*math.exp(-od*.22)+.24*math.exp(-od*.05)); b = 1-math.exp(-d*st); far = math.exp(-t/34000.); L += tr*b*li; al += tr*b*far; tr *= 1-b
                    if tr < .012: break
                t += st
            if 1-tr > .003: S[j, i] = L/(1-tr); O[j, i] = al
    return S, O
t = time.time(); w, h = (int(v) for v in (sys.argv[1:3] or (4096, 512))); S, O = render(T64, w, h, math.radians(36), COV, OX, np.random.default_rng(1).random((64, 64)).astype('f4'))
# thin ice cloud far above, combed by the wind
from scipy.ndimage import map_coordinates as mc, gaussian_filter as gf
R = np.random.default_rng(9).standard_normal((256, 256)); j, i = np.mgrid[0:h, 0:w]; y = .70*((h-1-j+.5)/h)**1.35; a = (i+.5)/w*2*np.pi; k = np.sqrt(1-y*y)/(y+.10); X, Z = np.cos(a)*k, np.sin(a)*k; u, v = X*.80+Z*.60, Z*.80-X*.60; f = sum(mc(R, [(u*1.5*2**q+.35*np.sin(v*1.7*1.6**q)) % 256, (v*5.2*2**q) % 256], order=3, mode='grid-wrap')*.56**q for q in range(6)); lo = mc(R, [(u*.55+40) % 256, (v*.8+90) % 256], order=3, mode='grid-wrap'); ci = np.clip((f*.5+lo*.75-.35)/2.6, 0, 1)**1.25*.62*np.clip(y/.05, 0, 1)
A = O+(1-O)*ci; S = np.where(A > .002, (S*O+(1-O)*ci*1.0)/np.maximum(A, .002), .6); s = gf(S, (.5, .5)); A = np.clip(gf(A, (.5, .5)), 0, 1); print('covered', (O > .5).mean().round(3), 'light', np.percentile(S[O > .5], [2, 50, 98]).round(2), f'{time.time()-t:.0f}s')
o = np.vstack([np.clip(s/1.6, 0, 1), A]); Image.fromarray((o*255).round().astype('u1')).save(OUT, quality=72, method=6); print(os.path.getsize(OUT)//1024, 'KB')
if len(sys.argv) > 3: sky = np.array([.30, .45, .70])*(.35+.65*np.exp(-y*2.5))[..., None]; im = sky*(1-A[..., None])+A[..., None]*(s[..., None]*np.array([1., .95, .88])*.62+.20*np.array([.6, .8, 1.])); im = Image.fromarray((np.clip(im, 0, 1)**(1/2.2)*255).astype('u1')); im = im.resize((w*1024*2//w, h*2048//w)); q = Image.new('RGB', (1024, 2*im.size[1])); q.paste(im.crop((0, 0, 1024, im.size[1])), (0, 0)); q.paste(im.crop((1024, 0, 2048, im.size[1])), (0, im.size[1])); q.save(sys.argv[3])
