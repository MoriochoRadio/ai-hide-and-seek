// WebGL이 없는 컴퓨터용: 같은 마당을 위에서 본 평면으로 그립니다. render.js와 쓰는 법이 같습니다.
(function (root) {
  'use strict';
  const HS = root.HS;
  HS.makeFlat = function (canvas) {
    const g = canvas.getContext('2d'); if (!g) throw new Error('2d 화면도 켤 수 없음');
    const view = { az: 0, el: 1.5, dist: 1, tx: 0, tz: 0, follow: -1, play: false, night: false }, pos = Array.from({ length: HS.NA }, () => ({ x: 0, z: 0, a: 0, hide: false })), puffs = [], waves = [];
    let W = 800, H = 600, R = 1, walls = [], sel = -1, dark = false, S = 30, cx = 0, cz = 0, first = true;
    const X = (x, z) => W / 2 + ((x - cx) * Math.cos(view.az) - (z - cz) * Math.sin(view.az)) * S, Y = (x, z) => H / 2 + 10 + ((x - cx) * Math.sin(view.az) + (z - cz) * Math.cos(view.az)) * S;
    const ground = (px, py) => { const u = (px - W / 2) / S, v = (py - H / 2 - 10) / S; return [cx + u * Math.cos(view.az) + v * Math.sin(view.az), cz - u * Math.sin(view.az) + v * Math.cos(view.az)]; };
    const poly = p => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo : g.moveTo).call(g, X(q[0], q[1]), Y(q[0], q[1]))); g.closePath(); };
    const rect = (x, z, w, d) => poly([[x - w / 2, z - d / 2], [x + w / 2, z - d / 2], [x + w / 2, z + d / 2], [x - w / 2, z + d / 2]]);
    const dot = (x, z, r) => { g.beginPath(); g.arc(X(x, z), Y(x, z), r * S, 0, 7); };
    function person(env, i, p, me) {
      const s = i < HS.NS, out = env.out[i] && !p.fake, c = Math.cos(p.a), n = Math.sin(p.a), at = (f, r) => [p.x + c * f - n * r, p.z + n * f + c * r];
      g.fillStyle = 'rgba(0,0,0,.2)'; dot(p.x + 0.12, p.z + 0.14, 0.52); g.fill();
      if (!s) { g.fillStyle = out ? '#9aa0a8' : '#fff'; for (const r of [-0.2, 0.2]) { g.beginPath(); const q = at(-0.35, r); g.ellipse(X(...q), Y(...q), 0.42 * S, 0.13 * S, p.a + view.az, 0, 7); g.fill(); } }
      g.fillStyle = s ? (i ? '#c4281b' : '#e5402c') : out ? '#9aa0a8' : '#fff'; dot(p.x, p.z, 0.5); g.fill(); g.lineWidth = 0.14 * S; g.strokeStyle = s ? '#f4b41a' : ['#1f5fbf', '#2f86d6', '#173f86'][i - HS.NS]; g.stroke();
      for (const r of [-0.18, 0.18]) { g.fillStyle = '#fff'; dot(...at(0.26, r), 0.13); g.fill(); g.fillStyle = '#17202a'; dot(...at(0.32, r), 0.07); g.fill(); }
      if (s) { g.fillStyle = '#ffd76a'; for (const r of i ? [0] : [-0.17, 0.17]) { dot(...at(-0.1, r), 0.1); g.fill(); } }
      if (out && env.rules.thaw) { g.fillStyle = 'rgba(159,220,255,.6)'; rect(p.x, p.z, 1.2, 1.2); g.fill(); }
      if (!s && !out && !p.fake && !env.hiding && env.seen(i - HS.NS)) { g.fillStyle = '#e8321f'; g.font = '700 ' + Math.round(S * 0.9) + 'px sans-serif'; g.textAlign = 'center'; g.fillText('!', X(p.x, p.z), Y(p.x, p.z) - 0.75 * S); }
      if (me) { g.fillStyle = '#ffd400'; const x = X(p.x, p.z), y = Y(p.x, p.z) - 1.05 * S; g.beginPath(); g.moveTo(x - 0.28 * S, y - 0.4 * S); g.lineTo(x + 0.28 * S, y - 0.4 * S); g.lineTo(x, y); g.fill(); }
    }
    function draw(env, prev, a, dt, clock, show) {
      for (let i = 0; i < HS.NA; i++) { let d = env.a[i] - prev.a[i]; if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI; Object.assign(pos[i], { x: prev.x[i] + (env.x[i] - prev.x[i]) * a, z: prev.z[i] + (env.z[i] - prev.z[i]) * a, a: prev.a[i] + d * a, hide: !!(show && show.hide[i]) }); }
      const f = view.follow >= 0 ? pos[view.follow] : null, k = first ? 1 : Math.min(1, dt * 7), T = Math.min(W, H) / (f ? (view.play ? 15 : 12) : 24.5) / view.dist; first = false;
      cx += ((f ? f.x : 0) - cx) * k; cz += ((f ? f.z : 0) - cz) * k; S += (T - S) * k;
      g.setTransform(R, 0, 0, R, 0, 0); g.clearRect(0, 0, W, H); g.lineJoin = 'round';
      g.fillStyle = dark ? '#4a3942' : '#a86f3f'; rect(0.25, 0.35, 22.4, 22.4); g.fill(); g.fillStyle = '#a49c90'; rect(0, 0, 21.4, 21.4); g.fill(); g.fillStyle = dark ? '#8d7a78' : '#eac48a'; rect(0, 0, 20, 20); g.fill();
      g.strokeStyle = 'rgba(255,250,240,.8)'; g.lineWidth = 0.1 * S; dot(0, 0, 2.6); g.stroke();
      if (!env.hiding && !env.done) for (let s = 0; s < HS.NS; s++) { const p = pos[s]; if (p.hide) continue; const q = [[p.x, p.z]]; for (let j = 0; j <= 40; j++) { const t = p.a - HS.HALF_FOV + 2 * HS.HALF_FOV * j / 40, L = env.yard.ray(p.x, p.z, Math.cos(t), Math.sin(t), env.view); q.push([p.x + Math.cos(t) * L, p.z + Math.sin(t) * L]); } g.fillStyle = dark ? 'rgba(255,166,61,.42)' : 'rgba(232,50,31,.3)'; poly(q); g.fill(); }
      walls.forEach((w, i) => { g.fillStyle = 'rgba(0,0,0,.22)'; rect(w[0] + 0.3, w[1] + 0.35, w[2], w[3]); g.fill(); if (i === sel) { g.strokeStyle = '#ffd400'; g.lineWidth = 0.3 * S; rect(w[0], w[1], w[2] + 0.4, w[3] + 0.4); g.stroke(); } g.fillStyle = '#3c434d'; rect(w[0], w[1], w[2], w[3]); g.fill(); g.fillStyle = '#5a6470'; if (w[2] >= w[3]) rect(w[0], w[1], w[2], 0.16); else rect(w[0], w[1], 0.16, w[3]); g.fill(); });
      for (let k = 0; k < env.nb; k++) { // 상자(요새 놀이)
        const x = prev.bx[k] + (env.bx[k] - prev.bx[k]) * a, z = prev.bz[k] + (env.bz[k] - prev.bz[k]) * a, b = HS.BOX;
        g.fillStyle = 'rgba(0,0,0,.22)'; rect(x + 0.18, z + 0.22, b, b); g.fill(); g.fillStyle = '#3b4048'; rect(x, z, b, b); g.fill(); g.fillStyle = '#b57440'; rect(x, z, b - 0.3, b - 0.3); g.fill(); g.fillStyle = '#e0b04a'; dot(x, z, 0.2); g.fill();
        if (env.lock[k]) { g.fillStyle = '#ffd400'; for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { dot(x + u * b * 0.52, z + v * b * 0.52, 0.16); g.fill(); } }
      }
      if (show) for (const o of show.ghosts) if (o) { const v = Math.max(0.25, 1 - o.age / 10); g.globalAlpha = v; g.fillStyle = o.s ? 'rgba(229,64,44,.35)' : 'rgba(47,134,214,.35)'; g.strokeStyle = o.s ? '#e5402c' : '#2f86d6'; g.lineWidth = 0.12 * S; dot(o.x, o.z, 0.7); g.fill(); g.stroke(); g.globalAlpha = 1; }
      const md = show && show.mind;
      if (md) { const p = pos[md.i]; g.strokeStyle = '#fff'; g.lineWidth = 0.12 * S; dot(p.x, p.z, 0.85); g.stroke(); if (!env.out[md.i]) {
        g.lineWidth = 1.5; g.strokeStyle = 'rgba(255,255,255,.6)'; for (let r = 0; r < HS.RAYS; r++) { const t = p.a + r * 2 * Math.PI / HS.RAYS, L = env.yard.ray(p.x, p.z, Math.cos(t), Math.sin(t), HS.RAY_MAX); g.beginPath(); g.moveTo(X(p.x, p.z), Y(p.x, p.z)); const e = [p.x + Math.cos(t) * L, p.z + Math.sin(t) * L]; g.lineTo(X(...e), Y(...e)); g.stroke(); }
        if (!md.idle) md.go.forEach((v, j) => { if (v < 0.02) return; const t = p.a + HS.TURNS[j], c = Math.cos(t), n = Math.sin(t), L = 0.7 + 2.6 * v, w = 0.12 + 0.2 * v, q = (f, r) => [p.x + c * (0.9 + f) - n * r, p.z + n * (0.9 + f) + c * r]; g.globalAlpha = 0.35 + 0.6 * v; g.fillStyle = '#ffd400'; poly([q(0, -w), q(L * 0.7, -w), q(L * 0.7, -w * 2.2), q(L, 0), q(L * 0.7, w * 2.2), q(L * 0.7, w), q(0, w)]); g.fill(); g.globalAlpha = 1; }); } }
      for (let i = HS.NA - 1; i >= 0; i--) if (!pos[i].hide) person(env, i, pos[i], show && show.me === i && !env.out[i]);
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; p.t -= dt * 2; if (p.t <= 0) { puffs.splice(i, 1); continue; } g.globalAlpha = p.t; g.strokeStyle = p.c; g.lineWidth = 0.12 * S; dot(p.x, p.z, p.r * (1.6 - p.t)); g.stroke(); g.globalAlpha = 1; }
      for (const w of waves) { w.t -= dt * 1.4; if (w.t > 0) { g.globalAlpha = w.t * (w.k > 1 ? 1 : 0.7); g.strokeStyle = '#fff'; g.lineWidth = 0.13 * S; dot(w.x, w.z, 0.5 + (1 - w.t) * (w.k > 1 ? 2.6 : 1.9)); g.stroke(); g.globalAlpha = 1; } }
      if (env.trick) for (let k = 0; k < HS.NH; k++) {
        if (env.fake[k] === 1 && !(show && show.hideF[k])) { person(env, HS.NS + k, { x: env.fx[k], z: env.fz[k], a: env.fa[k], fake: true }, false); if (!(show && show.secret)) { g.strokeStyle = '#ffd400'; g.lineWidth = 0.1 * S; dot(env.fx[k], env.fz[k], 0.75); g.stroke(); } }
        if (env.ct[k] > 0) { g.globalAlpha = 0.92 * Math.min(1, env.ct[k] * 1.2); g.fillStyle = '#e9e4f2'; for (let q = 0; q < 7; q++) { const t = q * 0.9 + k; dot(env.cx[k] + Math.cos(t) * (q ? 0.95 : 0), env.cz[k] + Math.sin(t) * (q ? 0.95 : 0), 1); g.fill(); } g.globalAlpha = 1; }
      }
      if (view.night && show && show.me >= 0 && !env.done) { // 밤: 손전등이 닿는 곳과 발밑만 밝음
        const p = pos[show.me], shut = show.me < HS.NS && env.hiding, n = 120; g.fillStyle = 'rgba(4,8,20,.95)'; g.beginPath(); g.rect(-9, -9, W + 18, H + 18);
        for (let j = 0; j <= n; j++) { const t = p.a - Math.PI + 2 * Math.PI * j / n, d = Math.abs(t - p.a), r = shut ? 0.8 : Math.min(d < 0.56 ? 9.5 : 1.7, env.yard.ray(p.x, p.z, Math.cos(t), Math.sin(t), 9.5) + 0.5), x = p.x + Math.cos(t) * r, z = p.z + Math.sin(t) * r; (j ? g.lineTo : g.moveTo).call(g, X(x, z), Y(x, z)); }
        g.closePath(); g.fill('evenodd');
      }
    }
    const puff = (x, z, c, r) => { if (puffs.length < 40) puffs.push({ x, z, c, r, t: 1 }); };
    return {
      flat: true, view, draw, ring(x, z, k) { waves.push({ x, z, k, t: 1 }); if (waves.length > 20) waves.shift(); }, yaw: null, night(m) { view.night = m === 'eye' || m === 'over'; }, ground, resize(w, h, dpr) { W = w; H = h; R = Math.min(2, dpr || 1); canvas.width = W * R; canvas.height = H * R; }, theme(n) { dark = n === 'dark'; }, setWalls(w) { walls = w; }, select(i) { sel = i; }, get selected() { return sel; },
      pickWall(px, py) { const [x, z] = ground(px, py); return walls.findIndex(w => Math.abs(x - w[0]) < w[2] / 2 + 0.25 && Math.abs(z - w[1]) < w[3] / 2 + 0.25); },
      pickCast(px, py, reach) { let b = -1, bd = reach || 30; pos.forEach((p, i) => { const d = Math.hypot(X(p.x, p.z) - px, Y(p.x, p.z) - py); if (!p.hide && d < bd) { bd = d; b = i; } }); return b; },
      onStep(env) { for (let i = 0; i < HS.NA; i++) if (env.bump[i]) puff(env.x[i] + Math.cos(env.a[i]) * 0.5, env.z[i] + Math.sin(env.a[i]) * 0.5, '#fff3d0', 0.4); for (const e of env.events) if (e.type === 'pop' || e.type === 'smoke') puff(e.x, e.z, '#e9e4f2', 1.6); else if (e.type !== 'fake') puff(env.x[HS.NS + e.h], env.z[HS.NS + e.h], e.type === 'catch' ? '#ffd400' : '#9fdcff', 1.4); }
    };
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
