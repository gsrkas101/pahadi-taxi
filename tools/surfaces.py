# Paints the four ground surfaces (rock, turf, scree, forest from afar) as seamless grey pictures in assets/, which build.py puts into the game.   python tools/surfaces.py [name ...]
# The game tints them with the colours of the region and season. Needs numpy and Pillow.
import sys, pathlib, numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = pathlib.Path(__file__).resolve().parent.parent/'assets'; N = 512; rng = np.random.default_rng(7)
Y, X = np.mgrid[0:N, 0:N].astype('f4')

def noise(cells, octaves=5, gain=.5, seed=0):                      # smooth noise that wraps round
    r = np.random.default_rng(1000+seed); o = np.zeros((N, N), 'f4'); a = 1.; s = 0.; c = np.atleast_1d(cells)*np.ones(2, int)
    for k in range(octaves):
        cy, cx = int(c[0]) << k, int(c[1]) << k
        if max(cx, cy) > N//2: break
        g = r.standard_normal((cy, cx)).astype('f4'); u, v = Y*cy/N, X*cx/N; i, j = u.astype(int), v.astype(int); f, h = u-i, v-j; f = f*f*(3-2*f); h = h*h*(3-2*h)
        o += a*((g[i%cy, j%cx]*(1-h)+g[i%cy, (j+1)%cx]*h)*(1-f) + (g[(i+1)%cy, j%cx]*(1-h)+g[(i+1)%cy, (j+1)%cx]*h)*f); s += a*a; a *= gain
    return o/np.sqrt(s)
def blocks(ny, nx, py, px, tilt, seed):                            # broken stone: every cell is its own tilted face; returns height and distance to the nearest crack
    r = np.random.default_rng(2000+seed); jy, jx = r.random((ny, nx)).astype('f4'), r.random((ny, nx)).astype('f4'); b = r.standard_normal((ny, nx)).astype('f4'); ty, tx = [(r.standard_normal((ny, nx))*tilt).astype('f4') for _ in 'ab']
    u, v = py*ny/N, px*nx/N; i, j = np.floor(u).astype(int), np.floor(v).astype(int); D = np.full((2, N, N), 1e9, 'f4'); H = np.zeros((N, N), 'f4')
    for a in range(-2, 3):
        for e in range(-2, 3):
            I, J = i+a, j+e; dy, dx = u-(I+jy[I%ny, J%nx]), v-(J+jx[I%ny, J%nx]); d = np.sqrt(dy*dy+dx*dx); h = b[I%ny, J%nx] + dy*ty[I%ny, J%nx] + dx*tx[I%ny, J%nx]
            n = d < D[0]; D[1] = np.where(n, D[0], np.minimum(D[1], d)); H = np.where(n, h, H); D[0] = np.where(n, d, D[0])
    return H, D[1]-D[0]
def blur(a, s): # wraps
    f = np.fft.rfft2(a); fy, fx = np.fft.fftfreq(N)[:, None], np.fft.rfftfreq(N)[None]; return np.fft.irfft2(f*np.exp(-2*(np.pi*s)**2*(fy*fy+fx*fx)), (N, N)).astype('f4')
def sky(h, reach=26, dirs=12, lean=0.):                            # how much of the sky each point sees; lean > 0 favours light from the top of the picture
    o = np.zeros((N, N), 'f4'); W = 0
    for k in range(dirs):
        a = k/dirs*2*np.pi; m = np.full((N, N), 0, 'f4')
        for d in np.unique(np.round(np.geomspace(1, reach, 9))): m = np.maximum(m, (np.roll(h, (-int(round(np.sin(a)*d)), -int(round(np.cos(a)*d))), (0, 1))-h)/d)
        w = 1-lean*np.sin(a); o += w*(1-m/np.sqrt(1+m*m)); W += w
    return o/W
def save(name, v, mean=.5, spread=.17, q=62, size=N):
    v = (v-v.mean())/v.std(); v = np.clip(mean+spread*np.where(v > 0, v*.92, v*1.06), .02, .99); im = Image.fromarray((v*255).astype('u1')).resize((size, size), Image.LANCZOS); im.save(OUT/f'{name}.webp', quality=q, method=6); print(name, (OUT/f'{name}.webp').stat().st_size, 'bytes'); return v

