"""One valley side, 20 km by 20 km, worn down by rivers and landslides for a few million years. x: away from the river, y: along it (wraps round).
   python massif.py kind out.npy [n]"""
import numpy as np, numba as nb, math, sys, time
@nb.njit(cache=True, fastmath=True)
def flood(z, nx, ny, order, zf):                       # fills hollows from the two edges inward; order runs from downstream to upstream
    n = nx*ny; heap = np.empty(n+8, np.int64); key = np.empty(n+8, np.float64); m = 0; seen = np.zeros(n, np.uint8); k = 0
    def _(): pass
    for i in (0, nx-1):
        for j in range(ny):
            o = i*ny+j; zf[o] = z[o]; seen[o] = 1; c = m; m += 1; v = zf[o]
            while c > 0:
                p = (c-1) >> 1
                if key[p] <= v: break
                key[c] = key[p]; heap[c] = heap[p]; c = p
            key[c] = v; heap[c] = o
    while m > 0:
        o = heap[0]; order[k] = o; k += 1; m -= 1; v = key[m]; w = heap[m]; c = 0
        while True:
            l = 2*c+1
            if l >= m: break
            if l+1 < m and key[l+1] < key[l]: l += 1
            if key[l] >= v: break
            key[c] = key[l]; heap[c] = heap[l]; c = l
        key[c] = v; heap[c] = w
        i = o//ny; j = o-i*ny
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                if a == 0 and b == 0: continue
                I = i+a
                if I < 0 or I >= nx: continue
                q = I*ny+(j+b) % ny
                if seen[q]: continue
                seen[q] = 1; zf[q] = max(z[q], zf[o]+1e-3); v = zf[q]; c = m; m += 1
                while c > 0:
                    p = (c-1) >> 1
                    if key[p] <= v: break
                    key[c] = key[p]; heap[c] = heap[p]; c = p
                key[c] = v; heap[c] = q
    return k
