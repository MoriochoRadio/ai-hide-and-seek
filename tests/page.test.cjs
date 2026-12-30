const test = require('node:test'), assert = require('node:assert'), open = require('./browserish.cjs');
const click = (p, id) => p.$(id).dispatchEvent(new p.w.MouseEvent('click', { bubbles: true }));
test.afterEach(() => open.closeAll());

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
test('WebGL이 없으면 평면으로 보여 주고, 그대로 뛰고 볼 수 있다', async () => {
  const p = open({ webgl: false }); await p.until(() => p.app.env.t > 2, 8000, '걸음'); assert.equal(p.app.stage.flat, true); assert.match(p.$('fail').textContent, /평면/);
  click(p, 'gen6'); click(p, 'head3'); click(p, 'beRabbit'); await p.wait(800); assert.ok(p.app.play); assert.deepEqual(p.errors, []); p.close();
});
const key = (p, type, code) => p.w.dispatchEvent(new p.w.KeyboardEvent(type, { code, bubbles: true, cancelable: true }));
test('토끼로 뛰면 누른 쪽으로 가고, 결과와 기록이 남는다', async () => {
  const p = open(); await p.wait(200); p.$('level').value = '0'; click(p, 'beRabbit'); const e = p.app.env, me = 2; assert.equal(p.app.play.me, me); assert.equal(p.$('tour').hidden, true); assert.match(p.$('who').textContent, /나는 파란 조끼 토끼/);
  e.x[me] = -9; e.z[me] = 9.4; e.a[me] = 0; key(p, 'keydown', 'KeyD'); await p.until(() => e.x[me] > -6.5, 6000, '오른쪽'); assert.ok(Math.abs(e.z[me] - 9.4) < 0.4); key(p, 'keyup', 'KeyD'); const x = e.x[me]; await p.wait(500); assert.ok(Math.abs(e.x[me] - x) < 0.6, '손을 떼면 멈춤');
  key(p, 'keydown', 'ArrowUp'); const z = e.z[me]; await p.until(() => e.z[me] < z - 1.5, 6000, '위쪽'); key(p, 'keyup', 'ArrowUp');
  e.t = e.maxSteps - 6; e.out.fill(0); await p.until(() => !p.$('result').hidden, 6000, '결과'); assert.match(p.$('resHead').textContent, /끝까지|버텼어요/);
  const r = JSON.parse(p.w.localStorage.getItem('ai-sullae-best-v1')); assert.equal(r['h|0|1'].n, 1); assert.match(p.$('best').textContent, /1판 중/); const t = p.app.env.t; await p.wait(700); assert.equal(p.app.env.t, t, '누를 때까지 기다림');
  click(p, 'again'); assert.equal(p.$('result').hidden, true); assert.ok(p.app.env.t < 3); click(p, 'quit'); assert.equal(p.app.play, null); assert.equal(p.$('speed').hidden, false); assert.equal(p.app.stage.view.play, false); assert.deepEqual(p.errors, []); p.close();
});
test('토끼로 뛰다 잡히면 바로 결과가 나온다. 안 보이는 도깨비는 숨는다', async () => {
  const p = open(); await p.wait(100); click(p, 'beRabbit'); const e = p.app.env; e.t = e.hideSteps; e.x.set([-9, 9, -8, 0, 5]); e.z.set([-9.3, 9.3, 9.3, 9, 9]); e.memH.set([0, 0, 3, 9, 9.3, 0]); e.look();
  const o = p.app.overlay(); assert.equal(o.hide[0], true); assert.ok(o.ghosts[0] && o.ghosts[0].s); p.$('fog').checked = false; p.$('fog').dispatchEvent(new p.w.Event('change')); assert.equal(p.app.overlay().hide[0], false);
  e.x[0] = e.x[2] + 0.35; e.z[0] = e.z[2]; await p.until(() => !p.$('result').hidden, 4000, '잡힘'); assert.match(p.$('resHead').textContent, /초 버텼어요/); assert.equal(p.app.play.over, true); assert.deepEqual(p.errors, []); p.close();
});
test('도깨비로 뛰고 화면을 끌어 움직인다. 배우는 AI와도 뛴다', async () => {
  const p = open(); await p.wait(100); click(p, 'fromZero'); assert.equal(p.$('level').value, 'live'); click(p, 'beGoblin'); assert.equal(p.app.mode, 'train'); const e = p.app.env; e.t = e.hideSteps; e.x[0] = 9; e.z[0] = 9.4; e.a[0] = Math.PI;
  const touch = (t, x, y) => { const ev = new p.w.MouseEvent(t, { clientX: x, clientY: y, bubbles: true }); Object.defineProperty(ev, 'pointerId', { value: 7 }); Object.defineProperty(ev, 'pointerType', { value: 'touch' }); p.$('view').dispatchEvent(ev); };
  touch('pointerdown', 300, 200); touch('pointermove', 230, 200); assert.equal(p.$('stick').hidden, false); await p.until(() => e.x[0] < 7, 5000, '왼쪽으로'); touch('pointerup', 230, 200); assert.equal(p.$('stick').hidden, true); assert.equal(p.app.pad.want(0), null);
  await p.until(() => p.app.log.length > 0, 15000, '배우는 중에도 뜀'); e.out.set([0, 0, 1, 1, 0]); e.x[4] = e.x[0] - 0.35; e.z[4] = e.z[0]; await p.until(() => !p.$('result').hidden, 4000, '다 잡음 ' + JSON.stringify([e.t, e.hideSteps, [...e.out], [...e.x], [...e.z], e.done, p.app.play])); assert.match(p.$('resHead').textContent, /만에 다 잡았어요/); assert.equal(p.w.localStorage.getItem('ai-sullae-best-v1'), null); assert.deepEqual(p.errors, []); p.close();
});
test('캐릭터를 누르면 머릿속이 진짜 신경망 값으로 보인다', async () => {
  const p = open(); await p.wait(200); click(p, 'gen6'); await p.until(() => p.app.env.t > p.app.env.hideSteps + 4, 12000, '찾는 중'); click(p, 'pause'); await p.wait(100);
  const st = p.app.stage; let hit = -1; for (let y = 60; y < p.height - 60 && hit < 0; y += 6) for (let x = 60; x < p.width - 60; x += 6) if ((hit = st.pickCast(x, y, 20)) >= 0) { p.pointer('pointerdown', x, y); p.pointer('pointerup', x, y); break; }
  assert.ok(hit >= 0); assert.equal(p.app.mind.i, hit); assert.equal(p.$('head' + hit).getAttribute('aria-pressed'), 'true'); assert.equal(p.$('brain').hidden, false);
  const H = p.HS, env = p.app.env; for (const i of [0, 3]) { click(p, 'head' + i); const d = p.app.mind.data, side = i < 2 ? 's' : 'h', g = H.BRAINS[6], hp = new H.Heap(2), b = new H.Brain(hp, side, 1); b.net.set(H.unpack(g[side])); env.observe(i, hp.F, b.x); b.run(1); const q = b.probs(0); assert.ok(Math.abs(d.go.reduce((a, v) => a + v, 0) + d.stop - 1) < 1e-6); if (!env.out[i]) for (let k = 0; k < 5; k++) assert.ok(Math.abs(q[k * 2 + 1] - d.go[k]) < 1e-6); assert.ok(p.$('mKnow').children.length >= 3); assert.equal(p.$('mGo').children.length, 6); }
  assert.match(p.$('mSay').textContent, /확신|쉬고/); click(p, 'head3'); assert.equal(p.$('brain').hidden, true); assert.deepEqual(p.errors, []); p.close();
});
test('요새 놀이로 바꾸면 상자가 나오고, 밀고 막고, 돌아오면 원래 놀이 그대로다', async () => {
  const p = open(); await p.wait(200); const H = p.HS; click(p, 'g-fort'); assert.equal(p.$('g-fort').getAttribute('aria-pressed'), 'true'); assert.equal(p.app.env.nb, 3); assert.equal(p.app.rules.hideTime, 7); assert.equal(p.$('tour').hidden, false);
  await p.until(() => p.app.env.t > 3, 15000, '첫 걸음'); click(p, 'gen6'); assert.match(p.$('who').textContent, /미리 훈련/); click(p, 'head2'); assert.match(p.$('mKnow').textContent, /상자 1/); assert.match(p.$('mGo').textContent, /상자 잡기/);
  click(p, 'beRabbit'); assert.equal(p.$('grab').hidden, false); const e = p.app.env, me = 2; e.bx[0] = -4.6; e.bz[0] = -6; e.yard.setBox(0, -4.6, -6); e.bx[1] = -6; e.bz[1] = -2.4; e.yard.setBox(1, -6, -2.4); e.x.set([5, 6, -6, -8.6, -8.6]); e.z.set([5, 5, -6, -8.6, -6]); e.a[me] = 0; e.look();
  key(p, 'keydown', 'Space'); key(p, 'keydown', 'KeyD'); await p.until(() => e.bx[0] > -2.6, 6000, '상자를 문까지'); assert.equal(p.$('grab').getAttribute('aria-pressed'), 'true'); key(p, 'keyup', 'KeyD'); key(p, 'keyup', 'Space'); await p.until(() => e.lock[0] === 1, 2000, '받쳐 놓기'); assert.equal(p.$('pause').textContent, '멈춤');
  click(p, 'quit'); assert.equal(p.$('grab').hidden, true); click(p, 'fromZero'); await p.until(() => p.app.log.length >= 1, 30000, '첫 시험'); click(p, 'hold'); assert.ok(p.w.localStorage.getItem('ai-sullae-fort-v1')); assert.equal(p.w.localStorage.getItem('ai-sullae-v1'), null);
  click(p, 'g-classic'); assert.equal(p.app.env.nb, 0); assert.equal(p.app.rules.boxes, undefined); assert.equal(JSON.stringify(p.app.walls), JSON.stringify(H.DEFAULT_WALLS)); assert.equal(p.$('fromSave').hidden, true); click(p, 'gen6'); assert.match(p.$('who').textContent, /72,000판째/); await p.wait(500); assert.deepEqual(p.errors, []); p.close();
});
class FakeAudio { constructor() { FakeAudio.made.push(this); this.sampleRate = 22050; this.state = 'suspended'; this.destination = {}; this.played = 0; }
  node(o) { return Object.assign({ connect() {} }, o); } createGain() { return this.node({ gain: { value: 1 } }); } createDynamicsCompressor() { return this.node(); } createBiquadFilter() { return this.node({ frequency: {} }); }
  createPanner() { return this.node({ positionX: {}, positionY: {}, positionZ: {} }); } createBuffer(c, n) { const d = new Float32Array(n); return { getChannelData: () => d }; } createBufferSource() { return this.node({ playbackRate: {}, start: () => { this.played++; } }); }
  resume() { this.state = 'running'; return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); } }
