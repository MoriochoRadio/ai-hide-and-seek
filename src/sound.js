// 밤 모드의 소리: 심장 소리와 방향이 들리는 발소리. 소리 파일 없이 숫자로 직접 만듭니다.
(function (root) {
  'use strict';
  const HS = root.HS, TAU = Math.PI * 2, HEAR = 11;
  // ---------- 소리 모양 (초당 rate개의 숫자) ----------
  const make = (rate, sec, f) => { const a = new Float32Array(Math.round(rate * sec)), r = HS.rng(99); let low = 0; for (let i = 0; i < a.length; i++) { const n = r() * 2 - 1; low += (n - low) * 0.12; a[i] = f(i / rate, n, low) * Math.min(1, i / (rate * 0.002)) * Math.min(1, (a.length - i) / (rate * 0.01)); } return a; };
  const drop = (t, from, to, k) => Math.sin(TAU * (to * t + (from - to) * (1 - Math.exp(-k * t)) / k)); // 높은 소리에서 낮은 소리로 떨어지는 울림
  const WAVES = {
    lub: r => make(r, 0.22, t => 0.9 * drop(t, 95, 46, 26) * Math.exp(-t * 17)),
    dub: r => make(r, 0.18, t => 0.6 * drop(t, 120, 58, 30) * Math.exp(-t * 24)),
    stomp: r => make(r, 0.24, (t, n, low) => 0.75 * drop(t, 150, 62, 30) * Math.exp(-t * 20) + 1.1 * low * Math.exp(-t * 34)),        // 도깨비
    patter: r => make(r, 0.09, (t, n, low) => 0.32 * drop(t, 420, 240, 50) * Math.exp(-t * 60) + 0.5 * low * Math.exp(-t * 60)),        // 토끼
    scrape: r => make(r, 0.2, (t, n, low) => 0.8 * low * (0.6 + 0.4 * Math.sin(TAU * 31 * t)) * Math.sin(Math.PI * t / 0.2)),            // 상자 끌리는 소리
    bell: r => make(r, 1.3, t => 0.3 * (Math.sin(TAU * 392 * t) + 0.5 * Math.sin(TAU * 587 * t) + 0.25 * Math.sin(TAU * 1046 * t)) * Math.exp(-t * 3.6)) // 다 셌다는 종
  };
  // 도깨비까지의 거리로 정하는 심장: 빠르기(1분에 몇 번)와 크기(0에서 1)
  const pulse = d => { const c = Math.max(0, Math.min(1, 1 - (d - 1.5) / 8)); return { near: c, bpm: 58 + 84 * c * c, vol: c <= 0 ? 0 : 0.12 + 0.88 * c * c }; };

  HS.Sound = class {
    constructor(store) { this.store = store; this.ctx = null; this.on = false; this.beat = 0; this.walk = new Float64Array(HS.NA); this.near = 0; this.phase = 1; try { this.muted = store.getItem('ai-sullae-mute') === '1'; } catch (e) { this.muted = false; } }
    // 브라우저는 누른 다음에만 소리를 내 주므로, 시작 단추를 누를 때 부름
    start() {
      this.on = true; this.beat = 0; this.walk.fill(0);
      const A = root.AudioContext || root.webkitAudioContext; if (!A) return false;
      try {
        if (!this.ctx) {
          const c = this.ctx = new A(); this.out = c.createGain(); const comp = c.createDynamicsCompressor(); this.out.connect(comp); comp.connect(c.destination);
          this.buf = {}; for (const k in WAVES) { const w = WAVES[k](c.sampleRate), b = c.createBuffer(1, w.length, c.sampleRate); b.getChannelData(0).set(w); this.buf[k] = b; }
        }
        this.out.gain.value = this.muted ? 0 : 0.9; if (this.ctx.state === 'suspended') { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } return true;
      } catch (e) { this.ctx = null; return false; }
    }
    stop() { this.on = false; this.near = 0; if (this.ctx && this.ctx.state === 'running') { const p = this.ctx.suspend(); if (p && p.catch) p.catch(() => {}); } }
    mute(v) { this.muted = v; if (this.ctx) this.out.gain.value = v ? 0 : 0.9; try { this.store.setItem('ai-sullae-mute', v ? '1' : '0'); } catch (e) { /* 괜찮음 */ } }
    // at: [듣는 사람 기준 오른쪽, 앞, 거리]. 없으면 내 몸에서 나는 소리
    play(name, vol, at, dull) {
      const c = this.ctx; if (!c || this.muted || vol < 0.004) return; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf[name]; s.playbackRate.value = 0.94 + Math.random() * 0.12; g.gain.value = vol; let last = s;
      if (dull) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = dull; last.connect(f); last = f; }
      last.connect(g); last = g;
      if (at && c.createPanner) { const p = c.createPanner(); p.panningModel = 'HRTF'; p.distanceModel = 'linear'; p.rolloffFactor = 0; const n = Math.max(0.3, Math.hypot(at[0], at[1])); if (p.positionX) { p.positionX.value = at[0] / n; p.positionY.value = 0; p.positionZ.value = -at[1] / n; } else p.setPosition(at[0] / n, 0, -at[1] / n); last.connect(p); last = p; }
      last.connect(this.out); s.start();
    }
    // 듣는 사람(me, 바라보는 각도 yaw)에게 (x,z)가 어느 쪽인지
    static where(env, me, yaw, x, z) { const dx = x - env.x[me], dz = z - env.z[me], c = Math.cos(yaw), s = Math.sin(yaw); return [-dx * s + dz * c, dx * c + dz * s, Math.hypot(dx, dz)]; }
    // 한 걸음(1/8초)마다: 움직인 캐릭터의 발소리
    step(env, me, yaw) {
      if (!this.on) return; const heard = [];
      for (let i = 0; i < HS.NA; i++) {
        if (env.out[i] || env.moved[i] < 0.1 || (env.hiding && i < HS.NS)) continue; this.walk[i] += env.moved[i]; if (this.walk[i] < (i < HS.NS ? 2.6 : 2)) continue; this.walk[i] = 0;
        if (i === me) { this.play('patter', env.hear ? (env.loud[i] ? 0.16 : 0.015) : 0.05); continue; } if (env.hear && !env.loud[i]) continue;
        const at = HS.Sound.where(env, me, yaw, env.x[i], env.z[i]), v = Math.max(0, 1 - at[2] / (env.rules.hearD || HEAR)), open = env.yard.sees(env.x[me], env.z[me], env.x[i], env.z[i]); if (!v) continue;
        this.play(i < HS.NS ? 'stomp' : 'patter', (i < HS.NS ? 0.95 : 0.35) * v * (open ? 1 : 0.75), at, open ? 0 : 620); if ((i < HS.NS) !== (me < HS.NS)) heard.push({ i, at });
      }
      if (env.nb && env.slid) for (let k = 0; k < env.nb; k++) if (env.slid[k] > 0.05 && env.t % 2 === 0) { const at = HS.Sound.where(env, me, yaw, env.bx[k], env.bz[k]), v = Math.max(0, 1 - at[2] / HEAR); this.play('scrape', 0.6 * v, at, 900); }
      return heard;
    }
    // 화면마다: 심장. 토끼일 때만 뜀
    tick(env, me, dt) {
      if (!this.on || me < HS.NS || env.out[me] || env.done) { this.near = 0; return; }
      let d = 99; if (!env.hiding) for (let s = 0; s < HS.NS; s++) d = Math.min(d, Math.hypot(env.x[s] - env.x[me], env.z[s] - env.z[me])); const p = pulse(d); this.near = p.near;
      const was = this.beat; this.beat += dt * p.bpm / 60; if (Math.floor(was) !== Math.floor(this.beat) || !was) this.play('lub', p.vol * 0.9); if ((was % 1) < 0.28 && (this.beat % 1) >= 0.28) this.play('dub', p.vol * 0.9); this.phase = this.beat % 1;
    }
  };
  Object.assign(HS, { WAVES, pulse });
})(typeof globalThis !== 'undefined' ? globalThis : self);
