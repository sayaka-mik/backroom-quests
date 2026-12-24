// 동적 NPC 스탠딩 위치 배치 레지스트리 (걷는 AI 없이 시간대/행동 결정 시점에 해당 슬롯에 스탠딩 배치)

import { NPC_DEFS } from '../data/npcs.js';
import { FSM_STATES } from './fsmEngine.js';

// 맵별 명명된 NPC 스탠딩 슬롯 (y=0 바닥 밀착, 다수 NPC 동시 배치 시 겹침 방지)
export const MAP_NPC_SLOTS = {
  lobby: {
    owner:   { x: 0.0,  z: -4.2, interactOffsetZ: 1.45 }, // 1F 프론트 세라 기본 자리
    lounge:  { x: -1.8, z: 0.85, interactOffsetZ: 0.0 },  // 로비 라운지 소파 앞 외출 슬롯
    visitor: { x: 2.35, z: -0.9, interactOffsetZ: 0.0 }   // 프론트 앞 방문자 슬롯
  },
  hotel_3f: {
    corridor_a: { x: -0.75, z: -6.2, interactOffsetZ: 0.0 },
    corridor_b: { x: 0.75,  z: -3.2, interactOffsetZ: 0.0 }
  },
  room_404: {
    owner:   { x: 1.35,  z: -1.15 },
    visitor: { x: -0.45, z: 0.55 }
  },
  room_302: {
    owner:   { x: 0.75,  z: -1.05 }, // 레이 기본 자리
    visitor: { x: -0.85, z: 0.25 }   // 방문자(예: 미아) 자리 — 레이와 1.9m 이상 여유 확보
  },
  room_303: {
    owner:   { x: -0.45, z: -0.85 }, // 미아 기본 자리
    visitor: { x: 0.95,  z: 0.45 }   // 방문자(예: 레이/세라) 자리
  },
  room_402: {
    owner:   { x: 0.65,  z: -0.95 },
    visitor: { x: -0.75, z: 0.45 }
  },
  room_504: {
    owner:   { x: -0.55, z: -0.95 },
    visitor: { x: 0.85,  z: 0.45 }
  },
  room_701: {
    owner:   { x: 0.35,  z: -1.15 },
    visitor: { x: -0.95, z: 0.65 }
  },
  backroom_b1: {
    // docs/B1도면.png 기준 미아 조우 후보 좌표 3곳 (B1_MIA_ENCOUNTER_SPOTS 동기화)
    b1_mia_0: { x: 37.5, z: 4.5  }, // 동쪽 미로 입구 측실
    b1_mia_1: { x: 1.0,  z: 31.5 }, // 남쪽 중앙 연결 방
    b1_mia_2: { x: 0.5,  z: 48.5 }  // 남쪽 최심부 방
  }
};

export const NPC_HOME_MAP = {
  heroine:     'room_404',
  staff_front: 'lobby',
  guest_302:   'room_302',
  guest_303:   'room_303',
  guest_402:   'room_402',
  guest_504:   'room_504',
  guest_701:   'room_701'
};

export const MAP_DISPLAY_NAMES = {
  lobby:       '1F 로비',
  hotel_3f:    '3F 복도',
  room_404:    '404호',
  room_302:    '302호',
  room_303:    '303호',
  room_402:    '402호',
  room_504:    '504호',
  room_701:    '701호',
  backroom_b1: '지하 B1'
};

export function getDefaultNpcLocation(npcId) {
  return {
    mapId: NPC_HOME_MAP[npcId] || 'lobby',
    slotId: 'owner',
    activity: '객실 대기',
    targetId: null
  };
}

export function createInitialNpcLocations() {
  const locs = {};
  for (const id of Object.keys(NPC_DEFS)) {
    locs[id] = getDefaultNpcLocation(id);
  }
  return locs;
}

export function ensureNpcLocations(state) {
  if (!state.npcLocations || typeof state.npcLocations !== 'object') {
    state.npcLocations = createInitialNpcLocations();
    return;
  }
  for (const id of Object.keys(NPC_DEFS)) {
    if (!state.npcLocations[id] || !state.npcLocations[id].mapId) {
      state.npcLocations[id] = getDefaultNpcLocation(id);
    }
  }
}

