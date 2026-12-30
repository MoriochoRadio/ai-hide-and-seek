// 직접 뛰기: 조작을 AI와 똑같은 행동 번호로 바꾸고, 기록을 남깁니다.
(function (root) {
  'use strict';
  const HS = root.HS, KEY = 'ai-sullae-best-v1', STAY = 4; // 돌지 않고 멈춤
  const turn = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };

  // 가고 싶은 방향(want, 없으면 null)에 가장 가까운 행동. AI도 이 열 가지 안에서만 고릅니다.
  HS.steer = (angle, want) => {
    if (want === null || !isFinite(want)) return STAY;
    const d = turn(angle, want); let k = 0; HS.TURNS.forEach((t, j) => { if (Math.abs(t - d) < Math.abs(HS.TURNS[k] - d)) k = j; });
    return k * 2 + (Math.abs(d) < 1.7 ? 1 : 0); // 거의 뒤로 돌 때는 제자리에서 먼저 돎
  };

  // 눈높이(밤 모드)에서는 왼쪽, 오른쪽이 도는 것이고 위가 앞으로. 역시 같은 열 가지 행동만 씀
  HS.drive = (pad, angle) => {
    const K = Object.assign({}, pad.keys, pad.tap), t = pad.stick, x = t ? t.dx : 0, y = t ? t.dy : 0; const go = !!K.u || y < -18; let side = (K.r ? 1 : 0) - (K.l ? 1 : 0), fast = false; pad.tap = {};
    if (Math.abs(x) > 22) { side = Math.sign(x); fast = Math.abs(x) > 60; }
    if (K.d && !pad.back) { pad.back = true; pad.aim = angle + Math.PI; } if (!pad.keys.d) pad.back = false; // 아래: 뒤로 돌기
    if (side) { pad.aim = null; pad.turning++; if (!t) fast = pad.turning > 3 && pad.turning % 2 === 0; return (side > 0 ? (fast ? 4 : 3) : (fast ? 0 : 1)) * 2 + (go ? 1 : 0); }
    pad.turning = 0;
    if (pad.aim !== null) { const d = turn(angle, pad.aim); if (Math.abs(d) < 0.1) pad.aim = null; else return (Math.abs(d) > 0.34 ? (d > 0 ? 4 : 0) : (d > 0 ? 3 : 1)) * 2 + (go && Math.abs(d) < 1.7 ? 1 : 0); }
    return STAY + (go ? 1 : 0);
  };

  // 키보드와 화면 끌기를 한 방향으로
  HS.Pad = class {
    constructor() { this.keys = {}; this.tap = {}; this.stick = null; this.grab = false; this.sneak = false; this.tool = 0; this.aim = null; this.turning = 0; this.back = false; }
    static code(c) { return { ArrowUp: 'u', KeyW: 'u', ArrowDown: 'd', KeyS: 'd', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' }[c]; }
    // tap: 한 걸음(1/8초)보다 짧게 눌러도 놓치지 않게
    key(code, down) { const k = HS.Pad.code(code); if (!k) return false; if (down && !this.keys[k]) this.tap[k] = true; this.keys[k] = down; return true; }
    clear() { this.keys = {}; this.tap = {}; this.stick = null; this.grab = false; this.sneak = false; this.tool = 0; this.aim = null; this.turning = 0; this.back = false; }
    // 화면 기준 방향을 마당 기준 각도로 (az: 카메라가 도는 각도)
    want(az) {
      const K = this.keys; let x = (K.r ? 1 : 0) - (K.l ? 1 : 0), y = (K.u ? 1 : 0) - (K.d ? 1 : 0);
      if (this.stick && Math.hypot(this.stick.dx, this.stick.dy) > 10) { x = this.stick.dx; y = -this.stick.dy; }
      if (!x && !y) return null; return Math.atan2(-Math.cos(az) * y - Math.sin(az) * x, -Math.sin(az) * y + Math.cos(az) * x);
    }
  };

  HS.Records = class {
    constructor(store) { this.store = store; this.tag = ''; this.all = {}; try { const d = JSON.parse(store.getItem(KEY)); if (d && typeof d === 'object') this.all = d; } catch (e) { /* 기록이 없거나 못 읽음 */ } }
    id(side, games, fog) { return this.tag + side + '|' + games + '|' + (fog === 2 ? 'night' : fog ? 1 : 0); }
    get(side, games, fog) { return this.all[this.id(side, games, fog)] || null; }
    // r: { win, sec, caught }. 새 기록이면 true
    add(side, games, fog, r) {
      const id = this.id(side, games, fog), o = this.all[id] || { n: 0, wins: 0, best: side === 'h' ? 0 : null, most: 0 }; let fresh = false; o.n++;
      if (side === 'h') { if (r.sec > o.best + 1e-9) { o.best = r.sec; fresh = true; } } else { if (r.win && (o.best === null || r.sec < o.best)) { o.best = r.sec; fresh = true; } if (r.caught > o.most) { o.most = r.caught; if (o.best === null) fresh = true; } }
      if (r.win) o.wins++; this.all[id] = o; try { this.store.setItem(KEY, JSON.stringify(this.all)); } catch (e) { /* 저장 못 해도 계속 */ } return fresh;
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
