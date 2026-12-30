// 머릿속 읽기: 신경망에 실제로 들어간 값과 나온 값을 사람 말로 옮깁니다.
(function (root) {
  'use strict';
  const HS = root.HS;
  const NAMES = ['뿔 둘 도깨비', '뿔 하나 도깨비', '파란 조끼 토끼', '하늘 조끼 토끼', '남색 조끼 토끼'];
  const MOVES = ['크게 왼쪽으로', '살짝 왼쪽으로', '곧장 앞으로', '살짝 오른쪽으로', '크게 오른쪽으로'];
  // 앞을 0으로, 오른쪽이 + 인 각도를 말로
  const way = a => { const d = Math.abs(a) * 180 / Math.PI, s = a > 0 ? '오른쪽' : '왼쪽'; return d < 22.5 ? '앞' : d < 67.5 ? '앞 ' + s : d < 112.5 ? s : d < 157.5 ? '뒤 ' + s : '뒤'; };

  HS.Mind = class {
    constructor(spec) { this.spec = spec || HS.SPECS.classic; this.heap = new HS.Heap(2); this.b = { s: new HS.Brain(this.heap, 's', 8, this.spec), h: new HS.Brain(this.heap, 'h', 8, this.spec) }; }
    set(side, w) { this.b[side].net.set(w); }
    // i번째 캐릭터가 지금 아는 것, 고르려는 것, 그 까닭
    read(env, i) {
      const side = i < HS.NS ? 's' : 'h', B = this.b[side], F = this.heap.F, I = B.I, L = HS.LAYOUT(side, this.spec), o = new Float32Array(I); env.observe(i, o, 0);
      const groups = [['벽까지 거리', L.rays], [side === 's' ? '토끼 위치' : '도깨비 위치', L.opp], ['친구 위치', L.mate]];
      if (L.stale) groups.push(['안 본 지 오래된 곳', L.stale]); groups.push(['내 위치와 남은 시간', L.self]); if (L.box) groups.push(['상자 위치', L.box]); if (L.ear) groups.push(['들린 발소리', L.ear]); if (L.trick) groups.push([side === 's' ? '나중에 본 토끼 모습과 연막' : '도구와 연막', L.trick]);
      F.set(o, B.x); groups.forEach((g, k) => { const c = o.slice(); c.fill(0, g[1][0], g[1][1]); if (side === 'h' && k === 1) c[L.self[1] - 1] = 0; F.set(c, B.x + (k + 1) * I); });
      B.run(groups.length + 1);
      const p = B.probs(0), sum = f => p.reduce((a, v, k) => a + (f(k) ? v : 0), 0), go = MOVES.map((_, m) => L.ear ? p[m * 3 + 1] + p[m * 3 + 2] : p[m * 2 + 1] + (L.box ? p[HS.ACTIONS + m * 2 + 1] : 0)), stop = sum(k => L.ear ? k % 3 === 0 : k >= HS.DECOY && L.trick ? side === 's' : k % 2 === 0);
      const extra = L.box ? [['상자 잡기', sum(k => k >= HS.ACTIONS)]] : L.trick ? (side === 'h' ? [['가짜 토끼 놓기', p[HS.DECOY]], ['연막 치기', p[HS.SMOKE]]] : []) : L.ear ? [['살금살금', sum(k => k % 3 === 1)], ['뛰기', sum(k => k % 3 === 2)]] : [];
      // 그 정보만 지우고 다시 물었을 때 선택이 얼마나 달라지나
      const why = groups.map((g, k) => { const q = B.probs(k + 1); let d = 0; for (let a = 0; a < p.length; a++) d += Math.abs(p[a] - q[a]); return { name: g[0], v: d / 2 }; }).sort((a, b) => b.v - a.v);
      const know = [], foe = side === 's' ? HS.NS : 0;
      const fig = L.trick && side === 's'; // 도깨비는 진짜인지 가짜인지 모른 채 모습만 봄
      if (fig) { let n = 0; for (let k = 0; k < 6; k++) { const a = k < 3 ? L.opp[0] + k * L.oppSize : L.trick[0] + (k - 3) * L.oppSize, moving = o[L.trick[0] + 3 * L.oppSize + k]; if (!o[a + 3]) continue; const d = way(Math.atan2(o[a + 2], o[a + 1])) + ' ' + Math.max(1, Math.round(o[a + 4] * HS.ARENA)) + '걸음', age = o[a + 5] * 8; know.push('토끼 모습 ' + ++n + ': ' + (age === 0 ? '보여요. ' + d + (moving === 1 ? ', 움직여요' : moving ? ', 방금 멈췄어요' : ', 가만히 있어요') : Math.max(1, Math.round(age)) + '초 전에 ' + d + '에 있었어요')); } if (!n) know.push('아직 토끼를 못 봤어요'); }
      else for (let k = 0; k < L.opps; k++) {
        const a = L.opp[0] + k * L.oppSize, name = NAMES[foe + k]; if (env.out[foe + k] && !env.rules.thaw) { know.push(name + ': 이미 잡았어요'); continue; }
        const dist = o[a + 4] * HS.ARENA, d = way(Math.atan2(o[a + 2], o[a + 1])) + ' ' + Math.max(1, Math.round(dist)) + '걸음', age = o[a + 5] * 8;
        if (o[a + 8]) know.push(name + ': 얼어 있어요. ' + d);
        else if (o[a] && !env.yard.sees(env.x[i], env.z[i], env.x[foe + k], env.z[foe + k])) know.push(name + ': 벽 너머 발소리가 들려요. ' + d);
        else if (o[a]) know.push(name + ': 보여요. ' + d);
        else if (age === 0) know.push(name + ': 친구가 보고 알려 줬어요. ' + d);
        else know.push(name + ': 안 보여요. ' + (age >= 8 ? '8초도 더 전에 ' : Math.max(1, Math.round(age)) + '초 전에 ') + d + '에 있었어요');
      }
      const wall = Math.pow(1 - o[0], 2) * HS.RAY_MAX; know.push(wall < 1.2 ? '바로 앞이 벽이에요' : '앞쪽 벽까지 ' + Math.round(wall) + '걸음');
      if (side === 'h' && o[L.self[1] - 1]) know.push('도깨비에게 들켰어요');
      if (L.ear) for (let k = 0; k < L.opps; k++) { const a = L.ear[0] + k * L.earSize; if (o[a + 3] > 0) { const age = (1 - o[a + 3]) * 4; know.push('발소리: ' + way(Math.atan2(o[a + 2], o[a + 1])) + (age < 0.3 ? '에서 들려요' : '에서 ' + Math.max(1, Math.round(age)) + '초 전에 들렸어요')); } }
      if (L.box) for (let k = 0; k < HS.NB; k++) {
        const a = L.box[0] + k * L.boxSize, dist = 2 / Math.max(1e-6, o[a + 2]) - 1, held = o[a + 3], mate = o[a + 4], foeOn = o[a + 5];
        know.push('상자 ' + (k + 1) + ': ' + (held ? '내가 잡고 있어요' : way(Math.atan2(o[a + 1], o[a])) + ' ' + Math.max(1, Math.round(dist)) + '걸음') + (mate ? ', 친구가 잡고 있어요' : '') + (foeOn ? ', 상대가 잡고 있어요' : '') + (o[a + 6] ? ', 받쳐 놓았어요' : ''));
      }
      const all = go.concat(stop); let top = 0; all.forEach((v, k) => { if (v > all[top]) top = k; });
      return { i, side, know, go, stop, extra, why, top, sure: all[top], say: top < 5 ? MOVES[top] + ' 가려고 해요' : '멈춰 있으려고 해요', idle: env.out[i] ? 'out' : side === 's' && env.hiding ? 'count' : '' };
    }
  };
  Object.assign(HS, { NAMES, MOVES, way });
})(typeof globalThis !== 'undefined' ? globalThis : self);
