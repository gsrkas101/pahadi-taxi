"""Sprigs for the trees, leaf by leaf: every leaf is a folded blade with its own tilt, those behind lie in the shade of those in front.
python tools/foliage.py [kind ...]  ->  assets/leaf_<kind>.webp   three squares side by side: colour, cover, tilt of each leaf (x in red, y in green)"""
import numpy as np, cv2, math, sys, os
from PIL import Image
HERE = os.path.dirname(os.path.abspath(__file__)); N, SS = 512, 4; M = N*SS
def hsv(h, s, v): import colorsys; return np.array(colorsys.hsv_to_rgb(h/360, s, v))**2.2      # worked on as light, written as sRGB
class Sheet:
    def __init__(s): s.c = np.zeros((M, M, 3), 'f4'); s.a = np.zeros((M, M), 'f4'); s.n = np.zeros((M, M, 2), 'f4')
    def poly(s, P, col, nr, shade=0.):                 # P in 0..1, y up
        q = np.stack([P[:, 0]*M, (1-P[:, 1])*M], 1); r = 14 if shade else 2; x0, y0 = np.maximum(np.floor(q.min(0)).astype(int)-r, 0); x1, y1 = np.minimum(np.ceil(q.max(0)).astype(int)+r+1, M)
        if x1 <= x0 or y1 <= y0: return
        m = np.zeros((y1-y0, x1-x0), 'u1'); cv2.fillPoly(m, [np.round((q-[x0, y0])*16).astype('i4')], 255, cv2.LINE_AA, 4); m = m.astype('f4')/255
        if shade: d = cv2.GaussianBlur(m, (0, 0), 5.); d = np.roll(d, (5, 2), (0, 1)); s.c[y0:y1, x0:x1] *= 1-shade*d[..., None]
        k = m[..., None]; s.c[y0:y1, x0:x1] = s.c[y0:y1, x0:x1]*(1-k)+col*k; s.n[y0:y1, x0:x1] = s.n[y0:y1, x0:x1]*(1-k)+np.asarray(nr)*k; s.a[y0:y1, x0:x1] = np.maximum(s.a[y0:y1, x0:x1], m)
    def line(s, a, b, w0, w1, col, nr=(0, 0), shade=0.):
        a, b = np.asarray(a, float), np.asarray(b, float); d = b-a; d = np.array([-d[1], d[0]])/(np.hypot(*d)+1e-9); s.poly(np.array([a+d*w0, b+d*w1, b-d*w1, a-d*w0]), col, nr, shade)
    def save(s, k):
        f = lambda v: cv2.resize(v, (N, N), interpolation=cv2.INTER_AREA); a = f(s.a); w = np.maximum(a, 1e-4); c = f(s.c*s.a[..., None])/w[..., None]; n = f(s.n*s.a[..., None])/w[..., None]
        for q in (2, 4, 8, 16, 32, 64):                    # colour runs on under the gaps, so that no dark rim shows when the picture is made smaller
            b = cv2.GaussianBlur(a, (0, 0), q)+1e-5; C = cv2.GaussianBlur(c*a[..., None], (0, 0), q)/b[..., None]; K = cv2.GaussianBlur(n*a[..., None], (0, 0), q)/b[..., None]; t = np.clip(cv2.GaussianBlur(a, (0, 0), q/2)*6, 0, 1)[..., None]
            if q == 2: oc, on, ot = c*np.clip(a*1.6, 0, 1)[..., None]+C*(1-np.clip(a*1.6, 0, 1))[..., None], n*np.clip(a*1.6, 0, 1)[..., None]+K*(1-np.clip(a*1.6, 0, 1))[..., None], t
            else: oc, on, ot = oc*ot+C*(1-ot), on*ot+K*(1-ot), np.maximum(ot, t)
        g = np.clip(oc, 0, 1)**(1/2.2); nn = np.dstack([on*.5+.5, np.full((N, N), .5)]); o = np.hstack([g, np.dstack([a]*3), nn]); p = os.path.join(HERE, '..', 'assets', f'leaf_{k}.webp'); Image.fromarray((np.clip(o, 0, 1)*255).round().astype('u1')).save(p, quality=80, method=6)
        bg = np.array([.36, .45, .55]); im = g*a[..., None]+bg*(1-a[..., None]); print(k, 'cover', a.mean().round(2), os.path.getsize(p)//1024, 'KB'); return (im*255).astype('u1')
def outline(kind):                                         # half a leaf: place along the midrib, half width, both in leaf lengths
    t = np.linspace(0, 1, 9)
    if kind == 'oval': return t, .27*np.sin(np.pi*t**.80)**.9*(1-.12*t)
    if kind == 'heart': return t, .40*np.sin(np.pi*np.clip(t*.93+.05, 0, 1)**.62)**.95*(1-.25*t)
    if kind == 'lance': return t, .155*np.sin(np.pi*t**1.05)**.75
    if kind == 'sickle': return t, .070*np.sin(np.pi*t**.75)**.8
    if kind == 'hand': return np.array([0, .06, .16, .22, .20, .36, .52, .50, .66, .80, 1.]), np.array([.02, .20, .42, .50, .30, .40, .46, .24, .20, .13, 0])
def leaf(S, r, base, dirn, up, L, kind, cols, z, curl=0.):  # base on the card, dirn and up in space (z towards the eye), z is 0 at the back and 1 in front
    d = dirn/np.linalg.norm(dirn); n = up-d*(up@d); n /= np.linalg.norm(n)+1e-9; s = np.cross(d, n); t, w = outline(kind); f = r.uniform(.12, .5); col = cols[r.choice(len(cols), p=[c[1] for c in cols])][0]; col = hsv(col[0]+r.normal(0, 4), np.clip(col[1]*r.uniform(.88, 1.1), 0, 1), np.clip(col[2]*r.uniform(.80, 1.18), 0, 1)); back = n[2] < 0
    if back: col = col*.75+col.mean()*.38
    ao = .46+.62*z**1.1
    for sd in (1, -1):
        e = (s*sd*math.cos(f)+n*math.sin(f)); pts = [base+(d*(tt*L)+e*(ww*L)-np.array([0, 1, 0])*curl*L*tt*tt)[:2] for tt, ww in zip(t, w)]; mid = [base+(d*(tt*L)-np.array([0, 1, 0])*curl*L*tt*tt)[:2] for tt in t[::-1]]; nr = n*math.cos(f)-s*sd*math.sin(f)
        if nr[2] < 0: nr = -nr
        S.poly(np.array(pts+mid), col*ao*(1.10 if sd*(s[1]) > 0 else .86), nr[:2]*.9, .30 if sd > 0 else 0.)
    a, b = base, base+(d*L*.93-np.array([0, 1, 0])*curl*L*.86)[:2]; S.line(a, b, L*.011, L*.004, np.clip(col*ao*1.45, 0, 1), n[:2]*np.sign(n[2] or 1)*.9)
def twigs(r, reach, n, spread, droop, gap, sub=.42):      # a branch end from the foot of the card upwards: list of (points, thickness)
    T = []; m = [np.array([.5, -.01, .5])]; a = math.pi/2+r.uniform(-.06, .06)
    for i in range(14): a += r.normal(0, .055); m.append(m[-1]+np.array([math.cos(a)*reach/14, math.sin(a)*reach/14, r.normal(0, .010)]))
    m = np.array(m); T.append((m, .0085)); at = lambda P, u: P[min(int(u*(len(P)-1)), len(P)-2)]+(P[min(int(u*(len(P)-1)), len(P)-2)+1]-P[min(int(u*(len(P)-1)), len(P)-2)])*(u*(len(P)-1)-min(int(u*(len(P)-1)), len(P)-2))
    for i in range(n):
        u = .10+.86*(i+r.uniform(-.3, .3))/n; p = at(m, np.clip(u, .02, .98)); sd = 1 if i % 2 else -1; b = math.pi/2-sd*r.uniform(*spread); l = reach*sub*(1.05-.62*u)*r.uniform(.72, 1.12)*(.65+.5*min(1, u*3)); z = r.normal(0, .42); q = [p]
        for k in range(8): b += r.normal(0, .07)+sd*droop*.05; q.append(q[-1]+np.array([math.cos(b)*l/8, math.sin(b)*l/8, z*l/8]))
        q = np.array(q); T.append((q, .0045))
        for j in range(int(l/gap)):
            v = .25+.70*(j+r.uniform(0, .8))/max(1, int(l/gap)); p2 = at(q, min(v, .97)); c = b+(1 if j % 2 else -1)*r.uniform(.5, .95); l2 = l*.36*r.uniform(.6, 1.2)*(1.15-v*.6); z2 = z+r.normal(0, .5); w = [p2]
            for k in range(5): c += r.normal(0, .08); w.append(w[-1]+np.array([math.cos(c)*l2/5, math.sin(c)*l2/5, z2*l2/5]))
            T.append((np.array(w), .0026))
    return T
def sprig(kind, seed, shape, L, cols, step, reach=.88, n=11, spread=(.75, 1.15), droop=.2, hang=0., rosette=0, fruit=None, wood=(24, .35, .30), first=.12, curl=.12, sub=.56, gap=.060):
    r = np.random.default_rng(seed); S = Sheet(); T = twigs(r, reach, n, spread, droop, gap, sub); jobs = []
    for P, w in T:
        seg = np.linalg.norm(np.diff(P, axis=0), axis=1); s = np.r_[0, np.cumsum(seg)]; tot = s[-1]
        for i in range(len(P)-1): jobs.append((min(P[i][2], P[i+1][2])-.02, 'w', (P[i], P[i+1], w*(1-.7*s[i]/tot), w*(1-.7*s[i+1]/tot))))
        if rosette:
            for u in ([1.] if w < .004 else [.62, 1.]):
                i = min(np.searchsorted(s, u*tot), len(P)-1); c = P[i]; a0 = r.uniform(0, 6.28); ax = P[-1]-P[-2]; ax = ax/np.linalg.norm(ax)*.45+np.array([0, .35, .75])*r.uniform(.6, 1.1)+r.normal(0, .28, 3); ax /= np.linalg.norm(ax); e1 = np.cross(ax, [0, 0, 1.]); e1 /= np.linalg.norm(e1)+1e-6; e2 = np.cross(ax, e1)
                for k in range(rosette): a = a0+k*6.283/rosette*1.0+r.normal(0, .12); o = e1*math.cos(a)+e2*math.sin(a); jobs.append((c[2]+r.uniform(-.03, .03), 'l', (c, o+ax*r.uniform(.02, .42), ax+o*-.1, L*r.uniform(.72, 1.1), curl)))
                if fruit and r.random() < fruit[1] and w < .006: jobs.append((c[2]+.10, 'f', (c+ax*.012, fruit)))
        else:
            for i, u in enumerate(np.arange(first*tot if w > .004 else .0, tot, step)):
                k = min(np.searchsorted(s, u, 'right')-1, len(P)-2); p = P[k]+(P[k+1]-P[k])*((u-s[k])/max(seg[k], 1e-6)); t = P[k+1]-P[k]; t = t/np.linalg.norm(t); a = i*2.39996+r.normal(0, .4); e1 = np.cross(t, [0, 0, 1.]); e1 /= np.linalg.norm(e1)+1e-6; e2 = np.cross(t, e1); o = e1*math.cos(a)+e2*math.sin(a)*.75; d = t*.55+o*r.uniform(.6, 1.05)+np.array([0, -hang, 0]); d /= np.linalg.norm(d); up = np.array([r.normal(0, .55), .30+r.normal(0, .5), .85]); z = p[2]+d[2]*L*.5+r.uniform(-.02, .02); jobs.append((z, 'l', (p+t*0, d, up, L*r.uniform(.68, 1.12)*(1 if u < tot*.9 else .75), curl)))
            if fruit and r.random() < fruit[1] and w < .006: i = len(P)*2//3; jobs.append((P[i][2]+.05, 'f', (P[i]-np.array([0, .018, 0]), fruit)))
    z = np.array([j[0] for j in jobs]); lo, hi = np.percentile(z, [3, 97]); od = np.argsort(z)
    for i in od:
        q, k, v = jobs[i]; g = float(np.clip((q-lo)/(hi-lo), 0, 1))
        if k == 'w': S.line(v[0][:2], v[1][:2], v[2], v[3], hsv(*wood)*(.35+.65*g), (0, 0), .2)
        elif k == 'l': leaf(S, r, v[0][:2], v[1], v[2], v[3], shape, cols, g, v[4])
        else:
            c, (nm, _, R, col) = v; a = np.linspace(0, 6.283, 22, endpoint=False)
            if nm == 'apple':
                for m in range(7): f = 1-m/7; S.poly(np.stack([c[0]-R*.22*(1-f)+np.cos(a)*R*f, c[1]+R*.25*(1-f)+np.sin(a)*R*f*.95], 1), hsv(col[0]+r.normal(0, 3), col[1]-.10*(1-f), col[2]*(.55+.6*(1-f)))*(.6+.4*g), (-.3*(1-f), .5*(1-f)), .35 if m == 0 else 0)
            else:                                            # a truss of flowers
                for m in range(26): b, rr = r.uniform(0, 6.28), R*math.sqrt(r.random()); p = c[:2]+np.array([math.cos(b), math.sin(b)])*rr; h = hsv(col[0]+r.normal(0, 5), col[1]*r.uniform(.8, 1.05), min(1, col[2]*r.uniform(.6, 1.15)*(.65+.45*(rr/R*math.sin(b)*.5+.5)))); S.poly(np.stack([p[0]+np.cos(a)*R*.24*(1+.22*np.cos(5*a+b)), p[1]+np.sin(a)*R*.24*(1+.22*np.cos(5*a+b))], 1), h, (math.cos(b)*rr/R*.6, math.sin(b)*rr/R*.6), .25 if m % 3 == 0 else 0)
    return S.save(kind)
def bough(kind, seed):                                     # a deodar's bough from above, foot at the left edge: short shoots with a star of needles each
    r = np.random.default_rng(seed); S = Sheet(); jobs = []; m = [np.array([-.01, .5, .5])]; a = 0.
    for i in range(20): a += r.normal(0, .035)-a*.12; m.append(m[-1]+np.array([math.cos(a)*.047, math.sin(a)*.047, 0]))
    m = np.array(m); lines = [(m, .0065, 1.)]
    for i in range(38):
        u = .03+.94*i/38; p = m[int(u*20)]+(m[min(int(u*20)+1, 20)]-m[int(u*20)])*(u*20-int(u*20)); sd = 1 if i % 2 else -1; b = sd*r.uniform(.86, 1.12)*(1-.30*u); l = .50*min(1, .30+u*2.4)*(1-u)**.70*r.uniform(.50, 1.10)+.03; q = [p]; z = r.normal(0, .35)
        for k in range(8): b += r.normal(0, .05)-b*.055; q.append(q[-1]+np.array([math.cos(b)*l/8, math.sin(b)*l/8, z*l/8]))
        q = np.array(q); lines.append((q, .0030, .8)); nn = int(l/.034)
        for j in range(nn):
            v = .16+.8*(j+r.random())/nn; k = min(int(v*8), 7); p2 = q[k]+(q[k+1]-q[k])*(v*8-k); c = b+(1 if j % 2 else -1)*r.uniform(.55, .95); l2 = l*.30*r.uniform(.5, 1.2)*(1.1-.6*v)+.012; lines.append((np.array([p2, p2+np.array([math.cos(c)*l2*.5, math.sin(c)*l2*.5, r.normal(0, .3)*l2]), p2+np.array([math.cos(c*.93)*l2, math.sin(c*.93)*l2, r.normal(0, .5)*l2])]), .0017, .6))
    for P, w, k in lines:
        seg = np.linalg.norm(np.diff(P, axis=0)[:, :2], axis=1); s = np.r_[0, np.cumsum(seg)]
        for i in range(len(P)-1): jobs.append((P[i][2]-.05, 0, (P[i], P[i+1], w*(1-.6*s[i]/s[-1]))))
        for u in np.arange(.02 if w > .004 else .008, s[-1], .0088): i = min(np.searchsorted(s, u, 'right')-1, len(P)-2); jobs.append((P[i][2]+r.normal(0, .035), 1, (P[i]+(P[i+1]-P[i])*((u-s[i])/max(seg[i], 1e-6)), u/s[-1])))
    z = np.array([j[0] for j in jobs]); lo, hi = np.percentile(z, [3, 97])
    for i in np.argsort(z):
        q, k, v = jobs[i]; g = float(np.clip((q-lo)/(hi-lo), 0, 1))
        if k == 0: S.line(v[0][:2], v[1][:2], v[2], v[2]*.8, hsv(25, .35, .26)*(.4+.6*g), (0, 0)); continue
        p, u = v; R = .0135*r.uniform(.8, 1.2); a0 = r.uniform(0, 6.28); tone = r.normal(0, 1); out = abs(p[1]-.5)*1.5+p[0]*.35
        S.poly(np.stack([p[0]+np.cos(np.linspace(0, 5.6, 8))*R*.55, p[1]+np.sin(np.linspace(0, 5.6, 8))*R*.55], 1), hsv(112, .28, .11+.09*g), (0, 0), .16)
        for e in range(13):
            b = a0+e*2.39996; f = r.uniform(.55, 1.); t = p[:2]+np.array([math.cos(b), math.sin(b)])*R*f; c = hsv(98+tone*10+r.normal(0, 7), .24+r.normal(0, .04), np.clip((.23+.21*g+.13*out+.03*tone)*r.uniform(.70, 1.30), .05, .8)); S.line(p[:2], t, .00105, .0006, c, (math.cos(b)*f*.55, math.sin(b)*f*.55))
    return S.save(kind)
def tuft(kind, seed):                                      # mountain grass: fine blades that arch outwards, dark at the foot, some with seed heads. Grey, the ground lends it its colour
    r = np.random.default_rng(seed); S = Sheet(); B = []
    for i in range(620):
        z = r.random(); x0 = .5+r.normal(0, .105)*(1.1-.3*z); out = (x0-.5)*2.6+r.normal(0, .30); h = (.34+.56*r.random()**.8)*(1-.42*min(1, abs(out)))*(1.05-.40*z); B.append((z, x0, out*.42, h, r.uniform(.0016, .0036), r.random() < .06, r.normal(0, 1)))
    for z, x0, lean, h, w, seed_, tone in sorted(B):
        t = np.linspace(0, 1, 9); x = x0+lean*t**1.9; y = -.01+h*(t-.30*abs(lean)*2.2*t**3); d = np.stack([np.gradient(x), np.gradient(y)], 1); d /= np.linalg.norm(d, axis=1)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1); ww = w*(1-t**2.4)+.0004; v = np.clip((.50+.10*tone)*(.55+.55*z), .12, .95)
        for i in range(8):
            m = (t[i]+t[i+1])/2; q = np.array([[x[i], y[i]]+n[i]*ww[i], [x[i+1], y[i+1]]+n[i+1]*ww[i+1], [x[i+1], y[i+1]]-n[i+1]*ww[i+1], [x[i], y[i]]-n[i]*ww[i]]); S.poly(q, hsv(48+8*tone, .10+.10*m, np.clip(v*(.42+1.02*m**.8), 0, 1)), (lean*1.4*m, .2*m), 0)
        if seed_:
            for k in range(9): c = np.array([x[-1], y[-1]])-d[-1]*k*.011+r.normal(0, .0022, 2); a = np.linspace(0, 6.28, 9); S.poly(np.stack([c[0]+np.cos(a)*.0045, c[1]+np.sin(a)*.008], 1), hsv(42, .22, .85*r.uniform(.8, 1.1)), (lean, .3), 0)
    return S.save(kind)