DI = np.array([1, 1, 0, -1, -1, -1, 0, 1, 2, 1, -1, -2, -2, -1, 1, 2]); DJ = np.array([0, 1, 1, 1, 0, -1, -1, -1, 1, 2, 2, 1, -1, -2, -2, -1]); DD = np.hypot(DI, DJ)
@nb.njit(cache=True, fastmath=True)
def step(z, nx, ny, dx, U, K, Sc, m, dt, rain, seed, area, recv, zf, order):
    np.random.seed(seed); n = nx*ny
    for o in range(ny, n-ny): z[o] += U[o]*dt
    flood(z, nx, ny, order, zf)
    for i in range(nx):
        for j in range(ny):
            o = i*ny+j; recv[o] = o
            if i == 0 or i == nx-1: continue
            z[o] = zf[o]; best = 0.
            for a in (-1, 0, 1):
                for b in (-1, 0, 1):
                    if a == 0 and b == 0: continue
                    q = (i+a)*ny+(j+b) % ny; s = zf[o]-zf[q]
                    if a != 0 and b != 0: s = s/(1.+np.random.random()*1.0) if False else s/(2.-np.random.random())    # so that valleys do not favour eight directions
                    if s > best: best = s; recv[o] = q
    for o in range(n): area[o] = rain[o]
    for k in range(n-1, -1, -1):
        o = order[k]; r = recv[o]
        if r != o: area[r] += area[o]
    for k in range(n):
        o = order[k]; r = recv[o]
        if r == o: continue
        d = dx if (o//ny == r//ny or (o % ny) == (r % ny)) else dx*1.41421356
        F = K[o]*dt*area[o]**m/d; z[o] = (z[o]+F*z[r])/(1+F); i = o//ny; j = o-i*ny; lim = 1e9
        for e in range(16):                               # the slope may not be steeper than the ground holds, in any of 16 directions
            I = i+DI[e]
            if I < 0 or I >= nx: continue
            q = I*ny+(j+DJ[e]) % ny
            if zf[q] < zf[o]: v = z[q]+Sc[o]*dx*DD[e]; lim = min(lim, v)
        if z[o] > lim: z[o] = lim
def tile(nx, ny, cx, cy, sd, oct=5, gain=.5):         # smooth noise, wraps along y
    r = np.random.default_rng(sd); o = np.zeros((nx, ny)); a = 1.; t = 0
    for k in range(oct):
        gx, gy = cx*2**k, cy*2**k; g = r.standard_normal((gx+2, gy)); u = np.arange(nx)/nx*gx; v = np.arange(ny)/ny*gy; i = u.astype(int); j = v.astype(int); f = u-i; h = v-j; f = (f*f*(3-2*f))[:, None]; h = (h*h*(3-2*h))[None]
        o += a*((g[i][:, j % gy]*(1-h)+g[i][:, (j+1) % gy]*h)*(1-f)+(g[i+1][:, j % gy]*(1-h)+g[i+1][:, (j+1) % gy]*h)*f); t += a*a; a *= gain
    return o/math.sqrt(t)
KIND = { # ks: how steep rivers stand, sc: steepest slope loose ground holds, top: extra for the high rock faces, wall: steepness the glacier left, bed: thickness of hard and soft layers
  'alpine': dict(ks=235, sc=.90, top=1.05, wall=1.75, fan=130, cut=1500, bed=(210, 74), hard=.80, m=.45, seed=5, it=(100, 44), peak=5600),
  'desert': dict(ks=200, sc=.76, top=.75, wall=1.25, fan=190, cut=1300, bed=(150, 52), hard=.95, m=.45, seed=12, it=(100, 44), peak=5600),
  'green': dict(ks=120, sc=.70, top=.35, wall=.95, fan=120, cut=900, bed=(300, 110), hard=.45, m=.45, seed=31, it=(90, 40), peak=4600)}
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def make(kind, N=512, L=14336., log=0):
    from scipy.ndimage import distance_transform_edt as edt, map_coordinates as mc
    c = KIND[kind]; dx = L/N; cut = int(c['cut']/dx); ny = N; sd = c['seed']; rng = np.random.default_rng(sd); pk = c['peak']; U0 = 1e-3; K0 = U0/c['ks']; dt = 4e4; t = 0.; t0 = time.time(); full = N+cut
    FX = (np.arange(full)*dx)[:, None]*np.ones((1, ny)); top = L+c['cut']; allz = np.abs(tile(full, ny, 6, 6, sd+1))*40+rng.random((full, ny))*5+30*np.minimum(FX, top-FX)/L; BU = U0*(.45+.80*ss(0, pk, FX)*ss(top+500, pk+1500, FX))*np.exp(.34*tile(full, ny, 3, 3, sd+2, 3)); FO = 420*tile(full, ny, 2, 2, sd+3, 3); SO = tile(full, ny, 8, 8, sd+4, 4)
    def size(o):
        nonlocal nx, n, x, Uf, fold, soft, rain, area, recv, zf, order, zz
        nx = full-o; n = nx*ny; x = FX[:nx]; Uf = BU[o:]; fold = FO[o:]+.16*o*dx; soft = SO[o:]; rain = np.full(n, dx*dx); recv = np.zeros(n, np.int64); zf = np.zeros(n); order = np.zeros(n, np.int64)
    nx = n = 0; x = Uf = fold = soft = rain = area = recv = zf = order = zz = None; size(0); area = np.zeros(n); zz = allz.ravel().astype(np.float64)
    def lay(h):
        s = h-U0*t+.16*x+fold; b1, b2 = c['bed']; return np.tanh(1.8*(np.sin(s/b1*2*np.pi)*.62+np.sin(s/b2*2*np.pi+1.3)*.38))*c['hard']
    n1, n2 = c['it']
    for k in range(n1+n2):
        late = k >= n1
        if k == n1: # the ice age: a trough down the main valley, and wide floors with steep walls in every bigger side valley
            h = zz.reshape(nx, ny)[cut:]; A = area.reshape(nx, ny)[cut:]/1e6; size(cut); area = np.zeros(n); P = lambda a: np.concatenate([a[:, -N//4:], a, a[:, :N//4]], 1); m = (A > 1.1) & (x > 200); hp, ap = P(h), P(A); d, (I, J) = edt(~P(m), return_indices=True); d = d*dx; H = hp[I, J]; W = np.minimum(330, 55+75*np.sqrt(ap[I, J])); cap = H+15+.10*d+c['wall']*.92*np.maximum(0, d-W)*ss(0, 160, d-W); cap = cap[:, N//4:N//4+N]
            def smin(a, b, k): q = np.clip(.5+.5*(b-a)/k, 0, 1); return a*q+b*(1-q)-k*q*(1-q)
            h2 = np.where(h > cap-200, smin(h, cap, 70), h); e = x+130*tile(nx, ny, 9, 9, sd+9, 2)*ss(0, 500, x); f = .06*e+c['fan']*(1-np.exp(-np.maximum(e, 0)**2/(2*330.**2)))+c['wall']*np.maximum(0, e-380)*ss(330, 640, e); h2 = smin(h2, np.maximum(f, .02*x), 90); h2 = np.maximum(h2, .004*x+rng.random((nx, ny))*2); h2[0] = 0; h2[-1] = 0; zz = h2.ravel().copy()
        D = dt*(.16 if late else 1.); t += D if not late else 0; h = zz.reshape(nx, ny); l = lay(h); K = K0*np.exp(-.75*l+.30*soft)*(1.9 if late else 1.); hi = ss(700, 2100, h); Sc = c['sc']*np.exp(.50*l)+c['top']*hi+.10*soft
        if late: Sc = np.maximum(Sc, (c['wall']*(1+.30*l+.10*soft))*ss(230, 420, h))
        step(zz, nx, ny, dx, (Uf*(0. if late else 1.)).ravel(), K.ravel(), np.clip(Sc, .42, 2.7).ravel(), c['m'], D, rain, 1000+k, area, recv, zf, order)
        if k % 6 == 5 and not late: h = zz.reshape(nx, ny); h[1:-1] += .03*(np.roll(h, 1, 1)[1:-1]+np.roll(h, -1, 1)[1:-1]+h[2:]+h[:-2]-4*h[1:-1])
        if log and k % log == 0: print(k, 'top', int(zz.max()), f'{time.time()-t0:.1f}s', flush=True)
    h = zz.reshape(nx, ny); y = np.ones((nx, 1))*(np.arange(ny)*dx)[None]; edge = ss(0, 700, x)*ss(0, 700, L-x); wx = edge*(60*tile(nx, ny, 6, 6, 71, 2)+26*tile(nx, ny, 22, 22, 72, 2)); wy = edge*(60*tile(nx, ny, 6, 6, 73, 2)+26*tile(nx, ny, 22, 22, 74, 2)); P = np.pad(h, ((0, 0), (8, 8)), mode='wrap'); h = mc(P, [(x+wx)/dx, (y+wy)/dx+8], order=3, mode='nearest')
    return np.maximum(h, 0), area.reshape(nx, ny), dx
def pack(z):
    """whole metres, each as the difference from what its neighbours foretell, low bytes before high ones: assets/<kind>.z"""
    import zlib; q = np.round(z).astype(np.int32); p = np.pad(q, ((1, 0), (1, 0))); d = p[1:, 1:]-p[:-1, 1:]-p[1:, :-1]+p[:-1, :-1]; c = ((d << 1) ^ (d >> 31)).astype('<u2').ravel(); return zlib.compress((c & 255).astype('u1').tobytes()+(c >> 8).astype('u1').tobytes(), 9)
if __name__ == '__main__':
    import cv2
    kind, out = sys.argv[1:3]; z, A, dx = make(kind); open(out+'.z', 'wb').write(pack(z)); g = np.gradient(z, dx); s = np.hypot(*g); r = z.max(1); print(kind, 'height', int(z.max()), 'slope', np.degrees(np.arctan(s)).mean().round(1), 'crest per km', [int(r[int(k*1000/dx)]) for k in range(1, 14)])
    l = np.array([-.5, -.6, .62]); l /= np.linalg.norm(l); nn = np.dstack([-g[0], -g[1], np.ones_like(z)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True); sh = np.clip((nn*l).sum(2), 0, 1); cv2.imwrite(out+'.png', (np.clip(.12+.95*sh, 0, 1)*255).astype('u1'))
