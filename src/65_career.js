/* ============================================= roads, jobs, saved game, achievements */
const KULLU = [
  { from: 'Vashisht', to: 'Old Manali', wx: 'morning', len: 1700, start: 210, grade: .035, twist: 1.35, seed: 11, snow: 640, wood: .22, traffic: 2, cows: 3, holes: 5, rocks: 0, gaps: 0, slack: 1.75, fare: 180, who: 'A grandmother with a basket of apples', say: 'Slowly, beta. The apples are not in a hurry.' },
  { from: 'Naggar', to: 'Jana Falls', wx: 'autumn', len: 2300, start: 240, grade: .055, twist: 1.55, seed:  145, hairpins: [.42, .66], snow: 700, wood: .12, traffic: 3, cows: 3, holes: 8, rocks: 1, gaps: .10, slack: 1.65, fare: 260, who: 'Two friends with one guitar', say: 'We only know three songs. You will hear all of them.' },
  { from: 'Kullu', to: 'Bijli Mahadev', wx: 'evening', len: 2700, start: 230, grade: .065, twist: 1.6, seed:  5, hairpins: [.24, .46, .60, .80], snow: 720, wood: .16, traffic: 4, cows: 4, holes: 10, rocks: 2, gaps: .14, slack: 1.58, fare: 340, who: 'A priest going up before the evening bell', say: 'If the bell rings before we reach, I will ring you.' },
  { from: 'Kasol', to: 'Malana', wx: 'rain', len: 2700, start: 190, grade: .060, twist: 1.6, seed:  54, hairpins: [.30, .52, .74], snow: 760, wood: .30, traffic: 4, cows: 3, holes: 16, rocks: 3, gaps: .16, slack: 1.62, fare: 420, who: 'A postman with a dry bag of letters', say: 'The letters must stay dry. I am less important.' },
  { from: 'Jibhi', to: 'Jalori Pass', wx: 'fog', len: 2900, start: 300, grade: .070, twist: 1.55, seed:  75, hairpins: [.18, .34, .50, .66, .84], snow: 800, wood: .34, traffic: 4, cows: 5, holes: 12, rocks: 2, gaps: .14, slack: 1.62, fare: 500, who: 'A painter who came for the view', say: 'I am told there is a view.' },
  { from: 'Barshaini', to: 'Tosh', wx: 'night', len: 2800, start: 260, grade: .058, twist: 1.6, seed:  75, hairpins: [.28, .48, .70], snow: 560, wood: .24, traffic: 5, cows: 4, holes: 12, rocks: 3, gaps: .18, slack: 1.55, fare: 600, who: 'A doctor on a night call', say: 'Quickly, please. But we must also arrive.' },
  { from: 'Kothi', to: 'Gulaba', wx: 'evening', len: 3300, start: 330, grade: .072, twist: 1.7, seed:  131, hairpins: [.14, .26, .38, .52, .66, .80], snow: 470, wood: .18, traffic: 6, cows: 4, holes: 14, rocks: 4, gaps: .20, slack: 1.7, fare: 720, who: 'A bride who is late for her own wedding', say: 'They cannot start without me. I think.' },
  { from: 'Marhi', to: 'Rohtang Pass', wx: 'snow', len: 3400, start: 420, grade: .074, twist: 1.65, seed:  61, hairpins: [.12, .23, .35, .47, .60, .73, .86], snow: 200, wood: -.35, traffic: 5, cows: 1, holes: 10, rocks: 5, gaps: .22, slack: 1.62, fare: 900, who: 'A soldier going home on leave', say: 'I have driven worse. Not much worse.' },
];
const ROUTES = [...KULLU.map((r, j) => ({ ...r, reg: 0, j, dirt: 0 })), ...LIST.slice(1).flat()]; ROUTES.forEach((r, i) => r.i = i);

