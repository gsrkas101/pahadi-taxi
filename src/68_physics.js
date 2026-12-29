/* ============================================================== physics
   A vehicle here is a mass on four springs and two axles. The tyres can only push so hard: what they spend on braking or pulling
   is missing in the bend, and the weight that moves onto one axle is taken from the other. Everything the driver feels comes out of that. */
/* m: kilograms. P: engine power per kilogram at the wheels. a: the most a careful clutch gives. V: the speed (m/s) where each gear runs out of revs. ts: seconds per gear change.
   lf, lr: front and rear axle from the middle. tw: half the track. cg: height of the weight. dw: driven wheels (0 rear, 1 front, 2 all). hz, dmp: how softly it stands. rev: idle and top speed of the engine, cyl: strokes heard per two turns */
const MAKE = {
  amby:  { m: 1250,  P: 52, a: 4.4, V: [9.5, 16.5, 25.5, 38], ts: .26, lf: 1.23, lr: 1.23, tw: .67, cg: .56, dw: 0, hz: 1.25, dmp: .33, drag: .0016, rev: [750, 4800], cyl: 4 },
  auto:  { m: 520,   P: 25, a: 3.5, V: [5.4, 9.6, 15, 21.5],  ts: .22, lf: .95, lr: .86, tw: .52, cg: .60, dw: 0, hz: 1.8, dmp: .30, drag: .0021, rev: [1100, 5500], cyl: 2 },
  hatch: { m: 720,   P: 56, a: 4.8, V: [9.5, 16.5, 25.5, 38], ts: .22, lf: 1.05, lr: 1.02, tw: .60, cg: .50, dw: 1, hz: 1.6, dmp: .38, drag: .0017, rev: [850, 6000], cyl: 3 },
  bike:  { m: 330,   P: 74, a: 5.6, V: [11, 17.5, 25, 34, 44], ts: .16, lf: .70, lr: .70, tw: .10, cg: .62, dw: 0, hz: 2.0, dmp: .42, drag: .0019, rev: [1000, 5600], cyl: 1 },
  jeep:  { m: 1600,  P: 58, a: 4.6, V: [8, 14.5, 23.5, 36],   ts: .28, lf: 1.32, lr: 1.28, tw: .70, cg: .72, dw: 2, hz: 1.6, dmp: .32, drag: .0018, rev: [700, 3900], cyl: 4 },
  van:   { m: 3600,  P: 46, a: 3.4, V: [6.8, 12, 18.5, 26, 35], ts: .34, lf: 1.78, lr: 1.65, tw: .78, cg: .95, dw: 0, hz: 1.45, dmp: .32, drag: .0015, rev: [700, 3600], cyl: 4 },
  bus:   { m: 10500, P: 36, a: 2.5, V: [5, 9, 14.5, 21, 29],  ts: .46, lf: 2.6, lr: 2.3, tw: 1.0, cg: 1.25, dw: 0, hz: 1.2, dmp: .28, drag: .0011, rev: [550, 2600], cyl: 6 },
  truck: { m: 12500, P: 34, a: 2.4, V: [4.6, 8.4, 13.5, 20, 28], ts: .50, lf: 2.35, lr: 2.02, tw: 1.0, cg: 1.4, dw: 0, hz: 1.4, dmp: .30, drag: .0011, rev: [500, 2400], cyl: 6 },
};
for (const c of CARS) Object.assign(c, MAKE[c.k]);
const GR = 9.81, turnK = c => (4*c.hl*c.hl + 4*c.hw*c.hw)/11; // resistance to being spun, per kilogram
/* torque over engine speed: full in the middle, weaker at both ends, nothing above the red line */
const torque = x => Math.max(0, 1 - 1.5*(x-.52)**2)*clamp((1.05-x)*20, 0, 1), TORQ = 1/.711;
/* sideways grip over slip: it rises at once, has a peak, and is weaker again once the tyre really slides. On snow and gravel the peak is lower, later and softer */
const tyre = (q, lo) => Math.sin((1.35 - .12*lo)*Math.atan((19 - 6*lo)*q)), peakAt = lo => .122 + .11*lo;
const looseness = () => clamp((wx.road ? .55 + wx.road*.45 : 0) + (def.dirt||0)*.7 + (Math.abs(pl.d) > HW+.25 ? .5 : 0), 0, 1);

