# People and animals, modelled as soft shapes that flow into one another, turned into triangles and thinned out: assets/bodies.z
# python tools/bodies.py [name ...]     (numpy, scipy, scikit-image, numba; about a minute for all). With names only those are made, into the folder given by OUT.
import numpy as np, zlib, sys, os, json, heapq, pathlib, time
from skimage.measure import marching_cubes
from scipy.interpolate import PchipInterpolator
from numba import njit
F = np.float32; V3 = lambda *a: np.array(a, F)

# ------------------------------------------------------------------ shapes: each gives the distance of points to its surface
def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k-np.abs(a-b), 0)/k; return np.minimum(a, b)-h*h*k*.25
def rot(rx=0, ry=0, rz=0):
    c, s = np.cos, np.sin; X = np.array([[1,0,0],[0,c(rx),-s(rx)],[0,s(rx),c(rx)]]); Y = np.array([[c(ry),0,s(ry)],[0,1,0],[-s(ry),0,c(ry)]]); Z = np.array([[c(rz),-s(rz),0],[s(rz),c(rz),0],[0,0,1]]); return (Z@Y@X).astype(F)
def rc(a, b, r1, r2=None):
    a, b = V3(*a), V3(*b); r2 = r1 if r2 is None else r2; ab = b-a; L = max(float(ab@ab), 1e-9)
    def f(P): t = np.clip((P-a)@ab/L, 0, 1); q = P-a-t[..., None]*ab; return np.sqrt((q*q).sum(-1))-(r1+(r2-r1)*t)
    return f
def el(c, r, *a):
    c, r, M = V3(*c), V3(*((r,)*3 if np.isscalar(r) else r)), rot(*a) if a else None
    def f(P): q = P-c; q = q@M if M is not None else q; k0 = np.sqrt(((q/r)**2).sum(-1)); k1 = np.sqrt(((q/(r*r))**2).sum(-1)); return k0*(k0-1)/np.maximum(k1, 1e-5)
    return f
def box(c, h, r, *a):
    c, h, M = V3(*c), V3(*h)-r, rot(*a) if a else None
    def f(P): q = P-c; q = np.abs(q@M if M is not None else q)-h; return np.sqrt((np.maximum(q, 0)**2).sum(-1))+np.minimum(q.max(-1), 0)-r
    return f
def loft(S, pw=2.0, fold=None, cut=.006):
    """a garment: sections from below to above, each (height, centre x, half depth, half width)"""
    S = np.array(S, float); g = [PchipInterpolator(S[:, 0], S[:, i]) for i in (1, 2, 3)]; lo, hi = S[0, 0], S[-1, 0]
    def f(P):
        y = P[..., 1]; v = np.clip(y, lo, hi); cx, rx, rz = (q(v).astype(F) for q in g); a, b = (P[..., 0]-cx)/rx, P[..., 2]/rz
        k = (np.abs(a)**pw+np.abs(b)**pw)**(1/pw); d = (k-1)*np.minimum(rx, rz)
        if fold: d = d-fold(P, np.arctan2(b, a))
        e = np.maximum(y-hi, lo-y); return np.where(e > -cut, np.maximum(d, e)+np.maximum(0, np.minimum(d, e)+cut)*.3, d)
    return f
def chain(*n, k=.02):
    q = [rc(a[0], b[0], a[1], b[1]) for a, b in zip(n, n[1:])]
    def f(P):
        d = q[0](P)
        for g in q[1:]: d = smin(d, g(P), k)
        return d
    return f
def put(f, o, s=1, *a):
    o, M = V3(*o), rot(*a) if a else np.eye(3, dtype=F)
    return lambda P: f(((P-o)@M)/s)*s
def cut(f, *planes):
    """keep the side the normal points away from: planes are (point, normal)"""
    q = [(V3(*p), V3(*n)/np.linalg.norm(n)) for p, n in planes]
    def g(P):
        d = f(P)
        for p, n in q: d = np.maximum(d, (P-p)@n)
        return d
    return g
def carve(f, g, k=.012): return lambda P: -smin(-f(P), g(P), k)
def wav(P, f, a=0): x, y, z = P[..., 0]*f, P[..., 1]*f, P[..., 2]*f; return (np.sin(x*1.3+1.7*np.sin(y*.7+a)+a)+np.sin(y*1.1+1.9*np.sin(z*.9+2+a))+np.sin(z*1.7+1.6*np.sin(x*.8+4+a)))/3
def pair(f): return [f(-1), f(1)]

# ------------------------------------------------------------------ from shapes to a thin mesh
class Fig:
    """groups: (name, colour or paint(P)->(n,3) colours 0..255, [(shape, softness)...], how much detail it deserves). legs: shapes that swing, with +1 or -1"""
    def __init__(s, box_, step, tris, groups, legs=(), grow=None, ao=1.): s.box, s.step, s.tris, s.groups, s.legs, s.grow, s.ao = box_, step, tris, groups, legs, grow, ao
    def dist(s, i, P):
        d = None
        for f, k in s.groups[i][2]: q = f(P); d = q if d is None else smin(d, q, k)
        return d.astype(F)
    def all(s, P): return np.stack([s.dist(i, P) for i in range(len(s.groups))])
    def grad(s, i, P, e): return np.stack([s.dist(i, P+np.eye(3, dtype=F)[a]*e)-s.dist(i, P-np.eye(3, dtype=F)[a]*e) for a in range(3)], -1)/(2*e)
@njit(cache=True)
def _err(q, x, y, z): return q[0]*x*x+2*q[1]*x*y+2*q[2]*x*z+2*q[3]*x+q[4]*y*y+2*q[5]*y*z+2*q[6]*y+q[7]*z*z+2*q[8]*z+q[9]
@njit(cache=True)
def _best(q, a, b):
    d = q[0]*(q[4]*q[7]-q[5]*q[5])-q[1]*(q[1]*q[7]-q[5]*q[2])+q[2]*(q[1]*q[5]-q[4]*q[2]); m = (a+b)/2; t = np.abs(q[0])+np.abs(q[4])+np.abs(q[7])
    if abs(d) > 1e-4*t*t*t:
        x = -(q[3]*(q[4]*q[7]-q[5]*q[5])-q[1]*(q[6]*q[7]-q[5]*q[8])+q[2]*(q[6]*q[5]-q[4]*q[8]))/d; y = -(q[0]*(q[6]*q[7]-q[5]*q[8])-q[3]*(q[1]*q[7]-q[5]*q[2])+q[2]*(q[1]*q[8]-q[6]*q[2]))/d; z = -(q[0]*(q[4]*q[8]-q[6]*q[5])-q[1]*(q[1]*q[8]-q[6]*q[2])+q[3]*(q[1]*q[5]-q[4]*q[2]))/d
        p = np.array([x, y, z]); L = ((a-b)**2).sum()
        if ((p-m)**2).sum() < 2.2*L: return _err(q, x, y, z), p
    e, p = _err(q, m[0], m[1], m[2]), m
    for c in (a, b):
        f = _err(q, c[0], c[1], c[2])
        if f < e: e, p = f, c.copy()
    return e, p
@njit(cache=True)
def _fits(V, T, live, head, nxt, i, j, p):
    for v in (i, j):
        h = head[v]
        while h >= 0:
            t = h//3
            if live[t]:
                c = h%3; a, b = T[t, (c+1)%3], T[t, (c+2)%3]
                if a != i and a != j and b != i and b != j:
                    N0 = np.cross(V[a]-V[v], V[b]-V[v]); N1 = np.cross(V[a]-p, V[b]-p); l0, l1 = np.sqrt((N0**2).sum()), np.sqrt((N1**2).sum()); E = max(((V[a]-p)**2).sum(), ((V[b]-p)**2).sum()); E0 = max(((V[a]-V[v])**2).sum(), ((V[b]-V[v])**2).sum())
                    if l0 > .10*E0 and (N0*N1).sum() < .3*l0*l1: return False # (a sliver has no direction worth keeping)
                    if l1 < .03*E and l1*E0 < l0*E*.7: return False
            h = nxt[h]
    return True
