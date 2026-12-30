// 뒤에서 쉬지 않고 연습하는 일꾼. 한 편(술래 또는 도망자)씩 맡습니다.
(function (root) {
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
        L = new HS.Learner(Object.assign({ side: m.side, seed: m.seed }, m.opt)); if (m.walls || m.rules) L.setWorld(m.walls, m.rules);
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
  // 웹 워커로 불렸을 때
  if (typeof root.importScripts === 'function' && typeof root.postMessage === 'function' && !root.document) {
    const run = HS.makeCoach(m => root.postMessage(m), (f, ms) => setTimeout(f, ms));
    root.onmessage = e => run(e.data);
  }
})(typeof globalThis !== 'undefined' ? globalThis : self);
