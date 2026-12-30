// 훈련 폴더의 여러 시점을 골라 data/brains.js로 묶고, 똑같은 상대로 성적을 잽니다.
// node tools/pack-brains.cjs <훈련 폴더> m0,m0.35,m1,... <기준 상대> <안내에서 중간에 보여 줄 단계>
const HS = require('./load.cjs'), fs = require('fs'), path = require('path');
const [dir, tags, ref, mid] = process.argv.slice(2), list = tags.split(','), J = list.map(t => JSON.parse(fs.readFileSync(`${dir}/${t}.json`)));
const R = J[list.indexOf(ref)], cut = r => ({ caught: +r.caught.toFixed(3), surv: +r.surv.toFixed(1), bump: +r.bumpH.toFixed(3) });
const out = J.map((j, i) => {
  const s = HS.unpack(j.s), h = HS.unpack(j.h), hunt = cut(HS.versus(s, HS.unpack(R.h), { games: 400 })), hide = cut(HS.versus(HS.unpack(R.s), h, { games: 400 })), self = HS.versus(s, h, { games: 400 });
  console.log(list[i].padEnd(6), 'games', String(j.games).padStart(6), '잡은 비율', hunt.caught, '버틴 초', hide.surv, '| 자기들끼리 잡힘', self.caught.toFixed(2), '벽박음 도깨비', self.bumpS.toFixed(3), '토끼', self.bumpH.toFixed(3));
  return { name: list[i], games: j.games, hunt, hide, s: j.s, h: j.h, sv: j.sv, hv: j.hv };
});
fs.mkdirSync(path.join(__dirname, '../data'), { recursive: true });
fs.writeFileSync(path.join(__dirname, '../data/brains.js'), '// 미리 훈련한 뇌 (tools/train.cjs, tools/pack-brains.cjs 로 만듦)\n(function(r){r.HS.BRAIN_REF=' + list.indexOf(ref) + ';r.HS.BRAIN_MID=' + list.indexOf(mid) + ';r.HS.BRAINS=[\n' + out.map(o => JSON.stringify(o)).join(',\n') + '\n];})(typeof globalThis!=="undefined"?globalThis:self);\n');
