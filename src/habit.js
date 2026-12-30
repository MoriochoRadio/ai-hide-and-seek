// 내 버릇을 외우는 도깨비: 사람이 어디에 숨었는지 이 브라우저에 적어 두고, 자주 숨은 곳부터 도깨비 기억에 넣어 줍니다.
// 신경망은 바뀌지 않습니다. 최근 판을 센 횟수일 뿐이고, 도깨비는 이것을 "마지막으로 본 자리"로 받아들입니다.
(function (root) {
  'use strict';
  const HS = root.HS, KEY = 'ai-sullae-habit-v1', KEEP = 20, NEAR = 2.6, MAX = 4;
  const half = v => Math.round(v * 2) / 2;

  HS.Habit = class {
    constructor(store) { this.store = store; this.all = {}; try { const d = JSON.parse(store.getItem(KEY)); if (d && typeof d === 'object') for (const k in d) if (Array.isArray(d[k])) this.all[k] = d[k].filter(r => Array.isArray(r) && r.length && r.every(p => isFinite(p[0]) && isFinite(p[1]))).slice(-KEEP); } catch (e) { /* 처음이거나 못 읽음 */ } }
    rounds(tag) { return this.all[tag] || []; }
    save() { try { this.store.setItem(KEY, JSON.stringify(this.all)); } catch (e) { /* 저장 못 해도 계속 */ } }
    // 한 판에서 숨어 있던 자리들. 최근 스무 판만 남겨서, 버릇이 바뀌면 도깨비도 따라 바뀜
    add(tag, points) { if (!points.length) return; const L = this.all[tag] || (this.all[tag] = []); L.push(points.map(p => [half(p[0]), half(p[1])])); if (L.length > KEEP) L.splice(0, L.length - KEEP); this.save(); }
    clear() { this.all = {}; try { this.store.removeItem(KEY); } catch (e) { /* 저장소가 없음 */ } }
    // 자주 숨은 곳을 많은 순서로. n은 거기 숨은 판 수. 두 판 이상이어야 버릇으로 침
    spots(tag) {
      const L = this.rounds(tag), pts = L.flat(), used = new Set(), out = [], near = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) <= NEAR;
      while (out.length < MAX) {
        let best = null; for (const p of pts) { if (used.has(p)) continue; let n = 0; for (const r of L) if (r.some(q => !used.has(q) && near(p, q))) n++; if (!best || n > best.n) best = { p, n }; }
        if (!best || best.n < 2) break;
        const g = pts.filter(q => !used.has(q) && near(best.p, q)); g.forEach(q => used.add(q)); let c = g[0], cd = 1e9; const mx = g.reduce((a, q) => a + q[0], 0) / g.length, mz = g.reduce((a, q) => a + q[1], 0) / g.length;
        for (const q of g) { const d = Math.hypot(q[0] - mx, q[1] - mz); if (d < cd) { cd = d; c = q; } } // 담장 속이 아니라 실제로 섰던 자리로
        out.push({ x: c[0], z: c[1], n: best.n, of: L.length });
      }
      return out;
    }
  };

  // 한 판 동안 숨은 자리를 적는 수첩: 다 센 순간의 자리와, 3초 넘게 머문 자리
  HS.Trail = class {
    constructor() { this.points = []; this.at = null; this.stay = 0; }
    step(env, h) {
      const j = HS.NS + h; if (env.hiding || env.out[j]) return; const x = env.x[j], z = env.z[j];
      if (!this.at) { this.points.push([x, z]); this.at = [x, z]; return; }
      if (Math.hypot(x - this.at[0], z - this.at[1]) < 1.2) { this.stay += HS.DT; if (this.stay >= 3 && !this.points.some(p => Math.hypot(p[0] - x, p[1] - z) < 1.5) && this.points.length < 6) this.points.push([x, z]); } else { this.at = [x, z]; this.stay = 0; }
    }
  };

  // 토끼 h를 모를 때만 짐작한 자리를 도깨비 기억에 적음. 가서 보고 없으면 다음 자리로
  HS.Hunt = class {
    constructor(spots, h) { this.spots = spots.map(s => Object.assign({ at: -1e9 }, s)); this.h = h; this.hint = null; this.since = 0; this.tried = []; }
    step(env) {
      const h = this.h, m = env.memS, a = h * 3; if (env.hiding || env.done || env.out[HS.NS + h] || !this.spots.length) { this.hint = null; return; }
      const t = env.t * HS.DT;
      if (m[a + 2] === 0) { this.hint = null; this.found = true; return; } // 진짜로 보고 있음
      if (this.hint) {
        const p = this.hint; let seen = t - this.since > 7; for (let s = 0; s < HS.NS; s++) { const d = Math.hypot(env.x[s] - p.x, env.z[s] - p.z); if (d < 1.5 || (d < 4 && env.yard.sees(env.x[s], env.z[s], p.x, p.z))) seen = true; }
        if (!seen) { m[a + 2] = Math.min(m[a + 2], 2); return; } p.at = t; this.hint = null;
      } else if (this.found && m[a + 2] < 3) return; // 방금 놓쳤으면 본 자리를 먼저 뒤짐
      const next = this.spots.filter(p => t - p.at > 12)[0]; if (!next) return;
      this.hint = next; this.since = t; m[a] = next.x; m[a + 1] = next.z; m[a + 2] = 1; if (env.known) env.known[h] = 1; if (!this.tried.includes(next)) this.tried.push(next);
    }
  };

  // 위에서 본 마당의 아홉 구역 이름
  HS.zone = (x, z) => { const c = x < -3.4 ? 0 : x > 3.4 ? 2 : 1, r = z < -3.4 ? 0 : z > 3.4 ? 2 : 1; return [['왼쪽 위 구석', '위쪽 가운데', '오른쪽 위 구석'], ['왼쪽 가운데', '한가운데', '오른쪽 가운데'], ['왼쪽 아래 구석', '아래쪽 가운데', '오른쪽 아래 구석']][r][c]; };
})(typeof globalThis !== 'undefined' ? globalThis : self);
