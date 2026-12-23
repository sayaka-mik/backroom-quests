// 지상: 호텔 1F 로비(프론트·엘리베이터·비상계단·걸레받이/벽등) + 현대 도시 1블록 야외(3단 빌딩·GRAND HOTEL 외관·보도/도로/가로등·스카이돔·거리 이탈 루프)

import { NPC_DEFS } from '../data/npcs.js';
import { FSM_STATES } from '../state/fsmEngine.js';
import { PHASES } from '../state/gameState.js';
import { spawnScheduledNpcsForMap } from '../state/npcPlacement.js';
import {
  addHotelFrontDesk,
  addLoungeSofa,
  addCoffeeTable,
  addPottedPlant
} from './furnitureProps.js';

const THREE = window.THREE;

// 가로등 광원 번짐(Halo) 스프라이트 텍스처 생성
function createLampHaloTexture(innerHex = 'rgba(255,244,214,0.95)', midHex = 'rgba(255,212,140,0.34)') {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, innerHex);
  g.addColorStop(0.28, midHex);
  g.addColorStop(1.0, 'rgba(255,200,120,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// 발광 간판 (백라이트 글자) 텍스처 생성
function createBacklitSignTexture(text, bgHex, textHex, borderHex = null, width = 512, height = 128) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, width, height);
  if (borderHex) {
    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, width - 12, height - 12);
  }
  ctx.fillStyle = textHex;
  ctx.font = `bold ${Math.round(height * 0.46)}px "Malgun Gothic", "Noto Sans KR", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, width / 2, height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  return tex;
}

function addGlowingSignBox(worldRoot, { x, y, z, w, h, d, rotY = 0, text, bg, fg, border = null, emissiveInt = 1.1 }) {
  const tex = createBacklitSignTexture(text, bg, fg, border, 512, Math.max(96, Math.round(512 * (h / w))));
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  worldRoot.add(g);

  const housing = new THREE.Mesh(
    new THREE.BoxGeometry(w + 0.08, h + 0.08, d),
    new THREE.MeshStandardMaterial({ color: 0x1e2229, roughness: 0.5, metalness: 0.55 })
  );
  g.add(housing);

  const face = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshStandardMaterial({
      map: tex,
      emissive: 0xffffff,
      emissiveMap: tex,
      emissiveIntensity: emissiveInt,
      roughness: 0.3
    })
  );
  face.position.z = d / 2 + 0.006;
  g.add(face);
  return g;
}

// 3단 구조 현대 도시 빌딩 (1F 상가 + 상층부 발광 격자 커튼월 + 옥상 난간·실외기·안테나)
function addUrbanBuilding({ builder, ctx, x, z, w, h, d, facing = 'north', facadePair, shopLabel, shopBg, shopFg, roofNeon = null, solid = true }) {
  const worldRoot = ctx.worldRoot;
  const shopfrontTex = ctx.textures.shopfront;

  const retailH = 4.2;
  const upperH = Math.max(6.0, h - retailH);
  const upperY = retailH + upperH / 2;

  // --- Tier 1: 1F 상가 구조체 (어두운 석재 기둥 + 쇼윈도 + 간판) ---
  builder.makeBox(w, retailH, d, 0x262a32, x, retailH / 2, z, { castShadow: false, solid, roughness: 0.8 });
  // 1F-2F 층간 돌출 코니스 띠
  builder.makeBox(w + 0.28, 0.32, d + 0.28, 0x353b46, x, retailH + 0.08, z, { castShadow: false, roughness: 0.72 });

  const faceMeta = {
    north: { nx: 0, nz: -1, rotY: Math.PI, span: w, depth: d },
    south: { nx: 0, nz: 1,  rotY: 0,       span: w, depth: d },
    east:  { nx: 1, nz: 0,  rotY: Math.PI / 2,  span: d, depth: w },
    west:  { nx: -1, nz: 0, rotY: -Math.PI / 2, span: d, depth: w }
  }[facing] || { nx: 0, nz: -1, rotY: Math.PI, span: w, depth: d };

  const frontX = x + faceMeta.nx * (faceMeta.depth / 2 + 0.03);
  const frontZ = z + faceMeta.nz * (faceMeta.depth / 2 + 0.03);

  // 1F 유리 쇼윈도 (발광 맵으로 실내등 표현)
  const sfMap = shopfrontTex.clone();
  sfMap.needsUpdate = true;
  sfMap.repeat.set(Math.max(1, Math.round(faceMeta.span / 4.2)), 1);
  const sfMat = new THREE.MeshStandardMaterial({
    map: sfMap,
    emissive: 0xffe4b8,
    emissiveMap: sfMap,
    emissiveIntensity: 0.68,
    roughness: 0.25,
    metalness: 0.15
  });
  const sfMesh = new THREE.Mesh(new THREE.PlaneGeometry(faceMeta.span - 1.1, 2.75), sfMat);
  sfMesh.position.set(frontX, 1.55, frontZ);
  sfMesh.rotation.y = faceMeta.rotY;
  worldRoot.add(sfMesh);

  // 1F 상가 어닝(차양) + 발광 간판
  const signDist = faceMeta.depth / 2 + 0.14;
  addGlowingSignBox(worldRoot, {
    x: x + faceMeta.nx * signDist,
    y: 3.55,
    z: z + faceMeta.nz * signDist,
    w: Math.min(faceMeta.span - 1.4, 5.2),
    h: 0.76,
    d: 0.18,
    rotY: faceMeta.rotY,
    text: shopLabel || '24H STORE',
    bg: shopBg || '#192a42',
    fg: shopFg || '#ffffff',
    border: '#ffffff',
    emissiveInt: 0.95
  });

  // --- Tier 2: 상층부 커튼월 격자 입면 (Color + Emissive 쌍, 불규칙 점등/소등) ---
  const repX = Math.max(1, Math.round(w / 5.5));
  const repZ = Math.max(1, Math.round(d / 5.5));
  const repY = Math.max(1, Math.round(upperH / 8.0));

  const makeWallMat = (rx) => {
    const m = facadePair.map.clone();
    const em = facadePair.emissiveMap.clone();
    m.needsUpdate = true;
    em.needsUpdate = true;
    m.repeat.set(rx, repY);
    em.repeat.set(rx, repY);
    return new THREE.MeshStandardMaterial({
      map: m,
      emissive: 0xffffff,
      emissiveMap: em,
      emissiveIntensity: 0.85,
      roughness: 0.42,
      metalness: 0.22
    });
  };

  const matEW = makeWallMat(repZ);
  const matNS = makeWallMat(repX);
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x1c2028, roughness: 0.9 });
  const upperMesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, upperH, d),
    [matEW, matEW, roofMat, roofMat, matNS, matNS]
  );
  upperMesh.position.set(x, upperY, z);
  worldRoot.add(upperMesh);

  // --- Tier 3: 옥상 실루엣 (파라펫 난간 + 기계실/실외기 + 안테나 + 빨간 항공등) ---
  const topY = retailH + upperH;
  const parCol = 0x2b313c;
  builder.makeBox(w + 0.16, 0.75, 0.24, parCol, x, topY + 0.375, z - d / 2, { castShadow: false });
  builder.makeBox(w + 0.16, 0.75, 0.24, parCol, x, topY + 0.375, z + d / 2, { castShadow: false });
  builder.makeBox(0.24, 0.75, d + 0.16, parCol, x - w / 2, topY + 0.375, z, { castShadow: false });
  builder.makeBox(0.24, 0.75, d + 0.16, parCol, x + w / 2, topY + 0.375, z, { castShadow: false });

  // 옥상 기계실 & 대형 실외기
  builder.makeBox(w * 0.42, 2.0, d * 0.42, 0x222730, x - w * 0.12, topY + 1.0, z + d * 0.08, { castShadow: false });
  builder.makeBox(1.5, 1.05, 1.2, 0x323945, x + w * 0.22, topY + 0.52, z - d * 0.12, { castShadow: false });

  // 옥상 안테나 마스트 + 붉은 항공 장애등
  const mast = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.08, 3.6, 6),
    new THREE.MeshStandardMaterial({ color: 0x525b68, metalness: 0.7, roughness: 0.4 })
  );
  mast.position.set(x - w * 0.12, topY + 3.6, z + d * 0.08);
  worldRoot.add(mast);
  builder.makeBox(0.20, 0.20, 0.20, 0xff3b4e, x - w * 0.12, topY + 5.45, z + d * 0.08, {
    type: 'basic', fog: false, castShadow: false
  });

  // 선택적 대형 컬러 옥상/상단 LED 간판 (refs/야외_빌딩.jpg의 AISAN/yamagiwa 감성)
  if (roofNeon) {
    addGlowingSignBox(worldRoot, {
      x: x + faceMeta.nx * (faceMeta.depth / 2 + 0.18),
      y: topY + 1.35,
      z: z + faceMeta.nz * (faceMeta.depth / 2 + 0.18),
      w: Math.min(faceMeta.span * 0.78, 6.2),
      h: 1.55,
      d: 0.24,
      rotY: faceMeta.rotY,
      text: roofNeon.text,
      bg: roofNeon.bg,
      fg: roofNeon.fg,
      border: roofNeon.border || '#ffffff',
      emissiveInt: 1.15
    });
  }
}

// 가로등 (금속 기둥 + 등기구 암 + 발광 글로우 Halo + 바닥 광원 확산, refs/야외_도로.jpg)
function addStreetLamp({ builder, ctx, x, z, armDirZ = 1, haloTex, castLight = true }) {
  const worldRoot = ctx.worldRoot;
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, metalness: 0.72, roughness: 0.36 });

  // 바닥 플랜지 + 원통 기둥 (h = 5.4m)
  const flange = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.22, 10), poleMat);
  flange.position.set(x, 0.11, z);
  worldRoot.add(flange);

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.11, 5.4, 10), poleMat);
  pole.position.set(x, 2.7, z);
  worldRoot.add(pole);

  // 도로 쪽으로 뻗은 등기구 암 & 헤드
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 1.35), poleMat);
  arm.position.set(x, 5.32, z + armDirZ * 0.58);
  worldRoot.add(arm);

  const lampX = x;
  const lampY = 5.22;
  const lampZ = z + armDirZ * 1.15;

  const bulb = new THREE.Mesh(
    new THREE.SphereGeometry(0.20, 12, 10),
    new THREE.MeshBasicMaterial({ color: 0xfff5d6, fog: false })
  );
  bulb.position.set(lampX, lampY, lampZ);
  worldRoot.add(bulb);

  // 부드러운 빛 번짐 Halo 스프라이트 (야외_도로.jpg 가로등 느낌)
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: haloTex,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      opacity: 0.78,
      fog: false
    })
  );
  halo.position.set(lampX, lampY, lampZ);
  halo.scale.set(2.8, 2.8, 1);
  worldRoot.add(halo);

  if (castLight) {
    builder.addPointLight(lampX, 4.9, lampZ, 0xffe0aa, 1.65, 24, false, 2);
  }
  builder.addCollider(x, z, 0.38, 0.38);
}

// 가로수 & 화단 실루엣 (refs/야외_도로.jpg & 야외_빌딩.jpg 거리 밀도 보강)
function addStreetTree(worldRoot, x, z, scale = 1.0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  worldRoot.add(g);

  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x33271e, roughness: 0.92 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x223626, roughness: 0.9 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x2c4530, roughness: 0.88 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.10 * scale, 0.16 * scale, 2.4 * scale, 8), trunkMat);
  trunk.position.y = 1.2 * scale;
  g.add(trunk);

  [
    [0, 3.0, 0, 1.15, leafMat],
    [-0.55, 2.5, 0.35, 0.82, leafMat2],
    [0.52, 2.65, -0.30, 0.85, leafMat2],
    [0.05, 3.9, 0.08, 0.88, leafMat]
  ].forEach(([lx, ly, lz, rad, mat]) => {
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(rad * scale, 0), mat);
    crown.position.set(lx * scale, ly * scale, lz * scale);
    g.add(crown);
  });
}

export function buildOutdoorAndLobbyMap({ builder, ctx, state, callbacks }) {
  const isEvening = state.phase === PHASES.EVENING;
  ctx.applyAtmosphere(isEvening ? 'hotel_evening' : 'hotel_dawn');

  // 야외 원경이 칠흑 단색이 아닌 야간 도시 하늘/안개에 부드럽게 묻히도록 FogExp2 미세 조정
  ctx.scene.fog.color.setHex(isEvening ? 0x161926 : 0x18243b);
  ctx.scene.fog.density = isEvening ? 0.020 : 0.017;

  const H = 3.8;
  const {
    hotelWall, lobbyMarble, asphalt, sidewalkBricks,
    officeFacadeA, officeFacadeB, hotelFacade, skyDawn, skyEvening
  } = ctx.textures;

  // =========================================================
  // 0. 야간/새벽 하늘 그라데이션 스카이돔 (칠흑 단색 배경 대체)
  // =========================================================
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(115, 24, 16),
    new THREE.MeshBasicMaterial({
      map: isEvening ? skyEvening : skyDawn,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    })
  );
  skyDome.position.set(0, 6, 12);
  ctx.worldRoot.add(skyDome);

  // =========================================================
  // 1. 호텔 1F 로비 (기존 레이아웃·동선·프론트·엘리베이터·계단 100% 보존)
  // =========================================================
  builder.makeBox(14.4, 0.2, 12.4, 0xd4cdc0, 0, -0.1, -0.5, { map: lobbyMarble, castShadow: false, roughness: 0.72 });
  builder.makeBox(14.4, 0.2, 12.4, 0xe8e4db, 0, H + 0.1, -0.5, { castShadow: false, roughness: 0.92 });

  builder.makeBox(14.4, H, 0.25, 0xdcd5c8, 0, H / 2, -6.62, {
    map: hotelWall, repeatX: 6, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(0.25, H, 12.4, 0xd6cfc2, -7.12, H / 2, -0.5, {
    map: hotelWall, repeatX: 5, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(0.25, H, 12.4, 0xd6cfc2, 7.12, H / 2, -0.5, {
    map: hotelWall, repeatX: 5, repeatY: 1, castShadow: false, solid: true
  });

  // 남쪽 정문 벽 (중앙 폭 4m 개방: x ∈ [-2, 2])
  builder.makeBox(5.1, H, 0.25, 0xd6cfc2, -4.55, H / 2, 5.5, {
    map: hotelWall, repeatX: 2, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(5.1, H, 0.25, 0xd6cfc2, 4.55, H / 2, 5.5, {
    map: hotelWall, repeatX: 2, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(4.0, 1.0, 0.25, 0xc9c1b2, 0, H - 0.5, 5.5, { castShadow: false });

  builder.addWallTrim(0, -6.47, 14.0, H, 'x', 0x2a1c14, 0x3b2a20);
  builder.addWallTrim(-6.97, -0.5, 12.0, H, 'z', 0x2a1c14, 0x3b2a20);
  builder.addWallTrim(6.97, -0.5, 12.0, H, 'z', 0x2a1c14, 0x3b2a20);

  // 유리 정문 내부 표지 & 프레임
  builder.makeBox(0.12, 2.8, 0.16, 0x2b2826, -2.0, 1.4, 5.5, { castShadow: false, metalness: 0.6 });
  builder.makeBox(0.12, 2.8, 0.16, 0x2b2826, 2.0, 1.4, 5.5, { castShadow: false, metalness: 0.6 });
  builder.addSignPlate(0, 3.15, 5.32, Math.PI, 'EXIT · 야외 거리', '#182436', '#a8e8ff', 1.8, 0.34);

  // 프론트 데스크 (테라조 석재 모놀리스 + 모니터 + 백월 리브/3연작 액자 + 키오스크)
  addHotelFrontDesk(builder, 0, -3.1, -6.5);

  // 로비 라운지 모던 3인 쇼파 + 오토만 + 커피 테이블 (서쪽 — 오토만과 테이블 간격 확보)
  addLoungeSofa(builder, -4.4, 0.7, 0, { fabricColor: 0x3b4d63, withOttoman: true });
  addCoffeeTable(builder, -3.75, 2.25, 0);

  // 로비 세라믹 관엽 화분 4개
  [[-5.8, -5.2], [5.8, -5.2], [-5.8, 4.2], [5.8, 4.2]].forEach(([px, pz]) => {
    addPottedPlant(builder, px, pz, { scale: 1.05 });
  });

  builder.addWallSconce(-6.98, 2.3, -3.4, 'east', { color: 0xffd088, intensity: 0.95, distance: 15 });
  builder.addWallSconce(6.98, 2.3, -3.4, 'west', { color: 0xffd088, intensity: 0.95, distance: 15 });
  builder.addWallSconce(-6.98, 2.3, 2.4, 'east', { color: 0xffd088, intensity: 0.85, distance: 15 });
  builder.addWallSconce(6.98, 2.3, 2.4, 'west', { color: 0xffd088, intensity: 0.85, distance: 15 });
  builder.addPointLight(0, 3.3, -2.4, 0xffe6bd, 1.05, 18, true, 2);
  builder.addPointLight(0, 3.3, 2.4, 0xffe6bd, 0.85, 18, false, 2);

  builder.addElevator(6.95, -1.2, 'west', 'ELEVATOR · 1F');
  builder.addStairsDoor(-6.95, -1.2, 'east', 'STAIRS · 1F', () => {
    callbacks.onOpenStairs('lobby');
  });
  const lobbyStairs = builder.interactables.find((i) => i.id === 'stairs');
  if (lobbyStairs) lobbyStairs.label = '[F] 1F 나선형 계단실로 들어가기';

  // 동적 NPC 위치 배치 스폰 (1F 프론트 세라 + 로비 외출 중인 투숙객 동시 지원)
  spawnScheduledNpcsForMap({
    builder,
    state,
    mapId: 'lobby',
    callbacks,
    homeOwnerNpcId: 'staff_front'
  });

  // =========================================================
  // 2. GRAND HOTEL 정면 외관 강화 (refs/야외_호텔.jpg 참조)
  // =========================================================
  // 1F~2F 포디엄 석재 외장 (좌/우 윙, 중앙 x∈[-2, 2] 출입구 완전 개방)
  const stoneCol = 0x524b45;
  const darkBronze = 0x26211e;
  builder.makeBox(5.5, 6.2, 0.22, stoneCol, -4.75, 3.1, 5.72, { castShadow: false, roughness: 0.78 });
  builder.makeBox(5.5, 6.2, 0.22, stoneCol, 4.75, 3.1, 5.72, { castShadow: false, roughness: 0.78 });
  // 1F 출입구 상단 2층 포디엄 연결벽 (y: 3.8 ~ 6.2)
  builder.makeBox(4.4, 2.4, 0.22, stoneCol, 0, 5.0, 5.72, { castShadow: false, roughness: 0.78 });
  // 2F 포디엄 돌출 석재 코니스 띠
  builder.makeBox(15.6, 0.34, 0.65, 0x6b635b, 0, 6.32, 5.88, { castShadow: false, roughness: 0.7 });

  // 1F 좌우 따뜻한 라운지 쇼윈도 & 수직 석재 기둥/업라이트
  [-7.2, -5.3, -3.45, 3.45, 5.3, 7.2].forEach((px) => {
    builder.makeBox(0.32, 6.2, 0.34, 0x3f3833, px, 3.1, 5.78, { castShadow: false, roughness: 0.78 });
  });
  builder.makeBox(15.2, 0.16, 0.32, 0x3b3530, 0, 3.92, 5.82, { castShadow: false });
  [-6.25, -4.38, 4.38, 6.25].forEach((wx) => {
    builder.makeBox(1.22, 2.35, 0.08, darkBronze, wx, 1.55, 5.84, { castShadow: false });
    builder.makeBox(1.06, 2.15, 0.06, 0xffdfb0, wx, 1.55, 5.88, {
      emissive: 0xffc675, emissiveIntensity: 0.95, castShadow: false, roughness: 0.3
    });
    // 2F 포디엄 창문
    builder.makeBox(1.10, 1.05, 0.08, darkBronze, wx, 5.05, 5.84, { castShadow: false });
    builder.makeBox(0.94, 0.88, 0.06, 0xffd594, wx, 5.05, 5.88, {
      emissive: 0xffba60, emissiveIntensity: 0.85, castShadow: false
    });
  });

  // 유리 자동문 상단 트랜섬 프레임 & 브론즈 멀리언 (중앙 보행로 x∈[-1.9, +1.9], y∈[0, 2.6] 완전 개방)
  builder.makeBox(4.0, 0.14, 0.18, darkBronze, 0, 2.68, 5.66, { castShadow: false, metalness: 0.7 });
  builder.makeBox(3.9, 0.92, 0.05, 0xffe4b8, 0, 3.18, 5.66, {
    type: 'glass', opacity: 0.32, castShadow: false, receiveShadow: false
  });
  [-1.0, 0.0, 1.0].forEach((mx) => {
    builder.makeBox(0.06, 0.95, 0.10, darkBronze, mx, 3.18, 5.66, { castShadow: false });
  });

  // 입체 캐노피(차양 포르티코): 석재 기둥 2개 + 돌출 차양 + 다운라이트 4개 + 백라이트 GRAND HOTEL 간판
  builder.makeBox(0.68, 3.85, 0.68, 0x69625b, -2.85, 1.925, 7.65, { solid: true, roughness: 0.75 });
  builder.makeBox(0.68, 3.85, 0.68, 0x69625b, 2.85, 1.925, 7.65, { solid: true, roughness: 0.75 });
  // 기둥 하단 화강암 주춧돌
  builder.makeBox(0.80, 0.24, 0.80, 0x3b3733, -2.85, 0.12, 7.65, { castShadow: false });
  builder.makeBox(0.80, 0.24, 0.80, 0x3b3733, 2.85, 0.12, 7.65, { castShadow: false });
  // 캐노피 지붕 본체 & 상단 브론즈 테두리
  builder.makeBox(6.6, 0.66, 2.65, 0x5c554e, 0, 4.12, 6.85, { castShadow: false, roughness: 0.7 });
  builder.makeBox(6.72, 0.10, 2.75, 0x2b2622, 0, 4.48, 6.85, { castShadow: false, metalness: 0.6 });
  // 캐노피 정면 발광 간판 (GRAND HOTEL)
  addGlowingSignBox(ctx.worldRoot, {
    x: 0,
    y: 4.12,
    z: 8.20,
    w: 4.4,
    h: 0.56,
    d: 0.12,
    rotY: 0,
    text: 'GRAND HOTEL',
    bg: '#26211d',
    fg: '#fff2d2',
    border: '#d4af6a',
    emissiveInt: 1.2
  });
  // 캐노피 하단 매립 다운라이트 4등 + 출입구 따뜻한 조명 확산
  [-1.6, -0.55, 0.55, 1.6].forEach((dx) => {
    builder.makeBox(0.22, 0.04, 0.22, 0xfff3d4, dx, 3.77, 7.15, {
      emissive: 0xffd280, emissiveIntensity: 1.4, castShadow: false
    });
  });
  builder.addPointLight(0, 3.55, 7.2, 0xffd388, 1.85, 18, false, 2);
  builder.addPointLight(-5.2, 1.8, 6.7, 0xffc672, 0.95, 10, false, 2);
  builder.addPointLight(5.2, 1.8, 6.7, 0xffc672, 0.95, 10, false, 2);

  // 호텔 상층부 3F~7F+ 객실 파사드 (y: 6.4 ~ 22.0m, refs/야외_호텔.jpg 따뜻한 격자 창문!)
  const hMap = hotelFacade.map.clone();
  const hEmi = hotelFacade.emissiveMap.clone();
  hMap.needsUpdate = true;
  hEmi.needsUpdate = true;
  hMap.repeat.set(2, 2);
  hEmi.repeat.set(2, 2);
  const hotelUpperMat = new THREE.MeshStandardMaterial({
    map: hMap,
    emissive: 0xffd996,
    emissiveMap: hEmi,
    emissiveIntensity: 0.92,
    roughness: 0.65,
    metalness: 0.12
  });
  const hotelSideMat = new THREE.MeshStandardMaterial({ color: 0x332e2b, roughness: 0.85 });
  const hotelTower = new THREE.Mesh(
    new THREE.BoxGeometry(15.2, 15.6, 12.2),
    [hotelSideMat, hotelSideMat, hotelSideMat, hotelSideMat, hotelUpperMat, hotelSideMat]
  );
  hotelTower.position.set(0, 6.4 + 7.8, -0.35);
  ctx.worldRoot.add(hotelTower);

  // 호텔 양측 수직 석재 외장 기둥 + 옥상 크라운 & 최상단 백라이트 간판
  builder.makeBox(0.95, 16.0, 0.55, 0x453e38, -7.2, 14.2, 5.75, { castShadow: false });
  builder.makeBox(0.95, 16.0, 0.55, 0x453e38, 7.2, 14.2, 5.75, { castShadow: false });
  builder.makeBox(15.8, 0.55, 12.6, 0x2c2724, 0, 22.25, -0.35, { castShadow: false });
  addGlowingSignBox(ctx.worldRoot, {
    x: 0,
    y: 23.05,
    z: 5.88,
    w: 5.8,
    h: 0.92,
    d: 0.24,
    rotY: 0,
    text: 'GRAND HOTEL',
    bg: '#161b29',
    fg: '#fff4d8',
    border: '#7898c8',
    emissiveInt: 1.25
  });

  // 호텔 좌우 인접 상업 건물 (양옆 배경 빈 공간 방지)
  addUrbanBuilding({
    builder, ctx, x: -16.5, z: -0.5, w: 13.5, h: 19.0, d: 11.0,
    facing: 'south', facadePair: officeFacadeA,
    shopLabel: 'COFFEE & BAKERY', shopBg: '#2b1d17', shopFg: '#ffd99e', solid: true
  });
  addUrbanBuilding({
    builder, ctx, x: 16.5, z: -0.5, w: 13.5, h: 22.5, d: 11.0,
    facing: 'south', facadePair: officeFacadeB,
    shopLabel: '24H PHARMACY', shopBg: '#16332c', shopFg: '#a8ffdf', solid: true
  });

  // =========================================================
  // 3. 보도블록 · 연석 · 젖은 아스팔트 도로 · 횡단보도 · 가로등 · 가로수 (refs/야외_도로.jpg)
  // =========================================================
  // 호텔 앞 보도 (z: 5.5 ~ 11.5) & 맞은편 보도 (z: 27.5 ~ 35.5) — 넓은 96m 폭으로 원경 끊김 방지
  builder.makeBox(96, 0.2, 6.0, 0xa8acb2, 0, -0.09, 8.5, {
    map: sidewalkBricks, repeatX: 24, repeatY: 3, castShadow: false, roughness: 0.86
  });
  builder.makeBox(96, 0.2, 8.0, 0x9fa3aa, 0, -0.09, 31.5, {
    map: sidewalkBricks, repeatX: 24, repeatY: 4, castShadow: false, roughness: 0.86
  });

  // 화강암 연석(Curb) — 보도와 도로 경계 단차 + 배수구 그레이트
  builder.makeBox(96, 0.16, 0.28, 0x8a8e96, 0, 0.01, 11.45, { castShadow: false, roughness: 0.78 });
  builder.makeBox(96, 0.16, 0.28, 0x8a8e96, 0, 0.01, 27.55, { castShadow: false, roughness: 0.78 });
  [-14, -6, 6, 14].forEach((gx) => {
    builder.makeBox(0.72, 0.02, 0.42, 0x262a30, gx, -0.04, 11.8, { metalness: 0.65, roughness: 0.45, castShadow: false });
    builder.makeBox(0.72, 0.02, 0.42, 0x262a30, gx, -0.04, 27.2, { metalness: 0.65, roughness: 0.45, castShadow: false });
  });

  // 젖은 노면 광택 아스팔트 도로 (z: 11.5 ~ 27.5)
  builder.makeBox(96, 0.2, 16.2, 0x4c5360, 0, -0.15, 19.5, {
    map: asphalt, repeatX: 20, repeatY: 4, castShadow: false, roughness: 0.38, metalness: 0.16
  });

  // 횡단보도 흰 줄무늬 + 양측 정지선 + 도로 중앙선 + 가장자리 차선
  for (let i = -3; i <= 3; i++) {
    builder.makeBox(0.72, 0.015, 5.2, 0xd8dde6, i * 1.32, -0.045, 15.8, { roughness: 0.7, castShadow: false });
    builder.makeBox(0.72, 0.015, 5.2, 0xd8dde6, i * 1.32, -0.045, 23.2, { roughness: 0.7, castShadow: false });
  }
  builder.makeBox(0.28, 0.015, 6.4, 0xd8dde6, -6.2, -0.045, 15.8, { roughness: 0.7, castShadow: false });
  builder.makeBox(0.28, 0.015, 6.4, 0xd8dde6, 6.2, -0.045, 23.2, { roughness: 0.7, castShadow: false });
  for (let x = -28; x <= 28; x += 4.2) {
    if (Math.abs(x) < 5.8) continue;
    builder.makeBox(2.1, 0.015, 0.16, 0xd9b14c, x, -0.045, 19.5, { roughness: 0.65, castShadow: false });
  }
  builder.makeBox(64, 0.015, 0.14, 0xb8bec9, 0, -0.045, 12.2, { roughness: 0.7, castShadow: false });
  builder.makeBox(64, 0.015, 0.14, 0xb8bec9, 0, -0.045, 26.8, { roughness: 0.7, castShadow: false });

  // 발광 Halo 가로등 (양측 인도 따라 리듬 배치)
  const haloTex = createLampHaloTexture();
  [
    [-8.2, 11.0, 1, true],
    [8.2, 11.0, 1, true],
    [-19.0, 11.0, 1, false],
    [19.0, 11.0, 1, false],
    [-12.5, 28.0, -1, true],
    [12.5, 28.0, -1, true],
    [0.0, 28.0, -1, false]
  ].forEach(([lx, lz, dirZ, castLight]) => {
    addStreetLamp({ builder, ctx, x: lx, z: lz, armDirZ: dirZ, haloTex, castLight });
  });

  // 보도 볼라드 & 녹지 화단 + 야간 가로수 (refs/야외_도로.jpg & 야외_빌딩.jpg)
  [-4.6, -3.5, 3.5, 4.6].forEach((bx) => {
    const bMesh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.075, 0.78, 10),
      new THREE.MeshStandardMaterial({ color: 0x454c57, metalness: 0.75, roughness: 0.32 })
    );
    bMesh.position.set(bx, 0.39, 10.95);
    ctx.worldRoot.add(bMesh);
  });
  // 호텔 양측 관목 화단 & 가로수 (상가 간판을 가리지 않도록 건물 경계 사이에 배치)
  [[-11.8, 10.2], [11.8, 10.2], [-11.2, 28.8], [0.8, 28.8], [12.6, 28.8]].forEach(([tx, tz], i) => {
    builder.makeBox(2.2, 0.32, 1.15, 0x3b4048, tx, 0.16, tz, { solid: true, roughness: 0.85 });
    builder.makeBox(1.95, 0.42, 0.92, 0x263b2a, tx, 0.44, tz, { castShadow: false, roughness: 0.92 });
    addStreetTree(ctx.worldRoot, tx, tz, 0.85 + (i % 2) * 0.18);
  });

  // =========================================================
  // 4. 주변 3단 고층 빌딩 & 원경 스카이라인 (refs/야외_빌딩.jpg 참조 — 높이 변화로 옥상 실루엣·간판 노출)
  // =========================================================
  addUrbanBuilding({
    builder, ctx, x: -16.8, z: 34.5, w: 10.4, h: 15.5, d: 8.5,
    facing: 'north', facadePair: officeFacadeA,
    shopLabel: 'YAMAGIWA STUDIO', shopBg: '#12284a', shopFg: '#8ce0ff',
    roofNeon: { text: 'YAMAGIWA', bg: '#163d7a', fg: '#ffffff', border: '#66d9ff' }
  });
  addUrbanBuilding({
    builder, ctx, x: -5.2, z: 35.0, w: 11.2, h: 25.0, d: 9.0,
    facing: 'north', facadePair: officeFacadeB,
    shopLabel: 'METRO TOWER 1F', shopBg: '#232833', shopFg: '#ffe4a8'
  });
  addUrbanBuilding({
    builder, ctx, x: 6.8, z: 34.5, w: 10.6, h: 14.5, d: 8.5,
    facing: 'north', facadePair: officeFacadeA,
    shopLabel: 'AISAN NETWORK', shopBg: '#5e1a1a', shopFg: '#fff0d4',
    roofNeon: { text: 'AISAN 光', bg: '#b82525', fg: '#fff6d6', border: '#ffd166' }
  });
  addUrbanBuilding({
    builder, ctx, x: 18.2, z: 34.5, w: 10.4, h: 19.5, d: 8.5,
    facing: 'north', facadePair: officeFacadeB,
    shopLabel: '24H CONVENIENCE', shopBg: '#173828', shopFg: '#b8ffd6'
  });

  // 도로 좌·우측 블럭 경계 빌딩 (골목 틈새 차단까지 확장)
  addUrbanBuilding({
    builder, ctx, x: -26.5, z: 18.0, w: 8.5, h: 20.5, d: 26.0,
    facing: 'east', facadePair: officeFacadeB,
    shopLabel: 'BOOKS & CAFE', shopBg: '#2b241c', shopFg: '#ffe0a8'
  });
  addUrbanBuilding({
    builder, ctx, x: 26.5, z: 18.0, w: 8.5, h: 22.0, d: 26.0,
    facing: 'west', facadePair: officeFacadeA,
    shopLabel: 'NIGHT DINER', shopBg: '#241a33', shopFg: '#f0b8ff'
  });

  // 원경 실루엣 마천루 (도로 좌우 끝 및 뒤편 빈 허공 완전 차단, 안개 속으로 스며듦)
  [
    [-28, 52, 14, 38, 12],
    [-11, 55, 15, 44, 12],
    [8, 54, 15, 40, 12],
    [27, 52, 14, 35, 12],
    [-36, 18, 12, 30, 32],
    [36, 18, 12, 32, 32],
    [-32, 2, 14, 28, 14],
    [32, 2, 14, 28, 14]
  ].forEach(([bx, bz, bw, bh, bd]) => {
    builder.makeBox(bw, bh, bd, 0x151c2b, bx, bh / 2, bz, { castShadow: false, roughness: 0.9 });
  });

  // =========================================================
  // 5. 기존 야외 이탈 루프백 로직 (100% 보존)
  // =========================================================
  let loopCooldown = 0;
  builder.updaters.push((elapsed, dt) => {
    if (loopCooldown > 0) {
      loopCooldown -= dt;
      return;
    }
    const cam = ctx.camera;
    const tooFarOut = cam.position.z > 24.5 || (cam.position.z > 6.5 && Math.abs(cam.position.x) > 18.5);
    if (tooFarOut) {
      loopCooldown = 2.8;
      callbacks.onOutdoorBoundaryLoop();
    }
  });

  return {
    spawn: { x: 0, z: 1.8, yaw: 0 },
    areaName: '호텔 1F 로비 / 야외'
  };
}
