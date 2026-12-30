// 진짜 브라우저 대신 jsdom + headless-gl 위에서 페이지 전체를 켭니다. (배치와 글꼴은 확인하지 못함)
const { JSDOM, VirtualConsole } = require('jsdom'), fs = require('fs'), path = require('path'), { Worker: NodeWorker } = require('worker_threads');
const { createCanvas } = require('@napi-rs/canvas'), gl = require('gl');
const ROOT = path.join(__dirname, '..');
const opened = new Set();
module.exports = function open(opt) {
  const o = Object.assign({ width: 640, height: 480, workers: true, webgl: true, store: {} }, opt), errors = [], vc = new VirtualConsole();
  vc.on('jsdomError', e => { if (!/Could not load link|Not implemented: navigation/.test(e.message)) errors.push(e.message + ' ' + (e.detail && e.detail.stack || '')); }); vc.on('error', (...a) => errors.push(a.join(' '))); vc.on('warn', (...a) => { if (!/EXT_|WEBGL_/.test(a.join(' '))) errors.push('warn ' + a.join(' ')); });
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8').replace(/<link[^>]+stylesheet[^>]*>/g, '');
  const srcs = [...html.matchAll(/<script src="([^"?]+)/g)].map(m => m[1]);
  const dom = new JSDOM(html.replace(/<script src="[^"]+"><\/script>/g, ''), { url: 'https://example.test/', runScripts: 'outside-only', pretendToBeVisual: true, virtualConsole: vc }), w = dom.window;
  const ctx = o.webgl ? gl(o.width, o.height, { preserveDrawingBuffer: true, antialias: true, alpha: true }) : null;
  w.HTMLCanvasElement.prototype.getContext = function (k) {
    if (k === '2d') { const c = this.__c = createCanvas(this.width, this.height), g = c.getContext('2d'); return g; }
    if (!ctx) return null; ctx.canvas = this; return ctx;
  };
  if (ctx) { const up = ctx.texImage2D.bind(ctx); ctx.texImage2D = (...a) => { const c = a[a.length - 1]; if (c && c.__c) { const d = c.__c.getContext('2d').getImageData(0, 0, c.width, c.height); return up(a[0], a[1], a[2], c.width, c.height, 0, a[3], a[4], new Uint8Array(d.data.buffer)); } return up(...a); }; }
  w.Element.prototype.getBoundingClientRect = function () { return { left: 0, top: 0, width: o.width, height: o.height, right: o.width, bottom: o.height }; };
  w.Element.prototype.setPointerCapture = () => {};
  w.matchMedia = () => ({ matches: !!o.dark, addEventListener() {} });
  w.ResizeObserver = class { constructor(f) { this.f = f; } observe() { setTimeout(this.f, 0); } };
  for (const k in o.store) w.localStorage.setItem(k, o.store[k]);
  w.WebAssembly = WebAssembly; for (const k of ['Float32Array', 'Uint8Array', 'Uint16Array', 'Uint32Array', 'Float64Array', 'Int32Array', 'Int8Array', 'Uint8ClampedArray', 'Int16Array', 'ArrayBuffer']) w[k] = globalThis[k];
  const workers = new Set(), blobs = {}; w.Blob = class { constructor(p) { this.text = p.join(''); } }; let bid = 0; w.URL.createObjectURL = b => { const u = 'blob:' + ++bid; blobs[u] = b.text; return u; };
  if (o.workers) w.Worker = class {
    constructor(u) { this.n = new NodeWorker("const {parentPort:p}=require('worker_threads');globalThis.self=globalThis;globalThis.postMessage=m=>p.postMessage(m);p.on('message',d=>globalThis.onmessage({data:d}));\n" + blobs[u], { eval: true }); workers.add(this.n); this.n.on('message', d => this.onmessage && this.onmessage({ data: d })); this.n.on('error', e => { errors.push('worker ' + e.stack); this.onerror && this.onerror({ message: e.message }); }); }
    postMessage(m) { this.n.postMessage(m); } terminate() { workers.delete(this.n); this.n.terminate(); }
  }; else w.Worker = o.workerError ? class { constructor() { setTimeout(() => this.onerror && this.onerror({ preventDefault() {} }), 30); } postMessage() {} terminate() {} } : undefined;
  for (const s of srcs) { try { w.eval(fs.readFileSync(path.join(ROOT, s), 'utf8') + '\n//# sourceURL=' + s); } catch (e) { errors.push(s + ' ' + e.stack); } }
  if (errors.length) throw new Error('페이지를 켜다 멈춤: ' + errors.join('\n'));
  const $ = id => w.document.getElementById(id), wait = ms => new Promise(r => setTimeout(r, ms));
  const until = async (f, ms, what) => { const t = Date.now(); while (!f()) { if (Date.now() - t > ms) throw new Error('기다리다 끝남: ' + what); await wait(50); } };
  const pointer = (type, x, y, id) => { const e = new w.MouseEvent(type, { clientX: x, clientY: y, bubbles: true }); Object.defineProperty(e, 'pointerId', { value: id || 1 }); $('view').dispatchEvent(e); };
  const page = { w, $, errors, wait, until, pointer, ctx, app: w.HS.app, HS: w.HS, width: o.width, height: o.height, close() { if (!opened.delete(page)) return; for (const n of workers) n.terminate(); w.close(); },
    pixels() { const b = new Uint8Array(o.width * o.height * 4); ctx.readPixels(0, 0, o.width, o.height, ctx.RGBA, ctx.UNSIGNED_BYTE, b); return b; } };
  opened.add(page); return page;
};
module.exports.closeAll = () => { for (const p of [...opened]) p.close(); };
