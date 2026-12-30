// 각 파일을 페이지에서 실행하고, 같은 글자를 모아 웹 워커에도 넘깁니다.
(function (root) {
  root.HS = root.HS || {};
  root.HS_PARTS = [];
  root.HS_PART = def => { root.HS_PARTS.push('(' + def + ')(self);'); def(root); };
  root.HS.workerSource = () => 'self.HS={};self.HS_IS_WORKER=true;self.HS_KERNEL=' + JSON.stringify(root.HS_KERNEL || '') + ';' + root.HS_PARTS.join('\n');
})(typeof globalThis !== 'undefined' ? globalThis : self);
