// 오늘의 마당: 한국 날짜로 정해지는 마당. 서버 없이 날짜만으로 누구에게나 같은 마당이 나옵니다.
(function (root) {
  'use strict';
  const HS = root.HS, KEY = 'ai-sullae-daily-v1', LIM = HS.HALF, W = 0.8;
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
  const step = (r, a, b) => a + Math.round(r() * (b - a) * 2) / 2, clamp = (v, m) => Math.max(-m, Math.min(m, v));
  // 담장 하나를 마당 안에. L은 긴 쪽
  const bar = (r, L, flat, x, z) => { const w = flat ? L : W, d = flat ? W : L; return [clamp(x, LIM - w / 2), clamp(z, LIM - d / 2), w, d]; };

  const STYLES = [
    ['흩어진 담장', r => { const w = []; for (let i = 0, n = 9 + (r() * 4 | 0); i < n; i++) w.push(bar(r, step(r, 2.5, 5), r() < 0.5, step(r, -9, 9), step(r, -9, 9))); return w; }],
    ['거울 마당', r => { const w = []; for (let i = 0, n = 5 + (r() * 2 | 0); i < n; i++) { const b = bar(r, step(r, 2.5, 5), r() < 0.5, step(r, -8.5, -1.5), step(r, -8.5, 8.5)); w.push(b, [-b[0], b[1], b[2], b[3]]); } return w; }],
    ['바람개비 마당', r => { const w = []; for (let i = 0; i < 3; i++) { let b = bar(r, step(r, 2.5, 5), r() < 0.5, step(r, 1.5, 8.5), step(r, 1.5, 8.5)); for (let k = 0; k < 4; k++) { w.push(b); b = [-b[1], b[0], b[3], b[2]]; } } return w; }],
    ['긴 담장 마당', r => { const w = [], flat = r() < 0.5; for (let i = 0; i < 4; i++) { const at = -6 + i * 4, L = step(r, 6, 9), off = (i % 2 ? 1 : -1) * step(r, 2, 5); w.push(flat ? bar(r, L, true, off, at) : bar(r, L, false, at, off)); } for (let i = 0; i < 3; i++) w.push(bar(r, 2.5, r() < 0.5, step(r, -8, 8), step(r, -8, 8))); return w; }],
    ['돌무더기 마당', r => { const w = []; for (let i = 0, n = 7 + (r() * 3 | 0); i < n; i++) { const a = step(r, 1.5, 2.5), b = step(r, 1.5, 2.5); w.push([clamp(step(r, -8, 8), LIM - a / 2), clamp(step(r, -8, 8), LIM - b / 2), a, b]); } for (let i = 0; i < 3; i++) w.push(bar(r, step(r, 3, 4.5), r() < 0.5, step(r, -8, 8), step(r, -8, 8))); return w; }]
  ];

  // 놀 수 있는 마당인지: 갇힌 칸이 없고, 시작 자리가 넉넉하고, 가운데에서 안 보이는 숨을 곳이 여러 쪽에 있어야 함
  function check(walls) {
    const y = new HS.Yard(walls), N = 40, s = HS.ARENA / N; let free = 0; const hid = [0, 0, 0, 0];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (y.clear(-LIM + (i + 0.5) * s, -LIM + (j + 0.5) * s, HS.RADIUS + 0.03)) free++;
    for (const p of y.spots) if (!y.sees(0, 0, p[0], p[1]) && !y.sees(2, 0, p[0], p[1]) && !y.sees(-2, 0, p[0], p[1])) hid[(p[0] > 0 ? 1 : 0) + (p[1] > 0 ? 2 : 0)]++;
    const all = y.spots.length, share = hid.reduce((a, b) => a + b, 0) / Math.max(1, all), sides = hid.filter(n => n > all * 0.02).length;
    return { ok: all === free && y.near.length >= 40 && share > 0.15 && share < 0.75 && sides >= 3, trapped: free - all, near: y.near.length, share, sides };
  }

  function make(date) {
    const seed = hash('오늘의 마당 ' + date); for (let k = 0; k < 200; k++) { const r = HS.rng((seed + k * 7919) >>> 0), st = STYLES[(r() * STYLES.length) | 0], walls = st[1](r); if (check(walls).ok) return { date, seed, walls, style: st[0], tries: k + 1 }; }
    return { date, seed, walls: HS.DEFAULT_WALLS.map(w => w.slice()), style: '처음 마당', tries: 200 };
  }
  // 한국 시간(UTC+9, 서머타임 없음)의 날짜. 기기가 어느 나라에 있든 같음
  const today = now => new Date((now === undefined ? Date.now() : now) + 9 * 3600e3).toISOString().slice(0, 10);
  const say = date => +date.slice(5, 7) + '월 ' + +date.slice(8) + '일';

  // 그날의 내 기록. 최근 60일만 남김
  class Book {
    constructor(store) { this.store = store; this.all = {}; try { const d = JSON.parse(store.getItem(KEY)); if (d && typeof d === 'object') this.all = d; } catch (e) { /* 처음 */ } }
    get(date) { return this.all[date] || {}; }
    add(date, side, r) {
      const d = this.all[date] || (this.all[date] = {}), o = d[side] || (d[side] = { n: 0, sec: side === 'h' ? 0 : null, got: 0 }); let fresh = false; o.n++;
      if (side === 'h') { if (r.sec > o.sec + 1e-9) { o.sec = r.sec; fresh = true; } o.left = Math.max(o.left || 0, r.win ? 1 : 0); }
      else { if (r.win && (o.sec === null || r.sec < o.sec)) { o.sec = r.sec; fresh = true; } if (r.caught > o.got) { o.got = r.caught; fresh = true; } }
      const keys = Object.keys(this.all).sort(); while (keys.length > 60) delete this.all[keys.shift()]; try { this.store.setItem(KEY, JSON.stringify(this.all)); } catch (e) { /* 저장 못 해도 계속 */ } return fresh;
    }
  }
  const sec = v => (Math.round(v * 10) / 10).toFixed(1).replace('.0', '') + '초', meter = v => { const n = Math.max(0, Math.min(10, Math.floor(v * 10 + 1e-6))); return '■'.repeat(n) + '□'.repeat(10 - n); };
  function share(y, d, url) {
    const L = ['AI 술래잡기 오늘의 마당, ' + say(y.date) + ' (' + y.style + ')'];
    if (d.h) L.push('토끼 ' + meter(d.h.sec / HS.DEFAULT_RULES.roundTime) + ' ' + (d.h.left ? '30초를 끝까지 버텼어요' : sec(d.h.sec) + ' 버텼어요') + ' (' + d.h.n + '판)');
    if (d.s) L.push('도깨비 ' + '●'.repeat(d.s.got) + '○'.repeat(HS.NH - d.s.got) + ' ' + (d.s.sec === null ? d.s.got + '마리 잡았어요' : sec(d.s.sec) + ' 만에 다 잡았어요') + ' (' + d.s.n + '판)');
    L.push(url); return L.join('\n');
  }
  HS.daily = { make, check, today, say, share, Book, STYLES: STYLES.map(s => s[0]) };
})(typeof globalThis !== 'undefined' ? globalThis : self);
