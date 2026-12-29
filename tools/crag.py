"""Broken rock close by, 512 px for about four metres, tiles both ways. Flat faces that meet at sharp edges, open cracks, ledges along the bedding."""
import numpy as np, math, os, cv2
from face import facets
from massif import tile, ss
from scipy.ndimage import gaussian_filter as gf, map_coordinates as mc
from scipy.spatial import cKDTree
N = 512; W = lambda a, s: gf(a, s, mode='wrap'); g = (np.arange(N)+.5)/N; X, Y = np.meshgrid(g, g, indexing='ij') # X up the face, Y along it
def blocks(k, seed, tall, warp):                      # rough blocks: which block, and how near its border
    r = np.random.default_rng(seed); p = r.random((k, 2)); P = np.concatenate([p+[a, b] for a in (-1, 0, 1) for b in (-1, 0, 1)]); A = np.array([1/tall, 1.]); x = X+warp*tile(N, N, 6, 6, seed+1, 5); y = Y+warp*tile(N, N, 6, 6, seed+2, 5); d, i = cKDTree(P*A).query(np.dstack([x*A[0], y*A[1]]), k=2); return i[..., 0] % k, (d[..., 1]-d[..., 0])*math.sqrt(k), r, x, y, p
H = np.zeros((N, N))
for k, tall, a, sd in ((17, .75, 1.0, 1), (90, .7, .50, 2), (420, .8, .22, 3)):
    i, e, r, x, y, p = blocks(k, sd*10, tall, .028/math.sqrt(sd)); lift = r.standard_normal(k)[i]*.42; tx, ty = r.standard_normal((2, k))*1.0; dx = (x-p[i, 0]+.5) % 1-.5; dy = (y-p[i, 1]+.5) % 1-.5; H += a*(lift+(tx[i]*dx+ty[i]*dy)*math.sqrt(k)*.75); H -= a*.75*np.exp(-(e/(.055+.02*sd))**2)*ss(-.9, .6, tile(N, N, 7, 7, sd+50, 2)); H -= a*.25*np.exp(-(e/.22)**2)
H = .75*H/H.std()+.55*sum(facets(N, k, 300+q, .8)*a for q, (k, a) in enumerate(((160, .8), (900, .5), (5000, .30))))+.05*tile(N, N, 128, 128, 7, 2); bed = X*9+.35*tile(N, N, 3, 3, 9, 3); f = bed-np.floor(bed); H += .55*(ss(.0, .12, f)-f)*ss(-.6, .7, tile(N, N, 4, 4, 11, 2)); H -= W(H, 44); H /= H.std(); H = np.tanh(H/3)*3
ao = np.clip(.60+.16*(H-W(H, 3))+.13*(H-W(H, 9))+.09*(H-W(H, 24)), 0, 1)*(1+.10*tile(N, N, 40, 40, 21, 4)+.05*tile(N, N, 170, 170, 22, 1)); ao = np.clip(ao/ao.mean()*.5, 0, 1)
from PIL import Image; h = np.clip(H/6.2+.5, 0, 1)
# height and shade side by side in one grey picture
o = np.hstack([h[::-1], ao[::-1]]); Image.fromarray((o*255).round().astype('u1')).save('crag.webp', quality=84, method=6); print(os.path.getsize('crag.webp'))
gx, gy = (np.roll(H, -1, 0)-np.roll(H, 1, 0))*.5, (np.roll(H, -1, 1)-np.roll(H, 1, 1))*.5; sh = np.clip((.62+2.0*(-gy*.55+gx*.5))*ao*1.5, 0, 1); cv2.imwrite('_crag.png', np.hstack([ao[::-1]*255, sh[::-1]*255]).astype('u1'))