FakeAudio.made = [];
for (const webgl of [true, false]) test('밤 모드: 눈높이에서 돌고 걷고, 소리가 나고, 낮으로 돌아온다' + (webgl ? '' : ' (WebGL 없음)'), async () => {
  const p = open({ webgl }); await p.wait(150); p.w.AudioContext = FakeAudio; click(p, 'night'); assert.equal(p.$('nightOpt').hidden, false); assert.equal(p.$('fogRow').hidden, true); p.$('earText').checked = true; click(p, 'beRabbit');
  const e = p.app.env, me = 2, S = p.app.sound; assert.equal(p.app.play.night, true); assert.ok(p.$('stage').classList.contains('night')); assert.equal(p.$('mute').hidden, false); assert.equal(S.ctx.state, 'running');
  e.x.set([5, 6, -8, 8, 8]); e.z.set([8, 8, 8.6, -8, -8]); e.a[me] = 0; key(p, 'keydown', 'ArrowUp');
  if (webgl) { assert.equal(p.app.stage.nightMode, 'eye'); await p.until(() => e.x[me] > -6, 6000, '앞으로'); key(p, 'keyup', 'ArrowUp'); const a = e.a[me]; key(p, 'keydown', 'ArrowRight'); await p.until(() => e.a[me] > a + 0.6, 4000, '오른쪽으로 돌기'); key(p, 'keyup', 'ArrowRight'); assert.ok(Math.hypot(p.app.stage.cam.position.x - e.x[me], p.app.stage.cam.position.z - e.z[me]) < 0.6); assert.equal(p.app.stage.cast[me].g.visible, false); key(p, 'keydown', 'ArrowDown'); key(p, 'keyup', 'ArrowDown'); const b = e.a[me]; await p.until(() => Math.cos(e.a[me] - b) < -0.95, 4000, '뒤로 돌기'); }
  else { await p.until(() => e.z[me] < 7.6, 6000, '위로'); key(p, 'keyup', 'ArrowUp'); assert.equal(p.app.stage.view.night, true); }
  e.t = Math.max(e.t, e.hideSteps); e.x[0] = e.x[me] + 3; e.z[0] = e.z[me]; e.a[0] = 0; const n = S.ctx.played; await p.until(() => S.near > 0.2 && S.ctx.played > n + 2, 6000, '심장과 발소리'); assert.equal(p.$('heart').hidden, false);
  click(p, 'mute'); assert.equal(p.w.localStorage.getItem('ai-sullae-mute'), '1'); assert.equal(S.out.gain.value, 0); if (webgl) { p.$('over').checked = true; p.$('over').dispatchEvent(new p.w.Event('change')); assert.equal(p.app.stage.nightMode, 'over'); await p.wait(200); }
  e.x[0] = e.x[me] + 0.35; e.z[0] = e.z[me]; await p.until(() => !p.$('result').hidden, 6000, '결과'); assert.ok(JSON.parse(p.w.localStorage.getItem('ai-sullae-best-v1'))['h|693|night'] || Object.keys(JSON.parse(p.w.localStorage.getItem('ai-sullae-best-v1')))[0].endsWith('night')); click(p, 'quit'); assert.equal(p.$('stage').classList.contains('night'), false); assert.equal(S.ctx.state, 'suspended'); if (webgl) assert.equal(p.app.stage.cam.fov, 36);
  await p.wait(200); assert.deepEqual(p.errors, []); p.close();
});
test('소리 놀이: 살금살금은 느리고 조용하고, 뛰면 들린다. 메뉴 탭도 된다', async () => {
  const p = open(); await p.wait(150); click(p, 'tab-watch'); assert.equal(p.$('page-watch').hidden, false); assert.equal(p.$('page-play').hidden, true); click(p, 'g-sound'); assert.ok(p.app.env.hear); assert.equal(p.app.env.view, 4.5); await p.until(() => p.app.env.t > 2, 9000, '걸음');
  click(p, 'gen6'); click(p, 'head2'); assert.match(p.$('mGo').textContent, /살금살금/); assert.match(p.$('mWhy').textContent, /들린 발소리/);
  click(p, 'tab-play'); p.$('level').value = '0'; click(p, 'beRabbit'); assert.equal(p.$('sneak').hidden, false); const e = p.app.env, me = 2; const put = () => { e.x.set([5, 6, -9, 8, 8]); e.z.set([9.4, 8, 9.4, -8, -8]); e.a[me] = 0; };
  put(); key(p, 'keydown', 'ShiftLeft'); key(p, 'keydown', 'KeyD'); await p.wait(300); const t0 = e.t, x0 = e.x[me]; await p.until(() => e.t >= t0 + 8, 5000, '살금'); const slow = (e.x[me] - x0) / (e.t - t0); assert.equal(e.loud[me], 0); assert.equal(p.$('sneak').getAttribute('aria-pressed'), 'true'); key(p, 'keyup', 'ShiftLeft');
  await p.until(() => e.loud[me] === 1, 3000, '뛰면 소리'); put(); await p.wait(200); const t1 = e.t, x1 = e.x[me]; await p.until(() => e.t >= t1 + 6, 5000, '뛰기'); const fast = (e.x[me] - x1) / (e.t - t1); assert.ok(slow < fast * 0.85 && slow > fast * 0.6, slow + ' ' + fast); assert.ok(e.ear[(0 * 3 + 0) * 4 + 3] < 1 || Math.hypot(e.x[0] - e.x[me], e.z[0] - e.z[me]) > 12, '도깨비가 들음');
  key(p, 'keyup', 'KeyD'); click(p, 'quit'); click(p, 'fromZero'); assert.equal(p.$('page-train').hidden, false); await p.until(() => p.app.log.length >= 1, 30000, '첫 시험'); assert.deepEqual(p.errors, []); p.close();
});
test('속임수 놀이: 가짜를 놓고 연막을 치고, 도깨비가 가짜를 건드리면 멈춘다', async () => {
  const p = open(); await p.wait(150); click(p, 'g-trick'); assert.ok(p.app.env.trick); click(p, 'gen6'); click(p, 'head0'); assert.match(p.$('mKnow').textContent, /토끼 모습|아직 토끼를/); click(p, 'head3'); assert.match(p.$('mGo').textContent, /가짜 토끼 놓기/);
  p.$('level').value = '0'; click(p, 'beRabbit'); const e = p.app.env, me = 2; await p.until(() => !p.$('useFake').hidden, 2000, '단추'); e.fake[0] = 0; key(p, 'keydown', 'KeyQ'); await p.until(() => e.fake[0] === 1, 3000, '가짜'); await p.wait(200); assert.equal(p.$('useFake').disabled, true); click(p, 'useSmoke'); await p.until(() => e.ct[0] > 0, 3000, '연막');
  e.t = e.hideSteps; e.fx[0] = 9; e.fz[0] = 9; e.x.set([8.7, -9, -9, -9, -5]); e.z.set([9, -9, 9, 5, 9]); await p.until(() => e.fake[0] === 2, 3000, '펑'); assert.ok(e.stun[0] > 0); await p.wait(200); click(p, 'quit'); assert.equal(p.$('useFake').hidden, true); click(p, 'beGoblin'); await p.wait(300); assert.equal(p.app.overlay().secret, true); assert.equal(p.$('useFake').hidden, true); assert.deepEqual(p.errors, []); p.close();
});
test('버릇을 외우는 도깨비: 숨은 자리를 적고, 그곳부터 뒤지고, 지울 수 있다', async () => {
  const p = open(); await p.wait(120); p.$('level').value = '6'; p.$('habitOn').checked = true; p.$('habitOn').onchange(); assert.match(p.$('habitText').textContent, /두 판만/); const e = p.app.env, spot = [8.5, 8.5];
  for (let k = 0; k < 2; k++) { click(p, 'beRabbit'); assert.equal(p.app.play.hunt.spots.length, 0); e.t = e.hideSteps - 1; e.x[2] = spot[0]; e.z[2] = spot[1]; await p.until(() => p.app.play.trail.points.length > 0, 3000, '적기'); e.t = e.maxSteps - 1; await p.until(() => p.app.play.over, 3000, '끝'); click(p, 'leave'); }
  assert.match(p.$('habitList').textContent, /오른쪽 아래 구석: 최근 2판 중 2판/); assert.match(p.w.localStorage.getItem('ai-sullae-habit-v1'), /8\.5/);
  click(p, 'beRabbit'); assert.equal(p.app.play.hunt.spots.length, 1); e.t = e.hideSteps; e.x[2] = -9; e.z[2] = -9; e.x[0] = e.x[1] = 0; e.z[0] = 0; e.z[1] = 1; e.a[0] = e.a[1] = 0.8; e.memS[2] = 5; click(p, 'head0'); await p.until(() => p.app.play.hunt.hint, 3000, '짐작'); assert.equal(e.memS[0], 8.5); await p.until(() => /외워 둔 버릇/.test(p.$('mKnow').textContent), 3000, '머릿속');
  click(p, 'quit'); click(p, 'habitClear'); assert.equal(p.w.localStorage.getItem('ai-sullae-habit-v1'), null); assert.equal(p.$('habitList').textContent, ''); click(p, 'g-fort'); assert.equal(p.$('habitOn').closest('[data-game]').hidden, true); click(p, 'beRabbit'); assert.equal(p.app.play.hunt, null); assert.deepEqual(p.errors, []); p.close();
});
test('오늘의 마당: 날짜로 같은 마당, 기록과 자랑 글, 나오면 원래 마당', async () => {
  const p = open(); await p.wait(120); const D = p.HS.daily, d = D.today(), first = JSON.stringify(p.app.walls); assert.deepEqual(D.make(d).walls, p.app.day.walls); assert.equal(D.today(Date.UTC(2026, 11, 30, 14, 59)), '2026-12-30'); assert.equal(D.today(Date.UTC(2026, 11, 30, 15, 0)), '2026-12-31');
  click(p, 'g-sound'); click(p, 'dayRabbit'); assert.match(p.$('dayName').textContent, /마당|담장/); assert.equal(p.app.game.tag, ''); assert.deepEqual(p.app.walls, p.app.day.walls); const e = p.app.env, x0 = [...e.x]; await p.wait(300); click(p, 'quit'); assert.equal(JSON.stringify(p.app.walls), first); click(p, 'dayRabbit'); assert.deepEqual([...e.x], x0, '시작 자리가 같음');
  click(p, 'tab-train'); click(p, 'rule1'); assert.equal(p.app.play, null, '고치려 하면 먼저 나옴'); assert.equal(p.app.mode, 'look'); assert.equal(JSON.stringify(p.app.walls), first);
  click(p, 'dayRabbit'); e.t = e.maxSteps - 1; await p.until(() => p.app.play.over, 3000, '끝'); assert.equal(p.$('share').hidden, false); assert.match(p.$('dayBest').textContent, /끝까지 버텼어요/); click(p, 'share'); await p.wait(50); assert.match(p.$('shareText').value, /오늘의 마당, \d+월 \d+일/); assert.match(p.$('shareText').value, /■{10}/); assert.match(p.$('shareText').value, /#today$/); assert.equal(p.w.localStorage.getItem('ai-sullae-best-v1'), null); click(p, 'leave'); click(p, 'beRabbit'); assert.equal(p.app.play.day, null); assert.deepEqual(p.errors, []); p.close();
});
