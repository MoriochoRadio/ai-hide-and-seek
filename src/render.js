// 3D 마당: 담장, 도깨비(술래), 토끼(도망자), 시야, 카메라
(function (root) {
  'use strict';
  const HS = root.HS, WALL_H = 1.7;

  const LOOK = {
    light: { hemiSky: 0xdff2ff, hemiGround: 0xc99a62, hemi: 0.62, sun: 0xfff1d6, sunI: 0.86, sand: '#e3b878', sandDot: '#c9985a', side: 0xa86f3f, cone: 0xe8321f, coneA: 0.3, lantern: 0 },
    dark: { hemiSky: 0x5f7fc0, hemiGround: 0x2c2436, hemi: 0.62, sun: 0xb9ccff, sunI: 0.55, sand: '#8d7a78', sandDot: '#75636a', side: 0x4a3942, cone: 0xffa63d, coneA: 0.42, lantern: 1 }
  };

  const NIGHT = Object.assign({}, LOOK.dark, { hemiSky: 0x6f8fd0, hemiGround: 0x1a1a2c, hemi: 0.2, sun: 0x9db8ff, sunI: 0.1, sand: '#9a8a80', sandDot: '#7d6c6c', cone: 0xff9a3d, coneA: 0.55, lantern: 0.6 });

  HS.makeStage = function (canvas, opt) {
    const T = root.THREE, O = opt || {};
    const renderer = new T.WebGLRenderer(Object.assign({ canvas, alpha: true, antialias: true }, O.renderer));
    renderer.shadowMap.enabled = !O.noShadow; renderer.shadowMap.type = T.PCFSoftShadowMap;
    renderer.outputEncoding = T.sRGBEncoding; renderer.setClearColor(0, 0);
    const scene = new T.Scene(), cam = new T.PerspectiveCamera(36, 1, 0.5, 200);
    const hemi = new T.HemisphereLight(0xffffff, 0xffffff, 0.7), sun = new T.DirectionalLight(0xffffff, 1);
    sun.position.set(-9, 20, 9); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.far = 50; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03;
    scene.add(hemi, sun);

    const col = c => new T.Color(c).convertSRGBToLinear();
    const mats = {}; // 같은 색은 재질 하나로
    const mat = (c, rough) => mats[c] || (mats[c] = new T.MeshStandardMaterial({ color: col(c), roughness: rough === undefined ? 0.85 : rough, metalness: 0 }));
    const mesh = (g, m, x, y, z, parent) => { const o = new T.Mesh(g, typeof m === 'number' ? mat(m) : m); o.position.set(x || 0, y || 0, z || 0); o.castShadow = o.receiveShadow = true; if (parent) parent.add(o); return o; };
    const sphere = new T.SphereGeometry(1, 20, 14), cyl = new T.CylinderGeometry(1, 1, 1, 16), box = new T.BoxGeometry(1, 1, 1), cone = new T.ConeGeometry(1, 1, 16);
    const ball = (c, x, y, z, sx, sy, sz, p) => { const o = mesh(sphere, c, x, y, z, p); o.scale.set(sx, sy === undefined ? sx : sy, sz === undefined ? sx : sz); return o; };

    // ---------- 마당 ----------
    const yardG = new T.Group(); scene.add(yardG);
    const sandCanvas = O.sandCanvas || (root.document && root.document.createElement('canvas')); let sandTex = null;
    const groundM = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1 }), sideM = new T.MeshStandardMaterial({ roughness: 1 });
    const slab = mesh(new T.BoxGeometry(25, 1.4, 25), [sideM, sideM, groundM, sideM, sideM, sideM], 0, -0.7, 0, yardG); slab.castShadow = false;
    function paintSand(L) {
      const g = sandCanvas && sandCanvas.getContext && sandCanvas.getContext('2d'); if (!g) { groundM.color.copy(col(L.sand)); return; }
      const S = sandCanvas.width = sandCanvas.height = 1024, r = HS.rng(7), u = S / 25;
      g.fillStyle = L.sand; g.fillRect(0, 0, S, S);
      g.fillStyle = L.sandDot; for (let i = 0; i < 2600; i++) { g.globalAlpha = 0.1 + r() * 0.35; const d = 0.6 + r() * 2.1; g.fillRect(r() * S, r() * S, d, d); }
      g.globalAlpha = 0.09; for (let i = 0; i < 60; i++) { g.beginPath(); g.ellipse(r() * S, r() * S, 20 + r() * 80, 8 + r() * 24, r() * 3, 0, 7); g.fill(); }
      g.globalAlpha = 0.85; g.strokeStyle = '#fffaf0'; g.lineWidth = 5; g.beginPath(); g.arc(S / 2, S / 2, 2.6 * u, 0, 7); g.stroke();
      g.globalAlpha = 0.5; g.lineWidth = 3; g.beginPath(); g.arc(S / 2, S / 2, 2.2 * u, 0, 7); g.stroke(); g.globalAlpha = 1;
      if (!sandTex) { sandTex = new T.CanvasTexture(sandCanvas); sandTex.encoding = T.sRGBEncoding; sandTex.anisotropy = 4; groundM.map = sandTex; groundM.needsUpdate = true; } sandTex.needsUpdate = true;
    }
    // 마당 둘레 돌담
    { const r = HS.rng(21), stones = [], cols = [0xb9b2a6, 0xa49c90, 0xcac3b6, 0x948d84];
      for (let side = 0; side < 4; side++) for (let row = 0; row < 2; row++) for (let t = -10.4; t < 10.5;) { const w = 0.55 + r() * 0.6; stones.push([side, t + w / 2, row, w * 0.54, cols[(r() * 4) | 0], r()]); t += w; }
      const im = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ roughness: 1 }), stones.length), m = new T.Matrix4(), q = new T.Quaternion(), c = new T.Color();
      stones.forEach((s, i) => { const a = s[0] < 2, sg = s[0] % 2 ? 1 : -1, off = 10.42 * sg; m.compose(new T.Vector3(a ? s[1] : off, 0.2 + s[2] * 0.33, a ? off : s[1]), q, new T.Vector3(a ? s[3] : 0.34, 0.24 + s[5] * 0.06, a ? 0.34 : s[3])); im.setMatrixAt(i, m); im.setColorAt(i, c.setHex(s[4]).convertSRGBToLinear()); });
      im.castShadow = im.receiveShadow = true; yardG.add(im); }
    // 바깥 장식: 장독대, 소나무, 등불
    const pot = (x, z, s) => { const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); ball(0x6b3a24, 0, 0.5, 0, 0.5, 0.52, 0.5, g); mesh(cyl, 0x542b1a, 0, 0.96, 0, g).scale.set(0.38, 0.12, 0.38); ball(0x7d4730, 0, 1.03, 0, 0.42, 0.1, 0.42, g); ball(0x542b1a, 0, 1.13, 0, 0.09, 0.07, 0.09, g); yardG.add(g); };
    pot(-11.5, 9.6, 1); pot(-11.55, 8.5, 0.8); pot(-11.5, 10.8, 1.15); pot(-10.3, 11.6, 0.85); pot(11.5, -4.5, 0.9); pot(11.55, -5.6, 1.1);
    const pine = (x, z, s) => { const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); const t = mesh(cyl, 0x7a4a2e, 0, 0.9, 0, g); t.scale.set(0.16, 1.9, 0.16); t.rotation.z = 0.12; [[0.1, 1.8, 0, 1.05, 0.42], [-0.35, 2.35, 0.25, 0.8, 0.36], [0.35, 2.75, -0.15, 0.62, 0.32]].forEach((p, i) => ball([0x2f6b46, 0x3a7d52, 0x4a9161][i], p[0], p[1], p[2], p[3], p[4], p[3], g)); yardG.add(g); };
    pine(11.5, -10.9, 1.25); pine(-11.5, -11.2, 1.5); pine(-9.6, -11.7, 0.95); pine(11.6, 10.9, 1.05); pine(11.5, 2, 0.8);
    const lampM = new T.MeshStandardMaterial({ color: col(0xf6e3b0), emissive: col(0xffb84d), emissiveIntensity: 0 }), lamps = [];
    for (const [x, z] of [[-11.4, -2], [11.4, 7], [2, -11.5], [-3, 11.5]]) { const g = new T.Group(); g.position.set(x, 0, z); mesh(cyl, 0x4a2c1c, 0, 1.1, 0, g).scale.set(0.07, 2.2, 0.07); mesh(box, lampM, 0, 2.3, 0, g).scale.set(0.5, 0.6, 0.5); const rf = mesh(cone, 0x3b4048, 0, 2.75, 0, g); rf.scale.set(0.5, 0.35, 0.5); yardG.add(g); const p = new T.PointLight(0xffb45a, 0, 11, 1.6); p.position.set(x * 0.93, 2.2, z * 0.93); scene.add(p); lamps.push(p); }

    // ---------- 담장 (움직일 수 있음) ----------
    const wallG = new T.Group(); scene.add(wallG); let picks = [], selected = -1;
    const roofShape = new T.Shape(); roofShape.moveTo(-0.62, 0); roofShape.lineTo(0.62, 0); roofShape.quadraticCurveTo(0.3, 0.1, 0.07, 0.42); roofShape.lineTo(-0.07, 0.42); roofShape.quadraticCurveTo(-0.3, 0.1, -0.62, 0);
    const roofGeo = new T.ExtrudeGeometry(roofShape, { depth: 1, bevelEnabled: false, curveSegments: 6 }); roofGeo.translate(0, 0, -0.5);
    const selM = new T.MeshBasicMaterial({ color: col(0xffd400), transparent: true, opacity: 0.9 });
    const free = g => g.traverse(o => { if (o.userData.own) o.geometry.dispose(); });
    function setWalls(walls) {
      while (wallG.children.length) { free(wallG.children[0]); wallG.remove(wallG.children[0]); } picks = [];
      walls.forEach((w, i) => {
        const g = new T.Group(); g.position.set(w[0], 0, w[1]); const along = w[2] >= w[3], L = Math.max(w[2], w[3]), W = Math.min(w[2], w[3]); if (along) g.rotation.y = Math.PI / 2;
        // 여기부터 담장은 z축을 따라 길이 L, 두께 W
        const plaster = mesh(box, 0xfbf6ea, 0, 0.95, 0, g); plaster.scale.set(W * 0.86, 1, L * 0.985);
        const stone = mesh(box, 0x9b958c, 0, 0.24, 0, g); stone.scale.set(W, 0.48, L);
        const n = Math.max(2, Math.round(L / 0.55)); for (let k = 0; k < n; k++) for (const sx of [-1, 1]) { const b = ball([0xb8b1a5, 0x8a847b, 0xa8a196][(k + (sx > 0 ? 1 : 0)) % 3], sx * W * 0.47, 0.2 + (k % 2) * 0.1, -L / 2 + (k + 0.5) * L / n, 0.07, 0.13, L / n * 0.46, g); b.castShadow = false; }
        const beam = mesh(box, 0x8c2f22, 0, 1.44, 0, g); beam.scale.set(W * 0.95, 0.1, L);
        const roof = mesh(roofGeo, 0x3c434d, 0, 1.48, 0, g); roof.scale.set(Math.max(1, W * 1.12), 1, L + 0.3);
        const ridge = mesh(cyl, 0x2b3038, 0, 1.92, 0, g); ridge.rotation.x = Math.PI / 2; ridge.scale.set(0.1, L + 0.36, 0.1);
        const tiles = Math.max(2, Math.round(L / 0.42)), im = new T.InstancedMesh(cyl, mat(0x525b67), tiles * 2), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
        for (let k = 0; k < tiles; k++) for (let s = 0; s < 2; s++) { const sg = s ? 1 : -1; e.set(0, 0, sg * 1.02); q.setFromEuler(e); m.compose(new T.Vector3(sg * 0.33 * Math.max(1, W * 1.12), 1.65, -L / 2 + (k + 0.5) * L / tiles), q, new T.Vector3(0.055, 0.56 * Math.max(1, W * 1.12), 0.055)); im.setMatrixAt(k * 2 + s, m); }
        im.castShadow = false; g.add(im);
        const pick = new T.Mesh(box, new T.MeshBasicMaterial({ visible: false })); pick.position.y = 1; pick.scale.set(Math.max(1.3, W + 0.4), 2.1, L + 0.3); pick.userData.wall = i; g.add(pick); picks.push(pick);
        const ring = new T.Group(); ring.visible = i === selected; g.userData.ring = ring;
        for (const sx of [-1, 1]) { const a = new T.Mesh(box, selM); a.position.set(sx * (W / 2 + 0.28), 0.05, 0); a.scale.set(0.12, 0.05, L + 0.68); ring.add(a); const b = new T.Mesh(box, selM); b.position.set(0, 0.05, sx * (L / 2 + 0.28)); b.scale.set(W + 0.56, 0.05, 0.12); ring.add(b); } g.add(ring);
        wallG.add(g);
      });
    }
    function select(i) { selected = i; wallG.children.forEach((g, k) => { g.userData.ring.visible = k === i; }); }

    // ---------- 상자(요새 놀이): 쇠 장식을 두른 나무 궤 ----------
    const crates = Array.from({ length: HS.NB }, () => {
      const g = new T.Group(), s = HS.BOX, iron = 0x3b4048; g.visible = false; scene.add(g);
      const b = mesh(box, 0x9c5f31, 0, 0.62, 0, g); b.scale.set(s * 0.96, 1.16, s * 0.96); const lid = mesh(box, 0xb57440, 0, 1.24, 0, g); lid.scale.set(s, 0.14, s);
      for (const x of [-1, 1]) for (const z of [-1, 1]) { const c = mesh(box, iron, x * s * 0.44, 0.62, z * s * 0.44, g); c.scale.set(s * 0.13, 1.2, s * 0.13); }
      for (const y of [0.2, 1.02]) { const c = mesh(box, iron, 0, y, 0, g); c.scale.set(s * 0.985, 0.09, s * 0.985); }
      for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2, c = mesh(cyl, 0xe0b04a, Math.cos(a) * s * 0.49, 0.72, Math.sin(a) * s * 0.49, g); c.rotation.set(0, -a, Math.PI / 2, 'YXZ'); c.scale.set(0.17, 0.05, 0.17); }
      const wedge = new T.Group(); for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, w = mesh(cone, 0xffd400, Math.cos(a) * s * 0.72, 0.16, Math.sin(a) * s * 0.72, wedge); w.scale.set(0.16, 0.34, 0.16); } g.add(wedge); // 받쳐 놓았다는 표시
      return { g, wedge };
    });

    // ---------- 캐릭터 ----------
    const eye = (p, x, y, z, s, look) => { ball(0xffffff, x, y, z, s, s * 1.1, s, p); ball(0x17202a, x + s * 0.62, y + (look || 0), z * 0.94, s * 0.55, s * 0.62, s * 0.55, p); };
    const body = pts => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), 22);
    const goblinBody = body([[0, 0.12], [0.34, 0.14], [0.47, 0.34], [0.5, 0.62], [0.46, 0.95], [0.36, 1.24], [0.2, 1.4], [0, 1.45]]);
    const rabbitBody = body([[0, 0.08], [0.28, 0.1], [0.4, 0.28], [0.41, 0.5], [0.33, 0.74], [0, 0.85]]);
    function goblin(k) {
      const g = new T.Group(), b = new T.Group(); g.add(b); const c = k ? 0xc4281b : 0xe5402c;
      mesh(goblinBody, c, 0, 0, 0, b);
      const loin = mesh(cyl, 0xf4b41a, 0, 0.42, 0, b); loin.scale.set(0.52, 0.3, 0.52); for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283, s = mesh(box, 0x2a1a12, Math.cos(a) * 0.515, 0.42 + (i % 2) * 0.05, Math.sin(a) * 0.515, b); s.rotation.y = -a; s.scale.set(0.03, 0.17, 0.07); s.castShadow = false; }
      eye(b, 0.34, 1.06, 0.17, 0.125); eye(b, 0.34, 1.06, -0.17, 0.125);
      for (const s of [-1, 1]) { const br = mesh(box, 0x2a1a12, 0.45, 1.24, s * 0.17, b); br.scale.set(0.06, 0.055, 0.23); br.rotation.x = -s * 0.42; }
      const mouth = mesh(box, 0x4a0f0a, 0.455, 0.83, 0, b); mouth.scale.set(0.06, 0.07, 0.3); for (const s of [-1, 1]) { const f = mesh(cone, 0xffffff, 0.49, 0.88, s * 0.1, b); f.scale.set(0.035, 0.1, 0.035); }
      const horn = mesh(cone, 0xffd76a, 0.04, 1.6, k ? 0 : -0.16, b); horn.scale.set(0.11, 0.42, 0.11); if (!k) { const h2 = mesh(cone, 0xffd76a, 0.04, 1.6, 0.16, b); h2.scale.set(0.11, 0.42, 0.11); }
      for (let i = 0; i < 7; i++) { const a = 1.2 + i * 0.63; ball(0x2a1a12, Math.cos(a) * 0.27, 1.3, Math.sin(a) * 0.27, 0.13, 0.12, 0.13, b); }
      const arms = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0.05, 0.88, s * 0.44); const a = ball(c, 0.06, -0.2, s * 0.06, 0.12, 0.27, 0.12, p); a.castShadow = true; b.add(p); return p; });
      const club = new T.Group(); club.position.set(0.12, -0.42, 0.08); const cb = mesh(new T.CylinderGeometry(0.14, 0.06, 0.85, 10), 0x8a5a33, 0.22, 0.24, 0, club); cb.rotation.z = -0.9; for (let i = 0; i < 6; i++) ball(0xffd76a, 0.36 + (i % 3) * 0.07, 0.34 + (i % 3) * 0.055, (i < 3 ? 1 : -1) * 0.13, 0.03, 0.03, 0.03, club); arms[1].add(club);
      const feet = [-1, 1].map(s => ball(c, 0.08, 0.1, s * 0.22, 0.2, 0.11, 0.14, g));
      return { g, b, arms, feet, kind: 's' };
    }
    function rabbit(k) {
      const g = new T.Group(), b = new T.Group(), vest = [0x1f5fbf, 0x2f86d6, 0x173f86][k]; g.add(b); const own = [];
      const w = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }); own.push(w); const B = (x, y, z, a, c, d, p) => { const o = mesh(sphere, w, x, y, z, p || b); o.scale.set(a, c, d); return o; };
      mesh(rabbitBody, w, 0, 0, 0, b);
      const v = mesh(cyl, vest, 0, 0.42, 0, b); v.scale.set(0.425, 0.3, 0.425); ball(0xffd400, 0.42, 0.47, 0, 0.035, 0.035, 0.035, b); ball(0xffd400, 0.42, 0.36, 0, 0.035, 0.035, 0.035, b);
      B(0.08, 0.95, 0, 0.35, 0.31, 0.34);
      eye(b, 0.34, 1.0, 0.14, 0.075); eye(b, 0.34, 1.0, -0.14, 0.075); ball(0xf28ba0, 0.43, 0.91, 0, 0.04, 0.03, 0.045, b); ball(0xf7b9c4, 0.33, 0.88, 0.2, 0.05, 0.04, 0.05, b); ball(0xf7b9c4, 0.33, 0.88, -0.2, 0.05, 0.04, 0.05, b);
      const ears = [-1, 1].map(s => { const e = new T.Group(); e.position.set(0, 1.18, s * 0.13); B(0, 0.3, 0, 0.07, 0.34, 0.105, e); ball(0xf7b9c4, 0.045, 0.3, 0, 0.04, 0.26, 0.065, e); e.rotation.x = s * 0.14; b.add(e); return e; });
      B(-0.4, 0.3, 0, 0.13, 0.13, 0.13); const arms = [-1, 1].map(s => { const p = new T.Group(); p.position.set(0.12, 0.6, s * 0.33); B(0.05, -0.08, 0, 0.08, 0.15, 0.08, p); b.add(p); return p; });
      const feet = [-1, 1].map(s => B(0.12, 0.07, s * 0.17, 0.2, 0.08, 0.1, g));
      const ice = new T.Mesh(box, new T.MeshStandardMaterial({ color: col(0x9fdcff), transparent: true, opacity: 0.5, roughness: 0.1 })); ice.position.y = 0.8; ice.scale.set(1.05, 1.65, 1.05); ice.visible = false; g.add(ice);
      const bang = new T.Group(); const bm = new T.MeshBasicMaterial({ color: col(0xe8321f) }); const b1 = new T.Mesh(cone, bm); b1.scale.set(0.11, 0.42, 0.11); b1.rotation.x = Math.PI; b1.position.y = 0.3; const b2 = new T.Mesh(sphere, bm); b2.scale.setScalar(0.085); bang.add(b1, b2); bang.position.y = 1.95; bang.visible = false; g.add(bang);
      return { g, b, ears, arms, feet, white: w, ice, bang, kind: 'h' };
    }
    const cast = [goblin(0), goblin(1), rabbit(0), rabbit(1), rabbit(2)];
    cast.forEach(c => { scene.add(c.g); c.phase = 0; c.bump = 0; c.down = 0; c.pop = 0; });
    cast[0].g.scale.setScalar(1.12); cast[1].g.scale.setScalar(1.12);

    // 속임수 놀이: 가짜 토끼(주인과 똑같이 생김)와 연막
    const fakes = [0, 1, 2].map(k => { const c = rabbit(k); scene.add(c.g); c.g.visible = false; c.tag = new T.Mesh(new T.RingGeometry(0.62, 0.76, 28), new T.MeshBasicMaterial({ color: col(0xffd400), side: T.DoubleSide })); c.tag.rotation.x = -Math.PI / 2; c.tag.position.y = 0.05; c.g.add(c.tag); return c; });
    const smokeM = [0, 1, 2].map(() => new T.MeshStandardMaterial({ color: col(0xe9e4f2), roughness: 1, transparent: true, opacity: 0.85, depthWrite: false })), smokes = smokeM.map((m, k) => { const g = new T.Group(), r = HS.rng(k + 5); for (let i = 0; i < 16; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * HS.CLOUD * 0.72, o = new T.Mesh(sphere, m), s = 0.6 + r() * 0.5; o.position.set(Math.cos(a) * d, 0.4 + r() * 1.3, Math.sin(a) * d); o.scale.setScalar(s); g.add(o); } g.visible = false; scene.add(g); return g; });
    function props(env, show, clock) {
      fakes.forEach((c, k) => { c.g.visible = env.trick && env.fake[k] === 1 && !(show && show.hideF[k]); if (!c.g.visible) return; c.g.position.set(env.fx[k], 0, env.fz[k]); c.g.rotation.y = -env.fa[k]; c.tag.visible = !(show && show.secret); c.ears.forEach((e, q) => { e.rotation.z = Math.sin(clock * 2 + k + q) * 0.05; }); });
      smokes.forEach((g, k) => { g.visible = env.trick && env.ct[k] > 0; if (!g.visible) return; const t = env.ct[k], up = Math.min(1, (HS.CLOUD_T - t) * 2.5 + 0.2); g.position.set(env.cx[k], 0, env.cz[k]); g.scale.setScalar(up); g.rotation.y = clock * 0.25; smokeM[k].opacity = 0.85 * Math.min(1, t * 1.2); });
    }

    // 술래가 실제로 볼 수 있는 땅을 부채꼴로
    const FAN = 48, fans = [0, 1].map(() => { const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array((FAN + 2) * 3), 3)); const ix = []; for (let i = 0; i < FAN; i++) ix.push(0, i + 2, i + 1); geo.setIndex(ix); geo.setAttribute('color', new T.BufferAttribute(new Float32Array((FAN + 2) * 4).fill(1), 4)); const m = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: T.DoubleSide })); m.frustumCulled = false; scene.add(m); return m; });
    // 밤 모드: 손전등, 발밑의 옅은 빛, 도깨비의 번쩍이는 눈
    const torch = new T.SpotLight(0xffe6bd, 2.3, 12.5, 0.6, 0.6, 1.1), aura = new T.PointLight(0xaec4ff, 0.42, 4.5, 1.4), nightFog = new T.Fog(col(0x070d1e).getHex(), 3, 15); torch.castShadow = !O.noShadow; torch.shadow.mapSize.set(1024, 1024); torch.shadow.camera.near = 0.2; torch.shadow.bias = -0.002; torch.visible = aura.visible = false; scene.add(torch, torch.target, aura);
    const glowM = new T.MeshBasicMaterial({ color: col(0xffc93d) }), glows = [0, 1].map(i => { const g = new T.Group(); for (const s of [-1, 1]) { const m = new T.Mesh(sphere, glowM); m.position.set(0.45, 1.07, s * 0.17); m.scale.set(0.05, 0.075, 0.075); g.add(m); } g.visible = false; cast[i].b.add(g); return g; });
    // 머릿속 표시: 고른 캐릭터의 고리, 갈 방향 화살표, 벽을 재는 더듬이, 기억 속 위치
    const line = new T.BufferGeometry(); line.setAttribute('position', new T.BufferAttribute(new Float32Array(HS.RAYS * 6), 3)); const feel = new T.LineSegments(line, new T.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); feel.frustumCulled = false; feel.visible = false; scene.add(feel);
    const flat = (g, c, o) => { const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: col(c), transparent: true, opacity: o, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.visible = false; scene.add(m); return m; };
    const ringG = new T.RingGeometry(0.72, 0.9, 32), halo = flat(ringG, 0xffffff, 0.95), ghosts = [0, 1, 2, 3, 4, 5].map(() => { const g = flat(new T.CircleGeometry(0.62, 28), 0xffffff, 0.4), r = flat(ringG, 0xffffff, 0.8); return [g, r]; });
    const arrowS = new T.Shape(); arrowS.moveTo(0, -0.16); arrowS.lineTo(0.72, -0.16); arrowS.lineTo(0.72, -0.36); arrowS.lineTo(1, 0); arrowS.lineTo(0.72, 0.36); arrowS.lineTo(0.72, 0.16); arrowS.lineTo(0, 0.16);
    const arrowG = new T.ShapeGeometry(arrowS); arrowG.rotateX(-Math.PI / 2); const arrows = HS.TURNS.map(() => { const m = new T.Mesh(arrowG, new T.MeshBasicMaterial({ color: col(0xffd400), transparent: true, depthWrite: false, side: T.DoubleSide })); m.visible = false; scene.add(m); return m; });
    const mine = new T.Mesh(cone, new T.MeshBasicMaterial({ color: col(0xffd400) })); mine.rotation.x = Math.PI; mine.scale.set(0.3, 0.5, 0.3); mine.visible = false; scene.add(mine);
    function marks(env, show, clock) {
      const md = show && show.mind, on = !!md && !env.out[md.i], me = show ? show.me : -1;
      mine.visible = me >= 0 && !env.out[me] && !nightMode; if (mine.visible) mine.position.set(cast[me].g.position.x, 2.55 + Math.sin(clock * 5) * 0.12, cast[me].g.position.z);
      halo.visible = !!md; if (md) halo.position.set(cast[md.i].g.position.x, 0.07, cast[md.i].g.position.z);
      feel.visible = on;
      if (on) { const c = cast[md.i].g.position, th = -cast[md.i].g.rotation.y, q = line.attributes.position.array; for (let r = 0; r < HS.RAYS; r++) { const t = th + r * 2 * Math.PI / HS.RAYS, L = env.yard.ray(c.x, c.z, Math.cos(t), Math.sin(t), HS.RAY_MAX); q.set([c.x + Math.cos(t) * 0.5, 0.5, c.z + Math.sin(t) * 0.5, c.x + Math.cos(t) * L, 0.5, c.z + Math.sin(t) * L], r * 6); } line.attributes.position.needsUpdate = true; }
      arrows.forEach((m, k) => { m.visible = on && !md.idle && md.go[k] > 0.02; if (!m.visible) return; const c = cast[md.i].g.position, t = -cast[md.i].g.rotation.y + HS.TURNS[k], v = md.go[k]; m.position.set(c.x + Math.cos(t) * 0.9, 0.09 + v * 0.02, c.z + Math.sin(t) * 0.9); m.rotation.y = -t; m.scale.set(0.7 + 2.6 * v, 1, 0.5 + 0.9 * v); m.material.opacity = 0.35 + 0.6 * v; });
      ghosts.forEach((g, k) => { const o = show && show.ghosts[k]; for (const m of g) m.visible = !!o; if (o) { const f = Math.max(0.25, 1 - o.age / 10); g[0].position.set(o.x, 0.06, o.z); g[1].position.set(o.x, 0.065, o.z); g[0].material.color.copy(col(o.s ? 0xe5402c : 0x2f86d6)); g[1].material.color.copy(g[0].material.color); g[0].material.opacity = 0.35 * f; g[1].material.opacity = 0.9 * f; } });
      cast.forEach((c, i) => { c.g.visible = !(show && show.hide[i]) && !(nightMode === 'eye' && i === view.follow); });
      fans.forEach((f, i) => { if (show && show.hide[i]) f.visible = false; });
    }
    // 먼지와 별
    const PUFF = 60, puffs = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshStandardMaterial({ roughness: 1 }), PUFF), pf = []; puffs.frustumCulled = false; scene.add(puffs);
    for (let i = 0; i < PUFF; i++) { pf.push({ life: 0 }); puffs.setColorAt(i, new T.Color(0xffffff)); }
    let pi = 0; const M = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), S = new T.Vector3(), C = new T.Color();
    function burst(x, y, z, n, color, power) { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, p = pf[pi]; p.x = x; p.y = y; p.z = z; p.vx = Math.cos(a) * power * (0.5 + Math.random()); p.vz = Math.sin(a) * power * (0.5 + Math.random()); p.vy = power * (0.6 + Math.random()); p.life = 1; p.s = 0.08 + Math.random() * 0.1; puffs.setColorAt(pi, C.setHex(color).convertSRGBToLinear()); pi = (pi + 1) % PUFF; } if (puffs.instanceColor) puffs.instanceColor.needsUpdate = true; }

    // 발소리 물결(소리 놀이)
    const waveG = new T.RingGeometry(0.86, 1, 40), waves = Array.from({ length: 14 }, () => { const m = flat(waveG, 0xffffff, 0); m.userData.t = 0; return m; }); let wi = 0;
    function ring(x, z, k) { const m = waves[wi]; wi = (wi + 1) % waves.length; m.position.set(x, 0.08, z); m.userData.t = 1; m.userData.k = k; m.visible = true; }
    const ripple = dt => waves.forEach(m => { if (!m.visible) return; const t = m.userData.t -= dt * 1.4; if (t <= 0) { m.visible = false; return; } m.scale.setScalar(0.5 + (1 - t) * (m.userData.k > 1 ? 2.6 : 1.9)); m.material.opacity = t * (m.userData.k > 1 ? 0.95 : 0.6); });

    // ---------- 카메라 ----------
    const view = { az: 0.62, el: 0.86, dist: 1, tx: 0, tz: 0, follow: -1, play: false }; let W = 1, H = 1, fx = 0, fz = 0, fd = 1, nightMode = '', yaw = null, lift = 0;
    function resize(w, h, dpr) { W = Math.max(1, w); H = Math.max(1, h); renderer.setPixelRatio(Math.min(2, dpr || 1)); renderer.setSize(W, H, false); cam.aspect = W / H; lens(); }
    function lens() { const n = nightMode === 'eye' || nightMode === 'over'; cam.fov = n ? (nightMode === 'over' ? 50 : W > H ? 64 : 80) : 36; cam.near = n ? 0.08 : 0.5; cam.far = n ? 60 : 200; cam.updateProjectionMatrix(); }
    // mode: ''(낮), 'eye'(눈높이), 'over'(어깨 위), 'end'(판이 끝나 위에서 보기)
    function night(mode) { if (mode === nightMode) return; nightMode = mode; yaw = null; const on = mode === 'eye' || mode === 'over'; torch.visible = aura.visible = on; sun.castShadow = !on; scene.fog = on ? nightFog : null; glows.forEach(g => { g.visible = !!mode; }); fans.forEach(f => { const c = f.geometry.attributes.color; for (let k = 1; k < FAN + 2; k++) c.setW(k, on ? 0 : 1); c.needsUpdate = true; }); fd = 1; lens(); theme(themeName); }
    // 고른 캐릭터의 눈이나 어깨 위에서. 몸이 도는 것을 살짝 늦게 따라가 덜 어지럽게
    function placeNight(env, dt) {
      const i = view.follow, p = cast[i].g.position, th = -cast[i].g.rotation.y, s = i < HS.NS; if (yaw === null) yaw = th; let d = th - yaw; d -= Math.round(d / 6.28318) * 6.28318; yaw += d * (1 - Math.exp(-dt * (nightMode === 'over' ? 5 : 9)));
      lift += ((env.held[i] >= 0 ? 1 : 0) - lift) * Math.min(1, dt * 5); const c = Math.cos(yaw), n = Math.sin(yaw), h = s ? 1.3 : 1.05, tc = Math.cos(th), tn = Math.sin(th);
      if (nightMode === 'over') { cam.position.set(p.x - c * 3.4, 4.6, p.z - n * 3.4); cam.lookAt(p.x + c * 2.4, 0.3, p.z + n * 2.4); }
      else { cam.position.set(p.x - c * 1.1 * lift, h + lift * 1.35, p.z - n * 1.1 * lift); cam.lookAt(p.x + c * 6, h - 0.35 - lift * 0.9, p.z + n * 6); }
      torch.position.set(p.x + tc * 0.35, h + 0.3 + lift * 0.9, p.z + tn * 0.35); torch.target.position.set(p.x + (tc + c) * 3, 0.45, p.z + (tn + n) * 3); aura.position.set(p.x, 1.9, p.z); const shut = s && env.hiding; torch.intensity = shut ? 0 : 2.3; aura.intensity = shut ? 0 : 0.42;
      view.az = Math.atan2(-c, -n); cam.updateMatrixWorld();
    }
    function place(dt) {
      const k = Math.min(1, dt * (view.play ? 7 : 4)), f = view.follow >= 0 ? cast[view.follow].g.position : null;
      fx += ((f ? f.x : view.tx) - fx) * k; fz += ((f ? f.z : view.tz) - fz) * k;
      const fit = Math.max(1, 1.42 / cam.aspect), D = (f ? (view.play ? 27 * Math.max(1, 1.15 / cam.aspect) : 15) : 43 * fit) * view.dist; fd += (D - fd) * (fd === 1 ? 1 : k);
      const e = view.el; cam.position.set(fx + Math.sin(view.az) * Math.cos(e) * fd, Math.sin(e) * fd, fz + Math.cos(view.az) * Math.cos(e) * fd); cam.lookAt(fx, f ? 0.6 : -0.6, fz);
      cam.updateMatrixWorld();
    }
    const rc = new T.Raycaster(), plane = new T.Plane(new T.Vector3(0, 1, 0), 0), nd = new T.Vector2();
    const aim = (px, py) => { nd.set(px / W * 2 - 1, 1 - py / H * 2); rc.setFromCamera(nd, cam); };
    function pickWall(px, py) { aim(px, py); wallG.updateMatrixWorld(true); const h = rc.intersectObjects(picks)[0]; return h ? h.object.userData.wall : -1; }
    function ground(px, py) { aim(px, py); const p = new T.Vector3(); return rc.ray.intersectPlane(plane, p) ? [p.x, p.z] : null; }

    // 화면에서 (px,py)에 가장 가까운 캐릭터
    function pickCast(px, py, reach) {
      let best = -1, bd = reach || 30; const v = new T.Vector3();
      cast.forEach((c, i) => { if (!c.g.visible) return; for (const h of [0.4, 1.1]) { v.set(c.g.position.x, h, c.g.position.z).project(cam); const d = Math.hypot((v.x + 1) / 2 * W - px, (1 - v.y) / 2 * H - py); if (d < bd) { bd = d; best = i; } } });
      return best;
    }

    let look = LOOK.light, themeName = 'light';
    function theme(name) { themeName = name; const L = look = nightMode ? (nightMode === 'end' ? LOOK.dark : NIGHT) : LOOK[name] || LOOK.light; hemi.color.copy(col(L.hemiSky)); hemi.groundColor.copy(col(L.hemiGround)); hemi.intensity = L.hemi; sun.color.copy(col(L.sun)); sun.intensity = L.sunI; sideM.color.copy(col(L.side)); lampM.emissiveIntensity = L.lantern * 1.2; lamps.forEach(p => { p.intensity = L.lantern * 0.9; }); fans.forEach(f => { f.material.color.copy(col(L.cone)); f.material.opacity = L.coneA; }); paintSand(L); }

    // prev/cur 사이를 a(0..1)만큼 섞어서 그림
    function draw(env, prev, a, dt, clock, show) {
      const N = HS.NS; crates.forEach((c, k) => { c.g.visible = k < env.nb; if (!c.g.visible) return; c.g.position.set(prev.bx[k] + (env.bx[k] - prev.bx[k]) * a, 0, prev.bz[k] + (env.bz[k] - prev.bz[k]) * a); c.wedge.visible = !!env.lock[k]; });
      cast.forEach((c, i) => {
        const x = prev.x[i] + (env.x[i] - prev.x[i]) * a, z = prev.z[i] + (env.z[i] - prev.z[i]) * a; let d = env.a[i] - prev.a[i]; if (d > Math.PI) d -= 6.2832; else if (d < -Math.PI) d += 6.2832;
        const jump = Math.hypot(x - c.g.position.x, z - c.g.position.z) > 2.5, th = prev.a[i] + d * a, out = env.out[i], go = !out && env.moved[i] > 0.1;
        c.g.position.x = x; c.g.position.z = z; c.g.rotation.y = -th; if (jump) c.phase = 0;
        c.phase += go ? dt * (c.kind === 'h' ? 13 : 11) : 0; c.bump = Math.max(0, c.bump - dt * 4); c.pop = Math.max(0, c.pop - dt * 2.2);
        const sw = go ? Math.sin(c.phase) : 0;
        c.feet[0].position.x = 0.1 + sw * 0.16; c.feet[1].position.x = 0.1 - sw * 0.16;
        const sq = c.bump * 0.28; c.b.scale.set(1 - sq, 1 + sq * 0.5, 1 + sq * 0.5);
        if (c.kind === 's') {
          c.b.position.y = Math.abs(sw) * 0.06; c.b.rotation.x = sw * 0.08;
          const hide = env.hiding ? 1 : 0; // 눈 가리고 세는 중
          c.arms.forEach((p, k) => { const s = k ? 1 : -1; p.rotation.z += ((hide ? 2.35 : env.held[i] >= 0 ? 1.6 : 0.2 + (k ? 0.5 : 0) + s * sw * 0.5) - p.rotation.z) * Math.min(1, dt * 10); p.rotation.y += ((hide ? s * 0.75 : 0) - p.rotation.y) * Math.min(1, dt * 10); });
          const f = fans[i]; f.visible = !env.hiding && !env.done;
          if (f.visible) { const P = f.geometry.attributes.position, q = P.array; q[0] = x; q[1] = 0.04 + i * 0.012; q[2] = z; for (let k = 0; k <= FAN; k++) { const t = th - HS.HALF_FOV + 2 * HS.HALF_FOV * k / FAN, cx = Math.cos(t), cz = Math.sin(t), L = env.yard.ray(x, z, cx, cz, env.view); q[k * 3 + 3] = x + cx * L; q[k * 3 + 4] = q[1]; q[k * 3 + 5] = z + cz * L; } P.needsUpdate = true; }
        } else {
          const hop = go ? Math.abs(Math.sin(c.phase * 0.5)) : 0, frozen = out && env.rules.thaw; c.down += ((out && !frozen ? 1 : 0) - c.down) * Math.min(1, dt * 7);
          c.b.position.y = hop * 0.22 + Math.sin(c.pop * Math.PI) * 0.9; c.b.rotation.x = c.down * 1.35; c.g.position.y = c.down * 0.12;
          c.arms.forEach(p => { p.rotation.z += ((env.held[i] >= 0 ? 1.5 : 0) - p.rotation.z) * Math.min(1, dt * 12); }); c.ears.forEach((e, k) => { e.rotation.z = go ? 0.75 - hop * 0.3 : Math.sin(clock * 2 + i + k) * 0.05; });
          c.white.color.setHex(out && !frozen ? 0x55595f : 0xffffff); c.ice.visible = !!frozen;
          const seen = !out && !env.hiding && env.seen(i - N); c.bang.visible = seen; if (seen) c.bang.position.y = 1.95 + Math.abs(Math.sin(clock * 9)) * 0.14;
        }
      });
      for (let i = 0; i < PUFF; i++) { const p = pf[i]; if (p.life > 0) { p.life -= dt * 1.7; p.vy -= dt * 7; p.x += p.vx * dt; p.y = Math.max(0.05, p.y + p.vy * dt); p.z += p.vz * dt; } const s = p.life > 0 ? p.s * Math.min(1, p.life * 2) : 0; M.compose(V.set(p.x || 0, p.y || -9, p.z || 0), Q, S.set(s, s, s)); puffs.setMatrixAt(i, M); } puffs.instanceMatrix.needsUpdate = true;
      ripple(dt); props(env, show, clock); marks(env, show, clock); if (nightMode === 'eye' || nightMode === 'over') placeNight(env, dt); else place(dt); renderer.render(scene, cam);
    }
    function onStep(env) {
      for (let i = 0; i < HS.NA; i++) if (env.bump[i] && cast[i].bump < 0.2) { cast[i].bump = 1; burst(env.x[i] + Math.cos(env.a[i]) * 0.45, 0.6, env.z[i] + Math.sin(env.a[i]) * 0.45, 3, 0xfff3d0, 1.3); }
      for (const e of env.events) { if (e.type === 'fake') continue; if (e.type === 'pop' || e.type === 'smoke') { burst(e.x, 0.8, e.z, 14, e.type === 'pop' ? 0xffd400 : 0xe9e4f2, 2.4); continue; } const j = HS.NS + e.h; cast[j].pop = 1; burst(env.x[j], 0.8, env.z[j], 14, e.type === 'catch' ? 0xffd400 : 0x9fdcff, 2.6); }
    }
    theme('light'); resize(O.width || 800, O.height || 600, 1);
    return { renderer, scene, cam, view, resize, theme, night, ring, get nightMode() { return nightMode; }, get yaw() { return yaw; }, setWalls, select, pickWall, pickCast, ground, draw, onStep, cast, get selected() { return selected; } };
  };
})(typeof globalThis !== 'undefined' ? globalThis : self);
