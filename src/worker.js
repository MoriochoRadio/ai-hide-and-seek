// 뒤에서 쉬지 않고 연습하는 일꾼. 한 편(술래 또는 도망자)씩 맡습니다.
HS_PART(function (root) {
  'use strict';
  const HS = root.HS;
  // post: 결과를 보내는 함수. 돌려주는 함수에 명령을 넣으면 됩니다.
  HS.makeCoach = function (post, later) {
    let L = null, on = false, busy = false, turbo = true;
    const tick = () => {
      busy = false; if (!on || !L) return;
      const t = Date.now(); L.collect(); const r = L.learn(), s = L.stats; L.clearStats();
      post({ type: 'step', side: L.o.side, iter: L.iter, games: L.games, samples: L.samples, stats: s, info: r, ms: Date.now() - t, pi: L.pi.get(), vf: L.iter % 10 === 0 ? L.vf.get() : null });
      go(turbo ? 0 : (Date.now() - t) * 3);
    };
    const go = ms => { if (!busy) { busy = true; later(tick, ms || 0); } };
    return m => {
      if (m.cmd === 'init') {
        L = new HS.Learner(Object.assign({ side: m.side, seed: m.seed }, m.opt)); if (m.walls || m.rules) L.setWorld(m.walls, m.rules); if (L.o.otherWalls) L.o.other = new HS.Yard(L.o.otherWalls);
        if (m.vary) L.vary = m.vary; if (m.brain) L.set(m.brain); if (m.opp) L.setOpponent(m.opp);
        post({ type: 'ready', side: m.side, kind: L.heap.kind, pi: L.pi.get(), vf: L.vf.get() });
      } else if (!L) return;
      else if (m.cmd === 'run') { on = m.on; turbo = m.turbo !== false; if (on) go(); }
      else if (m.cmd === 'opp') L.setOpponent(m.w, m.remember);
      else if (m.cmd === 'world') L.setWorld(m.walls, m.rules);
      else if (m.cmd === 'brain') { L.set(m.brain); L.pool = []; L.games = m.games || 0; L.iter = m.iter || 0; if (m.opp) L.setOpponent(m.opp); }
      else if (m.cmd === 'fresh') { L.fresh(m.seed); post({ type: 'ready', side: L.o.side, kind: L.heap.kind, pi: L.pi.get(), vf: L.vf.get() }); }
      else if (m.cmd === 'opt') Object.assign(L.o, m.opt);
    };
  };
  // 시험: 늘 똑같은 상대와 붙여서 실력을 잼. 상대가 같이 늘어도 헷갈리지 않습니다.
  HS.exam = m => {
    const o = { games: m.games || 48, walls: m.walls, rules: m.rules, seed: m.seed || 11 };
    return { hunt: HS.versus(m.s, m.refH, o), hide: HS.versus(m.refS, m.h, o) };
  };
  // 페이지가 이 파일들의 글자를 그대로 담은 blob으로 워커를 띄우면 여기로 들어옵니다.
  if (root.HS_IS_WORKER) {
    const run = HS.makeCoach(m => root.postMessage(m), (f, ms) => setTimeout(f, ms));
    root.onmessage = e => {
      const m = e.data;
      if (m.cmd === 'exam') root.postMessage(Object.assign({ type: 'exam', id: m.id }, HS.exam(m)));
      else run(m);
    };
  }
});
