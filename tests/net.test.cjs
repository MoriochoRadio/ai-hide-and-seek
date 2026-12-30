// 손으로 짠 역전파가 맞는지, wasm과 js가 같은 답을 내는지 확인
const test = require('node:test'), assert = require('node:assert'); const HS = require('../tools/load.cjs');
for (const js of [false, true]) test('기울기가 수치 미분과 같다 ' + (js ? 'js' : 'wasm'), () => {
  const h = new HS.Heap(4, js); assert.equal(h.kind, js ? 'js' : 'wasm');
  const r = HS.rng(3), I = 13, O = 10, n = 7, net = new HS.Net(h, I, O, r, 1, true), a = k => h.alloc(k * n);
  const x = a(I), h1 = a(64), h2 = a(64), o = a(12), d = a(12), d2 = a(64), d1 = a(64), F = h.F, T = [];
  for (let i = 0; i < n * I; i++) F[x + i] = r() < 0.2 ? 0 : r() * 2 - 1; for (let i = 0; i < n * 12; i++) T.push(r());
  const loss = () => { net.forward(x, h1, h2, o, n); let s = 0; for (let i = 0; i < n * 12; i++) if (i % 12 < O) s += (F[o + i] - T[i]) ** 2 / 2; return s; };
  loss(); for (let i = 0; i < n * 12; i++) F[d + i] = i % 12 < O ? F[o + i] - T[i] : 0;
  net.backward(x, h1, h2, d, d2, d1, n);
  let worst = 0;
  for (const base of ['w1', 'b1', 'w2', 'b2', 'w3', 'b3']) for (let q = 0; q < 12; q++) {
    const p = net[base] + (q * 5) % 40, g = F[net.g + p - net.p], v = F[p], e = 3e-3;
    if (base[1] === '3' && ((p - net[base]) % 12) >= O) continue;
    F[p] = v + e; const u = loss(); F[p] = v - e; const l = loss(); F[p] = v;
    worst = Math.max(worst, Math.abs((u - l) / 2 / e - g) / (Math.abs(g) + 0.3));
  }
  assert.ok(worst < 0.05, '오차 ' + worst);
});
test('wasm과 js 학습 결과가 거의 같다', () => {
  const mk = f => { const l = new HS.Learner({ side: 's', envs: 4, T: 60, mb: 128, seed: 4, forceJS: f }); l.collect(); l.learn(); return l.get().pi; };
  const a = mk(false), b = mk(true); let d = 0; for (let i = 0; i < a.length; i++) d = Math.max(d, Math.abs(a[i] - b[i])); assert.ok(d < 5e-3, '차이 ' + d);
});
test('뇌 저장과 복원', () => { const a = Float32Array.from([0, 1, -1, 0.333, 1e-5, -123.4, 3e-8]), b = HS.unpack(HS.pack(a)); for (let i = 0; i < a.length; i++) assert.ok(Math.abs(a[i] - b[i]) < Math.abs(a[i]) * 1e-3 + 1e-6); });
