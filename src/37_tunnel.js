/* ============================================================== tunnels
   On the endless road each stretch starts and ends inside the mountain. The next
   stretch is built while the car is in the dark, so the drive never has to stop. */
const tubeT = cv(512, 512, g => { // x runs along the tunnel, y goes up one wall, over the roof and down the other
  g.fillStyle = '#4b443b'; g.fillRect(0, 0, 512, 512); for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(${rnd()<.55?'14,12,10':'150,136,116'},${rr(.03, .13)})`; g.fillRect(rnd()*512, rnd()*512, rr(3, 46), rr(2, 16)); }
  for (let x = 0; x < 512; x += 64) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(x, 0, 3, 512); } g.fillStyle = 'rgba(214,176,60,.55)'; for (const y of [58, 448]) g.fillRect(0, y, 512, 7);
  g.globalCompositeOperation = 'multiply'; const v = g.createLinearGradient(0, 0, 0, 512); v.addColorStop(0, '#4c4640'); v.addColorStop(.3, '#a59a8a'); v.addColorStop(.5, '#fff'); v.addColorStop(.7, '#a59a8a'); v.addColorStop(1, '#4c4640'); g.fillStyle = v; g.fillRect(0, 0, 512, 512);
  g.globalCompositeOperation = 'lighter'; for (const y of [196, 316]) for (const x of [128, 384]) { const r = g.createRadialGradient(x, y, 2, x, y, 120); r.addColorStop(0, 'rgba(255,190,104,.85)'); r.addColorStop(.25, 'rgba(255,160,70,.34)'); r.addColorStop(1, 'rgba(255,140,50,0)'); g.fillStyle = r; g.fillRect(x-120, y-120, 240, 240); g.fillStyle = '#fff2d2'; g.fillRect(x-22, y-4, 44, 8); } });
tubeT.wrapS = tubeT.wrapT = THREE.RepeatWrapping; const tubeM = new THREE.MeshBasicMaterial({ map: tubeT, side: THREE.DoubleSide, fog: false }), gloomM = new THREE.MeshBasicMaterial({ color: 0x0b0806, transparent: true, opacity: .62, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), darkM = new THREE.MeshBasicMaterial({ color: 0x050403, side: THREE.DoubleSide, fog: false });
const TW = 4.95, TS = 2.6; // half width, height where the arch springs
const bore = n => { const p = [[-TW, -.4], [-TW, 0]]; for (let i = 0; i <= n; i++) { const a = Math.PI*(1 - i/n); p.push([Math.cos(a)*TW, TS + Math.sin(a)*TW*.9]); } p.push([TW, 0], [TW, -.4]); return p; };
/* called straight after the survey: which metres are underground */
function digTunnels() { const R = road; R.tun = [46, Math.floor((R.len-58)/DS)*DS]; R.tn = new Uint8Array(R.N); for (let i = 0; i < R.N; i++) { const s = i*DS; if (s <= R.tun[0] || s >= R.tun[1]) R.tn[i] = 1; if (s <= R.tun[0]+6 || s >= R.tun[1]-6) R.shed[i] = 1; } R.port = [at(R.tun[0]), at(R.tun[1])]; }
const inTun = i => !!(road.tn && road.tn[i]);
/* the hill closes over the road; the ground is left open only where the portal stands */
function overTun(q, m) { return inTun(q.i) ? Math.max(m, lerp(q.y + 8.6, m, sm(6, 17, q.d))) : null; }
function tunHole(x, z) { for (const p of road.port) { const dx = x-p.x, dz = z-p.z, c = Math.cos(p.a), s = Math.sin(p.a); if (Math.abs(dx*c + dz*s) < 3.3 && Math.abs(dz*c - dx*s) < 6.6) return true; } return false; }
/* the lowest a camera may go here: the ground, or the road if it is under the hill */
function camFloor(x, z) { const h = terrainH(x, z); return road.tn && RI.i >= 0 && RI.d < TW && inTun(RI.i) ? RI.y : h; }
function buildTunnels(def) { const R = road, [A, B] = R.tun, pr = bore(18);
  for (const [a, b, e] of [[0, A, 0], [B, R.len, 1]]) { const o = ribbon(pr, a, b, tubeM, .05); o.castShadow = true; o.receiveShadow = false; ribbon([[-4.9, -.05], [-3.6, .035], [0, .07], [3.6, .035], [4.9, -.05]], a, b, gloomM).renderOrder = 1;
    { const p = at(e ? R.len-1 : 1), k = new THREE.Mesh(new THREE.PlaneGeometry(12, 16), darkM); k.position.set(p.x, p.y, p.z); k.rotation.y = -p.a - Math.PI/2; world.add(k); }
    // portal: a stone face with a lighter ring round the mouth
    const p = R.port[e], g = new THREE.Group(), f = new THREE.Shape(), hole = new THREE.Path(), ring = new THREE.Shape(), rh = new THREE.Path(); f.moveTo(-9.5, -3); f.lineTo(-9.5, 6.6); f.lineTo(-7.2, 9.4); f.lineTo(7.2, 9.4); f.lineTo(9.5, 6.6); f.lineTo(9.5, -3); f.closePath();
    pr.forEach(([x, y], i) => { const Y = y < 0 ? -3 : y; i ? hole.lineTo(x, Y) : hole.moveTo(x, Y+.01); rh[i ? 'lineTo' : 'moveTo'](x*.995, Y); ring[i ? 'lineTo' : 'moveTo'](x*1.15, y > TS ? TS + (y-TS)*1.17 : Y); }); hole.closePath(); rh.closePath(); ring.closePath(); f.holes.push(hole); ring.holes.push(rh);
    for (const [s, d, m, z] of [[f, 1.1, stoneM, -.55], [ring, 1.5, concM, -.75]]) { const q = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 }), u = q.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i)*.42, u.getY(i)*.42); q.translate(0, 0, z); const o = new THREE.Mesh(q, m); o.castShadow = o.receiveShadow = true; g.add(o); }
    const cap = new THREE.Mesh(boxUV(15.4, .35, 1.7, .3), concM); cap.position.y = 9.5; cap.castShadow = true; g.add(cap); g.position.set(p.x, p.y, p.z); g.rotation.y = -p.a - Math.PI/2; world.add(g); }
  board(signTex(def.next.toUpperCase(), 'TUNNEL', '#23613a', '#f2efe4'), B-1, 0, 3.0, 1.45, 8.35, 1, false); board(signTex(def.next.toUpperCase(), 'STRAIGHT ON', '#23613a', '#f2efe4'), B-90, -(EDGE+1.1), 2.6, 1.45, 2.5); board(signTex('TUNNEL AHEAD', 'LAMPS ON', '#dcae1c', '#161616'), B-190, -(EDGE+.95), 2.2, 1.25, 2.35); gateway(A+26, REG[def.reg].n); }