def rock():                                                        # a road cut 7 m across: beds, joints, broken faces, water streaks
    wy, wx = 15*noise(4, 5, seed=1), 15*noise(4, 5, seed=2); py, px = Y+wy, X+wx*.8
    h = 0; c = 0
    for ny, nx, am, tl, sd, dk in ((9, 4, 15, 1.1, 1, 3.2), (21, 11, 7.5, 1.2, 2, 2.2), (52, 30, 3.0, 1.2, 3, 1.3), (110, 74, 1.1, 1.1, 4, .5)):
        H, e = blocks(ny, nx, (py+.18*px*0) % N, px % N, tl, sd); k = np.clip(.35+.75*noise(5, 3, seed=20+sd), 0, 1); h = h+am*np.tanh(H*.8); h = h-dk*2.2*k*np.exp(-(e/.055)**2); c = c+k*np.exp(-(e/.07)**2)*(.5 if ny < 60 else .25)
    bed = py/N*7+.35*noise(3, 3, seed=5); f = bed-np.floor(bed); h = h+9*(np.clip((f-.5)/.24+.5, 0, 1)-f)+1.3*noise(40, 4, .62, 6)
    s = sky(h*.42, 30, 12, .75); gy = np.roll(h, 1, 0)-np.roll(h, -1, 0); ed = h-blur(h, 3.5)
    v = 1.25*s + .020*np.clip(-gy, -9, 9) + .030*np.clip(ed, -4, 4) - .16*np.clip(c, 0, 1.2) + .055*noise(6, 5, .6, 7) + .035*noise(90, 2, .6, 8)
    st = noise((3, 26), 4, .55, 9); v = v-.10*np.clip(st-.7, 0, 1.2)*(blur(s, 6) < .8)
    e = blur(v, 30); return save('rock', v-.6*(e-e.mean()), .50, .170, 54)
def turf():                                                        # mountain pasture 8 m across: tussocks, bare soil, a few stones, trodden steps
    S = 3; M = N*S; im = Image.new('L', (M, M), 0); d = ImageDraw.Draw(im); dens = .74+.10*noise(5, 2, seed=30)+.34*noise(19, 3, .6, 31); step = .5+.5*np.sin(2*np.pi*(Y/N*8+.7*noise(4, 3, seed=32))); dens = dens-.34*np.clip((step-.80)/.12, 0, 1)
    soil = 58+10*noise(24, 4, .7, 33)+9*noise(120, 2, .7, 34); im.paste(Image.fromarray(np.clip(soil, 0, 255).astype('u1')).resize((M, M), Image.BICUBIC))
    r = np.random.default_rng(3); n = 21000; P = r.random((n, 2))*N; big = r.random(n)
    for k in range(n):
        x, y = P[k]; q = dens[int(y) % N, int(x) % N]
        if q < .30+.35*r.random(): continue
        L = (3.2+5.5*big[k]**2)*(.7+.6*min(q, 1.2)); tone = 84+50*r.random()+10*(q-.5); lean = r.normal(0, .22, 2)+np.array([0, .10])
        for b in range(9 if big[k] < .5 else 14):
            a = r.random()*6.2832; l = L*(.45+.75*r.random()); vx, vy = np.cos(a)*.75+lean[0], np.sin(a)*.75+lean[1]; t = tone*(.76+.50*r.random()); x0, y0 = x+vx*l*.12, y+vy*l*.12; x1, y1 = x+vx*l*.6, y+vy*l*.6; x2, y2 = x+vx*l, y+vy*l+l*.12
            for ox in ((0, N) if x < 14 else (0, -N) if x > N-14 else (0,)):
                for oy in ((0, N) if y < 14 else (0, -N) if y > N-14 else (0,)):
                    d.line([((x0+ox)*S, (y0+oy)*S), ((x1+ox)*S, (y1+oy)*S)], fill=int(min(t*.62, 250)), width=3); d.line([((x1+ox)*S, (y1+oy)*S), ((x2+ox)*S, (y2+oy)*S)], fill=int(min(t*1.12, 250)), width=2)
    v = np.asarray(im.resize((N, N), Image.LANCZOS)).astype('f4')/255; e = blur(v, 5); v = v-.45*(e-e.mean()); return save('turf', v, .47, .155, 40)