/* ---- engine and gearbox. The driver changes gear, but the engine has to be in the right one */
const pull = (g, sp, x = sp/C.V[g-1]) => Math.min(C.a + up.engine*.32, C.P*(1 + up.engine*.14)*TORQ*torque(Math.max(x, g < 2 ? .4 : .16))/C.V[g-1]);
function gearbox(dt, t, vf, load) { const V = C.V, sp = Math.max(0, vf); let g = pl.gr = clamp(pl.gr||1, 1, V.length); pl.sh = Math.max(0, (pl.sh||0) - dt); const x = sp/V[g-1];
  if (!pl.sh) { if (g < V.length && x > (t > .3 ? .93 : 1) && (x > 1.02 || pull(g+1, sp) > load + .12)) g++; else if (g > 1 && (x < .36 || (t > .3 && sp < V[g-2]*.80 && (sp < V[g-2]*.62 || pull(g, sp) < load + .25)))) g--; if (g !== pl.gr) { pl.sh = C.ts*(g > pl.gr ? 1 : .6); pl.gr = g; } }
  // the needle: tied to the wheels, except while the clutch slips or a wheel spins
  const idle = C.rev[0]/C.rev[1], to = vf < -.3 ? idle + Math.min(.5, -vf*.09) : Math.max(sp/V[g-1], idle, (g < 2 ? .40 : .2)*t, pl.spin*.95*t); pl.rpm += (Math.min(1.04, to) - pl.rpm)*Math.min(1, dt*(pl.sh ? 9 : 14)); }

/* ---- driving help, only for those who switch it on in the settings. The road is followed for you and the arrows move the car across it, so a tap does the same in a bend as on the straight.
   It cannot be steered into a wall or over an edge, and it brakes when it is too fast for the bend ahead or for something standing there. The handbrake switches it off.
   top: the speed that is still safe here. kR, kL: how sharply the road turns to the right and to the left in the next second. xR, xL: how far over the car can go before it touches somebody */
const aid = { top: 99, kR: 0, kL: 0, xR: 9, xL: -9, idle: 0, key: 0, press: 0, home: false, wait: 0, hoot: 0, still: 0 }, _k = {};
const helped = u => opt.pilot && !auto && !u.h && (state === 'play' || state === 'over');
/* without it nobody but the player steers or brakes. The car only answers more eagerly than a real one: the nose follows the wheel at once and stops turning when it is let go,
   the tyres hold better in a bend, no wheel locks or spins, and a flat brush against a wall is a scrape, not a crash. The handbrake gives the bare physics, for sliding */