const MODES = [
  { k: 'taxi', n: 'Taxi', job: 't', d: '' },
  { k: 'bus', n: 'Bus service', job: 'b', d: 'Pull up at every stop on the way. Stand still until everyone is aboard, then go.' },
  { k: 'goods', n: 'Goods', job: 'g', d: 'A fragile load. It does not recover from bumps, so drive as if you packed it.' },
  { k: 'trial', n: 'Time trial', d: 'An empty road and a stopwatch. Your best run drives beside you as a ghost.' },
  { k: 'yatra', n: 'Yatra', job: 't', d: 'All eight roads of this region in one go. Dents carry over from road to road.' },
  { k: 'endless', n: 'Endless', d: 'A road that never runs out. No clock. Every tunnel comes out in another region.' },
  { k: 'free', n: 'Free drive', d: 'No clock, no passenger. Choose the weather and look around.' },
];
const GOODS = [['Four hundred apple crates', 'Sixty panes of window glass'], ['Royal Delicious apples, first grade', 'A wedding cake, three floors'], ['Clay lamps for the ghats', 'Brass bells, tuned'], ['Papier-mâché boxes', 'A walnut-wood cupboard'], ['First flush tea in tin boxes', 'Orchids in full flower'], ['Eggs. Only eggs', 'Homemade chocolate'], ['Sea buckthorn juice in bottles', 'Solar panels for the school'], ['Apricot jam in glass jars', 'Oxygen cylinders for the pass']];
const RIDERS = [['A wedding band, without the horse', 'We can play in the car. Shall we play in the car?'], ['A man with a very large mirror', 'I have seven years riding on this.'], ['A chess champion, aged nine', 'You should have braked two moves ago.'], ['A plumber with a new geyser', 'The whole hotel is cold. No hurry. They are only shouting.'], ['A retired rally driver', 'I am not saying anything. I am only holding the handle.'], ['A sound recordist', 'Can the mountain be quieter?'], ['A baker with forty hot buns', 'You may have one. At the top.'], ['Twins who disagree', 'Go left. Go right. It is the same road.'], ['A judge on holiday', 'I saw that.'], ['A beekeeper with a humming box', 'They are asleep. Let us all keep it that way.'], ['A tailor finishing a coat', 'Every bend is a crooked stitch.'], ['A radio jockey', 'And that, listeners, was a pothole.']];
const CHAT = ['Is that a cow or a rock? Ah. It moved.', 'My uncle fell off this road. He is fine. He is very careful now.', 'You drive well. My last taxi was a goat cart.', 'Look at that valley. No, you look at the road.', 'There is good chai ahead. There is always good chai ahead.', 'My ears just popped.', 'Horn, please. That is what the truck says.', 'If you see the view, tell me about it. I have closed my eyes.', 'They painted this wall white last year. For the photos.', 'Half way. The easy half.', 'I counted eleven bends. Then I stopped counting.', 'Who lives in that house? How do they get the shopping home?'];

