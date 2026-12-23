// 공용 3D 가구·사물 프롭 팩토리 (refs/개체ref_* 11종 기준 디테일 조립, 바닥 y=0 피벗 통일, 저채도 현실 톤)

const THREE = globalThis.window?.THREE;

function stdMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    map: opts.map || null,
    emissive: opts.emissive || 0x000000,
    emissiveMap: opts.emissiveMap || null,
    emissiveIntensity: opts.emissiveIntensity || 0,
    roughness: opts.roughness !== undefined ? opts.roughness : 0.78,
    metalness: opts.metalness !== undefined ? opts.metalness : 0.08,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity !== undefined ? opts.opacity : 1,
    side: opts.side !== undefined ? opts.side : THREE.FrontSide,
    depthWrite: opts.depthWrite !== undefined ? opts.depthWrite : true
  });
}

function addPart(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = shadow;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

// =========================================================
// 1. 관엽 화분 (refs/개체ref_화분.jpg: 화이트 세라믹 원통 화분 + 목대 + 다층 넓은 잎)
// =========================================================
export function addPottedPlant(builder, x, z, { scale = 1.0, potColor = 0xe4dfd5, solid = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.scale.setScalar(scale);
  builder.ctx.worldRoot.add(g);

  const potMat = stdMat(potColor, { roughness: 0.72, metalness: 0.04 });
  const soilMat = stdMat(0x3a2e25, { roughness: 0.95 });
  const pebbleMat = stdMat(0x8c877d, { roughness: 0.88 });
  const stemMat = stdMat(0x523e2e, { roughness: 0.9 });
  const leafMats = [
    stdMat(0x2c4727, { roughness: 0.65, side: THREE.DoubleSide }),
    stdMat(0x385732, { roughness: 0.62, side: THREE.DoubleSide }),
    stdMat(0x22381f, { roughness: 0.68, side: THREE.DoubleSide })
  ];

  // 세라믹 원통 화분 (y = 0 ~ 0.48)
  addPart(g, new THREE.CylinderGeometry(0.22, 0.195, 0.48, 18), potMat, 0, 0.24, 0);
  addPart(g, new THREE.CylinderGeometry(0.20, 0.20, 0.04, 16), soilMat, 0, 0.465, 0, 0, 0, 0, false);

  // 토양 위 자갈 포인트
  [[-0.09, 0.05], [0.08, -0.07], [0.02, 0.11], [-0.06, -0.09]].forEach(([px, pz]) => {
    addPart(g, new THREE.DodecahedronGeometry(0.032, 0), pebbleMat, px, 0.49, pz, 0.3, px * 6, 0, false);
  });

  // 자연스럽게 뻗은 4개 줄기
  const stems = [
    [0, 0, 0.04, 0.05, 0.92],
    [-0.06, 0.04, 0.14, -0.10, 0.78],
    [0.06, -0.03, -0.12, 0.12, 0.84],
    [-0.03, -0.06, -0.09, -0.11, 0.66]
  ];
  stems.forEach(([sx, sz, rx, rz, sh]) => {
    addPart(g, new THREE.CylinderGeometry(0.016, 0.026, sh, 7), stemMat, sx, 0.46 + sh / 2, sz, rx, 0, rz, false);
  });

  // 다층 떡갈고무나무 잎 클러스터 (넓고 납작한 잎사귀 20장, 원색 배제)
  const leafGeo = new THREE.SphereGeometry(0.14, 7, 6);
  leafGeo.scale(1.0, 0.18, 1.55);
  for (let i = 0; i < 20; i++) {
    const t = i / 20;
    const angle = i * 2.399; // 황금각 분포
    const rad = 0.06 + (1 - Math.abs(t - 0.5) * 1.4) * 0.22;
    const ly = 0.68 + t * 0.92;
    const lx = Math.cos(angle) * rad;
    const lz = Math.sin(angle) * rad;
    const tilt = 0.35 + (i % 3) * 0.18;
    const m = addPart(g, leafGeo, leafMats[i % leafMats.length], lx, ly, lz, tilt, -angle + Math.PI / 2, 0, false);
    const ls = 0.78 + ((i * 19) % 5) * 0.11;
    m.scale.setScalar(ls);
  }

  if (solid) builder.addCollider(x, z, 0.48 * scale, 0.48 * scale);
  return g;
}

// =========================================================
// 2. 원목 오픈 책장 + 저채도 책·소품 (refs/개체ref_책장.jpg)
// =========================================================
export function addBookshelf(builder, x, z, rotY = 0, { solid = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const oakMat = stdMat(0x9b744d, { map: builder.ctx.textures.woodGrain, roughness: 0.74 });
  const oakDark = stdMat(0x825f3d, { map: builder.ctx.textures.woodGrain, roughness: 0.78 });
  const W = 1.95;
  const H = 2.02;
  const D = 0.42;

  // 4개 슬림 원목 기둥 (오픈 프레임)
  [[-W / 2 + 0.03, -D / 2 + 0.03], [W / 2 - 0.03, -D / 2 + 0.03], [-W / 2 + 0.03, D / 2 - 0.03], [W / 2 - 0.03, D / 2 - 0.03]].forEach(([px, pz]) => {
    addPart(g, new THREE.BoxGeometry(0.055, H, 0.055), oakMat, px, H / 2, pz);
  });

  // 5단 선반 + 각 칸 뒤쪽 낮은 백스톱 판재
  const shelfYs = [0.14, 0.56, 0.98, 1.40, 1.82];
  shelfYs.forEach((sy, idx) => {
    addPart(g, new THREE.BoxGeometry(W - 0.04, 0.036, D), oakMat, 0, sy, 0);
    if (idx < 4) {
      addPart(g, new THREE.BoxGeometry(W - 0.10, 0.16, 0.022), oakDark, 0, sy + 0.10, -D / 2 + 0.025, 0, 0, 0, false);
    }
  });
  // 측면 가로 보강대
  [0.56, 1.40].forEach((sy) => {
    addPart(g, new THREE.BoxGeometry(0.03, 0.04, D - 0.06), oakDark, -W / 2 + 0.03, sy, 0, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.03, 0.04, D - 0.06), oakDark, W / 2 - 0.03, sy, 0, 0, 0, 0, false);
  });

  // 저채도 현실 톤 책 팔레트 (원색 완전 배제!)
  const bookPalette = [0xd9d2c5, 0x4b5159, 0x7c6a58, 0x8d8272, 0x41524a, 0xb8afa0, 0x69504d, 0x9c8e7a];
  const bookMats = bookPalette.map((c) => stdMat(c, { roughness: 0.84 }));

  // 세로 꽂힌 책 묶음 (높이/두께/기울기 불규칙)
  const standingGroups = [
    { shelf: 0, startX: -0.82, count: 6, leanLast: true },
    { shelf: 1, startX: -0.78, count: 5, leanLast: false },
    { shelf: 2, startX: -0.80, count: 7, leanLast: true },
    { shelf: 3, startX: 0.25,  count: 6, leanLast: false }
  ];
  let bIdx = 0;
  standingGroups.forEach((grp) => {
    let curX = grp.startX;
    const baseY = shelfYs[grp.shelf] + 0.018;
    for (let i = 0; i < grp.count; i++) {
      const bw = 0.028 + ((i * 7 + grp.shelf) % 3) * 0.010;
      const bh = 0.22 + ((i * 13 + grp.shelf * 5) % 5) * 0.022;
      const bd = 0.20 + ((i * 5) % 3) * 0.02;
      const tilt = (grp.leanLast && i === grp.count - 1) ? -0.18 : 0;
      const bx = curX + bw / 2 + (tilt ? 0.03 : 0);
      addPart(g, new THREE.BoxGeometry(bw, bh, bd), bookMats[bIdx % bookMats.length], bx, baseY + bh / 2, 0.02, 0, 0, tilt, false);
      curX += bw + 0.006;
      bIdx++;
    }
  });

  // 가로로 쌓은 책 더미 3곳
  [
    { shelf: 0, sx: -0.25, count: 4 },
    { shelf: 1, sx: 0.35,  count: 3 },
    { shelf: 2, sx: -0.15, count: 3 }
  ].forEach((st) => {
    let curY = shelfYs[st.shelf] + 0.018;
    for (let i = 0; i < st.count; i++) {
      const bh = 0.032;
      const bw = 0.24 - i * 0.015;
      const bd = 0.18;
      addPart(g, new THREE.BoxGeometry(bw, bh, bd), bookMats[(bIdx + i) % bookMats.length], st.sx, curY + bh / 2, 0.03, 0, (i - 1) * 0.06, 0, false);
      curY += bh;
    }
    bIdx += 3;
  });

  // 장식 소품: 미니 세라믹 병 2개 + 작은 탁상 시계/라디오 + 미니 램프 (개체ref_책장.jpg)
  const bottleMat = stdMat(0x3a2d24, { roughness: 0.28, metalness: 0.15 });
  addPart(g, new THREE.CylinderGeometry(0.038, 0.044, 0.15, 10), bottleMat, 0.42, shelfYs[2] + 0.095, 0.02, 0, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.022, 0.028, 0.10, 10), stdMat(0x2a2420, { roughness: 0.3 }), 0.54, shelfYs[2] + 0.07, 0.04, 0, 0, 0, false);
  // 미니 스탠드 램프 (3단 선반 좌측)
  addPart(g, new THREE.SphereGeometry(0.065, 10, 8), stdMat(0xd9ccb4, { roughness: 0.78 }), -0.58, shelfYs[3] + 0.08, 0.02, 0, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.06, 0.11, 0.13, 14), stdMat(0xf5e8cf, {
    map: builder.ctx.textures.lampPleats, emissive: 0xffcf80, emissiveIntensity: 0.55, roughness: 0.6
  }), -0.58, shelfYs[3] + 0.19, 0.02, 0, 0, 0, false);

  if (solid) {
    const isEW = Math.abs(Math.sin(rotY)) > 0.7;
    builder.addCollider(x, z, isEW ? D + 0.08 : W + 0.08, isEW ? W + 0.08 : D + 0.08);
  }
  return g;
}

