const test = require('node:test'), assert = require('node:assert'), open = require('./browserish.cjs');
const click = (p, id) => p.$(id).dispatchEvent(new p.w.MouseEvent('click', { bubbles: true }));

test('열면 안내가 시작되고 3D가 그려진다', async () => {
  const p = open(); await p.until(() => p.app.env.t > 3, 15000, '첫 걸음');
  assert.equal(p.$('tour').hidden, false); assert.match(p.$('tourText').textContent, /갓 태어난/); assert.match(p.$('clock').textContent, /초/);
  const b = p.pixels(); let on = 0; for (let i = 3; i < b.length; i += 4) if (b[i] > 0) on++; assert.ok(on > b.length / 4 * 0.2, '그려진 픽셀 ' + on);
  assert.ok(p.app.env.t > 3); click(p, 'tourSkip'); assert.equal(p.$('tour').hidden, true); assert.match(p.$('who').textContent, /72,000판째/);
  assert.deepEqual(p.errors, []); p.close();
});
test('안내가 끝까지 넘어간다', async () => {
  const p = open(); const seen = new Set(); click(p, 'speed'); click(p, 'speed');
  await p.until(() => { if (p.app.tour) seen.add(p.app.tour.i); return !p.app.tour; }, 45000, '안내 끝'); assert.deepEqual([...seen], [0, 1, 2]); assert.deepEqual(p.errors, []); p.close();
});
test('갓 태어난 AI를 키우면 실제로 는다, 저장하고 이어진다', async () => {
  const p = open(); await p.wait(200); click(p, 'fromZero');
  await p.until(() => p.app.log.length >= 1, 15000, '첫 시험'); const first = p.app.log[0];
  await p.until(() => p.app.log.length > 3 && p.app.log[p.app.log.length - 1].s > first.s + 0.2, 40000, '도깨비 실력 상승 ' + JSON.stringify(p.app.log));
  const lastp = p.app.log[p.app.log.length - 1]; assert.ok(lastp.h > first.h, '토끼 실력 ' + first.h + ' -> ' + lastp.h);
  assert.match(p.$('chart').innerHTML, /class="ls"/); assert.ok(p.$('rows').children.length > 0); assert.notEqual(p.$('nRate').textContent, '0판');
  click(p, 'hold'); await p.wait(400); const g = p.app.live.gs; await p.wait(500); assert.equal(p.app.live.gs, g); assert.equal(p.$('hold').textContent, '연습 계속하기'); click(p, 'hold'); await p.until(() => p.app.live.gs > g, 5000, '다시 연습'); click(p, 'hold');
  const store = { 'ai-sullae-v1': p.w.localStorage.getItem('ai-sullae-v1') }; assert.ok(store['ai-sullae-v1'].length > 50000); const games = p.app.live.gs + p.app.live.gh; click(p, 'toLook'); assert.equal(p.app.mode, 'look'); assert.deepEqual(p.errors, []); p.close();
  const q = open({ store }); assert.equal(q.$('fromSave').hidden, false); click(q, 'fromSave'); assert.equal(q.app.mode, 'train'); assert.ok(Math.abs(q.app.live.gs + q.app.live.gh - games) < 2000); await q.until(() => q.app.log.length >= 1, 15000, '이어 키우기'); assert.deepEqual(q.errors, []); q.close();
});
test('담장을 끌어 옮기고 돌리고 치우고 세운다', async () => {
  const p = open(); await p.wait(300); const c = p.app.stage, w0 = JSON.stringify(p.app.walls); let spot = null;
  for (let y = 40; y < p.height - 40 && !spot; y += 8) for (let x = 40; x < p.width - 40; x += 8) if (c.pickWall(x, y) >= 0) { spot = [x, y]; break; }
  assert.ok(spot); p.pointer('pointermove', ...spot); assert.ok(p.$('view').classList.contains('onwall'));
  p.pointer('pointerdown', ...spot); assert.equal(p.$('wallbar').hidden, false); p.pointer('pointermove', spot[0] + 30, spot[1] + 40); p.pointer('pointermove', spot[0] + 40, spot[1] + 60); p.pointer('pointerup', spot[0] + 40, spot[1] + 60);
  assert.notEqual(JSON.stringify(p.app.walls), w0); assert.equal(p.app.mode, 'train'); assert.equal(p.app.tour, null);
  const n = p.app.walls.length; click(p, 'wallTurn'); assert.equal(p.app.marks.length, 1); click(p, 'wallDel'); assert.equal(p.app.walls.length, n - 1); assert.equal(p.$('wallbar').hidden, true);
  click(p, 'wallAdd'); assert.equal(p.app.walls.length, n); click(p, 'wallMix'); click(p, 'wallReset'); assert.equal(JSON.stringify(p.app.walls), JSON.stringify(p.HS.DEFAULT_WALLS));
  const az = c.view.az; p.pointer('pointerdown', 5, 5); p.pointer('pointermove', 60, 20); p.pointer('pointerup', 60, 20); assert.notEqual(c.view.az, az); assert.equal(JSON.stringify(p.app.walls), JSON.stringify(p.HS.DEFAULT_WALLS));
  p.pointer('pointerdown', 5, 5, 1); p.pointer('pointerdown', 105, 5, 2); p.pointer('pointermove', 205, 5, 2); assert.ok(c.view.dist < 1); p.pointer('pointerup', 0, 0, 1); p.pointer('pointerup', 0, 0, 2);
  await p.until(() => p.app.log.length >= 1, 15000, '시험'); assert.deepEqual(p.errors, []); p.close();
});
test('길을 다 막으면 되돌린다', async () => {
  const p = open({ workers: false }); p.app.walls.splice(0); // 빈 마당에서 시작
  assert.equal(p.HS.app.walls.length, 0); click(p, 'wallMix'); assert.ok(p.app.walls.length > 0); assert.deepEqual(p.errors, []); p.close();
});
test('규칙을 바꾸면 그 규칙대로 다시 배운다(꼭 붙어 다니기)', async () => {
  const p = open(); await p.wait(200); click(p, 'rule2'); assert.equal(p.app.rules.hGroup, 1.5); assert.equal(p.$('rule2').getAttribute('aria-pressed'), 'true'); assert.equal(p.app.mode, 'train');
  const far = () => p.HS.versus(p.app.live.s, p.app.live.h, { games: 60, rules: p.app.rules }).pair, a = far(); await p.wait(14000); const b = far(); assert.ok(b < a * 0.5, '토끼 사이 거리 ' + a + ' -> ' + b);
  for (const i of [1, 3, 4, 5, 0]) { click(p, 'rule' + i); await p.wait(300); } assert.equal(p.app.rules.hGroup, 0); assert.equal(p.app.marks.length, 5);
  const el = p.$('r-hideTime'); el.value = '3'; el.dispatchEvent(new p.w.Event('input')); el.dispatchEvent(new p.w.Event('change')); assert.equal(p.app.rules.hideTime, 3); assert.equal(p.app.env.hideSteps, 24); assert.deepEqual(p.errors, []); p.close();
});
test('다른 세대끼리 붙이기, 멈춤, 배속, 카메라, 어두운 화면', async () => {
  const p = open({ dark: true }); await p.wait(200); p.$('genS').value = '6'; p.$('genS').dispatchEvent(new p.w.Event('change')); p.$('genH').value = '0'; p.$('genH').dispatchEvent(new p.w.Event('change')); assert.match(p.$('who').textContent, /도깨비 약 72,000판째, 토끼 갓 태어남/);
  click(p, 'gen3'); assert.equal(p.$('gen3').getAttribute('aria-pressed'), 'true'); click(p, 'pause'); await p.wait(100); const t = p.app.env.t; await p.wait(400); assert.equal(p.app.env.t, t); click(p, 'pause'); click(p, 'speed'); assert.equal(p.$('speed').textContent, '2배속');
  for (const s of ['도깨비 따라가기', '토끼 따라가기', '전체 보기']) { click(p, 'camera'); assert.equal(p.$('camera').textContent, s); await p.wait(200); } p.w.document.documentElement.dataset.theme = 'light'; await p.wait(100); assert.deepEqual(p.errors, []); p.close();
});
for (const [name, o] of [['워커가 없는', { workers: false }], ['워커가 막힌', { workers: false, workerError: true }]]) test(name + ' 브라우저에서도 배운다', async () => {
  const p = open(o); click(p, 'fromZero'); await p.until(() => p.app.log.length >= 2 && p.app.live.gs > 5, 25000, '느린 연습'); assert.match(p.$('trainNote').textContent, /천천히/); assert.deepEqual(p.errors, []); p.close();
});
test('WebGL이 없으면 안내한다', async () => { const p = open({ webgl: false }); await p.wait(200); assert.equal(p.$('fail').hidden, false); assert.match(p.$('fail').textContent, /WebGL/); assert.ok(p.app.env.t >= 0); p.close(); });