const UPG = [
  { k: 'engine', n: 'Engine', d: 'Pulls harder uphill, higher top speed', c: [400, 900, 1800, 3600] },
  { k: 'tyres', n: 'Tyres', d: 'More grip in corners, rain and snow', c: [350, 800, 1600, 3200] },
  { k: 'brakes', n: 'Brakes', d: 'Stops in a shorter distance', c: [250, 600, 1200, 2400] },
  { k: 'springs', n: 'Suspension', d: 'Passengers and cargo mind bumps less', c: [250, 600, 1200, 2400] },
  { k: 'guard', n: 'Bumper guard', d: 'Knocks do less damage', c: [200, 500, 1100] },
  { k: 'lights', n: 'Headlamps', d: 'See further at night and in fog', c: [200, 600] },
];
const PAINTS = [['Taxi yellow', '#e0a90f', '#d39404', 1, 0], ['Cream white', '#e4e1d4', '#c9c6b6', 0, 200], ['Pine green', '#26493a', '#143528', 0, 300], ['Maroon', '#6b1f20', '#4d0f12', 0, 300], ['Sky blue', '#7fa9ba', '#6795a8', 0, 300], ['Black', '#1b1c1d', '#0d0e0f', 0, 500], ['Ink blue', '#22385c', '#122544', 0, 300], ['Slate grey', '#6d7478', '#53595d', 0, 300], ['Brick', '#9c4a30', '#853317', 0, 400], ['Tea leaf', '#5d6b3a', '#475423', 0, 400], ['Marigold', '#d9761b', '#c65a06', 0, 600], ['Pearl', '#cfd3d2', '#bcc1c0', 0, 800]];
const zeroUp = () => Object.fromEntries(UPG.map(u => [u.k, 0]));
const KEY = 'pahadi-taxi-1';
let save = { v: 2, cash: 0, car: 'amby', cars: {}, own: [0], stars: [], jobs: { bus: {}, goods: {}, trial: {} }, reg: Array(8).fill(1), best: {}, ghost: {}, yat: {}, ach: {}, st: {}, day: '', all: 0, tip: {}, opt: {} };
try { const s = JSON.parse(localStorage.getItem(KEY)); if (s) { save = { ...save, ...s, jobs: { ...save.jobs, ...s.jobs } }; if (!s.v) { save.v = 2; save.cars = { amby: { up: { ...zeroUp(), ...s.up }, paint: s.paint || 0 } }; save.reg[0] = s.open || 1; delete save.up; delete save.open; delete save.paint; } } } catch (e) { /* no saved game */ }
save.cars.amby ||= { up: zeroUp(), paint: 0 }; for (const k in save.cars) save.cars[k].up = { ...zeroUp(), ...save.cars[k].up }; { const { q, grain, g2, help, aid, ...o } = save.opt; /* help, aid: the driving help of earlier versions, on for everybody. It drove by itself, so it is not carried over and has to be asked for (pilot) */ if (q && !o.pic) o.pic = q < .7 ? 'fast' : q < 1 ? 'balanced' : 'auto'; Object.assign(opt, o); } // settings of the first version are carried over
const store = () => { save.opt = { ...opt }; const put = () => localStorage.setItem(KEY, JSON.stringify(save)); try { put(); } catch (e) { save.ghost = {}; try { put(); } catch (_) { /* plays on, unsaved */ } } };
const stat = (k, n = 1) => { save.st[k] = (save.st[k] || 0) + n; }, statMax = (k, v) => { save.st[k] = Math.max(save.st[k] || 0, v); };
const sumO = o => Object.values(o).reduce((a, b) => a + (b || 0), 0);
const totalStars = () => sumO(save.stars) + sumO(save.jobs.bus) + sumO(save.jobs.goods) + sumO(save.jobs.trial);
const regOpen = r => save.all || totalStars() >= REG[r].need || save.reg[r] > 1, roadOpen = r => save.all || (regOpen(r.reg) && r.j < save.reg[r.reg]);
const RANK = [[0, 'Learner'], [1500, 'Local driver'], [5000, 'Hill driver'], [12000, 'Pass driver'], [25000, 'Ustad'], [50000, 'Master of the ghats'], [100000, 'Legend of the hills']];
const rank = () => { const e = save.st.earned || 0; let i = 0; while (i < RANK.length-1 && e >= RANK[i+1][0]) i++; return { i, n: RANK[i][1], e, next: RANK[i+1] }; };