const byHand = u => !opt.pilot && !auto && !u.h && state === 'play';
const roomD = () => EDGE - .3 - C.hw; // as far from the middle as the car can go
function watchRoad(dt, u) { aid.top = 99; aid.kR = aid.kL = 0; aid.xR = 9; aid.xL = -9; aid.home = false; if (!helped(u)) return; const R = road, v = Math.max(0, pl.v), mu = gripNow(), ab = Math.min(5.4, mu*7)*Math.min(1, C.brk/7.4), al = Math.min(mode === 'trial' ? 9.4 : 6.8, mu*GR)*clamp(1.25 - C.cg*.36, .72, 1), /* no faster than the passenger likes or the tyres hold, and a tall one takes more care */ d0 = clamp(pl.d, -2.6, 2.6), see = v*v/(2*ab) + 14, W = roomD(); let top = 99; const cap = (x, why) => { if (x < top) { top = x; aid.why = why; } }; aid.why = '';
  // even the shortest tap moves the car
  if (Math.abs(u.s) >= .08) { if (u.s*aid.key <= 0) aid.press = 0; aid.key = u.s; aid.press += dt; aid.idle = 0; } else if (Math.abs(aid.key) > .9 && aid.press < .13) { u.s = aid.key; aid.press += dt; } else { aid.key = aid.press = 0; aid.idle += dt; }
  for (let q = 0; q < see; q += 3) { const s = pl.s + q; if (s > R.len) break; const k = at(s, 0, _k).k; cap(Math.sqrt(al/Math.max(Math.abs(k/(1 - k*d0)), .0012) + 2*ab*Math.max(0, q - 3 - C.hl*.5)), 'bend'); if (q < 6 + v*.9) { if (k > 0) aid.kR = Math.max(aid.kR, k); else aid.kL = Math.max(aid.kL, -k); } }
  // everybody and everything near: which side is free, and how fast may we come closer?
  const ds = clamp(pl.d + v*Math.sin(wrap(pl.a - R.A[pl.i]))*.5, -W, W); let slow = 0, busy = false, meetIn = 99;
  const keep = (d, w, g, len, soon, side) => { if (g < -len || g > len + soon) return; const x = w + C.hw + .2, off = pl.d - d, L = d - x > -W, r = d + x < W; if (Math.abs(off) > x - .3) side = off < 0 ? -1 : 1; else if (!side && Math.abs(off) > x - 1) side = off < 0 ? (L ? -1 : 0) : r ? 1 : 0; else if (side) side = side < 0 ? (L ? -1 : r ? 1 : 0) : r ? 1 : L ? -1 : 0; if (side < 0) aid.xR = Math.min(aid.xR, Math.max(-W, d - x)); else if (side > 0) aid.xL = Math.max(aid.xL, Math.min(W, d + x)); };
  for (const o of TV) if (o.on && !(o.pass > 0) && o.dir < 0 && o.s > pl.s - 6) meetIn = Math.min(meetIn, (o.s - pl.s - o.L/2 - C.hl)/Math.max(v + o.v, 4));
  for (const o of TV) { if (!o.on || o.pass > 0) continue; const g = o.s - pl.s; if (g < -14 || g > 75) continue; const same = o.dir > 0, d = (same ? -1.85 : 1.85) + o.off, len = o.L/2 + C.hl + .6, w = o.Wd/2 + .055*(o.L*o.L + C.hl*C.hl*2)*Math.abs(R.K[o.s/DS|0]||0); /* a long one needs more room in a bend */
    if (same && g > -len-2 && g < 30) busy = true; keep(d, w, g, len, same ? Math.max(0, v - o.v)*.6 : (v + o.v)*1.8, same ? 0 : -1); if (g < 0) continue; const over = w + C.hw + .15 - Math.abs(d - ds), room_ = Math.max(0, g - len - 1.3); if (over <= 0) continue;
    if (same) { cap(g < len ? (over > .3 ? Math.max(0, o.v - 1.5) : 99) : o.v + Math.sqrt(2*ab*room_*.6), 'ahead'); if (g < 24 && !(o.give > 0)) slow = 1.8; } else if (g < 50) { cap(Math.max(2.2, Math.sqrt(2*ab*Math.max(0, room_ - 4)*.6)), 'oncoming'); o.nose = g < len+4 && o.v < 1 && v < 2.6 ? (o.nose||0) + dt : 0; if (o.nose > .4 && !(o.back > 0)) o.back = 3; /* nose to nose: the other driver backs up, as is the custom on these roads */ } }
  for (const h of hazards) { const g = h.s - pl.s; if (g < -4 || g > 60) continue; const cow = !!h.B, there = cow && h.go && Math.abs(h.d) > 3.4 && !h.B.own /* it has crossed and stands at the side now */, d = cow && h.go ? clamp(h.d + h.go*h.B.v*clamp(g/Math.max(v, 3), 0, 1.6), -4.2, 4.2) : h.d, w = h.r + .1; if (Math.abs(d + 1.8) < w + C.hw + .5) busy = true; keep(d, w, g, h.r + C.hl + .3, v*.8, there ? -Math.sign(h.d) : !cow && aid.idle > .25 && v < 9 ? (meetIn < 5 && d > -2.6 ? -1 : d < 0 ? 1 : -1) : 0);
    if (g > 0 && ds > Math.min(d, there ? d : h.d) - w - C.hw - .1 && ds < Math.max(d, there ? d : h.d) + w + C.hw + .1) { cap(Math.max(cow && !there ? 0 : 1.9, Math.sqrt(2*ab*Math.max(0, g - h.r - C.hl - (cow ? 2 : 1.2)))), h.type); if (g < 30 && cow && !h.B.own && !h.go) slow = 1; } }
  // something stands in our lane and somebody comes the other way: whoever is nearer goes first, the other one waits
  const b = inOurWay(); if (b && b.s - pl.s > b.r + C.hl + .5) for (const o of TV) if (o.on && !(o.pass > 0) && o.dir < 0 && o.s > pl.s && !waitsFor(o, b.s) && o.s - b.s < 8 + o.v*(b.s - pl.s + 9)/Math.max(v, 5)) { aid.xR = Math.min(aid.xR, Math.max(pl.d, -1.1)); if (v > 3) cap(Math.sqrt(2*ab*Math.max(0, b.s - pl.s - b.r - C.hl - 3)), 'turns'); }
  if (aid.xL > aid.xR) { const m = Math.abs(aid.xL) > Math.abs(aid.xR); if (m) aid.xL = aid.xR; else aid.xR = aid.xL; }
  // held up by somebody: after a while the driver sounds the horn, as everybody here does
  aid.wait = slow ? aid.wait + dt : 0; if (slow && aid.wait > slow && clock > aid.hoot && state === 'play') { aid.hoot = clock + 5; sfx.horn(1, .35); } if (clock < aid.hoot - 4.7) pl.horn = u.horn = true;
  // nobody wants to stay on the wrong side of the road for long, except for coins
  aid.home = !busy && aid.idle > .9 && pl.d > -.95 && !coins.some(c => c.on && c.s > pl.s-2 && c.s < pl.s+32 && Math.abs(c.d - pl.d) < 1.7);
  aid.top = top; const over = v - top; if (over > -.7) { u.t *= clamp(-over/.7, 0, 1); if (over > 0) u.b = Math.max(u.b, clamp(.12 + over*.6, 0, 1)); } }

/* the player's hands on the wheel. An arrow is all or nothing, a hand is not: a short tap turns the wheel a little, a held arrow has it all the way round in a seventh of a second,
   and the other arrow throws it straight across: that is how somebody gets round what suddenly stands in front. A wheel on the screen or a stick is followed as it is, only without the steps between two touches */
