// 지하 백룸 B1(docs/B1도면.png 기준 3구역 확장 + 남쪽 창문/외곽 건물 벽 + 랜드마크 소품), B2, B3
// - 기존 v0.04 톤(2x2 흡음 천장, 깜빡임 형광등, 무이음 노란 벽지, 갈색 걸레받이, 3장치 해금, 랜덤 풀, 매회 리셋) 유지

import { ENTITY_DEVIL } from '../data/npcs.js';
import { ITEMS } from '../data/items.js';
import { hasItem, getExpeditionSpawnIndex } from '../state/gameState.js';
import { spawnScheduledNpcsForMap } from '../state/npcPlacement.js';

const THREE = window.THREE;

// =========================================================
// B1 도면(docs/B1도면.png) 기준 공식 좌표 데이터 테이블
// =========================================================
// 1) 아이템 스폰 후보지 6곳 (도면 노란 다이아몬드)
export const B1_ITEM_CANDIDATES = [
  { id: 'east_top',   x: 50.8,  z: -9.8, zone: '동쪽 미로 북동 골방' },
  { id: 'east_bot',   x: 51.4,  z: 6.4,  zone: '동쪽 미로 남동 골방' },
  { id: 'south_top',  x: 10.5,  z: 16.5, zone: '허브 남동 상단 방' },
  { id: 'south_ne',   x: 15.6,  z: 22.8, zone: '남쪽 확장 북동 방' },
  { id: 'south_west', x: -9.4,  z: 32.0, zone: '남쪽 확장 서쪽 창가 방' },
  { id: 'south_se',   x: 15.4,  z: 41.0, zone: '남쪽 확장 남동 우회로 끝 방' }
];

// 2) 미아 NPC 조우 이벤트용 후보 좌표 3곳 (도면 청록 원)
export const B1_MIA_ENCOUNTER_SPOTS = [
  { id: 'mia_east_maze',  x: 37.5, z: 4.5,  zone: '동쪽 미로 입구 측실' },
  { id: 'mia_south_mid',  x: 1.0,  z: 31.5, zone: '남쪽 중앙 연결 방' },
  { id: 'mia_south_deep', x: 0.5,  z: 48.5, zone: '남쪽 최심부 방' }
];

// 3) 배전함 3개 좌표 (도면 보라 원 — 3개 모두 가동 시 북쪽 방화벽 개방)
export const B1_BREAKER_SPOTS = [
  { key: 'sw1', x: -9.85, z: 0.0,  facing: 'east', name: '배전함 01 (허브 서쪽 벽)' },
  { key: 'sw2', x: 59.85, z: -1.0, facing: 'west', name: '배전함 02 (동쪽 미로 끝)' },
  { key: 'sw3', x: -3.85, z: 40.5, facing: 'east', name: '배전함 03 (남쪽 깊은 방)' }
];

// 의뢰 스팟 ID별 랜덤 후보 풀 매핑 (6개 도면 후보지 활용)
export const B1_ITEM_SPAWN_POOLS = {
  all_candidates: B1_ITEM_CANDIDATES,
  b1_vending:   [B1_ITEM_CANDIDATES[2], B1_ITEM_CANDIDATES[3], B1_ITEM_CANDIDATES[0], B1_ITEM_CANDIDATES[5]],
  b1_partition: [B1_ITEM_CANDIDATES[0], B1_ITEM_CANDIDATES[1], B1_ITEM_CANDIDATES[4], B1_ITEM_CANDIDATES[3]],
  b1_storage:   [B1_ITEM_CANDIDATES[1], B1_ITEM_CANDIDATES[4], B1_ITEM_CANDIDATES[5], B1_ITEM_CANDIDATES[2]],
  b1_supply:    [B1_ITEM_CANDIDATES[0], B1_ITEM_CANDIDATES[2], B1_ITEM_CANDIDATES[4], B1_ITEM_CANDIDATES[5]]
};

// =========================================================
// B1 공용 건축 헬퍼
// =========================================================
function addBackroomWall(builder, x, z, w, d, h, wallTex, baseColor = 0x3b2c1a) {
  const repX = Math.max(1, Math.round(Math.max(w, d) / 3.8));
  builder.makeBox(w, h, d, 0xd4c87f, x, h / 2, z, {
    map: wallTex,
    repeatX: repX,
    repeatY: 1,
    castShadow: false,
    solid: true,
    roughness: 0.92
  });
  builder.makeBox(w + 0.04, 0.14, d + 0.04, baseColor, x, 0.07, z, {
    castShadow: false,
    roughness: 0.82
  });
}

function addHalfPartition(builder, x, z, w, d, wallTex) {
  const h = 1.28;
  const repX = Math.max(1, Math.round(Math.max(w, d) / 3.2));
  builder.makeBox(w, h, d, 0xd1c47a, x, h / 2, z, {
    map: wallTex,
    repeatX: repX,
    repeatY: 1,
    castShadow: true,
    solid: true,
    roughness: 0.9
  });
  builder.makeBox(w + 0.05, 0.06, d + 0.05, 0x805632, x, h + 0.03, z, { castShadow: false, roughness: 0.65 });
  builder.makeBox(w + 0.04, 0.12, d + 0.04, 0x3b2c1a, x, 0.06, z, { castShadow: false });
}

function addBackroomPillar(builder, x, z, size, h, wallTex) {
  builder.makeBox(size, h, size, 0xd0c47a, x, h / 2, z, {
    map: wallTex,
    repeatX: 1,
    repeatY: 1,
    castShadow: true,
    solid: true,
    roughness: 0.9
  });
  builder.makeBox(size + 0.06, 0.18, size + 0.06, 0x3f311d, x, 0.09, z, { castShadow: false });
  builder.makeBox(size + 0.06, 0.14, size + 0.06, 0xb8ae72, x, h - 0.07, z, { castShadow: false });
}

function addFloorAndCeiling(builder, x, z, w, d, h, carpetTex, ceilTex) {
  builder.makeBox(w, 0.2, d, 0xb5a662, x, -0.1, z, {
    map: carpetTex,
    repeatX: Math.max(1, Math.round(w / 3.0)),
    repeatY: Math.max(1, Math.round(d / 3.0)),
    castShadow: false,
    roughness: 0.96
  });
  builder.makeBox(w, 0.2, d, 0xd0c688, x, h + 0.1, z, {
    map: ceilTex,
    repeatX: Math.max(1, Math.round(w / 2.0)),
    repeatY: Math.max(1, Math.round(d / 2.0)),
    castShadow: false,
    roughness: 0.94
  });
}

// 벽 구간 중 특정 폭(gap)을 출입구로 비워두고 양쪽 벽 + 상단 인방 생성
function addWallWithDoorway(builder, { axis, fixedCoord, start, end, gapStart, gapEnd, h, wallTex, thickness = 0.3, lintelH = 0.7 }) {
  const seg1Len = gapStart - start;
  const seg2Len = end - gapEnd;
  const gapLen = gapEnd - gapStart;
  const gapMid = (gapStart + gapEnd) / 2;

  if (axis === 'x') {
    if (seg1Len > 0.05) addBackroomWall(builder, (start + gapStart) / 2, fixedCoord, seg1Len, thickness, h, wallTex);
    if (seg2Len > 0.05) addBackroomWall(builder, (gapEnd + end) / 2, fixedCoord, seg2Len, thickness, h, wallTex);
    if (lintelH > 0.05 && gapLen > 0.1) {
      builder.makeBox(gapLen + 0.04, lintelH, thickness, 0xcfc378, gapMid, h - lintelH / 2, fixedCoord, {
        map: wallTex, repeatX: 1, repeatY: 1, castShadow: false, roughness: 0.92
      });
    }
  } else {
    if (seg1Len > 0.05) addBackroomWall(builder, fixedCoord, (start + gapStart) / 2, thickness, seg1Len, h, wallTex);
    if (seg2Len > 0.05) addBackroomWall(builder, fixedCoord, (gapEnd + end) / 2, thickness, seg2Len, h, wallTex);
    if (lintelH > 0.05 && gapLen > 0.1) {
      builder.makeBox(thickness, lintelH, gapLen + 0.04, 0xcfc378, fixedCoord, h - lintelH / 2, gapMid, {
        map: wallTex, repeatX: 1, repeatY: 1, castShadow: false, roughness: 0.92
      });
    }
  }
}