def frond(kind, seed):                                     # a coconut leaf from above, foot at the left edge: a stalk and some ninety narrow leaflets on either side
    r = np.random.default_rng(seed); S = Sheet(); jobs = []
    for i in range(190):
        u = .05+.93*i/190; sd = 1 if i % 2 else -1; l = .50*math.sin(min(1, u*3.2+.22)*1.5708)*(1-u**5*.55)*(1-.55*u**2)*r.uniform(.86, 1.06); a = (1.12-.62*u)+r.normal(0, .05); jobs.append((r.random(), u, sd, l, a))
    for z, u, sd, l, a in sorted(jobs):
        t = np.linspace(0, 1, 8); b = a-.30*t; x = u+np.cumsum(np.r_[0, np.cos(b[1:])*l/7]); y = .5+sd*np.cumsum(np.r_[0, np.sin(b[1:])*l/7]); d = np.stack([np.gradient(x), np.gradient(y)], 1); d /= np.linalg.norm(d, axis=1)[:, None]; n = np.stack([-d[:, 1], d[:, 0]], 1); w = .0062*np.sin(np.pi*np.clip(t*.86+.12, 0, 1))**.7*(1-.35*u); tone = r.normal(0, 1); dry = r.random() < .10
        for h, k in ((1, 1.12), (-1, .80)):                  # folded along its rib
            q = np.concatenate([np.stack([x, y], 1)+n*w[:, None]*h, np.stack([x, y], 1)[::-1]]); c = hsv(44, .45, .50) if dry else hsv(80+5*tone, .52, np.clip(.36+.16*z+.03*tone, .1, .9)); S.poly(q, c*k*(.55+.45*z), (.1, sd*.25*h), .16 if h > 0 else 0)
    S.line((-.01, .5), (.6, .5), .0075, .004, hsv(66, .45, .52), (0, 0), .3); S.line((.6, .5), (.985, .5), .004, .001, hsv(70, .45, .50), (0, 0), .3); return S.save(kind)