// 시간대(DAWN / EXPLORE / EVENING) 전환 시 예약된 의도(nextPlacement) 및 상태에 따라 NPC 위치 배치
export function assignPhasePlacements(state, phase, rng = Math.random) {
  ensureNpcLocations(state);

  for (const id of Object.keys(NPC_DEFS)) {
    const rec = state.fsm.npcs[id];
    const home = getDefaultNpcLocation(id);

    // 유나는 방 밖으로 나가지 않음 / 사망·실종자는 자기 방에 유품만 남김
    if (!rec || id === 'heroine' || rec.state === FSM_STATES.DEAD || rec.state === FSM_STATES.VANISHED) {
      state.npcLocations[id] = {
        ...home,
        activity: rec?.state === FSM_STATES.DEAD ? '사망/리타이어' : (rec?.state === FSM_STATES.VANISHED ? '실종' : '404호 휴식')
      };
      continue;
    }

    // 지하 탐사 시간대(EXPLORE): 미아는 지도 탐색을 위해 B1_MIA_ENCOUNTER_SPOTS 3곳 중 1곳에 출현 가능
    if (phase === 'explore') {
      if (id === 'guest_303' && rec.goalOutcome !== 'VANISHED') {
        const spotIdx = Math.floor(rng() * 3) % 3;
        state.npcLocations[id] = {
          mapId: 'backroom_b1',
          slotId: `b1_mia_${spotIdx}`,
          activity: 'B1 지도 측량 중',
          targetId: null
        };
      } else {
        state.npcLocations[id] = home;
      }
      continue;
    }

    // 아침/저녁: 밤 정산에서 예약된 방문/외출 의도가 있으면 우선 반영
    if (rec.nextPlacement && rec.nextPlacement.mapId) {
      const targetRec = rec.nextPlacement.targetId ? state.fsm.npcs[rec.nextPlacement.targetId] : null;
      if (!rec.nextPlacement.targetId || (targetRec && targetRec.state !== FSM_STATES.DEAD)) {
        state.npcLocations[id] = {
          mapId: rec.nextPlacement.mapId,
          slotId: rec.nextPlacement.slotId || 'visitor',
          activity: rec.nextPlacement.activity || '방문 중',
          targetId: rec.nextPlacement.targetId || null
        };
        // 저녁까지 유지 후 다음 날 아침에 갱신되도록 아침에만 소비하지 않고 유지
        continue;
      }
      rec.nextPlacement = null;
    }

    // 기본 대기 또는 가벼운 공용 구역 외출 (미아·레이 프로토타입 대상)
    if (id === 'guest_303' && phase === 'evening' && rng() < 0.25) {
      state.npcLocations[id] = {
        mapId: 'lobby',
        slotId: 'lounge',
        activity: '1F 로비 외출',
        targetId: null
      };
    } else if (id === 'guest_302' && phase === 'evening' && rng() < 0.22) {
      state.npcLocations[id] = {
        mapId: 'hotel_3f',
        slotId: 'corridor_a',
        activity: '3F 복도 관찰',
        targetId: null
      };
    } else {
      state.npcLocations[id] = home;
    }
  }
}

export function formatNpcLocationLabel(state, npcId) {
  ensureNpcLocations(state);
  const loc = state.npcLocations[npcId];
  if (!loc) return '-';
  const place = MAP_DISPLAY_NAMES[loc.mapId] || loc.mapId;
  return `${place} (${loc.activity || '대기'})`;
}