// =========================================================
// B1 — 확장 평면도 전체 구현 (docs/B1도면.png)
// =========================================================
export function buildBackroomB1Map({ builder, ctx, state, callbacks }) {
  ctx.applyAtmosphere('backroom_b1');

  const H = 3.4;       // 기본 백룸 층고
  const H_NORTH = 6.4; // 북쪽 방화벽 너머 B2 직선 고천장 연출 구간
  const H_SOUTH = 3.2; // 남쪽 방-방 구역 (약간 더 낮아 답답한 폐쇄감)
  const T = 0.32;      // 표준 벽 두께

  const { backroomWall, backroomCeiling, backroomCarpet, exteriorBuilding } = ctx.textures;
  const exp = state.expedition;
  const allBreakersOn = Object.values(exp.b1Switches).filter(Boolean).length >= 3;
  if (allBreakersOn) exp.b1DoorOpen = true;

  // =========================================================
  // 1. 기존 허브 (중앙 구역: x ∈ [-10, +10], z ∈ [-10, +10], H = 3.4)
  // =========================================================
  addFloorAndCeiling(builder, 0, 0, 20.4, 20.4, H, backroomCarpet, backroomCeiling);

  // 허브 외벽 4면
  // 북쪽 벽 (중앙 x ∈ [-2.0, +2.0] 방화벽 게이트)
  addWallWithDoorway(builder, { axis: 'x', fixedCoord: -10.0, start: -10.0, end: 10.0, gapStart: -2.0, gapEnd: 2.0, h: H, wallTex: backroomWall, thickness: T, lintelH: 0 });
  // 서쪽 벽 (배전함 01 장착)
  addBackroomWall(builder, -10.0, 0, T, 20.3, H, backroomWall);
  // 동쪽 벽 (중앙 z ∈ [-2.2, +2.2] → 동쪽 기둥 홀 연결 통로)
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: 10.0, start: -10.0, end: 10.0, gapStart: -2.2, gapEnd: 2.2, h: H, wallTex: backroomWall, thickness: T, lintelH: 0.4 });
  // 남쪽 벽 (SW 통로 x∈[-7.8,-4.6] & SE 통로 x∈[+2.2,+5.4] 2개 개구부)
  addBackroomWall(builder, -8.9, 10.0, 2.2, T, H, backroomWall);
  addBackroomWall(builder, -1.2, 10.0, 6.8, T, H, backroomWall);
  addBackroomWall(builder, 7.7, 10.0, 4.6, T, H, backroomWall);

  // 허브 내부 도면 가벽 & 파티션 (비대칭 리미널 구조)
  // 진입 엘리베이터 좌우 짧은 벽
  addBackroomWall(builder, -2.3, 8.2, T, 3.6, H, backroomWall);
  addBackroomWall(builder, 2.3, 8.2, T, 3.6, H, backroomWall);
  // 방화벽 앞 좌우 가이드 벽
  addBackroomWall(builder, -3.2, -7.8, T, 4.2, H, backroomWall);
  addBackroomWall(builder, 3.2, -7.8, T, 4.2, H, backroomWall);
  // 허브 서쪽 배전함 01 알코브 가벽
  addBackroomWall(builder, -8.5, -4.4, 3.0, T, H, backroomWall);
  addBackroomWall(builder, -8.5, 4.4, 3.0, T, H, backroomWall);
  addHalfPartition(builder, -7.4, 2.5, 0.24, 3.4, backroomWall);
  // 허브 북동/남동 ㄱ자·T자 보조 가벽 (도면 반영)
  addBackroomWall(builder, 6.8, -6.4, 2.8, T, H, backroomWall);
  addBackroomWall(builder, 5.5, -5.0, T, 2.8, H, backroomWall);
  addHalfPartition(builder, 6.8, 5.2, 3.2, 0.24, backroomWall);

  // 허브 조명 (명암 대비 있는 매립형 형광등)
  builder.addRecessedFluorescent(0, H, 5.5, 1.8, 0.9, 0xfff8cc, 1.1, 20, false, false);
  builder.addRecessedFluorescent(0, H, 0.0, 2.0, 1.0, 0xfffbe0, 1.35, 24, true, false);
  builder.addRecessedFluorescent(0, H, -6.2, 1.8, 0.9, 0xfff6c4, 0.85, 18, false, true);
  builder.addRecessedFluorescent(-6.2, H, 0.0, 1.6, 0.8, 0xfff5c0, 0.85, 16, false, false);
  builder.addRecessedFluorescent(6.4, H, 0.0, 1.6, 0.8, 0xfff5c0, 0.9, 16, false, false);

  // 남쪽 B1 진입 엘리베이터 (호텔 귀환 전용)
  builder.addElevator(
    0,
    9.82,
    'north',
    'HOTEL LIFT · B1',
    '[F] 호텔 복귀 엘리베이터 (지상 귀환)',
    () => callbacks.onUseBackroomReturnElevator()
  );

  // 북쪽 방화벽(가벽 게이트) — 3개 배전함 상태 표시등 금속 하우징 + 전선 파이프 (벽면 z=-9.84 위에 밀착, 가이드벽 x=3.04와 여유 확보)
  builder.makeBox(0.76, 0.22, 0.08, 0x262c33, 2.48, 2.05, -9.78, { metalness: 0.6, roughness: 0.4, castShadow: false });
  builder.makeBox(0.05, 0.62, 0.05, 0x3b4248, 2.25, 1.72, -9.80, { metalness: 0.6, roughness: 0.4, castShadow: false });
  const gateLeds = [];
  [-0.22, 0, 0.22].forEach((ox, idx) => {
    const swKey = `sw${idx + 1}`;
    const on = Boolean(exp.b1Switches[swKey]);
    const led = builder.makeBox(0.075, 0.075, 0.04, on ? 0x52ff7d : 0xd93838, 2.48 + ox, 2.05, -9.73, {
      emissive: on ? 0x2ae058 : 0xb81d1d,
      emissiveIntensity: 1.25,
      castShadow: false
    });
    gateLeds.push({ key: swKey, mesh: led.mesh });
  });

  const firewallGate = builder.addSlidingDoor({
    id: 'b1_firewall_gate',
    x: 0,
    z: -10.0,
    width: 4.0,
    height: H,
    axis: 'x',
    isOpen: exp.b1DoorOpen,
    label: '[F] 북쪽 방화벽(가벽 게이트) 확인',
    onTryOpen: () => {
      const doneCount = Object.values(exp.b1Switches).filter(Boolean).length;
      if (doneCount >= 3) {
        exp.b1DoorOpen = true;
        callbacks.onSlidingDoorOpen();
        return true;
      }
      callbacks.showNarration([
        `육중한 방화벽(가벽 게이트)이 전원 차단으로 잠겨 있다. (현재 가동된 배전함: ${doneCount} / 3)`,
        '허브 서쪽 벽, 동쪽 미로 끝, 남쪽 깊은 방에 흩어진 배전함 3곳을 모두 가동해야 열린다.'
      ]);
      return false;
    }
  });

  // =========================================================
  // 2. 북쪽 방화벽 너머 긴 고천장 직선 통로 (z ∈ [-38, -10], H = 6.4m) + B2 엘리베이터
  // =========================================================
  addFloorAndCeiling(builder, 0, -24.0, 5.6, 28.4, H_NORTH, backroomCarpet, backroomCeiling);

  // 고천장 진입부 천장 단차(3.4m -> 6.4m) 밀폐 상단 소핏 벽 (z = -10.0)
  const northSoffitH = H_NORTH - H;
  builder.makeBox(5.6, northSoffitH, T, 0xc9bd76, 0, H + northSoffitH / 2, -10.0, {
    map: backroomWall, repeatX: 2, repeatY: 1, castShadow: false
  });

  // 28m 직선 고천장 양쪽 벽 + 북쪽 끝벽
  addBackroomWall(builder, -2.7, -24.0, T, 28.4, H_NORTH, backroomWall);
  addBackroomWall(builder, 2.7, -24.0, T, 28.4, H_NORTH, backroomWall);
  addBackroomWall(builder, 0, -38.1, 5.8, T, H_NORTH, backroomWall);

  // 고천장 통로 구조 기둥(필라스터) & 상부 환기 덕트 배관 (깊이감/리미널 스케일 강조)
  [-14.5, -20.0, -25.5, -31.0, -35.8].forEach((pz) => {
    builder.makeBox(0.38, H_NORTH, 0.44, 0xc2b56e, -2.42, H_NORTH / 2, pz, { castShadow: false, roughness: 0.9 });
    builder.makeBox(0.38, H_NORTH, 0.44, 0xc2b56e, 2.42, H_NORTH / 2, pz, { castShadow: false, roughness: 0.9 });
    builder.makeBox(0.42, 0.16, 0.48, 0x3b2c1a, -2.42, 0.08, pz, { castShadow: false });
    builder.makeBox(0.42, 0.16, 0.48, 0x3b2c1a, 2.42, 0.08, pz, { castShadow: false });
  });
  // 상부 금속 환기 덕트 (y = 5.45m)
  builder.makeBox(0.55, 0.45, 27.6, 0x4b5048, -2.1, 5.55, -24.0, { metalness: 0.45, roughness: 0.55, castShadow: false });
  builder.makeBox(0.55, 0.45, 27.6, 0x4b5048, 2.1, 5.55, -24.0, { metalness: 0.45, roughness: 0.55, castShadow: false });

  // 고천장 명암 대비 형광등 (밝음 - 어둠 - 밝음 리듬)
  builder.addRecessedFluorescent(0, H_NORTH, -13.5, 2.2, 1.0, 0xfff8cf, 1.7, 26, false, false);
  builder.addRecessedFluorescent(0, H_NORTH, -19.5, 2.0, 0.9, 0xfff0b0, 0.0, 0, false, false); // 소등 패널(암부 대비)
  builder.addRecessedFluorescent(0, H_NORTH, -25.5, 2.2, 1.0, 0xfff8cf, 1.65, 26, false, true);
  builder.addRecessedFluorescent(0, H_NORTH, -31.5, 2.0, 0.9, 0xfff0b0, 0.0, 0, false, false); // 소등 패널
  builder.addRecessedFluorescent(0, H_NORTH, -36.0, 2.2, 1.0, 0xd8f4ff, 1.8, 22, false, false);

  // 북쪽 끝 B2 엘리베이터 (2중 관문 AND: 배전함 3개로 방화벽 개방 + NPC B2 카드키 최초 1회 영구 인증)
  const b2Authorized = Boolean(state.worldFlags?.b2LiftAuthorized);
  builder.addElevator(
    0,
    -37.9,
    'south',
    'SERVICE LIFT · B2',
    b2Authorized ? '[F] B2 엘리베이터 (지하 B2 하강)' : '[F] B2 엘리베이터 (B2 인증 카드키 필요)',
    () => {
      if (state.worldFlags?.b2LiftAuthorized) {
        callbacks.onEnterB2FromB1();
        return;
      }
      if (hasItem(state, 'b2_keycard')) {
        state.worldFlags.b2LiftAuthorized = true;
        callbacks.onAuthorizeAndEnterB2();
        return;
      }
      if (state.worldFlags?.b2KeycardLost) {
        callbacks.showNarration([
          '승강기 카드 리더기가 붉게 점멸하고 있다. 이 승강기를 열 수 있는 B2 인증 카드키가 필요하다.',
          '카드키의 행방은 이미 끊긴 것 같다… 당분간 B1 구역에서 구할 수 있는 자원으로 버티며 상황을 지켜봐야 한다.'
        ]);
      } else {
        callbacks.showNarration([
          '방화벽을 열었지만 B2 하강 승강기에 마그네틱 카드키 인증이 걸려 있다.',
          '호텔 투숙객이나 직원 중 누군가가 이 B2 카드키를 가지고 있을지도 모른다. 신뢰를 쌓아 단서를 찾아보자.'
        ]);
      }
    }
  );

  // =========================================================
  // 3. 동쪽 확장 (연결 통로 → 기둥 홀 2x4 → 비대칭 가벽 미로 → 하단 지름길 → 배전함 02)
  // =========================================================
  // 3-1) 연결 통로 (x ∈ [10, 14], z ∈ [-2.2, +2.2])
  addFloorAndCeiling(builder, 12.0, 0, 4.4, 4.8, H, backroomCarpet, backroomCeiling);
  addBackroomWall(builder, 12.0, -2.2, 4.2, T, H, backroomWall);
  addBackroomWall(builder, 12.0, 2.2, 4.2, T, H, backroomWall);

  // 3-2) 기둥 홀 (x ∈ [14, 34], z ∈ [-8, +8])
  addFloorAndCeiling(builder, 24.0, 0, 20.4, 16.4, H, backroomCarpet, backroomCeiling);
  addBackroomWall(builder, 24.0, -8.0, 20.4, T, H, backroomWall);
  addBackroomWall(builder, 24.0, 8.0, 20.4, T, H, backroomWall);
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: 14.0, start: -8.0, end: 8.0, gapStart: -2.2, gapEnd: 2.2, h: H, wallTex: backroomWall, thickness: T, lintelH: 0.4 });

  // 기둥 홀 2×4 = 8개 기둥 (docs/B1도면.png 정확 반영)
  [18.0, 22.0, 26.0, 30.0].forEach((px) => {
    addBackroomPillar(builder, px, -3.0, 1.15, H, backroomWall);
    addBackroomPillar(builder, px, 3.0, 1.15, H, backroomWall);
  });

  // 기둥 홀 형광등 (넓은 공간감 + 원근감 강조)
  builder.addRecessedFluorescent(17.5, H, 0, 1.8, 0.9, 0xfff9d4, 1.25, 24, false, false);
  builder.addRecessedFluorescent(24.0, H, 0, 2.0, 1.0, 0xfffbe0, 1.4, 24, true, false);
  builder.addRecessedFluorescent(30.5, H, 0, 1.8, 0.9, 0xfff6c4, 1.15, 22, false, true);
  builder.addRecessedFluorescent(24.0, H, -5.8, 1.6, 0.8, 0xfff2ba, 0.75, 16, false, false);
  builder.addRecessedFluorescent(24.0, H, 5.8, 1.6, 0.8, 0xfff2ba, 0.75, 16, false, false);

  // 3-3) 비대칭 가벽 미로 & 하단 지름길 (x ∈ [34, 54], z ∈ [-12, +14]) + 배전함 02 돌출실 (x ∈ [54, 60], z ∈ [-4, +2])
  addFloorAndCeiling(builder, 44.0, 1.0, 20.4, 26.4, H, backroomCarpet, backroomCeiling);
  addFloorAndCeiling(builder, 57.0, -1.0, 6.4, 6.4, H, backroomCarpet, backroomCeiling);

  // 미로 외곽벽
  addBackroomWall(builder, 44.0, -12.0, 20.4, T, H, backroomWall);
  addBackroomWall(builder, 44.0, 14.0, 20.4, T, H, backroomWall);
  addBackroomWall(builder, 34.0, -10.0, T, 4.2, H, backroomWall); // 북서 단차 벽
  addBackroomWall(builder, 34.0, 11.0, T, 6.2, H, backroomWall);  // 남서 단차 벽
  // 동쪽 외벽 (z ∈ [-4, +2] 배전함 02 돌출실 개방)
  addBackroomWall(builder, 54.0, -8.0, T, 8.2, H, backroomWall);
  addBackroomWall(builder, 54.0, 8.0, T, 12.2, H, backroomWall);
  // 배전함 02 돌출실 3면
  addBackroomWall(builder, 57.0, -4.0, 6.3, T, H, backroomWall);
  addBackroomWall(builder, 57.0, 2.0, 6.3, T, H, backroomWall);
  addBackroomWall(builder, 60.0, -1.0, T, 6.3, H, backroomWall);

  // 미로 내부 비대칭 가벽 (충분한 통로 폭 ≥ 3.2m 보장 + 반높이 가벽 혼합)
  addBackroomWall(builder, 43.0, -8.0, 11.0, T, H, backroomWall);       // 북측 상단 통로 분리
  addHalfPartition(builder, 39.2, -2.5, 0.24, 6.8, backroomWall);        // 반높이 가벽 (시선 개방)
  addBackroomWall(builder, 44.2, -1.0, T, 9.0, H, backroomWall);         // 중앙 세로 미로 벽
  addBackroomWall(builder, 47.6, -2.5, 6.6, T, H, backroomWall);         // 중앙 가로 분기 벽
  addBackroomWall(builder, 48.2, 4.5, T, 4.6, H, backroomWall);          // 남동 아이템 후보 알코브 벽
  addBackroomWall(builder, 51.0, 2.2, 5.8, T, H, backroomWall);          // 남동 알코브 상단 벽
  // 하단 지름길 통로 벽 (z = +9.8, x ∈ [37.5, 50.5] → 남쪽 z ∈ [10, 14] 직선 지름길!)
  addBackroomWall(builder, 44.0, 9.8, 13.0, T, H, backroomWall);
  // 미아 조우 측실 근처 반높이 가벽
  addHalfPartition(builder, 37.5, 1.5, 3.2, 0.24, backroomWall);

  // 미로 & 지름길 & 배전함 02 방 조명
  builder.addRecessedFluorescent(44.0, H, -10.0, 1.8, 0.9, 0xfff6c4, 1.05, 20, false, false);
  builder.addRecessedFluorescent(39.0, H, 5.5, 1.8, 0.9, 0xfff5c0, 0.95, 18, false, false);
  builder.addRecessedFluorescent(49.5, H, -5.0, 1.6, 0.8, 0xfff2ba, 0.9, 18, false, true);
  builder.addRecessedFluorescent(44.0, H, 11.9, 2.0, 0.8, 0xfff8cc, 1.0, 20, false, false);
  builder.addRecessedFluorescent(57.0, H, -1.0, 1.6, 0.8, 0xffeeb0, 1.1, 16, false, false);

  // =========================================================
  // 4. 남쪽 확장 (방에서 방으로 구역 + 실내 창문 + 어두운 외곽 건물 벽!)
  // =========================================================
  // 4-1) 허브 남서 좁은 진입 통로 (x ∈ [-7.8, -4.6], z ∈ [10, 20])
  addFloorAndCeiling(builder, -6.2, 15.0, 3.6, 10.4, H_SOUTH, backroomCarpet, backroomCeiling);
  addBackroomWall(builder, -7.8, 15.0, T, 10.2, H_SOUTH, backroomWall);
  addBackroomWall(builder, -4.6, 15.0, T, 10.2, H_SOUTH, backroomWall);
  builder.addRecessedFluorescent(-6.2, H_SOUTH, 15.0, 1.4, 0.7, 0xfff2b8, 0.85, 15, false, true);

  // 4-2) 허브 남동 통로 + 상단 아이템 방 S0 (x ∈ [2.2, 13.0], z ∈ [10, 20] — 바닥·천장 빈 틈 없이 완전 밀폐)
  addFloorAndCeiling(builder, 3.8, 12.0, 3.6, 4.4, H_SOUTH, backroomCarpet, backroomCeiling);
  addFloorAndCeiling(builder, 7.6, 16.8, 11.2, 6.8, H_SOUTH, backroomCarpet, backroomCeiling);
  addBackroomWall(builder, 2.2, 14.8, T, 9.8, H_SOUTH, backroomWall);
  addBackroomWall(builder, 5.4, 11.8, T, 3.8, H_SOUTH, backroomWall);
  addBackroomWall(builder, 9.2, 13.6, 7.8, T, H_SOUTH, backroomWall);
  addBackroomWall(builder, 13.0, 16.8, T, 6.6, H_SOUTH, backroomWall);
  // S0 남쪽 경계(z = 20.0): x ∈ [6.6, 9.4] 개방 → Room S2 연결
  addWallWithDoorway(builder, { axis: 'x', fixedCoord: 20.0, start: 2.2, end: 13.0, gapStart: 6.6, gapEnd: 9.4, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });
  builder.addRecessedFluorescent(9.5, H_SOUTH, 16.8, 1.6, 0.8, 0xfff2b8, 0.95, 16, false, false);

  // 4-3) 남쪽 방-방 메인 바닥 & 천장 (각 구역 딱 맞게 배치 → 창문 밖으로 바닥/천장 돌출 0%)
  addFloorAndCeiling(builder, 3.0, 23.0, 30.2, 6.2, H_SOUTH, backroomCarpet, backroomCeiling);    // S1, S2, S3 (x:-12~18, z:20~26)
  addFloorAndCeiling(builder, -7.5, 30.5, 9.2, 9.2, H_SOUTH, backroomCarpet, backroomCeiling);   // S4 (x:-12~-3, z:26~35)
  addFloorAndCeiling(builder, 1.0, 31.0, 8.2, 10.2, H_SOUTH, backroomCarpet, backroomCeiling);   // S5 (x:-3~5, z:26~36)
  addFloorAndCeiling(builder, 9.8, 31.0, 9.8, 4.2, H_SOUTH, backroomCarpet, backroomCeiling);    // 연결 복도 (x:5~14.5, z:29~33)
  addFloorAndCeiling(builder, 16.25, 32.0, 3.7, 12.4, H_SOUTH, backroomCarpet, backroomCeiling); // 우측 우회로 (x:14.5~18, z:26~38)
  addFloorAndCeiling(builder, 0.5, 40.0, 9.2, 8.2, H_SOUTH, backroomCarpet, backroomCeiling);    // S6 배전함03 방 (x:-4~5, z:36~44)
  addFloorAndCeiling(builder, 11.5, 41.0, 13.2, 6.2, H_SOUTH, backroomCarpet, backroomCeiling);  // S7 남동 방 (x:5~18, z:38~44)
  addFloorAndCeiling(builder, 0.5, 48.0, 7.2, 8.2, H_SOUTH, backroomCarpet, backroomCeiling);    // S8 최남단 방 (x:-3~4, z:44~52)

  // S1~S3 북쪽 외벽 (z = 20.0)
  addWallWithDoorway(builder, { axis: 'x', fixedCoord: 20.0, start: -12.0, end: -2.0, gapStart: -7.8, gapEnd: -4.6, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.55 });
  addBackroomWall(builder, 0.1, 20.0, 4.4, T, H_SOUTH, backroomWall);
  addBackroomWall(builder, 15.5, 20.0, 5.2, T, H_SOUTH, backroomWall);

  // S1-S2, S2-S3 내부 격벽 (짧은 출입구 z ∈ [21.6, 24.4])
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: -2.0, start: 20.0, end: 26.0, gapStart: 21.6, gapEnd: 24.4, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: 10.0, start: 20.0, end: 26.0, gapStart: 21.6, gapEnd: 24.4, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });

  // S1 서쪽 외벽 (창문 1!) & S3 동쪽 외벽 (창문 2!)
  builder.addWindowWall({ x: -12.0, z: 23.0, length: 6.2, height: H_SOUTH, thickness: T, axis: 'z', winWidth: 2.6, wallTex: backroomWall });
  builder.addWindowWall({ x: 18.0, z: 23.0, length: 6.2, height: H_SOUTH, thickness: T, axis: 'z', winWidth: 2.4, wallTex: backroomWall });

  // z = 26.0 경계 벽 (S1→S4, S2→S5, S3→우회로 연결 출입구)
  addWallWithDoorway(builder, { axis: 'x', fixedCoord: 26.0, start: -12.0, end: -3.0, gapStart: -9.0, gapEnd: -6.0, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });
  addWallWithDoorway(builder, { axis: 'x', fixedCoord: 26.0, start: -3.0, end: 5.0, gapStart: -0.5, gapEnd: 2.5, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });
  addBackroomWall(builder, 9.75, 26.0, 9.7, T, H_SOUTH, backroomWall); // S2/S3 남쪽 막힌 벽 (x:5~14.5)

  // S4 (x ∈ [-12, -3], z ∈ [26, 35]) — 서쪽 외벽 창문 3!
  builder.addWindowWall({ x: -12.0, z: 30.5, length: 9.2, height: H_SOUTH, thickness: T, axis: 'z', winWidth: 3.0, wallTex: backroomWall });
  addBackroomWall(builder, -7.5, 35.0, 9.2, T, H_SOUTH, backroomWall);
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: -3.0, start: 26.0, end: 36.0, gapStart: 29.0, gapEnd: 32.0, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });

  // S5 (x ∈ [-3, 5], z ∈ [26, 36]) + 연결 복도 (x ∈ [5, 14.5], z ∈ [29, 33])
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: 5.0, start: 26.0, end: 36.0, gapStart: 29.0, gapEnd: 33.0, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.55 });
  addBackroomWall(builder, 9.75, 29.0, 9.7, T, H_SOUTH, backroomWall);
  addBackroomWall(builder, 9.75, 33.0, 9.7, T, H_SOUTH, backroomWall);
  addWallWithDoorway(builder, { axis: 'x', fixedCoord: 36.0, start: -4.0, end: 5.0, gapStart: -1.4, gapEnd: 1.6, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });

  // 우측 우회로 (x ∈ [14.5, 18.0], z ∈ [26, 38]) — 동쪽 외벽 창문 4!
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: 14.5, start: 26.0, end: 38.0, gapStart: 29.0, gapEnd: 33.0, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.55 });
  builder.addWindowWall({ x: 18.0, z: 32.0, length: 12.2, height: H_SOUTH, thickness: T, axis: 'z', winWidth: 3.0, wallTex: backroomWall });

  // S6 배전함 03 방 (x ∈ [-4, 5], z ∈ [36, 44])
  addBackroomWall(builder, -4.0, 40.0, T, 8.2, H_SOUTH, backroomWall); // 배전함 03 장착 벽
  addWallWithDoorway(builder, { axis: 'z', fixedCoord: 5.0, start: 36.0, end: 44.0, gapStart: 39.2, gapEnd: 42.2, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });
  addWallWithDoorway(builder, { axis: 'x', fixedCoord: 44.0, start: -4.0, end: 5.0, gapStart: -1.4, gapEnd: 1.6, h: H_SOUTH, wallTex: backroomWall, thickness: T, lintelH: 0.65 });

  // S7 남동 방 (x ∈ [5, 18], z ∈ [38, 44]) — 남쪽 외벽 창문 5!
  addBackroomWall(builder, 9.75, 38.0, 9.7, T, H_SOUTH, backroomWall); // 북쪽 벽 (x:5~14.5, 우회로 x:14.5~18 개방)
  addBackroomWall(builder, 18.0, 41.0, T, 6.2, H_SOUTH, backroomWall);
  builder.addWindowWall({ x: 11.5, z: 44.0, length: 13.2, height: H_SOUTH, thickness: T, axis: 'x', winWidth: 3.2, wallTex: backroomWall });

  // S8 최남단 방 (x ∈ [-3, 4], z ∈ [44, 52]) — 서쪽 창문 6 + 남쪽 창문 7!
  builder.addWindowWall({ x: -3.0, z: 48.0, length: 8.2, height: H_SOUTH, thickness: T, axis: 'z', winWidth: 2.6, wallTex: backroomWall });
  addBackroomWall(builder, 4.0, 48.0, T, 8.2, H_SOUTH, backroomWall);
  builder.addWindowWall({ x: 0.5, z: 52.0, length: 7.2, height: H_SOUTH, thickness: T, axis: 'x', winWidth: 3.0, wallTex: backroomWall });

  // 남쪽 구역 조명 (약간 더 어둡고 불규칙한 형광등)
  builder.addRecessedFluorescent(-7.0, H_SOUTH, 23.0, 1.6, 0.8, 0xfff2ba, 0.9, 16, false, false);
  builder.addRecessedFluorescent(4.0, H_SOUTH, 23.0, 1.6, 0.8, 0xfff5c0, 0.95, 18, false, false);
  builder.addRecessedFluorescent(14.5, H_SOUTH, 23.0, 1.4, 0.7, 0xfff0b0, 0.8, 16, false, true);
  builder.addRecessedFluorescent(-7.5, H_SOUTH, 30.5, 1.6, 0.8, 0xfff2ba, 0.95, 16, false, false);
  builder.addRecessedFluorescent(1.0, H_SOUTH, 31.0, 1.6, 0.8, 0xfff6c4, 1.0, 18, false, false);
  builder.addRecessedFluorescent(16.2, H_SOUTH, 32.0, 1.4, 0.7, 0xffeeb0, 0.8, 16, false, true);
  builder.addRecessedFluorescent(0.5, H_SOUTH, 40.0, 1.6, 0.8, 0xfff2ba, 0.95, 16, false, false);
  builder.addRecessedFluorescent(11.5, H_SOUTH, 41.0, 1.8, 0.8, 0xfff5c0, 0.95, 18, false, false);
  builder.addRecessedFluorescent(0.5, H_SOUTH, 48.0, 1.6, 0.8, 0xfff0b5, 0.9, 16, false, true);

  // =========================================================
  // 5. 남쪽 구역 전체를 감싸는 어둡고 답답한 외곽 건물 벽 (창밖 빈 허공 0% 보장!)
  // =========================================================
  const extOpts = { map: exteriorBuilding, castShadow: false, roughness: 0.92, metalness: 0.08 };
  const EXT_H = 24.0;
  const EXT_Y = 4.0; // y = -8m ~ +16m (창문에서 위아래 어디를 봐도 외벽만 보임)

  // 서측·동측·남측·북측 거대 외곽 건물 벽 (창문 바깥 3.6m~4.0m 거리)
  builder.makeBox(0.6, EXT_H, 46.0, 0x7a828c, -15.8, EXT_Y, 35.5, { ...extOpts, repeatX: 7, repeatY: 3 });
  builder.makeBox(0.6, EXT_H, 46.0, 0x7a828c, 21.8, EXT_Y, 35.5, { ...extOpts, repeatX: 7, repeatY: 3 });
  builder.makeBox(38.4, EXT_H, 0.6, 0x7a828c, 3.0, EXT_Y, 55.8, { ...extOpts, repeatX: 6, repeatY: 3 });
  // Room S7 남쪽 창문 바로 맞은편(z=48.2) & Room S8 서쪽 창문 맞은편(x=-7.2) 추가 근접 외벽으로 좁은 골목 틈새 연출
  builder.makeBox(15.0, EXT_H, 0.6, 0x707882, 12.0, EXT_Y, 48.2, { ...extOpts, repeatX: 3, repeatY: 3 });
  builder.makeBox(0.6, EXT_H, 14.0, 0x707882, -7.2, EXT_Y, 49.5, { ...extOpts, repeatX: 2, repeatY: 3 });
  // 북측 상단 차폐벽 (스카이박스 틈새 완전 차단)
  builder.makeBox(38.4, 16.0, 0.6, 0x525860, 3.0, 11.0, 13.0, { ...extOpts, repeatX: 6, repeatY: 2 });
  // 외곽 틈새 바닥(-8m) & 상단 뚜껑(+16m) 완전 밀폐
  builder.makeBox(40.0, 0.4, 48.0, 0x0f1215, 3.0, -8.0, 35.5, { castShadow: false, roughness: 0.98 });
  builder.makeBox(40.0, 0.4, 48.0, 0x0b0e12, 3.0, 16.0, 35.5, { castShadow: false, roughness: 0.98 });

  // 맞은편 외곽 건물 벽의 배수관·실외기·콘크리트 돌출 띠 디테일 (평면 박스 느낌 제거)
  [22.5, 30.5, 48.0].forEach((pz) => {
    const px = pz > 44 ? -6.8 : -15.35;
    const pipe = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.11, 18.0, 8),
      new THREE.MeshStandardMaterial({ color: 0x2c3238, metalness: 0.55, roughness: 0.55 })
    );
    pipe.position.set(px, 3.0, pz + 1.4);
    ctx.worldRoot.add(pipe);
    // 벽면 에어컨 실외기(어두운 금속 하우징 + 팬 그릴 + 브래킷)
    builder.makeBox(0.42, 0.68, 0.92, 0x282d33, px + 0.16, 2.15, pz - 1.05, { castShadow: false, roughness: 0.72, metalness: 0.35 });
    builder.makeBox(0.04, 0.44, 0.44, 0x14171a, px + 0.38, 2.15, pz - 0.88, { castShadow: false, roughness: 0.85 });
    builder.makeBox(0.46, 0.06, 0.08, 0x1d2126, px + 0.16, 1.78, pz - 1.38, { castShadow: false });
    builder.makeBox(0.46, 0.06, 0.08, 0x1d2126, px + 0.16, 1.78, pz - 0.72, { castShadow: false });
  });
  // 남쪽 외벽 콘크리트 수평 슬래브 띠 (창문 정면 입체감)
  [0.2, 3.4, 6.6].forEach((ly) => {
    builder.makeBox(37.6, 0.24, 0.42, 0x3b4047, 3.0, ly, 55.4, { castShadow: false });
    builder.makeBox(14.5, 0.24, 0.42, 0x3b4047, 12.0, ly, 47.8, { castShadow: false });
  });

  // 좁은 틈새(Lightwell) 차가운 간접광 — 창밖 외벽 질감이 기괴하게 드러나도록 조명 보정
  builder.addPointLight(-13.8, 3.8, 23.0, 0x8da4ba, 1.1, 14, false, 2);
  builder.addPointLight(-13.8, 3.8, 30.5, 0x8da4ba, 1.15, 14, false, 2);
  builder.addPointLight(19.8, 3.8, 32.0, 0x8da4ba, 1.1, 14, false, 2);
  builder.addPointLight(11.5, 3.8, 46.0, 0x8da4ba, 1.15, 14, false, 2);
  builder.addPointLight(0.5, 3.8, 53.8, 0x8da4ba, 1.2, 14, false, 2);
  builder.addPointLight(-5.0, 3.8, 48.0, 0x8da4ba, 1.1, 14, false, 2);

  // =========================================================
  // 6. 배전함 3개 분산 배치 (허브 서쪽 벽 / 동쪽 미로 끝 / 남쪽 깊은 방)
  // =========================================================
  B1_BREAKER_SPOTS.forEach((sp) => {
    const isOn = Boolean(exp.b1Switches[sp.key]);
    const ceilH = sp.key === 'sw3' ? H_SOUTH : H;
    builder.addBreakerBox({
      id: `b1_breaker_${sp.key}`,
      x: sp.x,
      z: sp.z,
      ceilingY: ceilH,
      facing: sp.facing,
      active: isOn,
      label: `[F] ${sp.name} 레버 올리기`,
      onInteract: (inter, ledMesh, leverMesh) => {
        exp.b1Switches[sp.key] = true;
        inter.active = false;
        ledMesh.material.color.setHex(0x52ff7d);
        ledMesh.material.emissive.setHex(0x2ae058);
        leverMesh.position.y += 0.14;
        const linked = gateLeds.find((l) => l.key === sp.key);
        if (linked) {
          linked.mesh.material.color.setHex(0x52ff7d);
          linked.mesh.material.emissive.setHex(0x2ae058);
        }
        const cnt = Object.values(exp.b1Switches).filter(Boolean).length;
        if (cnt >= 3 && !exp.b1DoorOpen) {
          exp.b1DoorOpen = true;
          firewallGate.openNow();
        }
        callbacks.onFlipB1Breaker(sp.name, cnt);
      }
    });
  });

  // =========================================================
  // 7. 불규칙 랜드마크 소품 배치 (자판기, 라바콘, 소화기 — 동선 미차단 확인)
  // =========================================================
  // 자판기 3대 (벽면 밀착, 바닥 접지)
  builder.addVendingMachine(9.4, 4.2, 'west', true);       // 중앙 허브 동남 벽
  builder.addVendingMachine(24.0, -7.4, 'south', true);    // 동쪽 기둥 홀 북벽
  builder.addVendingMachine(2.0, 20.6, 'south', true);     // 남쪽 Room S2 북벽

  // 라바콘 9개 (복도 모서리·기둥 옆·가벽 끝 불규칙 배치)
  builder.addTrafficCone(8.9, 2.7, false);    // 허브 자판기·동쪽 통로 앞 랜드마크 클러스터
  builder.addTrafficCone(8.4, 3.3, false);
  builder.addTrafficCone(18.0, -1.9, false);  // 동쪽 기둥 홀 기둥 옆
  builder.addTrafficCone(26.9, 3.9, false);   // 동쪽 기둥 홀 남쪽 기둥 옆
  builder.addTrafficCone(36.0, 12.9, false);  // 동쪽 지름길 코너
  builder.addTrafficCone(-5.2, 14.8, false);  // 남쪽 SW 통로 모서리
  builder.addTrafficCone(17.2, 28.4, false);  // 남쪽 우회로 북측
  builder.addTrafficCone(17.2, 36.8, false);  // 남쪽 우회로 남측
  builder.addTrafficCone(-2.1, -16.5, false); // 북쪽 고천장 통로 벽 구석

  // 소화기 7개 (벽 구석·배전함 옆·자판기 옆)
  builder.addFireExtinguisher(9.45, 5.2, -Math.PI / 2);  // 허브 자판기 옆
  builder.addFireExtinguisher(-9.5, 1.4, Math.PI / 2);   // 허브 배전함 01 옆
  builder.addFireExtinguisher(-2.6, -9.4, 0);            // 북쪽 방화벽 좌측
  builder.addFireExtinguisher(14.6, -7.3, 0);            // 동쪽 기둥 홀 모서리
  builder.addFireExtinguisher(59.3, 0.8, -Math.PI / 2);  // 동쪽 배전함 02 옆
  builder.addFireExtinguisher(-11.4, 27.2, Math.PI / 2); // 남쪽 Room S4 창문 옆 구석
  builder.addFireExtinguisher(-3.4, 42.4, Math.PI / 2);  // 남쪽 Room S6 배전함 03 옆

  // =========================================================
  // 8. 랜덤 좌표 풀(6개 후보지) 기반 3D 조립형 아이템 · 의뢰 스팟 · 동적 NPC(미아 B1 조우) 배치
  // =========================================================
  // B1 아몬드 워터 호흡 조절: 매 탐사 확정 1개 → 55% 확률 스폰 (탐사 시드 캐싱)
  const supplyKey = 'b1_almond_today';
  if (!state.expedition.spawnCache) state.expedition.spawnCache = {};
  if (state.expedition.spawnCache.b1_almond_present === undefined) {
    state.expedition.spawnCache.b1_almond_present = Math.random() < 0.55;
  }
  if (state.expedition.spawnCache.b1_almond_present && !state.collectedSpotsToday.includes(supplyKey)) {
    const sPool = B1_ITEM_SPAWN_POOLS.b1_supply;
    const sp = sPool[getExpeditionSpawnIndex(state, 'b1_supply', sPool.length)];
    builder.addItemProp({
      id: 'b1_almond',
      itemId: 'almond_can',
      x: sp.x,
      z: sp.z,
      onCrate: false,
      priority: 3,
      label: '[F] 아몬드 워터 캔 줍기',
      onInteract: (inter) => {
        state.collectedSpotsToday.push(supplyKey);
        inter.active = false;
        inter.hideProp();
        callbacks.onPickupSupply('almond_can');
      }
    });
  }

  // 동적 배치 레지스트리 연동 (지하 탐사 중 B1_MIA_ENCOUNTER_SPOTS에 배치된 미아 등 스폰)
  spawnScheduledNpcsForMap({ builder, state, mapId: 'backroom_b1', callbacks });

  const b1InspectCoords = {
    b1_vent_spot: { x: 50.8, z: -9.8 },
    b1_hum_spot: { x: 24.0, z: 0.0 },
    b1_shutter_spot: { x: 0.0, z: -8.6 }
  };

  for (const q of state.activeQuests) {
    if (q.status !== 'active' || q.targetFloor !== 'backroom_b1') continue;

    if (q.kind === 'retrieve') {
      const spotKey = `backroom_b1_${q.spotId}_${q.uid}`;
      if (state.collectedSpotsToday.includes(spotKey)) continue;
      const pool = B1_ITEM_SPAWN_POOLS[q.spotId] || B1_ITEM_CANDIDATES;
      const coord = pool[getExpeditionSpawnIndex(state, q.uid, pool.length)];
      const item = ITEMS[q.itemId];

      builder.addItemProp({
        id: `qitem_${q.uid}`,
        itemId: q.itemId,
        x: coord.x,
        z: coord.z,
        onCrate: true,
        priority: 1,
        label: `[F] 「${item ? item.name : q.itemId}」 회수`,
        onInteract: (inter) => {
          state.collectedSpotsToday.push(spotKey);
          inter.active = false;
          inter.hideProp();
          callbacks.onPickupQuestItem(q, item);
        }
      });
    } else if (q.kind === 'inspect' && !q.inspected) {
      const coord = b1InspectCoords[q.spotId] || { x: 24.0, z: 0.0 };
      builder.addBeacon({
        id: `qspot_${q.uid}`,
        x: coord.x,
        y: 1.15,
        z: coord.z,
        color: 0xffe08a,
        priority: 1,
        label: `[F] 의뢰 스팟 조사: ${q.title}`,
        onInteract: (inter) => {
          q.inspected = true;
          inter.active = false;
          inter.beacon.active = false;
          callbacks.onInspectQuestSpot(q);
        }
      });
    }
  }

  return {
    spawn: { x: 0, z: 8.0, yaw: 0 },
    areaName: '지하 B1 · 확장 백룸'
  };
}

