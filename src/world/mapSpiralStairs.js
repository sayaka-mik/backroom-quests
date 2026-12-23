// 호텔 실제 3D 나선형 계단실 (1F ↔ 3F ↔ 4F ↔ 5F ↔ 7F 물리 연결, 부드러운 높이 보간 + 원형 충돌)

import { PHASES } from '../state/gameState.js';

const THREE = globalThis.window?.THREE;

export const STAIR_FLOOR_H = 4.0;
export const STAIR_R_INNER = 1.15;
export const STAIR_R_OUTER = 3.85;
export const STAIR_LAND_HALF = 0.36; // 층 출입구 평탄 참 반각 (rad, 약 ±20.6도)

export const STAIR_FLOORS = [
  { level: 0, mapId: 'lobby',    short: '1F', label: '1F · 로비 / 야외',   sub: '프론트 · 정문',      y: 0.0 },
  { level: 1, mapId: 'hotel_3f', short: '3F', label: '3F · 객실 복도',     sub: '302 레이 · 303 미아', y: 4.0 },
  { level: 2, mapId: 'hotel_4f', short: '4F', label: '4F · 객실 복도',     sub: '402 루나 · 404 유나', y: 8.0 },
  { level: 3, mapId: 'hotel_5f', short: '5F', label: '5F · 객실 복도',     sub: '504호 노아',         y: 12.0 },
  { level: 4, mapId: 'hotel_7f', short: '7F', label: '7F · 고층 객실 복도', sub: '701호 하나',         y: 16.0 }
];

const TWO_PI = Math.PI * 2;
const FLIGHT_SPAN = TWO_PI - 2 * STAIR_LAND_HALF;
const MAX_LEVEL = STAIR_FLOORS.length - 1;
const MAX_FLOOR_Y = MAX_LEVEL * STAIR_FLOOR_H;

export function getStairFloorByMapId(mapId) {
  return STAIR_FLOORS.find((f) => f.mapId === mapId) || STAIR_FLOORS[0];
}

// 현재 위치(x, z)와 현재 높이(curFloorY) 기준의 연속 나선 바닥 높이 계산
export function evalSpiralFloorHeight(x, z, curFloorY = 0) {
  // 층별 출입구 알코브(+X) 내부는 가장 가까운 층의 평탄 높이로 스냅
  if (x > STAIR_R_OUTER - 0.35 && Math.abs(z) < 1.25) {
    const lvl = Math.max(0, Math.min(MAX_LEVEL, Math.round(curFloorY / STAIR_FLOOR_H)));
    return lvl * STAIR_FLOOR_H;
  }

  const rawA = Math.atan2(z, x);
  const a = ((rawA % TWO_PI) + TWO_PI) % TWO_PI;

  let candidates;
  if (a <= STAIR_LAND_HALF || a >= TWO_PI - STAIR_LAND_HALF) {
    candidates = STAIR_FLOORS.map((f) => f.y);
  } else {
    const t = (a - STAIR_LAND_HALF) / FLIGHT_SPAN;
    candidates = [];
    for (let k = 0; k < MAX_LEVEL; k++) {
      candidates.push(k * STAIR_FLOOR_H + t * STAIR_FLOOR_H);
    }
  }

  let bestH = candidates[0];
  let bestDiff = Math.abs(bestH - curFloorY);
  for (let i = 1; i < candidates.length; i++) {
    const d = Math.abs(candidates[i] - curFloorY);
    if (d < bestDiff) {
      bestDiff = d;
      bestH = candidates[i];
    }
  }
  return bestH;
}