// =========================================================
// 3. 월넛 호텔 책상 (refs/개체ref_호텔책상.jpg: 라운드 상판 + 2단 서랍 원통 다리 + 황동 손잡이)
// =========================================================
export function addHotelDesk(builder, x, z, rotY = 0, { width = 1.62, depth = 0.70, woodColor = 0x5c3e2b, solid = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const woodMat = stdMat(woodColor, { map: builder.ctx.textures.woodGrain, roughness: 0.62, metalness: 0.06 });
  const darkWood = stdMat(0x3b271b, { roughness: 0.75 });
  const brassMat = stdMat(0xc4a45e, { metalness: 0.85, roughness: 0.25 });

  const H = 0.74;
  const topThick = 0.052;
  const innerW = width - depth;

  // 라운드 엔드 상판 (중앙 직육면체 + 좌/우 반원 실린더로 부드러운 캡슐 형태)
  addPart(g, new THREE.BoxGeometry(Math.max(0.2, innerW), topThick, depth), woodMat, 0, H - topThick / 2, 0);
  addPart(g, new THREE.CylinderGeometry(depth / 2, depth / 2, topThick, 18), woodMat, -innerW / 2, H - topThick / 2, 0);
  addPart(g, new THREE.CylinderGeometry(depth / 2, depth / 2, topThick, 18), woodMat, innerW / 2, H - topThick / 2, 0);

  // 상판 아래 전면 에이프런 바
  addPart(g, new THREE.BoxGeometry(width - 0.56, 0.08, 0.05), darkWood, 0.10, H - topThick - 0.04, depth / 2 - 0.14, 0, 0, 0, false);

  // 좌측 2단 서랍 원통형 페데스탈 (y = 0 ~ H - topThick)
  const pedH = H - topThick;
  const pedX = -width / 2 + 0.34;
  addPart(g, new THREE.CylinderGeometry(0.23, 0.23, pedH - 0.03, 18), woodMat, pedX, (pedH - 0.03) / 2 + 0.03, 0);
  addPart(g, new THREE.CylinderGeometry(0.21, 0.21, 0.03, 16), darkWood, pedX, 0.015, 0, 0, 0, 0, false);
  // 서랍 가로 틈새 링 + 황동 드롭 손잡이 2개
  addPart(g, new THREE.CylinderGeometry(0.233, 0.233, 0.012, 18), darkWood, pedX, pedH * 0.52, 0, 0, 0, 0, false);
  [pedH * 0.76, pedH * 0.32].forEach((hy) => {
    addPart(g, new THREE.SphereGeometry(0.016, 8, 8), brassMat, pedX, hy, 0.238, 0, 0, 0, false);
    addPart(g, new THREE.CylinderGeometry(0.008, 0.011, 0.032, 8), brassMat, pedX, hy - 0.02, 0.242, 0, 0, 0, false);
  });

  // 우측 원목 슬래브 다리
  const legX = width / 2 - 0.26;
  addPart(g, new THREE.BoxGeometry(0.075, pedH - 0.02, depth - 0.14), woodMat, legX, (pedH - 0.02) / 2 + 0.02, 0);
  addPart(g, new THREE.BoxGeometry(0.085, 0.02, depth - 0.12), darkWood, legX, 0.01, 0, 0, 0, 0, false);

  if (solid) {
    const isEW = Math.abs(Math.sin(rotY)) > 0.7;
    builder.addCollider(x, z, isEW ? depth + 0.06 : width + 0.06, isEW ? width + 0.06 : depth + 0.06);
  }
  return { group: g, topY: H };
}

// =========================================================
// 4. 작은 의자 (책상용 원목+패브릭 쿠션 의자)
// =========================================================
export function addDeskChair(builder, x, z, rotY = 0, { fabricColor = 0x5c534a, solid = false } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const woodMat = stdMat(0x4f3625, { roughness: 0.7 });
  const seatMat = stdMat(fabricColor, { map: builder.ctx.textures.fabricWeave, roughness: 0.88 });

  // 4개 테이퍼 원목 다리
  [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([lx, lz]) => {
    addPart(g, new THREE.CylinderGeometry(0.018, 0.013, 0.43, 8), woodMat, lx, 0.215, lz);
  });
  // 쿠션 좌판 (y = 0.43 ~ 0.49)
  addPart(g, new THREE.BoxGeometry(0.45, 0.06, 0.44), seatMat, 0, 0.46, 0);
  // 등받이 지주 2개 + 패브릭 등받이 쿠션
  [-0.17, 0.17].forEach((bx) => {
    addPart(g, new THREE.CylinderGeometry(0.016, 0.016, 0.40, 8), woodMat, bx, 0.65, -0.20, -0.08, 0, 0, false);
  });
  addPart(g, new THREE.BoxGeometry(0.44, 0.26, 0.055), seatMat, 0, 0.76, -0.21, -0.08, 0, 0, false);

  if (solid) builder.addCollider(x, z, 0.48, 0.48);
  return g;
}

// =========================================================
// 5. 탁상 램프 & 플로어 램프 (refs/개체ref_램프.jpg: 브러시드 황동 + 주름 린넨 갓)
// =========================================================
export function addDeskLamp(builder, x, y, z, { lightColor = 0xffcf82, intensity = 0.72, distance = 8.5 } = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  builder.ctx.worldRoot.add(g);

  const brassMat = stdMat(0xc9b07a, { metalness: 0.84, roughness: 0.24 });
  const shadeMat = stdMat(0xf7ecd6, {
    map: builder.ctx.textures.lampPleats,
    emissive: lightColor,
    emissiveMap: builder.ctx.textures.lampPleats,
    emissiveIntensity: 0.92,
    roughness: 0.65,
    side: THREE.DoubleSide
  });

  // 묵직한 황동 원형 받침 (y = 0 ~ 0.026)
  addPart(g, new THREE.CylinderGeometry(0.095, 0.10, 0.026, 20), brassMat, 0, 0.013, 0, 0, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.022, 0.032, 0.025, 12), brassMat, 0, 0.038, 0, 0, 0, 0, false);
  // 슬림 황동 기둥 (y = 0.04 ~ 0.38)
  addPart(g, new THREE.CylinderGeometry(0.009, 0.009, 0.34, 10), brassMat, 0, 0.21, 0, 0, 0, 0, false);
  // 주름 린넨 원뿔형 갓 + 내부 발광 전구
  addPart(g, new THREE.CylinderGeometry(0.082, 0.145, 0.185, 22, 1, true), shadeMat, 0, 0.43, 0, 0, 0, 0, false);
  addPart(g, new THREE.SphereGeometry(0.032, 10, 8), stdMat(0xfff5dc, {
    emissive: 0xffd58a, emissiveIntensity: 1.4, roughness: 0.2
  }), 0, 0.39, 0, 0, 0, 0, false);

  if (intensity > 0) {
    builder.addPointLight(x, y + 0.44, z, lightColor, intensity, distance, false, 2);
  }
  return g;
}

