"""A wall of rough stones laid in courses and pointed with cement, 512 px for 2.4 m, tiles both ways. Colours and the way each point faces, side by side -> assets/wall.webp"""
import numpy as np, math, os, sys
from scipy.ndimage import gaussian_filter as gf
from scipy.spatial import cKDTree
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__)); from massif import tile, ss
from face import facets
N = 512; g = (np.arange(N)+.5)/N; Y, X = np.meshgrid(g, g, indexing='ij'); W = lambda a, s: gf(a, s, mode='wrap'); r = np.random.default_rng(5) # Y up the wall, X along it
# courses of unequal height, each with stones of unequal width; here and there a stone is split in two flat ones
hs = r.uniform(.7, 1.45, 10); hs = np.r_[0, np.cumsum(hs/hs.sum())]; S = []
for j in range(10):
    n = r.integers(5, 9); ws = r.uniform(.55, 1.6, n); ws = np.r_[0, np.cumsum(ws/ws.sum())]+r.random()
    for i in range(n):
        a, b = ws[i], ws[i+1]; lo, hi = hs[j], hs[j+1]
        if b-a > .11 and hi-lo > .10 and r.random() < .30: m = lo+(hi-lo)*r.uniform(.40, .60); S += [(a, b, lo, m), (a, b, m, hi)]
        else: S.append((a, b, lo+r.uniform(-.008, .008), hi+r.uniform(-.008, .008)))
x = X+.010*tile(N, N, 9, 9, 1, 4)+.004*tile(N, N, 40, 40, 2, 2); y = Y+.012*tile(N, N, 9, 9, 3, 4)+.004*tile(N, N, 40, 40, 4, 2); best = np.full((N, N), -9.); own = np.zeros((N, N), int)
for k, (a, b, lo, hi) in enumerate(S):                   # how deep a point lies inside the stone: round at the corners, no two alike
    c, d, w, h = (a+b)/2, (lo+hi)/2, (b-a)/2, (hi-lo)/2; t = r.normal(0, .035); dx = (x-c+.5) % 1-.5; dy = (y-d+.5) % 1-.5; u, v = dx+dy*t*3, dy-dx*t; q = r.uniform(.012, .030); ax, ay = np.abs(u)-w+q, np.abs(v)-h+q
    e = q-(np.hypot(np.maximum(ax, 0), np.maximum(ay, 0))+np.minimum(np.maximum(ax, ay), 0)); m = e > best; best[m] = e[m]; own[m] = k
n = len(S); e = best-.0055-.003*tile(N, N, 14, 14, 5, 3); stone = ss(-.0012, .0022, e); R = lambda s: np.random.default_rng(s).standard_normal(n)[own]
rough = sum(facets(N, k, 500+q, .8)*a for q, (k, a) in enumerate(((260, .7), (1500, .55), (7000, .35)))); rough /= rough.std()
H = stone*(.75+.16*R(1)+(1-np.exp(-np.maximum(e, 0)/.010))*.62+.12*rough+.05*tile(N, N, 90, 90, 6, 2)) + (1-stone)*(.42+.10*tile(N, N, 60, 60, 7, 3)+.03*tile(N, N, 200, 200, 8, 1))
# each stone's face leans its own way
cx = np.array([(a+b)/2 for a, b, *_ in S])[own]; cy = np.array([(lo+hi)/2 for *_, lo, hi in S])[own]; H += stone*(R(3)*((x-cx+.5) % 1-.5)+R(4)*((y-cy+.5) % 1-.5))*2.2
kinds = np.array([(.335, .325, .305), (.375, .325, .265), (.385, .325, .255), (.285, .297, .308), (.44, .425, .39), (.29, .265, .235)]); pick = np.random.default_rng(9).choice(6, n, p=[.28, .24, .10, .16, .10, .12]); C = kinds[pick][own]*(1+.13*R(5))[..., None]
v = .5+.5*np.sin(26*(y*(1+.2*R(6))+.5*R(7))+3*tile(N, N, 12, 12, 10, 4)); C = C*(1+.16*(v-.5)*(np.abs(R(8)) > .7)+.13*tile(N, N, 22, 22, 11, 5)+.10*tile(N, N, 150, 150, 12, 2)+.07*rough)[..., None]
cem = np.array([.405, .392, .365])*(1+.14*tile(N, N, 10, 10, 13, 5)+.12*tile(N, N, 170, 170, 14, 1))[..., None]; A = C*stone[..., None]+cem*(1-stone[..., None])
li = ss(.52, .80, tile(N, N, 15, 15, 15, 5)+.35*tile(N, N, 80, 80, 16, 2))[..., None]*.55; A = A*(1-li)+np.array([.50, .50, .43])*li; mo = ss(.55, .95, tile(N, N, 7, 7, 17, 5)-.35*(H-H.mean())/H.std())[..., None]*.55; A = A*(1-mo)+np.array([.105, .115, .055])*mo # lichen, moss
ao = np.clip(1+.55*(H-W(H, 2.2))+.50*(H-W(H, 7)), .18, 1.18); A = np.clip(A*ao[..., None], 0, 1); srgb = np.where(A < .0031308, A*12.92, 1.055*A**(1/2.4)-.055)
k = 9.; gx, gy = (np.roll(H, -1, 1)-np.roll(H, 1, 1))*.5*k*.42, (np.roll(H, -1, 0)-np.roll(H, 1, 0))*.5*k*.42; l = np.sqrt(1+gx**2+gy**2); nm = np.dstack([-gx/l, -gy/l, 1/l])*.5+.5
o = np.hstack([srgb, nm])[::-1]; Image.fromarray((np.clip(o, 0, 1)*255).round().astype('u1')).save('assets/wall.webp', quality=86, method=6); print('wall', os.path.getsize('assets/wall.webp')//1024, 'KB')
if len(sys.argv) > 1: q = np.clip((-gx*.45+gy*-.5+.62)/l, 0, 1.3)[..., None]*A*1.9; q = np.clip(q, 0, 1)**(1/2.2); Image.fromarray((np.tile(q[::-1], (1, 2, 1))*255).astype('u1')).save(sys.argv[1])