// 현재 맵(객실/로비/복도/B1)에 배정된 모든 NPC 스탠딩 + 유품 + 훼손 흔적을 공용 스폰
export function spawnScheduledNpcsForMap({ builder, state, mapId, callbacks, homeOwnerNpcId = null }) {
  ensureNpcLocations(state);
  const mapSlots = MAP_NPC_SLOTS[mapId] || {};
  const usedSlotKeys = new Set();

  // 1) 이 맵에 현재 배정된 살아있는 NPC 전원 스폰 (예: 302호에 레이 owner + 미아 visitor 동시 스폰!)
  for (const npcId of Object.keys(NPC_DEFS)) {
    const def = NPC_DEFS[npcId];
    const rec = state.fsm.npcs[npcId];
    const loc = state.npcLocations[npcId];
    if (!def || !rec || !loc || loc.mapId !== mapId) continue;
    if (rec.state === FSM_STATES.DEAD || rec.state === FSM_STATES.VANISHED) continue;
    if (rec.goalOutcome === 'VANISHED') continue;

    let slotKey = loc.slotId || 'owner';
    if (!mapSlots[slotKey] || usedSlotKeys.has(slotKey)) {
      // 슬롯 충돌 시 남는 슬롯 자동 배정
      const fallback = Object.keys(mapSlots).find((k) => !usedSlotKeys.has(k));
      slotKey = fallback || Object.keys(mapSlots)[0];
    }
    const slot = mapSlots[slotKey];
    if (!slot) continue;
    usedSlotKeys.add(slotKey);

    const tint = rec.state === FSM_STATES.MUTATED
      ? 0xbda8e8
      : (rec.state === FSM_STATES.CORRUPTED ? 0xe8d0d6 : 0xffffff);

    builder.billboards.spawnCharacter({
      id: npcId,
      sprite: def.sprite,
      height: def.height,
      aspect: def.aspect,
      x: slot.x,
      z: slot.z,
      radius: 0.34,
      baseTint: tint
    });

    const isVisitor = homeOwnerNpcId && npcId !== homeOwnerNpcId;
    const tag = mapId === 'backroom_b1'
      ? 'B1 탐색 중'
      : (isVisitor ? '방문 중' : def.room);

    builder.addInteractable({
      id: `npc_${npcId}`,
      type: 'npc',
      npcId,
      x: slot.x,
      z: slot.z + (slot.interactOffsetZ || 0),
      radius: 2.35,
      priority: 2,
      label: `[F] ${def.name} (${tag})와 대화`,
      active: true
    });
  }

  // 2) 객실 주인이 사망한 경우 유품 조사 비콘 표시
  if (homeOwnerNpcId) {
    const ownerDef = NPC_DEFS[homeOwnerNpcId];
    const ownerRec = state.fsm.npcs[homeOwnerNpcId];
    if (ownerDef && ownerRec && (ownerRec.state === FSM_STATES.DEAD || ownerRec.state === FSM_STATES.VANISHED)) {
      const slot = mapSlots.owner || { x: 0, z: -1.0 };
      const note = ownerRec.deathCause === 'suicide'
        ? `${ownerDef.room} 책상 위에 정돈된 도면과 짧은 메모만 남아 있다. 스스로 자취를 감춘 듯하다.`
        : (ownerRec.state === FSM_STATES.VANISHED
          ? `${ownerDef.room}이(가) 깨끗하게 비어 있다. ${ownerDef.name}은(는) 모든 기억을 되찾은 뒤 조용히 떠난 듯하다.`
          : ownerDef.deadNote);
      builder.addBeacon({
        id: `dead_${homeOwnerNpcId}`,
        x: slot.x,
        y: mapId === 'lobby' ? 1.32 : 0.95,
        z: mapId === 'lobby' ? -3.1 : slot.z,
        color: 0xff6688,
        label: `[F] ${ownerDef.room} 남겨진 흔적 조사`,
        onInteract: () => callbacks.showNarration([note])
      });
    }
  }

  // 3) 방해(Sabotage) 흔적 오브젝트 — 빈 방에 들어와도 찢긴 도면/메모 흔적을 직접 목격 가능!
  if (mapId === 'room_303' && (state.fsm.npcs.guest_303?.sabotagedCount || 0) > 0) {
    // 책상 앞 바닥에 흩어진 찢긴 도면 조각 3장 (y=0.015 밀착)
    [
      [1.25, -2.15, 0.28],
      [1.58, -1.92, -0.42],
      [1.08, -1.78, 0.85]
    ].forEach(([px, pz, ry]) => {
      builder.makeBox(0.34, 0.012, 0.24, 0xe8e0cc, px, 0.008, pz, { rotY: ry, castShadow: false, roughness: 0.9 });
    });
    builder.addInteractable({
      id: 'evidence_303_blueprint',
      type: 'evidence',
      x: 1.32,
      z: -1.95,
      radius: 1.9,
      priority: 3,
      label: '[F] 바닥에 찢겨 흩어진 호텔 지도 도면 확인',
      active: true,
      onInteract: () => callbacks.showNarration([
        '미아가 공들여 그려두던 호텔 지도 도면이 날카롭게 찢겨 바닥에 흩어져 있다.',
        '누군가 방에 들어와 일부러 망가뜨린 흔적이다.'
      ])
    });
  }

  if (mapId === 'room_302' && (state.fsm.npcs.guest_302?.sabotagedCount || 0) > 0) {
    [
      [1.35, -2.05, -0.22],
      [1.62, -1.85, 0.55]
    ].forEach(([px, pz, ry]) => {
      builder.makeBox(0.28, 0.012, 0.22, 0xd8cfc0, px, 0.008, pz, { rotY: ry, castShadow: false, roughness: 0.9 });
    });
    builder.addInteractable({
      id: 'evidence_302_notes',
      type: 'evidence',
      x: 1.48,
      z: -1.95,
      radius: 1.9,
      priority: 3,
      label: '[F] 잉크로 훼손된 관찰 메모 확인',
      active: true,
      onInteract: () => callbacks.showNarration([
        '레이의 야간 관찰 메모 여러 장이 검은 잉크로 번진 채 구겨져 떨어져 있다.'
      ])
    });
  }
}