export function addFloorLamp(builder, x, z, { lightColor = 0xffd28e, intensity = 0.78, solid = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  builder.ctx.worldRoot.add(g);

  const metalMat = stdMat(0x2c2f36, { metalness: 0.72, roughness: 0.32 });
  const brassMat = stdMat(0xc4a45e, { metalness: 0.85, roughness: 0.25 });
  const shadeMat = stdMat(0xf5e9d3, {
    map: builder.ctx.textures.lampPleats,
    emissive: lightColor,
    emissiveIntensity: 0.85,
    roughness: 0.65,
    side: THREE.DoubleSide
  });

  addPart(g, new THREE.CylinderGeometry(0.16, 0.17, 0.03, 18), metalMat, 0, 0.015, 0, 0, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.015, 0.018, 1.46, 10), metalMat, 0, 0.76, 0);
  addPart(g, new THREE.CylinderGeometry(0.022, 0.022, 0.06, 10), brassMat, 0, 1.49, 0, 0, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.12, 0.21, 0.26, 20, 1, true), shadeMat, 0, 1.56, 0, 0, 0, 0, false);

  if (intensity > 0) {
    builder.addPointLight(x, 1.52, z, lightColor, intensity, 9.5, false, 2);
  }
  if (solid) builder.addCollider(x, z, 0.34, 0.34);
  return g;
}

