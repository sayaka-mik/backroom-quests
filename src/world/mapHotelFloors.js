// 호텔 공용 복도 템플릿 (3F, 4F, 5F, 7F) + 노크 워프형 전용 객실 (402, 404, 302, 303, 504, 701) + 실제 개구부 창문/도시 야경 뷰

import { NPC_DEFS } from '../data/npcs.js';
import { ROOM_PRESETS } from '../data/roomPresets.js';
import { FSM_STATES } from '../state/fsmEngine.js';
import { PHASES } from '../state/gameState.js';
import { spawnScheduledNpcsForMap } from '../state/npcPlacement.js';
import {
  addPottedPlant,
  addDeskChair,
  addCoffeeTable,
  addHotelBed
} from './furnitureProps.js';

const THREE = globalThis.window?.THREE;

// 층별 공용 복도 설정 (모든 객실 층이 같은 긴 일자형 복도 템플릿을 공유하고 조명/소품만 차별화)
const FLOOR_CONFIGS = {
  hotel_3f: {
    floorNum: 3,
    areaName: '호텔 3F · 객실 복도',
    atmosphereDawn: 'hotel_dawn',
    atmosphereEvening: 'hotel_evening',
    wallColor: 0xd6cdc0,
    carpetColor: 0x5c2b37,
    sconceColor: 0xffc87e,
    sconceIntensity: 0.92,
    flickerSconceIdx: -1,
    rooms: [
      { num: '301', side: 'west', z: -9.0, occupied: false },
      { num: '302', side: 'west', z: -5.5, occupied: true, roomId: 'room_302', resident: '레이' },
      { num: '303', side: 'east', z: -5.5, occupied: true, roomId: 'room_303', resident: '미아' },
      { num: '304', side: 'east', z: -9.0, occupied: false },
      { num: '305', side: 'west', z: 0.5,  occupied: false },
      { num: '306', side: 'east', z: 0.5,  occupied: false }
    ],
    addFloorProps(builder) {
      // 3층 전용 소품: 복도 북측 업그레이드 자판기 + 세라믹 관엽 화분 2개
      builder.addVendingMachine(-1.35, -11.4, 'south', true);
      addPottedPlant(builder, 1.55, 4.8, { scale: 0.92 });
      addPottedPlant(builder, -1.55, 4.8, { scale: 0.92 });
    }
  },

  hotel_4f: {
    floorNum: 4,
    areaName: '호텔 4F · 객실 복도',
    atmosphereDawn: 'hotel_dawn',
    atmosphereEvening: 'hotel_evening',
    wallColor: 0xded4c3,
    carpetColor: 0x6b3542,
    sconceColor: 0xffd28c,
    sconceIntensity: 1.05,
    flickerSconceIdx: -1,
    rooms: [
      { num: '401', side: 'west', z: -9.0, occupied: false },
      { num: '402', side: 'east', z: -9.0, occupied: true, roomId: 'room_402', resident: '루나' },
      { num: '403', side: 'west', z: 0.0,  occupied: false },
      { num: '404', side: 'east', z: 0.0,  occupied: true, roomId: 'room_404', resident: '유나' },
      { num: '405', side: 'west', z: -4.5, occupied: false },
      { num: '406', side: 'east', z: -4.5, occupied: false }
    ],
    addFloorProps(builder) {
      // 4층 전용 소품: 엘리베이터 홀 작은 의자 + 사이드 테이블 + 화분 + 액자
      addDeskChair(builder, -1.5, 5.2, Math.PI / 2, { fabricColor: 0x5e3b44, solid: true });
      addCoffeeTable(builder, -1.5, 6.2, Math.PI / 2, { width: 0.68, depth: 0.52 });
      addPottedPlant(builder, 1.62, 7.6, { scale: 0.88 });
      builder.addWallPoster(2.06, 1.82, 5.5, -Math.PI / 2, 1.25, 0.82, (ctx, w, h) => {
        ctx.fillStyle = '#33241a';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#384c66';
        ctx.fillRect(14, 14, w - 28, h - 28);
        ctx.fillStyle = '#6c8566';
        ctx.fillRect(14, h * 0.62, w - 28, h * 0.34);
        ctx.fillStyle = '#f2c879';
        ctx.beginPath();
        ctx.arc(w * 0.68, h * 0.36, 30, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  },

  hotel_5f: {
    floorNum: 5,
    areaName: '호텔 5F · 객실 복도',
    atmosphereDawn: 'hotel_dawn',
    atmosphereEvening: 'hotel_evening',
    wallColor: 0xc8ccc4,
    carpetColor: 0x334542,
    sconceColor: 0xf5cc90,
    sconceIntensity: 0.86,
    flickerSconceIdx: -1,
    rooms: [
      { num: '501', side: 'west', z: -9.0, occupied: false },
      { num: '502', side: 'east', z: -9.0, occupied: false },
      { num: '503', side: 'west', z: 0.0,  occupied: false },
      { num: '504', side: 'east', z: 0.0,  occupied: true, roomId: 'room_504', resident: '노아' },
      { num: '505', side: 'west', z: -4.5, occupied: false },
      { num: '506', side: 'east', z: -4.5, occupied: false }
    ],
    addFloorProps(builder) {
      addPottedPlant(builder, -1.55, 5.4, { scale: 0.90 });
      addPottedPlant(builder, 1.55, -10.8, { scale: 0.88 });
      addCoffeeTable(builder, 1.45, 5.8, Math.PI / 2, { width: 0.92, depth: 0.48 });
    }
  },

  hotel_7f: {
    floorNum: 7,
    areaName: '호텔 7F · 고층 객실 복도',
    atmosphereDawn: 'hotel_dark_corridor',
    atmosphereEvening: 'hotel_dark_corridor',
    wallColor: 0xbcb8c4,
    carpetColor: 0x362838,
    sconceColor: 0xe6be8a,
    sconceIntensity: 0.68,
    flickerSconceIdx: 2, // 7층은 약간 더 어둡고 벽등 하나가 미세하게 깜빡임
    rooms: [
      { num: '701', side: 'west', z: -5.5, occupied: true, roomId: 'room_701', resident: '하나' },
      { num: '702', side: 'east', z: -5.5, occupied: false },
      { num: '703', side: 'west', z: -9.5, occupied: false },
      { num: '704', side: 'east', z: -9.5, occupied: false },
      { num: '705', side: 'west', z: 0.5,  occupied: false },
      { num: '706', side: 'east', z: 0.5,  occupied: false }
    ],
    addFloorProps(builder) {
      // 7층 전용 소품: 황동 짐수레(러기지 카트) + 긴 화분
      builder.makeBox(0.95, 0.14, 1.35, 0x5c242e, 1.4, 0.16, 4.4, { solid: true });
      [[-0.4, -0.58], [0.4, -0.58], [-0.4, 0.58], [0.4, 0.58]].forEach(([ox, oz]) => {
        builder.makeBox(0.05, 1.55, 0.05, 0xc7a354, 1.4 + ox, 0.94, 4.4 + oz, { metalness: 0.8, roughness: 0.28, castShadow: false });
      });
      builder.makeBox(0.9, 0.06, 1.25, 0xc7a354, 1.4, 1.72, 4.4, { metalness: 0.8, roughness: 0.28, castShadow: false });
      builder.makeBox(0.55, 0.42, 0.35, 0x4f3524, 1.4, 0.44, 4.4);
    }
  }
};

// =========================================================
// 공용 호텔 복도 템플릿 빌더 (3F, 4F, 7F)
// =========================================================
export function buildHotelCorridorMap({ builder, ctx, state, callbacks, mapId }) {
  const cfg = FLOOR_CONFIGS[mapId] || FLOOR_CONFIGS.hotel_4f;
  const isEvening = state.phase === PHASES.EVENING;
  ctx.applyAtmosphere(isEvening ? cfg.atmosphereEvening : cfg.atmosphereDawn);

  const H = 3.25;
  const W = 4.4;   // 복도 폭 (x: -2.2 ~ +2.2)
  const L = 24.0;  // 복도 길이 (z: -13.0 ~ +11.0)
  const centerZ = -1.0;
  const { hotelWall, hotelCarpet } = ctx.textures;

  // 바닥 & 천장
  builder.makeBox(W + 0.4, 0.2, L + 0.4, cfg.carpetColor, 0, -0.1, centerZ, {
    map: hotelCarpet, repeatX: 2, repeatY: 11, castShadow: false, roughness: 0.94
  });
  builder.makeBox(W + 0.4, 0.2, L + 0.4, 0xdcd6cb, 0, H + 0.1, centerZ, { castShadow: false, roughness: 0.92 });

  // 동·서 긴 복도 외벽 + 북·남 끝벽
  builder.makeBox(0.24, H, L + 0.4, cfg.wallColor, -W / 2 - 0.12, H / 2, centerZ, {
    map: hotelWall, repeatX: 10, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(0.24, H, L + 0.4, cfg.wallColor, W / 2 + 0.12, H / 2, centerZ, {
    map: hotelWall, repeatX: 10, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(W + 0.4, H, 0.24, cfg.wallColor, 0, H / 2, -13.12, {
    map: hotelWall, repeatX: 2, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(W + 0.4, H, 0.24, cfg.wallColor, 0, H / 2, 11.12, {
    map: hotelWall, repeatX: 2, repeatY: 1, castShadow: false, solid: true
  });

  // 건축 마감: 어두운 원목 걸레받이(Baseboard) + 천장 몰딩(Crown Molding)
  builder.addWallTrim(-W / 2 + 0.03, centerZ, L, H, 'z', 0x261912, 0x38281e);
  builder.addWallTrim(W / 2 - 0.03, centerZ, L, H, 'z', 0x261912, 0x38281e);
  builder.addWallTrim(0, -12.97, W, H, 'x', 0x261912, 0x38281e);
  builder.addWallTrim(0, 10.97, W, H, 'x', 0x261912, 0x38281e);

  // 따뜻한 색온도(2700~3000K) 복도 벽등(Wall Sconce) — 지그재그 리듬감 배치
  const sconceZList = [-10.8, -7.2, -2.6, 2.8, 7.6];
  sconceZList.forEach((sz, idx) => {
    const isWest = idx % 2 === 0;
    builder.addWallSconce(
      isWest ? -W / 2 : W / 2,
      2.18,
      sz,
      isWest ? 'east' : 'west',
      {
        color: cfg.sconceColor,
        intensity: cfg.sconceIntensity,
        distance: 13.5,
        flicker: idx === cfg.flickerSconceIdx
      }
    );
  });

  // 엘리베이터 (남쪽 끝 z = +10.92) & 층수 안내판
  builder.addElevator(0, 10.92, 'north', `ELEVATOR · ${cfg.floorNum}F`);

  // 비상계단 출입문 (북쪽 끝 z = -12.92 — 실제 3D 나선형 계단실 해당 층 출입구와 연결)
  builder.addStairsDoor(0.6, -12.92, 'south', `STAIRS · ${cfg.floorNum}F`, () => {
    callbacks.onOpenStairs(mapId);
  });
  // 계단 문 앞으로 걸어 들어가도 자연스럽게 계단실 진입 가능하도록 문 앞 안내 라벨 유지
  const stairsInter = builder.interactables.find((i) => i.id === 'stairs');
  if (stairsInter) stairsInter.label = `[F] ${cfg.floorNum}F 나선형 계단실로 들어가기`;

  // 복도 양옆 객실 문 배치 (투숙객 없는 방도 문 존재, 투숙객 있는 방만 노크 워프 가능)
  cfg.rooms.forEach((r) => {
    const x = r.side === 'west' ? -W / 2 : W / 2;
    const facing = r.side === 'west' ? 'east' : 'west';
    builder.addRoomDoor({
      x,
      z: r.z,
      facing,
      roomNumber: r.num,
      occupied: r.occupied,
      residentName: r.resident || '',
      onInteract: r.occupied
        ? () => callbacks.onKnockRoom(r.roomId, r.num)
        : null
    });
  });

  // 층별 차별화 소품
  if (cfg.addFloorProps) cfg.addFloorProps(builder);

  // 동적 위치 배치 레지스트리 연동 (복도 외출/관찰 중인 NPC 스탠딩 스폰)
  spawnScheduledNpcsForMap({ builder, state, mapId, callbacks });

  return {
    spawn: { x: 0, z: 9.0, yaw: 0 },
    areaName: cfg.areaName
  };
}

// 객실 창문 너머로 보이는 실제 3D 현대 도시 야경 디오라마 (야외 1블록과 동일한 3단 빌딩·스카이돔·도로 조명)
function buildRoomExteriorVista(builder, ctx, { isEvening, floorLevel = 4 }) {
  const worldRoot = ctx.worldRoot;
  const { officeFacadeA, officeFacadeB, skyDawn, skyEvening, asphalt, sidewalkBricks } = ctx.textures;

  // 원경 빌딩이 선명하게 보이도록 객실 안개를 야간 도시 대기색으로 부드럽게 조정
  ctx.scene.fog.color.setHex(isEvening ? 0x131926 : 0x17243b);
  ctx.scene.fog.density = 0.0115;

  // 스카이돔 (칠흑 빈 허공 차단)
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(110, 24, 14),
    new THREE.MeshBasicMaterial({
      map: isEvening ? skyEvening : skyDawn,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false
    })
  );
  skyDome.position.set(0, 4, -18);
  worldRoot.add(skyDome);

  // 현재 객실 층 높이에 맞춘 지면 고도 (1층 = 0, 4층 = -10.5m, 5층 = -14.0m, 7층 = -21.0m)
  const groundY = -(Math.max(2, floorLevel) - 1) * 3.5;

  // 창밖 아래쪽 도로·보도·횡단보도·가로등 불빛 (내려다보면 호텔 앞 거리와 같은 현대 도시 풍경!)
  builder.makeBox(96, 0.3, 18.0, 0x3b4250, 0, groundY, -16.5, {
    map: asphalt, repeatX: 18, repeatY: 3, castShadow: false, roughness: 0.4
  });
  builder.makeBox(96, 0.3, 7.0, 0x7a808a, 0, groundY + 0.1, -28.0, {
    map: sidewalkBricks, repeatX: 20, repeatY: 2, castShadow: false, roughness: 0.85
  });
  for (let i = -2; i <= 2; i++) {
    builder.makeBox(0.85, 0.04, 6.0, 0xcfd6e0, i * 1.6, groundY + 0.18, -16.5, { castShadow: false });
  }
  // 도로 가로등 발광 구체
  [-14, -5, 5, 14].forEach((lx) => {
    builder.makeBox(0.14, 5.2, 0.14, 0x363d47, lx, groundY + 2.6, -24.5, { castShadow: false });
    builder.makeBox(0.45, 0.35, 0.45, 0xfff0c8, lx, groundY + 5.2, -23.6, { type: 'basic', fog: false, castShadow: false });
  });

  // 맞은편 현대 도시 3단 빌딩군 (officeFacadeA/B 발광 커튼월 격자 + 옥상 기계실·안테나·네온 간판)
  const addVistaBuilding = (bx, bz, bw, bh, bd, pair, neon = null) => {
    const repX = Math.max(1, Math.round(bw / 5.5));
    const repY = Math.max(2, Math.round(bh / 8.0));
    const m = pair.map.clone();
    const em = pair.emissiveMap.clone();
    m.needsUpdate = true;
    em.needsUpdate = true;
    m.repeat.set(repX, repY);
    em.repeat.set(repX, repY);

    const wallMat = new THREE.MeshStandardMaterial({
      map: m,
      emissive: 0xffffff,
      emissiveMap: em,
      emissiveIntensity: 0.92,
      roughness: 0.45,
      metalness: 0.2
    });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x1a1f29, roughness: 0.9 });
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(bw, bh, bd),
      [darkMat, darkMat, darkMat, darkMat, wallMat, wallMat]
    );
    mesh.position.set(bx, groundY + bh / 2, bz);
    worldRoot.add(mesh);

    // 옥상 파라펫 + 기계실 + 안테나 + 붉은 항공등
    const topY = groundY + bh;
    builder.makeBox(bw + 0.2, 0.7, bd + 0.2, 0x262c36, bx, topY + 0.35, bz, { castShadow: false });
    builder.makeBox(bw * 0.42, 2.1, bd * 0.42, 0x1e232c, bx - bw * 0.1, topY + 1.05, bz, { castShadow: false });
    builder.makeBox(0.12, 4.2, 0.12, 0x566070, bx - bw * 0.1, topY + 3.6, bz, { castShadow: false });
    builder.makeBox(0.28, 0.28, 0.28, 0xff3b4e, bx - bw * 0.1, topY + 5.8, bz, { type: 'basic', fog: false, castShadow: false });

    if (neon) {
      builder.addSignPlate(bx, topY + 1.45, bz + bd / 2 + 0.15, 0, neon.text, neon.bg, neon.fg, Math.min(bw * 0.75, 5.8), 1.45);
    }
  };

  addVistaBuilding(-24, -39, 11.0, 21.5, 8.5, officeFacadeA, { text: 'YAMAGIWA', bg: '#153b75', fg: '#ffffff' });
  addVistaBuilding(-10.5, -42, 11.2, 29.0, 9.0, officeFacadeB);
  addVistaBuilding(3.0, -38, 10.8, 19.5, 8.5, officeFacadeA, { text: 'AISAN 光', bg: '#b02424', fg: '#fff4d4' });
  addVistaBuilding(16.5, -41, 11.0, 27.5, 8.5, officeFacadeB);
  addVistaBuilding(29.5, -39, 10.5, 22.0, 8.5, officeFacadeA);

  // 원경 실루엣 마천루 (안개 속 깊이감)
  [
    [-32, -58, 14, 42, 12],
    [-15, -62, 15, 48, 12],
    [4,   -60, 14, 44, 12],
    [22,  -60, 15, 40, 12],
    [38,  -56, 14, 38, 12]
  ].forEach(([bx, bz, bw, bh, bd]) => {
    builder.makeBox(bw, bh, bd, 0x141b2b, bx, groundY + bh / 2, bz, { castShadow: false, roughness: 0.92 });
  });
}

// =========================================================
// 노크 워프형 투숙객 전용 객실 빌더 (room_402, room_404, room_302, room_303, room_504, room_701)
// =========================================================
export function buildGuestRoomMap({ builder, ctx, state, callbacks, roomId }) {
  const preset = ROOM_PRESETS[roomId] || ROOM_PRESETS.room_404;
  const isEvening = state.phase === PHASES.EVENING;
  ctx.applyAtmosphere(isEvening ? 'hotel_evening' : 'hotel_dawn');

  const H = 3.2;
  const W = 8.4;
  const D = 7.6;
  const { hotelWall, hotelCarpet } = ctx.textures;

  // 바닥 & 천장
  builder.makeBox(W + 0.4, 0.2, D + 0.4, preset.carpetColor, 0, -0.1, 0, {
    map: hotelCarpet, repeatX: 4, repeatY: 4, castShadow: false, roughness: 0.94
  });
  builder.makeBox(W + 0.4, 0.2, D + 0.4, 0xe2dcd2, 0, H + 0.1, 0, { castShadow: false, roughness: 0.92 });

  // 북쪽 외벽: windowSpec이 있으면 실제 개구부(뚫린 창문) + 외부 3D 도시 야경 뷰 구성!
  const northZ = -D / 2 - 0.12;
  if (preset.windowSpec) {
    const ws = preset.windowSpec;
    const xMin = -W / 2 - 0.2;
    const xMax = W / 2 + 0.2;
    const winLeft = ws.x - ws.width / 2;
    const winRight = ws.x + ws.width / 2;
    const sillH = Math.max(0.2, ws.y - ws.height / 2);
    const lintelBottom = Math.min(H - 0.1, ws.y + ws.height / 2);
    const lintelH = Math.max(0.12, H - lintelBottom);

    // 좌측 벽체
    const leftW = winLeft - xMin;
    if (leftW > 0.05) {
      builder.makeBox(leftW, H, 0.24, preset.wallColor, (xMin + winLeft) / 2, H / 2, northZ, {
        map: hotelWall, repeatX: Math.max(1, leftW / 2.2), repeatY: 1, castShadow: false
      });
    }
    // 우측 벽체
    const rightW = xMax - winRight;
    if (rightW > 0.05) {
      builder.makeBox(rightW, H, 0.24, preset.wallColor, (winRight + xMax) / 2, H / 2, northZ, {
        map: hotelWall, repeatX: Math.max(1, rightW / 2.2), repeatY: 1, castShadow: false
      });
    }
    // 하단 창대 벽체 (세로 UV 슬라이싱으로 가로 이음새 0%)
    builder.makeBox(ws.width + 0.04, sillH, 0.24, preset.wallColor, ws.x, sillH / 2, northZ, {
      map: hotelWall, repeatX: Math.max(1, ws.width / 2.2), repeatY: sillH / H, offsetY: 0, castShadow: false
    });
    // 상단 인방 벽체 (세로 UV 슬라이싱)
    builder.makeBox(ws.width + 0.04, lintelH, 0.24, preset.wallColor, ws.x, lintelBottom + lintelH / 2, northZ, {
      map: hotelWall, repeatX: Math.max(1, ws.width / 2.2), repeatY: lintelH / H, offsetY: lintelBottom / H, castShadow: false
    });
    // 북쪽 전체 충돌체 (창밖으로 추락 방지)
    builder.addCollider(0, northZ, W + 0.4, 0.34);

    // 창밖 3D 현대 도시 야경 뷰 배치
    buildRoomExteriorVista(builder, ctx, { isEvening, floorLevel: ws.floorLevel || 4 });
  } else {
    builder.makeBox(W + 0.4, H, 0.24, preset.wallColor, 0, H / 2, northZ, {
      map: hotelWall, repeatX: 4, repeatY: 1, castShadow: false, solid: true
    });
  }

  // 남·서·동 벽
  builder.makeBox(W + 0.4, H, 0.24, preset.wallColor, 0, H / 2, D / 2 + 0.12, {
    map: hotelWall, repeatX: 4, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(0.24, H, D + 0.4, preset.wallColor, -W / 2 - 0.12, H / 2, 0, {
    map: hotelWall, repeatX: 4, repeatY: 1, castShadow: false, solid: true
  });
  builder.makeBox(0.24, H, D + 0.4, preset.wallColor, W / 2 + 0.12, H / 2, 0, {
    map: hotelWall, repeatX: 4, repeatY: 1, castShadow: false, solid: true
  });

  // 걸레받이 & 천장 몰딩
  builder.addWallTrim(0, -D / 2 + 0.03, W, H, 'x', preset.trimColor, preset.trimColor);
  builder.addWallTrim(0, D / 2 - 0.03, W, H, 'x', preset.trimColor, preset.trimColor);
  builder.addWallTrim(-W / 2 + 0.03, 0, D, H, 'z', preset.trimColor, preset.trimColor);
  builder.addWallTrim(W / 2 - 0.03, 0, D, H, 'z', preset.trimColor, preset.trimColor);

  // 따뜻한 벽등 + 스탠드 포인트 라이트 (부드러운 decay: 2)
  builder.addWallSconce(-W / 2, 2.1, -0.5, 'east', { color: preset.sconceColor, intensity: preset.sconceIntensity, distance: 14 });
  builder.addWallSconce(W / 2, 2.1, -0.5, 'west', { color: preset.sconceColor, intensity: preset.sconceIntensity * 0.85, distance: 14 });
  builder.addPointLight(2.6, 1.5, -2.8, preset.lampColor, 0.72, 9, false, 2);

  // 404호 전용 휴식 침대 (refs/개체ref_침대.jpg: 프레임·매트리스·접힌 흰 이불·베이지 러너·협탁·펜던트등)
  if (preset.hasRestBed) {
    addHotelBed(builder, -2.35, -2.15, 0, {
      width: 2.05,
      length: 2.25,
      runnerColor: 0x9b896f,
      withNightstand: true,
      withPendant: true
    });

    builder.addInteractable({
      id: 'bed_404',
      type: 'bed',
      x: -0.95,
      z: -1.6,
      radius: 2.05,
      priority: 3,
      label: '[F] 침대에서 휴식 (하루 마무리)',
      active: true,
      onInteract: () => callbacks.onRestAtBed()
    });
  }

  // 객실 개성 소품 및 CanvasTexture 벽면 메모/포스터
  if (preset.buildProps) preset.buildProps(builder);
  if (preset.poster) {
    const p = preset.poster;
    builder.addWallPoster(p.x, p.y, p.z, p.rotY, p.w, p.h, p.draw);
  }

  // 남쪽 복도 출입문 (나가기 → 복도의 해당 방 문 앞으로 복귀)
  builder.addRoomDoor({
    x: 0,
    z: D / 2,
    facing: 'north',
    roomNumber: `${preset.roomNumber} · EXIT`,
    occupied: true,
    residentName: '',
    onInteract: () => callbacks.onExitRoom(preset.corridorMapId, preset.returnPose)
  });
  // 라벨을 "복도로 나가기"로 덮어쓰기
  const exitInter = builder.interactables[builder.interactables.length - 1];
  if (exitInter) exitInter.label = `[F] ${preset.roomNumber}호에서 복도로 나가기`;

  // 동적 NPC 위치 배치 스폰 (방문자 동시 배치 + 주인 외출 시 빈 방 출입 허용 + 사망 유품 + 훼손 흔적)
  spawnScheduledNpcsForMap({
    builder,
    state,
    mapId: roomId,
    callbacks,
    homeOwnerNpcId: preset.npcId
  });

  return {
    spawn: { x: 0, z: 2.35, yaw: 0 },
    areaName: preset.title
  };
}