function steerWheel(dt, u) { const st = pl.st, same = u.s*st >= 0; let to = u.s, w = 45; if (u.key) { pl.hold = u.s ? same ? Math.min(1, pl.hold + dt/.14) : 0 : Math.max(0, pl.hold - dt/.3); to = u.s*(.4 + .6*pl.hold); w = u.s && !same ? 42 : 36; } pl.sv += (w*w*(to - st) - 2*w*pl.sv)*dt; pl.st = clamp(st + pl.sv*dt, -1, 1); }
/* ---- one small step of the road journey */
function drive(dt, u) {
  const hp = helped(u) && pl.v > -.4 && !(u.b > 0 && pl.v < .5) ? 1 : 0, me = byHand(u) ? 1 : 0, easy = hp || me, G = 1 + .2*hp + .8*me; // G: the tyres hold sideways a little better than real ones
  const R = road, lo = looseness(), wet = wx.wet && !wx.road ? wx.wet : 0; let mu = gripNow(); let c = Math.cos(pl.a), s = Math.sin(pl.a), vf = pl.vx*c + pl.vz*s, vl = -pl.vx*s + pl.vz*c, yr = pl.yaw; const sp = Math.abs(vf), L = C.lf + C.lr; mu *= 1 - .14*wet*clamp((sp-17)/10, 0, 1); // standing water carries a fast tyre
  // hands and feet: quick, but not instant
  const rate = Math.abs(u.s) > Math.abs(pl.st) && u.s*pl.st >= 0 ? 14 : 18; if (!opt.pilot && !auto) steerWheel(dt, u); else pl.st += clamp(u.s - pl.st, -rate*dt, rate*dt); pl.thr += clamp((u.t||0) - pl.thr, -12*dt, 8*dt); const wantB = u.b > 0 && vf > .4 ? u.b : 0; pl.brk += clamp(wantB - pl.brk, -14*dt, 9*dt);

  // steering. A full turn of the wheel is as much as the front tyres can use at this speed, so the keys never ask for more than the road gives
  const pk = peakAt(lo), side = mu*1.17*G, lock = .64*Math.min(1.12, C.turn), most = Math.min(lock, Math.atan(L*side*GR/Math.max(sp*sp, 1)) + pk*1.04); const yh = 0, p = at(pl.s), rs = wrap(pl.a - p.a + p.k*DS*.5); // against the true direction of the road here. The stored one jumps from point to point, and is half a step ahead
  // with help the driver asks for a direction across the road. What is steered is the way the car travels, not its nose: from the bend it has to follow comes the push it needs
  // from the tyres (f, as a part of what they can give), from that the small angle at which the body has to stand (bs), and the front wheels are turned to match (dh)
  let ask = 0, dh = 0; const hw = hp*clamp((Math.cos(rs)-.1)/.3, 0, 1); if (hw) { const v1 = Math.max(sp, 3), bt = Math.atan2(vl, v1), way = rs + bt, k = at(Math.min(R.len, pl.s + sp*.14), 0, _k).k, follow = sp*Math.cos(way)*k/(1 - k*clamp(pl.d, -3, 3)), bendy = clamp(Math.abs(follow)/.5, 0, 1), heavy = clamp(1.3 - C.hl*.13, .66, 1), quick = heavy*clamp(mu/.7, .6, 1), asin = x => Math.asin(clamp(x, -.58, .58));
    let th = pl.st*asin((3 + 2.6*clamp((aid.press-.1)/.45, 0, 1))*quick/v1); /* a tap moves it a little, a held key moves it fast */ th *= 1 - .74*clamp((pl.st > 0 ? aid.kR : aid.kL)*sp/.42, 0, 1)*clamp((aid.press-.18)/.35, 0, 1); // held into the bend, the key means "round it" and moves the car inwards only gently. A short press always counts in full
    if (Math.abs(u.s) < .08) { th -= Math.sign(k)*.045*bendy*(1 - Math.abs(pl.st)); /* hands off: a bend carries it outwards */ if (aid.home) th += asin(clamp((-1.6-pl.d)*.5, -.9, 0)/v1); }
    const W = roomD(), gR = Math.min(W, aid.xR) - pl.d, gL = pl.d - Math.max(-W, aid.xL), soft = clamp(mu/.85, .55, 1), use = follow*sp, lim = (g, a) => asin((g > 0 ? Math.min(g*2.4*soft, Math.sqrt(.8*Math.max(1.5, a)*g)) : Math.max(-4.5, g*3))/v1), end = g => asin(Math.max(.05, (g+.12)/C.hl)), hi = Math.min(lim(gR, side*GR + use), end(gR), end(pl.d + W + .15)), lo_ = -Math.min(lim(gL, side*GR - use), end(gL), end(W + .15 - pl.d)); th = lo_ > hi ? (lo_+hi)/2 : clamp(th, lo_, hi);
    const most_ = sp*Math.tan(lock)*1.15/L /* standing still nobody turns */, f = clamp((follow + wrap(th - way)*7*heavy)*v1/(side*GR), -.97, .97), bend = clamp(f*side*GR/v1, -most_, most_), q = Math.tan(Math.asin(f)/(1.35 - .12*lo))/(19 - 6*lo), bs = C.lr*bend/v1 - q; ask = bend + (bt - bs)*11; const sg = Math.sign(bend), least = Math.min(Math.abs(bend), (vl*sg + pk*Math.max(sp, 5)*.9)/C.lr); if (ask*sg < least) ask = sg*Math.max(0, least); /* the nose turns at once, as fast as the rear tyres follow */ ask = clamp(ask, -most_ - .1, most_ + .1); dh = clamp(Math.atan2(vl + C.lf*yr, v1) + q, -lock, lock); }
  // standing across the road with the nose against something, and the driver wants to go: it is brought round
  aid.still = hp && u.t > 0 && sp < 1.3 && Math.abs(rs) > .45 ? aid.still + dt : 0;
  // when the tail comes round, the front wheels turn into the slide by themselves, as they do on a real car
  const tail = sp > 4 ? Math.atan2(vl - C.lr*yr, sp) : 0; let dl = clamp(pl.st*most*(1 - .25*clamp((sp-9)/13, 0, 1)) + yh*L/Math.max(sp, 4) + Math.sign(tail)*Math.max(0, Math.abs(tail) - .10)*(u.h ? .5 : .95), -lock, lock); if (hw) dl = lerp(dl, dh, hw); pl.dl = dl;

  // the weight on each axle: braking loads the front wheels, pulling away loads the rear ones
  pl.wt += ((pl.acc||0)*C.cg/(GR*L) - pl.wt)*Math.min(1, dt*14); const Nf = clamp(C.lr/L - pl.wt, .14, .86), Nr = 1 - Nf, cf = mu*GR*Nf, cr = mu*GR*Nr; // no wheel locks or spins, except by the handbrake
  // pulling and braking, wheel by wheel, up to what the road holds
  const slope = p.g/Math.hypot(1, p.g)*GR*Math.cos(wrap(pl.a - p.a)), off = Math.abs(pl.d) > HW+.3, roll = .13 + lo*.16 + (off ? 1.1 : 0), air_ = C.drag*sp*vf; gearbox(dt, pl.thr, vf, slope + roll + Math.abs(air_));
  let F = 0, B = 0, E = 0; if (vf >= -.3) { if (!pl.sh) F = pull(pl.gr, sp)*pl.thr; } else if (!(u.b > 0)) F = 6.5; /* thrown back or rolling back: the driver stands on the brake */ if (vf > .8) E = Math.min(1.9, 15.5*(pl.rpm + .1)/C.V[pl.gr-1])*(1 - pl.thr); // the engine holds back when the foot is off
  B = (C.brk + up.brakes*.95)*1.03*pl.brk; const back = u.b > 0 && vf <= .4 && vf > -6 ? 3.2*u.b : 0, keep = .5 + up.brakes*.1, share = [.62, .38], d = C.dw === 1 ? [1, 0] : C.dw === 2 ? [Nf, Nr] : [0, 1]; let ax = 0; const hold = [1, 1], spun = [0, 0], lk = [0, 0];
  for (const i of [0, 1]) { const cap = i ? cr : cf, bite = cap*(1 + .4*lo); /* treads dig into snow and gravel */ let f = (F - back - E)*d[i], q = 1; if (easy && f > bite*.9) f = Math.max(bite*.9, Math.min(f, (slope + roll + .9)*d[i])); else if (f > bite*.96) { spun[i] = clamp(f/bite - .9, 0, 1); f = Math.max(bite*.94, Math.min(f, (slope + roll + .9)*d[i])); /* never so slippery that a climb cannot be finished */ q = .66; } let b = B*share[i]; if (u.h && i) b = Math.max(b, cap*1.2); if (easy && !(u.h && i)) b = Math.min(b, cap*.92); if (b > cap*.97) { lk[i] = clamp(b/cap - .85, .3, 1); b = cap*(.86 + up.brakes*.035); q = Math.min(q, u.h && i ? .30 : keep); } b = Math.min(b, sp/dt*.5); f -= Math.sign(vf)*b; ax += f; hold[i] = Math.max(q < 1 ? q : easy*.88, Math.sqrt(Math.max(0, 1 - (f/bite)**2))); }
  pl.spin += (Math.max(...spun) - pl.spin)*Math.min(1, dt*12); pl.lkF = sp > 1 ? lk[0] : 0; pl.lkR = sp > 1 ? lk[1] : 0;
  // sideways: each axle pushes against its own slip, with the grip that is left over
  const vd = Math.max(sp, 5), qf = ((vl + C.lf*yr)*Math.cos(dl) - vf*Math.sin(dl))/vd, qr = (vl - C.lr*yr)/vd, Yf = -cf*1.17*G*hold[0]*tyre(qf, lo), Yr = -cr*1.23*G*hold[1]*tyre(qr, lo), k2 = C.lf*C.lr*.60;
  const ay = Yf*Math.cos(dl) + Yr; ax -= Yf*Math.sin(dl)*.8 + air_ + Math.sign(vf)*Math.min(sp*3, roll); yr += (C.lf*Yf*Math.cos(dl) - C.lr*Yr)/k2*dt*(1 - hw*.7); const top = side*GR/Math.max(sp, 4); if (!u.h && !hw && Math.abs(yr) > top) yr += (Math.sign(yr)*top - yr)*Math.min(1, dt*16); /* the nose does not turn faster than the tyres can bend the path */ if (Math.abs(tail) > .5 && yr*tail < 0) yr *= 1 - Math.min(1, dt*(Math.abs(tail) - .5)*12); // nobody lets it go right round
  if (hw) yr += (ask - yr)*Math.min(1, dt*16)*hw; if (aid.still > .4) yr = -Math.sign(rs)*1.5;
  // at walking pace a car simply goes where its front wheels point
  const near = 13*(1 - clamp((sp-5)/12, 0, 1))*(1-hw), turnIn = Math.max(near, me*34); if (turnIn && !u.h && sp > .3) { const g = me ? Math.min(1.5, Math.min(side*GR, 19*C.turn*clamp(1.45 - C.hl*.22, .5, 1))/Math.max(sp, 3))*Math.abs(pl.st) /* hard enough to swerve round a truck; a bus takes longer than a taxi, a motorbike less */ : side*GR/Math.max(sp, 3), w = clamp(vf*Math.tan(dl)/L, -g, g); yr += (w - yr)*Math.min(1, dt*turnIn); }
  pl.acc = ax; pl.lat = ay; let acc = ax - slope; if (u.t <= 0 && u.b <= 0 && sp < .6) { acc = 0; vf *= .8; } // the foot rests on the brake at a stop

  // beside a wall the nose can be turned along it or away from it, never into it
  const hit = clock - pl.rub; for (const sd of [-1, 1]) if (R.wall[pl.i] & (sd < 0 ? 1 : 2)) { const n = Math.sin(rs)*sd, k = sd*Math.sign(Math.cos(rs)); if (n > 0 && EDGE - .18 - pl.d*sd - C.hw*Math.abs(Math.cos(rs)) - (C.hl-.05)*Math.abs(n) < (hit < .5 ? .8 : .3)) { const y = -k*Math.min(3.4, n*7); if ((yr - y)*k > 0) yr += (y - yr)*Math.min(1, dt*22); } }
  // the brake first brings the car to rest and only then, if it is still held, backs up. At a stop it just waits.
  pl.still = Math.abs(vf) < .5 ? pl.still + dt : 0; if (u.b > 0 && u.t <= 0 && Math.abs(vf) < .5 && (pl.still < .35 || run.board)) { acc = 0; vf *= .8; }
  vf += acc*dt; vl += ay*dt; pl.vx = vf*c - vl*s; pl.vz = vf*s + vl*c; pl.yaw = yr; pl.a += yr*dt; pl.x += pl.vx*dt; pl.z += pl.vz*dt; pl.v = vf;
  // how much the tyres are sliding: marks on the road, dust and noise come from this
  const go = sp > 3 ? 1 : 0; pl.slR = clamp(Math.max((Math.abs(qr) - pk*1.25)/.28, lk[1]*.6)*go + spun[1]*.5, 0, 1); pl.slF = clamp(Math.max((Math.abs(qf) - pk*1.6)/.36, lk[0]*.6)*go + spun[0]*.5, 0, 1); pl.slip = Math.max(pl.slR, pl.slF*.8); pl.drift = go*clamp((Math.abs(qr) - pk*1.25)/.28, 0, 1); pl.cry = Math.max(pl.slip, clamp((Math.abs(ay)/(mu*GR) - .80)*1.6, 0, .4)*(1-lo));

  walls(dt, clock - pl.rub);
  if (pl.s < 6) { const q = R.A[pl.i]; if (pl.vx*Math.cos(q) + pl.vz*Math.sin(q) < 0) pl.vx = pl.vz = 0; }
  if (Math.abs(pl.d) > EDGE+1.15 && !pl.fall) { pl.fall = .001; const sd = Math.sign(pl.d); pl.vy = Math.max(.6, Math.min(2.4, Math.hypot(pl.vx, pl.vz)*.11)); pl.yr = sd*Math.sign(Math.cos(rs)||1)*(1.1 + Math.abs(Math.cos(rs))*1.3); pl.pr = -.5 - Math.max(0, Math.sin(rs)*sd)*1.3; sfx.bad(); }
  springs(dt);
}
/* where are we on the road, and is there a wall there? The corner that touches is stopped, and that turns the whole vehicle */
function walls(dt, hit) { const R = road, q = locate(pl.x, pl.z, pl.i); pl.i = q.i; pl.s = clamp(q.s, 0, R.len); pl.d = q.d; const rel = wrap(pl.a - q.a), cs = Math.cos(rel), sn = Math.sin(rel), ext = C.hw*Math.abs(cs) + (C.hl-.05)*Math.abs(sn), w = R.wall[q.i], rx = -Math.sin(q.a), rz = Math.cos(q.a);
  for (const sd of [-1, 1]) if (w & (sd < 0 ? 1 : 2)) { const o = q.d*sd + ext - (EDGE - .18); if (o <= 0 || q.d*sd >= EDGE+1.5+(C.hl > 3 ? 1 : 0)) continue; const nx = rx*sd, nz = rz*sd; pl.x -= nx*o; pl.z -= nz*o; pl.d -= sd*o;
    const end = Math.abs(sn) < .03 ? 0 : Math.sign(sn*sd)*(C.hl-.05), rgt = C.hw*Math.sign(cs*sd), px = Math.cos(pl.a)*end - Math.sin(pl.a)*rgt, pz = Math.sin(pl.a)*end + Math.cos(pl.a)*rgt, arm = px*nz - pz*nx, K = turnK(C), tx = Math.cos(q.a), tz = Math.sin(q.a), vt = pl.vx*tx + pl.vz*tz, vn = pl.vx*nx + pl.vz*nz, vp = vn + pl.yaw*arm, knock = vn > (auto || opt.pilot ? 1.5 : 2.4) && hit > .45; pl.rub = clock;
    if (vp > 0) { let J = vp*(knock ? 1.12 : 1)/(1 + arm*arm/K); pl.yaw -= clamp(arm*J/K, -2.6, 2.6); if (vn - J > 0) J += (vn - J)*(knock ? .55 : Math.min(1, dt*30)); const l = Math.sign(vt)*Math.min(Math.abs(vt), knock ? vn*.32 : J*.2 + (1.2 + Math.abs(vt)*.06)*dt); pl.vx -= nx*J + tx*l; pl.vz -= nz*J + tz*l;
      if (knock) impact(vn, -nx, -nz); else if (Math.abs(vt) > 4) { jolt(2.5*dt, 'wall'); if (Math.random() < dt*22) puff(pl.x + nx*.9, pl.y+.5, pl.z + nz*.9, pl.vx*.4, 1.5, pl.vz*.4, .35, .03, -1, [2.4, 1.3, .4], 1, 9); } }
    if (sn*sd > 0 && pl.yaw*sd*cs > 0) pl.yaw = 0; } }

