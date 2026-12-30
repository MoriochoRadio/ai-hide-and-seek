const test = require('node:test'), assert = require('node:assert'); const HS = require('../tools/load.cjs');
test('아무도 벽을 뚫거나 마당을 나가지 않는다', () => {
  for (let k = 0; k < 25; k++) {
    const r = HS.rng(k + 1), y = k ? HS.shuffleWalls(HS.DEFAULT_WALLS, r, 1) : new HS.Yard(HS.DEFAULT_WALLS), e = new HS.Env(y, Object.assign({}, HS.DEFAULT_RULES, { thaw: k % 2, seekerSpeed: 1.4 }), k + 9); e.scatter = 0.5;
    for (let t = 0; t < 900; t++) { e.step(Array.from({ length: 5 }, () => (r() * 7 | 0) + 3)); for (let i = 0; i < 5; i++) assert.ok(isFinite(e.x[i]) && y.clear(e.x[i], e.z[i], HS.RADIUS - 0.12), `판 ${k} 캐릭터 ${i}`); if (e.done) e.reset(); }
  }
});
test('도깨비는 벽 너머와 등 뒤를 못 보고, 세는 동안 눈을 감는다', () => {
  const e = new HS.Env(new HS.Yard([[0, 0, 0.8, 6]]), Object.assign({}, HS.DEFAULT_RULES), 1); const put = (i, x, z, a) => { e.x[i] = x; e.z[i] = z; e.a[i] = a || 0; };
  put(0, -3, 0, 0); put(1, -9, 9, Math.PI); put(2, 3, 0); put(3, -6, 0); put(4, 8, 8); e.look(); assert.equal(e.vis[0], 0);
  e.t = e.hideSteps; e.look(); assert.equal(e.vis[0], 0, '벽 너머'); assert.equal(e.vis[1], 0, '등 뒤'); put(0, -3, 0, Math.PI); e.look(); assert.equal(e.vis[1], 1, '앞');
});
test('잡으면 판이 끝나고, 얼음땡이면 친구가 풀어 준다', () => {
  const R = Object.assign({}, HS.DEFAULT_RULES, { thaw: 1 }), e = new HS.Env(new HS.Yard([]), R, 1); e.t = e.hideSteps; const put = (i, x, z) => { e.x[i] = x; e.z[i] = z; };
  put(0, 0, 0); put(1, -8, -8); put(2, 0.8, 0); put(3, 6, 6); put(4, 8, -8); e.look(); e.step([4, 4, 4, 4, 4]); assert.equal(e.out[2], 1); assert.ok(e.rew[0] > 1 && e.rew[2] < -2);
  put(0, -9, 0); for (let t = 0; t < 12; t++) e.step([4, 4, 4, 4, 4]); put(3, 1.4, 0.4); e.step([4, 4, 4, 4, 4]); assert.equal(e.out[2], 0); assert.equal(e.st.thaws, 1);
  const f = new HS.Env(new HS.Yard([]), Object.assign({}, HS.DEFAULT_RULES), 1); f.t = f.hideSteps; f.x.set([0, 5, 0.7, 5.6, 5]); f.z.set([0, 5, 0, 5, 5.7]); f.look(); assert.ok(f.step([4, 4, 4, 4, 4])); assert.equal(f.win, 's');
});
test('관찰값은 크기가 맞고 과하게 크지 않다', () => { const e = new HS.Env(new HS.Yard(HS.DEFAULT_WALLS), HS.DEFAULT_RULES, 2), o = new Float32Array(200); assert.equal(e.observe(0, o, 0), HS.OBS_S); assert.equal(e.observe(3, o, 0), HS.OBS_H); assert.ok(o.every(v => Math.abs(v) <= 2.01)); });

