// 미리 훈련하기: node tools/train.cjs <저장 폴더> <연습 횟수(백만)> [벽을 섞는 비율] [이어서 할 뇌.json] [규칙 json] [seed] [학습 옵션 json]
// 요새 놀이: node tools/train.cjs out-fort 100 0 - - 1 '{"spec":"fort","head":0.5,"gamma":0.994}'  (head: 상자가 문 가까이에서 시작하는 연습 판의 비율)
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads'); const HS = require('./load.cjs'), fs = require('fs');
if (!isMainThread) { const c = HS.makeCoach(m => parentPort.postMessage(m), setTimeout); parentPort.on('message', c); return; }
const [dir, millions, vary, from, rules, seed, optJ] = process.argv.slice(2), opt = optJ ? JSON.parse(optJ) : {}, fort = opt.spec === 'fort', snd = opt.spec === 'sound', trick = opt.spec === 'trick', goal = +millions * 1e6; fs.mkdirSync(dir, { recursive: true });
const W = {}, last = {}, vf = {}, n = { s: 0, h: 0 }, games = { s: 0, h: 0 }, agg = {}, t0 = Date.now(); let next = 0;
const start = from && from !== '-' ? JSON.parse(fs.readFileSync(from)) : null, R = Object.assign({}, fort ? HS.FORT_RULES : snd ? HS.SOUND_RULES : trick ? HS.TRICK_RULES : HS.DEFAULT_RULES, rules && rules !== '-' ? JSON.parse(rules) : {});
if (opt.otherP) opt.otherWalls = HS.FORT.walls1;
const marks = [0, 0.1, 0.2, 0.35, 0.5, 0.75, 1, 1.5, 2, 3, 4, 6, 8, 10, 13, 16, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250, 300, 400].map(x => x * 1e6);
const run = (b, k, w = 2) => (b.gait[k + w] / (b.gait[k] + b.gait[k + 1] + b.gait[k + 2] || 1)).toFixed(2);
function save(tag) { fs.writeFileSync(`${dir}/${tag}.json`, JSON.stringify({ s: HS.pack(last.s), h: HS.pack(last.h), sv: HS.pack(vf.s), hv: HS.pack(vf.h), games: games.s + games.h, samples: n.s + n.h })); }
for (const side of ['s', 'h']) {
  const w = W[side] = new Worker(__filename);
  w.on('message', m => {
    last[side] = m.pi; if (m.vf) vf[side] = m.vf;
    if (m.type === 'ready') { if (last.s && last.h) { W.s.postMessage({ cmd: 'opp', w: last.h }); W.h.postMessage({ cmd: 'opp', w: last.s }); for (const q of ['s', 'h']) W[q].postMessage({ cmd: 'run', on: true }); } return; }
    n[side] = m.samples; games[side] = m.games; W[side === 's' ? 'h' : 's'].postMessage({ cmd: 'opp', w: m.pi, remember: m.iter % 15 === 0 });
    const tot = n.s + n.h; const a = agg[side] = agg[side] || { games: 0, caught: 0, surv: 0, bump: 0, act: 0, seen: 0, live: 0, thaws: 0, safe0: 0, hold: 0, actH: 0, boxH: 0, boxS: 0, gait: new Array(15).fill(0), fakes: 0, fooled: 0, fakeSeen: 0, clouds: 0 }, q = m.stats; for (const k of ['fakes', 'fooled', 'fakeSeen', 'clouds']) a[k] += q[k]; q.gait.forEach((v, i) => { a.gait[i] += v; });
    a.games += q.games; a.caught += q.caught; a.surv += q.surv; a.seen += q.seen; a.live += q.live; a.thaws += q.thaws; a.safe0 += q.safe0; a.hold += q.hold; a.actH += q.actH; a.boxH += q.boxH; a.boxS += q.boxS; a.bump += side === 's' ? q.bumpS : q.bumpH; a.act += side === 's' ? q.actS : q.actH; a.info = m.info;
    if (tot >= marks[next]) {
      save('m' + (marks[next] / 1e6)); while (tot >= marks[next]) next++;
      const f = b => b ? `잡힘 ${(b.caught / b.games / 3).toFixed(2)} 들킴 ${(b.seen / b.live).toFixed(2)} 생존 ${(b.surv / b.games).toFixed(1)}s 박음 ${(b.bump / b.act).toFixed(3)} ${fort ? `막힘 ${(b.safe0 / b.games).toFixed(2)} 잡기 ${(b.hold / b.actH).toFixed(2)} 상자 ${(b.boxH / b.games).toFixed(1)}/${(b.boxS / b.games).toFixed(1)}` : snd ? `뛰기 숨${run(b, 0)} 곁${run(b, 3)} 멀리${run(b, 6)} 들킴${run(b, 9)} 도깨비${run(b, 12)} 살금 곁${run(b, 3, 1)} 멀리${run(b, 6, 1)}` : trick ? `가짜 ${(b.fakes / b.games).toFixed(2)} 봄 ${(b.fakeSeen / b.games).toFixed(2)} 속음 ${(b.fooled / Math.max(1, b.fakeSeen)).toFixed(2)} 연막 ${(b.clouds / b.games).toFixed(2)}` : `구출 ${(b.thaws / b.games).toFixed(2)}`} ent ${b.info?.ent.toFixed(2)} kl ${b.info?.kl.toFixed(3)}` : '-';
      console.log(`${(tot / 1e6).toFixed(2)}M ${((Date.now() - t0) / 1000) | 0}s 판 ${games.s + games.h} | 술래: ${f(agg.s)} | 도망: ${f(agg.h)}`); agg.s = agg.h = null;
    }
    if (tot > goal) { save('last'); process.exit(0); }
  });
  w.postMessage({ cmd: 'init', side, opt, seed: +(seed || 1), vary: +(vary || 0), rules: R, brain: start ? { pi: HS.unpack(start[side]), vf: HS.unpack(start[side + 'v']) } : null });
}