/* ---- the body on its springs. Braking tips it forward, a bend leans it outwards, and a hole is felt by the wheel that goes into it */
const SP = { z: 0, vz: 0, p: 0, vp: 0, r: 0, vr: 0, h: [0, 0, 0, 0], in: [0, 0, 0, 0] }; let nearHoles = [];
const relief = (s, k) => Math.sin(s*.62 + k) + .6*Math.sin(s*1.73 + k*2.3) + .35*Math.sin(s*4.1 + k*1.7);
function springs(dt) { const w = 6.283*C.hz*(1 + up.springs*.04), k = w*w/4, c = 2*(C.dmp + up.springs*.05)*w/4, v = Math.abs(pl.v), rs = wrap(pl.a - road.A[pl.i]), cs = Math.cos(rs), sn = Math.sin(rs), A = (wx.road ? .006 : .0032 + .013*(def.dirt||0)) + (Math.abs(pl.d) > HW ? .010 : 0), ky = C.lf*C.lr*.95, kx = C.tw*C.tw*.85 + .08; let az = 0, ap = 0, ar = 0;
  for (let i = 0; i < 4; i++) { const x = i < 2 ? C.lf : -C.lr, z = (i & 1 ? 1 : -1)*C.tw, s = pl.s + x*cs - z*sn, d = pl.d + x*sn + z*cs; let h = A*relief(s, i & 1 ? 1.9 : 0), hole = 0; for (const p of nearHoles) { const q = ((s-p.s)**2 + (d-p.d)**2)/((p.r*1.1)**2); if (q < 1) { h -= (.045 + p.r*.05)*(1-q); hole = 1; } }
    const old = SP.h[i]; h = Math.max(h, old - 1.5*dt); SP.h[i] = h; if (SP.in[i] && !hole && v > 2) { const J = Math.min(.42, .09 + v*.013)*(C.hl > 2.4 ? .6 : 1); SP.vz += J*.8; SP.vp += J*x/ky*.8; SP.vr -= J*z/kx*.7; } SP.in[i] = hole; // the far edge of a hole kicks that corner up
    const q = h - (SP.z + x*SP.p - z*SP.r), qv = clamp((h-old)/dt, -2, 2) - (SP.vz + x*SP.vp - z*SP.vr), a = k*q*(1 + (q*9)**2) + c*qv; az += a; ap += a*x; ar -= a*z; }
  SP.vz += az*dt; SP.vp += (ap + clamp(pl.acc||0, -9, 7)*C.cg*.9)/ky*dt; SP.vr += (ar - clamp(pl.lat||0, -10, 10)*C.cg*(C.tw > .9 ? .5 : .62))/kx*dt; SP.z = clamp(SP.z + SP.vz*dt, -.13, .11); SP.p = clamp(SP.p + SP.vp*dt, -.085, .085); SP.r = clamp(SP.r + SP.vr*dt, -.15, .15); }