const S_ = k => save.st[k] || 0, doneIn = r => { let n = 0; for (let j = 0; j < 8; j++) if (save.stars[r*8+j]) n++; return n; };
const ACH = [
  ['first', 'First fare', 'Deliver a passenger', () => S_('ok') >= 1], ['ten', 'Regular customers', 'Finish 10 jobs', () => S_('ok') >= 10], ['fifty', 'Everyone knows you', 'Finish 50 jobs', () => S_('ok') >= 50],
  ['perfect', 'Not one complaint', 'Earn three stars on a road', () => S_('perfect') >= 1], ['perf20', 'Smooth operator', 'Earn three stars 20 times', () => S_('perfect') >= 20], ['clean', 'Not a scratch', 'Arrive with the car untouched', () => S_('clean') >= 1],
  ['km50', 'Fifty kilometres of bends', 'Drive 50 km', () => S_('km') >= 50], ['km250', 'Two hundred and fifty more', 'Drive 250 km', () => S_('km') >= 250], ['fast', 'Passenger praying', 'Reach 100 km/h', () => S_('top') >= 100],
  ['over25', 'Horn OK please', 'Overtake 25 vehicles', () => S_('over') >= 25], ['close', 'A coat of paint apart', 'Squeeze past oncoming traffic 20 times', () => S_('close') >= 20], ['coins', 'Loose change', 'Collect 500 coins', () => S_('coins') >= 500],
  ['cow', 'After you, madam', 'Horn 25 animals off the road', () => S_('cows') >= 25], ['ele', 'Right of way', 'Wait for an elephant to cross', () => S_('ele') >= 1], ['chai', 'One cutting chai', 'Stop at a chai stall', () => S_('chai') >= 1], ['chai10', 'The usual', 'Stop for chai 10 times', () => S_('chai') >= 10],
  ['bus', 'Conductor saab', 'Serve 20 bus stops', () => S_('stops') >= 20], ['goods', 'Fragile, this side up', 'Deliver 10 loads', () => S_('goods') >= 10], ['gold', 'Gold on the hill', 'Win a gold time trial', () => Object.values(save.jobs.trial).some(v => v === 3)], ['ghost', 'Ghost story', 'Beat your own ghost', () => S_('ghost') >= 1],
  ['snow', 'Chains, what chains', 'Finish 5 roads in snow', () => S_('snow') >= 5], ['storm', 'Between two thunders', 'Finish a road in a storm', () => S_('storm') >= 1], ['night', 'Night shift', 'Finish 5 roads at night', () => S_('night') >= 5],
  ['reg4', 'Four corners', 'Finish a road in 4 regions', () => [0,1,2,3,4,5,6,7].filter(doneIn).length >= 4], ['reg8', 'All of the Himalaya, and Munnar', 'Finish a road in all 8 regions', () => [0,1,2,3,4,5,6,7].every(doneIn)], ['full', 'Region of your own', 'Finish all 8 roads in a region', () => [0,1,2,3,4,5,6,7].some(r => doneIn(r) === 8)],
  ['yatra', 'Yatri', 'Complete a yatra', () => sumO(save.yat) >= 1], ['khar', 'The top of the road', 'Reach Khardung La', () => !!save.stars[63]], ['fleet', 'A small fleet', 'Own 4 vehicles', () => Object.keys(save.cars).length >= 4], ['fleet8', 'Transport company', 'Own all 8 vehicles', () => Object.keys(save.cars).length >= 8],
  ['daily', 'Daily paper', 'Finish today’s road on 5 days', () => S_('days') >= 5], ['maker', 'Public works', 'Finish a road you made', () => S_('made') >= 1],
  ['end10', 'Are we there yet', 'Drive 10 km in one endless journey', () => S_('trip') >= 10], ['end42', 'No, we are not', 'Drive 42 km in one endless journey', () => S_('trip') >= 42],
];
function checkAch() { const got = []; for (const [k, n, , t] of ACH) if (!save.ach[k] && t()) { save.ach[k] = 1; save.cash += 100; got.push(n); } return got; }

