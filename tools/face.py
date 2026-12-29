"""A rock face seen from the front, 512 px, tiles both ways: ribs and gullies cut by water, broken along flat cracks. -> face.webp (grey height)"""
import numpy as np, math, cv2, sys
from massif import step, tile, ss
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
def facets(n, k, seed, tall=1.7):                       # flat planes that meet at sharp creases, a little taller than wide
    from scipy.interpolate import LinearNDInterpolator as LI
    r = np.random.default_rng(seed); p = r.random((k, 2)); v = r.standard_normal(k); P = np.concatenate([p+[a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)]); V = np.tile(v, 9); m = (P > -.35).all(1) & (P < 1.35).all(1); P, V = P[m], V[m]; A = np.array([1/tall, 1.]); g = (np.arange(n)+.5)/n; w = .35/math.sqrt(k)
    X, Y = np.meshgrid(g, g, indexing='ij'); X = X+w*tile(n, n, 8, 8, seed+5, 4); Y = Y+w*tile(n, n, 8, 8, seed+6, 4); return LI(P*A, V)(np.dstack([X*A[0], Y*A[1]]))
def main():
    N = 512; M = 720; nx, ny = M, N; n = nx*ny; slope = 1.15; x = (np.arange(M)*1.)[:, None]*np.ones((1, N))
    wob = tile(M, N, 7, 5, 3, 4)*16+tile(M, N, 26, 20, 4, 3)*4; z = (x*slope+wob+np.random.default_rng(1).random((M, N))).ravel(); area = np.zeros(n); recv = np.zeros(n, np.int64); zf = np.zeros(n); order = np.zeros(n, np.int64); rain = np.ones(n); soft = tile(M, N, 12, 10, 8, 4)
    for k in range(60):
        h = z.reshape(M, N); l = np.tanh(2*(np.sin(h/41*2*np.pi+2*soft)*.6+np.sin(h/17*2*np.pi+1)*.4)); K = .0125*np.exp(-.55*l+.35*soft); Sc = np.clip(1.75*np.exp(.35*l+.12*soft), .8, 4.); step(z, nx, ny, 1., np.full(n, slope*.8), K.ravel(), Sc.ravel(), .42, 1., rain, k, area, recv, zf, order)
    h = z.reshape(M, N); h = h-x*np.polyfit(x[:, 0], h.mean(1), 1)[0]; h = h[100:100+N+108]; w = ss(0, 107, np.arange(108.))[:, None]; t = h[:N].copy(); t[:108] = h[:108]*w+h[N:N+108]*(1-w); h = t; W = lambda a, s: gf(a, s, mode='wrap'); h = h-W(h, 34); h /= h.std()
    f = sum(facets(N, k, 20+q)*a for q, (k, a) in enumerate(((70, 1.), (330, .62), (1500, .36), (7000, .20)))); f /= f.std(); f -= W(f, 30); q = facets(N, 26, 77, 3.); crack = np.abs(facets(N, 500, 91, 2.6)); crack = -np.exp(-(crack/.10)**2)*ss(-.2, .9, tile(N, N, 9, 9, 92, 2)); H = h*.62+f*.80+.12*crack; H -= W(H, 40); H /= H.std(); H = np.tanh(H/3.1)*3.1; print('range', H.min(), H.max())
    g = np.clip(H/6.4+.5, 0, 1); cv2.imwrite('face.png', (g*255).round().astype('u1')); from PIL import Image; Image.fromarray((g[::-1]*255).round().astype('u1')).save('face.webp', quality=86, method=6)
    gx, gy = (np.roll(H, -1, 0)-np.roll(H, 1, 0))*.5, (np.roll(H, -1, 1)-np.roll(H, 1, 1))*.5; sh = np.clip(.5+1.5*(-gy*.6+gx*.6)/1.4, 0, 1); cv2.imwrite('_face.png', np.hstack([(g[::-1]*255), sh[::-1]*255]).astype('u1')); import os; print(os.path.getsize('face.webp'))

if __name__ == '__main__': main()