/* ---- over the edge: it tumbles the way it was going, and takes its spin from the slope */
function fallStep(dt) { pl.fall += dt; pl.vy -= GR*dt; pl.x += pl.vx*dt; pl.z += pl.vz*dt; pl.y += pl.vy*dt; pl.rol += pl.yr*dt; pl.pit += pl.pr*dt; pl.a += pl.yaw*dt; const h = terrainH(pl.x, pl.z), low = .35 + .45*Math.abs(Math.sin(pl.rol));
  if (pl.y < h+low) { const e = .6; let nx = terrainH(pl.x-e, pl.z) - terrainH(pl.x+e, pl.z), nz = terrainH(pl.x, pl.z-e) - terrainH(pl.x, pl.z+e), ny = 2*e; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; pl.y = h+low; const vn = pl.vx*nx + pl.vy*ny + pl.vz*nz; if (vn < 0) { if (vn < -1.6) { impact(Math.min(-vn*.7, 9), nx, nz); sfx.crash(clamp(-vn/9, .3, .9)); } const j = -vn*(vn < -1.6 ? 1.3 : 1); pl.vx += nx*j; pl.vy += ny*j; pl.vz += nz*j; const o = pl.vx*nx + pl.vy*ny + pl.vz*nz, tx = pl.vx-nx*o, ty = pl.vy-ny*o, tz = pl.vz-nz*o, t = Math.hypot(tx, ty, tz) || 1, f = Math.min(t, .4*j)/t; pl.vx -= tx*f; pl.vy -= ty*f; pl.vz -= tz*f; // rubs as hard as it presses
      const c = Math.cos(pl.a), s = Math.sin(pl.a), k = clamp(j*.4, .04, .7); pl.yr = lerp(pl.yr, (-pl.vx*s + pl.vz*c)*1.05, k); pl.pr = lerp(pl.pr, -(pl.vx*c + pl.vz*s)*.45, k); if (vn < -1.6) pl.yaw += (Math.random()-.5)*1.6; } }
  post.uniforms.fade.value = clamp((pl.fall-1.0)/.4, 0, 1); if (pl.fall > 1.45) reset(true); }

