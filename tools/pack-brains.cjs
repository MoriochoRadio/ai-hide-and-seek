// 훈련 폴더의 여러 시점을 골라 data/ 아래 묶음으로 만들고, 똑같은 상대로 성적을 잽니다.
// node tools/pack-brains.cjs <훈련 폴더> m0,m0.35,m1,... <기준 상대> <안내에서 중간에 보여 줄 단계> [fort, sound, trick 가운데 하나]
const HS = require('./load.cjs'), fs = require('fs'), path = require('path');
const [dir, tags, ref, mid, game] = process.argv.slice(2), fort = game === 'fort', snd = game === 'sound', trick = game === 'trick', list = tags.split(','), J = list.map(t => JSON.parse(fs.readFileSync(`${dir}/${t}.json`)));
const world = fort ? { games: 400, watch: true, walls: HS.FORT.walls, rules: HS.FORT_RULES } : snd ? { games: 400, rules: HS.SOUND_RULES } : trick ? { games: 400, rules: HS.TRICK_RULES } : { games: 400 };
const R = J[list.indexOf(ref)], cut = r => ({ caught: +r.caught.toFixed(3), surv: +r.surv.toFixed(1), bump: +r.bumpH.toFixed(3) });
const out = J.map((j, i) => {
  const s = HS.unpack(j.s), h = HS.unpack(j.h), hunt = cut(HS.versus(s, HS.unpack(R.h), world)), hideAll = HS.versus(HS.unpack(R.s), h, world), hide = cut(hideAll), self = HS.versus(s, h, world);
  const o = { name: list[i], games: j.games, hunt, hide, s: j.s, h: j.h, sv: j.sv, hv: j.hv };
  if (fort) { const f = HS.versus(HS.unpack(R.s), h, Object.assign({ fixed: true }, world)); o.fort = { safe0: +hideAll.safe0.toFixed(3), fixed: { caught: +f.caught.toFixed(3), surv: +f.surv.toFixed(1), safe0: +f.safe0.toFixed(3) } }; }
  if (trick) { const v = HS.versus(s, HS.unpack(R.h), world); o.trick = { fooled: +v.fooled.toFixed(3), seen: +v.fakeSeen.toFixed(2), selfFooled: +self.fooled.toFixed(3), self: +self.caught.toFixed(3), fakes: +self.fakes.toFixed(2), clouds: +self.clouds.toFixed(2) }; }
  if (snd) { const w = (sh, dh, deaf) => HS.versus(sh, dh, Object.assign({ deaf }, world)), g = self.gait, d0 = w(s, h, [true, false]), d1 = w(s, h, [false, true]), q = a => +(a[1] / (a[1] + a[2] || 1)).toFixed(3); o.sound = { sneak: q([0, g[1][1] + g[2][1], g[1][2] + g[2][2]]), near: q(g[1]), far: q(g[2]), seen: q(g[3]), self: +self.caught.toFixed(3), deafS: +d0.caught.toFixed(3), deafH: +d1.caught.toFixed(3) }; }
  console.log(list[i].padEnd(6), 'games', String(j.games).padStart(6), '잡은 비율', hunt.caught, '버틴 초', hide.surv, '| 자기들끼리 잡힘', self.caught.toFixed(2), '벽박음 도깨비', self.bumpS.toFixed(3), '토끼', self.bumpH.toFixed(3), fort ? `| 문 막음 ${o.fort.safe0} 끝까지 ${hideAll.safe.toFixed(2)} | 상자를 못 움직이게 하면 버틴 초 ${o.fort.fixed.surv} 막음 ${o.fort.fixed.safe0}` : snd || trick ? JSON.stringify(o.sound || o.trick) : '');
  return o;
});
fs.mkdirSync(path.join(__dirname, '../data'), { recursive: true });
const rows = out.map(o => JSON.stringify(o)).join(',\n'), wrap = t => '// 미리 훈련한 뇌 (tools/train.cjs, tools/pack-brains.cjs 로 만듦)\n(function(r){' + t + '})(typeof globalThis!=="undefined"?globalThis:self);\n';
fs.writeFileSync(path.join(__dirname, fort ? '../data/fort.js' : snd ? '../data/sound.js' : trick ? '../data/trick.js' : '../data/brains.js'), wrap(fort || snd || trick ? 'r.HS.' + (fort ? 'FORT' : snd ? 'SOUND' : 'TRICK') + '_SET={ref:' + list.indexOf(ref) + ',mid:' + list.indexOf(mid) + ',brains:[\n' + rows + '\n]};' : 'r.HS.BRAIN_REF=' + list.indexOf(ref) + ';r.HS.BRAIN_MID=' + list.indexOf(mid) + ';r.HS.BRAINS=[\n' + rows + '\n];'));
