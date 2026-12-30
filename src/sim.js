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

  // 상자(요새 놀이)
  const NB = 3, BOXF = 7, BOX = 1.7;      // 상자 자리 셋, 상자 하나에 관찰값 일곱, 한 변 길이
  const PUSH_H = 0.75, PUSH_S = 0.25, PRY = 0.35; // 상자를 밀 때 느려지는 정도(토끼, 도깨비, 받쳐 둔 상자를 둘이 밀 때)
  // 소리 놀이: 뛰면 이 거리까지 들리고, 살금살금 걸으면 느린 대신 안 들림. 들은 자리는 멀수록 부정확함
  const HEAR = 12, EARF = 4;
  // 속임수 놀이: 토끼마다 가짜 토끼 하나, 연막 하나. 도깨비 눈에는 진짜와 가짜가 섞인 '형체' 여섯으로 보임
  const CLOUD = 1.9, CLOUD_T = 5, STUN = 8, FIG = 6, DECOY = ACTIONS, SMOKE = ACTIONS + 1;
  // 놀이마다 신경망의 입력과 행동 수가 다름. 요새는 열 가지 움직임 x (상자 놓기, 잡기)
  const SPECS = { classic: { id: 'classic', A: ACTIONS, s: OBS_S, h: OBS_H }, fort: { id: 'fort', A: ACTIONS * 2, s: OBS_S + BOXF * NB, h: OBS_H + BOXF * NB }, sound: { id: 'sound', A: TURNS.length * 3, s: OBS_S + EARF * NH + 1, h: OBS_H + EARF * NS + 1 }, trick: { id: 'trick', A: ACTIONS + 2, s: OBS_S + OPP * NH + FIG + 8, h: OBS_H + 2 + 8 + 9 } };
  const specOf = rules => (rules && rules.boxes ? SPECS.fort : rules && rules.hear ? SPECS.sound : rules && rules.trick ? SPECS.trick : SPECS.classic);

  // 관찰값에서 무엇이 어디에 들어 있는지 [시작, 끝)
  const LAYOUT = (side, spec) => {
    const n = side === 's' ? NH : NS, m = (side === 's' ? NS : NH) - 1, a = SELF, b = a + OPP * n, c = b + MATE * m, d = side === 's' ? c + 8 : c;
    return { rays: [0, RAYS], self: [RAYS, SELF], opp: [a, b], mate: [b, c], stale: side === 's' ? [c, d] : null, box: spec && spec.id === 'fort' ? [d, d + BOXF * NB] : null, ear: spec && spec.id === 'sound' ? [d, d + EARF * n] : null, earSize: EARF, trick: spec && spec.id === 'trick' ? [d, d + (side === 's' ? OPP * NH + FIG + 8 : 19)] : null, opps: n, oppSize: OPP, boxSize: BOXF };
  };

  // 처음 배치. [x, z, 가로, 세로]
  const DEFAULT_WALLS = [
    [-5.5, -6, 5, 0.8], [-3.4, -3.8, 0.8, 3.6],
    [5, -6.5, 0.8, 4], [7, -2.5, 3.6, 0.8],
    [-7, 1, 3.4, 0.8], [-4, 5.5, 0.8, 4.4],
    [1.5, 6, 4.4, 0.8], [5.8, 3.6, 0.8, 4],
    [1.2, -7, 0.8, 2.6], [2.2, 2, 2.6, 0.8]
  ];

  // 요새 놀이 마당: 구석방 하나에 문이 둘(또는 하나)
  const T = 0.8, DW = 1.9, outside = [[5, -6.5, T, 4], [7.2, -1.5, 3.2, T], [5.8, 4.2, T, 4], [-4.5, 5.5, T, 4.4], [1.2, 6.4, 4, T]];
  const seg = (a, b) => [(a + b) / 2, b - a];
  const side1 = (() => { const [c, l] = seg(-HALF, -6 - DW / 2), [d, m] = seg(-6 + DW / 2, -2 + T / 2); return [[-2, c, T, l], [-2, d, T, m]]; })();
  const side2 = (() => { const [c, l] = seg(-HALF, -6 - DW / 2), [d, m] = seg(-6 + DW / 2, -2 - T / 2); return [[c, -2, l, T], [d, -2, m, T]]; })();
  const FORT = {
    walls: side1.concat(side2, outside), walls1: side1.concat([[-HALF + (HALF - 2 - T / 2) / 2, -2, HALF - 2 - T / 2, T]], outside),
    boxes: [[-4.6, -6], [-6, -4.6], [2.5, 2.5]], doors: [[-2.35, -6], [-6, -2.35]], den: [-HALF, -2 - T / 2, -HALF, -2 - T / 2]
  };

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

  // 요새 놀이 기본 규칙
  const FORT_RULES = Object.assign({}, DEFAULT_RULES, { boxes: FORT.boxes, den: FORT.den, hideTime: 7 });

  // 소리 놀이: 어두워서 서로 4.5까지만 보임. 점수 규칙은 그대로
  const SOUND_RULES = Object.assign({}, DEFAULT_RULES, { hear: 1, seekerSpeed: 0.92, view: 4.5, hearD: 12, sneak: 0.75 });
  // 요새 놀이를 가르칠 때 쓰는 값. head: 이 비율의 판은 상자가 문 가까이에서 시작(연습에서만), gamma: 더 먼 앞일까지 셈
  const FORT_OPT = { spec: 'fort', head: 0.5, gamma: 0.994 };
  const TRICK_RULES = Object.assign({}, DEFAULT_RULES, { trick: 1, stun: 24, sFake: 1 }), TRICK_OPT = { spec: 'trick', gamma: 0.99, ent: 0.015 };
  const SOUND_OPT = { spec: 'sound', gamma: 0.99, ent: 0.015 };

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
    // 벽은 같고 상자 자리가 덧붙은 사본. 상자는 판마다 움직이므로 판마다 따로 가짐
    withBoxes(m) { const y = Object.create(Yard.prototype); Object.assign(y, this); y.walln = this.n; y.n = this.n + m; y.box = new Float64Array(y.n * 4); y.box.set(this.box); return y; }
    setBox(k, x, z) { const b = (this.walln + k) * 4, h = BOX / 2, B = this.box; B[b] = x - h; B[b + 1] = x + h; B[b + 2] = z - h; B[b + 3] = z + h; }
    // 상자 k를 (x,z)에 놓을 수 있나
    boxFits(k, x, z) {
      const h = BOX / 2, me = this.walln + k, B = this.box; if (Math.abs(x) > HALF - h || Math.abs(z) > HALF - h) return false;
      for (let i = 0, b = 0; i < this.n; i++, b += 4) if (i !== me && x + h > B[b] + 1e-6 && x - h < B[b + 1] - 1e-6 && z + h > B[b + 2] + 1e-6 && z - h < B[b + 3] - 1e-6) return false;
      return true;
    }
    // 여러 출발점에서 걸어서 닿을 수 있는 칸. 칸이 크면 좁은 틈을 막혔다고 잘못 보므로 0.2 간격으로 촘촘히
    reach(from) {
      const N = 100, K = 3, s = ARENA / N, ok = new Uint8Array(N * N), seen = new Uint8Array(N * N), list = [], at = (x, z) => Math.min(N - 1, Math.max(0, ((z + HALF) / s) | 0)) * N + Math.min(N - 1, Math.max(0, ((x + HALF) / s) | 0));
      for (let c = 0; c < N * N; c++) ok[c] = this.clear(-HALF + (c % N + 0.5) * s, -HALF + (((c / N) | 0) + 0.5) * s, RADIUS - 0.08) ? 1 : 0;
      const add = c => { if (ok[c] && !seen[c]) { seen[c] = 1; list.push(c); } };
      for (const [x, z] of from) for (let dx = -K; dx <= K; dx++) for (let dz = -K; dz <= K; dz++) if (Math.abs(x + dx * s) < HALF && Math.abs(z + dz * s) < HALF && this.sees(x, z, x + dx * s, z + dz * s)) add(at(x + dx * s, z + dz * s));
      for (let q = 0; q < list.length; q++) { const c = list[q], i = c % N, j = (c / N) | 0; if (i) add(c - 1); if (i < N - 1) add(c + 1); if (j) add(c - N); if (j < N - 1) add(c + N); }
      return (x, z) => { for (let dx = -K; dx <= K; dx++) for (let dz = -K; dz <= K; dz++) { const u = x + dx * s, v = z + dz * s; if (Math.abs(u) < HALF && Math.abs(v) < HALF && seen[at(u, v)] && this.sees(x, z, u, v)) return true; } return false; };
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
      this.rules = rules; this.rand = rng(seed || 1);
      this.nb = rules.boxes ? rules.boxes.length : 0; this.bx = new Float64Array(NB); this.bz = new Float64Array(NB); this.held = new Int8Array(NA).fill(-1); this.lock = new Uint8Array(NB); this.slid = new Float64Array(NB); this.fixed = false; // fixed: 상자를 못 움직이게(비교 실험용)
      this.hear = !!rules.hear; this.view = rules.view || VIEW; this.loud = new Uint8Array(NA); this.deaf = [false, false]; this.ear = new Float64Array(NA * NH * 4); // 듣는 이마다: 짐작한 x, z, 크기, 지난 시간
      this.trick = !!rules.trick; this.fx = new Float64Array(NH); this.fz = new Float64Array(NH); this.fa = new Float64Array(NH); this.fake = new Uint8Array(NH); // 가짜 토끼: 0 안 씀, 1 서 있음, 2 터짐
      this.cx = new Float64Array(NH); this.cz = new Float64Array(NH); this.ct = new Float64Array(NH).fill(-1); // 연막: -1 안 씀, 0보다 크면 남은 시간, 0 사라짐
      this.memF = new Float64Array(NH * 3); this.visF = new Uint8Array(NS * NH); this.known = new Uint8Array(NH * 2); this.perm = [0, 1, 2, 3, 4, 5]; this.rank = [0, 1, 2, 3, 4, 5]; this.still = new Float64Array(FIG); this.rk = new Float64Array(FIG); this.stun = new Int16Array(NS);
      this.ground = yard;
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
      this.head = 0;                          // 이 확률로 상자가 문 가까이에서 시작(학습용)
      this.scatter = 0;                       // 이 확률로 아무 데서나 시작(학습용)
      this.reset();
    }
    // 새 마당을 주면 상자 자리까지 붙여서 씀
    set ground(y) { this.base = y; this.yard = this.nb ? y.withBoxes(this.nb) : y; for (let k = 0; k < this.nb; k++) this.yard.setBox(k, this.bx[k] || 50 + k * 5, this.bz[k] || 50); }
    // near: 0이면 문 안, 1이면 원래 자리
    placeBoxes(spread, near) {
      const r = this.rand, y = this.yard, L = this.rules.boxes; this.held.fill(-1); this.lock.fill(0);
      for (let k = 0; k < this.nb; k++) y.setBox(k, 50 + k * 5, 50);
      for (let k = 0; k < this.nb; k++) for (let t = 0; t < 40; t++) {
        const w = FORT.doors[k] ? spread : spread * 3, d = near < 1 && FORT.doors[k], u = t > 10 ? 1 : near; let x = (d ? d[0] + (L[k][0] - d[0]) * u : L[k][0]) + (r() - 0.5) * w * (d ? u : 1), z = (d ? d[1] + (L[k][1] - d[1]) * u : L[k][1]) + (r() - 0.5) * w * (d ? u : 1); if (t > 30) { x = (r() - 0.5) * 16; z = (r() - 0.5) * 16; }
        if (y.boxFits(k, x, z) || t === 39) { this.bx[k] = x; this.bz[k] = z; y.setBox(k, x, z); break; }
      }
    }
    reset() {
      const near = this.nb && this.head && this.rand() < this.head ? this.rand() : 1; if (this.nb) { this.placeBoxes(0.8, near); if (near < 0.4 && this.rand() < 0.5) this.lock[0] = this.lock[1] = 1; }
      const r = this.rand, y = this.yard, R = this.rules, any = near === 1 && r() < this.scatter;
      this.t = 0; this.done = false;
      this.hideSteps = any || near < 1 ? Math.floor(r() * R.hideTime / DT) : Math.round(R.hideTime / DT);
      this.maxSteps = this.hideSteps + Math.round(R.roundTime / DT);
      for (let i = 0; i < NA; i++) {
        let p, ok = false;
        const pool = any ? y.spots : i >= NS && R.den ? y.spots : y.near, D = !any && i >= NS && R.den;
        for (let k = 0; k < (this.nb ? 400 : 60) && !ok; k++) {
          p = pool[(r() * pool.length) | 0] || [0, 0]; ok = true;
          if (D && k < 390 && (p[0] < D[0] || p[0] > D[1] || p[1] < D[2] || p[1] > D[3])) { ok = false; continue; }
          if (this.nb && !y.clear(p[0], p[1], RADIUS)) { ok = false; continue; }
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
      this.stale.fill(1); this.loud.fill(0); for (let k = 0; k < this.ear.length; k += 4) { this.ear[k + 2] = 0; this.ear[k + 3] = 99; }
      this.st = { steps: 0, seen: 0, live: 0, bumpS: 0, actS: 0, bumpH: 0, actH: 0, caught: 0, thaws: 0, surv: 0, pair: 0, pairN: 0, idle: 0, endT: 0, safe0: 0, safe: 0, safeN: 0, hold: 0, boxH: 0, boxS: 0, breaks: 0, gait: new Float64Array(15), fakes: 0, fooled: 0, fakeSeen: 0, clouds: 0, tools: 0 }; if (this.trick) { this.fake.fill(0); this.ct.fill(-1); this.known.fill(0); this.still.fill(99); this.memF.fill(0); this.stun.fill(0); for (let k = 5; k > 0; k--) { const j = (r() * (k + 1)) | 0, q = this.perm[k]; this.perm[k] = this.perm[j]; this.perm[j] = q; } } this.wasSafe = 0;
      this.caughtAt = new Float64Array(NH).fill(-1);
      this.events.length = 0;
      this.look();
    }
    get hiding() { return this.t < this.hideSteps; }
    // 벽과 연막에 막히지 않고 보이나
    sight(x0, z0, x1, z1) {
      if (this.trick) for (let k = 0; k < NH; k++) if (this.ct[k] > 0) { const dx = x1 - x0, dz = z1 - z0, u = Math.max(0, Math.min(1, ((this.cx[k] - x0) * dx + (this.cz[k] - z0) * dz) / (dx * dx + dz * dz + 1e-9))), px = x0 + dx * u - this.cx[k], pz = z0 + dz * u - this.cz[k]; if (px * px + pz * pz < CLOUD * CLOUD && dx * dx + dz * dz > 1.7) return false; }
      return this.yard.sees(x0, z0, x1, z1);
    }
    // 도깨비가 가짜 토끼를 보고 있나
    lookFakes(open) {
      const X = this.x, Z = this.z, A = this.a; this.visF.fill(0);
      for (let k = 0; k < NH; k++) { this.memF[k * 3 + 2] += DT; if (this.fake[k] !== 1) continue; let v = 0;
        for (let s = 0; s < NS && open; s++) { const dx = this.fx[k] - X[s], dz = this.fz[k] - Z[s], d = Math.sqrt(dx * dx + dz * dz); if (d > this.view || !this.sight(X[s], Z[s], this.fx[k], this.fz[k])) continue; if (d < NEAR || (dx * Math.cos(A[s]) + dz * Math.sin(A[s])) / d > Math.cos(HALF_FOV)) v = this.visF[s * NH + k] = 1; }
        if (v) { if (!this.known[NH + k]) this.st.fakeSeen++; this.known[NH + k] = 1; this.memF[k * 3] = this.fx[k]; this.memF[k * 3 + 1] = this.fz[k]; this.memF[k * 3 + 2] = 0; } }
      for (let h = 0; h < NH; h++) { this.still[h] += DT; if (this.memS[h * 3 + 2] === 0 && open) { this.known[h] = 1; if (this.moved[NS + h] > 0.1) this.still[h] = 0; } } // 움직이는 것을 본 지 얼마나 됐나
    }
    look() {
      const y = this.yard, X = this.x, Z = this.z, A = this.a, open = !this.hiding;
      for (let s = 0; s < NS; s++) for (let h = 0; h < NH; h++) {
        const k = s * NH + h, j = NS + h; this.vis[k] = 0; this.spot[k] = 0;
        if (this.out[j]) continue;
        const dx = X[j] - X[s], dz = Z[j] - Z[s], d = Math.sqrt(dx * dx + dz * dz);
        if (d > this.view || !this.sight(X[s], Z[s], X[j], Z[j])) { if (d < (this.hear ? 1.2 : NEAR)) { this.spot[k] = 1; if (open) this.vis[k] = 2; } continue; }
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
      if (this.trick) this.lookFakes(open);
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
          const q = A[s] + r * 2 * Math.PI / RAYS, L = Math.min(this.view, this.rayBuf[s * RAYS + r]), cx = Math.cos(q), cz = Math.sin(q);
          for (let d = 0; d < L; d += 1) {
            const i = Math.min(CELLS - 1, Math.max(0, ((X[s] + cx * d + HALF) / CELL) | 0)), j = Math.min(CELLS - 1, Math.max(0, ((Z[s] + cz * d + HALF) / CELL) | 0));
            S[j * CELLS + i] = 0;
          }
        }
      }
    }
    // 뛰는 상대의 발소리. 벽 너머에서도 들리지만 자리는 대충만 앎
    listen() {
      const X = this.x, Z = this.z, E = this.ear, r = this.rand;
      for (let i = 0; i < NA; i++) { const s = i < NS, off = s ? NS : 0, n = s ? NH : NS; for (let q = 0; q < n; q++) { const k = (i * NH + q) * 4, j = off + q; E[k + 3] += DT; if (!this.loud[j] || this.out[i] || this.out[j]) continue; const d = Math.hypot(X[j] - X[i], Z[j] - Z[i]); if (d > (this.rules.hearD || HEAR)) continue; E[k] = X[j] + (r() - 0.5) * d * 0.4; E[k + 1] = Z[j] + (r() - 0.5) * d * 0.4; E[k + 2] = 1 - d / (this.rules.hearD || HEAR); E[k + 3] = 0; } }
    }
    seen(h) { for (let s = 0; s < NS; s++) if (this.vis[s * NH + h] === 1) return true; return false; }

    // act: 캐릭터 5명의 행동 번호. 술래 0,1 다음이 도망자 0,1,2
    step(act) {
      const R = this.rules, y = this.yard, X = this.x, Z = this.z, A = this.a, rew = this.rew, st = this.st;
      rew.fill(0); this.events.length = 0;
      const hiding = this.hiding; if (this.nb) this.want = [0, 0, 0, 0, 0];
      const before = new Float64Array(NS).fill(-1), who = new Int8Array(NS).fill(-1);
      for (let s = 0; s < NS; s++) for (let h = 0; h < NH; h++) if (this.vis[s * NH + h] === 1) {
        const d = Math.hypot(X[NS + h] - X[s], Z[NS + h] - Z[s]);
        if (who[s] < 0 || d < before[s]) { who[s] = h; before[s] = d; }
      }
      for (let i = 0; i < NA; i++) {
        this.bump[i] = 0; this.moved[i] = 0;
        if (this.out[i] || (i < NS && hiding)) continue;
        if (this.trick) { if (i < NS && this.stun[i] > 0) { this.stun[i]--; continue; } if (act[i] >= ACTIONS) { if (i >= NS) this.use(i - NS, act[i]); continue; } }
        const mv = act[i] % ACTIONS, gait = this.hear ? act[i] % 3 : 0, go = this.hear ? gait > 0 : mv % 2, turn = TURNS[this.hear ? (act[i] / 3) | 0 : (mv / 2) | 0]; this.loud[i] = 0;
        A[i] += turn; if (A[i] > Math.PI) A[i] -= 2 * Math.PI; else if (A[i] < -Math.PI) A[i] += 2 * Math.PI;
        const full = 3.6 * (i < NS ? R.seekerSpeed : 1) * DT, v = this.hear ? full * (gait === 2 ? 1 : gait ? R.sneak : 0) : full;
        if (this.nb) { this.want[i] = go ? v : 0; this.grab(i, act[i] >= ACTIONS); continue; }
        if (go) {
          const ox = X[i], oz = Z[i];
          X[i] += Math.cos(A[i]) * v; Z[i] += Math.sin(A[i]) * v;
          this.settle(i, ox, oz);
          const m = Math.hypot(X[i] - ox, Z[i] - oz);
          this.moved[i] = m / full; if (m < v * 0.5) this.bump[i] = 1; if (gait === 2) this.loud[i] = 1;
        }
      }
      if (this.nb) this.moveAll(hiding);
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
          if (this.stun[s] > 0) continue;
          if (Math.hypot(X[j] - X[s], Z[j] - Z[s]) < CATCH && y.sees(X[s], Z[s], X[j], Z[j])) {
            this.out[j] = 1; this.held[j] = -1; this.caughtAt[h] = this.t; st.caught++;
            for (let q = 0; q < NS; q++) rew[q] += (q === s ? 2 : 1) * R.sCatch;
            rew[j] -= 3 * R.hCaught;
            for (let q = 0; q < NH; q++) if (q !== h && !this.out[NS + q]) rew[NS + q] -= 0.4 * R.hCaught;
            this.events.push({ type: 'catch', s, h });
            break;
          }
        }
      }
      if (this.trick) { // 가짜를 건드리면 펑 터지고 도깨비는 잠깐 멈춤
        for (let k = 0; k < NH; k++) { if (this.ct[k] > 0) this.ct[k] = Math.max(0, this.ct[k] - DT); if (hiding || this.fake[k] !== 1) continue; for (let s = 0; s < NS; s++) if (!this.stun[s] && Math.hypot(this.fx[k] - X[s], this.fz[k] - Z[s]) < CATCH && y.sees(X[s], Z[s], this.fx[k], this.fz[k])) { this.fake[k] = 2; this.stun[s] = this.rules.stun || STUN; rew[s] -= R.sFake || 0; if (this.known[NH + k]) st.fooled++; this.events.push({ type: 'pop', s, h: k, x: this.fx[k], z: this.fz[k] }); break; } }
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
      this.look(); if (this.hear) { this.listen(); this.gaits(act, hiding); }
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
      if (this.nb && live && (this.t === this.hideSteps || (!hiding && this.watch && this.t % 16 === 0))) this.fort(live);
      if (live === 0 || this.t >= this.maxSteps) {
        this.done = true; this.win = live === 0 ? 's' : 'h'; st.left = live; st.endT = this.t;
      }
      return this.done;
    }
    // 토끼 h가 도구를 씀
    use(h, a) {
      const j = NS + h; if (a === DECOY && !this.fake[h]) { this.fake[h] = 1; this.fx[h] = this.x[j]; this.fz[h] = this.z[j]; this.fa[h] = this.a[j]; this.st.fakes++; this.events.push({ type: 'fake', h, x: this.x[j], z: this.z[j] }); }
      else if (a === SMOKE && this.ct[h] < 0) { this.ct[h] = CLOUD_T; this.cx[h] = this.x[j]; this.cz[h] = this.z[j]; this.st.clouds++; this.events.push({ type: 'smoke', h, x: this.x[j], z: this.z[j] }); }
    }
    // 도깨비 i에게 보여 줄 순서: 지금 보이는 것, 방금 움직인 것, 가까운 것부터. 눈에 보이는 것만 쓰고, 같으면 판마다 섞은 순서
    order(i) {
      const K = this.rk, out = this.rank; for (let u = 0; u < FIG; u++) { const f = out[u] = this.perm[u], real = f < NH, q = real ? f : f - NH; if (!this.known[f] || (real ? this.out[NS + q] && !this.rules.thaw : this.fake[q] === 2)) { K[f] = 1e6 + u; continue; } const m = real ? this.memS : this.memF, d = Math.hypot(m[q * 3] - this.x[i], m[q * 3 + 1] - this.z[i]); K[f] = (m[q * 3 + 2] === 0 ? 0 : 1e4) + (this.still[f] < 1 ? 0 : 1e3) + d + u * 1e-7; }
      return out.sort((a, b) => K[a] - K[b]);
    }
    // 도깨비 i가 보는 형체 f(0에서 2는 진짜, 3에서 5는 가짜). 한 번도 못 봤으면 모두 0
    figure(i, f, o, k, x, z, c, s) {
      const real = f < NH, q = real ? f : f - NH, gone = real ? this.out[NS + q] && !this.rules.thaw : this.fake[q] === 2; if (gone || !this.known[f]) { for (let e = 0; e < OPP; e++) o[k++] = 0; if (gone) o[k - 1] = 1; return; }
      const m = real ? this.memS : this.memF, dx = m[q * 3] - x, dz = m[q * 3 + 1] - z, d = Math.sqrt(dx * dx + dz * dz), g = 1 / (d + 0.5), age = m[q * 3 + 2], a = real ? this.a[NS + q] : this.fa[q];
      o[k++] = (real ? this.vis[i * NH + q] : this.visF[i * NH + q]) ? 1 : 0; o[k++] = (dx * c + dz * s) * g; o[k++] = (-dx * s + dz * c) * g; o[k++] = 2 / (1 + d); o[k++] = d / ARENA; o[k++] = Math.min(1, age / 8); o[k++] = age === 0 ? Math.cos(a - this.a[i]) : 0; o[k++] = age === 0 ? Math.sin(a - this.a[i]) : 0; o[k++] = real && this.out[NS + q] ? 1 : 0;
    }
    clouds(o, k, x, z, c, s) { // 가까운 연막 둘
      const L = [0, 1, 2].filter(q => this.ct[q] > 0).map(q => { const dx = this.cx[q] - x, dz = this.cz[q] - z; return [Math.sqrt(dx * dx + dz * dz), dx, dz, this.ct[q]]; }).sort((a, b) => a[0] - b[0]);
      for (let q = 0; q < 2; q++) { const w = L[q]; if (!w) { for (let e = 0; e < 4; e++) o[k++] = 0; continue; } const g = 1 / (w[0] + 0.5); o[k++] = (w[1] * c + w[2] * s) * g; o[k++] = (-w[1] * s + w[2] * c) * g; o[k++] = 2 / (1 + w[0]); o[k++] = w[3] / CLOUD_T; } return k;
    }
    // 발걸음 통계: 토끼가 도깨비 가까이(6 안), 멀리(10 밖)에서, 들키지 않았을 때와 들켰을 때 얼마나 뛰나
    gaits(act, hiding) {
      const g = this.st.gait; for (let h = 0; h < NH; h++) { const j = NS + h; if (this.out[j]) continue; let d = 99; for (let s = 0; s < NS; s++) d = Math.min(d, Math.hypot(this.x[s] - this.x[j], this.z[s] - this.z[j])); const k = (hiding ? 0 : this.seen(h) ? 9 : d < 6 ? 3 : 6) + act[j] % 3; g[k]++; }
      if (!hiding) for (let s = 0; s < NS; s++) g[12 + act[s] % 3]++;
    }
    // 도깨비가 걸어서 닿을 수 없는 토끼가 몇이나 되나 (요새가 정말 막혔는지)
    safeCount() { const can = this.yard.reach([[this.x[0], this.z[0]], [this.x[1], this.z[1]]]); let n = 0; for (let h = 0; h < NH; h++) if (!this.out[NS + h] && !can(this.x[NS + h], this.z[NS + h])) n++; return n; }
    fort(live) { const n = this.safeCount(), st = this.st; if (this.t === this.hideSteps) st.safe0 = n / NH; st.safe += n / live; st.safeN++; if (this.wasSafe && !n) st.breaks++; this.wasSafe = n; }
    // 캐릭터에서 상자 k의 가장 가까운 점까지 [거리, 그쪽 방향]
    toBox(i, k) { const h = BOX / 2, dx = Math.max(this.bx[k] - h, Math.min(this.x[i], this.bx[k] + h)) - this.x[i], dz = Math.max(this.bz[k] - h, Math.min(this.z[i], this.bz[k] + h)) - this.z[i], d = Math.sqrt(dx * dx + dz * dz) || 1e-6; return [d, dx / d, dz / d]; }
    // 토끼가 잡았다 놓은 상자는 받쳐 둔 상자가 되어, 도깨비 하나로는 안 밀림
    // 상자가 아직 문을 막고 있나
    toDoor(k) { return FORT.doors.some(d => Math.abs(this.bx[k] - d[0]) < 1.1 && Math.abs(this.bz[k] - d[1]) < 1.1); }
    grab(i, on) {
      if (!on || this.fixed) { if (i >= NS && this.held[i] >= 0) this.lock[this.held[i]] = 1; this.held[i] = -1; return; }
      if (this.held[i] >= 0) { if (this.toBox(i, this.held[i])[0] < RADIUS + 0.6) return; this.held[i] = -1; }
      let bd = RADIUS + 0.35; const c = Math.cos(this.a[i]), s = Math.sin(this.a[i]);
      for (let k = 0; k < this.nb; k++) { const [d, x, z] = this.toBox(i, k); if (d < bd && x * c + z * s > 0.2) { bd = d; this.held[i] = k; } }
    }
    // 상자를 (dx,dz)만큼. 문틀에 살짝 걸리면 비스듬히 미끄러져 들어감
    slide(k, dx, dz) {
      const y = this.yard, x0 = this.bx[k], z0 = this.bz[k]; let x = x0, z = z0;
      for (const f of [1, 0.5, 0.2]) if (dx && y.boxFits(k, x + dx * f, z)) { x += dx * f; break; } else if (f === 0.2 && dx) for (const n of [0.12, -0.12, 0.24, -0.24, 0.36, -0.36]) if (y.boxFits(k, x + dx, z + n) && y.boxFits(k, x, z + Math.sign(n) * 0.12)) { z += Math.sign(n) * 0.12; break; }
      for (const f of [1, 0.5, 0.2]) if (dz && y.boxFits(k, x, z + dz * f)) { z += dz * f; break; } else if (f === 0.2 && dz) for (const n of [0.12, -0.12, 0.24, -0.24, 0.36, -0.36]) if (y.boxFits(k, x + n, z + dz) && y.boxFits(k, x + Math.sign(n) * 0.12, z)) { x += Math.sign(n) * 0.12; break; }
      this.bx[k] = x; this.bz[k] = z; y.setBox(k, x, z); return [x - x0, z - z0];
    }
    // 상자가 있는 마당의 움직임. 토끼가 잡고 버티면 도깨비 하나로는 못 밀고, 둘이면 천천히 밀림
    moveAll(hiding) {
      this.slid.fill(0);
      const X = this.x, Z = this.z, A = this.a, W = this.want, held = this.held, touch = new Int8Array(NA).fill(-1), st = this.st, y = this.yard;
      for (let i = 0; i < NA; i++) if (!this.out[i] && held[i] < 0 && W[i] && !this.fixed) for (let k = 0; k < this.nb; k++) { const [d, x, z] = this.toBox(i, k); if (d < RADIUS + 0.06 && x * Math.cos(A[i]) + z * Math.sin(A[i]) > 0.35) touch[i] = k; }
      for (let k = 0; k < this.nb; k++) {
        const F = [[0, 0, 0], [0, 0, 0]]; // 도깨비, 토끼: 힘, 방향 x, z
        for (let i = 0; i < NA; i++) {
          if (this.out[i] || (i < NS && hiding)) continue; const g = F[i < NS ? 0 : 1], h = held[i] === k; if (!h && (touch[i] !== k || (i >= NS && this.lock[k]))) continue; // 받쳐 둔 상자는 토끼도 잡아야 움직임
          if (h) { if (i >= NS || W[i]) g[0]++; g[1] += Math.cos(A[i]) * W[i]; g[2] += Math.sin(A[i]) * W[i]; }
          else { const [, x, z] = this.toBox(i, k); g[0]++; if (Math.abs(x) >= Math.abs(z)) g[1] += Math.sign(x) * W[i]; else g[2] += Math.sign(z) * W[i]; }
        }
        const [S, H] = F; let dx = 0, dz = 0; if (S[0] && this.lock[k]) H[0]++;
        if (S[0] && H[0]) { const n = S[0] - H[0]; if (n > 0) { const p = PUSH_S * n * (this.lock[k] ? PRY : 1); dx = S[1] / S[0] * p; dz = S[2] / S[0] * p; } else if (n < 0) { dx = H[1] / H[0] * PUSH_S * -n; dz = H[2] / H[0] * PUSH_S * -n; } }
        else if (S[0]) { dx = S[1] * PUSH_S; dz = S[2] * PUSH_S; } else if (H[0]) { dx = H[1] / H[0] * PUSH_H; dz = H[2] / H[0] * PUSH_H; }
        if (!dx && !dz) continue;
        const sx = X.slice(), sz = Z.slice(), bx = this.bx[k], bz = this.bz[k], [mx, mz] = this.slide(k, dx, dz); if (!mx && !mz) continue;
        for (let i = 0; i < NA; i++) if (!this.out[i] && held[i] === k) { X[i] += mx; Z[i] += mz; }
        let bad = false; for (let i = 0; i < NA && !bad; i++) if (!this.out[i]) { this.push(i); bad = !y.clear(X[i], Z[i], RADIUS - 0.08); }
        if (bad) { X.set(sx); Z.set(sz); this.bx[k] = bx; this.bz[k] = bz; y.setBox(k, bx, bz); continue; } // 누군가 끼면 안 움직임
        const m = this.slid[k] = Math.hypot(mx, mz); if (H[0] && !(S[0] > H[0])) st.boxH += m; else { st.boxS += m; if (S[0] && !this.toDoor(k)) this.lock[k] = 0; }
        for (let i = 0; i < NA; i++) if (held[i] === k && W[i]) this.moved[i] = Math.min(1, m / W[i]);
      }
      for (let i = 0; i < NA; i++) {
        if (this.out[i] || (i < NS && hiding)) continue; if (held[i] >= 0) { if (i >= NS) st.hold++; continue; } const v = W[i]; if (!v) continue;
        const ox = X[i], oz = Z[i]; X[i] += Math.cos(A[i]) * v; Z[i] += Math.sin(A[i]) * v; this.settle(i, ox, oz);
        const m = Math.hypot(X[i] - ox, Z[i] - oz); this.moved[i] = Math.min(1, m / v); if (m < v * 0.5 && touch[i] < 0) this.bump[i] = 1;
      }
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
      if (this.trick && seeker) this.order(i); if (this.trick && seeker) for (let q = 0; q < NH; q++) { this.figure(i, this.rank[q], o, k, x, z, c, s); k += OPP; }
      else for (let q = 0; q < n; q++) {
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
      if (this.trick) {
        if (seeker) { for (let q = NH; q < FIG; q++) { this.figure(i, this.rank[q], o, k, x, z, c, s); k += OPP; } for (let q = 0; q < FIG; q++) { const f = this.rank[q]; o[k++] = this.known[f] ? Math.max(0, 1 - this.still[f] / 3) : 0; } k = this.clouds(o, k, x, z, c, s); } // 형체마다 움직이는 것을 본 지 얼마나 됐나: 방금 1, 3초 넘었거나 한 번도 못 봤으면 0
        else {
          const h = i - NS; o[k++] = this.fake[h] ? 0 : 1; o[k++] = this.ct[h] < 0 ? 1 : 0; k = this.clouds(o, k, x, z, c, s);
          for (let q = 0; q < NH; q++) { const u = (h + q) % NH; if (this.fake[u] !== 1) { o[k++] = 0; o[k++] = 0; o[k++] = 0; continue; } const dx = this.fx[u] - x, dz = this.fz[u] - z, d = Math.sqrt(dx * dx + dz * dz), g = 1 / (d + 0.5); o[k++] = (dx * c + dz * s) * g; o[k++] = (-dx * s + dz * c) * g; o[k++] = 2 / (1 + d); }
        }
      }
      if (this.hear) { // 들린 발소리: 크기, 방향, 지난 시간. 마지막은 지금 내가 소리를 내고 있는지
        for (let q = 0; q < n; q++) {
          const e = (i * NH + q) * 4, age = this.ear[e + 3]; if (age > 4 || this.deaf[seeker ? 0 : 1] || (this.out[off + q] && !R.thaw)) { for (let u = 0; u < EARF; u++) o[k++] = 0; continue; }
          const dx = this.ear[e] - x, dz = this.ear[e + 1] - z, f = 1 / (Math.sqrt(dx * dx + dz * dz) + 0.5); o[k++] = this.ear[e + 2] * (1 - age / 4); o[k++] = (dx * c + dz * s) * f; o[k++] = (-dx * s + dz * c) * f; o[k++] = 1 - age / 4;
        }
        o[k++] = this.loud[i];
      }
      if (this.nb) for (let q = 0; q < NB; q++) { // 상자 위치는 늘 알고 있음
        if (q >= this.nb) { for (let e = 0; e < BOXF; e++) o[k++] = 0; continue; }
        const dx = this.bx[q] - x, dz = this.bz[q] - z, d = Math.sqrt(dx * dx + dz * dz), f = 1 / (d + 0.5); let mate = 0, foe = 0;
        for (let j = 0; j < NA; j++) if (j !== i && this.held[j] === q) { if ((j < NS) === seeker) mate = 1; else foe = 1; }
        o[k++] = (dx * c + dz * s) * f; o[k++] = (-dx * s + dz * c) * f; o[k++] = 2 / (1 + d); o[k++] = this.held[i] === q ? 1 : 0; o[k++] = mate; o[k++] = foe; o[k++] = this.lock[q];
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
    BOX, NB, SPECS, specOf, FORT, FORT_RULES, FORT_OPT, SOUND_RULES, SOUND_OPT, TRICK_RULES, TRICK_OPT, DECOY, SMOKE, CLOUD, CLOUD_T, HEAR, DEFAULT_WALLS, DEFAULT_RULES, Yard, Env, rng, shuffleWalls
  });
});
