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