/* ---- two vehicles meet. Both have a weight, both are pushed and turned; a truck hardly notices */
const massOf = v => v.kind === 'truck' ? 12000 : v.kind === 'bus' ? 9500 : v.L < 3 ? 500 : 1250;
function touchAt(a, b) { let n = 0, x = 0, z = 0; for (const [p, q] of [[a, b], [b, a]]) { const c = Math.cos(p.a), s = Math.sin(p.a), C2 = Math.cos(q.a), S2 = Math.sin(q.a); for (const i of [-1, 1]) for (const k of [-1, 1]) { const X = p.x + c*p.hl*i - s*p.hw*k, Z = p.z + s*p.hl*i + c*p.hw*k, dx = X-q.x, dz = Z-q.z; if (Math.abs(dx*C2 + dz*S2) < q.hl+.12 && Math.abs(-dx*S2 + dz*C2) < q.hw+.12) { x += X; z += Z; n++; } } } return n ? [x/n, z/n] : [(a.x+b.x)/2, (a.z+b.z)/2]; }
function meet(v, me, it, h) { const [X, Z] = touchAt(me, it), ax = X-pl.x, az = Z-pl.z, bx = X-v.x, bz = Z-v.z, m1 = C.m, m2 = massOf(v), K1 = turnK(C), K2 = (v.L*v.L + v.Wd*v.Wd)/11, tx = -Math.sin(v.ra), tz = Math.cos(v.ra), uvx = Math.cos(v.a)*v.v + tx*(v.ov||0), uvz = Math.sin(v.a)*v.v + tz*(v.ov||0);
  const wx1 = pl.vx - az*pl.yaw, wz1 = pl.vz + ax*pl.yaw, rvx = wx1 - uvx + bz*(v.sv||0), rvz = wz1 - uvz - bx*(v.sv||0), vn = -(rvx*h.nx + rvz*h.nz); if (vn <= 0) return 0; const c1 = ax*h.nz - az*h.nx, c2 = bx*h.nz - bz*h.nx, J = 1.14*vn/(1/m1 + 1/m2 + c1*c1/(m1*K1) + c2*c2/(m2*K2));
  const qx = -h.nz, qz = h.nx, vt = rvx*qx + rvz*qz, T = -clamp(vt*.5/(1/m1 + 1/m2), -J*.35, J*.35), ix = h.nx*J + qx*T, iz = h.nz*J + qz*T, dv = Math.hypot(ix, iz)/m1; pl.vx += ix/m1; pl.vz += iz/m1; pl.yaw = clamp(pl.yaw + (ax*iz - az*ix)/(m1*K1), -3, 3);
  v.sv = clamp((v.sv||0) - (bx*iz - bz*ix)/(m2*K2), -3.2, 3.2); v.v = Math.max(0, v.v - (ix*Math.cos(v.a) + iz*Math.sin(v.a))/m2); v.ov = clamp((v.ov||0) - (ix*tx + iz*tz)/m2, -7, 7); return vn*.3 + dv*.7; }