// =========================================================
// 6. 유리 컵 (refs/개체ref_컵.jpg: 12면 투명 텀블러 + 두꺼운 유리 바닥 + 물 수면)
// =========================================================
export function addGlassCup(builder, x, y, z) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  builder.ctx.worldRoot.add(g);

  const glassMat = stdMat(0xdcebf5, {
    transparent: true, opacity: 0.42, roughness: 0.08, metalness: 0.16, side: THREE.DoubleSide, depthWrite: false
  });
  const baseMat = stdMat(0xe8f3fa, {
    transparent: true, opacity: 0.58, roughness: 0.1, metalness: 0.15
  });
  const waterMat = stdMat(0x9fd0e8, {
    transparent: true, opacity: 0.28, roughness: 0.12, depthWrite: false
  });

  addPart(g, new THREE.CylinderGeometry(0.034, 0.032, 0.016, 12), baseMat, 0, 0.008, 0, 0, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.042, 0.033, 0.105, 12, 1, true), glassMat, 0, 0.06, 0, 0, 0, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.038, 0.032, 0.055, 12), waterMat, 0, 0.044, 0, 0, 0, 0, false);
  addPart(g, new THREE.TorusGeometry(0.042, 0.003, 6, 16), baseMat, 0, 0.112, 0, Math.PI / 2, 0, 0, false);
  return g;
}

// =========================================================
// 7. 호텔 침대 (refs/개체ref_침대.jpg: 프레임·매트리스·접힌 흰 이불·베이지 러너·베개 2개·협탁·펜던트등)
// =========================================================
export function addHotelBed(builder, x, z, rotY = 0, {
  width = 2.05,
  length = 2.25,
  runnerColor = 0x9b896f,
  withNightstand = true,
  withPendant = true,
  solid = true
} = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const fabricTex = builder.ctx.textures.fabricWeave;
  const woodMat = stdMat(0x5b4432, { map: builder.ctx.textures.woodGrain, roughness: 0.72 });
  const baseFabric = stdMat(0x6e6257, { map: fabricTex, roughness: 0.9 });
  const mattressMat = stdMat(0xeae6de, { map: fabricTex, roughness: 0.88 });
  const duvetMat = stdMat(0xf4f1ea, { map: fabricTex, roughness: 0.86 });
  const runnerMat = stdMat(runnerColor, { map: fabricTex, roughness: 0.88 });
  const pillowMat = stdMat(0xf7f5ef, { map: fabricTex, roughness: 0.86 });

  // 바닥 걸림쇠(토킥) + 패브릭 침대 프레임 (y = 0 ~ 0.34)
  addPart(g, new THREE.BoxGeometry(width - 0.18, 0.08, length - 0.18), stdMat(0x2a211b, { roughness: 0.85 }), 0, 0.04, 0, 0, 0, 0, false);
  addPart(g, new THREE.BoxGeometry(width, 0.26, length), baseFabric, 0, 0.21, 0);

  // 뒤쪽 원목+패브릭 헤드보드 (z = -length/2)
  addPart(g, new THREE.BoxGeometry(width + 0.16, 1.12, 0.12), woodMat, 0, 0.56, -length / 2 - 0.06);
  addPart(g, new THREE.BoxGeometry(width - 0.06, 0.62, 0.08), baseFabric, 0, 0.78, -length / 2 + 0.03, 0, 0, 0, false);

  // 매트리스 (y = 0.34 ~ 0.55, 프레임보다 안쪽 → Z-fighting 0%)
  addPart(g, new THREE.BoxGeometry(width - 0.10, 0.21, length - 0.12), mattressMat, 0, 0.445, 0.02, 0, 0, 0, false);

  // 풍성한 흰 이불 (y = 0.55 ~ 0.66, 매트리스보다 살짝 넓게 덮음)
  const duvetL = length * 0.72;
  const duvetZ = length / 2 - duvetL / 2 - 0.01;
  addPart(g, new THREE.BoxGeometry(width + 0.04, 0.11, duvetL), duvetMat, 0, 0.605, duvetZ, 0, 0, 0, false);
  // 이불 상단 접힌 깃 (y = 0.66 ~ 0.69)
  addPart(g, new THREE.BoxGeometry(width + 0.02, 0.038, 0.26), duvetMat, 0, 0.672, duvetZ - duvetL / 2 + 0.14, 0, 0, 0, false);

  // 발치 베이지 호텔 베드 러너 (y = 0.675, 이불보다 살짝 더 넓게 → Z-fighting 0%)
  addPart(g, new THREE.BoxGeometry(width + 0.08, 0.028, 0.52), runnerMat, 0, 0.675, length / 2 - 0.34, 0, 0, 0, false);
  // 러너 좌우 측면 늘어짐
  addPart(g, new THREE.BoxGeometry(0.03, 0.22, 0.52), runnerMat, -(width + 0.06) / 2, 0.56, length / 2 - 0.34, 0, 0, 0, false);
  addPart(g, new THREE.BoxGeometry(0.03, 0.22, 0.52), runnerMat, (width + 0.06) / 2, 0.56, length / 2 - 0.34, 0, 0, 0, false);

  // 도톰한 베개 2개 (헤드보드에 비스듬히 기댐)
  const pw = width * 0.40;
  [-width * 0.23, width * 0.23].forEach((px) => {
    addPart(g, new THREE.BoxGeometry(pw, 0.14, 0.38), pillowMat, px, 0.64, -length / 2 + 0.34, 0.28, 0, 0, false);
  });

  // 플로팅 협탁 + 디지털 시계 (좌측)
  if (withNightstand) {
    const nx = -width / 2 - 0.34;
    const nz = -length / 2 + 0.22;
    addPart(g, new THREE.BoxGeometry(0.48, 0.16, 0.40), woodMat, nx, 0.48, nz, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.12, 0.065, 0.055), stdMat(0x1f2226, { roughness: 0.4 }), nx, 0.59, nz, 0, 0.15, 0, false);
    addPart(g, new THREE.BoxGeometry(0.08, 0.025, 0.01), stdMat(0x7effa8, { emissive: 0x35d46b, emissiveIntensity: 1.0 }), nx, 0.592, nz + 0.028, 0, 0.15, 0, false);
  }

  // 원통형 천장 펜던트 침대등 (우측, refs/개체ref_침대.jpg)
  if (withPendant) {
    const px = width / 2 + 0.28;
    const pz = -length / 2 + 0.28;
    addPart(g, new THREE.CylinderGeometry(0.008, 0.008, 1.35, 6), stdMat(0x222428, { metalness: 0.6 }), px, 2.52, pz, 0, 0, 0, false);
    addPart(g, new THREE.CylinderGeometry(0.085, 0.085, 0.54, 14), stdMat(0xfff2d6, {
      emissive: 0xffcf80, emissiveIntensity: 1.15, roughness: 0.4
    }), px, 1.62, pz, 0, 0, 0, false);
  }

  if (solid) {
    const isEW = Math.abs(Math.sin(rotY)) > 0.7;
    builder.addCollider(x, z, isEW ? length + 0.1 : width + 0.15, isEW ? width + 0.15 : length + 0.1);
  }
  return g;
}

