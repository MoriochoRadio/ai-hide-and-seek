// Node에서 게임 코드를 그대로 불러옵니다.
const fs = require('fs'), path = require('path'), vm = require('vm');
for (const f of ['part.js', 'sim.js', 'kernel.js', 'net.js', 'worker.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '../src', f), 'utf8'), { filename: f });
module.exports = globalThis.HS;