// =========================================================
// B2 — 어두운 타일/배관 구역 + 지하 개체(char-devil-a) 배회/도망
// =========================================================
const CELL = 4.0;

function buildGridMaze({ builder, grid, wallH, wallColor, wallTex, floorColor, floorTex, ceilColor }) {
  const rows = grid.length;
  const cols = grid[0].length;
  const totalW = cols * CELL;
  const totalD = rows * CELL;
  const halfW = totalW / 2;
  const halfD = totalD / 2;

  const cellToWorld = (col, row) => ({
    x: -halfW + (col + 0.5) * CELL,
    z: -halfD + (row + 0.5) * CELL
  });

  builder.makeBox(totalW, 0.2, totalD, floorColor, 0, -0.1, 0, { map: floorTex, castShadow: false, roughness: 0.85 });
  builder.makeBox(totalW, 0.2, totalD, ceilColor, 0, wallH + 0.1, 0, { castShadow: false, roughness: 0.92 });

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === '#') {
        const { x, z } = cellToWorld(c, r);
        builder.makeBox(CELL, wallH, CELL, wallColor, x, wallH / 2, z, {
          map: wallTex,
          repeatX: 2,
          repeatY: 2,
          castShadow: false,
          solid: true,
          roughness: 0.82
        });
      }
    }
  }
  return { cellToWorld };
}

