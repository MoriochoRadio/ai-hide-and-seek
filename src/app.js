// 화면과 버튼을 잇는 곳
(function (root) {
  'use strict';
  const HS = root.HS, doc = root.document, $ = id => doc.getElementById(id), GAMES = {
    classic: { key: 'ai-sullae-v1', tag: '', spec: HS.SPECS.classic, walls: HS.DEFAULT_WALLS, rules: HS.DEFAULT_RULES, brains: HS.BRAINS, ref: HS.BRAIN_REF, mid: HS.BRAIN_MID, hard: ['아주 쉬움', '쉬움', '보통', '보통', '어려움', '어려움', '아주 어려움'] },
    fort: Object.assign({ key: 'ai-sullae-fort-v1', tag: 'fort|', name: '요새 놀이', spec: HS.SPECS.fort, walls: HS.FORT.walls, rules: HS.FORT_RULES, opt: HS.FORT_OPT, first: '4',
      hard: ['아무것도 모르는 AI', '쫓고 도망만 가는 AI', '쫓고 도망만 가는 AI', '문을 막기 시작한 AI', '문을 곧잘 막는 AI', '문을 곧잘 막는 AI', '문을 가장 잘 막는 AI'],
      tour: ['토끼가 상자를 건드리긴 해도 문을 막을 줄은 아직 몰라요.', '토끼는 상자로 문을 막고 안에서 받쳐요. 도깨비는 같이 밀어서 열려고 해요.'] }, HS.FORT_SET),
    sound: Object.assign({ key: 'ai-sullae-sound-v1', tag: 'sound|', name: '소리 놀이', spec: HS.SPECS.sound, walls: HS.DEFAULT_WALLS, rules: HS.SOUND_RULES, opt: HS.SOUND_OPT, hard: ['아주 쉬움', '쉬움', '보통', '보통', '어려움', '어려움', '아주 어려움'],
      tour: ['소리를 듣고 쫓고 피하는 법을 막 배우기 시작했어요.', '도깨비는 발소리를 따라오고, 토끼는 안 들켰을 때 살금살금 걷다가 들키면 뛰어요. 하얀 물결이 발소리예요.'] }, HS.SOUND_SET),
    trick: Object.assign({ key: 'ai-sullae-trick-v1', tag: 'trick|', name: '속임수 놀이', spec: HS.SPECS.trick, walls: HS.DEFAULT_WALLS, rules: HS.TRICK_RULES, opt: HS.TRICK_OPT, hard: ['아무것도 모르는 AI', '가짜에 거의 다 속는 AI', '가짜에 자주 속는 AI', '가짜에 자주 속는 AI', '가짜에 가끔 안 속는 AI', '가짜를 절반쯤 알아보는 AI', '가짜를 가장 잘 알아보는 AI'],
      tour: ['도깨비가 가짜 토끼에도 거의 다 속아요. 노란 고리가 가짜예요.', '도깨비는 안 움직이는 토끼를 의심하고, 토끼는 들킨 순간에 연막을 쳐요.'] }, HS.TRICK_SET)
  };
  const num = n => Math.round(n).toLocaleString('ko-KR'), pct = v => Math.round(v * 100) + '%';
  const round = n => n < 1000 ? Math.round(n / 10) * 10 : n < 10000 ? Math.round(n / 100) * 100 : Math.round(n / 1000) * 1000;
  const unpackAll = list => list.map(b => ({ name: b.name, games: b.games, hunt: b.hunt, hide: b.hide, fort: b.fort, sound: b.sound, trick: b.trick, s: HS.unpack(b.s), h: HS.unpack(b.h), sv: HS.unpack(b.sv), hv: HS.unpack(b.hv) }));
  let G = GAMES.classic, GENS = G.gens = unpackAll(G.brains), REF = G.ref, TOP = GENS.length - 1; // 지금 고른 놀이

  // 규칙 묶음. 적지 않은 값은 기본 규칙 그대로
  const PRESETS = [
    ['기본 규칙', '잡으면 가점, 들키거나 잡히면 감점', {}],
    ['겁쟁이 토끼', '들키는 순간 큰 감점', { hSeen: 4 }],
    ['꼭 붙어 다니기', '토끼끼리 가까울수록 가점', { hGroup: 1.5, hSeen: 0.5 }],
    ['구경꾼 도깨비', '잡으면 감점, 보고만 있으면 가점', { sCatch: -1, sSee: 4 }],
    ['얼음땡', '잡혀도 친구가 건드리면 풀려나요', { thaw: 1 }],
    ['번개 도깨비', '도깨비가 토끼보다 빨라요', { seekerSpeed: 1.2 }]
  ];
  const SLIDERS = [
    ['hSeen', '토끼: 들키면 감점', 0, 5, 0.5], ['hCaught', '토끼: 잡히면 감점', 0, 3, 0.5], ['hGroup', '토끼: 흩어지기(-) 뭉치기(+) 가점', -2, 2, 0.5], ['hIdle', '토끼: 가만히 있으면 감점', 0, 2, 0.5],
    ['sCatch', '도깨비: 잡으면 가점(-는 감점)', -2, 3, 0.5], ['sSee', '도깨비: 보고 있으면 가점', 0, 5, 0.5], ['seekerSpeed', '도깨비 빠르기(토끼 = 1)', 0.7, 1.4, 0.02], ['hideTime', '숨는 시간(초)', 2, 10, 1],
    ['hearD', '발소리가 들리는 거리', 2, 16, 1, 'sound'], ['sneak', '살금살금 빠르기(뛰기 = 1)', 0.3, 1, 0.05, 'sound'], ['view', '어둠 속에서 보이는 거리', 2.5, 9, 0.5, 'sound'],
    ['sFake', '도깨비: 가짜에 속으면 감점', 0, 3, 0.5, 'trick'], ['stun', '속은 도깨비가 멈추는 시간(8 = 1초)', 1, 40, 1, 'trick']
  ];

  // ---------- 상태 ----------
  let walls = G.walls.map(w => w.slice()); const rules = Object.assign({}, G.rules);
  let mode = 'look', gs = TOP, gh = TOP, live = null, log = [], marks = [], paused = false, speed = 1, tour = null, rate = [], bump = null, sel = -1, savedAt = 0, play = null; const mind = { i: -1, n: 0, data: null, box: new HS.Mind(G.spec) };
  let heap = new HS.Heap(2), B = { s: new HS.Brain(heap, 's', HS.NS), h: new HS.Brain(heap, 'h', HS.NH) }; const rand = HS.rng((Date.now() % 1e9) | 0), act = new Int32Array(HS.NA);
  let env = new HS.Env(new HS.Yard(walls), rules, (Date.now() % 1e9) | 0);
  const prev = {}, snap = () => { for (const k of ['x', 'z', 'a', 'bx', 'bz']) prev[k] = env[k].slice(); }; snap();
  const load = (side, w) => { B[side].net.set(w); mind.box.set(side, w); };
  load('s', GENS[gs].s); load('h', GENS[gh].h);

  // ---------- 화면 ----------
  let stage = null;
  const can3D = () => { const c = doc.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); };
  try { if (!can3D()) throw new Error('WebGL 없음'); stage = HS.makeStage($('view'), HS.STAGE_OPT); } catch (e) {
    $('fail').hidden = false;
    try { stage = HS.makeFlat($('view')); $('fail').textContent = '이 브라우저가 3D(WebGL)를 켜지 못해서 위에서 본 평면으로 보여 드려요.'; }
    catch (e2) { $('fail').textContent = '이 브라우저에서는 그림을 켤 수 없어요. 크롬이나 엣지 최신판에서 열어 주세요.'; }
  }
  if (stage) stage.setWalls(walls);
  const canvas = $('view');
  function fit() { const r = $('stage').getBoundingClientRect(); if (stage && r.width) stage.resize(r.width, r.height, root.devicePixelRatio); drawChart(); }
  const dark = () => { const t = doc.documentElement.dataset.theme; return t ? t === 'dark' : !!(root.matchMedia && root.matchMedia('(prefers-color-scheme: dark)').matches); };
  const paint = () => { if (stage) stage.theme(dark() ? 'dark' : 'light'); };
  paint(); new root.MutationObserver(paint).observe(doc.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
  if (root.matchMedia) { const q = root.matchMedia('(prefers-color-scheme: dark)'); if (q.addEventListener) q.addEventListener('change', paint); }

  let toastT = 0; const toast = t => { $('toast').textContent = t; $('toast').hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { $('toast').hidden = true; }, 3600); };
  let sayT = 0; const say = (t, s) => { $('say').textContent = t; sayT = s || 3; };

  // ---------- 판 진행 ----------
  let endWait = 0;
  function newRound() { env.reset(); snap(); endWait = 0; tower(); say('도깨비가 눈을 감고 ' + rules.hideTime + '초를 세요.', 4); }
  function think() {
    const F = heap.F; if (play && play.hunt) play.hunt.step(env);
    for (let q = 0; q < HS.NS; q++) env.observe(q, F, B.s.x + q * B.s.I); for (let q = 0; q < HS.NH; q++) env.observe(HS.NS + q, F, B.h.x + q * B.h.I);
    B.s.run(HS.NS); B.h.run(HS.NH);
    const dice = play && play.day ? play.dice : rand; for (let q = 0; q < HS.NS; q++) act[q] = B.s.pick(q, dice); for (let q = 0; q < HS.NH; q++) act[HS.NS + q] = B.h.pick(q, dice);
    if (play) act[play.me] = (play.night && !stage.flat ? HS.drive(pad, env.a[play.me]) : HS.steer(env.a[play.me], pad.want(stage ? stage.view.az : 0))) + (env.nb && pad.grab ? HS.ACTIONS : 0); if (play && env.trick && pad.tool) { act[play.me] = pad.tool; pad.tool = 0; } if (play && env.hear) { const b = act[play.me]; act[play.me] = (b >> 1) * 3 + (b % 2 ? (pad.sneak ? 1 : 2) : 0); }
  }
  function stepOnce() {
    snap();
    if (env.done) { if (play) return; endWait -= HS.DT; if (endWait <= 0) { if (tour) tourNext(); else newRound(); } return; }
    const was = env.hiding; think(); env.step(act); if (stage) stage.onStep(env); if (env.hear && stage) rings();
    if (was && !env.hiding) say('다 셌어요. 도깨비가 찾으러 나서요.');
    for (const e of env.events) {
      const left = HS.NH - env.out.reduce((a, b) => a + b, 0);
      if (e.type === 'fake' || e.type === 'smoke') continue; if (e.type === 'pop') { say(play && play.side === 's' && e.s === play.me ? '가짜였어요! 3초 동안 못 움직여요.' : '펑! 도깨비가 가짜 토끼에 속았어요.'); continue; }
      if (e.type === 'catch') say(left ? '잡았어요. 토끼가 ' + left + '마리 남았어요.' : '마지막 토끼까지 잡혔어요.');
      else say('땡! 친구가 얼어 있던 토끼를 풀어 줬어요.');
    }
    if (env.done) { endWait = 2.4; const sec = Math.round((env.t - env.hideSteps) * HS.DT); say(env.win === 's' ? '도깨비 승리. ' + sec + '초 만에 다 잡았어요.' : '토끼 승리. ' + env.st.left + '마리가 끝까지 버텼어요.', 4); }
    if (env.nb && env.t % 4 === 0) tower(); if (play) playStep();
    if (mind.i >= 0 && ++mind.n % 2 === 0) showMind();
    if (tour && env.t >= tour.stop && !env.done) tourNext();
  }
  let last = 0, acc = 0, clock = 0;
  function frame(now) {
    root.requestAnimationFrame(frame);
    const dt = Math.min(0.1, Math.max(0, (now - last) / 1000)); last = now;
    if (!paused) {
      acc += dt * speed; clock += dt; if (sayT > 0) { sayT -= dt; if (sayT <= 0) $('say').textContent = ''; }
      let n = 0; while (acc >= HS.DT && n++ < 8) { acc -= HS.DT; stepOnce(); } if (n >= 8) acc = 0;
    }
    if (stage) stage.draw(env, prev, Math.min(1, acc / HS.DT), paused ? 0.001 : dt * Math.min(speed, 2), clock, overlay());
    if (play && play.night && !paused) sound.tick(env, play.me, dt); heart();
    hud();
  }
  // 소리 놀이: 들린 발소리를 물결로. 뛰는 중에는 내 편 소리와 내가 들은 소리만
  function rings() {
    if (env.t % 3) return; const me = play && !play.over && (play.fog || play.night) ? play.me : -1;
    for (let i = 0; i < HS.NA; i++) { if (!env.loud[i]) continue; if (me < 0 || (i < HS.NS) === (me < HS.NS)) { if (i !== me || !play.night) stage.ring(env.x[i], env.z[i], 1); continue; } const e = (me * HS.NH + i - (i < HS.NS ? 0 : HS.NS)) * 4; if (env.ear[e + 3] === 0) stage.ring(env.ear[e], env.ear[e + 1], 2); }
  }
  // 요새 놀이: 도깨비가 걸어서 닿을 수 없는 토끼 수
  function tower() { const n = env.nb && !env.done ? env.safeCount() : 0; $('tower').hidden = !n; if (n) $('tower').textContent = '문이 막혔어요. 안전한 토끼 ' + n + '마리'; }
  let hudKey = '';
  function hud() {
    const t = env.hiding ? (env.hideSteps - env.t) * HS.DT : (env.maxSteps - env.t) * HS.DT, key = Math.ceil(t) + '|' + env.hiding + env.done + env.out.join('');
    if (key === hudKey) return; hudKey = key;
    $('clock').textContent = Math.max(0, Math.ceil(t)) + '초'; $('phase').textContent = env.done ? (env.win === 's' ? '도깨비 승' : '토끼 승') : env.hiding ? '숨는 중' : '찾는 중';
    [...$('lives').children].forEach((e, i) => { e.className = env.out[i] ? 'out' : ''; });
    $('lives').setAttribute('aria-label', '남은 토끼 ' + (HS.NH - env.out.reduce((a, b) => a + b, 0)) + '마리');
  }
  function who() {
    if (play && play.day) { $('who').textContent = '오늘의 마당, ' + HS.daily.say(play.day.date) + '. 나는 ' + HS.NAMES[play.me]; return; }
    if (play) { $('who').textContent = '나는 ' + HS.NAMES[play.me] + ', 나머지는 ' + (mode === 'train' ? '지금 배우는 AI' : label(gs) + (gs ? ' AI' : ' AI')); return; }
    if (mode === 'train') $('who').textContent = (gym.running ? '지금 배우는 중' : '연습을 멈췄어요') + ', ' + num(live.gs + live.gh) + '판째 AI';
    else $('who').textContent = gs === gh ? '미리 훈련해 둔 AI, ' + label(gs) : '미리 훈련해 둔 AI. 도깨비 ' + label(gs) + ', 토끼 ' + label(gh);
  }
  const label = i => GENS[i].games >= 5 ? '약 ' + num(round(GENS[i].games)) + '판째' : '갓 태어남';

  // ---------- 성장 단계 보기 ----------
  function drawGens() {
  const bar = (c, v) => '<span class="bar ' + c + '"><i style="width:' + Math.max(1, v * 78) + '%"></i>' + pct(v) + '</span>';
  $('gens').innerHTML = GENS.map((g, i) => '<button type="button" class="gen" id="gen' + i + '" data-i="' + i + '"><b>' + (g.games >= 5 ? num(round(g.games)) + '판' : '0판') + '</b><span class="bars">' + bar('s', g.hunt.caught) + bar('h', g.hide.surv / 30) + (g.fort ? bar('f', g.fort.safe0) : g.sound ? bar('f', g.sound.sneak) : g.trick ? bar('f', g.trick.fooled) : '') + '</span></button>').join('');
  for (const id of ['genS', 'genH']) $(id).innerHTML = GENS.map((g, i) => '<option value="' + i + '">' + label(i) + '</option>').join('');
  }
  drawGens();
  function showGens() {
    GENS.forEach((g, i) => $('gen' + i).setAttribute('aria-pressed', String(mode === 'look' && gs === i && gh === i)));
    $('genS').value = gs; $('genH').value = gh; who();
  }
  function setGen(a, b) { endPlay(); toLook(); gs = a; gh = b; load('s', GENS[a].s); load('h', GENS[b].h); showGens(); newRound(); }
  $('gens').onclick = e => { const b = e.target.closest('button'); if (b) { endTour(); setGen(+b.dataset.i, +b.dataset.i); } };
  $('genS').onchange = () => { endTour(); setGen(+$('genS').value, gh); }; $('genH').onchange = () => { endTour(); setGen(gs, +$('genH').value); };

  // 처음 열었을 때: 갓 태어난 AI에서 다 배운 AI까지 차례로
  const TOUR = [[0, 13], [0, 17], [0, 99]];
  const tourText = i => i === 0 ? '갓 태어난 AI예요. 아무것도 몰라서 제자리를 돌고 벽에 박아요.' : G.tour ? label(TOUR[i][0]) + ' AI예요. ' + G.tour[i - 1] : i === 2 ? label(TOP) + ' AI예요. 도깨비 둘이 같이 몰아붙이고, 토끼는 담장 곁에 숨었다가 들키면 빠져나가요.' : label(TOUR[1][0]) + ' AI예요. 보이는 토끼는 쫓아가지만, 토끼는 아직 서툴러요.';
  function tourGo(i) {
    TOUR[1][0] = G.mid; TOUR[2][0] = TOP; const [g, sec] = TOUR[i]; tour = { i, stop: Math.round(sec / HS.DT) }; gs = gh = g; load('s', GENS[g].s); load('h', GENS[g].h); showGens(); newRound(); $('say').textContent = '';
    $('tour').hidden = false; $('tourText').textContent = tourText(i);
  }
  function tourNext() { if (tour && tour.i < TOUR.length - 1) tourGo(tour.i + 1); else { endTour(); newRound(); } }
  function endTour() { tour = null; $('tour').hidden = true; }
  $('tourSkip').onclick = () => { endTour(); setGen(TOP, TOP); };

  // ---------- 직접 키우기 ----------
  const gym = new HS.Gym({
    ready(m, plain) { if (plain) $('trainNote').textContent = '이 브라우저에서는 뒤에서 따로 계산하지 못해서 천천히 배워요.'; },
    brain(side, m) {
      if (mode !== 'train') return;
      live[side] = m.pi; if (m.vf) live[side + 'v'] = m.vf; live['g' + side] = gym.now['g' + side]; load(side, m.pi);
      const now = root.performance.now(); rate.push([now, m.stats.games]); while (rate.length && now - rate[0][0] > 4000) rate.shift();
      if (side === 'h') bump = bump === null ? m.stats.bumpH / Math.max(1, m.stats.actH) : bump * 0.9 + 0.1 * m.stats.bumpH / Math.max(1, m.stats.actH);
      if (now - (live.shown || 0) > 250) { live.shown = now; numbers(); }
      if (now - savedAt > 10000) { savedAt = now; save(); }
    },
    exam(m, at) {
      if (mode !== 'train') return;
      log.push({ x: at, s: m.hunt.caught, h: m.hide.surv / rules.roundTime }); if (log.length > 400) log = log.filter((p, i) => i % 2 === 0 || i > 390);
      drawChart(); table(); numbers();
    }
  });
  function numbers() {
    const span = rate.length > 1 ? (rate[rate.length - 1][0] - rate[0][0]) / 1000 : 0, r = span > 0.3 ? rate.slice(1).reduce((a, b) => a + b[1], 0) / span : 0;
    $('nGames').textContent = num(live.gs + live.gh); $('nRate').textContent = (gym.running ? num(r) : 0) + '판'; $('nBump').textContent = bump === null ? '재는 중' : (bump * 100).toFixed(1) + '%'; who();
  }
  function table() { const p = log.length > 8 ? log.filter((_, i) => i === 0 || i === log.length - 1 || i % Math.ceil(log.length / 7) === 0) : log; $('rows').innerHTML = p.map(q => '<tr><td>' + num(q.x) + '</td><td>' + pct(q.s) + '</td><td>' + pct(q.h) + '</td></tr>').join(''); }
  function train(start) {
    endTour(); endPlay(); mode = 'train'; live = start; live.shown = 0; log = []; marks = []; rate = []; bump = null; load('s', live.s); load('h', live.h);
    gym.start({ s: live.s, h: live.h, sv: live.sv, hv: live.hv, gs: live.gs, gh: live.gh, walls, rules, refS: GENS[REF].s, refH: GENS[REF].h, opt: G.opt, seed: 1 + ((Math.random() * 1e6) | 0) });
    tab('train'); panels(); numbers(); drawChart(); table(); newRound();
  }
  function current() {
    if (mode === 'train') return Object.assign({}, live);
    return { s: GENS[gs].s, sv: GENS[gs].sv, h: GENS[gh].h, hv: GENS[gh].hv, gs: GENS[gs].games / 2, gh: GENS[gh].games / 2 };
  }
  function toLook() { if (mode === 'look') return; save(); gym.stop(); mode = 'look'; panels(); }
  // 놀기, 구경하기, 키우기
  const TABS = ['play', 'watch', 'train'];
  function tab(id) { for (const k of TABS) { const on = k === id; $('page-' + k).hidden = !on; $('tab-' + k).setAttribute('aria-selected', String(on)); $('tab-' + k).tabIndex = on ? 0 : -1; } if (id === 'train') drawChart(); }
  for (const k of TABS) { $('tab-' + k).onclick = () => tab(k); $('tab-' + k).onkeydown = e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? 2 : 0; if (!d) return; const n = TABS[(TABS.indexOf(k) + d) % 3]; e.preventDefault(); tab(n); $('tab-' + n).focus(); }; }
  function panels() {
    const t = mode === 'train'; $('live').hidden = !t; $('hold').hidden = $('toLook').hidden = !t; $('fromNow').hidden = t; $('fromSave').hidden = t || !saved();
    levels(); $('hold').textContent = gym.running ? '연습 멈추기' : '연습 계속하기';
    $('liveNote').textContent = '늘 똑같은 상대(' + label(REF) + ')와 붙여서 잰 성적이에요. 점선은 규칙이나 담장이 바뀐 때예요.';
    $('growNote').textContent = '제가 미리 훈련해 둔 AI예요. 늘 똑같은 상대(' + label(REF) + ')와 붙여서 쟀어요. 눌러 보면 그때의 AI가 나와요.';
    showGens();
  }
  $('fromZero').onclick = () => {
    const h = new HS.Heap(2), r = HS.rng((Date.now() % 1e9) | 0), mk = (I, O, g) => new HS.Net(h, I, O, r, g).get();
    train({ s: mk(G.spec.s, G.spec.A, 0.01), sv: mk(G.spec.s, 1, 0.1), h: mk(G.spec.h, G.spec.A, 0.01), hv: mk(G.spec.h, 1, 0.1), gs: 0, gh: 0 }); toast('갓 태어난 AI로 시작했어요. 30초만 지켜보세요.');
  };
  $('fromNow').onclick = () => train(current());
  $('hold').onclick = () => { if (gym.running) { gym.pause(); save(); } else gym.resume(); rate = []; panels(); numbers(); };
  $('toLook').onclick = () => { setGen(TOP, TOP); tab('watch'); };

  // ---------- 저장 ----------
  function save() { if (!live || !live.sv || !live.hv) return; try { root.localStorage.setItem(G.key, JSON.stringify({ v: 1, s: HS.pack(live.s), h: HS.pack(live.h), sv: HS.pack(live.sv), hv: HS.pack(live.hv), gs: live.gs, gh: live.gh, walls, rules })); } catch (e) { /* 저장 못 해도 게임은 계속 */ } }
  function saved() { try { const d = JSON.parse(root.localStorage.getItem(G.key)); return d && d.v === 1 && d.s ? d : null; } catch (e) { return null; } }
  $('fromSave').onclick = () => {
    if (leaveDay()) return; const d = saved(); if (!d) return; const b = {}; for (const k of ['s', 'h', 'sv', 'hv']) b[k] = HS.unpack(d[k]);
    if (b.s.length !== GENS[0].s.length || b.h.length !== GENS[0].h.length) { toast('저장된 AI를 읽지 못했어요.'); return; }
    b.gs = d.gs; b.gh = d.gh; walls = d.walls; Object.assign(rules, G.rules, d.rules, fixedRules()); env.ground = new HS.Yard(walls); if (stage) stage.setWalls(walls); pick(-1); showRules(); train(b);
  };

  // ---------- 방해하기 ----------
  function changed(what) { // 바뀐 마당과 규칙으로 바로 다시 배우기 시작
    endTour(); bestLine(); walls = walls.map(w => w.slice());
    if (mode !== 'train') { train(current()); toast(what + '. 지금 AI가 여기서 다시 배우기 시작해요.'); }
    else { gym.setWorld(walls, Object.assign({}, rules)); if (!gym.running) gym.resume(); marks.push({ x: live.gs + live.gh, t: what }); panels(); drawChart(); toast(what + '. AI가 다시 적응하는 중이에요.'); }
  }
  // 오늘의 마당은 고칠 수 없음: 먼저 나옴
  function leaveDay() { if (!play || !play.day) return false; endPlay(); newRound(); showRules(); pick(-1); toast('오늘의 마당에서 나왔어요. 다시 한 번 눌러 주세요.'); return true; }
  function commit(next, what) {
    if (leaveDay()) return false;
    const y = new HS.Yard(next); if (y.openRatio < 0.3) { if (stage) { stage.setWalls(walls); stage.select(sel); } env.ground = new HS.Yard(walls); toast('길이 거의 막혀서 되돌렸어요.'); return false; }
    walls = next; env.ground = y; if (stage) { stage.setWalls(walls); stage.select(sel); } changed(what); if (env.nb) newRound(); return true;
  }
  function pick(i) { sel = i; if (stage) stage.select(i); $('wallbar').hidden = i < 0; }
  const keep = w => { w[0] = Math.max(-HS.HALF + w[2] / 2, Math.min(HS.HALF - w[2] / 2, w[0])); w[1] = Math.max(-HS.HALF + w[3] / 2, Math.min(HS.HALF - w[3] / 2, w[1])); return w; };
  $('wallTurn').onclick = () => { if (sel < 0) return; const n = walls.map(w => w.slice()), w = n[sel]; n[sel] = keep([w[0], w[1], w[3], w[2]]); commit(n, '담장을 돌렸어요'); };
  $('wallDel').onclick = () => { if (sel < 0) return; const n = walls.filter((_, i) => i !== sel); pick(-1); commit(n, '담장을 치웠어요'); };
  $('wallOk').onclick = () => pick(-1);
  $('wallAdd').onclick = () => { if (walls.length >= 16) { toast('담장은 16개까지 세울 수 있어요.'); return; } const y = new HS.Yard(walls), p = y.near[(rand() * y.near.length) | 0] || [0, 0]; const n = walls.concat([keep([Math.round(p[0] * 2) / 2, Math.round(p[1] * 2) / 2, 3, 0.8])]); pick(n.length - 1); if (!commit(n, '담장을 세웠어요')) pick(-1); };
  $('wallMix').onclick = () => { pick(-1); commit(HS.shuffleWalls(walls.length ? walls : G.walls, rand, 1).walls, '담장을 섞었어요'); };
  $('wallReset').onclick = () => { pick(-1); commit(G.walls.map(w => w.slice()), '담장을 처음대로 돌렸어요'); };

  $('presets').innerHTML = PRESETS.map((p, i) => '<button type="button" id="rule' + i + '" data-i="' + i + '"><b>' + p[0] + '</b><span>' + p[1] + '</span></button>').join('');
  $('sliders').innerHTML = SLIDERS.map(s => '<label class="sl"' + (s[5] ? ' data-game="' + s[5] + '"' : '') + ' for="r-' + s[0] + '">' + s[1] + '<output id="o-' + s[0] + '"></output><input type="range" id="r-' + s[0] + '" min="' + s[2] + '" max="' + s[3] + '" step="' + s[4] + '"></label>').join('');
  function showRules() {
    PRESETS.forEach((p, i) => { const want = Object.assign({}, G.rules, p[2]); $('rule' + i).setAttribute('aria-pressed', String(Object.keys(want).every(k => want[k] === rules[k]))); });
    SLIDERS.forEach(s => { if (rules[s[0]] === undefined) return; $('r-' + s[0]).value = rules[s[0]]; $('o-' + s[0]).textContent = rules[s[0]]; });
  }
  function setRules(r, what) { if (leaveDay()) return; const t = rules.hideTime; Object.assign(rules, r); showRules(); changed(what); if (t !== rules.hideTime) newRound(); }
  $('presets').onclick = e => { const b = e.target.closest('button'); if (!b) return; const p = PRESETS[+b.dataset.i]; setRules(Object.assign({}, G.rules, p[2]), '규칙: ' + p[0]); };
  SLIDERS.forEach(s => { const el = $('r-' + s[0]); el.oninput = () => { $('o-' + s[0]).textContent = el.value; }; el.onchange = () => setRules({ [s[0]]: +el.value }, s[1].split('(')[0].trim() + ' ' + el.value); });

  // ---------- 직접 뛰기 ----------
  let store = null; try { store = root.localStorage; } catch (e) { /* 저장소를 못 쓰는 곳 */ }
  $('habitOn').checked = !!(store && store.getItem('ai-sullae-habit-on')); const pad = new HS.Pad(), best = new HS.Records(store), habit = new HS.Habit(store), book = new HS.daily.Book(store), sec1 = v => (Math.round(v * 10) / 10).toFixed(1).replace('.0', '') + '초';
  const plain = () => JSON.stringify(walls) === JSON.stringify(G.walls) && Object.keys(G.rules).every(k => rules[k] === G.rules[k]);
  function levels() {
    const t = mode === 'train', keep = t && !levels.train ? 'live' : $('level').value; levels.train = t;
    $('level').innerHTML = (t ? '<option value="live">지금 배우는 AI</option>' : '') + GENS.map((g, i) => '<option value="' + i + '">' + G.hard[i] + ' (' + label(i) + ')</option>').join('');
    $('level').value = t && (keep === '' || keep === 'live') ? 'live' : keep === '' || keep === 'live' ? G.first || '1' : keep; bestLine();
  }
  // 버릇을 외우는 도깨비와 겨룬 토끼 기록은 따로
  const tagOf = side => G.tag + (side === 'h' && habitOn() ? 'habit|' : '');
  function bestLine() {
    drawHabit(); if (play && play.day) { $('best').textContent = '오늘의 마당 기록은 아래에 따로 남아요.'; return; } const v = $('level').value, fog = fogKey(); if (v === 'live') { $('best').textContent = '배우는 중인 AI는 계속 달라져서 기록을 남기지 않아요.'; return; } if (!plain()) { $('best').textContent = '기록은 처음 담장과 기본 규칙에서만 남아요.'; return; }
    best.tag = tagOf('h'); const h = best.get('h', GENS[v].games, fog); best.tag = tagOf('s'); const g = best.get('s', GENS[v].games, fog), out = [];
    if (h) out.push('토끼로 가장 오래 버틴 시간 ' + sec1(h.best) + ' (' + h.n + '판 중 ' + h.wins + '번 끝까지)');
    if (g) out.push('도깨비로 ' + (g.best === null ? '한 판에 가장 많이 잡은 수 ' + g.most + '마리' : '셋 다 잡은 가장 빠른 시간 ' + sec1(g.best)) + ' (' + g.n + '판 중 ' + g.wins + '번 성공)');
    $('best').textContent = out.length ? '내 기록: ' + out.join('. ') + '.' : '이 단계에는 아직 내 기록이 없어요.';
  }
  function join(side, day) {
    const v = day ? String(TOP) : $('level').value; endTour();
    if (v !== 'live') { if (mode === 'train' || gs !== +v || gh !== +v) setGen(+v, +v); } endPlay(); pick(-1); if (day) setYard(day.walls);
    const old = stage ? { az: stage.view.az, el: stage.view.el, dist: stage.view.dist, follow: stage.view.follow } : null;
    play = { side, me: side === 's' ? 0 : HS.NS, level: v, fog: !!day || $('fog').checked, night: !day && nightOn && !!stage, day: day || null, old, alive: 0, caught: 0, over: false, keepSpeed: speed };
    speed = 1; pad.clear(); if (paused) $('pause').click();
    if (stage) Object.assign(stage.view, { az: 0, el: 1.02, dist: 1, follow: play.me, play: true });
    $('speed').hidden = $('camera').hidden = true; $('quit').hidden = false; $('grab').hidden = !env.nb; $('sneak').hidden = !env.hear; grabbed(); $('result').hidden = true;
    if (play.night) sound.start(); $('mute').hidden = !play.night;
    if (canvas.focus) canvas.focus({ preventScroll: true }); if ($('stage').scrollIntoView) $('stage').scrollIntoView({ block: 'nearest' }); playRound();
  }
  function setYard(w) { walls = w.map(q => q.slice()); env.ground = new HS.Yard(walls); if (stage) stage.setWalls(walls); }
  function playRound() { if (play.day) { play.dice = HS.rng(play.day.seed + 1); env.rand = HS.rng(play.day.seed); } play.trail = !play.day && play.side === 'h' && habitOn() ? new HS.Trail() : null; play.hunt = play.trail ? new HS.Hunt(habit.spots(G.tag), play.me - HS.NS) : null; play.alive = 0; play.caught = 0; play.over = false; play.plain = plain(); $('result').hidden = true; pad.clear(); setTimeout(tools); lights(play.night ? ($('over').checked ? 'over' : 'eye') : ''); newRound(); who(); say(play.night && !stage.flat && play.side === 'h' ? '도깨비가 세는 동안 숨으세요. 왼쪽, 오른쪽으로 돌고 위로 가요.' : play.side === 'h' ? env.nb ? '도깨비가 세는 동안 상자로 문을 막아 보세요.' : '도깨비가 세는 동안 멀리 숨으세요.' : '눈을 감고 ' + rules.hideTime + '초를 세는 중이에요. 세고 나면 움직일 수 있어요.', rules.hideTime); }
  function endPlay() {
    if (!play) return; const o = play; play = null; pad.clear(); $('stick').hidden = $('result').hidden = $('quit').hidden = $('grab').hidden = $('sneak').hidden = $('useFake').hidden = $('useSmoke').hidden = true; $('speed').hidden = $('camera').hidden = false; speed = o.keepSpeed; lights(''); sound.stop(); $('mute').hidden = $('ear').hidden = true; if (o.day) { setYard(G.walls); bestLine(); }
    if (stage) Object.assign(stage.view, o.old, { play: false }); who();
  }
  function grabbed() { $('grab').setAttribute('aria-pressed', String(!!pad.grab)); $('sneak').setAttribute('aria-pressed', String(!!pad.sneak)); }
  $('sneak').onclick = () => { pad.sneak = !pad.sneak; grabbed(); };
  $('grab').onclick = () => { pad.grab = !pad.grab; grabbed(); };
  function tools() { const h = play ? play.me - HS.NS : 0, on = !!play && env.trick && play.side === 'h'; $('useFake').hidden = $('useSmoke').hidden = !on; if (on) { $('useFake').disabled = env.fake[h] > 0; $('useSmoke').disabled = env.ct[h] >= 0; } }
  $('useFake').onclick = () => { pad.tool = HS.DECOY; }; $('useSmoke').onclick = () => { pad.tool = HS.SMOKE; };
  function playStep() {
    tools(); if (play.trail && !play.over) play.trail.step(env, play.me - HS.NS);
    if (play.night) { hear(); const s = play.side === 'h' && !env.hiding && !env.out[play.me] && env.seen(play.me - HS.NS); if (s && !play.seen) say('도깨비한테 들켰어요!', 2); play.seen = s; } for (const e of env.events) if (e.type === 'catch' && play.side === 's' && e.s === play.me) play.caught++;
    const h = play.me - HS.NS, out = play.side === 'h' && env.out[play.me];
    if (play.side === 'h' && !env.hiding && !out && !env.done) play.alive += HS.DT;
    if (!play.over && (env.done || (out && !rules.thaw))) finish();
    else if (out && env.events.some(e => e.type === 'catch' && e.h === h)) say('얼었어요. 친구가 와서 건드려 주면 풀려나요.', 4);
  }
  function finish() {
    play.over = true; if (play.night) lights('end'); const s = play.side === 's', left = HS.NH - env.out.reduce((a, b) => a + b, 0), win = s ? left === 0 : !env.out[play.me], sec = s ? (env.t - env.hideSteps) * HS.DT : Math.min(rules.roundTime, win ? rules.roundTime : play.alive), team = HS.NH - left;
    best.tag = tagOf(play.side); const log = !play.day && play.level !== 'live' && play.plain && plain(), prevBest = log && best.get(play.side, GENS[play.level].games, play.night ? 2 : play.fog), had = prevBest ? prevBest.best : null, fresh = log && best.add(play.side, GENS[play.level].games, play.night ? 2 : play.fog, { win, sec, caught: team });
    $('resHead').textContent = s ? (win ? sec1(sec) + ' 만에 다 잡았어요' : left + '마리를 놓쳤어요') : win ? '끝까지 버텼어요' : sec1(sec) + ' 버텼어요';
    const t = []; if (s) t.push('내가 ' + play.caught + '마리, 친구가 ' + (team - play.caught) + '마리 잡았어요.'); else if (!win) t.push(rules.roundTime + '초를 버티면 이겨요.');
    if (fresh) t.push(had ? '새 기록이에요. 지난 기록은 ' + sec1(had) + '였어요.' : '첫 기록으로 남겼어요.'); else if (had) t.push('내 최고 기록은 ' + sec1(had) + '예요.');
    if (play.trail) { habit.add(G.tag, play.trail.points); if (play.hunt.tried.length) t.push('도깨비가 외워 둔 자리 ' + play.hunt.tried.length + '곳을 뒤지러 갔어요.'); drawHabit(); }
    if (play.day) { const D = play.day.date, was = book.get(D)[play.side], b4 = was && was.sec, f = book.add(D, play.side, { win, sec, caught: team }); t.push(f ? (b4 ? '오늘 내 최고 기록이에요. 전에는 ' + sec1(b4) + '였어요.' : '오늘 기록으로 남겼어요.') : '오늘 내 최고 기록은 ' + (book.get(D)[play.side].sec === null ? book.get(D)[play.side].got + '마리예요.' : sec1(book.get(D)[play.side].sec) + '예요.')); drawDay(); } $('share').hidden = !play.day;
    if (win && !play.day && play.level !== 'live' && +play.level < TOP) t.push('다음 단계 AI에도 도전해 보세요.'); $('resText').textContent = t.join(' '); $('result').hidden = false; pad.clear(); $('stick').hidden = true; bestLine();
  }
  // ---------- 내 버릇을 외우는 도깨비 ----------
  function yardMap(w, spots) {
    const r = v => Math.round(v * 100) / 100; return '<rect class="ground" x="-10" y="-10" width="20" height="20" rx="0.6"/>' + w.map(q => '<rect class="wall" x="' + r(q[0] - q[2] / 2) + '" y="' + r(q[1] - q[3] / 2) + '" width="' + r(q[2]) + '" height="' + r(q[3]) + '" rx="0.2"/>').join('') +
      (spots || []).map((s, i) => '<circle cx="' + s.x + '" cy="' + s.z + '" r="' + r(1 + 0.8 * s.n / s.of) + '"/><text x="' + s.x + '" y="' + r(s.z + 0.55) + '" text-anchor="middle">' + (i + 1) + '</text>').join('');
  }
  const canHabit = () => !env.nb && JSON.stringify(walls) === JSON.stringify(G.walls);
  function habitOn() { return $('habitOn').checked && canHabit(); }
  function drawHabit() {
    if (play && play.day) return; const on = $('habitOn').checked, n = habit.rounds(G.tag).length, L = habit.spots(G.tag); $('habit').hidden = !on; if (!on) return;
    $('habitMap').innerHTML = yardMap(G.walls, L); $('habitClear').hidden = !n; $('habitList').innerHTML = L.map(s => '<li>' + HS.zone(s.x, s.z) + ': 최근 ' + s.of + '판 중 ' + s.n + '판</li>').join('');
    $('habitText').textContent = !canHabit() ? '담장을 옮긴 마당에서는 쉬어요. 처음 담장으로 돌리면 다시 외워요.' : !n ? '아직 외운 것이 없어요. 토끼로 두 판만 뛰면 외우기 시작해요.' : !L.length ? n + '판을 봤어요. 아직 두 번 이상 숨은 곳이 없어요.' : '다음 판에 도깨비가 이 순서로 뒤져요.';
  }
  $('habitOn').onchange = () => { try { store.setItem('ai-sullae-habit-on', $('habitOn').checked ? '1' : ''); } catch (e) { /* 저장 못 해도 계속 */ } bestLine(); };
  $('habitClear').onclick = () => { habit.clear(); if (play && play.hunt) play.hunt = new HS.Hunt([], 0); drawHabit(); toast('도깨비가 외운 버릇을 지웠어요.'); };

  // ---------- 오늘의 마당 ----------
  let day = null;
  function drawDay() {
    const d = HS.daily.today(); if (!day || day.date !== d) day = HS.daily.make(d); const mine = book.get(d); $('dayName').textContent = HS.daily.say(d) + ', ' + day.style; $('dayMap').innerHTML = yardMap(day.walls);
    const t = []; if (mine.h) t.push('토끼로 ' + (mine.h.left ? '30초를 끝까지 버텼어요' : '가장 오래 ' + sec1(mine.h.sec) + ' 버텼어요')); if (mine.s) t.push('도깨비로 ' + (mine.s.sec === null ? '가장 많이 ' + mine.s.got + '마리 잡았어요' : '가장 빨리 ' + sec1(mine.s.sec) + ' 만에 다 잡았어요'));
    $('dayBest').textContent = t.length ? t.join('. ') + '.' : '오늘은 아직 안 뛰었어요.'; $('dayShare').hidden = !t.length;
  }
  function playDay(side) { drawDay(); if (G !== GAMES.classic) setGame('classic'); join(side, day); }
  function shareDay() {
    const y = play && play.day ? play.day : day, text = HS.daily.share(y, book.get(y.date), 'https://moriochoradio.github.io/ai-hide-and-seek/#today'), box = $('shareText'); box.value = text; $('shareBox').hidden = false;
    const ok = () => { $('shareNote').textContent = '복사했어요. 붙여 넣으면 돼요.'; toast('자랑 글을 복사했어요.'); }, no = () => { box.focus(); box.select(); let done = false; try { done = doc.execCommand('copy'); } catch (e) { /* 안 되는 브라우저 */ } if (done) ok(); else { $('shareNote').textContent = '자동으로 복사하지 못했어요. 아래 글을 길게 눌러 복사하세요.'; toast('놀기 칸의 글을 길게 눌러 복사하세요.'); } };
    const c = root.navigator && root.navigator.clipboard; if (c && c.writeText) c.writeText(text).then(ok, no); else no();
  }
  $('dayRabbit').onclick = () => playDay('h'); $('dayGoblin').onclick = () => playDay('s'); $('dayShare').onclick = $('share').onclick = shareDay;
  doc.addEventListener('visibilitychange', () => { if (!doc.hidden && !(play && play.day)) drawDay(); });

  // ---------- 밤 모드 ----------
  let nightOn = false; const sound = new HS.Sound(store), fogKey = () => nightOn ? 2 : $('fog').checked, calm = !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);
  function lights(m) { if (stage) stage.night(m); $('stage').classList.toggle('night', !!m); if (m === '' || m === 'end') { $('heart').hidden = true; $('ear').hidden = true; } }
  function setNight(on) { nightOn = on; $('day').setAttribute('aria-pressed', String(!on)); $('night').setAttribute('aria-pressed', String(on)); $('nightOpt').hidden = !on; $('fogRow').hidden = on; bestLine(); if (play && !play.day && play.night !== on) join(play.side); }
  function hear() {
    const steps = sound.step(env, play.me, stage.flat ? -Math.PI / 2 : env.a[play.me]) || []; if (!$('earText').checked || play.over) return;
    const h = steps.filter(q => q.at[2] < 8).sort((a, b) => a.at[2] - b.at[2])[0]; if (h) { play.earT = env.t; $('ear').hidden = false; $('ear').textContent = '발소리: ' + HS.way(Math.atan2(h.at[0], h.at[1])) + (h.at[2] < 3.5 ? ', 아주 가까워요' : ''); } else if (env.t - (play.earT || 0) > 10) $('ear').hidden = true;
  }
  function heart() { const h = $('heart'), n = play && play.night && !play.over && play.side === 'h' ? sound.near : 0; h.hidden = n <= 0; if (n > 0) { h.style.opacity = (0.35 + 0.65 * n).toFixed(2); h.style.transform = calm ? 'none' : 'scale(' + (1 + 0.28 * n * Math.exp(-6 * sound.phase)).toFixed(3) + ')'; } }
  $('day').onclick = () => setNight(false); $('night').onclick = () => setNight(true); $('over').checked = calm; $('over').onchange = () => { if (play && play.night && !play.over) lights($('over').checked ? 'over' : 'eye'); };
  const muteText = () => { $('mute').textContent = sound.muted ? '소리 켜기' : '소리 끄기'; $('mute').setAttribute('aria-pressed', String(sound.muted)); }; $('mute').onclick = () => { sound.mute(!sound.muted); muteText(); }; muteText();

  $('beRabbit').onclick = () => join('h'); $('beGoblin').onclick = () => join('s'); $('again').onclick = () => { if (play) playRound(); }; $('leave').onclick = $('quit').onclick = () => { endPlay(); newRound(); };
  $('level').onchange = bestLine; $('fog').onchange = () => { if (play && !play.day) play.fog = $('fog').checked; bestLine(); };
  const typing = e => { const t = e.target; return t && /^(INPUT|SELECT|TEXTAREA)$/.test(t.tagName || ''); };
  root.addEventListener('keydown', e => { if (!play || typing(e) || e.ctrlKey || e.metaKey || e.altKey) return; if (!$('result').hidden) return; if (env.nb && e.code === 'Space') { e.preventDefault(); if (!e.repeat) { pad.grab = true; grabbed(); } return; } if (env.hear && /^Shift/.test(e.code)) { if (!e.repeat) { pad.sneak = true; grabbed(); } return; } if (env.trick && play.side === 'h' && (e.code === 'KeyQ' || e.code === 'KeyE')) { pad.tool = e.code === 'KeyQ' ? HS.DECOY : HS.SMOKE; return; } if (pad.key(e.code, true)) e.preventDefault(); });
  root.addEventListener('keyup', e => { pad.key(e.code, false); if (play && env.hear && /^Shift/.test(e.code)) { pad.sneak = false; grabbed(); } if (play && env.nb && e.code === 'Space') { e.preventDefault(); pad.grab = false; grabbed(); } }); root.addEventListener('blur', () => pad.clear());

  // 화면에 얹는 표시: 나, 고른 머릿속, 숨길 상대, 마지막으로 본 자리
  const show = { me: -1, mind: null, hide: [false, false, false, false, false], ghosts: [null, null, null, null, null, null], hideF: [false, false, false], secret: false };
  function overlay() {
    show.me = play ? play.me : -1; show.mind = mind.i >= 0 ? mind.data : null; show.hide.fill(false); show.ghosts.fill(null); show.hideF.fill(false); show.secret = !!(play && play.side === 's' && !env.done);
    const eyes = play && play.night && stage && !stage.flat && stage.nightMode === 'eye', fog = play && !eyes && (play.fog || play.night) && !env.done && !env.out[play.me], who1 = fog ? play.me : mind.i; if (who1 < 0 || (eyes && who1 !== play.me && !env.done && mind.i < 0)) return show; if (eyes) return show;
    const s = who1 < HS.NS, off = s ? HS.NS : 0, n = s ? HS.NH : HS.NS, mem = s ? env.memS : env.memH;
    for (let k = 0; k < n; k++) { if (env.out[off + k] || mem[k * 3 + 2] === 0) continue; if (fog) show.hide[off + k] = true; if (!(s && env.hiding)) show.ghosts[k] = { x: mem[k * 3], z: mem[k * 3 + 1], age: mem[k * 3 + 2], s: !s }; }
    if (env.trick && s) for (let k = 0; k < HS.NH; k++) { if (env.fake[k] !== 1) continue; const a = env.memF[k * 3 + 2], kn = env.known[HS.NH + k]; if (fog && (a > 0 || !kn)) show.hideF[k] = true; if (kn && a > 0 && !env.hiding) show.ghosts[HS.NH + k] = { x: env.memF[k * 3], z: env.memF[k * 3 + 1], age: a, s: false }; }
    return show;
  }

  // ---------- 머릿속 보기 ----------
  $('heads').innerHTML = HS.NAMES.map((n, i) => '<button type="button" id="head' + i + '" data-i="' + i + '" aria-pressed="false">' + n + '</button>').join('');
  const row = (n, v, top) => '<div class="pr' + (top ? ' top' : '') + '"><span>' + n + '</span><span><i style="width:' + Math.round(v * 100) + '%"></i></span><b>' + pct(v) + '</b></div>';
  function look(i) {
    mind.i = i; mind.data = null; for (let k = 0; k < HS.NA; k++) $('head' + k).setAttribute('aria-pressed', String(k === i)); $('brain').hidden = i < 0; if (i >= 0) { showMind(); tab('watch'); }
  }
  function showMind() {
    const d = mind.data = mind.box.read(env, mind.i), mine = play && play.me === mind.i, stageName = mode === 'train' ? '지금 배우는 AI' : label(mind.i < HS.NS ? gs : gh) + ' AI';
    $('mWho').textContent = HS.NAMES[mind.i] + (mine ? ' (나). ' + stageName + '라면 이렇게 해요' : ', ' + stageName);
    const how = d.sure > 0.8 ? '거의 마음을 정했어요' : d.sure > 0.5 ? '이쪽으로 기울었어요' : '아직 여러 길을 저울질해요';
    $('mSay').textContent = d.idle === 'out' ? '잡혀서 쉬고 있어요.' : d.idle === 'count' ? '눈을 감고 세는 중이라 움직이지 않아요.' : d.say + '. 확신 ' + pct(d.sure) + ', ' + how + '.';
    if (play && play.hunt && play.hunt.hint && mind.i < HS.NS) d.know.unshift(HS.NAMES[play.me] + '의 자리는 본 게 아니라 외워 둔 버릇이에요. ' + HS.zone(play.hunt.hint.x, play.hunt.hint.z) + '를 의심해요');
    $('mKnow').innerHTML = d.idle === 'out' ? '' : d.know.map(t => '<li>' + t + '</li>').join('');
    const off = !!d.idle; $('mGo').innerHTML = HS.MOVES.map((n, k) => row(n, off ? 0 : d.go[k], !off && d.top === k)).join('') + row('멈춰 있기', off ? 0 : d.stop, !off && d.top === 5) + d.extra.map(q => row(q[0], off ? 0 : q[1], false)).join('');
    $('mWhy').innerHTML = d.why.map((w, k) => row(w.name, off ? 0 : w.v, !off && k === 0)).join('');
  }
  $('heads').onclick = e => { const b = e.target.closest('button'); if (b) look(+b.dataset.i === mind.i ? -1 : +b.dataset.i); };

  // ---------- 마우스와 손가락 ----------
  const ptr = new Map(); let drag = null, pinch = 0;
  const at = e => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', e => {
    if (!stage) return; const [x, y] = at(e); ptr.set(e.pointerId, [x, y]); try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* 괜찮음 */ }
    if (ptr.size === 2 && !play) { const p = [...ptr.values()]; pinch = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (drag && drag.wall >= 0) { stage.setWalls(walls); stage.select(sel); env.ground = new HS.Yard(walls); } drag = null; return; }
    if (ptr.size > 2) return;
    if (play) { if (e.pointerType === 'touch' || e.pointerType === 'pen') { if ($('result').hidden) { pad.stick = { x, y, dx: 0, dy: 0, id: e.pointerId }; stickAt(); } return; } drag = { wall: -1, x, y, far: 0, cast: -1 }; return; }
    const c = stage.pickCast(x, y, e.pointerType === 'touch' ? 38 : 28); if (c >= 0) { drag = { wall: -1, x, y, far: 0, cast: c }; return; }
    const w = stage.pickWall(x, y), g = stage.ground(x, y);
    if (w >= 0 && g) { pick(w); drag = { wall: w, dx: walls[w][0] - g[0], dz: walls[w][1] - g[1], next: null }; } else drag = { wall: -1, x, y, far: 0 };
  });
  canvas.addEventListener('pointermove', e => {
    if (!stage) return; const [x, y] = at(e);
    if (pad.stick && pad.stick.id === e.pointerId) { pad.stick.dx = x - pad.stick.x; pad.stick.dy = y - pad.stick.y; stickAt(); return; }
    if (!ptr.has(e.pointerId)) { const c = !play && stage.pickCast(x, y, 28) >= 0; canvas.classList.toggle('onwall', !play && !c && stage.pickWall(x, y) >= 0); canvas.classList.toggle('oncast', c); return; }
    ptr.set(e.pointerId, [x, y]);
    if (ptr.size === 2 && !play) { const p = [...ptr.values()], d = Math.hypot(p[0][0] - p[1][0], p[0][1] - p[1][1]); if (pinch > 0 && d > 0) zoom(pinch / d); pinch = d; return; }
    if (!drag) return;
    if (drag.wall >= 0) {
      const g = stage.ground(x, y); if (!g) return; const o = walls[drag.wall], w = keep([Math.round((g[0] + drag.dx) * 4) / 4, Math.round((g[1] + drag.dz) * 4) / 4, o[2], o[3]]);
      const was = drag.next || walls; if (was[drag.wall][0] === w[0] && was[drag.wall][1] === w[1]) return;
      drag.next = walls.map((q, i) => i === drag.wall ? w : q.slice()); stage.setWalls(drag.next); stage.select(sel); env.ground = new HS.Yard(drag.next);
    } else if (play && play.night && !stage.flat && !play.over) { pad.aim = (pad.aim === null ? env.a[play.me] : pad.aim) + (x - drag.x) * 0.008; drag.x = x; drag.y = y; }
    else { drag.far += Math.abs(x - drag.x) + Math.abs(y - drag.y); stage.view.az -= (x - drag.x) * 0.006; stage.view.el = Math.max(0.28, Math.min(1.5, stage.view.el + (y - drag.y) * 0.005)); drag.x = x; drag.y = y; }
  });
  const stickAt = () => { const t = pad.stick, el = $('stick'); el.hidden = !t; if (!t) return; el.style.left = t.x + 'px'; el.style.top = t.y + 'px'; const r = Math.hypot(t.dx, t.dy), k = r > 44 ? 44 / r : 1; el.firstElementChild.style.transform = 'translate(' + t.dx * k + 'px,' + t.dy * k + 'px)'; };
  const up = e => { ptr.delete(e.pointerId); if (pad.stick && pad.stick.id === e.pointerId) { pad.stick = null; stickAt(); return; } if (!drag) return; const d = drag; drag = null; if (d.wall >= 0) { if (d.next) commit(d.next, '담장을 옮겼어요'); } else if (d.far < 8) { if (d.cast >= 0) look(d.cast === mind.i ? -1 : d.cast); else { pick(-1); if (!play) look(-1); } } };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  const zoom = k => { stage.view.dist = Math.max(0.35, Math.min(1.6, stage.view.dist * k)); };
  canvas.addEventListener('wheel', e => { if (!stage) return; e.preventDefault(); zoom(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.002)); }, { passive: false });
  canvas.addEventListener('keydown', e => {
    if (!stage || (play && (HS.Pad.code(e.code) || (env.nb && e.code === 'Space' && $('result').hidden)))) return; const v = stage.view; let hit = true;
    if (e.key === 'ArrowLeft') v.az += 0.12; else if (e.key === 'ArrowRight') v.az -= 0.12; else if (e.key === 'ArrowUp') v.el = Math.min(1.5, v.el + 0.08); else if (e.key === 'ArrowDown') v.el = Math.max(0.28, v.el - 0.08);
    else if (e.key === '+' || e.key === '=') zoom(0.9); else if (e.key === '-') zoom(1.1); else if (e.key === ' ') { if (play && !$('result').hidden) $('again').click(); else $('pause').click(); } else if (e.code === 'KeyR') $('wallTurn').click(); else if (e.key === 'Delete') $('wallDel').click(); else if (e.key === 'Escape') pick(-1); else hit = false;
    if (hit) e.preventDefault();
  });

  $('pause').onclick = () => { paused = !paused; $('pause').textContent = paused ? '계속' : '멈춤'; $('pause').setAttribute('aria-pressed', String(paused)); };
  $('speed').onclick = () => { speed = speed === 1 ? 2 : speed === 2 ? 4 : 1; $('speed').textContent = speed + '배속'; };
  const CAMS = [[-1, '전체 보기'], [0, '도깨비 따라가기'], [HS.NS, '토끼 따라가기']]; let camI = 0;
  $('camera').onclick = () => { camI = (camI + 1) % CAMS.length; $('camera').textContent = CAMS[camI][1]; if (stage) { stage.view.follow = CAMS[camI][0]; stage.view.dist = 1; } };

  // ---------- 실력 그래프 ----------
  let geo = null;
  function drawChart() {
    const svg = $('chart'), W = svg.clientWidth || 320, H = 210, L = 38, R = 44, T0 = 12, Bt = 26; if ($('live').hidden) return;
    const x0 = log.length ? log[0].x : 0, x1 = Math.max(x0 + 100, log.length ? log[log.length - 1].x : 0), X = v => L + (v - x0) / (x1 - x0) * (W - L - R), Y = v => T0 + (1 - Math.min(1, v)) * (H - T0 - Bt);
    let s = ''; for (const v of [0, 0.5, 1]) s += '<line class="grid" x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" text-anchor="end">' + pct(v) + '</text>';
    s += '<text x="' + L + '" y="' + (H - 6) + '">' + num(x0) + '판</text><text x="' + (W - R) + '" y="' + (H - 6) + '" text-anchor="end">' + num(x1) + '판</text>';
    for (const m of marks) if (m.x >= x0) s += '<line class="mark" x1="' + X(m.x) + '" x2="' + X(m.x) + '" y1="' + T0 + '" y2="' + (H - Bt) + '"/>';
    if (log.length) {
      for (const k of ['h', 's']) s += '<path class="l' + k + '" d="' + log.map((p, i) => (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p[k]).toFixed(1)).join('') + '"/>';
      const e = log[log.length - 1]; let ys = Y(e.s), yh = Y(e.h); s += '<circle class="dh" cx="' + X(e.x) + '" cy="' + yh + '" r="5"/><circle class="ds" cx="' + X(e.x) + '" cy="' + ys + '" r="5"/>';
      if (Math.abs(ys - yh) < 16) { const mid = (ys + yh) / 2, up1 = ys <= yh ? -8 : 8; ys = mid + up1; yh = mid - up1; }
      s += '<text class="end" x="' + (X(e.x) + 9) + '" y="' + (ys + 4) + '">' + pct(e.s) + '</text><text class="end" x="' + (X(e.x) + 9) + '" y="' + (yh + 4) + '">' + pct(e.h) + '</text>';
    } else s += '<text x="' + W / 2 + '" y="' + H / 2 + '" text-anchor="middle">첫 시험을 치르는 중이에요</text>';
    svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H); svg.innerHTML = s; geo = { X, W };
  }
  $('plot').addEventListener('pointermove', e => {
    if (!log.length || !geo) return; const x = e.clientX - $('plot').getBoundingClientRect().left; let b = log[0]; for (const p of log) if (Math.abs(geo.X(p.x) - x) < Math.abs(geo.X(b.x) - x)) b = p;
    const near = marks.filter(m => Math.abs(geo.X(m.x) - x) < 8).pop(), t = $('tip'); t.hidden = false; t.textContent = num(b.x) + '판째: 잡은 비율 ' + pct(b.s) + ', 버틴 비율 ' + pct(b.h) + (near ? ' (' + near.t + ')' : ''); t.style.left = Math.max(0, Math.min(geo.W - t.offsetWidth, x - t.offsetWidth / 2)) + 'px';
  });
  $('plot').addEventListener('pointerleave', () => { $('tip').hidden = true; });

  // ---------- 놀이 고르기 ----------
  const fixedRules = () => G.rules.boxes ? { boxes: G.rules.boxes, den: G.rules.den } : {};
  function gameText() { let id = ''; for (const k in GAMES) { const on = G === GAMES[k]; if (on) id = k; $('g-' + k).setAttribute('aria-pressed', String(on)); } for (const e of doc.querySelectorAll('[data-game]')) e.hidden = !e.dataset.game.split(' ').includes(id); }
  function setGame(id) {
    if (G === GAMES[id]) return; endTour(); endPlay(); toLook(); pick(-1); G = GAMES[id]; GENS = G.gens || (G.gens = unpackAll(G.brains)); REF = G.ref; TOP = GENS.length - 1; gs = gh = TOP;
    for (const k in rules) delete rules[k]; Object.assign(rules, G.rules); walls = G.walls.map(w => w.slice());
    heap = new HS.Heap(2); B = { s: new HS.Brain(heap, 's', HS.NS, G.spec), h: new HS.Brain(heap, 'h', HS.NH, G.spec) }; mind.box = new HS.Mind(G.spec); mind.data = null; best.tag = G.tag;
    env = new HS.Env(new HS.Yard(walls), rules, (Date.now() % 1e9) | 0); if (stage) { stage.setWalls(walls); if (!stage.flat) Object.assign(stage.view, { az: id === 'fort' ? 3.6 : 0.62, el: 0.86 }); }
    gameText(); drawGens(); showRules(); $('level').value = ''; panels(); tourGo(0); if (mind.i >= 0) showMind();
  }
  for (const k in GAMES) $('g-' + k).onclick = () => setGame(k);

  // ---------- 시작 ----------
  showRules(); panels(); fit(); if (root.ResizeObserver) { const ro = new root.ResizeObserver(fit); ro.observe($('stage')); ro.observe($('panel')); } else root.addEventListener('resize', fit);
  root.addEventListener('pagehide', () => { if (mode === 'train') save(); });
  gameText(); const want = String(root.location && root.location.hash).slice(1); if (want !== 'classic' && Object.prototype.hasOwnProperty.call(GAMES, want)) setGame(want); else tourGo(0); drawDay(); if (want === 'today') { endTour(); tab('play'); if ($('daily').scrollIntoView) $('daily').scrollIntoView({ block: 'center' }); } root.requestAnimationFrame(t => { last = t; frame(t); });
  HS.app = { get mode() { return mode; }, get log() { return log; }, get walls() { return walls; }, rules, get env() { return env; }, get game() { return G; }, setGame, gym, stage, get live() { return live; }, get tour() { return tour; }, get marks() { return marks; }, get play() { return play; }, sound, setNight, pad, mind, best, habit, book, get day() { return day; }, overlay };
})(typeof globalThis !== 'undefined' ? globalThis : self);