/* ---------------------------------------- roads that are not on the list */
/* a road is good when it is not too steep and never touches itself */
function roadScore(R) { let g = 0, near = 1e9; for (let i = 4; i < R.N-4; i += 4) g = Math.max(g, Math.abs(R.Y[i+2]-R.Y[i-2])/(4*DS)); const st = 6; for (let i = 0; i < R.N; i += st) for (let j = i + Math.round(62/DS); j < R.N; j += st) { const d = Math.hypot(R.X[i]-R.X[j], R.Z[i]-R.Z[j]); if (d < near) near = d; if (d > 90) j += Math.max(0, ((d-90)/DS|0) - st); } return { g, near }; }
const isGood = q => q.g < .135 && q.near > 19;
function goodRoad(def) { const s0 = def.seed; let best = null, bs = -1e9; for (let k = 0; k < 14; k++) { const d = { ...def, seed: s0 + k*37 }; const R = surveyRoute(d), q = roadScore(R), v = Math.min(q.near, 24) - Math.max(0, q.g-.11)*300; if (v > bs) { bs = v; best = d; } if (isGood(q)) return d; } return best; }
const WXS = { all: ['morning', 'autumn', 'evening', 'dawn', 'dusk', 'rain', 'fog', 'night', 'storm', 'snow', 'dust', 'blizzard'] }, wxFor = r => r === 5 ? WXS.all.slice(0, 9) : r > 5 ? ['morning', 'autumn', 'evening', 'dawn', 'dusk', 'night', 'snow', 'dust', 'blizzard'] : WXS.all.filter(w => w !== 'dust');
const LENS = [1600, 2400, 3300, 4400, 5600, 7000], BENDS = [0, .8, 1.6, 2.3, 3], TRAF = [0, 3, 6, 10];
const PLACE = [['Raison', 'Sethan', 'Malang', 'Shangarh', 'Pulga', 'Grahan'], ['Matiana', 'Chitkul', 'Taklech', 'Sangri', 'Kotkhai', 'Batseri'], ['Lansdowne', 'Tapovan', 'Munsiyari', 'Barkot', 'Mandal', 'Lata'], ['Yusmarg', 'Doodhpathri', 'Bangus', 'Verinag', 'Daksum', 'Naranag'], ['Mirik', 'Pelling', 'Rinchenpong', 'Lachung', 'Zuluk', 'Takdah'], ['Kotagiri', 'Avalanche', 'Vagamon', 'Marayoor', 'Kodanad', 'Meghamalai'], ['Mud', 'Demul', 'Hikkim', 'Gete', 'Tashigang', 'Chicham'], ['Turtuk', 'Alchi', 'Likir', 'Hanle', 'Chushul', 'Wanla']];
function oddRoad(key, r, len, bends, w, tr, sd) { reseed(sd + 17); const a = rnd()*6|0, b = (a + 1 + (rnd()*5|0))%6, q = pick(RIDERS), hard = clamp(len/7000*.6 + bends*.1, 0, 1); return mkRoad(r, { key, i: key, j: 0, from: PLACE[r][a], to: PLACE[r][b], wx: w, len, hairpins: hairs(Math.round(len/1000*bends), sd), who: q[0], say: q[1], seed: 1000*r + sd, snow: W[w].snowing ? Math.min(REG[r].snow, 170) : REG[r].snow || 760, traffic: tr, dirt: r === 6 ? 1 : r === 7 ? (sd%2)*.7 : 0 }, hard); }
/* the endless road: stretch n of a journey is always the same, so it can be carried on another day */
const DAYLONG = ['morning', 'autumn', 'evening', 'dusk', 'night', 'dawn'], legReg = (t, n) => (t.reg + n*3)%8;
function tripDef(t) { const n = t.leg, r = legReg(t, n); reseed(t.seed*31 + n*977 + 5); const odd = ['rain', 'fog', 'storm', 'snow', 'blizzard', 'dust'].filter(w => wxFor(r).includes(w)), w = n && rnd() < .34 ? pick(odd) : DAYLONG[(n + t.seed)%6]; const len = 2800 + (rnd()*9|0)*200, b = .7 + rnd()*1.3, tr = 3 + Math.min(4, n>>1) + (rnd()*2|0); return { ...oddRoad('endless', r, len, b, w, tr, (t.seed*13 + n*389)%9973), tun: 1, next: REG[legReg(t, n+1)].n, villages: [[72, 150]] }; }
const today = () => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth()+1}-${d.getDate()}`; };
function dayRoad() { const t = today(); let h = 7; for (const c of t) h = (h*31 + c.charCodeAt(0))%99991; reseed(h); const r = rnd()*8|0; return oddRoad('day', r, 2200 + (rnd()*6|0)*400, .8 + rnd()*1.6, pick(wxFor(r)), 3 + (rnd()*4|0), h%9973); }
/* a made road is a single number, so it can be read out to a friend */
const made = { r: 0, l: 1, b: 2, w: 0, t: 1, s: 1 + Math.random()*9998|0 };
const madeCode = (m = made) => (((((m.r*6 + m.l)*5 + m.b)*12 + m.w)*4 + m.t)*10000 + m.s).toString(36).toUpperCase().padStart(6, '0');
function readCode(s) { let n = parseInt(s.replace(/[^0-9a-z]/gi, ''), 36); if (!(n >= 0 && n < 8*6*5*12*4*10000)) return null; const o = {}; o.s = n%10000; n = Math.floor(n/10000); o.t = n%4; n = Math.floor(n/4); o.w = n%12; n = Math.floor(n/12); o.b = n%5; n = Math.floor(n/5); o.l = n%6; o.r = Math.floor(n/6); return o; }
const madeRoad = (m = made) => oddRoad('made', m.r, LENS[m.l], BENDS[m.b], WXS.all[m.w], TRAF[m.t], m.s);