@njit(cache=True)
def thin(V, T, M, W, goal):
    """halves edges away, always the one that changes the shape least; edges between two colours are held in place"""
    n, m = len(V), len(T); Q = np.zeros((n, 10)); nxt = np.full(3*m, -1, np.int64); head = np.full(n, -1, np.int64); live = np.ones(m, np.bool_); up = np.ones(n, np.bool_); st = np.zeros(n, np.int64)
    for t in range(m):
        for c in range(3): v = T[t, c]; nxt[3*t+c] = head[v]; head[v] = 3*t+c
    def_ = np.zeros(4)
    for t in range(m):
        a, b, c = V[T[t, 0]], V[T[t, 1]], V[T[t, 2]]; N = np.cross(b-a, c-a); ar = np.sqrt((N**2).sum())
        if ar < 1e-14: continue
        N = N/ar; def_[:3] = N; def_[3] = -(N*a).sum(); k = 0; q = np.zeros(10)
        for i in range(4):
            for j in range(i, 4): q[k] = def_[i]*def_[j]*ar; k += 1
        for c_ in range(3): Q[T[t, c_]] += q
        for c_ in range(3): # a border between two colours: a wall that stands on it
            i, j = T[t, c_], T[t, (c_+1)%3]; e = head[i]; other = -1
            while e >= 0:
                u = e//3
                if u != t and (T[u, 0] == j or T[u, 1] == j or T[u, 2] == j): other = u
                e = nxt[e]
            if other >= 0 and M[other] == M[t]: continue
            hold = 8. if other < 0 or M[other]//100 != M[t]//100 else .8 # a seam is held firmly, a painted line only loosely, so that its teeth go
            E = V[j]-V[i]; X = np.cross(E, N); l = np.sqrt((X**2).sum())
            if l < 1e-12: continue
            X = X/l; def_[:3] = X; def_[3] = -(X*V[i]).sum(); k = 0
            for a_ in range(4):
                for b_ in range(a_, 4): q[k] = def_[a_]*def_[b_]*(E**2).sum()*hold; k += 1
            Q[i] += q; Q[j] += q
    for v in range(n): Q[v] *= W[v]
    H = [(0., np.int64(0), np.int64(0), np.int64(0), np.int64(0))]; H.pop()
    for t in range(m):
        for c in range(3):
            i, j = T[t, c], T[t, (c+1)%3]
            if i < j: H.append((_best(Q[i]+Q[j], V[i], V[j])[0], np.int64(i), np.int64(j), np.int64(0), np.int64(0)))
    heapq.heapify(H); left = m; mark = np.zeros(n, np.int64); tick = 0
    while left > goal and len(H) > 0:
        e, i, j, si, sj = heapq.heappop(H)
        if not (up[i] and up[j]) or st[i] != si or st[j] != sj: continue
        _, p = _best(Q[i]+Q[j], V[i], V[j]); tick += 1; same = 0; tick0 = tick; h = head[i]
        while h >= 0:
            t = h//3
            if live[t]:
                for c in range(3): mark[T[t, c]] = tick0
            h = nxt[h]
        tick += 1; h = head[j]
        while h >= 0:
            t = h//3
            if live[t]:
                for c in range(3):
                    v = T[t, c]
                    if v != i and v != j and mark[v] == tick0: same += 1; mark[v] = tick
            h = nxt[h]
        if same != 2: continue
        if not _fits(V, T, live, head, nxt, i, j, p): # the best place would fold a triangle over: one of the ends or the middle may do
            f0 = 1e30; q = Q[i]+Q[j]
            for w in range(3):
                c_ = V[i].copy() if w == 0 else V[j].copy() if w == 1 else (V[i]+V[j])/2; f = _err(q, c_[0], c_[1], c_[2])
                if f < f0 and _fits(V, T, live, head, nxt, i, j, c_): f0 = f; p = c_
            if f0 > max(e, 1e-13)*3: # not now, perhaps when its neighbours have changed: it waits behind edges that cost a little more
                if e < 1e3: heapq.heappush(H, (min(f0, max(e, 1e-13)*1.7), i, j, si, sj))
                continue
        V[i] = p; Q[i] += Q[j]; up[j] = False; st[i] += 1; h = head[j]; last = -1
        while h >= 0:
            t = h//3
            if live[t]:
                if T[t, 0] == i or T[t, 1] == i or T[t, 2] == i: live[t] = False; left -= 1
                else: T[t, h%3] = i
            last = h; h = nxt[h]
        if last >= 0: nxt[last] = head[i]; head[i] = head[j]
        tick += 1; h = head[i]
        while h >= 0:
            t = h//3
            if live[t]:
                for c in range(3):
                    v = T[t, c]
                    if v != i and mark[v] != tick: mark[v] = tick; H_ = _best(Q[i]+Q[v], V[i], V[v])[0]; heapq.heappush(H, (H_, np.int64(i), np.int64(v), st[i], st[v]))
            h = nxt[h]
    return V, T[live], M[live]
