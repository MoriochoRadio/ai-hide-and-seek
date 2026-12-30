// 신경망 계산의 무거운 부분만 WebAssembly SIMD로. (같은 일을 하는 JS 버전이 net.js에 있습니다)
// 빌드: tools/build-kernel.sh
#include <wasm_simd128.h>
#define E(n) __attribute__((export_name(#n)))

// out[n][O] = b + in[n][I] * W[I][O], relu면 음수를 0으로. O는 4의 배수로 채워 둠(stride)
E(fwd) void fwd(const float *in, const float *W, const float *b, float *out, int n, int I, int O, int relu) {
  v128_t z = wasm_f32x4_splat(0);
  for (int s = 0; s < n; s++, in += I, out += O) {
    for (int o = 0; o < O; o += 4) wasm_v128_store(out + o, wasm_v128_load(b + o));
    const float *w = W;
    int i = 0;
    for (; i + 3 < I; i += 4, w += 4 * O) {
      if (in[i] == 0 && in[i+1] == 0 && in[i+2] == 0 && in[i+3] == 0) continue;
      v128_t a = wasm_f32x4_splat(in[i]), c = wasm_f32x4_splat(in[i+1]), d = wasm_f32x4_splat(in[i+2]), e = wasm_f32x4_splat(in[i+3]);
      for (int o = 0; o < O; o += 4) {
        v128_t v = wasm_v128_load(out + o);
        v = wasm_f32x4_add(v, wasm_f32x4_mul(a, wasm_v128_load(w + o)));
        v = wasm_f32x4_add(v, wasm_f32x4_mul(c, wasm_v128_load(w + O + o)));
        v = wasm_f32x4_add(v, wasm_f32x4_mul(d, wasm_v128_load(w + 2 * O + o)));
        v = wasm_f32x4_add(v, wasm_f32x4_mul(e, wasm_v128_load(w + 3 * O + o)));
        wasm_v128_store(out + o, v);
      }
    }
    for (; i < I; i++, w += O) {
      v128_t a = wasm_f32x4_splat(in[i]);
      for (int o = 0; o < O; o += 4) wasm_v128_store(out + o, wasm_f32x4_add(wasm_v128_load(out + o), wasm_f32x4_mul(a, wasm_v128_load(w + o))));
    }
    if (relu) for (int o = 0; o < O; o += 4) wasm_v128_store(out + o, wasm_f32x4_max(wasm_v128_load(out + o), z));
  }
}

// dout[n][O] 를 받아 gW, gb에 더하고 din[n][I]를 만듦(din==0이면 생략). relu면 in이 0인 자리는 막음
E(bwd) void bwd(const float *in, const float *dout, const float *W, float *gW, float *gb, float *din, int n, int I, int O, int relu) {
  for (int s = 0; s < n; s++, in += I, dout += O) {
    for (int o = 0; o < O; o += 4) wasm_v128_store(gb + o, wasm_f32x4_add(wasm_v128_load(gb + o), wasm_v128_load(dout + o)));
    const float *w = W; float *g = gW;
    for (int i = 0; i < I; i++, w += O, g += O) {
      if (in[i] == 0) { if (din) din[i] = 0; if (relu || !din) continue; }
      v128_t a = wasm_f32x4_splat(in[i]), acc = wasm_f32x4_splat(0);
      for (int o = 0; o < O; o += 4) {
        v128_t d = wasm_v128_load(dout + o);
        wasm_v128_store(g + o, wasm_f32x4_add(wasm_v128_load(g + o), wasm_f32x4_mul(a, d)));
        acc = wasm_f32x4_add(acc, wasm_f32x4_mul(d, wasm_v128_load(w + o)));
      }
      if (din) din[i] = wasm_f32x4_extract_lane(acc, 0) + wasm_f32x4_extract_lane(acc, 1) + wasm_f32x4_extract_lane(acc, 2) + wasm_f32x4_extract_lane(acc, 3);
    }
    if (din) din += I;
  }
}

E(adam) void adam(float *p, float *g, float *m, float *v, int n, float lr, float scale, float eps) {
  v128_t L = wasm_f32x4_splat(lr), S = wasm_f32x4_splat(scale), P = wasm_f32x4_splat(eps), b1 = wasm_f32x4_splat(0.9f), c1 = wasm_f32x4_splat(0.1f), b2 = wasm_f32x4_splat(0.999f), c2 = wasm_f32x4_splat(0.001f);
  for (int i = 0; i < n; i += 4) {
    v128_t G = wasm_f32x4_mul(wasm_v128_load(g + i), S);
    v128_t M = wasm_f32x4_add(wasm_f32x4_mul(wasm_v128_load(m + i), b1), wasm_f32x4_mul(G, c1));
    v128_t V = wasm_f32x4_add(wasm_f32x4_mul(wasm_v128_load(v + i), b2), wasm_f32x4_mul(wasm_f32x4_mul(G, G), c2));
    wasm_v128_store(m + i, M); wasm_v128_store(v + i, V);
    wasm_v128_store(p + i, wasm_f32x4_sub(wasm_v128_load(p + i), wasm_f32x4_div(wasm_f32x4_mul(L, M), wasm_f32x4_add(wasm_f32x4_sqrt(V), P))));
    wasm_v128_store(g + i, wasm_f32x4_splat(0));
  }
}