// 원형 계단실 충돌 판정 (중심 기둥, 외벽, 출입구 알코브, 1F 지하 봉쇄/7F 옥상 난간 가드)
export function checkSpiralCollision(nx, nz, curFloorY = 0, radius = 0.32) {
  const r = Math.hypot(nx, nz);

  // 1) 중심 기둥 + 내부 난간
  if (r < STAIR_R_INNER + radius + 0.04) return true;

  // 2) 층 출입구 알코브(+X 방향) 여부 확인
  const nearestLvlY = Math.max(0, Math.min(MAX_LEVEL, Math.round(curFloorY / STAIR_FLOOR_H))) * STAIR_FLOOR_H;
  const nearLandingHeight = Math.abs(curFloorY - nearestLvlY) < 0.45;
  const inDoorwayStrip = nx > STAIR_R_OUTER - 0.72 && Math.abs(nz) < 1.02 - radius;

  if (inDoorwayStrip && nearLandingHeight) {
    if (nx > 5.38 - radius) return true;
    if (Math.abs(nz) > 1.02 - radius) return true;
  } else {
    // 외곽 원형 벽체 + 외부 핸드레일
    if (r > STAIR_R_OUTER - radius - 0.05) return true;
  }

  // 3) 1F 지하 봉쇄 철문 & 7F 상단 난간 (급격한 높이 점프 차단으로 추락/층간 점프 원천 봉쇄)
  const nextH = evalSpiralFloorHeight(nx, nz, curFloorY);
  if (Math.abs(nextH - curFloorY) > 0.95) return true;
  if (nextH < -0.05 || nextH > MAX_FLOOR_Y + 0.05) return true;

  return false;
}