def noise(P, f): return wav(P, f)*.6+wav(P, f*2.3, 1.3)*.4
def mesh(g):
    lo, hi = V3(*g.box[0]), V3(*g.box[1]); h = g.step; ax = [np.arange(lo[i], hi[i]+h, h, dtype=F) for i in range(3)]; P = np.stack(np.meshgrid(*ax, indexing='ij'), -1)
    c = [a[0]+np.arange(-(-len(a)//4)+1, dtype=F)*h*4 for a in ax]; D = np.zeros([len(a) for a in c], F); Q = np.stack(np.meshgrid(*c, indexing='ij'), -1).reshape(-1, 3); D = g.all(Q).min(0).reshape(D.shape) # roughly everywhere,
    for i in range(3): k = np.arange(len(ax[i]))/4; j = k.astype(int); f = (k-j).astype(F).reshape([-1 if a == i else 1 for a in range(3)]); D = np.take(D, j, i)*(1-f)+np.take(D, j+1, i)*f
    k = np.abs(D) < h*4.5; D[k] = g.all(P[k]).min(0) # and finely by the surface
    v, t, _, _ = marching_cubes(D, 0, spacing=(h, h, h), gradient_direction='ascent'); v = (v+lo).astype(F); t = t.astype(np.int64)
    if (np.cross(v[t[:, 0]], v[t[:, 1]])*v[t[:, 2]]).sum() < 0: t = t[:, ::-1].copy() # seen from outside, corners run anticlockwise
    # where two colours meet the surface has a sharp seam: pull the points that lie by it onto it
    A = g.all(v); o = np.argsort(A, 0)[:2]; r = np.arange(len(v)); near = np.where(A[o[1], r]-A[o[0], r] < h*.9)[0]
    for _ in range(3):
        if not len(near): break
        p = v[near]; B = g.all(p); f1, f2 = B[o[0, near], np.arange(len(near))], B[o[1, near], np.arange(len(near))]; g1, g2 = np.zeros((len(near), 3), F), np.zeros((len(near), 3), F)
        for i in range(len(g.groups)):
            for q, w in ((o[0, near], g1), (o[1, near], g2)):
                k = np.where(q == i)[0]
                if len(k): w[k] = g.grad(i, p[k], .003)
        a, b, c = (g1*g1).sum(1)+.05, (g1*g2).sum(1), (g2*g2).sum(1)+.05; d = a*c-b*b; x, y = -(c*f1-b*f2)/d, -(a*f2-b*f1)/d; s = x[:, None]*g1+y[:, None]*g2; l = np.linalg.norm(s, axis=1, keepdims=True); v[near] = p+s*np.minimum(1, h*.6/np.maximum(l, 1e-6))
    m = g.all(v[t].mean(1)).argmin(0); col = {}; ids = np.zeros(len(t), np.int64)
    for i, (nm, c, sh, w) in enumerate(g.groups):
        k = np.where(m == i)[0]
        if callable(c):
            q = c(v[t[k]].mean(1)); u, inv = np.unique(np.round(q).astype(int), axis=0, return_inverse=True); inv = inv.ravel()
            for j, z in enumerate(u): ids[k[inv == j]] = i*100+j; col[i*100+j] = z
        else: ids[k] = i*100; col[i*100] = np.array([int(c[j:j+2], 16) for j in (1, 3, 5)])
    w = np.ones(len(v)); wt = np.array([q[3] for q in g.groups], float); np.maximum.at(w, t.ravel(), 1e-9); vm = np.zeros(len(v)); np.maximum.at(vm, t.ravel(), np.repeat(wt[m], 3)); v = v.astype(float); vm = np.maximum(vm, .05)**2
    v, t, ids = thin(v, t, ids, vm, g.tris)
    # every colour has its own copy of a corner that it shares
    key = np.stack([t.ravel(), np.repeat(ids, 3)], 1); u, inv = np.unique(key, axis=0, return_inverse=True); inv = inv.ravel(); p = v[u[:, 0]].astype(F); n = np.zeros_like(p); fn = np.cross(v[t[:, 1]]-v[t[:, 0]], v[t[:, 2]]-v[t[:, 0]]); vn = np.zeros((len(u), 3)); np.add.at(vn, inv, np.repeat(fn, 3, 0)); vn /= np.maximum(np.linalg.norm(vn, axis=1, keepdims=True), 1e-12)
    for i in range(len(g.groups)):
        k = np.where(u[:, 1]//100 == i)[0]
        if len(k): n[k] = g.grad(i, p[k], h*1.1)
    n = np.nan_to_num(n); n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9); flat = np.linalg.norm(vn, axis=1) < .5; vn[flat] = n[flat]; bad = (n*vn).sum(1) < .45; n[bad] = vn[bad]; n = n*.75+vn*.25+[0, 1e-9, 0]; n = (n/np.linalg.norm(n, axis=1, keepdims=True)).astype(F)
    # light that the body keeps from itself, and from near the ground
    occ = np.zeros(len(p)); S = float(hi[1]-lo[1])
    for r_, k in ((.012, .9), (.03, 1.), (.065, .8), (.13, .6)): q = r_*S; occ += np.clip((q-g.all(p+n*q).min(0))/q, 0, 1)*k
    ao = np.clip(1-occ*.36*g.ao, .22, 1)*(.72+.28*np.clip(p[:, 1]/(.22*S), 0, 1)); c = np.stack([col[i] for i in u[:, 1]]).astype(float); c = c*(1+.10*noise(p, 9/S)[:, None])*ao[:, None]**.62
    lg = np.zeros(len(p))
    if len(g.legs):
        top = g.legs[0][2]; body = np.full(len(p), 9., F)
        L = np.stack([f(p) for f, _, _ in g.legs]); i = L.argmin(0); lg = np.where(L.min(0) < .035, np.array([s for _, s, _ in g.legs])[i]*np.clip((top-p[:, 1])/top, 0, 1)**1.2, 0)
    return p, n, np.clip(c, 0, 255), lg, inv.reshape(-1, 3)
def pack(q):
    p, n, c, lg, t = q; assert all(np.isfinite(x).all() for x in (p, n, c, lg)), [np.argwhere(~np.isfinite(x))[:2] for x in (p, n, c, lg)]
    # corners in the order in which the triangles, taken from top to bottom, ask for them
    t = t[np.argsort(-p[t].mean(1)[:, 1], kind='stable')]; seen = {}; o = []
    for v in t.ravel():
        if v not in seen: seen[v] = len(o); o.append(v)
    t = np.array([seen[v] for v in t.ravel()]); top = np.maximum.accumulate(np.concatenate([[-1], t]))[:-1]; code = (top+1-t).astype('<u2'); o = np.array(o); p = np.round(p[o]*1000).astype(np.int32); d = np.diff(np.vstack([[0, 0, 0], p]), axis=0); z = ((d << 1) ^ (d >> 31)).astype('<u2')
    # directions: folded onto a square
    n = n[o]; a = n/np.abs(n).sum(1, keepdims=True); f = np.where(a[:, 1:2] < 0, (1-np.abs(a[:, [2, 0]]))*np.where(a[:, [0, 2]] >= 0, 1, -1), a[:, [0, 2]]); f = np.round(f*127).astype(np.int8)
    c = np.round(c[o]).astype(np.uint8); L = np.round(lg[o]*127).astype(np.int8); b = b''.join(np.ascontiguousarray(x).tobytes() for x in ((code & 255).astype(np.uint8), (code >> 8).astype(np.uint8), (z & 255).astype(np.uint8).T, (z >> 8).astype(np.uint8).T, f.T, c.T, L)); return len(o), len(t)//3, b

# ------------------------------------------------------------------ people. x: where they look, y: up, z: across. The chin of a head lies at its nought
SK = {'a': '#946e57', 'b': '#815c47', 'c': '#a57f69', 'd': '#70503e'}
def head(o, sk, hair='#17110e', look=(0, 0), man=1, beard=None, stache=None, lid=None, old=0):
    A = (0, look[0], look[1]); at_ = lambda f: put(f, o, 1, *A)
    face = [(el((-.012, .150, 0), (.097, .084, .075)), 0), (el((.022, .086, 0), (.070, .084, .058)), .03), (el((.030, .040, 0), (.054, .038, .045 if man else .040)), .025), (el((.066, .017, 0), (.019, .017, .021)), .02), (rc((.084, .124, -.034), (.084, .124, .034), .012 if man else .009), .018)] + [(el((.060, .084, s*.041), .023), .02) for s in (-1, 1)] + [(rc((.088, .114, 0), (.111, .079, 0), .008, .014), .010)] + [(el((.098, .075, s*.012), .010), .008) for s in (-1, 1)] + [(el((-.006, .095, s*.076), (.021, .031, .010), 0, s*.35, 0), .006) for s in (-1, 1)] + [(rc((-.018, .05, 0), (-.034, -.085, 0), .054 if man else .046, .060 if man else .050), .03)]
    def skin(P):
        d = None
        for f, k in face: q = f(P); d = q if d is None else smin(d, q, k)
        for s in (-1, 1): d = -smin(-d, el((.094, .108, s*.032), (.016, .013, .017))(P), .012)
        return d
    g = [('skin', sk, [(at_(skin), 0), (at_(rc((.0815, .0485, -.017), (.0815, .0485, .017), .0095)), .004)], 32.)]
    g += [('eye', '#15100d', [(at_(el((.0765, .107, s*.032), (.0105, .0085, .0145))), 0) for s in (-1, 1)], 40.), ('lip', '#7a3f36', [(at_(rc((.0845, .0485, -.014), (.0845, .0485, .014), .0088)), 0)], 40.)]
    dark = [(at_(chain(((.0945, .131, s*.013), .0045), ((.0900, .136, s*.030), .0052), ((.0730, .130, s*.049), .0035), k=.004)), 0) for s in (-1, 1)]
    if stache: dark += [(at_(chain(((.1010, .0635, 0), .0065), ((.0950, .0580, s*.016), .0085), ((.0760, .0500, s*.036), .0045), k=.005)), .004) for s in (-1, 1)]
    if beard: dark += [(at_(cut(el((.026, .034, 0), (.074, .062, .060)), ((.0, .064, 0), (.10, 1, 0)), ((-.012, 0, 0), (-1, .0, 0)))), .006), (at_(el((.066, -.016, 0), (.030, .045 if old else .022, .034))), .03)]
    g += [('dark', beard or hair, dark, 40.)]
    if lid != 'scarf': g += [('hair', hair, [(at_(cut(el((-.021, .152, 0), (.103, .094, .083)), ((.004, .112, 0), (.78, -.62, 0)), ((0, .030, 0), (0, -1, 0)))), 0)], 12.)]
    return g
def hand(o, sk, s, a=(0, 0, 0)): # fingers point down
    return ('hand', sk, [(put(f, o, 1, *a), k) for f, k in ((el((0, -.045, 0), (.034, .048, .016)), 0), (chain(((.016, -.080, 0), .0095), ((.022, -.118, s*-.004), .0085), ((.016, -.146, s*-.014), .0070)), .012), (chain(((-.004, -.084, 0), .0100), ((.000, -.126, s*-.004), .0088), ((-.004, -.158, s*-.014), .0070)), .012), (chain(((-.022, -.078, 0), .0092), ((-.022, -.112, s*-.004), .0080), ((-.024, -.136, s*-.014), .0065)), .012), (chain(((.026, -.020, 0), .012), ((.046, -.056, s*-.010), .0095), ((.044, -.084, s*-.016), .0075)), .012), (rc((0, .03, 0), (0, -.01, 0), .026, .024), .02))], 26.)
def shoes(c, x=((.0, .10), (.0, -.10)), sole='#1a1614', turn=.16, r=1.): # one after the other foot
    up, so = [], []
    for ox, z in x: s = 1 if z > 0 else -1; A = (0, -s*turn, 0); up += [(put(chain(((-.045, .052, 0), .040*r), ((.040, .058, 0), .046*r), ((.130, .040, 0), .039*r), ((.170, .034, 0), .030*r), k=.03), (ox, 0, z), 1, *A), 0), (put(rc((-.012, .07, 0), (-.012, .13, 0), .046*r, .042*r), (ox, 0, z), 1, *A), .02)]; so += [(put(cut(chain(((-.050, .018, 0), .047*r), ((.040, .018, 0), .046*r), ((.150, .018, 0), .046*r), k=.02), ((0, .020, 0), (0, 1, 0)), ((0, .001, 0), (0, -1, 0))), (ox, 0, z), 1, *A), 0)]
    return [('shoe', c, up, 4.), ('sole', sole, so, 1.5)]
def crease(f, a, ph=0): return lambda P, th=0: a*wav(P*np.array([1, .45, 1], F), f, ph)
def legs2(top, k, ank, x=((0, .10), (0, -.10)), hip=.92, knee=.50, c='#333', w=1., bag=.0):
    q = []
    for i, (ox, z) in enumerate(x):
        s = 1 if z > 0 else -1; f = chain(((0, hip, s*.085), top), ((ox*.45+.018, knee, z*.98), k), ((ox-.012, .125, z), ank), k=.05)
        q += [(cut(lambda P, f=f, i=i: f(P)-.0075*wav(P*np.array([1, .8, 1], F), 34, i)-.007*np.sin(P[..., 1]*88+2.4*np.sin(P[..., 2]*30+i))*np.exp(-((P[..., 1]-.17)/.09)**2)-.004*np.sin(P[..., 1]*70+P[..., 0]*40)*np.exp(-((P[..., 1]-knee)/.07)**2), ((0, .062, 0), (0, -1, 0))), .03 if i else 0)]
    q += [(el((0, hip+.03, 0), (top*1.22, .12, top*1.62)), .06)]; return ('legs', c, q, w)
def arm(sh, elb, wr, r=(.058, .050, .040), f=.0055, ph=0):
    g = chain((sh, r[0]), (elb, r[1]), (wr, r[2]), k=.035); e = V3(*elb); return cut(lambda P: g(P)-f*wav(P*np.array([1, 1.3, 1], F), 38, ph)-f*.9*np.sin(((P-e)**2).sum(-1)*620+ph)*np.exp(-((P-e)**2).sum(-1)/.008))
def man_kurta():
    o = (.012, 1.485, 0); elR, wrR, elL, wrL = (-.065, 1.145, .262), (-.010, .905, .272), (-.045, 1.140, -.268), (.145, 1.205, -.150); hem = lambda P, th: .013*np.clip((1.02-P[..., 1])/.42, 0, 1)*np.sin(th*7+2.1*np.sin(th*2+1)+3*P[..., 1])+.005*wav(P, 30)
    k = [(loft([(.60, .0, .142, .212), (.80, .0, .142, .205), (1.02, .003, .126, .176), (1.18, .003, .128, .180), (1.32, -.002, .126, .186), (1.42, -.014, .096, .150), (1.468, -.022, .066, .076)], 2.25, hem), 0)] + [(el((-.016, 1.405, s*.150), (.068, .058, .070)), .05) for s in (-1, 1)] + [(arm((-.014, 1.398, .178), elR, wrR, (.066, .055, .047)), .035), (arm((-.014, 1.398, -.178), elL, wrL, (.066, .055, .047), ph=2), .035)]
    vest = lambda P: np.maximum(loft([(.90, .004, .146, .196), (1.05, .006, .140, .188), (1.20, .006, .141, .190), (1.33, .001, .138, .186), (1.425, -.012, .104, .146), (1.462, -.018, .078, .098)], 2.3, crease(24, .005))(P), -np.maximum(np.abs(P[..., 2])-.010-.16*np.clip(P[..., 1]-1.24, 0, 1), -P[..., 0]+.03)); hole = [el((-.012, 1.35, s*.232), (.115, .150, .052)) for s in (-1, 1)]
    def topi(P): y = P[..., 1]; return cut(loft([(.150, -.010, .108, .092), (.185, -.012, .110, .094), (.232, -.014, .108, .092), (.258, -.016, .098, .082)], 2.0), ((0, .152, 0), (-.18, -1, 0)))(P)
    band = lambda P: np.where((P[:, 0] > .02)[:, None] & (np.abs(P[:, 1]-o[1]-.190) < .030)[:, None], np.where((np.abs(P[:, 1]-o[1]-.190) < .013)[:, None], [[198, 150, 52]], [[150, 34, 40]]), [[58, 66, 60]])
    return Fig(((-.24, -.005, -.36), (.30, 1.76, .36)), .0095, 2300, head(o, SK['a'], look=(.12, 0), stache=1)+[('kurta', '#d3cbb8', k, 2.2), ('vest', '#3c4a42', [(carve(carve(vest, hole[0], .01), hole[1], .01), 0)], 2.2), ('topi', band, [(put(topi, o, 1, 0, .12, 0), 0)], 12.0), hand((-.008, .895, .274), SK['a'], 1, (0, 0, .10)), hand((.150, 1.215, -.146), SK['a'], -1, (.25, 0, 2.2)), ('strap', '#5d4a34', [(chain(((.128, 1.245, -.118), .013), ((.055, 1.438, -.128), .013), ((-.060, 1.440, -.140), .013), ((-.135, 1.25, -.165), .013), k=.01), 0)], .7), ('sack', '#7a5f43', [(lambda P: box((-.196, 1.02, -.175), (.062, .175, .130), .05)(P)-.006*wav(P, 28), 0)], .8), legs2(.098, .080, .062, c='#c4baa4', w=1.5)]+shoes('#3b2a20'), ao=1.1)
def man_jacket():
    o = (.016, 1.500, 0); el_, wr = lambda s: (-.085, 1.150, s*.292), lambda s: (.085, 1.030, s*.188); puff = lambda P, th: .009*np.abs(np.sin((P[..., 1]+.012*np.sin(th*3))*38))**.6*1.0-.004+.003*wav(P, 40)
    k = [(loft([(.885, .004, .134, .182), (.93, .004, .150, .200), (1.08, .008, .150, .200), (1.25, .004, .152, .208), (1.38, -.006, .132, .196), (1.45, -.016, .098, .140), (1.505, -.012, .072, .078)], 2.3, puff), 0)] + [(el((-.012, 1.415, s*.165), (.078, .066, .080)), .04) for s in (-1, 1)] + [(lambda P, f=chain(((-.014, 1.405, s*.192), .078), (el_(s), .066), (wr(s), .054), k=.04), s=s: f(P)-.007*np.abs(np.sin((P[..., 1]*1.0+P[..., 0]*.25)*44))**.6, .03) for s in (-1, 1)]
    beanie = lambda P: np.minimum(cut(el((-.014, .152, 0), (.112, .106, .092)), ((0, .148, 0), (-.16, -1, 0)))(P)-.0022*np.sin(np.arctan2(P[..., 2], P[..., 0]+.014)*40), cut(el((-.014, .150, 0), (.119, .104, .099)), ((0, .134, 0), (-.16, -1, 0)), ((0, .172, 0), (.16, 1, 0)))(P))
    scarf = lambda P: smin(np.sqrt((np.sqrt(((P[..., 0]+.018)/1.05)**2+(P[..., 2]/1.02)**2)-.076)**2+((P[..., 1]-1.500+.12*P[..., 0])*.62)**2)-.030, rc((.075, 1.47, .035), (.140, 1.26, .055), .030, .026)(P), .03)-.004*wav(P, 45)
    return Fig(((-.24, -.005, -.40), (.28, 1.79, .40)), .0095, 2300, head(o, SK['b'], look=(-.25, -.03), beard='#1b1411')+[('jacket', '#30465a', k, 2.), ('beanie', '#5d342f', [(put(beanie, o, 1, 0, -.25, -.03), 0)], 12.0), ('scarf', '#a39a86', [(scarf, 0)], 6.0), legs2(.092, .070, .058, ((.03, .11), (-.03, -.11)), c='#2b3340', w=1.5)]+shoes('#5c4431', ((.03, .11), (-.03, -.11)), '#d0c8b8', .2, 1.06))
def woman_suit():
    s_ = .93; o = (.010, 1.380, 0); fl = lambda P, th: .017*np.clip((.98-P[..., 1])/.40, 0, 1)*np.sin(th*8+1.7*np.sin(th*3)+2*P[..., 1])+.004*wav(P, 32)
    k = [(loft([(.50, .0, .150, .205), (.70, .0, .142, .192), (.90, .0, .128, .172), (1.03, .004, .100, .132), (1.17, .012, .114, .148), (1.28, .002, .096, .146), (1.345, -.014, .060, .080)], 2.1, fl), 0)] + [(el((.062, 1.165, s*.062), (.058, .060, .058)), .04) for s in (-1, 1)] + [(el((-.012, 1.285, s*.128), (.055, .050, .058)), .04) for s in (-1, 1)] + [(arm((-.012, 1.282, s*.146), (-.055, 1.050, s*.212), (.105, .955, s*.080), (.053, .045, .036), .0045, s), .03) for s in (-1, 1)]
    hem = lambda P: np.where(((P[:, 1] < .555) | ((np.abs(P[:, 2]) < .030) & (P[:, 1] > 1.17) & (P[:, 0] > .05)))[:, None], [[178, 146, 88]], [[108, 46, 66]])
    hood = put(cut(el((-.020, .148, 0), (.112, .108, .092)), ((.030, .10, 0), (.93, -.36, 0)), ((0, -.005, 0), (0, -1, 0))), o, 1, 0, .2, -.05); cape = loft([(1.10, -.024, .150, .172), (1.25, -.020, .128, .182), (1.34, -.022, .094, .126), (1.42, -.030, .084, .086)], 2.1, lambda P, th: .009*np.sin(th*9+8*P[..., 1]))
    tail = rc((.105, 1.26, -.075), (.155, .84, -.105), .030, .042); veil = lambda P: smin(smin(hood(P), np.maximum(cape(P), (P[..., 0]-.02)*.7+(1.20-P[..., 1])*.9), .04), tail(P)-.006*np.sin(P[..., 2]*120+P[..., 1]*9), .03)
    braid = lambda P: chain(((-.105, 1.46, .0), .030), ((-.150, 1.30, .02), .027), ((-.165, 1.05, .03), .020), ((-.160, .92, .03), .012))(P)-.005*np.sin(P[..., 1]*130)
    return Fig(((-.27, -.005, -.30), (.26, 1.64, .30)), .009, 2300, head(o, SK['c'], look=(.2, -.05), man=0, lid='scarf')+[('hairline', '#17110e', [(put(cut(el((-.018, .150, 0), (.1015, .0925, .0815)), ((.012, .118, 0), (.72, -.69, 0)), ((0, .06, 0), (0, -1, 0))), o, 1, 0, .2, -.05), 0)], 12.0), ('kameez', hem, k, 2.), ('dupatta', '#b78f58', [(veil, 0)], 2.2), hand((.128, .952, .052), SK['c'], 1, (0, 0, 1.1)), hand((.118, .940, -.058), SK['c'], -1, (0, 0, 1.2)), legs2(.090, .082, .046, ((.01, .085), (-.02, -.085)), .86, .47, '#ad9468', 1.4)]+shoes('#6b2f2c', ((.01, .085), (-.02, -.085)), r=.86))
def man_shawl():
    o = (.040, 1.440, 0); fo = lambda P, th: .012*np.sin(th*5+5*P[..., 1]+1.6*np.sin(th*2))*np.clip((1.42-P[..., 1])/.3, 0, 1)+.008*np.sin(P[..., 1]*16+th*2.2+P[..., 2]*9)+.004*wav(P, 30)
    sh = [(loft([(.62, .010, .165, .232), (.78, .012, .172, .245), (1.00, .018, .172, .250), (1.18, .018, .166, .246), (1.32, .006, .138, .212), (1.41, -.008, .098, .142), (1.462, -.004, .072, .082)], 2.15, fo), 0), (chain(((-.01, 1.40, -.14), .058), ((.10, 1.28, .02), .056), ((.115, 1.15, .16), .046), ((.02, 1.10, .245), .040), k=.05), .035), (arm((0, 1.36, .18), (.03, 1.09, .262), (.195, 1.045, .238), (.066, .062, .056)), .05)]
    edge = lambda P: np.where((np.abs((P[:, 1]-.62)-.045) < .016)[:, None], [[112, 34, 30]], np.where((np.abs((P[:, 1]-.62)-.095) < .010)[:, None], [[52, 48, 42]], [[146, 132, 108]]))
    wrap = lambda P: smin(el((-.014, .172, 0), (.134, .066, .116), 0, 0, .16)(P)-.0055*np.sin((P[..., 1]*1.0-.30*P[..., 2]+.25*P[..., 0])*150), el((-.010, .215, .008), (.098, .042, .084))(P)-.004*np.sin((P[..., 0]+P[..., 2]*.6)*110), .02)
    return Fig(((-.24, -.005, -.34), (.40, 1.70, .36)), .0095, 2200, head(o, SK['d'], '#b9b2a6', look=(.0, -.10), beard='#c3bdb2', stache=1, old=1)+[('shawl', edge, sh, 2.), ('turban', '#d8cfbd', [(put(wrap, o, 1, 0, 0, -.10), 0)], 12.0), hand((.215, 1.050, .236), SK['d'], 1, (0, 0, 1.0)), ('stick', '#4a3524', [(rc((.285, .0, .262), (.250, 1.14, .236), .013, .016), 0)], .6), legs2(.086, .074, .056, ((.04, .10), (-.05, -.10)), .88, .47, '#b9ae98', 1.4)]+shoes('#4a3323', ((.04, .10), (-.05, -.10))))
def woman_basket():
    o = (.050, 1.365, 0); fl = lambda P, th: .020*np.clip((.95-P[..., 1])/.5, 0, 1)*np.sin(th*11+1.4*np.sin(th*4))+.004*wav(P, 30); chk = lambda P: np.where((((np.abs(((P[:, 1]*9)%1)-.5) < .10) | (np.abs(((np.arctan2(P[:, 2], P[:, 0])*2.2)%1)-.5) < .10)) & (P[:, 1] < .92))[:, None], [[106, 54, 46]], np.where((P[:, 1] > .92)[:, None], [[54, 74, 66]], [[70, 60, 52]]))
    k = [(loft([(.17, .0, .190, .220), (.40, .0, .172, .204), (.70, .004, .146, .186), (.92, .010, .112, .150), (.99, .014, .106, .140), (1.12, .024, .118, .150), (1.24, .022, .098, .146), (1.33, .016, .062, .080)], 2.1, fl), 0)] + [(el((.074, 1.125, s*.060), (.056, .058, .056)), .04) for s in (-1, 1)] + [(el((.012, 1.245, s*.128), (.055, .050, .058)), .04) for s in (-1, 1)] + [(arm((.012, 1.242, s*.146), (.030, 1.010, s*.205), (.128, 1.170, s*.118), (.053, .046, .037), .0045, s), .03) for s in (-1, 1)]
    scarf = lambda P: smin(cut(el((-.018, .148, 0), (.110, .102, .090)), ((.040, .118, 0), (.80, -.60, 0)), ((0, .030, 0), (0, -1, 0)))(P)-.002*np.sin(P[..., 2]*90+P[..., 1]*60), chain(((-.095, .075, 0), .036), ((-.120, .000, 0), .030), ((-.115, -.060, .01), .014))(P), .03)
    def basket(P): q = P-V3(-.225, 1.10, 0); a = np.arctan2(q[..., 2], q[..., 0]); y = q[..., 1]; r = .095+.185*np.clip((y+.26)/.52, 0, 1)**.9; d = np.sqrt(q[..., 0]**2+q[..., 2]**2)-r*.92-.0045*np.sin(y*150+np.sign(np.sin(a*12))*1.57); return np.maximum(np.maximum(d*.93, y-.26), -.26-y)
    load = lambda P: el((-.225, 1.365, 0), (.215, .115, .215))(P)-.030*wav(P, 26)-.014*wav(P, 60, 2)
    return Fig(((-.50, -.005, -.30), (.28, 1.62, .30)), .0095, 2500, head(o, SK['b'], look=(-.10, -.06), man=0, lid='scarf')+[('hairline', '#17110e', [(put(cut(el((-.018, .150, 0), (.1005, .0915, .0805)), ((.012, .122, 0), (.72, -.69, 0)), ((0, .06, 0), (0, -1, 0))), o, 1, 0, -.10, -.06), 0)], 12.0), ('dress', chk, k, 1.6), ('scarf', '#8d3f38', [(put(scarf, o, 1, 0, -.10, -.06), 0)], 6.0), hand((.135, 1.180, .112), SK['b'], 1, (0, 0, 2.6)), hand((.135, 1.180, -.112), SK['b'], -1, (0, 0, 2.6)), ('strap', '#8a734e', [(chain(((.132, 1.13, s*.105), .012), ((.085, 1.285, s*.108), .013), ((-.030, 1.305, s*.110), .013), ((-.130, 1.22, s*.115), .013), k=.01), 0) for s in (-1, 1)], .6), ('basket', '#8d7146', [(basket, 0)], .8), ('fodder', '#566440', [(load, 0)], .5)]+shoes('#3a2c22', ((.05, .085), (-.05, -.085)), r=.86))

def seated(o, sk, coat, collar, hands, elbows, look, **kw): # in a car: hips on the seat, seen from the waist up
    k = [(loft([(.76, .010, .120, .175), (.88, .012, .122, .170), (1.00, .006, .116, .176), (1.10, -.006, .100, .172), (1.165, -.016, .074, .110), (1.195, -.018, .060, .070)], 2.2, crease(26, .006)), 0)]+[(el((-.012, 1.105, s*.140), (.064, .056, .064)), .04) for s in (-1, 1)]+[(arm((-.012, 1.098, s*.165), elbows(s), hands(s), (.060, .050, .038), .005, s), .03) for s in (-1, 1)]+[(chain(((.02, .82, s*.09), .095), ((.34, .80, s*.12), .070), k=.03), .05) for s in (-1, 1)]
    return Fig(((-.22, .68, -.34), (.50, 1.50, .34)), .0095, 1000, head(o, sk, look=look, **kw)+[('coat', coat, k, 1.6), ('collar', collar, [(rc((-.020, 1.185, 0), (-.012, 1.215, 0), .062, .058), 0)], 2.)]+[hand(hands(s), sk, s, (0, 0, 1.6)) for s in (-1, 1)])
def driver(): return seated((.020, 1.228, 0), SK['b'], '#5d6058', '#c9c0ac', lambda s: (.385, 1.045, s*.150), lambda s: (.150, .925, s*.235), (0, .04), stache=1)
def rider(): return seated((.020, 1.212, 0), SK['c'], '#6d3a34', '#b9a98a', lambda s: (.230, .885, s*.060), lambda s: (.020, .900, s*.225), (.35, .02))

# ------------------------------------------------------------------ animals
def hexs(*c): return [np.array([int(x[j:j+2], 16) for j in (1, 3, 5)]) for x in c]
def cow(hide='#c9c0ae', dark='#8b8375', patch=None):
    fl = lambda s: chain(((.40, .84, s*.130), .098), ((.430, .60, s*.140), .062), ((.425, .40, s*.138), .050), ((.415, .17, s*.138), .033), ((.425, .105, s*.138), .038), k=.05); hl = lambda s: chain(((-.545, .86, s*.120), .150), ((-.430, .665, s*.155), .098), ((-.585, .455, s*.145), .052), ((-.600, .390, s*.145), .046), ((-.560, .155, s*.145), .033), ((-.548, .105, s*.145), .038), k=.055)
    b = [(rc((-.42, .93, 0), (.32, .92, 0), .285, .290), 0), (el((-.05, .825, 0), (.50, .26, .285)), .08), (el((-.585, 1.00, 0), (.225, .245, .215)), .09), (el((.42, .95, 0), (.225, .305, .205)), .08), (rc((-.60, 1.205, 0), (.30, 1.185, 0), .045, .050), .10), (el((.345, 1.275, 0), (.165, .135, .080), 0, 0, -.15), .07), (put(rc((0, 0, 0), (.400, .235, 0), .185, .100), (.50, 1.05, 0)), .09), (el((.655, .860, 0), (.200, .200, .022), 0, 0, .75), .05), (el((.865, 1.080, 0), (.110, .130, .020), 0, 0, .7), .04)] + [(el((-.44, 1.175, s*.135), (.075, .050, .050)), .07) for s in (-1, 1)] + [(el((-.775, 1.125, s*.075), .040), .05) for s in (-1, 1)]
    b += [(fl(s), .06) for s in (-1, 1)] + [(hl(s), .07) for s in (-1, 1)] + [(chain(((-.785, 1.160, 0), .032), ((-.850, 1.02, 0), .024), ((-.862, .75, .012), .016), ((-.845, .50, .02), .012), k=.02), .02)]
    H = (.905, 1.325, 0); A = (0, .10, -.62); hd = [(el((-.012, .020, 0), (.098, .100, .088)), 0), (rc((.03, .005, 0), (.285, -.018, 0), .086, .056), .05), (el((.10, -.055, 0), (.130, .050, .052)), .04), (el((.300, -.020, 0), (.052, .050, .058)), .03)] + [(rc((.055, .062, s*.050), (.085, .055, s*.066), .021, .017), .03) for s in (-1, 1)]
    ear = [(put(el((-.055, .035, s*.185), (.030, .046, .108), s*-.38, s*.35, 0), H, 1, *A), .015) for s in (-1, 1)]; b += [(put(f, H, 1, *A), .05 if i == 0 else k) for i, (f, k) in enumerate(hd)]+ear
    horn = [(chain(((.872, 1.430, s*.052), .027), ((.850, 1.505, s*.118), .024), ((.880, 1.600, s*.150), .016), ((.935, 1.665, s*.140), .006), k=.02), 0) for s in (-1, 1)]
    hx = hexs(hide, dark, '#e9e2d2', '#3d332b')
    def paint(P):
        n = wav(P, 7, .6)*.5+wav(P, 13, 2)*.25; o = np.tile(hx[0], (len(P), 1)).astype(float)
        if patch: o[(wav(P, 5.2, patch)+.55*wav(P, 11, 1+patch)) > .02] = hx[1]
        else: o[(P[:, 1] > 1.22+.05*n) & (P[:, 0] > .15) & (P[:, 0] < .62)] = hx[1]; o[(P[:, 1] < .36+.06*n)] = hx[1]*.5+hx[0]*.5
        o[(P[:, 1] < .74) & (np.abs(P[:, 0]) < .30) & (np.abs(P[:, 2]) < .14)] = hexs('#b9a08c')[0]; return o
    snout = [(put(el((.318, -.026, 0), (.044, .046, .056)), H, 1, *A), 0)]; eye = [(put(el((.075, .040, s*.077), (.018, .015, .013)), H, 1, *A), 0) for s in (-1, 1)]
    hoof = [(chain(((x+dx, .075, s*z), .040), ((x+.035, .030, s*z), .046), k=.02), 0) for x, z, dx in ((.42, .138, .005), (-.552, .145, .005)) for s in (-1, 1)]; hoof = [(cut(f, ((0, .002, 0), (0, -1, 0))), k) for f, k in hoof]
    return Fig(((-.98, -.004, -.34), (1.30, 1.72, .34)), .0145, 2700, [('hide', paint, b, 1.), ('horn', '#4d443a', horn, 1.2), ('snout', '#2a2320', snout, 2.5), ('eye', '#0f0c0b', eye, 3.), ('hoof', '#2a231d', hoof, .7), ('udder', '#b08d7c', [(el((-.27, .640, 0), (.125, .085, .095)), 0)]+[(rc((-.27+dx, .585, s*.042), (-.27+dx, .530, s*.045), .015, .010), .015) for s in (-1, 1) for dx in (-.045, .045)], .5), ('tuft', '#2b231d', [(el((-.842, .420, .022), (.030, .105, .030)), 0)], .5)], [(fl(-1), 1, .80), (fl(1), -1, .80), (hl(-1), -1, .80), (hl(1), 1, .80)])
def yak():
    fl = lambda s: chain(((.44, .72, s*.150), .100), ((.455, .36, s*.150), .062), ((.445, .10, s*.150), .046), k=.05); hl = lambda s: chain(((-.54, .74, s*.150), .125), ((-.545, .40, s*.155), .064), ((-.530, .10, s*.155), .046), k=.05)
    shag = lambda P: .030*np.sin(P[..., 0]*34+2.2*np.sin(P[..., 2]*17+P[..., 1]*3)+1.2*np.sin(P[..., 0]*11))*np.clip((1.10-P[..., 1])/.5, 0, 1)+.010*np.sin(P[..., 0]*80+P[..., 2]*50+3*np.sin(P[..., 1]*6))
    core = [(rc((-.46, 1.02, 0), (.36, 1.06, 0), .315, .335), 0), (el((.36, 1.34, 0), (.30, .215, .160)), .12), (el((-.60, 1.05, 0), (.24, .26, .235)), .09), (put(rc((0, 0, 0), (.36, -.06, 0), .235, .140), (.60, 1.13, 0)), .10), (loft([(.36, -.02, .640, .268), (.55, -.02, .680, .320), (.85, -.02, .660, .335), (1.05, -.02, .560, .300)], 2.4), .08), (el((-.84, .86, 0), (.105, .36, .120)), .06)]
    def body(P):
        d = None
        for f, k in core: q = f(P); d = q if d is None else smin(d, q, k)
        return d-shag(P)
    H = (1.02, 1.09, 0); A = (0, -.08, -.85); hd = [(el((0, .010, 0), (.120, .118, .108)), 0), (rc((.03, 0, 0), (.275, -.018, 0), .098, .064), .05), (lambda P: el((-.01, .085, 0), (.095, .060, .100))(P)-.012*np.sin(P[..., 2]*90+P[..., 0]*40), .03)] + [(el((-.055, .000, s*.165), (.028, .038, .078), s*-.5, 0, 0), .015) for s in (-1, 1)]
    horn = [(chain(((.985, 1.205, s*.085), .036), ((.960, 1.275, s*.235), .032), ((.985, 1.405, s*.325), .024), ((1.045, 1.545, s*.300), .008), k=.03), 0) for s in (-1, 1)]; pt = lambda P: np.where((P[:, 0] < -.76)[:, None], hexs('#4a3d32'), np.where((P[:, 1] < .56+.06*wav(P, 14))[:, None], hexs('#33271f'), hexs('#231b16')))
    hoof = [(cut(rc((x, .06, s*z), (x+.03, .03, s*z), .050, .054), ((0, .002, 0), (0, -1, 0))), 0) for x, z in ((.445, .150), (-.530, .155)) for s in (-1, 1)]
    return Fig(((-1.02, -.004, -.42), (1.36, 1.62, .42)), .0155, 2700, [('coat', pt, [(body, 0)]+[(fl(s), .03) for s in (-1, 1)]+[(hl(s), .03) for s in (-1, 1)]+[(put(f, H, 1, *A), .06 if i == 0 else k) for i, (f, k) in enumerate(hd)], 1.), ('horn', '#8c8272', horn, 1.2), ('snout', '#6a5d50', [(put(el((.295, -.022, 0), (.050, .054, .064)), H, 1, *A), 0)], 2.), ('eye', '#0c0908', [(put(el((.085, .030, s*.095), (.017, .015, .013)), H, 1, *A), 0) for s in (-1, 1)], 2.5), ('hoof', '#171210', hoof, .6)], [(fl(-1), 1, .62), (fl(1), -1, .62), (hl(-1), -1, .62), (hl(1), 1, .62)])
def sheep():
    fl = lambda s: chain(((.225, .44, s*.080), .052), ((.232, .25, s*.082), .029), ((.228, .035, s*.082), .021), k=.03); hl = lambda s: chain(((-.250, .46, s*.085), .068), ((-.290, .27, s*.088), .031), ((-.262, .035, s*.088), .021), k=.03)
    wool = [(rc((-.24, .585, 0), (.18, .590, 0), .178, .172), 0), (el((-.28, .585, 0), (.145, .170, .155)), .05), (put(rc((0, 0, 0), (.145, .125, 0), .130, .088), (.22, .64, 0)), .06), (rc((-.41, .62, 0), (-.445, .46, 0), .038, .028), .04)]
    def fleece(P):
        d = None
        for f, k in wool: q = f(P); d = q if d is None else smin(d, q, k)
        return d-.013*wav(P, 46)-.007*wav(P, 90, 2)
    H = (.405, .815, 0); A = (0, .15, -.72); hd = [(el((0, 0, 0), (.072, .068, .058)), 0), (rc((.02, 0, 0), (.150, -.012, 0), .054, .034), .03)] + [(el((-.020, .012, s*.098), (.018, .026, .052), s*-.55, 0, 0), .012) for s in (-1, 1)]
    return Fig(((-.54, -.004, -.24), (.62, .98, .24)), .0105, 1500, [('wool', '#cfc6b2', [(fleece, 0)], 1.), ('skin', '#2b221d', [(put(f, H, 1, *A), k) for f, k in hd]+[(fl(s), .01) for s in (-1, 1)]+[(hl(s), .01) for s in (-1, 1)], 1.6), ('eye', '#c9a24a', [(put(el((.050, .018, s*.052), (.011, .010, .008)), H, 1, *A), 0) for s in (-1, 1)], 2.)], [(fl(-1), 1, .44), (fl(1), -1, .44), (hl(-1), -1, .44), (hl(1), 1, .44)])
def elephant():
    fl = lambda s: chain(((.78, 1.55, s*.36), .300), ((.82, .85, s*.38), .205), ((.80, .14, s*.38), .200), k=.12); hl = lambda s: chain(((-.86, 1.50, s*.34), .380), ((-.78, .92, s*.38), .225), ((-.90, .52, s*.38), .175), ((-.86, .14, s*.38), .190), k=.12); wr = lambda P: .012*np.sin(P[..., 1]*42+5*np.sin(P[..., 0]*3.1+P[..., 2]*2))*.7+.010*wav(P, 15)
    core = [(rc((-.62, 1.86, 0), (.50, 1.84, 0), .80, .77), 0), (el((-.05, 1.55, 0), (1.05, .62, .78)), .25), (el((-1.02, 1.78, 0), (.52, .66, .60)), .2), (rc((-.7, 2.55, 0), (.45, 2.42, 0), .14, .16), .25)] + [(fl(s), .14) for s in (-1, 1)] + [(hl(s), .16) for s in (-1, 1)] + [(rc((.85, 2.02, 0), (1.28, 2.18, 0), .56, .46), .15), (el((1.42, 2.44, 0), (.44, .46, .40)), .12), (el((1.36, 2.78, .17), (.26, .20, .20)), .10), (el((1.36, 2.78, -.17), (.26, .20, .20)), .10), (el((1.66, 2.16, 0), (.30, .34, .32)), .12), (chain(((1.80, 2.18, 0), .235), ((2.00, 1.72, 0), .180), ((2.06, 1.20, 0), .135), ((2.02, .72, 0), .100), ((2.10, .36, 0), .080), ((2.22, .30, 0), .070), k=.08), .10), (el((1.52, 1.86, 0), (.20, .12, .12)), .08), (chain(((-1.50, 2.10, 0), .060), ((-1.62, 1.60, 0), .045), ((-1.60, 1.00, 0), .030), k=.03), .05)]
    def body(P):
        d = None
        for f, k in core: q = f(P); d = q if d is None else smin(d, q, k)
        return d-wr(P)
    ear = [(lambda P, s=s: el((1.10, 2.16, s*.64), (.400, .560, .040), s*.20, s*.62, .10)(P)-.018*np.sin(P[..., 1]*9+P[..., 0]*7), 0) for s in (-1, 1)]; pt = lambda P: np.where(((P[:, 0] > 1.55) & (P[:, 1] > 1.2+.3*wav(P, 4)) & (wav(P, 9) > .15))[:, None], hexs('#7d6a60'), hexs('#5f5953'))
    return Fig(((-1.76, -.004, -.98), (2.36, 3.05, .98)), .032, 3000, [('hide', pt, [(body, 0)], 1.), ('ear', '#645b55', ear, 1.), ('tusk', '#ddd5c0', [(chain(((1.82, 1.94, s*.19), .062), ((2.10, 1.62, s*.26), .054), ((2.40, 1.52, s*.27), .022), k=.05), 0) for s in (-1, 1)], 1.2), ('eye', '#0d0a09', [(el((1.745, 2.40, s*.300), (.034, .030, .028)), 0) for s in (-1, 1)], 2.), ('nail', '#a79c8c', [(el((x+.17, .075, s*(.38+dz)), (.045, .055, .042)), 0) for x in (.80, -.86) for s in (-1, 1) for dz in (-.11, 0, .11)], .5), ('tuft', '#1f1a17', [(el((-1.60, .84, 0), (.045, .19, .045)), 0)], .4)], [(fl(-1), 1, 1.3), (fl(1), -1, 1.3), (hl(-1), -1, 1.3), (hl(1), 1, 1.3)])
def monkey():
    fur = lambda P: .004*np.sin(P[..., 1]*120+3*np.sin(P[..., 0]*40+P[..., 2]*30)); core = [(chain(((-.045, .125, 0), .110), ((-.010, .260, 0), .100), ((.045, .395, 0), .084), k=.05), 0), (rc((.055, .43, 0), (.080, .50, 0), .050, .048), .04), (el((.078, .555, 0), (.074, .072, .066)), .02)] + [(chain(((-.050, .130, s*.080), .070), ((.115, .205, s*.115), .048), ((.090, .040, s*.120), .030), ((.155, .025, s*.125), .022), k=.03), .03) for s in (-1, 1)] + [(chain(((.040, .390, s*.078), .044), ((.075, .265, s*.120), .030), ((.150, .185, s*.080), .022), k=.02), .03) for s in (-1, 1)] + [(chain(((-.140, .070, 0), .024), ((-.300, .040, .06), .020), ((-.440, .050, .02), .017), ((-.540, .110, -.02), .012), k=.02), .02)]
    def body(P):
        d = None
        for f, k in core: q = f(P); d = q if d is None else smin(d, q, k)
        return d-fur(P)
    f = [(el((.116, .548, 0), (.046, .054, .046)), 0), (el((.150, .528, 0), (.034, .028, .030)), .02)] + [(el((.060, .565, s*.070), (.014, .022, .010)), 0) for s in (-1, 1)]
    return Fig(((-.62, -.004, -.20), (.24, .68, .20)), .0085, 1200, [('fur', lambda P: np.where((P[:, 0]-.25*P[:, 1] > .035)[:, None] & (P[:, 1] < .42)[:, None], hexs('#a8987c'), hexs('#7f6d53')), [(body, 0)], 1.), ('face', '#a9695a', f, 2.5), ('eye', '#0e0b0a', [(el((.156, .565, s*.020), (.009, .008, .008)), 0) for s in (-1, 1)], 3.), ('hand', '#4a3a32', [(el((.165, .176, s*.076), (.022, .014, .016)), 0) for s in (-1, 1)]+[(el((.180, .014, s*.127), (.034, .014, .018)), 0) for s in (-1, 1)], 1.)])
ALL = dict(kurta=man_kurta, jacket=man_jacket, suit=woman_suit, shawl=man_shawl, basket=woman_basket, cow=cow, cow2=lambda: cow('#e6ddcb', '#7a4a2c', 1.9), yak=yak, sheep=sheep, elephant=elephant, monkey=monkey, driver=driver, rider=rider)

def one(nm): return pack(mesh(ALL[nm]()))
if __name__ == '__main__':
    from multiprocessing import Pool
    root = pathlib.Path(__file__).parent.parent; names = sys.argv[1:] or list(ALL); out = pathlib.Path(os.environ.get('OUT', root/'assets')); head_, body_ = [], b''
    with Pool(min(3, len(names))) as P:
        for nm, (v, t, b) in zip(names, P.imap(one, names)): head_ += [nm, v, t]; body_ += b; print(nm, v, 'corners', t, 'triangles', len(b)//1024, 'KB', flush=True)
    h = json.dumps(head_).encode(); z = zlib.compress(len(h).to_bytes(4, 'little')+h+body_, 9); (out/'bodies.z').write_bytes(z); print(len(z)//1024, 'KB')