// =========================================================
// 8. 입체 호텔 객실 창문 (refs/개체ref_창문.png & 침대.jpg: 실제 개구부 뚫린 창문 / 프레임·블라인드·커튼·투명 유리)
// =========================================================
export function addHotelWindow(builder, x, y, z, rotY = 0, { width = 2.6, height = 1.75, openAperture = false } = {}) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const frameMat = stdMat(0x25282e, { metalness: 0.55, roughness: 0.42 });
  const sashMat = stdMat(0xdcdad4, { roughness: 0.55 });
  const blindMat = stdMat(0x1f2226, { roughness: 0.65 });
  const curtainMat = stdMat(0xc9c0b1, { map: builder.ctx.textures.fabricWeave, roughness: 0.9 });

  if (openAperture) {
    // 실제 뚫린 창문: 벽 두께를 감싸는 깊은 매립 창틀 + 반투명 유리판 (뒤편 3D 외부 야경이 그대로 보임!)
    const glassMat = stdMat(0x9fc2e6, {
      transparent: true,
      opacity: 0.13,
      roughness: 0.08,
      metalness: 0.25,
      depthWrite: false
    });
    addPart(g, new THREE.PlaneGeometry(width - 0.12, height - 0.12), glassMat, 0, 0, -0.04, 0, 0, 0, false);

    // 벽 두께(0.32m)를 관통하는 깊은 창대/인방/측면 프레임 (벽 절단면 완벽 마감)
    addPart(g, new THREE.BoxGeometry(width + 0.14, 0.10, 0.38), sashMat, 0, height / 2, -0.06, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(width + 0.20, 0.11, 0.44), sashMat, 0, -height / 2, -0.03, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.11, height + 0.06, 0.38), sashMat, -width / 2, 0, -0.06, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.11, height + 0.06, 0.38), sashMat, width / 2, 0, -0.06, 0, 0, 0, false);
    // 내부 중앙 멀리언 + 실버 잠금 손잡이
    addPart(g, new THREE.BoxGeometry(0.075, height - 0.08, 0.12), sashMat, 0, 0, -0.02, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.03, 0.14, 0.05), stdMat(0xc5cbd4, { metalness: 0.85, roughness: 0.22 }), -0.05, -0.05, 0.07, 0, 0, 0, false);
  } else {
    // 평면 벽면 부착형 폴백
    const viewMat = stdMat(0xffffff, {
      map: builder.ctx.textures.nightWindowView,
      emissive: 0xffffff,
      emissiveMap: builder.ctx.textures.nightWindowView,
      emissiveIntensity: 0.62,
      roughness: 0.15,
      metalness: 0.25
    });
    addPart(g, new THREE.PlaneGeometry(width - 0.16, height - 0.16), viewMat, 0, 0, 0.02, 0, 0, 0, false);

    addPart(g, new THREE.BoxGeometry(width + 0.10, 0.10, 0.16), sashMat, 0, height / 2, 0.06, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(width + 0.16, 0.10, 0.20), sashMat, 0, -height / 2, 0.08, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.10, height, 0.16), sashMat, -width / 2, 0, 0.06, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.10, height, 0.16), sashMat, width / 2, 0, 0.06, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.08, height - 0.10, 0.12), sashMat, 0, 0, 0.06, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.03, 0.14, 0.05), stdMat(0xc5cbd4, { metalness: 0.85, roughness: 0.22 }), -0.05, -0.05, 0.13, 0, 0, 0, false);
  }

  // 상단 블랙 베네시안 블라인드 하우징 + 슬랫 묶음 + 조절 끈 (개체ref_창문.png)
  addPart(g, new THREE.BoxGeometry(width + 0.22, 0.10, 0.14), frameMat, 0, height / 2 + 0.10, 0.12, 0, 0, 0, false);
  for (let i = 0; i < 5; i++) {
    addPart(g, new THREE.BoxGeometry(width + 0.16, 0.022, 0.08), blindMat, 0, height / 2 - 0.02 - i * 0.042, 0.14, 0.18, 0, 0, false);
  }
  addPart(g, new THREE.CylinderGeometry(0.006, 0.006, height * 0.72, 6), blindMat, width / 2 + 0.08, 0.12, 0.15, 0, 0, 0, false);

  // 좌우 주름 커튼 드레이프
  [-1, 1].forEach((side) => {
    for (let p = 0; p < 3; p++) {
      addPart(g, new THREE.CylinderGeometry(0.065, 0.075, height + 0.36, 8), curtainMat,
        side * (width / 2 + 0.06 + p * 0.09), -0.06, 0.16 + (p % 2) * 0.03, 0, 0, 0, false);
    }
  });
  return g;
}

