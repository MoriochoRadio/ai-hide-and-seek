// 연습장: 웹 워커 셋(도깨비 선생님, 토끼 선생님, 시험관)을 돌립니다.
(function (root) {
  'use strict';
  const HS = root.HS;
  HS.Gym = class {
    // on: { brain(side, 가중치, 정보), exam(결과), note(글) }
    constructor(on) { this.on = on; this.coach = {}; this.state = null; this.running = false; this.exId = 0; this.busy = false; this.plain = false; }
    spawn(name) {
      const send = m => this.hear(name, m);
      if (!this.plain) try {
        if (!this.url) this.url = root.URL.createObjectURL(new root.Blob([HS.workerSource()], { type: 'text/javascript' }));
        const w = new root.Worker(this.url); w.onmessage = e => send(e.data); w.onerror = e => { if (e && e.preventDefault) e.preventDefault(); this.fallback(); };
        return { post: m => w.postMessage(m), stop: () => w.terminate() };
      } catch (e) { this.plain = true; }
      // 워커를 못 쓰면 화면 사이사이에 조금씩 연습
      let dead = false; const run = HS.makeCoach(m => { if (!dead) send(m); }, (f, ms) => setTimeout(() => { if (!dead) f(); }, Math.max(ms, 40)));
      return { post: m => { if (m.cmd === 'exam') setTimeout(() => { if (!dead) send(Object.assign({ type: 'exam', id: m.id }, HS.exam(Object.assign({}, m, { games: 12 })))); }, 60); else run(m.cmd === 'init' ? Object.assign({}, m, { opt: Object.assign({}, m.opt, { envs: 8, T: 64, mb: 256 }) }) : m); }, stop: () => { dead = true; } };
    }
    fallback() { if (this.plain) return; this.plain = true; const s = this.state, r = this.running; this.stop(); if (s) this.start(s); if (!r) this.pause(); }
    // o: { s, h, sv, hv, gs, gh, walls, rules, refS, refH }
    start(o) {
      this.stop(); this.state = o; this.running = true; this.now = { s: o.s, h: o.h, sv: o.sv, hv: o.hv, gs: o.gs, gh: o.gh }; this.base = { s: o.gs, h: o.gh }; this.world = { walls: o.walls, rules: o.rules }; this.dirty = true;
      for (const side of ['s', 'h']) {
        const c = this.coach[side] = this.spawn(side), other = side === 's' ? o.h : o.s;
        c.post({ cmd: 'init', side, seed: o.seed || 1, opt: o.opt, walls: o.walls, rules: o.rules, brain: { pi: o[side], vf: o[side + 'v'] }, opp: other });
        c.post({ cmd: 'run', on: true });
      }
      this.coach.x = this.spawn('x'); this.exam();
    }
    stop() { for (const k in this.coach) this.coach[k].stop(); this.coach = {}; this.running = false; this.busy = false; this.exId++; clearTimeout(this.timer); }
    pause() { this.running = false; for (const k of ['s', 'h']) if (this.coach[k]) this.coach[k].post({ cmd: 'run', on: false }); }
    resume() { this.running = true; for (const k of ['s', 'h']) if (this.coach[k]) this.coach[k].post({ cmd: 'run', on: true }); this.exam(); }
    setWorld(walls, rules) { this.world = { walls, rules }; this.state.walls = walls; this.state.rules = rules; for (const k of ['s', 'h']) if (this.coach[k]) this.coach[k].post({ cmd: 'world', walls, rules }); this.exId++; this.busy = true; clearTimeout(this.timer); this.timer = setTimeout(() => { this.busy = false; this.dirty = true; this.exam(); }, 500); }
    exam() {
      if (this.busy || !this.coach.x || !this.dirty) return;
      this.busy = true; this.dirty = false; this.examAt = this.now.gs + this.now.gh;
      this.coach.x.post({ cmd: 'exam', id: this.exId, s: this.now.s, h: this.now.h, refS: this.state.refS, refH: this.state.refH, walls: this.world.walls, rules: this.world.rules, games: 96, seed: 11 });
    }
    hear(name, m) {
      if (!this.coach[name]) return;
      if (m.type === 'exam') {
        if (m.id !== this.exId) return;
        this.busy = false; this.on.exam(m, this.examAt); this.timer = setTimeout(() => this.exam(), 900); return;
      }
      if (m.type === 'ready') { if (this.on.ready) this.on.ready(m, this.plain); return; }
      if (m.type !== 'step') return;
      const n = this.now, k = m.side; n[k] = m.pi; if (m.vf) n[k + 'v'] = m.vf; n['g' + k] = this.base[k] + m.games; this.dirty = true;
      const other = this.coach[k === 's' ? 'h' : 's']; if (other) other.post({ cmd: 'opp', w: m.pi, remember: m.iter % 15 === 0 });
      if (!this.busy && this.running && !this.waiting) { this.waiting = true; setTimeout(() => { this.waiting = false; this.exam(); }, 900); }
      this.on.brain(k, m);
    }
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