export function buildBackroomB2Map({ builder, ctx, state, callbacks }) {
  ctx.applyAtmosphere('backroom_b2');
  const H = 3.6;
  const { backroomTile } = ctx.textures;
  const exp = state.expedition;

  const grid = [
    '#######',
    '#.....#',
    '#.#.#.#',
    '#.....#',
    '#.#.#.#',
    '#.....#',
    '###.###'
  ];

  const { cellToWorld } = buildGridMaze({
    builder,
    grid,
    wallH: H,
    wallColor: 0x516870,
    wallTex: backroomTile,
    floorColor: 0x3b4d54,
    floorTex: backroomTile,
    ceilColor: 0x263238
  });

  const elevCell = cellToWorld(3, 6);
  builder.addElevator(
    elevCell.x,
    elevCell.z + CELL / 2 - 0.14,
    'north',
    'RETURN LIFT · B2',
    '[F] 지상 복귀 엘리베이터 (호텔 귀환)',
    () => callbacks.onUseBackroomReturnElevator()
  );
  builder.addRecessedFluorescent(elevCell.x, H, elevCell.z, 1.6, 0.7, 0x9ceeff, 1.15, 18, true, false);

  const redCell = cellToWorld(3, 1);
  builder.addPointLight(redCell.x, H - 0.35, redCell.z, 0xff455a, 1.35, 18, false, 2);
  builder.makeBox(0.5, 0.14, 0.5, 0xff6b7a, redCell.x, H - 0.08, redCell.z, {
    emissive: 0xff2b44, emissiveIntensity: 1.1, castShadow: false
  });
  [[1, 3], [5, 3], [1, 5], [5, 5]].forEach(([c, r]) => {
    const p = cellToWorld(c, r);
    builder.addRecessedFluorescent(p.x, H, p.z, 1.4, 0.65, 0x7bc2d4, 0.85, 18, false, false);
  });

  const spawnFuseIfReady = () => {
    if (exp.b2Valves.a && exp.b2Valves.b && !hasItem(state, 'breaker_fuse_b2') && !exp.b3Unlocked) {
      const p = cellToWorld(3, 1);
      builder.addItemProp({
        id: 'pickup_fuse_b2',
        itemId: 'breaker_fuse_b2',
        x: p.x,
        z: p.z,
        onCrate: true,
        priority: 1,
        label: '[F] 고압 승강기 퓨즈 회수',
        onInteract: (inter) => {
          inter.active = false;
          inter.hideProp();
          callbacks.onPickupKeyItem('breaker_fuse_b2');
        }
      });
    }
  };

  [
    { key: 'a', cell: [1, 1], name: '서쪽 배관 밸브' },
    { key: 'b', cell: [5, 1], name: '동쪽 배관 밸브' }
  ].forEach((v) => {
    const p = cellToWorld(v.cell[0], v.cell[1]);
    builder.addBreakerBox({
      id: `b2_valve_${v.key}`,
      x: p.x,
      z: p.z - 1.92,
      ceilingY: H,
      facing: 'south',
      active: exp.b2Valves[v.key],
      label: `[F] ${v.name} 조작`,
      onInteract: (inter, ledMesh) => {
        exp.b2Valves[v.key] = true;
        inter.active = false;
        ledMesh.material.color.setHex(0x52ff7d);
        ledMesh.material.emissive.setHex(0x2ae058);
        if (exp.b2Valves.a && exp.b2Valves.b) {
          spawnFuseIfReady();
          callbacks.showNarration([`${v.name}를 잠그자 북쪽 붉은 비상등 아래에 고압 퓨즈가 드러났다!`]);
        } else {
          callbacks.showNarration([`${v.name}를 잠갔다. 반대편 배관 밸브도 함께 조작하자.`]);
        }
      }
    });
  });
  spawnFuseIfReady();

  builder.addBreakerBox({
    id: 'b2_b3_panel',
    x: elevCell.x - 1.92,
    z: elevCell.z + 0.2,
    ceilingY: H,
    facing: 'east',
    active: false,
    label: '[F] B3 심층 하강 장치 (고압 퓨즈 필요)',
    onInteract: (inter, ledMesh) => {
      if (exp.b3Unlocked || hasItem(state, 'breaker_fuse_b2')) {
        exp.b3Unlocked = true;
        ledMesh.material.color.setHex(0x52ff7d);
        ledMesh.material.emissive.setHex(0x2ae058);
        callbacks.onEnterB3FromB2();
      } else {
        callbacks.showNarration(['고압 퓨즈가 빠져 있다. B2 북서·북동쪽 밸브 2개를 조작해 퓨즈를 회수하자.']);
      }
    }
  });

  const b2Spots = {
    b2_alcove: cellToWorld(1, 3),
    b2_valve_room: cellToWorld(5, 3),
    b2_red_spot: cellToWorld(3, 1)
  };
  for (const q of state.activeQuests) {
    if (q.status !== 'active' || q.targetFloor !== 'backroom_b2') continue;
    const coord = b2Spots[q.spotId] || cellToWorld(1, 3);
    if (q.kind === 'retrieve') {
      const spotKey = `backroom_b2_${q.spotId}_${q.uid}`;
      if (state.collectedSpotsToday.includes(spotKey)) continue;
      const item = ITEMS[q.itemId];
      builder.addItemProp({
        id: `qitem_${q.uid}`,
        itemId: q.itemId,
        x: coord.x,
        z: coord.z,
        onCrate: true,
        priority: 1,
        label: `[F] 「${item ? item.name : q.itemId}」 회수`,
        onInteract: (inter) => {
          state.collectedSpotsToday.push(spotKey);
          inter.active = false;
          inter.hideProp();
          callbacks.onPickupQuestItem(q, item);
        }
      });
    } else if (q.kind === 'inspect' && !q.inspected) {
      builder.addBeacon({
        id: `qspot_${q.uid}`,
        x: coord.x,
        y: 1.15,
        z: coord.z,
        color: 0xff9e80,
        priority: 1,
        label: `[F] 의뢰 스팟 조사: ${q.title}`,
        onInteract: (inter) => {
          q.inspected = true;
          inter.active = false;
          inter.beacon.active = false;
          callbacks.onInspectQuestSpot(q);
        }
      });
    }
  }

  const patrolPts = [cellToWorld(1, 3), cellToWorld(1, 1), cellToWorld(5, 1), cellToWorld(5, 3), cellToWorld(3, 3)];
  let patrolIdx = 2;
  let stunTimer = 0;

  const devilEnt = builder.billboards.spawnCharacter({
    id: ENTITY_DEVIL.id,
    sprite: ENTITY_DEVIL.sprite,
    height: ENTITY_DEVIL.height,
    aspect: ENTITY_DEVIL.aspect,
    x: patrolPts[patrolIdx].x,
    z: patrolPts[patrolIdx].z,
    radius: 0.0,
    baseTint: 0xffe6eb
  });

  builder.updaters.push((elapsed, dt) => {
    if (!callbacks.isGameplayActive()) return;
    if (stunTimer > 0) {
      stunTimer -= dt;
      return;
    }

    const cam = ctx.camera;
    const ex = devilEnt.group.position.x;
    const ez = devilEnt.group.position.z;
    const distToPlayer = Math.hypot(cam.position.x - ex, cam.position.z - ez);
    const playerInSafeZone = Math.hypot(cam.position.x - elevCell.x, cam.position.z - elevCell.z) < 4.6;

    let targetX;
    let targetZ;
    let moveSpeed;
    if (distToPlayer < 10.5 && !playerInSafeZone) {
      targetX = cam.position.x;
      targetZ = cam.position.z;
      moveSpeed = 2.35;
      callbacks.onDevilProximity(distToPlayer, dt);
    } else {
      const wp = patrolPts[patrolIdx];
      targetX = wp.x;
      targetZ = wp.z;
      moveSpeed = 1.65;
      if (Math.hypot(targetX - ex, targetZ - ez) < 0.45) {
        patrolIdx = (patrolIdx + 1) % patrolPts.length;
      }
      callbacks.onDevilProximity(99, dt);
    }

    const dx = targetX - ex;
    const dz = targetZ - ez;
    const d = Math.hypot(dx, dz) || 1;
    const stepX = (dx / d) * moveSpeed * dt;
    const stepZ = (dz / d) * moveSpeed * dt;

    const blocked = (nx, nz) => builder.colliders.some((c) => !c.disabled && nx + 0.35 > c.minX && nx - 0.35 < c.maxX && nz + 0.35 > c.minZ && nz - 0.35 < c.maxZ);
    if (!blocked(ex + stepX, ez)) devilEnt.group.position.x += stepX;
    if (!blocked(devilEnt.group.position.x, ez + stepZ)) devilEnt.group.position.z += stepZ;

    if (distToPlayer < 1.25 && !playerInSafeZone) {
      stunTimer = 4.5;
      const farPt = patrolPts[(patrolIdx + 2) % patrolPts.length];
      devilEnt.group.position.set(farPt.x, 0, farPt.z);
      callbacks.onDevilContact();
    }
  });

  return {
    spawn: { x: elevCell.x, z: elevCell.z - 0.7, yaw: 0 },
    areaName: '지하 B2 · 타일 배관 구역'
  };
}