export function buildSpiralStairsMap({ builder, ctx, state, callbacks, entryFloorId = 'lobby' }) {
  // 7층 복도 어두운 영역(hotel_dark_corridor)과 동일한 어둡고 음산한 조명·안개 톤 적용
  ctx.applyAtmosphere('hotel_dark_corridor');
  ctx.scene.fog.color.setHex(0x0e0c14);
  ctx.scene.fog.density = 0.044;

  const worldRoot = ctx.worldRoot;
  const { hotelWall, woodGrain, terrazzoStone } = ctx.textures;
  const SHAFT_H = MAX_FLOOR_Y + 4.2; // 20.2m

  const wallMat = new THREE.MeshStandardMaterial({
    color: 0x948d88,
    map: hotelWall,
    roughness: 0.90,
    metalness: 0.04
  });
  const colMat = new THREE.MeshStandardMaterial({
    color: 0x574436,
    map: woodGrain,
    roughness: 0.74,
    metalness: 0.08
  });
  const stepMat = new THREE.MeshStandardMaterial({
    color: 0x827c76,
    map: terrazzoStone,
    roughness: 0.80,
    metalness: 0.06
  });
  const nosingMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 0.52, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x2a2f36, roughness: 0.44, metalness: 0.72 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc29e52, roughness: 0.28, metalness: 0.84 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x2e2017, roughness: 0.75 });

  // =========================================================
  // 1. 중심 원통 기둥 + 층간 장식 링 + 상단 천장 돔 + 1F 바닥 기초
  // =========================================================
  const centerCol = new THREE.Mesh(new THREE.CylinderGeometry(STAIR_R_INNER, STAIR_R_INNER, SHAFT_H, 24), colMat);
  centerCol.position.set(0, SHAFT_H / 2, 0);
  centerCol.receiveShadow = true;
  worldRoot.add(centerCol);

  // 기둥 세로 장식 리브 8개 + 층별 황동 띠
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * TWO_PI;
    const rib = new THREE.Mesh(new THREE.BoxGeometry(0.08, SHAFT_H, 0.12), trimMat);
    rib.position.set(Math.cos(ang) * (STAIR_R_INNER + 0.01), SHAFT_H / 2, Math.sin(ang) * (STAIR_R_INNER + 0.01));
    rib.rotation.y = -ang;
    worldRoot.add(rib);
  }
  STAIR_FLOORS.forEach((f) => {
    const ring = new THREE.Mesh(new THREE.CylinderGeometry(STAIR_R_INNER + 0.05, STAIR_R_INNER + 0.05, 0.14, 24), brassMat);
    ring.position.set(0, f.y + 0.07, 0);
    worldRoot.add(ring);
  });

  // 1F 전체 원형 바닥 슬래브 & 최상단 천장 마감 + 중앙 천장등
  const baseFloor = new THREE.Mesh(new THREE.CylinderGeometry(STAIR_R_OUTER + 0.3, STAIR_R_OUTER + 0.3, 0.3, 28), stepMat);
  baseFloor.position.set(0, -0.15, 0);
  baseFloor.receiveShadow = true;
  worldRoot.add(baseFloor);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(STAIR_R_OUTER + 0.4, STAIR_R_OUTER + 0.4, 0.3, 28), new THREE.MeshStandardMaterial({ color: 0x3b3630, roughness: 0.9 }));
  topCap.position.set(0, SHAFT_H + 0.15, 0);
  worldRoot.add(topCap);

  // 천장 원형 발광 링 조명 (7F 어두운 톤에 맞춰 낮게 은은히 발광)
  const skyRing = new THREE.Mesh(
    new THREE.TorusGeometry(2.45, 0.10, 8, 28),
    new THREE.MeshStandardMaterial({ color: 0xd9c7a3, emissive: 0xc99c5e, emissiveIntensity: 0.55, roughness: 0.35 })
  );
  skyRing.rotation.x = Math.PI / 2;
  skyRing.position.set(0, SHAFT_H - 0.12, 0);
  worldRoot.add(skyRing);
  builder.addPointLight(0, SHAFT_H - 0.7, 0, 0xdcb47e, 0.45, 14, false, 2);

  // =========================================================
  // 2. 24각 원형 계단실 외벽 (각 층 +X 출입구 물리 개구부 분리 생성)
  // =========================================================
  const SEGMENTS = 24;
  const segArc = TWO_PI / SEGMENTS;
  const segLen = 2 * (STAIR_R_OUTER + 0.16) * Math.tan(segArc / 2) + 0.06;
  const DOOR_H = 2.42;

  for (let i = 0; i < SEGMENTS; i++) {
    const midA = (i + 0.5) * segArc;
    const normA = midA > Math.PI ? midA - TWO_PI : midA;
    const wx = Math.cos(midA) * (STAIR_R_OUTER + 0.14);
    const wz = Math.sin(midA) * (STAIR_R_OUTER + 0.14);
    const rotY = -midA + Math.PI / 2;

    // +X 출입구 구간(|normA| < 0.31 rad → 2개 세그먼트): 층별 출입문 높이만 개방하고 나머지 인방 벽체 배치
    if (Math.abs(normA) < 0.31) {
      STAIR_FLOORS.forEach((f, idx) => {
        const yBot = f.y + DOOR_H;
        const yTop = idx < MAX_LEVEL ? STAIR_FLOORS[idx + 1].y : SHAFT_H;
        const hSeg = yTop - yBot;
        if (hSeg > 0.05) {
          const m = new THREE.Mesh(new THREE.BoxGeometry(segLen, hSeg, 0.28), wallMat);
          m.position.set(wx, yBot + hSeg / 2, wz);
          m.rotation.y = rotY;
          m.receiveShadow = true;
          worldRoot.add(m);
        }
      });
    } else {
      const m = new THREE.Mesh(new THREE.BoxGeometry(segLen, SHAFT_H, 0.28), wallMat);
      m.position.set(wx, SHAFT_H / 2, wz);
      m.rotation.y = rotY;
      m.receiveShadow = true;
      worldRoot.add(m);

      // 매 3세그먼트마다 수직 필라스터 기둥 (입체감)
      if (i % 3 === 0) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(0.18, SHAFT_H, 0.16), trimMat);
        pil.position.set(Math.cos(midA) * (STAIR_R_OUTER - 0.01), SHAFT_H / 2, Math.sin(midA) * (STAIR_R_OUTER - 0.01));
        pil.rotation.y = rotY;
        worldRoot.add(pil);
      }
    }
  }

  // =========================================================
  // 3. 방사형 3D 나선 계단 발판 (4개 층간 × 16단 = 64단) + 연속 내/외부 난간
  // =========================================================
  const STEPS_PER_FLIGHT = 16;
  const rMid = (STAIR_R_INNER + STAIR_R_OUTER) / 2;
  const radialLen = STAIR_R_OUTER - STAIR_R_INNER + 0.06;
  const stepThickness = 0.24;

  // 난간 구간 연결 헬퍼 (두 3D 점을 잇는 원통 바)
  const addRailSegment = (p1, p2, rad, mat) => {
    const dir = new THREE.Vector3().subVectors(p2, p1);
    const len = dir.length();
    if (len < 0.001) return;
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(rad, rad, len, 8), mat);
    cyl.position.copy(p1).add(p2).multiplyScalar(0.5);
    cyl.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    worldRoot.add(cyl);
  };

  for (let k = 0; k < MAX_LEVEL; k++) {
    const baseY = k * STAIR_FLOOR_H;
    let prevInnerPt = null;
    let prevOuterPt = null;

    for (let s = 0; s < STEPS_PER_FLIGHT; s++) {
      const t0 = s / STEPS_PER_FLIGHT;
      const tMid = (s + 0.5) / STEPS_PER_FLIGHT;
      const aMid = STAIR_LAND_HALF + tMid * FLIGHT_SPAN;
      const stepY = baseY + (t0 + 0.5 / STEPS_PER_FLIGHT) * STAIR_FLOOR_H;

      // 방사형 발판 (외측 호 길이보다 넉넉하게 겹쳐 아래에서 봐도 틈새 0%)
      const treadW = (FLIGHT_SPAN / STEPS_PER_FLIGHT) * STAIR_R_OUTER * 1.18;
      const tread = new THREE.Mesh(new THREE.BoxGeometry(radialLen, stepThickness, treadW), stepMat);
      tread.position.set(Math.cos(aMid) * rMid, stepY - stepThickness / 2, Math.sin(aMid) * rMid);
      tread.rotation.y = -aMid;
      tread.castShadow = true;
      tread.receiveShadow = true;
      worldRoot.add(tread);

      // 발판 선단 논슬립 다크 브론즈 노징
      const aFront = STAIR_LAND_HALF + t0 * FLIGHT_SPAN;
      const nosing = new THREE.Mesh(new THREE.BoxGeometry(radialLen - 0.16, 0.032, 0.07), nosingMat);
      nosing.position.set(Math.cos(aFront) * rMid, stepY + 0.008, Math.sin(aFront) * rMid);
      nosing.rotation.y = -aFront;
      worldRoot.add(nosing);

      // 내부(중심 기둥 측) & 외부(벽면 측) 난간 동자(발루스터) + 연속 황동 핸드레일
      const rInRail = STAIR_R_INNER + 0.12;
      const rOutRail = STAIR_R_OUTER - 0.13;
      const railH = 0.96;

      const curInner = new THREE.Vector3(Math.cos(aMid) * rInRail, stepY + railH, Math.sin(aMid) * rInRail);
      const curOuter = new THREE.Vector3(Math.cos(aMid) * rOutRail, stepY + railH, Math.sin(aMid) * rOutRail);

      // 수직 난간 기둥 (매 2단마다 설치해 시야 개방 + 디테일)
      if (s % 2 === 0 || s === STEPS_PER_FLIGHT - 1) {
        const postIn = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, railH, 8), steelMat);
        postIn.position.set(curInner.x, stepY + railH / 2, curInner.z);
        worldRoot.add(postIn);

        const bracketOut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.04), steelMat);
        bracketOut.position.set(Math.cos(aMid) * (STAIR_R_OUTER - 0.06), curOuter.y - 0.05, Math.sin(aMid) * (STAIR_R_OUTER - 0.06));
        bracketOut.rotation.y = -aMid;
        worldRoot.add(bracketOut);
      }

      if (prevInnerPt) {
        addRailSegment(prevInnerPt, curInner, 0.032, brassMat);
        addRailSegment(prevOuterPt, curOuter, 0.028, brassMat);
      }
      prevInnerPt = curInner;
      prevOuterPt = curOuter;
    }

    // 층간 중간 높이(-X 벽면, a = π) 계단실 벽등 배치 (7F 복도 수준의 어두운 조도 + 상층 미세 깜빡임)
    const midY = baseY + STAIR_FLOOR_H * 0.5 + 2.05;
    builder.addWallSconce(-(STAIR_R_OUTER - 0.05), midY, 0, 'east', {
      color: 0xe6be8a, intensity: 0.56, distance: 10.5, flicker: k === 2
    });
  }

  // =========================================================
  // 4. 각 층 평탄 계단참(Landing) + 출입구 알코브 + 층수 표지판 + 문 연결
  // =========================================================
  STAIR_FLOORS.forEach((f) => {
    const y = f.y;

    // 평탄 참 원호 슬래브 (a ∈ [-STAIR_LAND_HALF, +STAIR_LAND_HALF], 알코브 바닥과 Z-fighting 방지 오프셋)
    for (let s = -2; s <= 2; s++) {
      const a = (s / 2.2) * STAIR_LAND_HALF;
      const slab = new THREE.Mesh(new THREE.BoxGeometry(radialLen + 0.04, 0.28, 0.96), stepMat);
      slab.position.set(Math.cos(a) * rMid, y - 0.145, Math.sin(a) * rMid);
      slab.rotation.y = -a;
      slab.receiveShadow = true;
      worldRoot.add(slab);
    }

    // 출입구 알코브 바닥·천장·양측 벽 (원형 외벽 R=3.85에 깔끔히 매립되도록 x ∈ [3.74, 5.56])
    const alcH = 2.44;
    builder.makeBox(1.88, 0.24, 2.28, 0x827c76, 4.66, y - 0.12, 0, { map: terrazzoStone, castShadow: false, roughness: 0.82 });
    builder.makeBox(1.88, 0.18, 2.28, 0x8f8982, 4.66, y + alcH + 0.09, 0, { castShadow: false });
    builder.makeBox(1.86, alcH, 0.18, 0x948d88, 4.67, y + alcH / 2, -1.10, { map: hotelWall, repeatX: 1, repeatY: 1, castShadow: false });
    builder.makeBox(1.86, alcH, 0.18, 0x948d88, 4.67, y + alcH / 2, 1.10, { map: hotelWall, repeatX: 1, repeatY: 1, castShadow: false });

    // 알코브 끝 복도 연결문 프레임 + 열린 문짝 + 은은한 복도 불빛
    builder.makeBox(0.18, alcH, 2.28, 0x22262c, 5.56, y + alcH / 2, 0, { castShadow: false });
    builder.makeBox(0.08, 2.34, 1.72, 0x302318, 5.45, y + 1.17, 0, { map: woodGrain, castShadow: false, roughness: 0.72 });
    // 문 중앙 유리창 + 어두운 복도 불빛 느낌
    builder.makeBox(0.10, 1.05, 0.62, 0xdcc396, 5.44, y + 1.50, 0, {
      emissive: 0xc99c5e, emissiveIntensity: 0.48, castShadow: false
    });
    // 문 위 초록 비상구 유도등 + 대형 층수 표지판
    builder.makeBox(0.08, 0.15, 0.46, 0x3ed976, 3.84, y + 2.54, 0, {
      emissive: 0x1aa84c, emissiveIntensity: 0.92, castShadow: false
    });
    builder.addSignPlate(3.84, y + 2.18, 0, -Math.PI / 2, `${f.short} · ${f.label.replace(`${f.short} · `, '')}`, '#14211b', '#8ee6ad', 1.32, 0.32);

    // 알코브 내부 측벽에도 큰 층수 표지판 + 중심 기둥 정면 대형 층 번호판
    builder.addSignPlate(4.64, y + 1.66, -0.99, 0, `${f.short} · ${f.sub}`, '#181c24', '#dec085', 1.48, 0.28);
    builder.addSignPlate(STAIR_R_INNER + 0.08, y + 1.88, 0, Math.PI / 2, `${f.short}`, '#1c1510', '#e6c991', 0.68, 0.44);

    // 각 층 계단참 조명 (7F 어두운 복도 조도 수준)
    builder.addPointLight(2.7, y + 2.55, 0, 0xe6be8a, 0.56, 10.0, false, 2);
    builder.addPointLight(4.6, y + 2.30, 0, 0xdcb47e, 0.38, 6.8, false, 2);

    // [F] 상호작용 (수직 거리 필터는 main.js에서 y 기준 체크)
    builder.addInteractable({
      id: `stairs_exit_${f.mapId}`,
      type: 'stairs_exit',
      x: 4.95,
      y,
      z: 0,
      radius: 2.1,
      priority: 1,
      label: `[F] ${f.label}(으)로 나가기`,
      active: true,
      onInteract: () => callbacks.onExitSpiralStairs(f.mapId)
    });
  });

  // =========================================================
  // 5. 1F 지하 봉쇄 철문 & 7F 옥상 안전 난간 (물리 차단 + 시각적 이유 명시)
  // =========================================================
  // 1F 지하 봉쇄 철창 (a = -STAIR_LAND_HALF)
  {
    const aGate = -STAIR_LAND_HALF;
    const gateG = new THREE.Group();
    gateG.position.set(Math.cos(aGate) * rMid, 0, Math.sin(aGate) * rMid);
    gateG.rotation.y = -aGate;
    worldRoot.add(gateG);

    const barCount = 7;
    for (let i = 0; i < barCount; i++) {
      const ox = -radialLen / 2 + 0.16 + (i / (barCount - 1)) * (radialLen - 0.32);
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 2.2, 8), steelMat);
      bar.position.set(ox, 1.1, 0);
      gateG.add(bar);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(radialLen - 0.1, 0.08, 0.08), steelMat);
    topBar.position.set(0, 2.2, 0);
    gateG.add(topBar);
    const midBar = new THREE.Mesh(new THREE.BoxGeometry(radialLen - 0.1, 0.06, 0.08), steelMat);
    midBar.position.set(0, 1.1, 0);
    gateG.add(midBar);

    builder.addSignPlate(
      Math.cos(aGate) * rMid, 1.48, Math.sin(aGate) * rMid + 0.06,
      -aGate,
      'B1 · 지하 계단 봉쇄',
      '#38181c', '#ffb8c2', 1.15, 0.30
    );
  }

  // 7F 최상층 안전 난간 (a = +STAIR_LAND_HALF)
  {
    const aTop = STAIR_LAND_HALF;
    const topG = new THREE.Group();
    topG.position.set(Math.cos(aTop) * rMid, MAX_FLOOR_Y, Math.sin(aTop) * rMid);
    topG.rotation.y = -aTop;
    worldRoot.add(topG);

    for (let i = 0; i < 6; i++) {
      const ox = -radialLen / 2 + 0.16 + (i / 5) * (radialLen - 0.32);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 1.05, 8), steelMat);
      post.position.set(ox, 0.525, 0);
      topG.add(post);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(radialLen - 0.1, 0.06, 0.06), brassMat);
    rail.position.set(0, 1.06, 0);
    topG.add(rail);
  }

  // =========================================================
  // 6. 높이 보간 함수 + 커스텀 원형 충돌 + 출입구 통과 시 자동 층 전환 & HUD 층 표시
  // =========================================================
  builder.getFloorHeightAt = (x, z, curFloorY = 0) => evalSpiralFloorHeight(x, z, curFloorY);
  builder.customCollide = (nx, nz, curFloorY = 0, radius = 0.32) => checkSpiralCollision(nx, nz, curFloorY, radius);

  let exitTriggered = false;
  let lastAreaLabel = '';
  builder.updaters.push(() => {
    if (!ctx.camera) return;
    const px = ctx.camera.position.x;
    const pz = ctx.camera.position.z;
    const py = Math.max(0, ctx.camera.position.y - 1.6);

    // 현재 높이에 따라 상단 HUD 층 표시 실시간 갱신
    const nearestIdx = Math.max(0, Math.min(MAX_LEVEL, Math.round(py / STAIR_FLOOR_H)));
    const nearest = STAIR_FLOORS[nearestIdx];
    const distFromLanding = Math.abs(py - nearest.y);
    const label = distFromLanding < 0.7
      ? `호텔 나선형 계단 · ${nearest.short}`
      : `호텔 나선형 계단 · ${STAIR_FLOORS[Math.min(MAX_LEVEL, Math.floor(py / STAIR_FLOOR_H))].short} ↔ ${STAIR_FLOORS[Math.min(MAX_LEVEL, Math.ceil(py / STAIR_FLOOR_H))].short}`;
    if (label !== lastAreaLabel && callbacks.onUpdateAreaName) {
      lastAreaLabel = label;
      callbacks.onUpdateAreaName(label);
    }

    // 알코브 문 앞까지 걸어 들어가면 자연스럽게 해당 층 복도로 물리 진입
    if (!exitTriggered && callbacks.isGameplayActive && callbacks.isGameplayActive()) {
      if (px > 4.82 && Math.abs(pz) < 0.95 && distFromLanding < 0.55) {
        exitTriggered = true;
        callbacks.onExitSpiralStairs(nearest.mapId);
      }
    }
  });

  const entry = getStairFloorByMapId(entryFloorId);
  return {
    spawn: { x: 3.72, z: 0.0, yaw: Math.PI / 2, floorY: entry.y },
    areaName: `호텔 나선형 계단 · ${entry.short}`
  };
}
