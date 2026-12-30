// 신경망과 학습(PPO). 외부 라이브러리 없이 직접 계산합니다.
HS_PART(function (root) {
  'use strict';
  const HS = root.HS = root.HS || {};
  const HIDDEN = 64;

  // WebAssembly를 못 쓰는 곳을 위한, kernel.c와 같은 계산
  function jsKernel(F) {
    return {
      fwd(pi, pw, pb, po, n, I, O, relu) {
        for (let s = 0; s < n; s++, pi += I, po += O) {
          for (let o = 0; o < O; o++) F[po + o] = F[pb + o];
          for (let i = 0, w = pw; i < I; i++, w += O) { const a = F[pi + i]; if (a !== 0) for (let o = 0; o < O; o++) F[po + o] += a * F[w + o]; }
          if (relu) for (let o = 0; o < O; o++) if (!(F[po + o] > 0)) F[po + o] = 0;
        }
      },
      bwd(pi, pd, pw, pg, pgb, pdi, n, I, O, relu) {
        for (let s = 0; s < n; s++, pi += I, pd += O) {
          for (let o = 0; o < O; o++) F[pgb + o] += F[pd + o];
          for (let i = 0, w = pw, g = pg; i < I; i++, w += O, g += O) {
            const a = F[pi + i];
            if (a === 0) { if (pdi) F[pdi + i] = 0; if (relu || !pdi) continue; }
            let acc = 0;
            for (let o = 0; o < O; o++) { const d = F[pd + o]; F[g + o] += a * d; acc += d * F[w + o]; }
            if (pdi) F[pdi + i] = acc;
          }
          if (pdi) pdi += I;
        }
      },
      adam(p, g, m, v, n, lr, scale, eps) {
        for (let i = 0; i < n; i++) {
          const G = F[g + i] * scale, M = F[m + i] = F[m + i] * 0.9 + G * 0.1, V = F[v + i] = F[v + i] * 0.999 + G * G * 0.001;
          F[p + i] -= lr * M / (Math.sqrt(V) + eps); F[g + i] = 0;
        }
      }
    };
  }

  // 계산용 메모리 한 덩어리. 포인터는 모두 Float32 번호입니다.
  class Heap {
    constructor(mb, forceJS) {
      const pages = Math.ceil((mb * 1048576 + 131072) / 65536);
      this.kind = 'js';
      if (!forceJS && root.HS_KERNEL && typeof WebAssembly !== 'undefined') {
        try {
          const bin = atob(root.HS_KERNEL), u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          const memory = new WebAssembly.Memory({ initial: pages });
          const ex = new WebAssembly.Instance(new WebAssembly.Module(u8), { env: { memory } }).exports;
          this.F = new Float32Array(memory.buffer);
          this.k = {
            fwd: (a, b, c, d, n, I, O, r) => ex.fwd(a * 4, b * 4, c * 4, d * 4, n, I, O, r),
            bwd: (a, b, c, d, e, f, n, I, O, r) => ex.bwd(a * 4, b * 4, c * 4, d * 4, e * 4, f * 4, n, I, O, r),
            adam: (a, b, c, d, n, l, s, e) => ex.adam(a * 4, b * 4, c * 4, d * 4, n, l, s, e)
          };
          this.kind = 'wasm';
        } catch (e) { this.F = null; }
      }
      if (!this.F) { this.F = new Float32Array(pages * 16384); this.k = jsKernel(this.F); }
      this.top = 32768;
    }
    alloc(n) { const p = this.top; this.top += Math.ceil(n / 4) * 4; if (this.top > this.F.length) throw new Error('heap full'); return p; }
    view(p, n) { return this.F.subarray(p, p + n); }
  }

  const pad = n => Math.ceil(n / 4) * 4;

  // 입력 -> 64 -> 64 -> 출력
  class Net {
    constructor(heap, I, O, rand, gain, train) {
      this.heap = heap; this.I = I; this.O = O; const H = HIDDEN, P = this.P = pad(O);
      this.size = I * H + H + H * H + H + H * P + P;
      this.p = heap.alloc(this.size); this.cut(this, this.p);
      if (train) { this.g = heap.alloc(this.size); this.m = heap.alloc(this.size); this.v = heap.alloc(this.size); this.G = {}; this.cut(this.G, this.g); this.step = 0; }
      if (rand) this.init(rand, gain);
    }
    cut(o, p) {
      const H = HIDDEN, I = this.I, P = this.P;
      o.w1 = p; o.b1 = p + I * H; o.w2 = o.b1 + H; o.b2 = o.w2 + H * H; o.w3 = o.b2 + H; o.b3 = o.w3 + H * P;
    }
    init(rand, gain) {
      const F = this.heap.F, H = HIDDEN, n = () => Math.sqrt(-2 * Math.log(1 - rand())) * Math.cos(2 * Math.PI * rand());
      F.fill(0, this.p, this.p + this.size);
      const s1 = Math.sqrt(2 / this.I), s2 = Math.sqrt(2 / H);
      for (let i = 0; i < this.I * H; i++) F[this.w1 + i] = n() * s1;
      for (let i = 0; i < H * H; i++) F[this.w2 + i] = n() * s2;
      for (let i = 0; i < H; i++) for (let o = 0; o < this.O; o++) F[this.w3 + i * this.P + o] = n() * gain / Math.sqrt(H);
      if (this.g) { F.fill(0, this.g, this.g + this.size); F.fill(0, this.m, this.m + this.size); F.fill(0, this.v, this.v + this.size); this.step = 0; }
    }
    forward(x, h1, h2, out, n) {
      const k = this.heap.k, H = HIDDEN;
      k.fwd(x, this.w1, this.b1, h1, n, this.I, H, 1); k.fwd(h1, this.w2, this.b2, h2, n, H, H, 1); k.fwd(h2, this.w3, this.b3, out, n, H, this.P, 0);
    }
    backward(x, h1, h2, dout, d2, d1, n) {
      const k = this.heap.k, H = HIDDEN, G = this.G;
      k.bwd(h2, dout, this.w3, G.w3, G.b3, d2, n, H, this.P, 1);
      k.bwd(h1, d2, this.w2, G.w2, G.b2, d1, n, H, H, 1);
      k.bwd(x, d1, this.w1, G.w1, G.b1, 0, n, this.I, H, 0);
    }
    update(lr, maxNorm) {
      const g = this.heap.view(this.g, this.size); let s = 0; for (let i = 0; i < g.length; i++) s += g[i] * g[i];
      s = Math.sqrt(s); if (!isFinite(s)) { g.fill(0); return s; }
      this.step++;
      const c = Math.min(1, maxNorm / (s + 1e-8)), a = lr * Math.sqrt(1 - Math.pow(0.999, this.step)) / (1 - Math.pow(0.9, this.step));
      this.heap.k.adam(this.p, this.g, this.m, this.v, this.size, a, c, 1e-5);
      return s;
    }
    get() { return this.heap.view(this.p, this.size).slice(); }
    set(a) { this.heap.view(this.p, this.size).set(a); }
  }
  const netSize = (I, O) => { const H = HIDDEN, P = pad(O); return I * H + H + H * H + H + H * P + P; };

  // 화면에 보이는 판, 평가, 상대 역할에 쓰는 "행동만 하는" 뇌
  class Brain {
    constructor(heap, side, cap, spec) {
      spec = spec || HS.SPECS.classic; this.I = spec[side]; this.A = spec.A; this.cap = cap || 8; this.heap = heap; const H = HIDDEN;
      this.net = new Net(heap, this.I, this.A);
      this.x = heap.alloc(this.I * this.cap); this.h1 = heap.alloc(H * this.cap); this.h2 = heap.alloc(H * this.cap); this.o = heap.alloc(this.net.P * this.cap);
    }
    run(n) { this.net.forward(this.x, this.h1, this.h2, this.o, n); }
    // sharp: 1이면 배운 확률대로, 크면 더 확신 있게
    probs(row) {
      const F = this.heap.F, p = this.o + row * this.net.P, q = new Float64Array(this.A); let mx = -1e9, sum = 0;
      for (let a = 0; a < q.length; a++) mx = Math.max(mx, F[p + a]); for (let a = 0; a < q.length; a++) sum += q[a] = Math.exp(F[p + a] - mx);
      return q.map(v => v / sum);
    }
    pick(row, rand, sharp) { return sample(this.heap.F, this.o + row * this.net.P, this.A, rand, sharp || 1); }
  }
  function sample(F, p, A, rand, sharp) {
    let mx = -1e9; for (let a = 0; a < A; a++) if (F[p + a] > mx) mx = F[p + a];
    let sum = 0; for (let a = 0; a < A; a++) sum += Math.exp((F[p + a] - mx) * sharp);
    let u = rand() * sum; for (let a = 0; a < A; a++) { u -= Math.exp((F[p + a] - mx) * sharp); if (u <= 0) return a; }
    return A - 1;
  }

  // 한쪽 편(술래 또는 도망자)을 가르치는 선생님
  class Learner {
    constructor(opt) {
      this.o = Object.assign({ side: 's', envs: 32, T: 96, mb: 512, epochs: 3, lr: 7e-4, gamma: 0.985, lam: 0.95, clip: 0.2, ent: 0.01, seed: 1, scatter: 0.3, forceJS: false, past: 0.3 }, opt);
      const o = this.o, me = o.side === 's', H = HIDDEN, spec = this.spec = HS.SPECS[o.spec || 'classic'], fort = spec.id === 'fort';
      this.rand = HS.rng(o.seed * 7919 + (me ? 1 : 2));
      this.heap = new Heap(24, o.forceJS);
      this.I = spec[o.side]; this.A = spec.A; this.n = me ? HS.NS : HS.NH; this.off = me ? 0 : HS.NS;
      this.oppN = me ? HS.NH : HS.NS; this.oppOff = me ? HS.NS : 0;
      this.pi = new Net(this.heap, this.I, this.A, this.rand, 0.01, true);
      this.vf = new Net(this.heap, this.I, 1, this.rand, 0.1, true);
      const rows = this.rows = o.envs * this.n;
      this.obs = new Float32Array((o.T + 1) * rows * this.I);
      this.act = new Uint8Array(o.T * rows); this.logp = new Float32Array(o.T * rows); this.val = new Float32Array((o.T + 1) * rows);
      this.rew = new Float32Array(o.T * rows); this.end = new Uint8Array(o.T * rows); this.mask = new Uint8Array(o.T * rows);
      this.adv = new Float32Array(o.T * rows); this.ret = new Float32Array(o.T * rows);
      const cap = Math.max(o.mb, rows);
      const a = n => this.heap.alloc(n * cap);
      this.bx = a(this.I); this.h1 = a(H); this.h2 = a(H); this.lo = a(this.pi.P); this.dl = a(this.pi.P); this.d1 = a(H); this.d2 = a(H);
      this.k1 = a(H); this.k2 = a(H); this.vo = a(4); this.dv = a(4);
      this.opp = [0, 1].map(() => new Brain(this.heap, me ? 'h' : 's', o.envs * this.oppN, spec));
      this.opp[0].net.init(this.rand, 0.01); this.opp[1].net.init(this.rand, 0.01);
      this.pool = []; this.iter = 0; this.games = 0; this.samples = 0; this.boost = 0; // 바뀐 직후 한동안은 새 수를 더 많이 시도
      this.yards = [new HS.Yard(fort ? HS.FORT.walls : HS.DEFAULT_WALLS)]; this.rules = Object.assign({}, fort ? HS.FORT_RULES : spec.id === 'sound' ? HS.SOUND_RULES : spec.id === 'trick' ? HS.TRICK_RULES : HS.DEFAULT_RULES);
      this.vary = 0; // 벽을 무작위로 바꾼 마당에서 연습하는 비율
      this.envs = []; for (let e = 0; e < o.envs; e++) { const v = new HS.Env(this.yards[0], this.rules, o.seed * 1000 + e + (me ? 0 : 500)); v.scatter = o.scatter; v.head = o.head || 0; this.envs.push(v); }
      this.acts = new Int32Array(HS.NA);
      // 처음부터 모든 판이 같은 박자로 끝나지 않게 흩어 놓음
      this.envs.forEach((v, e) => { v.reset(); });
      this.stats = null; this.clearStats();
    }
    clearStats() { this.stats = { games: 0, caught: 0, surv: 0, len: 0, bumpS: 0, actS: 0, bumpH: 0, actH: 0, seen: 0, live: 0, thaws: 0, safe0: 0, hold: 0, boxH: 0, boxS: 0, gait: new Float64Array(15), fakes: 0, fooled: 0, fakeSeen: 0, clouds: 0 }; }
    setWorld(walls, rules) {
      if (walls) { this.yards = [new HS.Yard(walls)]; }
      if (rules) Object.assign(this.rules, rules);
      this.boost = 60;
      for (const v of this.envs) { v.ground = this.yards[0]; v.reset(); }
    }
    get() { return { pi: this.pi.get(), vf: this.vf.get() }; }
    set(b, keepAdam) {
      this.pi.set(b.pi); if (b.vf) this.vf.set(b.vf);
      if (!keepAdam) for (const n of [this.pi, this.vf]) { const F = this.heap.F; F.fill(0, n.g, n.g + n.size); F.fill(0, n.m, n.m + n.size); F.fill(0, n.v, n.v + n.size); n.step = 0; }
    }
    fresh(seed) { this.rand = HS.rng(seed); this.pi.init(this.rand, 0.01); this.vf.init(this.rand, 0.1); this.pool = []; this.iter = 0; this.games = 0; this.samples = 0; this.boost = 0; this.clearStats(); for (const v of this.envs) v.reset(); }
    // 상대편의 최신 뇌. 가끔 예전 상대와도 붙여서 한 가지 수에만 빠지지 않게 함
    setOpponent(w, remember) {
      this.opp[0].net.set(w);
      if (remember !== false) { if (this.pool.length < 24) this.pool.push(w.slice()); else this.pool[(this.rand() * this.pool.length) | 0] = w.slice(); }
    }
    collect() {
      const o = this.o, N = o.envs, I = this.I, F = this.heap.F, n = this.n, rows = this.rows, r = this.rand, A = this.A;
      const old = this.pool.length > 1 ? Math.round(N * o.past) : 0, split = N - old;
      if (old) this.opp[1].net.set(this.pool[(r() * this.pool.length) | 0]);
      for (let t = 0; t <= o.T; t++) {
        const base = t * rows;
        for (let e = 0; e < N; e++) for (let q = 0; q < n; q++) this.envs[e].observe(this.off + q, F, this.bx + (e * n + q) * I);
        this.obs.set(this.heap.view(this.bx, rows * I), base * I);
        this.vf.forward(this.bx, this.k1, this.k2, this.vo, rows);
        for (let i = 0; i < rows; i++) this.val[base + i] = F[this.vo + i * 4];
        if (t === o.T) break;
        this.pi.forward(this.bx, this.h1, this.h2, this.lo, rows);
        for (let g = 0; g < 2; g++) {
          const b = this.opp[g], from = g ? split : 0, to = g ? N : split; if (to <= from) continue;
          for (let e = from; e < to; e++) for (let q = 0; q < this.oppN; q++) this.envs[e].observe(this.oppOff + q, F, b.x + ((e - from) * this.oppN + q) * b.I);
          b.run((to - from) * this.oppN);
        }
        for (let e = 0; e < N; e++) {
          const v = this.envs[e], g = e >= split ? 1 : 0, b = this.opp[g], row = (e - (g ? split : 0)) * this.oppN;
          for (let q = 0; q < this.oppN; q++) this.acts[this.oppOff + q] = b.pick(row + q, r);
          const alive = [];
          for (let q = 0; q < n; q++) {
            const i = e * n + q, p = this.lo + i * this.pi.P, a = sample(F, p, A, r, 1);
            this.acts[this.off + q] = a; this.act[base + i] = a;
            let mx = -1e9, sum = 0; for (let c = 0; c < A; c++) if (F[p + c] > mx) mx = F[p + c];
            for (let c = 0; c < A; c++) sum += Math.exp(F[p + c] - mx);
            this.logp[base + i] = F[p + a] - mx - Math.log(sum);
            alive[q] = !v.out[this.off + q];
            this.mask[base + i] = !alive[q] || (this.off === 0 && v.hiding) ? 0 : 1;
          }
          const done = v.step(this.acts);
          for (let q = 0; q < n; q++) {
            const i = base + e * n + q, j = this.off + q; this.rew[i] = v.rew[j];
            this.end[i] = done || (v.out[j] && !v.rules.thaw) ? 1 : 0;
          }
          if (done) {
            const s = this.stats, st = v.st; s.games++; this.games++; s.caught += HS.NH - st.left; s.surv += st.surv / HS.NH * HS.DT; s.len += v.t;
            s.bumpS += st.bumpS; s.actS += st.actS; s.bumpH += st.bumpH; s.actH += st.actH; s.seen += st.seen; s.live += st.live; s.thaws += st.thaws; s.safe0 += st.safe0; s.hold += st.hold; s.boxH += st.boxH; s.boxS += st.boxS; for (const q of ['fakes', 'fooled', 'fakeSeen', 'clouds']) s[q] += st[q]; for (let q = 0; q < 15; q++) s.gait[q] += st.gait[q];
            if (this.o.other) v.ground = r() < this.o.otherP ? this.o.other : this.yards[0];
            else if (this.vary > 0) v.ground = r() < this.vary ? HS.shuffleWalls(HS.DEFAULT_WALLS, r, 0.2 + 0.8 * r()) : this.yards[0];
            v.reset();
          }
        }
      }
      for (let i = 0; i < rows; i++) {
        let g = 0;
        for (let t = o.T - 1; t >= 0; t--) {
          const k = t * rows + i, nt = this.end[k] ? 0 : 1, d = this.rew[k] + o.gamma * this.val[k + rows] * nt - this.val[k];
          g = d + o.gamma * o.lam * nt * g; this.adv[k] = g; this.ret[k] = g + this.val[k];
        }
      }
    }
    learn() {
      const o = this.o, F = this.heap.F, I = this.I, A = this.A, P = this.pi.P, idx = [], coef = o.ent * (1 + 3 * this.boost / 60); if (this.boost > 0) this.boost--;
      for (let k = 0; k < this.mask.length; k++) if (this.mask[k]) idx.push(k);
      if (idx.length < 64) return null;
      let m = 0, s = 0; for (const k of idx) m += this.adv[k]; m /= idx.length; for (const k of idx) s += (this.adv[k] - m) ** 2; s = Math.sqrt(s / idx.length) + 1e-6;
      let kl = 0, ent = 0, vl = 0, cnt = 0;
      for (let ep = 0; ep < o.epochs; ep++) {
        for (let i = idx.length - 1; i > 0; i--) { const j = (this.rand() * (i + 1)) | 0, t = idx[i]; idx[i] = idx[j]; idx[j] = t; }
        let ekl = 0, en = 0;
        for (let b = 0; b < idx.length; b += o.mb) {
          const n = Math.min(o.mb, idx.length - b); if (n < 64) break;
          for (let i = 0; i < n; i++) { const k = idx[b + i] * I; F.set(this.obs.subarray(k, k + I), this.bx + i * I); }
          this.pi.forward(this.bx, this.h1, this.h2, this.lo, n); this.vf.forward(this.bx, this.k1, this.k2, this.vo, n);
          for (let i = 0; i < n; i++) {
            const k = idx[b + i], p = this.lo + i * P, d = this.dl + i * P, a = this.act[k];
            let mx = -1e9, sum = 0; for (let c = 0; c < A; c++) if (F[p + c] > mx) mx = F[p + c];
            for (let c = 0; c < A; c++) sum += (F[d + c] = Math.exp(F[p + c] - mx));
            let h = 0; for (let c = 0; c < A; c++) { const q = F[d + c] /= sum; if (q > 1e-8) h -= q * Math.log(q); }
            const lp = Math.log(Math.max(1e-10, F[d + a])), ratio = Math.exp(lp - this.logp[k]), adv = (this.adv[k] - m) / s;
            const cut = (adv > 0 && ratio > 1 + o.clip) || (adv < 0 && ratio < 1 - o.clip), w = cut ? 0 : -adv * ratio;
            for (let c = 0; c < A; c++) { // d(-adv*ratio - ent*H)/dlogit
              const q = F[d + c]; F[d + c] = (w * ((c === a ? 1 : 0) - q) + coef * q * (Math.log(Math.max(q, 1e-10)) + h)) / n;
            }
            for (let c = A; c < P; c++) F[d + c] = 0;
            const e = F[this.vo + i * 4] - this.ret[k], dv = this.dv + i * 4;
            F[dv] = Math.max(-1, Math.min(1, e)) / n; F[dv + 1] = F[dv + 2] = F[dv + 3] = 0;
            ekl += this.logp[k] - lp; en++; ent += h; vl += e * e; cnt++;
          }
          this.pi.backward(this.bx, this.h1, this.h2, this.dl, this.d2, this.d1, n); this.pi.update(o.lr, 0.5);
          this.vf.backward(this.bx, this.k1, this.k2, this.dv, this.d2, this.d1, n); this.vf.update(o.lr, 1);
        }
        kl = ekl / Math.max(1, en); if (kl > 0.03) break;
      }
      this.samples += idx.length; this.iter++;
      return { kl, ent: ent / cnt, vl: vl / cnt };
    }
  }

  // 두 뇌를 붙여 여러 판을 치르고 성적을 냄
  function versus(sw, hw, opt) {
    const o = Object.assign({ games: 64, walls: HS.DEFAULT_WALLS, rules: HS.DEFAULT_RULES, seed: 5, envs: 16, heap: null }, opt);
    const heap = o.heap || new Heap(4), top = heap.top, spec = HS.specOf(o.rules);
    const S = new Brain(heap, 's', o.envs * HS.NS, spec), H = new Brain(heap, 'h', o.envs * HS.NH, spec); S.net.set(sw); H.net.set(hw);
    const yard = new HS.Yard(o.walls), r = HS.rng(o.seed), envs = []; let started = 0, act = new Int32Array(HS.NA);
    const mk = () => { const v = new HS.Env(yard, o.rules, o.seed * 100003 + started); v.watch = !!o.watch; v.fixed = !!o.fixed; if (o.deaf) v.deaf = o.deaf; return v; };
    const sum = { games: 0, sweep: 0, caught: 0, surv: 0, seen: 0, live: 0, bumpS: 0, actS: 0, bumpH: 0, actH: 0, thaws: 0, pair: 0, pairN: 0, idle: 0, endT: 0, safe0: 0, safe: 0, safeN: 0, hold: 0, boxH: 0, boxS: 0, breaks: 0, fakes: 0, fooled: 0, fakeSeen: 0, clouds: 0, gait: new Float64Array(15) };
    for (; started < Math.min(o.envs, o.games); started++) envs.push(mk());
    while (envs.length) {
      envs.forEach((v, e) => { for (let q = 0; q < HS.NS; q++) v.observe(q, heap.F, S.x + (e * HS.NS + q) * S.I); for (let q = 0; q < HS.NH; q++) v.observe(HS.NS + q, heap.F, H.x + (e * HS.NH + q) * H.I); });
      S.run(envs.length * HS.NS); H.run(envs.length * HS.NH);
      for (let e = envs.length - 1; e >= 0; e--) {
        const v = envs[e];
        for (let q = 0; q < HS.NS; q++) act[q] = S.pick(e * HS.NS + q, r); for (let q = 0; q < HS.NH; q++) act[HS.NS + q] = H.pick(e * HS.NH + q, r);
        v.step(act);
      }
      for (let e = envs.length - 1; e >= 0; e--) if (envs[e].done) {
        const st = envs[e].st; sum.games++; sum.caught += HS.NH - st.left; sum.sweep += st.left === 0 ? 1 : 0; sum.surv += st.surv * HS.DT / HS.NH;
        for (const k of ['seen', 'live', 'bumpS', 'actS', 'bumpH', 'actH', 'thaws', 'pair', 'pairN', 'idle', 'endT', 'safe0', 'safe', 'safeN', 'hold', 'boxH', 'boxS', 'breaks', 'fakes', 'fooled', 'fakeSeen', 'clouds']) sum[k] += st[k]; for (let q = 0; q < 15; q++) sum.gait[q] += st.gait[q];
        if (started < o.games) { envs[e] = mk(); started++; } else envs.splice(e, 1);
      }
    }
    heap.top = top;
    const g = sum.games;
    return { games: g, caught: sum.caught / g / HS.NH, sweep: sum.sweep / g, surv: sum.surv / g, seen: sum.seen / Math.max(1, sum.live), bumpS: sum.bumpS / Math.max(1, sum.actS), bumpH: sum.bumpH / Math.max(1, sum.actH), thaws: sum.thaws / g, pair: sum.pair / Math.max(1, sum.pairN), idle: sum.idle / Math.max(1, sum.actH), len: sum.endT / g * HS.DT, safe0: sum.safe0 / g, safe: sum.safe / Math.max(1, sum.safeN), hold: sum.hold / Math.max(1, sum.actH), boxH: sum.boxH / g, boxS: sum.boxS / g, breaks: sum.breaks / g, fakes: sum.fakes / g, fooled: sum.fooled / Math.max(1, sum.fakeSeen), fakeSeen: sum.fakeSeen / g, clouds: sum.clouds / g, gait: [0, 3, 6, 9, 12].map(q => { const a = sum.gait.slice(q, q + 3), t = a[0] + a[1] + a[2] || 1; return Array.from(a, v => v / t); }) }; // [숨는 중, 안 들키고 도깨비 가까이, 안 들키고 멀리, 들켰을 때, 도깨비] x [멈춤, 살금살금, 뛰기]
  }

  // 뇌를 짧은 글자로 저장하고 되살리기 (float16)
  function pack(a) {
    const u = new Uint16Array(a.length), f = new Float32Array(1), b = new Uint32Array(f.buffer);
    for (let i = 0; i < a.length; i++) {
      f[0] = a[i]; const x = b[0], s = (x >>> 16) & 0x8000; let e = ((x >>> 23) & 255) - 112, m = x & 0x7fffff;
      if (e <= 0) { if (e < -10) { u[i] = s; continue; } m |= 0x800000; const sh = 14 - e; u[i] = s | ((m >>> sh) + ((m >>> (sh - 1)) & 1)); }
      else if (e >= 31) u[i] = s | 0x7bff; else u[i] = (s | (e << 10) | (m >>> 13)) + ((m >>> 12) & 1);
    }
    const c = new Uint8Array(u.buffer); let t = ''; for (let i = 0; i < c.length; i += 4096) t += String.fromCharCode.apply(null, c.subarray(i, i + 4096)); return btoa(t);
  }
  function unpack(t) {
    const s = atob(t), c = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) c[i] = s.charCodeAt(i);
    const u = new Uint16Array(c.buffer), a = new Float32Array(u.length);
    for (let i = 0; i < u.length; i++) { const h = u[i], e = (h >> 10) & 31, m = h & 1023; a[i] = (h & 0x8000 ? -1 : 1) * (e ? Math.pow(2, e - 15) * (1 + m / 1024) : Math.pow(2, -14) * m / 1024); }
    return a;
  }

  Object.assign(HS, { Heap, Net, Brain, Learner, versus, pack, unpack, netSize, HIDDEN });
});