// =========================================================
// 9. 호텔 프론트 데스크 + 백월 수직 리브/3연작 소나무 액자 + 키오스크 (refs/개체ref_호텔데스크.jpg)
// =========================================================
export function addHotelFrontDesk(builder, x, z, backWallZ = -6.45) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  builder.ctx.worldRoot.add(g);

  const stoneMat = stdMat(0xcabfae, { map: builder.ctx.textures.terrazzoStone, roughness: 0.58, metalness: 0.06 });
  const topMat = stdMat(0xdcd3c4, { map: builder.ctx.textures.terrazzoStone, roughness: 0.42, metalness: 0.08 });
  const darkMat = stdMat(0x282422, { roughness: 0.65, metalness: 0.35 });
  const screenMat = stdMat(0x161b22, { roughness: 0.25, metalness: 0.3 });

  const W = 5.4;
  const H = 1.06;
  const D = 0.90;

  // 하단 리세스 토킥 + 테라조 석재 모놀리스 카운터 + 상판
  addPart(g, new THREE.BoxGeometry(W - 0.14, 0.08, D - 0.12), darkMat, 0, 0.04, 0, 0, 0, 0, false);
  addPart(g, new THREE.BoxGeometry(W, H - 0.08, D), stoneMat, 0, 0.08 + (H - 0.08) / 2, 0);
  addPart(g, new THREE.BoxGeometry(W + 0.10, 0.065, D + 0.10), topMat, 0, H + 0.032, 0, 0, 0, 0, false);
  // 하단 간접 따뜻한 LED 스트립
  addPart(g, new THREE.BoxGeometry(W - 0.2, 0.025, 0.03), stdMat(0xffe0a8, { emissive: 0xffc66e, emissiveIntensity: 1.0 }), 0, 0.085, D / 2 - 0.02, 0, 0, 0, false);

  // 데스크 위 모니터 2대 + 숙박부 + 호출 벨 + 미니 유리 화병
  [-1.55, 1.55].forEach((mx) => {
    addPart(g, new THREE.BoxGeometry(0.18, 0.02, 0.14), darkMat, mx, H + 0.075, -0.05, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.04, 0.16, 0.03), darkMat, mx, H + 0.16, -0.08, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.54, 0.32, 0.035), darkMat, mx, H + 0.28, -0.06, 0, 0, 0, false);
    addPart(g, new THREE.BoxGeometry(0.50, 0.28, 0.01), screenMat, mx, H + 0.28, -0.082, 0, 0, 0, false);
  });
  // 중앙 가죽 숙박부 & 황동 호출 벨
  addPart(g, new THREE.BoxGeometry(0.36, 0.03, 0.26), stdMat(0x452d22, { roughness: 0.72 }), -0.35, H + 0.08, 0.18, 0, 0.08, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.045, 0.055, 0.035, 14), stdMat(0xc9a85c, { metalness: 0.85, roughness: 0.22 }), 0.48, H + 0.082, 0.22, 0, 0, 0, false);

  builder.addCollider(x, z, W + 0.12, D + 0.12);

  // 백월 건축 피처 (수직 스톤/브론즈 리브 + 3연작 소나무 액자, refs/개체ref_호텔데스크.jpg)
  const wallY = 1.9;
  for (let rx = -3.6; rx <= 3.6; rx += 0.72) {
    builder.makeBox(0.09, 3.6, 0.12, 0x8f8270, x + rx, wallY, backWallZ + 0.08, { castShadow: false, roughness: 0.65 });
  }
  // 3연작 소나무 수묵화 액자 (CanvasTexture)
  [-1.35, 0, 1.35].forEach((fx, idx) => {
    builder.addWallPoster(x + fx, 2.25, backWallZ + 0.16, 0, 0.96, 1.38, (c, w, h) => {
      c.fillStyle = '#826444';
      c.fillRect(0, 0, w, h);
      c.fillStyle = '#efe7d8';
      c.fillRect(14, 14, w - 28, h - 28);
      // 수묵 소나무 줄기와 가지 실루엣
      c.strokeStyle = '#4f3b28';
      c.lineWidth = 14;
      c.beginPath();
      c.moveTo(w * (0.45 + idx * 0.05), h - 26);
      c.quadraticCurveTo(w * 0.56, h * 0.55, w * (0.42 + idx * 0.08), h * 0.22);
      c.stroke();
      c.fillStyle = '#5c4630';
      [[0.46, 0.22, 84, 34], [0.62, 0.34, 72, 28], [0.36, 0.42, 66, 24]].forEach(([px, py, rw, rh]) => {
        c.beginPath();
        c.ellipse(w * px, h * py, rw, rh, 0, 0, Math.PI * 2);
        c.fill();
      });
    });
  });

  // 우측 스탠딩 대기표/체크인 키오스크 (refs/개체ref_호텔데스크.jpg 우측 — UI CanvasTexture 포함)
  const kx = x + 3.55;
  const kz = z - 0.35;
  const kg = new THREE.Group();
  kg.position.set(kx, 0, kz);
  builder.ctx.worldRoot.add(kg);
  addPart(kg, new THREE.BoxGeometry(0.46, 0.04, 0.42), darkMat, 0, 0.02, 0, 0, 0, 0, false);
  addPart(kg, new THREE.BoxGeometry(0.38, 1.48, 0.14), stdMat(0xd6cfc2, { roughness: 0.5 }), 0, 0.76, 0);
  const kc = document.createElement('canvas');
  kc.width = 160;
  kc.height = 240;
  const kctx = kc.getContext('2d');
  kctx.fillStyle = '#1b2330';
  kctx.fillRect(0, 0, 160, 240);
  kctx.fillStyle = '#f2eadc';
  kctx.fillRect(10, 14, 140, 212);
  kctx.fillStyle = '#2c241d';
  kctx.font = 'bold 16px sans-serif';
  kctx.textAlign = 'center';
  kctx.fillText('GRAND HOTEL', 80, 44);
  kctx.fillStyle = '#5c4b3a';
  kctx.font = '12px sans-serif';
  kctx.fillText('CHECK-IN / INFO', 80, 68);
  kctx.fillStyle = '#2d445c';
  kctx.fillRect(24, 96, 112, 34);
  kctx.fillRect(24, 144, 112, 34);
  kctx.fillStyle = '#ffffff';
  kctx.font = 'bold 13px sans-serif';
  kctx.fillText('체크인 안내', 80, 118);
  kctx.fillText('객실 호출', 80, 166);
  const kTex = new THREE.CanvasTexture(kc);
  addPart(kg, new THREE.PlaneGeometry(0.30, 0.44), stdMat(0xffffff, {
    map: kTex, emissive: 0xffe8c4, emissiveMap: kTex, emissiveIntensity: 0.55, roughness: 0.3
  }), 0, 1.15, 0.075, 0, 0, 0, false);
  builder.addCollider(kx, kz, 0.48, 0.44);

  return g;
}