test('방향 조작은 AI의 열 가지 행동으로 바뀌고 그쪽을 향한다', () => {
  require('vm').runInThisContext(require('fs').readFileSync(require('path').join(__dirname, '../src/play.js'), 'utf8'));
  for (let k = 0; k < 40; k++) { const e = new HS.Env(new HS.Yard([]), HS.DEFAULT_RULES, k + 1), want = -Math.PI + k * 0.157; for (let t = 0; t < 12; t++) { const a = HS.steer(e.a[2], want); assert.ok(a >= 0 && a < HS.ACTIONS); e.step([4, 4, a, 4, 4]); } const d = Math.abs(Math.atan2(Math.sin(e.a[2] - want), Math.cos(e.a[2] - want))); assert.ok(d < 0.18, '각도 ' + d); }
  assert.equal(HS.steer(1, null), 4); const p = new HS.Pad(); p.key('KeyW', true); const w = p.want(0); assert.ok(Math.abs(Math.cos(w)) < 1e-9 && Math.sin(w) < 0, '위 = 카메라에서 먼 쪽'); p.key('KeyW', false); p.key('ArrowRight', true); assert.ok(Math.cos(p.want(0)) > 0.99);
});
const fortEnv = (seed, rules) => new HS.Env(new HS.Yard(HS.FORT.walls), Object.assign({}, HS.FORT_RULES, rules), seed);
test('요새: 상자도 사람도 서로 파고들지 않는다', () => {
  for (let k = 0; k < 20; k++) { const r = HS.rng(k + 5), e = fortEnv(k + 1); e.scatter = 0.3;
    for (let t = 0; t < 1200; t++) { e.step(Array.from({ length: 5 }, () => (r() * 7 | 0) + 3 + (r() < 0.5 ? 10 : 0))); for (let i = 0; i < 5; i++) if (!e.out[i]) assert.ok(isFinite(e.x[i]) && e.yard.clear(e.x[i], e.z[i], HS.RADIUS - 0.12), `판 ${k} 걸음 ${t} 캐릭터 ${i}`); for (let b = 0; b < 3; b++) assert.ok(e.yard.boxFits(b, e.bx[b], e.bz[b]), '상자 ' + b); if (e.done) e.reset(); } }
});
test('요새: 상자로 문 둘을 막으면 도깨비가 못 들어오고, 하나라도 열면 들어온다', () => {
  const e = fortEnv(1); const box = (k, x, z) => { e.bx[k] = x; e.bz[k] = z; e.yard.setBox(k, x, z); }; box(0, -2, -6); box(1, -6, -2); box(2, 5, 0); e.x.set([1, 2, -6, -7, -8]); e.z.set([1, 1, -7, -6, -8]); assert.equal(e.safeCount(), 3); box(1, -8.5, -4); assert.equal(e.safeCount(), 0);
});
test('요새: 토끼가 상자를 문까지 밀 수 있고, 잡고 버티면 도깨비 하나로는 못 민다', () => {
  const S = 4, GO = 5, HOLD = 10; const mk = () => { const e = fortEnv(1); const box = (k, x, z) => { e.bx[k] = x; e.bz[k] = z; e.yard.setBox(k, x, z); }; box(0, -4, -5.8); box(1, -8.8, -8.8); box(2, 6, 0); e.x.set([1.5, 2, -5.6, -8, -9]); e.z.set([-6, 8, -5.8, -4, -6]); e.a.set([Math.PI, 0, 0, 0, 0]); e.look(); return e; };
  const e = mk(); let n = 0; while (e.bx[0] < -2.05 && n++ < 30) e.step([S, S, GO, S, S]); assert.ok(n < 20, '문까지 ' + n); assert.ok(Math.abs(e.bz[0] + 6) < 0.15, '문틀에 맞게 들어감 ' + e.bz[0]);
  const push = hold => { const f = mk(); f.bx[0] = -2; f.bz[0] = -6; f.yard.setBox(0, -2, -6); f.x.set([-0.68, 2, -3.32, -8, -9]); f.z.set([-6, 8, -6, -4, -6]); f.t = f.hideSteps; f.look(); for (let t = 0; t < 16; t++) f.step([GO, S, hold ? S + HOLD : S, S, S]); return f.bx[0]; };
  assert.ok(Math.abs(push(true) + 2) < 1e-9, '버팀'); assert.ok(push(false) < -2.8, '안 잡으면 밀림 ' + push(false));
});
test('요새: 관찰값 크기', () => { const e = fortEnv(2), o = new Float32Array(300); assert.equal(e.observe(0, o, 0), HS.SPECS.fort.s); assert.equal(e.observe(3, o, 0), HS.SPECS.fort.h); assert.ok(o.every(v => Math.abs(v) <= 2.01)); assert.equal(HS.LAYOUT('h', HS.SPECS.fort).box[1], HS.SPECS.fort.h); assert.equal(HS.LAYOUT('s', HS.SPECS.fort).box[1], HS.SPECS.fort.s); });
test('요새: 받쳐 둔 상자는 도깨비 하나로 안 밀리고, 둘이면 천천히 밀리고, 토끼가 잡으면 둘도 버틴다', () => {
  const S = 4, GO = 5, HOLD = 10, run = (two, hold, steps) => { const f = fortEnv(1), box = (k, x, z) => { f.bx[k] = x; f.bz[k] = z; f.yard.setBox(k, x, z); }; box(0, -2, -6); box(1, -6, -2); box(2, 6, 0); f.lock[0] = 1; f.x.set([-0.68, two ? -0.68 : 5, -3.32, -8, -9]); f.z.set([-6.45, two ? -5.55 : 8, -6, -4, -6]); f.a.set([Math.PI, Math.PI, 0, 0, 0]); f.t = f.hideSteps; f.look(); for (let t = 0; t < steps; t++) f.step([GO, two ? GO : S, hold ? S + HOLD : S, S, S]); return f; };
  assert.equal(run(false, false, 40).bx[0], -2); const slow = run(true, false, 8); assert.ok(slow.bx[0] < -2 && slow.bx[0] > -2.6, '천천히 ' + slow.bx[0]); assert.ok(run(true, false, 60).safeCount() < 3, '결국 뚫림'); assert.ok(Math.abs(run(true, true, 40).bx[0] + 2) < 1e-9, '버팀');
  const e = fortEnv(3); e.held[2] = 1; e.grab(2, false); assert.equal(e.lock[1], 1, '놓으면 받쳐짐'); e.reset(); assert.equal(e.lock[1], 0);
});
test('소리: 뛰면 벽 너머에도 들리고 살금살금은 안 들린다. 멀면 안 들린다', () => {
  const run = (gait, d, wall) => { const e = new HS.Env(new HS.Yard(wall ? [[0, 0, 0.8, 8]] : []), Object.assign({}, HS.SOUND_RULES), 1); e.t = e.hideSteps; e.x.set([-d / 2, -9, d / 2, 9, 9]); e.z.set([0, -9, 0, 9, 8]); e.a.fill(Math.PI / 2); e.look(); e.step([6, 6, 6 + gait, 6, 6]); return e.ear.slice(0, 4); };
  for (const wall of [false, true]) { const h = run(2, 6, wall); assert.equal(h[3], 0); assert.ok(Math.abs(h[0] - 3) < 1.6 && h[2] > 0.4); assert.ok(run(1, 6, wall)[3] > 50, '살금살금'); assert.ok(run(0, 6, wall)[3] > 50, '멈춤'); }
  assert.ok(run(2, 13, false)[3] > 50, '너무 멂');
  const e = new HS.Env(new HS.Yard(HS.DEFAULT_WALLS), HS.SOUND_RULES, 3), o = new Float32Array(300), P = HS.SPECS.sound; for (let t = 0; t < 200; t++) e.step([5, 8, 5, 4, 8]); assert.equal(e.observe(1, o, 0), P.s); assert.equal(e.observe(4, o, 0), P.h); assert.ok(o.every(v => Math.abs(v) <= 2.01)); assert.equal(HS.LAYOUT('s', P).ear[1] + 1, P.s); assert.equal(HS.LAYOUT('h', P).ear[1] + 1, P.h);
});
test('속임수: 도깨비 입력에는 어느 것이 가짜인지 드러나지 않는다. 연막은 시야를 막는다', () => {
  const P = HS.SPECS.trick, L = HS.LAYOUT('s', P), o = new Float32Array(300); const fig = q => (q < 3 ? L.opp[0] + q * 9 : L.trick[0] + (q - 3) * 9);
  const slots = new Set(); for (let k = 0; k < 40; k++) {
    const e = new HS.Env(new HS.Yard([]), HS.TRICK_RULES, k + 1); assert.equal(e.observe(0, o, 0), P.s); assert.equal(e.observe(3, o, 0), P.h); assert.equal(L.trick[1], P.s); assert.equal(HS.LAYOUT('h', P).trick[1], P.h);
    e.t = e.hideSteps; e.x.set([0, -9, 4, -9, -9]); e.z.set([0, -9, 1, 9, 8]); e.a.fill(0); e.fake[1] = 1; e.fx[1] = 4; e.fz[1] = -1; e.fa[1] = 0; e.look(); e.observe(0, o, 0); const on = [0, 1, 2, 3, 4, 5].filter(q => o[fig(q)] === 1); assert.equal(on.length, 2, '둘 다 보임'); const [a, b] = on.map(fig); assert.ok(Math.abs(o[a + 3] - o[b + 3]) < 1e-6 && Math.abs(o[a + 6] - o[b + 6]) < 1e-6, '진짜와 가짜의 값이 같음'); slots.add(e.rank.indexOf(4)); assert.ok(on.every(q => q < 2), '보이는 것이 앞으로');
    e.ct[0] = 5; e.cx[0] = 2; e.cz[0] = 0; e.look(); assert.equal(e.vis[0], 0, '연막'); assert.equal(e.visF[1], 0);
  }
  assert.equal(slots.size, 2, '똑같이 보이면 어느 쪽이 먼저인지 판마다 섞임');
});
test('오늘의 마당: 앞으로 1년 치가 모두 놀 수 있는 마당이고 서로 다르다', () => {
  require('../src/daily.js'); const all = new Set();
  for (let d = 0; d < 366; d++) { const y = HS.daily.make(HS.daily.today(Date.UTC(2026, 11, 30) + d * 864e5)), c = HS.daily.check(y.walls); assert.ok(c.ok, y.date + JSON.stringify(c)); assert.ok(y.tries < 200); all.add(JSON.stringify(y.walls)); const e = new HS.Env(new HS.Yard(y.walls), HS.DEFAULT_RULES, y.seed); for (let i = 0; i < 5; i++) assert.ok(e.yard.clear(e.x[i], e.z[i], HS.RADIUS - 0.01)); }
  assert.equal(all.size, 366);
});