// =========================================================
// B3 — 심층 공허 회랑
// =========================================================
export function buildBackroomB3Map({ builder, ctx, state, callbacks }) {
  ctx.applyAtmosphere('backroom_b3');
  const H = 6.4;
  const { backroomTile } = ctx.textures;

  builder.makeBox(16.4, 0.2, 32.4, 0x20182b, 0, -0.1, 0, { map: backroomTile, castShadow: false });
  builder.makeBox(16.4, 0.2, 32.4, 0x130e1c, 0, H + 0.1, 0, { castShadow: false });

  builder.makeBox(16.4, H, 0.3, 0x231a30, 0, H / 2, -16.1, { castShadow: false, solid: true });
  builder.makeBox(16.4, H, 0.3, 0x231a30, 0, H / 2, 16.1, { castShadow: false, solid: true });
  builder.makeBox(0.3, H, 32.4, 0x21182d, -8.1, H / 2, 0, { castShadow: false, solid: true });
  builder.makeBox(0.3, H, 32.4, 0x21182d, 8.1, H / 2, 0, { castShadow: false, solid: true });

  for (let z = -10; z <= 10; z += 5) {
    builder.makeBox(1.1, H, 1.1, 0x2e2140, -4.6, H / 2, z, { solid: true });
    builder.makeBox(1.1, H, 1.1, 0x2e2140, 4.6, H / 2, z, { solid: true });
  }

  builder.addPointLight(0, 4.8, 12, 0x9b7cff, 1.2, 22, false, 2);
  builder.addPointLight(0, 4.8, 0, 0x8a5eff, 1.2, 22, true, 2);
  builder.addPointLight(0, 4.8, -12, 0xc97cff, 1.45, 22, false, 2);

  builder.makeBox(3.4, 0.85, 1.6, 0x3b2952, 0, 0.425, -13.2, { solid: true });
  builder.addSignPlate(0, 2.9, -15.85, 0, 'B3 · ROOM 404 ORIGIN', '#170f24', '#d9a8ff', 2.8, 0.45);

  builder.addBeacon({
    id: 'b3_truth_archive',
    x: 0,
    y: 1.45,
    z: -13.2,
    color: 0xd98cff,
    priority: 2,
    label: '[F] 심층 제단의 오래된 숙박부 조사',
    onInteract: () => {
      callbacks.showNarration([
        '먼지 쌓인 최초의 숙박부가 펼쳐져 있다. 수십 년 전 날짜 아래, 302·303·404·701호의 이름이 이미 적혀 있다.',
        '"누군가가 누군가를 미워하거나, 영원히 머물길 바랄 때마다 호텔의 지하가 한 층씩 깊어진다."'
      ]);
    }
  });

  builder.addElevator(
    0,
    15.82,
    'north',
    'RETURN LIFT · B3',
    '[F] 지상 복귀 엘리베이터 (호텔 귀환)',
    () => callbacks.onUseBackroomReturnElevator()
  );

  builder.billboards.spawnCharacter({
    id: 'devil_watcher_b3',
    sprite: ENTITY_DEVIL.sprite,
    height: 2.15,
    aspect: ENTITY_DEVIL.aspect,
    x: 6.2,
    z: -7.5,
    radius: 0.35,
    baseTint: 0xd9c2f5
  });

  builder.updaters.push((elapsed, dt) => {
    if (!callbacks.isGameplayActive()) return;
    callbacks.onDeepSanityDrain(dt * 0.9);
  });

  const b3Spots = {
    b3_altar: { x: 0, z: -11.2 }
  };

  for (const q of state.activeQuests) {
    if (q.status !== 'active' || q.targetFloor !== 'backroom_b3') continue;
    const coord = b3Spots[q.spotId] || b3Spots.b3_altar;
    if (q.kind === 'retrieve') {
      const spotKey = `backroom_b3_${q.spotId}_${q.uid}`;
      if (state.collectedSpotsToday.includes(spotKey)) continue;
      const item = ITEMS[q.itemId];
      builder.addItemProp({
        id: `qitem_${q.uid}`,
        itemId: q.itemId,
        x: coord.x,
        z: coord.z,
        onCrate: true,
        priority: 1,
        label: `[F] 「${item ? item.name : q.itemId}」 회수`,
        onInteract: (inter) => {
          state.collectedSpotsToday.push(spotKey);
          inter.active = false;
          inter.hideProp();
          callbacks.onPickupQuestItem(q, item);
        }
      });
    }
  }

  return {
    spawn: { x: 0, z: 13.6, yaw: 0 },
    areaName: '지하 B3 · 심층 공허 회랑'
  };
}