// =========================================================
// 10. 모던 3인 라운지 쇼파 + 오토만 + 커피 테이블 (refs/개체ref_쇼파_작은의자.png)
// =========================================================
export function addLoungeSofa(builder, x, z, rotY = 0, {
  fabricColor = 0x3b4d63, // 차분한 저채도 슬레이트 네이비 (원색 배제)
  withOttoman = true,
  solid = true
} = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const fabricMat = stdMat(fabricColor, { map: builder.ctx.textures.fabricWeave, roughness: 0.9 });
  const cushionDark = stdMat(0x2f3e52, { map: builder.ctx.textures.fabricWeave, roughness: 0.92 });
  const pillowMat = stdMat(0x7a6f64, { map: builder.ctx.textures.fabricWeave, roughness: 0.9 });
  const steelMat = stdMat(0xadb5bf, { metalness: 0.85, roughness: 0.25 });

  const W = 2.48;
  const D = 0.92;

  // 슬림 메탈 다리 4개 (y = 0 ~ 0.13)
  [[-W / 2 + 0.12, -D / 2 + 0.10], [W / 2 - 0.12, -D / 2 + 0.10], [-W / 2 + 0.12, D / 2 - 0.10], [W / 2 - 0.12, D / 2 - 0.10]].forEach(([lx, lz]) => {
    addPart(g, new THREE.CylinderGeometry(0.016, 0.012, 0.13, 8), steelMat, lx, 0.065, lz, 0, 0, 0, false);
  });

  // 하부 베이스 프레임 (y = 0.13 ~ 0.27)
  addPart(g, new THREE.BoxGeometry(W, 0.14, D), cushionDark, 0, 0.20, 0);

  // 3분할 좌판 쿠션 (y = 0.27 ~ 0.43, 좌우 간격 0.02m로 입체감 강조)
  const seatW = 0.68;
  [-0.70, 0, 0.70].forEach((sx) => {
    addPart(g, new THREE.BoxGeometry(seatW, 0.16, D - 0.10), fabricMat, sx, 0.35, 0.03);
  });

  // 3분할 등받이 쿠션 + 상단 헤드레스트 볼스터 (y = 0.43 ~ 0.92)
  [-0.70, 0, 0.70].forEach((sx) => {
    addPart(g, new THREE.BoxGeometry(seatW, 0.34, 0.22), fabricMat, sx, 0.60, -D / 2 + 0.16, -0.14, 0, 0);
    addPart(g, new THREE.BoxGeometry(seatW - 0.02, 0.17, 0.18), fabricMat, sx, 0.84, -D / 2 + 0.14, 0.08, 0, 0, false);
  });

  // 좌우 넓은 경사 팔걸이
  [-W / 2 + 0.14, W / 2 - 0.14].forEach((ax) => {
    addPart(g, new THREE.BoxGeometry(0.28, 0.24, D - 0.04), cushionDark, ax, 0.39, 0);
    addPart(g, new THREE.BoxGeometry(0.32, 0.10, D - 0.08), fabricMat, ax, 0.54, 0, 0, 0, ax < 0 ? 0.18 : -0.18, false);
  });

  // 자연스럽게 기댄 장식 쿠션 2개
  addPart(g, new THREE.BoxGeometry(0.34, 0.32, 0.11), pillowMat, -0.82, 0.56, -0.10, -0.25, 0.35, 0.12, false);
  addPart(g, new THREE.BoxGeometry(0.30, 0.28, 0.10), pillowMat, 0.80, 0.55, -0.12, -0.22, -0.32, -0.10, false);

  if (solid) {
    const isEW = Math.abs(Math.sin(rotY)) > 0.7;
    builder.addCollider(x, z, isEW ? D + 0.08 : W + 0.08, isEW ? W + 0.08 : D + 0.08);
  }

  // 매칭 오토만 발받침 (쇼파 앞쪽 좌측)
  if (withOttoman) {
    const ox = -0.85;
    const oz = 1.15;
    const og = new THREE.Group();
    og.position.set(ox, 0, oz);
    g.add(og);
    [[-0.26, -0.22], [0.26, -0.22], [-0.26, 0.22], [0.26, 0.22]].forEach(([lx, lz]) => {
      addPart(og, new THREE.CylinderGeometry(0.014, 0.011, 0.12, 8), steelMat, lx, 0.06, lz, 0, 0, 0, false);
    });
    addPart(og, new THREE.BoxGeometry(0.68, 0.24, 0.56), fabricMat, 0, 0.24, 0);
    addPart(og, new THREE.BoxGeometry(0.64, 0.05, 0.52), cushionDark, 0, 0.37, 0, 0, 0, 0, false);
  }

  return g;
}