G = lambda *a: [((h, s, v), w) for h, s, v, w in a]
KINDS = {
    'tuft': lambda: tuft('tuft', 21), 'frond': lambda: frond('frond', 23),
    'needle': lambda: bough('needle', 3),
    'oval': lambda: sprig('oval', 5, 'oval', .058, G((78, .44, .52, .45), (86, .42, .45, .30), (70, .45, .60, .17), (58, .42, .66, .08)), .0165, n=15),
    'hand': lambda: sprig('hand', 8, 'hand', .105, G((0, 0, .74, .5), (30, .05, .66, .3), (50, .10, .84, .2)), .034, n=12, hang=.25, curl=.18),
    'lance': lambda: sprig('lance', 11, 'lance', .098, G((88, .40, .48, .5), (96, .37, .41, .35), (74, .40, .58, .15)), .03, n=12, rosette=9, gap=.085, fruit=('truss', .30, .052, (350, .80, .78))),
    'apple': lambda: sprig('apple', 14, 'oval', .060, G((82, .42, .53, .5), (90, .38, .46, .3), (72, .42, .61, .2)), .018, n=14, fruit=('apple', .10, .024, (4, .80, .72))),
    'euca': lambda: sprig('euca', 17, 'sickle', .150, G((94, .26, .54, .5), (106, .22, .48, .3), (78, .30, .60, .2)), .020, n=9, hang=1.5, curl=.35, spread=(.8, 1.3), wood=(20, .30, .42)),
}
if __name__ == '__main__':
    ks = [k for k in sys.argv[1:] if k in KINDS] or list(KINDS); im = [KINDS[k]() for k in ks]; look = next((a for a in sys.argv[1:] if a.endswith('.png')), None)
    if look: im += [np.zeros_like(im[0])]*(-len(im) % 3); Image.fromarray(np.vstack([np.hstack(im[i:i+3]) for i in range(0, len(im), 3)])).save(look)