def stones(cnt, lo, hi, pw, seed, flat=.62, hs=1.):               # stones lying on each other, as a height map
    r = np.random.default_rng(seed); h = 1.2*noise(20, 4, .6, seed); t = np.zeros((N, N), 'f4'); R = np.sort(lo*(hi/lo)**(r.random(cnt)**pw))
    for k, q in enumerate(R):
        x, y, a = r.random()*N, r.random()*N, r.random()*3.1416; w = int(q*1.7)+2; ii = np.arange(int(y)-w, int(y)+w+1); jj = np.arange(int(x)-w, int(x)+w+1); dy, dx = ii[:, None]-y, jj[None]-x; u, v = dx*np.cos(a)+dy*np.sin(a), (dy*np.cos(a)-dx*np.sin(a))*(1.1+.7*r.random())
        m = np.full(u.shape, 9., 'f4') # a convex lump cut by a few flat faces
        for c in range(7): b = c/7*6.2832+r.random()*.7; m = np.minimum(m, (1-(u*np.cos(b)+v*np.sin(b))/q)*(1.0+1.2*r.random()))
        top = flat*q*(.75+.4*r.random()); z = np.minimum(m*q*.9, top+(u*r.normal(0, .16)+v*r.normal(0, .16))); I, J = np.ix_(ii % N, jj % N); g = h[I, J]; base = np.median(g[z > 0]) if (z > 0).any() else 0; Z = base*.55+z*hs; n = (z > 0) & (Z > g); g[n] = Z[n]; h[I, J] = g; tt = t[I, J]; tt[n] = r.normal(); t[I, J] = tt
    return h, t
def scree():                                                       # a slope of fallen stone and dry soil 6 m across
    h, t = stones(5200, 2.2, 34, 3.1, 11); h = h+.35*noise(90, 3, .7, 12); s = sky(h, 22, 12, .35); gy = np.clip(np.roll(h, 1, 0)-np.roll(h, -1, 0), -5, 5); return save('scree', 1.1*s-.028*gy+.050*t+.030*noise(70, 3, .7, 13), .50, .17, 58)
def forest():                                                      # conifers on a hillside 95 m across, seen from above and in front
    r = np.random.default_rng(5); h = np.zeros((N, N), 'f4'); t = np.zeros((N, N), 'f4'); d = .9+.10*noise(9, 3, seed=40); P = r.random((3400, 2))*N
    for k in np.argsort(P[:, 0]):
        y, x = P[k]
        if d[int(y), int(x)] < .10+.45*r.random(): continue
        q = 8+8*r.random(); w = int(q)+2; ii = np.arange(int(y)-w, int(y)+w+1); jj = np.arange(int(x)-w, int(x)+w+1); dy, dx = ii[:, None]-y, jj[None]-x; e = np.hypot(dx, dy); a = np.arctan2(dy, dx); arm = q*(.82+.10*np.sin(a*(8+k%4)+r.random()*6)+.08*np.sin(a*19+r.random()*6)); f = np.clip(1-e/arm, 0, 1); z = 2.6*q*f**.85+(1.1*np.sin(f*17+a*3)+.9*np.sin(a*13+f*9))*(f > 0); I, J = np.ix_(ii % N, jj % N); g = h[I, J]; n = (f > 0) & (z > g); g[n] = z[n]; h[I, J] = g; tt = t[I, J]; tt[n] = r.normal(); t[I, J] = tt
    s = sky(h*.55, 26, 12, .55); gy = np.clip(np.roll(h, 1, 0)-np.roll(h, -1, 0), -14, 14); v = 1.15*s-.012*gy+.040*t; e = blur(v, 14); return save('forest', v-.6*(e-e.mean()), .44, .17, 50, 320)
if __name__ == '__main__':
    OUT.mkdir(exist_ok=True); L = [f() for n, f in (('rock', rock), ('turf', turf), ('scree', scree), ('forest', forest)) if len(sys.argv) < 2 or n in sys.argv]