export function addCoffeeTable(builder, x, z, rotY = 0, { width = 1.18, depth = 0.64, solid = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const topMat = stdMat(0xdad4c8, { roughness: 0.45, metalness: 0.05 });
  const legMat = stdMat(0x4f3827, { map: builder.ctx.textures.woodGrain, roughness: 0.72 });

  const H = 0.40;
  // 둥근 모서리 느낌의 모던 테이블 상판 + 4개 사선 원목 다리
  addPart(g, new THREE.BoxGeometry(width, 0.04, depth), topMat, 0, H - 0.02, 0);
  [[-width / 2 + 0.14, -depth / 2 + 0.12], [width / 2 - 0.14, -depth / 2 + 0.12], [-width / 2 + 0.14, depth / 2 - 0.12], [width / 2 - 0.14, depth / 2 - 0.12]].forEach(([lx, lz]) => {
    addPart(g, new THREE.CylinderGeometry(0.022, 0.014, H - 0.04, 8), legMat, lx, (H - 0.04) / 2, lz, 0, 0, 0, false);
  });
  // 상판 위 저채도 잡지 & 세라믹 트레이
  addPart(g, new THREE.BoxGeometry(0.26, 0.02, 0.20), stdMat(0xc9c0b0, { roughness: 0.8 }), -0.22, H + 0.01, 0.04, 0, 0.14, 0, false);
  addPart(g, new THREE.CylinderGeometry(0.12, 0.11, 0.018, 14), stdMat(0x5a4a3c, { roughness: 0.7 }), 0.26, H + 0.009, -0.02, 0, 0, 0, false);

  if (solid) {
    const isEW = Math.abs(Math.sin(rotY)) > 0.7;
    builder.addCollider(x, z, isEW ? depth + 0.06 : width + 0.06, isEW ? width + 0.06 : depth + 0.06);
  }
  return { group: g, topY: H };
}

// =========================================================
// 12. 적재용 종이 박스 / 목재 보관 상자 더미 (701호 침대 대체 및 창고 소품, y=0 바닥 밀착)
// =========================================================
export function addStorageBoxStack(builder, x, z, rotY = 0, { variant = 'tall', solid = true } = {}) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  builder.ctx.worldRoot.add(g);

  const kraftDark = stdMat(0x8a6d4b, { roughness: 0.90 });
  const kraftMid = stdMat(0x9e7f5a, { roughness: 0.88 });
  const kraftLight = stdMat(0xb2946e, { roughness: 0.86 });
  const tapeMat = stdMat(0xc8b58a, { roughness: 0.55 });
  const labelMat = stdMat(0xe5dfd1, { roughness: 0.82 });
  const woodCrateMat = stdMat(0x6b523b, { map: builder.ctx.textures.woodGrain, roughness: 0.82 });

  const addCardboardBox = (bw, bh, bd, px, baseY, pz, ry, mat) => {
    const bg = new THREE.Group();
    bg.position.set(px, baseY + bh / 2, pz);
    bg.rotation.y = ry;
    g.add(bg);
    addPart(bg, new THREE.BoxGeometry(bw, bh, bd), mat, 0, 0, 0);
    // 상단 포장 테이프 띠 + 앞면 취급 주의 라벨
    addPart(bg, new THREE.BoxGeometry(bw + 0.008, 0.008, 0.075), tapeMat, 0, bh / 2 + 0.002, 0, 0, 0, 0, false);
    addPart(bg, new THREE.BoxGeometry(0.075, 0.09, 0.006), tapeMat, 0, bh / 2 - 0.045, bd / 2 + 0.003, 0, 0, 0, false);
    addPart(bg, new THREE.BoxGeometry(bw * 0.34, bh * 0.24, 0.006), labelMat, bw * 0.22, bh * 0.14, bd / 2 + 0.003, 0, 0, 0, false);
  };

  let colW = 1.1;
  let colD = 0.9;

  if (variant === 'tall') {
    addCardboardBox(0.76, 0.54, 0.62, -0.18, 0, 0.02, 0.04, kraftDark);
    addCardboardBox(0.58, 0.44, 0.52, -0.14, 0.54, 0.0, -0.09, kraftMid);
    addCardboardBox(0.42, 0.34, 0.38, -0.16, 0.98, 0.02, 0.16, kraftLight);
    addCardboardBox(0.48, 0.40, 0.46, 0.44, 0, 0.12, -0.12, woodCrateMat);
    colW = 1.35;
    colD = 0.85;
  } else if (variant === 'wide') {
    addCardboardBox(0.68, 0.46, 0.56, -0.38, 0, 0.0, -0.05, kraftMid);
    addCardboardBox(0.62, 0.48, 0.54, 0.34, 0, 0.06, 0.07, kraftDark);
    addCardboardBox(0.52, 0.38, 0.44, -0.32, 0.46, -0.02, 0.11, kraftLight);
    addCardboardBox(0.46, 0.34, 0.40, 0.32, 0.48, 0.04, -0.14, kraftMid);
    colW = 1.48;
    colD = 0.78;
  } else {
    addCardboardBox(0.56, 0.42, 0.48, 0, 0, 0, 0.06, woodCrateMat);
    addCardboardBox(0.44, 0.34, 0.38, 0.02, 0.42, 0, -0.12, kraftLight);
    colW = 0.68;
    colD = 0.60;
  }

  if (solid) {
    const isEW = Math.abs(Math.sin(rotY)) > 0.7;
    builder.addCollider(x, z, isEW ? colD : colW, isEW ? colW : colD);
  }
  return g;
}
