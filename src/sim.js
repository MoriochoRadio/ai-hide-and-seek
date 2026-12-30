// 술래잡기 시뮬레이션: 벽, 시야, 이동, 규칙, 점수.
// 화면과 무관하게 돌아가서 브라우저, 웹 워커, Node 어디서나 같은 코드를 씁니다.
HS_PART(function (root) {
  'use strict';

  const ARENA = 20, HALF = ARENA / 2;     // 마당 한 변의 길이
  const RADIUS = 0.45;                    // 캐릭터 반지름
  const CATCH = 1.05;                     // 이 거리 안이고 벽이 없으면 잡힘
  const DT = 0.125;                       // 한 걸음 = 1/8초
  const NS = 2, NH = 3, NA = NS + NH;     // 술래 2, 도망자 3
  const RAYS = 16, RAY_MAX = 12;
  const VIEW = 9, HALF_FOV = 45 * Math.PI / 180; // 술래 시야 거리와 각도(좌우 45도)
  const NEAR = 2.2;                       // 이 거리 안이면 벽 너머라도 발소리가 들림
  const TURNS = [-0.5, -0.17, 0, 0.17, 0.5];
  const ACTIONS = TURNS.length * 2;       // 방향 5가지 x (멈춤, 전진)
  const CELLS = 10, CELL = ARENA / CELLS; // 술래의 "여긴 봤다" 기억 격자

  const OPP = 9, MATE = 5;
  const SELF = RAYS + 11;
  const OBS_S = SELF + OPP * NH + MATE * (NS - 1) + 8;
  const OBS_H = SELF + OPP * NS + MATE * (NH - 1);

  // 관찰값에서 무엇이 어디에 들어 있는지 [시작, 끝)
  const LAYOUT = side => {
    const n = side === 's' ? NH : NS, m = (side === 's' ? NS : NH) - 1, a = SELF, b = a + OPP * n, c = b + MATE * m;
    return { rays: [0, RAYS], self: [RAYS, SELF], opp: [a, b], mate: [b, c], stale: side === 's' ? [c, c + 8] : null, opps: n, oppSize: OPP };
  };

  // 처음 배치. [x, z, 가로, 세로]
  const DEFAULT_WALLS = [
    [-5.5, -6, 5, 0.8], [-3.4, -3.8, 0.8, 3.6],
    [5, -6.5, 0.8, 4], [7, -2.5, 3.6, 0.8],
    [-7, 1, 3.4, 0.8], [-4, 5.5, 0.8, 4.4],
    [1.5, 6, 4.4, 0.8], [5.8, 3.6, 0.8, 4],
    [1.2, -7, 0.8, 2.6], [2.2, 2, 2.6, 0.8]
  ];

  const DEFAULT_RULES = {
    hSeen: 1,      // 도망자: 들키는 동안 감점
    hCaught: 1,    // 도망자: 잡히면 감점
    hGroup: 0,     // 도망자: +면 뭉칠수록, -면 흩어질수록 가점
    hIdle: 0,      // 도망자: 가만히 있으면 감점
    sCatch: 1,     // 술래: 잡으면 가점
    sSee: 1,       // 술래: 보고 있기만 해도 가점
    seekerSpeed: 0.92, // 도망자 속도 대비 술래 속도
    hideTime: 5,   // 술래가 눈 감고 세는 시간(초)
    roundTime: 30, // 찾는 시간(초)
    thaw: 0        // 1이면 얼음땡: 친구가 건드리면 풀려남
  };

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // 벽 모양에서 미리 계산해 두는 값들
  class Yard {
    constructor(walls) { this.set(walls); }
    set(walls) {
      this.walls = walls.map(w => w.slice());
      const n = walls.length;
      this.n = n;
      this.box = new Float64Array(n * 4); // x0 x1 z0 z1
      walls.forEach((w, i) => {
        this.box[i * 4] = w[0] - w[2] / 2; this.box[i * 4 + 1] = w[0] + w[2] / 2;
        this.box[i * 4 + 2] = w[1] - w[3] / 2; this.box[i * 4 + 3] = w[1] + w[3] / 2;
      });
      this.findFree();
    }
    // 캐릭터가 설 수 있고 서로 오갈 수 있는 칸들(가장 넓은 덩어리)
    findFree() {
      const N = 40, s = ARENA / N, free = new Uint8Array(N * N), comp = new Int32Array(N * N).fill(-1);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = -HALF + (i + 0.5) * s, z = -HALF + (j + 0.5) * s;
        free[j * N + i] = this.clear(x, z, RADIUS + 0.03) ? 1 : 0;
      }
      let best = [], id = 0;
      for (let k = 0; k < N * N; k++) {
        if (!free[k] || comp[k] >= 0) continue;
        const list = [k]; comp[k] = id;
        for (let q = 0; q < list.length; q++) {
          const c = list[q], i = c % N, j = (c / N) | 0;
          if (i > 0 && free[c - 1] && comp[c - 1] < 0) { comp[c - 1] = id; list.push(c - 1); }
          if (i < N - 1 && free[c + 1] && comp[c + 1] < 0) { comp[c + 1] = id; list.push(c + 1); }
          if (j > 0 && free[c - N] && comp[c - N] < 0) { comp[c - N] = id; list.push(c - N); }
          if (j < N - 1 && free[c + N] && comp[c + N] < 0) { comp[c + N] = id; list.push(c + N); }
        }
        if (list.length > best.length) best = list;
        id++;
      }
      this.spots = best.map(c => [-HALF + (c % N + 0.5) * s, -HALF + (((c / N) | 0) + 0.5) * s]);
      this.near = this.spots.slice().sort((a, b) => (a[0] ** 2 + a[1] ** 2) - (b[0] ** 2 + b[1] ** 2)).slice(0, 60);
      this.openRatio = best.length / (N * N);
    }
    clear(x, z, r) {
      if (Math.abs(x) > HALF - r || Math.abs(z) > HALF - r) return false;
      for (let i = 0; i < this.n; i++) {
        const b = i * 4, dx = Math.max(this.box[b] - x, 0, x - this.box[b + 1]), dz = Math.max(this.box[b + 2] - z, 0, z - this.box[b + 3]);
        if (dx * dx + dz * dz < r * r) return false;
      }
      return true;
    }
    // (x,z)에서 (dx,dz) 방향으로 벽까지의 거리
    ray(x, z, dx, dz, max) {
      dx = dx || 1e-9; dz = dz || 1e-9; const ix = 1 / dx, iz = 1 / dz, B = this.box;
      let t = Math.min(max, ((dx > 0 ? HALF : -HALF) - x) * ix, ((dz > 0 ? HALF : -HALF) - z) * iz);
      for (let i = 0, b = 0; i < this.n; i++, b += 4) {
        let a0 = (B[b] - x) * ix, a1 = (B[b + 1] - x) * ix, c0 = (B[b + 2] - z) * iz, c1 = (B[b + 3] - z) * iz, q;
        if (a0 > a1) { q = a0; a0 = a1; a1 = q; }
        if (c0 > c1) { q = c0; c0 = c1; c1 = q; }
        const n = a0 > c0 ? a0 : c0, f = a1 < c1 ? a1 : c1;
        if (n <= f && f > 0 && n < t) t = n > 0 ? n : 0;
      }
      return t;
    }
    sees(x0, z0, x1, z1) {
      const dx = x1 - x0, dz = z1 - z0, d = Math.sqrt(dx * dx + dz * dz);
      return d < 1e-6 || this.ray(x0, z0, dx / d, dz / d, d) >= d - 1e-6;
    }
  }

  class Env {
    constructor(yard, rules, seed) {
      this.yard = yard; this.rules = rules; this.rand = rng(seed || 1);
      this.x = new Float64Array(NA); this.z = new Float64Array(NA); this.a = new Float64Array(NA);
      this.moved = new Float64Array(NA); this.bump = new Uint8Array(NA);
      this.out = new Uint8Array(NA);          // 잡힌 도망자
      this.vis = new Uint8Array(NS * NH);     // 술래 s가 도망자 h를 보고 있나
      this.spot = new Uint8Array(NS * NH);    // 도망자 h가 술래 s를 보고 있나
      this.memS = new Float64Array(NH * 3);   // 술래 팀이 마지막으로 본 도망자 위치 x,z,경과
      this.memH = new Float64Array(NS * 3);   // 도망자 팀이 마지막으로 본 술래 위치
      this.stale = new Float64Array(CELLS * CELLS);
      this.rew = new Float64Array(NA);
      this.rayBuf = new Float64Array(NA * RAYS);
      this.events = [];
      this.scatter = 0;                       // 이 확률로 아무 데서나 시작(학습용)
      this.reset();
    }
    reset() {
      const r = this.rand, y = this.yard, R = this.rules, any = r() < this.scatter;
      this.t = 0; this.done = false;
      this.hideSteps = any ? Math.floor(r() * R.hideTime / DT) : Math.round(R.hideTime / DT);
      this.maxSteps = this.hideSteps + Math.round(R.roundTime / DT);
      for (let i = 0; i < NA; i++) {
        let p, ok = false;
        const pool = any ? y.spots : y.near;
        for (let k = 0; k < 60 && !ok; k++) {
          p = pool[(r() * pool.length) | 0] || [0, 0]; ok = true;
          for (let j = 0; j < i; j++) {
            const min = any && i >= NS && j < NS ? 3 : 0.95;
            if (Math.hypot(p[0] - this.x[j], p[1] - this.z[j]) < min) { ok = false; break; }
          }
        }
        this.x[i] = p[0]; this.z[i] = p[1]; this.a[i] = r() * 2 * Math.PI - Math.PI;
      }
      this.moved.fill(0); this.bump.fill(0); this.out.fill(0); this.rew.fill(0);
      for (let h = 0; h < NH; h++) { this.memS[h * 3] = this.x[NS + h]; this.memS[h * 3 + 1] = this.z[NS + h]; this.memS[h * 3 + 2] = 0; }
      for (let s = 0; s < NS; s++) { this.memH[s * 3] = this.x[s]; this.memH[s * 3 + 1] = this.z[s]; this.memH[s * 3 + 2] = 0; }
      this.stale.fill(1);
      this.st = { steps: 0, seen: 0, live: 0, bumpS: 0, actS: 0, bumpH: 0, actH: 0, caught: 0, thaws: 0, surv: 0, pair: 0, pairN: 0, idle: 0, endT: 0 };
      this.caughtAt = new Float64Array(NH).fill(-1);
      this.events.length = 0;
      this.look();
    }
    get hiding() { return this.t < this.hideSteps; }
    look() {
      const y = this.yard, X = this.x, Z = this.z, A = this.a, open = !this.hiding;
      for (let s = 0; s < NS; s++) for (let h = 0; h < NH; h++) {
        const k = s * NH + h, j = NS + h; this.vis[k] = 0; this.spot[k] = 0;
        if (this.out[j]) continue;
        const dx = X[j] - X[s], dz = Z[j] - Z[s], d = Math.sqrt(dx * dx + dz * dz);
        if (d > VIEW || !y.sees(X[s], Z[s], X[j], Z[j])) { if (d < NEAR) { this.spot[k] = 1; if (open) this.vis[k] = 2; } continue; }
        this.spot[k] = 1;
        if (open && (d < NEAR || (dx * Math.cos(A[s]) + dz * Math.sin(A[s])) / d > Math.cos(HALF_FOV))) this.vis[k] = 1;
      }
      for (let h = 0; h < NH; h++) {
        let v = 0; for (let s = 0; s < NS; s++) v |= this.vis[s * NH + h];
        if (v) { this.memS[h * 3] = X[NS + h]; this.memS[h * 3 + 1] = Z[NS + h]; this.memS[h * 3 + 2] = 0; } else this.memS[h * 3 + 2] += DT;
      }
      for (let s = 0; s < NS; s++) {
        let v = 0; for (let h = 0; h < NH; h++) v |= this.spot[s * NH + h];
        if (v) { this.memH[s * 3] = X[s]; this.memH[s * 3 + 1] = Z[s]; this.memH[s * 3 + 2] = 0; } else this.memH[s * 3 + 2] += DT;
      }
      for (let i = 0; i < NA; i++) {
        if (this.out[i] && !this.rules.thaw) continue;
        for (let r = 0; r < RAYS; r++) {
          const q = A[i] + r * 2 * Math.PI / RAYS;
          this.rayBuf[i * RAYS + r] = y.ray(X[i], Z[i], Math.cos(q), Math.sin(q), RAY_MAX);
        }
      }
      if (open) {
        const S = this.stale;
        for (let c = 0; c < S.length; c++) S[c] = Math.min(1, S[c] + DT / 15);
        for (let s = 0; s < NS; s++) for (const r of [14, 15, 0, 1, 2]) {
          const q = A[s] + r * 2 * Math.PI / RAYS, L = Math.min(VIEW, this.rayBuf[s * RAYS + r]), cx = Math.cos(q), cz = Math.sin(q);
          for (let d = 0; d < L; d += 1) {
            const i = Math.min(CELLS - 1, Math.max(0, ((X[s] + cx * d + HALF) / CELL) | 0)), j = Math.min(CELLS - 1, Math.max(0, ((Z[s] + cz * d + HALF) / CELL) | 0));
            S[j * CELLS + i] = 0;
          }
        }
      }
    }
    seen(h) { for (let s = 0; s < NS; s++) if (this.vis[s * NH + h] === 1) return true; return false; }

    // act: 캐릭터 5명의 행동 번호. 술래 0,1 다음이 도망자 0,1,2
    step(act) {
      const R = this.rules, y = this.yard, X = this.x, Z = this.z, A = this.a, rew = this.rew, st = this.st;
      rew.fill(0); this.events.length = 0;
      const hiding = this.hiding;
      const before = new Float64Array(NS).fill(-1), who = new Int8Array(NS).fill(-1);
      for (let s = 0; s < NS; s++) for (let h = 0; h < NH; h++) if (this.vis[s * NH + h] === 1) {
        const d = Math.hypot(X[NS + h] - X[s], Z[NS + h] - Z[s]);
        if (who[s] < 0 || d < before[s]) { who[s] = h; before[s] = d; }
      }
      for (let i = 0; i < NA; i++) {
        this.bump[i] = 0; this.moved[i] = 0;
        if (this.out[i] || (i < NS && hiding)) continue;
        const go = act[i] % 2, turn = TURNS[(act[i] / 2) | 0];
        A[i] += turn; if (A[i] > Math.PI) A[i] -= 2 * Math.PI; else if (A[i] < -Math.PI) A[i] += 2 * Math.PI;
        const v = 3.6 * (i < NS ? R.seekerSpeed : 1) * DT;
        if (go) {
          const ox = X[i], oz = Z[i];
          X[i] += Math.cos(A[i]) * v; Z[i] += Math.sin(A[i]) * v;
          this.settle(i, ox, oz);
          const m = Math.hypot(X[i] - ox, Z[i] - oz);
          this.moved[i] = m / v; if (m < v * 0.5) this.bump[i] = 1;
        }
      }
      // 겹친 캐릭터끼리 살짝 밀어냄
      for (let i = 0; i < NA; i++) for (let j = i + 1; j < NA; j++) {
        if (this.out[i] || this.out[j] || (i < NS) !== (j < NS)) continue;
        const dx = X[j] - X[i], dz = Z[j] - Z[i], d = Math.hypot(dx, dz) || 1e-6, o = 0.9 - d;
        if (o > 0) { const p = o / 2 / d, a = X[i], b = Z[i], c = X[j], e = Z[j]; X[i] -= dx * p; Z[i] -= dz * p; X[j] += dx * p; Z[j] += dz * p; this.settle(i, a, b); this.settle(j, c, e); }
      }
      this.t++;
      if (!hiding) for (let h = 0; h < NH; h++) {
        const j = NS + h; if (this.out[j]) continue;
        for (let s = 0; s < NS; s++) {
          if (Math.hypot(X[j] - X[s], Z[j] - Z[s]) < CATCH && y.sees(X[s], Z[s], X[j], Z[j])) {
            this.out[j] = 1; this.caughtAt[h] = this.t; st.caught++;
            for (let q = 0; q < NS; q++) rew[q] += (q === s ? 2 : 1) * R.sCatch;
            rew[j] -= 3 * R.hCaught;
            for (let q = 0; q < NH; q++) if (q !== h && !this.out[NS + q]) rew[NS + q] -= 0.4 * R.hCaught;
            this.events.push({ type: 'catch', s, h });
            break;
          }
        }
      }
      if (R.thaw) for (let h = 0; h < NH; h++) {
        const j = NS + h; if (!this.out[j] || this.t - this.caughtAt[h] < 12) continue;
        for (let q = 0; q < NH; q++) if (q !== h && !this.out[NS + q] && Math.hypot(X[j] - X[NS + q], Z[j] - Z[NS + q]) < CATCH + 0.15) {
          this.out[j] = 0; st.thaws++; rew[NS + q] += 3; rew[j] += 1;
          this.memS[h * 3 + 2] = 0;
          this.events.push({ type: 'thaw', by: q, h });
          break;
        }
      }
      this.look();
      let live = 0;
      for (let h = 0; h < NH; h++) {
        const j = NS + h; if (this.out[j]) continue; live++;
        let r = 0.008;
        if (this.seen(h)) { r -= 0.035 * R.hSeen; if (!hiding) st.seen++; }
        if (this.bump[j]) r -= 0.01;
        if (R.hIdle && this.moved[j] < 0.3) r -= 0.05 * R.hIdle;
        if (R.hGroup) {
          let sum = 0, n = 0;
          for (let q = 0; q < NH; q++) if (q !== h && !this.out[NS + q]) { sum += Math.min(8, Math.hypot(X[j] - X[NS + q], Z[j] - Z[NS + q])); n++; }
          if (n) r += 0.05 * R.hGroup * (1 - sum / n / 3);
        }
        rew[j] += r;
        if (!hiding) { st.live++; st.surv++; }
        st.actH++; st.bumpH += this.bump[j]; if (this.moved[j] < 0.3) st.idle++;
        for (let q = h + 1; q < NH; q++) if (!this.out[NS + q]) { st.pair += Math.hypot(X[j] - X[NS + q], Z[j] - Z[NS + q]); st.pairN++; }
      }
      if (!hiding) for (let s = 0; s < NS; s++) {
        let r = -0.01;
        for (let h = 0; h < NH; h++) if (this.vis[s * NH + h] === 1) r += 0.012 * R.sSee;
        if (who[s] >= 0 && !this.out[NS + who[s]] && R.sCatch > 0) {
          const d = Math.hypot(X[NS + who[s]] - X[s], Z[NS + who[s]] - Z[s]);
          r += 0.12 * Math.max(-1, Math.min(1, before[s] - d)) * Math.min(1, R.sCatch);
        }
        if (this.bump[s]) r -= 0.02;
        rew[s] += r; st.actS++; st.bumpS += this.bump[s];
      }
      st.steps++;
      if (live === 0 || this.t >= this.maxSteps) {
        this.done = true; this.win = live === 0 ? 's' : 'h'; st.left = live; st.endT = this.t;
      }
      return this.done;
    }
    // 벽에서 밀어내되, 좁은 틈에 끼면 원래 자리로
    settle(i, ox, oz) { this.push(i); const y = this.yard; if (!y.clear(this.x[i], this.z[i], RADIUS - 0.08) && y.clear(ox, oz, RADIUS - 0.08)) { this.x[i] = ox; this.z[i] = oz; } }
    push(i) {
      const X = this.x, Z = this.z, B = this.yard.box, L = HALF - RADIUS;
      for (let it = 0; it < 2; it++) {
        for (let w = 0, b = 0; w < this.yard.n; w++, b += 4) {
          const px = Math.min(Math.max(X[i], B[b]), B[b + 1]), pz = Math.min(Math.max(Z[i], B[b + 2]), B[b + 3]);
          let dx = X[i] - px, dz = Z[i] - pz; const d2 = dx * dx + dz * dz;
          if (d2 >= RADIUS * RADIUS) continue;
          if (d2 > 1e-10) { const d = Math.sqrt(d2), k = (RADIUS - d) / d; X[i] += dx * k; Z[i] += dz * k; }
          else { // 벽 안에 들어가 버린 경우: 가장 가까운 면으로 뺌
            const l = X[i] - B[b], r = B[b + 1] - X[i], u = Z[i] - B[b + 2], dn = B[b + 3] - Z[i], m = Math.min(l, r, u, dn);
            if (m === l) X[i] = B[b] - RADIUS; else if (m === r) X[i] = B[b + 1] + RADIUS; else if (m === u) Z[i] = B[b + 2] - RADIUS; else Z[i] = B[b + 3] + RADIUS;
          }
        }
        X[i] = Math.min(L, Math.max(-L, X[i])); Z[i] = Math.min(L, Math.max(-L, Z[i]));
      }
    }
    // 신경망에 들어가는 값. 모두 "내가 보는 방향" 기준이라 어디서 배우든 통합니다.
    observe(i, o, p) {
      const X = this.x, Z = this.z, seeker = i < NS, c = Math.cos(this.a[i]), s = Math.sin(this.a[i]), R = this.rules;
      const x = X[i], z = Z[i]; let k = p;
      for (let r = 0; r < RAYS; r++) o[k++] = 1 - Math.sqrt(this.rayBuf[i * RAYS + r] / RAY_MAX);
      o[k++] = x / HALF; o[k++] = z / HALF; o[k++] = c; o[k++] = s;
      o[k++] = this.moved[i]; o[k++] = this.bump[i];
      o[k++] = 1 - this.t / this.maxSteps;
      o[k++] = this.hiding ? 1 - this.t / this.hideSteps : 0;
      o[k++] = this.hiding ? 1 : 0;
      o[k++] = (R.seekerSpeed - 1) * 3;
      o[k++] = seeker ? 0 : this.seen(i - NS) ? 1 : 0;
      const n = seeker ? NH : NS, off = seeker ? NS : 0, mem = seeker ? this.memS : this.memH;
      for (let q = 0; q < n; q++) {
        const j = off + q;
        if (this.out[j] && !R.thaw) { for (let e = 0; e < OPP; e++) o[k++] = 0; o[k - 1] = 1; continue; }
        const v = seeker ? this.vis[i * NH + q] : this.spot[q * NH + i - NS];
        const dx = mem[q * 3] - x, dz = mem[q * 3 + 1] - z, d = Math.sqrt(dx * dx + dz * dz), f = 1 / (d + 0.5);
        o[k++] = v ? 1 : 0;
        o[k++] = (dx * c + dz * s) * f; o[k++] = (-dx * s + dz * c) * f; // 방향
        o[k++] = 2 / (1 + d); o[k++] = d / ARENA;
        o[k++] = Math.min(1, mem[q * 3 + 2] / 8);
        const known = mem[q * 3 + 2] === 0;
        o[k++] = known ? Math.cos(this.a[j] - this.a[i]) : 0; o[k++] = known ? Math.sin(this.a[j] - this.a[i]) : 0;
        o[k++] = this.out[j];
      }
      const m = seeker ? NS : NH, mo = seeker ? 0 : NS;
      for (let q = 0; q < m; q++) {
        const j = mo + q; if (j === i) continue;
        if (this.out[j] && !R.thaw) { for (let e = 0; e < MATE; e++) o[k++] = 0; continue; }
        const dx = X[j] - x, dz = Z[j] - z, d = Math.sqrt(dx * dx + dz * dz), f = 1 / (d + 0.5);
        o[k++] = (dx * c + dz * s) * f; o[k++] = (-dx * s + dz * c) * f; o[k++] = 2 / (1 + d);
        o[k++] = this.out[j] ? 0 : 1; o[k++] = this.out[j] ? 1 : 0;
      }
      if (seeker) { // 여덟 방향으로 "안 본 지 오래된 곳"이 얼마나 있나
        const sum = [0, 0, 0, 0, 0, 0, 0, 0], w = [0, 0, 0, 0, 0, 0, 0, 0];
        for (let j = 0; j < CELLS; j++) for (let e = 0; e < CELLS; e++) {
          const dx = -HALF + (e + 0.5) * CELL - x, dz = -HALF + (j + 0.5) * CELL - z, d2 = dx * dx + dz * dz + 1;
          const fx = dx * c + dz * s, fz = -dx * s + dz * c;
          const b = fx > 0 ? (fz > 0 ? (fx > fz ? 0 : 1) : (fx > -fz ? 7 : 6)) : (fz > 0 ? (-fx > fz ? 3 : 2) : (-fx > -fz ? 4 : 5));
          sum[b] += this.stale[j * CELLS + e] / d2; w[b] += 1 / d2;
        }
        for (let b = 0; b < 8; b++) o[k++] = w[b] > 0 ? sum[b] / w[b] : 0;
      }
      return k - p;
    }
  }

  // 벽을 무작위로 조금씩 옮긴 마당(여러 마당에서 통하는 AI를 미리 훈련할 때 씀)
  function shuffleWalls(walls, r, amount) {
    for (let tries = 0; tries < 20; tries++) {
      const w = walls.map(q => {
        const c = q.slice(); if (r() > amount) return c;
        if (r() < 0.35) { const t = c[2]; c[2] = c[3]; c[3] = t; }
        c[0] = Math.max(-HALF + c[2] / 2, Math.min(HALF - c[2] / 2, c[0] + (r() - 0.5) * 9));
        c[1] = Math.max(-HALF + c[3] / 2, Math.min(HALF - c[3] / 2, c[1] + (r() - 0.5) * 9));
        return c;
      });
      const y = new Yard(w); if (y.openRatio > 0.5) return y;
    }
    return new Yard(walls);
  }

  root.HS = Object.assign(root.HS || {}, {
    ARENA, HALF, RADIUS, CATCH, DT, NS, NH, NA, RAYS, RAY_MAX, VIEW, HALF_FOV, TURNS, ACTIONS, LAYOUT, OBS_S, OBS_H,
    DEFAULT_WALLS, DEFAULT_RULES, Yard, Env, rng, shuffleWalls
  });
});
