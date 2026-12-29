/* ============================================================== the regions
   Eight hill regions with eight roads each. Colours marked r, d, far are linear RGB.
   st: how steep the hillside is, pk: height of the far peaks, w: half width of the water.
   gorge: how much steeper the wall falls away just below the road, rise: how far the slope above it stands up (m),
   rl: how deeply it is carved into ribs and gullies, lush: how far green climbs up the steep faces. */
Object.assign(W, {
  dawn: { n: 'Misty dawn', hz: 5, sun: [-.80, .16, -.42], sc: '#ffc7a0', si: 3.0, top: '#5f84b4', hor: '#f0cdb4', gnd: '#6a6660', cloud: .42, cc: '#ffe2d2', fog: '#d9c4bb', fd: .0017, env: .85, exp: .66, lamps: .5 },
  dusk: { n: 'Blue dusk', hz: 2.2, sun: [.78, .13, .40], sc: '#ffb48c', si: 1.7, top: '#27436f', hor: '#c9a99b', gnd: '#46484e', cloud: .44, cc: '#a9969a', fog: '#8089a0', fd: .0009, env: .95, exp: 1.0, lamps: 1, star: .35 },
  storm: { n: 'Thunderstorm', sun: [-.2, .8, .3], sc: '#b9c8d6', si: .45, top: '#38434c', hor: '#647178', gnd: '#30373a', cloud: 1, cc: '#4c585f', fog: '#5f6d74', fd: .0052, env: .9, exp: .92, wet: 1, rain: 1, storm: 1, lamps: 1 },
  dust: { n: 'Desert haze', hz: 9, sun: [-.45, .62, -.30], sc: '#ffe3b8', si: 3.0, top: '#7d9cba', hor: '#e2d0b2', gnd: '#8f7c60', cloud: .22, cc: '#f4e8d4', fog: '#d8c5a6', fd: .0019, env: .9, exp: .58, dry: 1 },
  blizzard: { n: 'Blizzard', sun: [-.4, .7, .25], sc: '#dfe8ef', si: .8, top: '#97a5b0', hor: '#b4c0c8', gnd: '#8d979c', cloud: 1, cc: '#b3bfc7', fog: '#b0bcc5', fd: .0105, env: .9, exp: .66, wet: .3, snowing: 1, road: .85, lamps: 1 },
});
const HILL = { r: [[.20,.18,.155],[.33,.30,.26]], d: [.205,.160,.115], far: [.030,.047,.026], wd: 1 };
const REG = [
  { n: 'Kullu Valley', range: 'alpine', high: .82, floor: 160, woods: .16, need: 0, ...HILL, st: .60, pk: 1, w: 33, water: '#3e6f72', g: ['#3a3f22', '#5d5c33'], gd: ['#6b5a2c', '#8a7038'], trees: [['deodar', 1]], wood: 0, house: 'timber', mark: 'temple', animal: 'cow', scale: [0, 2, 4, 7, 9], f: { bridge: .5, shed: .2, fall: .5 } },
  { n: 'Shimla and Kinnaur', range: 'alpine', high: .80, floor: 90, woods: .12, need: 5, ...HILL, st: .70, pk: 1.05, gorge: 1.15, rise: 30, rl: 1.1, lush: .02, w: 30, water: '#4d7f79', g: ['#364020', '#59602f'], gd: ['#6f5f2e', '#93803f'], trees: [['deodar', 3], ['apple', 2]], wood: .10, snow: 760, house: 'timber', mark: 'temple', animal: 'cow', scale: [0, 2, 5, 7, 9], f: { bridge: .5, shed: .8, fall: .4, monkey: 1 } },
  { n: 'Garhwal', range: 'alpine', high: .88, floor: 140, woods: .16, need: 12, r: [[.19,.18,.16],[.32,.31,.28]], d: [.20,.165,.12], far: [.028,.046,.022], wd: 1, st: .64, pk: 1.1, gorge: 1.1, rise: 28, rl: 1.1, lush: .04, w: 46, water: '#4f9890', g: ['#354420', '#566a2e'], gd: ['#5e5834', '#857a4a'], trees: [['deodar', 2], ['burans', 2], ['broad', 2]], wood: .10, snow: 780, house: 'tin', mark: 'temple', animal: 'cow', scale: [0, 1, 4, 7, 8], f: { bridge: .8, shed: .3, fall: .8, monkey: 1 } },
  { n: 'Kashmir', range: 'alpine', high: .80, floor: 420, woods: .10, need: 20, r: [[.19,.185,.17],[.33,.32,.30]], d: [.19,.155,.11], far: [.026,.046,.028], wd: .8, st: .50, pk: 1.1, gorge: .85, rise: 22, rl: .95, lush: .03, w: 170, lake: 1, water: '#2f646c', g: ['#3c4f22', '#64742f'], gd: ['#77632b', '#a08340'], trees: [['poplar', 2], ['chinar', 3], ['deodar', 2]], wood: .02, snow: 640, house: 'tin', mark: 'none', animal: 'sheep', scale: [0, 2, 3, 7, 8], f: { bridge: .5, shed: .2, fall: .3 } },
  { n: 'Darjeeling and Sikkim', range: 'alpine', high: .92, floor: 80, woods: .30, need: 30, r: [[.15,.15,.12],[.26,.26,.21]], d: [.17,.135,.095], far: [.020,.042,.018], wd: 1, st: .62, pk: 1.15, gorge: .6, rise: 13, rl: .85, lush: .14, w: 26, water: '#5b877a', g: ['#2f4a1c', '#4b6c28'], gd: ['#4d5a24', '#77803a'], trees: [['broad', 3], ['deodar', 2]], wood: .06, snow: 860, house: 'tin', mark: 'stupa', animal: 'cow', tea: 1, rail: 1, scale: [0, 2, 4, 7, 9], f: { bridge: .5, fall: .5, flags: 1 } },
  { n: 'Nilgiris and Munnar', range: 'green', high: .80, floor: 120, woods: .02, need: 42, r: [[.14,.13,.10],[.24,.22,.17]], d: [.25,.125,.070], far: [.018,.045,.014], wd: 1, st: .56, pk: .34, gorge: .55, rise: 11, rl: .65, lush: .17, w: 24, water: '#4a7a5c', g: ['#2f5219', '#527a28'], gd: ['#4f6024', '#7f8a38'], trees: [['broad', 2], ['palm', 2], ['euca', 2]], wood: .04, snow: 9000, house: 'tile', mark: 'temple', animal: 'elephant', tea: 1, scale: [0, 1, 5, 7, 8], f: { bridge: .3, fall: 1, monkey: 1 } },
  { n: 'Spiti', range: 'desert', high: .92, floor: 340, woods: -1, dry: .6, need: 56, r: [[.235,.195,.150],[.40,.335,.255]], d: [.285,.225,.155], far: [.20,.165,.125], wd: 0, st: .62, pk: 1.15, gorge: 1.1, rise: 26, rl: 1.1, lush: -.02, w: 62, water: '#6d8f95', g: ['#75674a', '#93815c'], gd: ['#7d6a48', '#a08a5c'], trees: [['poplar', 1]], wood: -.74, snow: 700, house: 'mud', mark: 'gompa', animal: 'yak', scale: [0, 3, 5, 7, 10], f: { bridge: 1, shed: .2, fall: 0, stupa: 1, flags: 1 } },
  { n: 'Ladakh', range: 'desert', high: 1, floor: 520, woods: -1, dry: .8, soil: { r: [[.085,.056,.049],[.270,.200,.152]], d: [.215,.160,.110] }, need: 72, r: [[.245,.180,.145],[.42,.315,.235]], d: [.315,.240,.165], far: [.22,.165,.125], wd: 0, st: .58, pk: 1.25, gorge: 1, rise: 24, rl: 1.05, lush: -.02, w: 230, lake: 1, water: '#17588a', g: ['#7d6547', '#a0835a'], gd: ['#856a47', '#ab8c5e'], trees: [['poplar', 1]], wood: -.78, snow: 620, house: 'mud', mark: 'gompa', animal: 'yak', army: 1, scale: [0, 3, 5, 7, 10], f: { bridge: .7, shed: .5, fall: 0, stupa: 1, flags: 1 } },
];
/* from, to, weather, metres, hairpins, passenger, what they say, seed */
const LIST = [[], [
  ['Kalka', 'Dharampur', 'morning', 2300, 2, 'A schoolboy with a cricket bat', 'If we win the toss, we bat. If we are late, we field.', 145],
  ['Shimla', 'Kufri', 'snow', 2500, 2, 'A family from Chennai in new sweaters', 'Is that snow? Is THAT snow?', 96],
  ['Theog', 'Narkanda', 'autumn', 2900, 3, 'An apple trader with a sample box', 'Every bruise is ten rupees off the crate.', 131],
  ['Narkanda', 'Hatu Peak', 'fog', 3000, 5, 'Two birdwatchers', 'Please do not horn. It is a western tragopan.', 75],
  ['Rampur', 'Sarahan', 'evening', 3400, 5, 'A drummer for the temple fair', 'The drum gets the window seat.', 54],
  ['Karcham', 'Sangla', 'rain', 3600, 6, 'A dam engineer', 'I calculated this slope. Drive faster.', 117],
  ['Reckong Peo', 'Kalpa', 'dusk', 3900, 8, 'A photographer chasing the pink light', 'Kinner Kailash turns pink for four minutes. Four.', 61],
  ['Pooh', 'Nako', 'storm', 5200, 8, 'A schoolteacher returning from exams', 'I have sixty answer sheets and one umbrella.', 25],
], [
  ['Rishikesh', 'Byasi', 'morning', 2500, 1, 'A yoga student with a very long mat', 'Breathe in for the left bend. Out for the right.', 145],
  ['Mussoorie', 'Dhanaulti', 'fog', 2800, 3, 'An old author with a typewriter', 'Nothing has happened in my book for nine chapters.', 96],
  ['Devprayag', 'Pauri', 'autumn', 3100, 4, 'A sweet seller with two tins of bal mithai', 'One tin is for the wedding. One tin is for the road.', 131],
  ['Ukhimath', 'Chopta', 'dawn', 3300, 5, 'Three trekkers who overslept', 'We told everyone we started at four.', 75],
  ['Uttarkashi', 'Harsil', 'rain', 3700, 5, 'A shopkeeper with a glass cupboard', 'It has eight shelves. I would like to keep eight.', 54],
  ['Joshimath', 'Auli', 'snow', 3900, 8, 'A ski instructor', 'Lean into it. No, the car. Lean the car.', 117],
  ['Harsil', 'Gangotri', 'evening', 4500, 5, 'A grandmother fetching Ganga water', 'I walked it in 1971. You are doing fine.', 61],
  ['Pandukeshwar', 'Badrinath', 'storm', 5600, 8, 'The temple cook', 'Four hundred people eat at eight. Drive.', 25],
], [
  ['Srinagar', 'Pari Mahal', 'morning', 2300, 2, 'A poet with ink on his cuffs', 'Slow by the lake. I am between two lines.', 145],
  ['Ganderbal', 'Manasbal', 'autumn', 2700, 1, 'A boatman without his boat', 'The road does not rock. I do not trust it.', 96],
  ['Anantnag', 'Achabal', 'dusk', 2900, 2, 'A saffron farmer', 'This bag is worth more than your taxi.', 131],
  ['Pahalgam', 'Aru', 'dawn', 3200, 4, 'A pony owner going to work', 'My pony takes this bend better.', 75],
  ['Tangmarg', 'Gulmarg', 'snow', 3500, 8, 'A chef with a pot of rogan josh', 'Level. Keep it level. It is a full pot.', 54],
  ['Kangan', 'Sonamarg', 'evening', 4000, 4, 'A cricket team, half of it', 'The other half is in the other taxi. Beat them.', 117],
  ['Kokernag', 'Sinthan Top', 'rain', 4800, 7, 'A vet with a calm goat', 'The goat is calm. Keep her calm.', 61],
  ['Sonamarg', 'Zoji La', 'blizzard', 5800, 8, 'A radio operator for the pass', 'They close the gate at dark. It is nearly dark.', 25],
], [
  ['Siliguri', 'Tindharia', 'morning', 2400, 3, 'A railway fan with a stopwatch', 'The train does it in forty minutes. Go on.', 145],
  ['Kurseong', 'Sonada', 'fog', 2700, 2, 'A nun with a tray of eggs', 'I have faith. The eggs have only you.', 96],
  ['Sonada', 'Ghum', 'rain', 3000, 4, 'A tea taster with a cold', 'Today everything tastes of umbrella.', 131],
  ['Ghum', 'Tiger Hill', 'dawn', 3000, 6, 'Honeymooners who want the sunrise', 'The sun will not wait. We asked the hotel.', 75],
  ['Teesta', 'Kalimpong', 'autumn', 3600, 6, 'A flower grower with forty orchids', 'They have names. Mind Priscilla.', 54],
  ['Kalimpong', 'Lava', 'dusk', 3900, 5, 'A football coach', 'My keeper is waiting there with no gloves.', 117],
  ['Gangtok', 'Tsomgo', 'snow', 4800, 7, 'A yak herder with city shopping', 'The yaks asked for nothing. I bought them bells.', 61],
  ['Tsomgo', 'Nathu La', 'blizzard', 5800, 8, 'A postman for the last post office', 'One letter today. It is a birthday card.', 25],
], [
  ['Mettupalayam', 'Burliar', 'morning', 2400, 3, 'A fruit seller with a jackfruit', 'If it rolls, let it roll. Save yourselves.', 145],
  ['Coonoor', 'Ooty', 'autumn', 2800, 2, 'A retired colonel', 'In my day this road was also uphill.', 96],
  ['Ooty', 'Doddabetta', 'fog', 3000, 5, 'A chocolate maker', 'Please keep the sun off my side.', 131],
  ['Munnar', 'Devikulam', 'dawn', 3100, 3, 'A tea picker going home to vote', 'I have voted in every one since 1980.', 75],
  ['Munnar', 'Top Station', 'evening', 3700, 5, 'A film crew missing its hero', 'You have the right jacket. Can you act?', 54],
  ['Valparai', 'Attakatti', 'rain', 4100, 9, 'A forest guard', 'If you see an elephant, she has right of way.', 117],
  ['Masinagudi', 'Kalhatti', 'night', 4400, 11, 'A nurse after a double shift', 'Wake me at the top. Not before.', 61],
  ['Suryanelli', 'Kolukkumalai', 'storm', 5200, 10, 'A botanist with one rare flower', 'It opens once in twelve years. Today, please.', 25],
], [
  ['Kaza', 'Key', 'dust', 2500, 2, 'A young monk with a football', 'We play Dhankar on Sunday. Tell no one our plan.', 145],
  ['Key', 'Kibber', 'morning', 2700, 4, 'A postmistress', 'Nothing here is urgent. That is the point of it.', 96],
  ['Kaza', 'Langza', 'autumn', 3100, 5, 'A geologist with a bag of fossils', 'This hill was a sea floor. Mind the ammonites.', 131],
  ['Langza', 'Komic', 'dusk', 3200, 4, 'An astronomer with a telescope', 'No moon tonight. No bumps either, please.', 75],
  ['Tabo', 'Dhankar', 'evening', 3700, 7, 'A mural painter', 'The blue is a thousand years old. My lunch is not.', 54],
  ['Losar', 'Kunzum La', 'snow', 4200, 7, 'A road worker going on shift', 'I built this road. Some of it is still here.', 117],
  ['Batal', 'Chandratal', 'night', 4800, 5, 'A shepherd who lost one sheep', 'Four hundred and eleven. It should be twelve.', 61],
  ['Gramphu', 'Batal', 'storm', 6000, 7, 'The owner of the only dhaba in Batal', 'If I am late, nobody eats for fifty kilometres.', 25],
], [
  ['Leh', 'Shey', 'morning', 2500, 1, 'A carpet weaver', 'Straight road. Straight weave. Same thing.', 145],
  ['Karu', 'Hemis', 'autumn', 2900, 4, 'A mask dancer for the festival', 'I am wearing the mask. It does not come off now.', 96],
  ['Diskit', 'Hunder', 'dust', 3000, 1, 'A camel owner', 'Two humps. People always ask.', 131],
  ['Lamayuru', 'Fotu La', 'evening', 3500, 6, 'A cyclist who has had enough', 'I will tell them I pedalled it.', 75],
  ['Tangtse', 'Pangong', 'dawn', 4000, 3, 'A film buff', 'I know the scene. I brought the yellow scooter helmet.', 54],
  ['Upshi', 'Tanglang La', 'dusk', 5000, 7, 'A fuel tanker driver on his day off', 'I will be quiet. Brake now. I will be quiet.', 117],
  ['Sakti', 'Chang La', 'blizzard', 5600, 7, 'An army medic with a cold box', 'It has to stay cold. That part is easy.', 61],
  ['Leh', 'Khardung La', 'snow', 7200, 10, 'A ninety-year-old who has never seen the top', 'Seventy years I looked at it. Today I look down.', 25],
]];
const hairs = (n, sd) => { reseed(sd + 900); return Array.from({ length: n }, (_, i) => +(.10 + .80*(i + .5 + rr(-.16, .16))/n).toFixed(3)); };
/* fills in everything a road needs from its region, its length and how hard it should be (0..1) */
function mkRoad(reg, o, hard) { const R = REG[reg]; return { reg, start: 230 + 150*hard, grade: (.036 + .014*hard)*Math.min(1, 3300/o.len)**1.3, twist: 1.6, snow: R.snow || 760, wood: .18 + R.wood, traffic: Math.round(3 + 4*hard), cows: 3 + (hard*3|0), holes: Math.round(o.len/1000*(3 + 2*hard)), rocks: Math.round(o.len/1000*(.4 + hard)), gaps: .06 + .16*hard, slack: 1.72 - .10*hard, fare: Math.round((90 + o.len*.10)*(1 + reg*.28 + hard*.5)/10)*10, dirt: 0, ...o }; }
LIST.forEach((l, r) => l.forEach(([from, to, wx, len, hp, who, say, seed], j) => { const hard = Math.min(1, .15 + j*.11 + r*.03), sn = W[wx].snowing; l[j] = mkRoad(r, { j, from, to, wx, len, hairpins: hairs(hp, seed + r*7), who, say, seed: seed + r*1000, snow: sn ? Math.min(REG[r].snow, 170) : REG[r].snow || 760, dirt: r === 6 ? (j % 2 ? 1 : .8) : r === 7 && j > 3 ? .7 : 0 }, hard); }));
/* seeds found by surveying: gentle enough, and no leg of the road touches another */
[1219,1096,1316,1741,1757,1228,1505,1284,2145,2133,2871,2408,2535,2857,3171,2913,3145,3096,3131,3112,3498,3376,3061,3654,4182,4096,4279,4186,4165,4635,4986,4617,5182,5096,5131,5112,5054,5191,5172,5358,6182,6096,6168,6519,6794,6487,7689,7172,7145,7281,7131,7778,7091,7302,7246,8283].forEach((v, i) => { LIST[1+(i>>3)][i&7].seed = v; });
/* the numbers that shape the land, taken over by the ground, water and road materials */
function applyRegion(def) { const R = REG[def.reg || 0], c = (u, v) => Array.isArray(v) ? u.value.setRGB(...v) : u.value.set(v); const g = wx.dry ? R.gd : R.g;
  c(U.uG1, g[0]); c(U.uG2, g[1]); c(U.uR1, R.r[0]); c(U.uR2, R.r[1]); c(U.uDt, R.d); c(U.uFar, R.far); U.uWd.value = R.wd; U.uTea.value = R.tea ? 1 : 0; U.uLush.value = R.lush || 0; U.uCalm.value = R.lake ? 1 : 0; U.uDirt.value = def.dirt || 0; riverMat.color.set(R.water); riverMat.roughness = R.lake ? .08 : .22; }
Object.assign(U, { uR1: { value: new THREE.Color() }, uR2: { value: new THREE.Color() }, uDt: { value: new THREE.Color() }, uFar: { value: new THREE.Color() }, uWd: { value: 1 }, uTea: { value: 0 }, uLush: { value: 0 }, uCalm: { value: 0 }, uDirt: { value: 0 } });
/* geometry shared between roads, never thrown away */
const KEEP = new Set();
