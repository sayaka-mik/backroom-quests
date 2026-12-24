// Backroom-Quests 메인 진입점 및 게임 루프 오케스트레이터

import { NPC_DEFS, getBehaviorProfile, getContextualDialogue } from './data/npcs.js';
import { ITEMS, ITEM_TYPES } from './data/items.js';
import { QUEST_QUADRANT_LABELS } from './data/quests.js';
import {
  FSM_STATE_LABELS,
  FSM_STATES,
  adjustParam,
  applyItemDelivery,
  applyInspectReport,
  evaluateNpcState
} from './state/fsmEngine.js';
import {
  PHASES,
  createInitialGameState,
  resetExpedition,
  addItemToInventory,
  removeInventoryUid,
  removeItemById,
  hasItem,
  getActiveQuest,
  acceptQuestFromNpc,
  advanceToNextDay,
  saveGameState,
  loadGameState,
  clearSavedGame
} from './state/gameState.js';
import { assignPhasePlacements } from './state/npcPlacement.js';
import { isCorruptedState, canTransferB2Cardkey } from './state/behaviorEngine.js';
import { getCharacterFsmRule } from './data/fsmRules.js';
import { createRendererContext } from './engine/renderer.js';
import { BillboardManager } from './engine/billboard.js';
import { PlayerController, EYE_HEIGHT } from './engine/playerController.js';
import { MapBuilder } from './world/mapBuilder.js';
import { buildOutdoorAndLobbyMap } from './world/mapOutdoorLobby.js';
import { buildHotelCorridorMap, buildGuestRoomMap } from './world/mapHotelFloors.js';
import { buildSpiralStairsMap } from './world/mapSpiralStairs.js';
import { buildBackroomB1Map, buildBackroomB2Map, buildBackroomB3Map } from './world/mapBackrooms.js';
import { HudController } from './ui/hud.js';
import { ModalManager } from './ui/modals.js';
import { LiminalAudio } from './ui/audio.js';

const THREE = window.THREE;

// =========================================================
// 1. 핵심 서브시스템 초기화
// =========================================================
let state = createInitialGameState();
let currentAreaName = '호텔 4F · 404호';
let lastHotelFloorId = 'lobby';
let activeInteraction = null;
let isTransitioning = false;
let gameStarted = false;

const mountEl = document.getElementById('canvas-mount');
const overlayEl = document.getElementById('overlay');
const btnStart = document.getElementById('btn-start-game');
const btnLoad = document.getElementById('btn-load-game');

const ctx = createRendererContext(mountEl);
const billboards = new BillboardManager(ctx.worldRoot);
const builder = new MapBuilder(ctx, billboards);
const audio = new LiminalAudio();

const hud = new HudController({
  billboards,
  onDialogueStateChange: (active) => {
    if (active) player.clearKeys();
  }
});

const player = new PlayerController({
  camera: ctx.camera,
  domElement: ctx.renderer.domElement,
  joystickEl: document.getElementById('virtual-joystick'),
  knobEl: document.getElementById('joystick-knob'),
  onUserInteract: () => audio.init(),
  onFootstep: () => audio.playFootstep(),
  onSprintChange: (on) => {
    hud.setSprintState(on);
    if (gameStarted) hud.showToast(`달리기 토글: ${on ? 'ON (Shift 해제 가능)' : 'OFF'}`, 1600);
  }
});

const modals = new ModalManager({
  onSelectFloor: (floorId) => handleElevatorTravel(floorId),
  onSelectStairs: (floorId) => handleStairsTravel(floorId),
  onOpenJournal: () => modals.openJournal(state),
  onRefreshJournal: () => modals.renderJournal(state),
  onToggleAudio: () => audio.toggle(),
  onToggleJoy: () => player.toggleJoystick(),
  onTogglePointerLock: () => player.togglePointerLockMode(),
  onToggleFullscreen: () => toggleFullscreen(),
  onSaveGame: () => {
    saveGameState(state);
    hud.showToast('현재 진행 상황을 저장했습니다.');
  },
  onResetGame: () => {
    clearSavedGame();
    state = createInitialGameState();
    modals.closeAll();
    loadMap(state.currentMap, true);
    hud.showToast('새 게임을 시작했습니다.');
  },
  onUseSupply: (uid) => {
    const removed = removeInventoryUid(state, uid);
    if (!removed) return;
    const item = ITEMS[removed.itemId];
    if (item) {
      audio.playDrink();
      state.player.hp = Math.min(state.player.maxHp, state.player.hp + (item.healHp || 0));
      state.player.san = Math.min(state.player.maxSan, state.player.san + (item.healSan || 0));
      saveGameState(state);
      hud.updateStats(state, currentAreaName);
      hud.showToast(`${item.name}을(를) 마셨다. (HP +${item.healHp}, SAN +${item.healSan})`);
    }
  },
  onDevSkipDays: (days) => {
    for (let i = 0; i < days; i++) {
      advanceToNextDay(state);
      if (state.worldFlags?.activeCurtainCall) break;
    }
    saveGameState(state);
    modals.closeAll();
    loadMap(state.currentMap, false);
    if (state.worldFlags?.activeCurtainCall) {
      modals.openCurtainCall(state.worldFlags.activeCurtainCall, state);
      return;
    }
    hud.showToast(`[점검] ${days}일 경과 → 현재 DAY ${state.day}. 수첩[I]에서 FSM 변화를 확인하세요.`);
  },
  onEndingContinue: () => {
    state.worldFlags.curtainCallDismissed = true;
    saveGameState(state);
    hud.showToast('엔딩 이후 관찰 모드로 호텔 탐색을 이어갑니다.');
  },
  onDevUnlockAllFloors: () => {
    state.expedition.b1DoorOpen = true;
    state.expedition.b1Switches = { sw1: true, sw2: true, sw3: true };
    state.expedition.b2Valves = { a: true, b: true };
    state.expedition.b3Unlocked = true;
    state.worldFlags.b2LiftAuthorized = true;
    ['backroom_b2', 'backroom_b3'].forEach((f) => {
      if (!state.unlockedFloors.includes(f)) state.unlockedFloors.push(f);
    });
    saveGameState(state);
    if (state.currentMap.startsWith('backroom_')) loadMap(state.currentMap, false);
    hud.showToast('[점검] 이번 탐사의 B1 보안문 및 배전반 3개 가동 완료!');
  }
});

player.canLook = () => gameStarted && !modals.isOpen() && !isTransitioning;
player.canMove = () => gameStarted && !modals.isOpen() && !isTransitioning && !hud.dialogue.active;

function toggleFullscreen() {
  const el = document.documentElement;
  if (!document.fullscreenElement) {
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  } else if (document.exitFullscreen) {
    document.exitFullscreen().catch(() => {});
  }
}

// 저장 데이터 존재 시 이어하기 버튼 노출
if (loadGameState()) {
  btnLoad.classList.remove('hidden');
}

// =========================================================
// 2. 맵 로드 & 전환 오케스트레이션
// =========================================================
const mapCallbacks = {
  isGameplayActive: () => gameStarted && !modals.isOpen() && !isTransitioning && !hud.dialogue.active,
  showNarration: (lines, cb) => hud.showNarration(lines, cb),

  onOutdoorBoundaryLoop: () => {
    if (isTransitioning) return;
    isTransitioning = true;
    player.clearKeys();
    hud.fadeTransition(() => {
      player.setPose(0, 11.5, 0, 0);
      state.worldFlags.outdoor_loop_seen = true;
      saveGameState(state);
    }).then(() => {
      isTransitioning = false;
      hud.showNarration([
        '분명 똑바로 도로를 건너 나갔는데, 정신을 차리니 호텔 정문 앞 횡단보도로 되돌아와 있다.',
        '이 호텔로부터 일정 거리 이상 벗어날 수 없다는 사실이 몸소 와닿는다.'
      ]);
    });
  },

  onRestAtBed: () => {
    // 지하에 갔다 오기 전(DAWN)에는 시간이 지나가지 않음
    if (state.phase === PHASES.DAWN) {
      hud.showNarration([
        '아직 오늘의 지하 탐사를 다녀오지 않았다.',
        '호텔에서 대화나 의뢰 갈아끼우기는 얼마든지 해도 시간이 지나지 않는다. 엘리베이터를 타고 지하에 다녀온 뒤 쉬도록 하자.'
      ]);
      return;
    }
    hud.startSequence(
      [{ type: 'narration', text: '404호 침대에 누워 하루를 정리한다. 유나의 숨소리가 조용히 들린다.' }],
      [
        { label: '휴식하고 다음 날 새벽으로 진행', onSelect: () => sleepToNextDay() },
        { label: '아직 할 일이 남아 있다', onSelect: () => {} }
      ]
    );
  },

  onPickupQuestItem: (quest, item) => {
    audio.playPickup();
    addItemToInventory(state, quest.itemId);
    saveGameState(state);
    hud.showToast(`「${item.name}」 회수! (의뢰자나 다른 인물에게 전달할 수 있습니다)`);
    hud.showNarration([
      `지하에서 「${item.name}」을(를) 회수했다.`,
      `이 물건은 의뢰자(${NPC_DEFS[quest.issuerId].name})에게 건넬 수도, 다른 투숙객이나 404호 유나에게 넘길 수도 있다.`
    ]);
  },

  onInspectQuestSpot: (quest) => {
    audio.playPickup();
    saveGameState(state);
    hud.showToast(`스팟 조사 완료: ${quest.title}`);
    hud.showNarration([
      `「${quest.title}」 현장을 꼼꼼히 확인하고 수첩에 기록했다.`,
      `지상으로 돌아가 ${NPC_DEFS[quest.issuerId].name}(${NPC_DEFS[quest.issuerId].room})에게 보고하자.`
    ]);
  },

  onPickupKeyItem: (itemId) => {
    audio.playPickup();
    addItemToInventory(state, itemId);
    saveGameState(state);
    const item = ITEMS[itemId];
    hud.showToast(`핵심 열쇠 획득: ${item.name}`);
    hud.showNarration([`「${item.name}」을(를) 손에 넣었다. ${item.desc}`]);
  },

  onPickupSupply: (itemId) => {
    audio.playPickup();
    addItemToInventory(state, itemId);
    saveGameState(state);
    hud.updateStats(state, currentAreaName);
    const item = ITEMS[itemId];
    hud.showToast(`보급품 획득: ${item.name} ([Q] 단축키로 즉시 음용 가능)`);
  },

  onOpenStairs: (fromFloorId) => {
    enterSpiralStairs(fromFloorId || state.currentMap);
  },

  onExitSpiralStairs: (targetFloorId) => {
    handleStairsTravel(targetFloorId);
  },

  onUpdateAreaName: (name) => {
    currentAreaName = name;
    hud.updateStats(state, currentAreaName);
  },

  onKnockRoom: async (roomId, roomNumber) => {
    if (isTransitioning) return;
    audio.playKnock();
    hud.showToast(`${roomNumber}호 문을 노크했습니다...`);
    isTransitioning = true;
    player.clearKeys();
    await new Promise((r) => setTimeout(r, 380));
    await hud.fadeTransition(() => {
      state.currentMap = roomId;
      const meta = buildCurrentMapGeometry(roomId);
      currentAreaName = meta.areaName;
      player.setPose(meta.spawn.x, meta.spawn.z, meta.spawn.yaw || 0, 0);
      audio.setMode('hotel');
      hud.updateStats(state, currentAreaName);
    });
    isTransitioning = false;
  },

  onExitRoom: async (corridorMapId, returnPose) => {
    await loadMap(corridorMapId, true, returnPose);
  },

  onUseBackroomReturnElevator: () => {
    modals.openBackroomReturn(state);
  },

  onSlidingDoorOpen: () => {
    audio.playSlidingDoor();
    removeItemById(state, 'keycard_b1');
    saveGameState(state);
    hud.showToast('카드키 인증 완료 — 금속 보안문이 옆으로 열렸습니다.');
  },

  onFlipB1Breaker: (name, count) => {
    audio.playSwitchClunk();
    saveGameState(state);
    if (count >= 3) {
      audio.playSlidingDoor();
      hud.showToast(`${name} 가동! (3 / 3) 북쪽 방화벽(가벽 게이트)이 개방되었습니다.`);
    } else {
      hud.showToast(`${name} 가동! (방화벽 전원: ${count} / 3)`);
    }
  },

  onAuthorizeAndEnterB2: async () => {
    audio.playElevatorChime();
    removeItemById(state, 'b2_keycard');
    state.worldFlags.b2LiftAuthorized = true;
    if (!state.unlockedFloors.includes('backroom_b2')) state.unlockedFloors.push('backroom_b2');
    saveGameState(state);
    hud.showToast('B2 승강기 최초 인증 완료! 이제부터 방화벽 너머 B2 승강기가 영구 개방됩니다.');
    await loadMap('backroom_b2', true);
  },

  onEnterB2FromB1: async () => {
    audio.playElevatorChime();
    if (!state.unlockedFloors.includes('backroom_b2')) state.unlockedFloors.push('backroom_b2');
    saveGameState(state);
    hud.showToast('B1 전용 승강기를 통해 지하 B2(타일 배관 구역)로 내려갑니다.');
    await loadMap('backroom_b2', true);
  },

  onEnterB3FromB2: async () => {
    audio.playElevatorChime();
    removeItemById(state, 'breaker_fuse_b2');
    if (!state.unlockedFloors.includes('backroom_b3')) state.unlockedFloors.push('backroom_b3');
    saveGameState(state);
    hud.showToast('고압 퓨즈가 작동하며 지하 B3(심층 공허 회랑)로 하강합니다.');
    await loadMap('backroom_b3', true);
  },

  onUnlockFloor: (floorId, msg) => {
    audio.playElevatorChime();
    saveGameState(state);
    hud.showToast(`계층 해금: ${floorId.replace('backroom_', '').toUpperCase()}`);
    hud.showNarration([msg]);
  },

  onDevilProximity: (dist, dt) => {
    if (dist < 10.5) {
      const intensity = Math.max(0.15, 1 - dist / 10.5);
      audio.playHeartbeat(intensity);
      hud.setDangerLevel(intensity * 0.85);
      state.player.san = Math.max(5, state.player.san - dt * (3.6 * intensity));
      hud.updateStats(state, currentAreaName);
    } else {
      hud.setDangerLevel(state.player.san < 30 ? 0.3 : 0);
    }
  },

  onDevilContact: () => {
    state.player.hp = Math.max(10, state.player.hp - 18);
    state.player.san = Math.max(5, state.player.san - 16);
    hud.updateStats(state, currentAreaName);
    hud.setDangerLevel(0.92);
    hud.showToast('정체불명의 개체가 스쳐 지나갔다! 엘리베이터 안전 구역으로 도망치세요!');

    // 정신력·체력이 극도로 소진되면 비상 귀환 (플레이어 즉사 대신 강제 복귀)
    if (state.player.hp <= 15 || state.player.san <= 10) {
      hud.showNarration(
        ['극심한 공포와 탈진으로 의식이 흐려졌다… 정신을 차리니 어느새 404호 침대 위다.'],
        () => {
          state.phase = PHASES.EVENING;
          state.exploredToday = true;
          state.player.hp = Math.max(35, state.player.hp);
          state.player.san = Math.max(35, state.player.san);
          loadMap('room_404', true);
        }
      );
    }
  },

  onDeepSanityDrain: (amount) => {
    state.player.san = Math.max(10, state.player.san - amount);
    hud.updateStats(state, currentAreaName);
    if (state.player.san < 35) hud.setDangerLevel(0.32);
  }
};

function buildCurrentMapGeometry(mapId, extraOpts = {}) {
  builder.clear();
  hud.setDangerLevel(0);
  const args = { builder, ctx, state, callbacks: mapCallbacks };

  if (mapId.startsWith('room_')) {
    return buildGuestRoomMap({ ...args, roomId: mapId });
  }
  switch (mapId) {
    case 'lobby': return buildOutdoorAndLobbyMap(args);
    case 'hotel_3f':
    case 'hotel_4f':
    case 'hotel_5f':
    case 'hotel_7f':
      return buildHotelCorridorMap({ ...args, mapId });
    case 'hotel_stairs':
      return buildSpiralStairsMap({ ...args, entryFloorId: extraOpts.entryFloorId || lastHotelFloorId });
    case 'backroom_b1': return buildBackroomB1Map(args);
    case 'backroom_b2': return buildBackroomB2Map(args);
    case 'backroom_b3': return buildBackroomB3Map(args);
    default:
      return buildGuestRoomMap({ ...args, roomId: 'room_404' });
  }
}

async function loadMap(mapId, withFade = true, customSpawn = null, extraOpts = {}) {
  const apply = () => {
    if (mapId === 'lobby' || mapId.startsWith('hotel_')) {
      if (mapId !== 'hotel_stairs') lastHotelFloorId = mapId;
    }
    state.currentMap = mapId;
    const meta = buildCurrentMapGeometry(mapId, extraOpts);
    currentAreaName = meta.areaName;
    const sp = customSpawn || meta.spawn;
    player.setPose(sp.x, sp.z, sp.yaw || 0, 0, sp.floorY || 0);
    audio.setMode(mapId.startsWith('backroom_') ? 'backroom' : 'hotel');
    hud.updateStats(state, currentAreaName);
  };

  if (withFade) {
    isTransitioning = true;
    player.clearKeys();
    await hud.fadeTransition(apply);
    isTransitioning = false;
  } else {
    apply();
  }
}

async function handleElevatorTravel(targetFloorId) {
  audio.playElevatorChime();
  const goingToBackroom = targetFloorId.startsWith('backroom_');
  const comingFromBackroom = state.currentMap.startsWith('backroom_');

  if (goingToBackroom && state.phase === PHASES.DAWN) {
    state.phase = PHASES.EXPLORE;
    // 매회 탐사 진입 시 B1 잠금·배전반·아이템 좌표 풀 리셋 & EXPLORE 동적 NPC 배치 (미아 B1 조우 등)
    resetExpedition(state);
    assignPhasePlacements(state, PHASES.EXPLORE);
    hud.showToast('오전 10:00 — 지하 B1 백룸 탐사를 시작합니다.');
  } else if (!goingToBackroom && comingFromBackroom && state.phase === PHASES.EXPLORE) {
    state.phase = PHASES.EVENING;
    state.exploredToday = true;
    assignPhasePlacements(state, PHASES.EVENING);
    hud.showToast('지상으로 귀환했습니다. 이제 [오후~저녁] 시간대입니다.');
  }

  saveGameState(state);
  await loadMap(targetFloorId, true);
}

async function enterSpiralStairs(fromFloorId) {
  if (isTransitioning) return;
  audio.playStairs();
  const entryFloorId = (fromFloorId === 'lobby' || /^hotel_[3457]f$/.test(fromFloorId))
    ? fromFloorId
    : lastHotelFloorId;
  lastHotelFloorId = entryFloorId;
  saveGameState(state);
  await loadMap('hotel_stairs', true, null, { entryFloorId });
}

async function handleStairsTravel(targetFloorId) {
  if (isTransitioning) return;
  audio.playStairs();
  const customSpawn = targetFloorId === 'lobby'
    ? { x: -5.4, z: -1.2, yaw: -Math.PI / 2 }
    : { x: 0.5, z: -11.2, yaw: Math.PI };
  saveGameState(state);
  await loadMap(targetFloorId, true, customSpawn);
}

function useAlmondWaterQuick() {
  if (!gameStarted || modals.isOpen() || isTransitioning || hud.dialogue.active) return;
  const entry = state.inventory.find((it) => it.itemId === 'almond_can')
    || state.inventory.find((it) => ITEMS[it.itemId]?.type === ITEM_TYPES.SUPPLY);

  if (!entry) {
    audio.playEmptyClick();
    hud.showToast('보유 중인 아몬드 워터가 없습니다. (지하 백룸에서 확보 가능)');
    return;
  }

  removeInventoryUid(state, entry.uid);
  const item = ITEMS[entry.itemId];
  const healHp = item?.healHp || 24;
  const healSan = item?.healSan || 28;
  state.player.hp = Math.min(state.player.maxHp, state.player.hp + healHp);
  state.player.san = Math.min(state.player.maxSan, state.player.san + healSan);
  audio.playDrink();
  saveGameState(state);
  hud.updateStats(state, currentAreaName);

  const remain = state.inventory.filter((it) => it.itemId === 'almond_can').length;
  hud.showToast(`${item ? item.name : '아몬드 워터'}을(를) 마셨다! (HP +${healHp}, SAN +${healSan} · 남은 수량 ${remain}개)`);
}

async function sleepToNextDay() {
  const prevDeaths = Object.values(state.fsm.npcs).filter((n) => n.state === FSM_STATES.DEAD || n.state === FSM_STATES.VANISHED).length;
  advanceToNextDay(state);
  saveGameState(state);

  await loadMap('room_404', true);
  if (state.worldFlags?.activeCurtainCall && !state.worldFlags.curtainCallDismissed) {
    modals.openCurtainCall(state.worldFlags.activeCurtainCall, state);
    return;
  }

  const newDeaths = Object.values(state.fsm.npcs).filter((n) => n.state === FSM_STATES.DEAD || n.state === FSM_STATES.VANISHED).length;

  const lines = [`DAY ${state.day} — 새벽 공기가 404호 창문 틈으로 스며든다.`];
  if (newDeaths > prevDeaths) {
    lines.push('호텔 복도가 유난히 조용하다… 누군가가 간밤에 사라진 것 같다. (수첩 [I] 확인)');
  } else if (state.day === 30) {
    lines.push('어느덧 이 호텔에 머문 지 30일째다. 투숙객들 사이에 쌓여온 균열이 슬슬 겉으로 드러나기 시작한다.');
  }
  hud.showNarration(lines);
}

// =========================================================
// 3. NPC 대화 & 의뢰 수주 / 물품 분기 전달 로직
// =========================================================
function openNpcDialogue(npcId) {
  const def = NPC_DEFS[npcId];
  const rec = state.fsm.npcs[npcId];
  if (!def || !rec || rec.state === FSM_STATES.DEAD) return;

  // 상호작용 지연 제거: 즉시 대화를 열고, 시선만 비차단으로 부드럽게 보정
  const ent = billboards.entities.get(npcId);
  if (ent) {
    player.nudgeLookAt(ent.group.position.x, ent.height * 0.76, ent.group.position.z);
  }

  const lines = def.dialogues[rec.state] || def.dialogues.CALM;
  const ctxDial = getContextualDialogue(npcId, state);
  const greeting = ctxDial ? ctxDial.greeting : lines[(state.day + rec.helpedCount) % lines.length];
  const speaker = `${def.name} (${def.room} · ${FSM_STATE_LABELS[rec.state]})`;
  const profile = getBehaviorProfile(npcId);

  const choices = [];

  // 0-A. B2 카드키 보유자 + 선언적 양도 조건(N107->N114->N118: 신뢰 상한 + 연속 의뢰 완수 등) 충족 시 양도
  const rule = getCharacterFsmRule(npcId);
  if (canTransferB2Cardkey(state, npcId)) {
    choices.push({
      label: `${def.name}에게 지하 승강기 카드키를 건네받는다`,
      onSelect: () => {
        state.worldFlags.b2KeycardGiven = true;
        rec.vulnerabilityDisclosed = true;
        addItemToInventory(state, 'b2_keycard');
        audio.playPickup();
        saveGameState(state);
        hud.updateStats(state, currentAreaName);
        hud.showToast('「B2 승강기 인증 카드키」를 양도받았습니다!');
        hud.startSequence([
          {
            type: 'bubble',
            entityId: npcId,
            speaker,
            text: `당신이라면 맡겨도 괜찮을 것 같아요. B1 방화벽 너머 승강기에서 쓸 수 있는 카드키예요. …그리고 제 「${(rule.vulnerability || profile.vulnerability).label}」만은 절대 남에게 훼손당하고 싶지 않아요.`
          }
        ]);
      }
    });
  }

  // 0-B. 타락 상태 미아의 이중 태도: 타 NPC에겐 적대적이지만 유저·유나에게는 보급품 제공
  if (
    npcId === 'guest_303'
    && isCorruptedState(rec.state)
    && rec.suppliedPlayerDay !== state.day
  ) {
    choices.push({
      label: '미아가 조용히 내미는 보급품을 받는다',
      onSelect: () => {
        rec.suppliedPlayerDay = state.day;
        addItemToInventory(state, 'almond_can');
        audio.playPickup();
        saveGameState(state);
        hud.updateStats(state, currentAreaName);
        hud.showToast('미아에게서 「아몬드 워터 캔」을 받았습니다.');
        hud.startSequence([
          {
            type: 'bubble',
            entityId: npcId,
            speaker,
            text: '다른 사람들은 못 믿겠어도, 당신과 유나 씨만큼은 괜찮아요. 이거 챙겨 두세요… 지하에서 버텨야 하니까요.'
          }
        ]);
      }
    });
  }

  // 1. 수주 가능한 의뢰가 있는 경우 (최대 1개 보유 — 목적/앙심 비노출 모호화!)
  const offer = state.dailyOffers[npcId];
  const currentQuest = getActiveQuest(state);
  if (offer) {
    const overwriteHint = currentQuest ? ' [기존 의뢰 덮어쓰기]' : '';
    choices.push({
      label: `의뢰 듣기: 「${offer.title}」${overwriteHint}`,
      onSelect: () => {
        const acceptLabel = currentQuest
          ? `의뢰를 수락한다 (${NPC_DEFS[currentQuest.issuerId].name}의 「${currentQuest.title}」 덮어쓰기)`
          : '의뢰를 수락한다';
        hud.startSequence(
          [{ type: 'bubble', entityId: npcId, speaker, text: offer.offerLine }],
          [
            {
              label: acceptLabel,
              onSelect: () => {
                const res = acceptQuestFromNpc(state, npcId);
                saveGameState(state);
                if (res && res.replaced) {
                  hud.showToast(`의뢰 교체: 「${res.replaced.title}」 → 「${offer.title}」`);
                } else {
                  hud.showToast(`의뢰 수주: ${offer.title}`);
                }
                hud.startSequence([
                  { type: 'bubble', entityId: npcId, speaker, text: '고마워요. 지하에 내려가면 꼭 부탁할게요.' }
                ]);
              }
            },
            {
              label: '지금은 보류한다',
              onSelect: () => {
                hud.startSequence([
                  { type: 'bubble', entityId: npcId, speaker, text: '알겠어요. 마음이 바뀌면 다시 말을 걸어 주세요.' }
                ]);
              }
            }
          ]
        );
      }
    });
  }

  // 2. 완료 가능한 스팟 조사 보고
  const readyInspect = state.activeQuests.find(
    (q) => q.issuerId === npcId && q.status === 'active' && q.kind === 'inspect' && q.inspected
  );
  if (readyInspect) {
    choices.push({
      label: `조사 결과 보고하기: 「${readyInspect.title}」`,
      onSelect: () => {
        const res = applyInspectReport(state.fsm, { activeQuest: readyInspect, day: state.day });
        state.activeQuests = state.activeQuests.filter((q) => q.uid !== readyInspect.uid);
        state.completedQuests.push(readyInspect);
        saveGameState(state);
        hud.showToast(res.summary);
        hud.startSequence([
          { type: 'bubble', entityId: npcId, speaker, text: '직접 확인해 주셨군요… 고맙습니다. 큰 도움이 됐어요.' },
          { type: 'narration', text: res.summary }
        ]);
      }
    });
  }

  // 3. 소지 중인 지하 회수품(RELIC) 건네기 — 누구에게나 자유 전달!
  const relics = state.inventory.filter((it) => ITEMS[it.itemId]?.type === ITEM_TYPES.RELIC);
  if (relics.length > 0) {
    choices.push({
      label: `지하에서 가져온 물품 건네기 (${relics.length}개 보유)`,
      onSelect: () => openItemGiveChoices(npcId, speaker, relics)
    });
  }

  // 4. 일상 대화
  choices.push({
    label: '조금 더 이야기를 나눈다',
    onSelect: () => {
      if (!rec.talkedToday) {
        rec.talkedToday = true;
        adjustParam(rec, 'trust', 1);
        evaluateNpcState(state.fsm, npcId, state.day);
        saveGameState(state);
      }
      const altLine = ctxDial
        ? ctxDial.followup
        : lines[(state.day + rec.helpedCount + 1) % lines.length];
      hud.startSequence([{ type: 'bubble', entityId: npcId, speaker, text: altLine }]);
    }
  });

  choices.push({ label: '대화를 마친다', onSelect: () => {} });

  hud.startSequence([{ type: 'bubble', entityId: npcId, speaker, text: greeting }], choices);
}

function openItemGiveChoices(recipientId, speaker, relics) {
  const choices = relics.map((invEntry) => {
    const item = ITEMS[invEntry.itemId];
    const matchingQuest = state.activeQuests.find((q) => q.status === 'active' && q.itemId === invEntry.itemId);

    let note = '';
    let warn = false;
    if (matchingQuest) {
      if (matchingQuest.issuerId === recipientId) {
        note = ' [의뢰 완수]';
      } else {
        note = ` [${NPC_DEFS[matchingQuest.issuerId].name}의 의뢰품을 대신 전달!]`;
        warn = true;
      }
    } else if (recipientId === 'heroine') {
      note = item.category.includes('corrupt') ? ' [기묘한 향기]' : ' [회복 도움]';
    }

    return {
      label: `「${item.name}」 건네기${note}`,
      warn,
      onSelect: () => {
        removeInventoryUid(state, invEntry.uid);
        const res = applyItemDelivery(state.fsm, {
          itemId: invEntry.itemId,
          recipientId,
          activeQuest: matchingQuest || null,
          day: state.day
        });
        if (matchingQuest) {
          state.activeQuests = state.activeQuests.filter((q) => q.uid !== matchingQuest.uid);
          state.completedQuests.push(matchingQuest);
        }
        if (res.materialRewardItemId) {
          addItemToInventory(state, res.materialRewardItemId);
          audio.playPickup();
          hud.updateStats(state, currentAreaName);
        }
        saveGameState(state);
        hud.showToast(res.summary);

        const reaction = res.materialRewardItemId
          ? '이건 잘 받을게요. …마음이 편해지진 않지만, 대신 이 아몬드 워터라도 챙겨 가세요.'
          : recipientId === 'heroine'
            ? (item.category.includes('corrupt') ? '어쩐지… 머리가 아득해지면서 기분이 묘해져.' : '고마워… 덕분에 한결 숨쉬기 편해진 것 같아.')
            : (warn ? '어라, 이건 다른 사람 부탁이 아니었나요? …후후, 저한테 주신다면 감사히 받죠.' : '정확히 찾아오셨네요. 고맙습니다.');

        hud.startSequence([
          { type: 'bubble', entityId: recipientId, speaker, text: reaction },
          { type: 'narration', text: res.summary }
        ]);
      }
    };
  });

  choices.push({ label: '건네지 않고 돌아간다', onSelect: () => {} });
  hud.startSequence(
    [{ type: 'narration', text: `${NPC_DEFS[recipientId].name}에게 건넬 물품을 선택하세요.` }],
    choices
  );
}

// =========================================================
// 4. 입력 이벤트 & 상호작용 실행
// =========================================================
function executeInteraction() {
  if (!activeInteraction || hud.dialogue.active || modals.isOpen() || isTransitioning) return;

  if (activeInteraction.type === 'elevator') {
    modals.openElevator(state);
  } else if (activeInteraction.type === 'npc') {
    openNpcDialogue(activeInteraction.npcId);
  } else if (activeInteraction.onInteract) {
    activeInteraction.onInteract(activeInteraction);
  }
}

document.getElementById('interact-prompt').addEventListener('click', (e) => {
  e.currentTarget.blur();
  e.stopPropagation();
  executeInteraction();
});

document.getElementById('hud-esc-btn').addEventListener('click', (e) => {
  e.currentTarget.blur();
  e.stopPropagation();
  if (!gameStarted) return;
  if (modals.activeModal === 'esc') modals.closeAll();
  else modals.openEsc(state, ctx.camera.position, audio.enabled, player.joystickEnabled, player.pointerLockMode);
});

document.getElementById('hud-journal-btn').addEventListener('click', (e) => {
  e.currentTarget.blur();
  e.stopPropagation();
  if (!gameStarted) return;
  if (modals.activeModal === 'journal') modals.closeAll();
  else modals.openJournal(state);
});

document.getElementById('hud-sprint-btn').addEventListener('click', (e) => {
  e.currentTarget.blur();
  e.stopPropagation();
  if (!gameStarted) return;
  player.toggleSprint();
});

document.getElementById('hud-almond-btn').addEventListener('click', (e) => {
  e.currentTarget.blur();
  e.stopPropagation();
  if (!gameStarted) return;
  useAlmondWaterQuick();
});

btnStart.addEventListener('click', (e) => {
  e.currentTarget.blur();
  startGame(false);
});

btnLoad.addEventListener('click', (e) => {
  e.currentTarget.blur();
  startGame(true);
});

function startGame(useSaved) {
  audio.init();
  if (useSaved) {
    const loaded = loadGameState();
    if (loaded) state = loaded;
  } else {
    state = createInitialGameState();
  }
  gameStarted = true;
  overlayEl.classList.add('hidden');
  loadMap(state.currentMap, false);

  if (!state.worldFlags.intro_seen) {
    state.worldFlags.intro_seen = true;
    saveGameState(state);
    hud.showNarration([
      '유나와 함께 놀러 온 호텔에서 기묘한 며칠이 시작되었다. 유나는 원인 모를 쇠약증으로 404호에서 쉬고 있다.',
      '엘리베이터를 타고 1F 프론트나 3F·7F 투숙객들과 대화해 의뢰를 받고, 지하 백룸을 탐사해 보자. 원한다면 1F 정문으로 야외에 나가볼 수도 있다.'
    ]);
  }
}

// 시작 오버레이 키보드 포커스 관리
let overlayFocusIdx = 0;
function syncOverlayFocus() {
  const btns = [btnStart, btnLoad].filter((b) => b && !b.classList.contains('hidden'));
  if (btns.length === 0) return;
  overlayFocusIdx = ((overlayFocusIdx % btns.length) + btns.length) % btns.length;
  btns.forEach((b, i) => b.classList.toggle('kb-focus', i === overlayFocusIdx));
}
syncOverlayFocus();

window.addEventListener('keydown', (e) => {
  // 시작 화면 키보드 조작 (WASD/HJKL/방향키 + Enter/Space/F)
  if (!gameStarted) {
    if (e.repeat) return;
    const btns = [btnStart, btnLoad].filter((b) => b && !b.classList.contains('hidden'));
    if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'KeyJ' || e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyK') {
      e.preventDefault();
      overlayFocusIdx = (overlayFocusIdx + 1) % Math.max(1, btns.length);
      syncOverlayFocus();
    } else if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyF') {
      e.preventDefault();
      if (btns[overlayFocusIdx]) btns[overlayFocusIdx].click();
    }
    return;
  }

  // 모달 열림 시: ModalManager에 키보드 제어 위임 (스크롤은 repeat 허용!)
  if (modals.isOpen()) {
    modals.handleKeyDown(e);
    return;
  }

  if (e.repeat) return;
  if (isTransitioning) return;

  // TAB 키는 전체화면(O)을 해제하지 않고 설정/메뉴 열기!
  if (e.code === 'Tab') {
    e.preventDefault();
    if (!hud.dialogue.active) {
      modals.openEsc(state, ctx.camera.position, audio.enabled, player.joystickEnabled, player.pointerLockMode);
    }
    return;
  }

  if (hud.dialogue.active) {
    if (hud.dialogue.mode === 'line') {
      if (e.code === 'KeyF' || e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        hud.advanceDialogue();
      }
    } else if (hud.dialogue.mode === 'choice') {
      if (e.code.startsWith('Digit')) {
        const idx = parseInt(e.code.replace('Digit', ''), 10) - 1;
        hud.selectChoice(idx);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS' || e.code === 'KeyJ') {
        e.preventDefault();
        hud.moveChoiceFocus(1);
      } else if (e.code === 'ArrowUp' || e.code === 'KeyW' || e.code === 'KeyK') {
        e.preventDefault();
        hud.moveChoiceFocus(-1);
      } else if (e.code === 'KeyF' || e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        hud.confirmFocusedChoice();
      }
    }
    return;
  }

  if (e.code === 'Escape') {
    modals.openEsc(state, ctx.camera.position, audio.enabled, player.joystickEnabled, player.pointerLockMode);
  } else if (e.code === 'KeyI') {
    modals.openJournal(state);
  } else if (e.code === 'KeyF') {
    executeInteraction();
  } else if (e.code === 'KeyQ') {
    useAlmondWaterQuick();
  } else if (e.code === 'KeyP') {
    const on = audio.toggle();
    hud.showToast(`사운드 ${on ? 'ON' : 'OFF'}`);
  } else if (e.code === 'KeyM') {
    const on = player.togglePointerLockMode();
    hud.showToast(`마우스 포인터 잠금 모드 ${on ? 'ON (캔버스 클릭 시 잠금)' : 'OFF (드래그/HJKL 사용)'}`);
  } else if (e.code === 'KeyO') {
    toggleFullscreen();
  }
});

// =========================================================
// 5. 메인 렌더 루프
// =========================================================
// 초기 배경 미리보기용으로 404호 로드 (시각 검증용 쿼리 ?verifyShot=... 지원)
const verifyShot = new URLSearchParams(window.location.search).get('verifyShot');
const VERIFY_SHOTS = {
  east_hall:         { map: 'backroom_b1', x: 16.0, z: 0.2,   yaw: -Math.PI / 2, pitch: -0.02 },
  south_window:      { map: 'backroom_b1', x: -7.5, z: 30.5,  yaw: Math.PI / 2,  pitch: -0.02 },
  north_corridor:    { map: 'backroom_b1', x: 0.0,  z: -6.5,  yaw: 0,            pitch: 0.06, openGate: true },
  props_corridor:    { map: 'backroom_b1', x: 4.8,  z: 3.6,   yaw: -Math.PI / 2, pitch: -0.08 },
  outdoor_buildings: { map: 'lobby',       x: 1.0,  z: 10.5,  yaw: Math.PI + 0.08, pitch: 0.34, phase: PHASES.EVENING },
  outdoor_hotel:     { map: 'lobby',       x: 0.0,  z: 24.0,  yaw: 0,              pitch: 0.34, phase: PHASES.EVENING },
  outdoor_road:      { map: 'lobby',       x: 5.5,  z: 10.2,  yaw: 1.05,           pitch: -0.14, phase: PHASES.EVENING },
  prop_lobby:        { map: 'lobby',       x: 1.6,  z: 4.1,   yaw: 0.42,           pitch: -0.06, phase: PHASES.EVENING },
  prop_room303:      { map: 'room_303',     x: 0.1,  z: 2.0,   yaw: 0.0,            pitch: -0.08, phase: PHASES.EVENING },
  prop_room404:      { map: 'room_404',     x: 1.2,  z: 1.9,   yaw: 0.35,           pitch: -0.06, phase: PHASES.EVENING },
  prop_vending:      { map: 'backroom_b1',  x: 7.4,  z: 4.15,  yaw: -Math.PI / 2,   pitch: -0.10, phase: PHASES.EXPLORE },
  stairs_up:         { map: 'hotel_stairs', x: 2.35, z: 1.55,  yaw: 0.58,           pitch: 0.52,  floorY: 0.0,  phase: PHASES.EVENING },
  stairs_landing:    { map: 'hotel_stairs', x: 1.55, z: 2.05,  yaw: -0.92,          pitch: 0.04,  floorY: 8.0,  phase: PHASES.EVENING, entryFloorId: 'hotel_4f' },
  room404_window:    { map: 'room_404',     x: 0.75, z: -0.65, yaw: 0.0,            pitch: 0.02,  phase: PHASES.EVENING },
  room701_boxes:     { map: 'room_701',     x: -1.1, z: 2.3,   yaw: -0.52,          pitch: -0.06, phase: PHASES.EVENING },
  room402_guest:     { map: 'room_402',     x: -0.8, z: 2.1,   yaw: -0.35,          pitch: -0.04, phase: PHASES.EVENING },
  room504_guest:     { map: 'room_504',     x: 0.85, z: 2.1,   yaw: 0.35,           pitch: -0.04, phase: PHASES.EVENING },
  b1_floor_fix:      { map: 'backroom_b1',  x: 7.4,  z: 16.4,  yaw: 1.18,           pitch: -0.30, phase: PHASES.EXPLORE },
  task05_room302_duo:   { map: 'room_302',    x: 0.0,  z: 2.35,  yaw: 0.0,            pitch: -0.04, phase: PHASES.DAWN, setup: 'duo302' },
  task05_room303_empty: { map: 'room_303',    x: -0.1, z: 1.85,  yaw: -0.25,          pitch: -0.18, phase: PHASES.DAWN, setup: 'empty303' },
  task05_b1_mia:        { map: 'backroom_b1', x: 1.0,  z: 34.4,  yaw: 0.0,            pitch: -0.04, phase: PHASES.EXPLORE, setup: 'b1mia' },
  task08_curtain_call:  { map: 'room_303',    x: 0.1,  z: 2.0,   yaw: 0.0,            pitch: -0.06, phase: PHASES.EVENING, setup: 'curtainCall' },
  task08_journal_fsm:   { map: 'room_404',    x: 1.2,  z: 1.9,   yaw: 0.35,           pitch: -0.06, phase: PHASES.EVENING, setup: 'journalFsm' }
};

if (verifyShot && VERIFY_SHOTS[verifyShot]) {
  const vs = VERIFY_SHOTS[verifyShot];
  state.phase = vs.phase || PHASES.EXPLORE;
  if (vs.openGate) {
    state.expedition.b1Switches = { sw1: true, sw2: true, sw3: true };
    state.expedition.b1DoorOpen = true;
  }
  if (vs.setup === 'duo302') {
    state.npcLocations.guest_302 = { mapId: 'room_302', slotId: 'owner', activity: '객실 대기', targetId: null };
    state.npcLocations.guest_303 = { mapId: 'room_302', slotId: 'visitor', activity: '레이에게 화해 방문', targetId: 'guest_302' };
  } else if (vs.setup === 'empty303') {
    state.npcLocations.guest_303 = { mapId: 'room_302', slotId: 'visitor', activity: '302호 방문 중', targetId: 'guest_302' };
    state.fsm.npcs.guest_303.sabotagedCount = 1;
  } else if (vs.setup === 'b1mia') {
    state.npcLocations.guest_303 = { mapId: 'backroom_b1', slotId: 'b1_mia_1', activity: 'B1 지도 측량 중', targetId: null };
  } else if (vs.setup === 'curtainCall') {
    state.day = 34;
    state.fsm.npcs.guest_303.state = FSM_STATES.CORRUPTED;
    state.fsm.npcs.guest_303.goalProgress = 100;
    state.fsm.npcs.guest_303.params.trust = 88;
    state.worldFlags.activeCurtainCall = {
      endingId: 'MIA_FORCED_CURTAIN_CALL',
      npcId: 'guest_303',
      title: '강제 커튼콜 — 미아 엔딩',
      summary: '뒤틀린 집착으로 완성된 호텔 지도가 건물 전체의 통로를 덮어쓰기 시작했다. 미아는 당신과 유나를 데리고 영원히 끝나지 않는 노란 복도 속으로 막을 내린다.',
      day: 34
    };
  } else if (vs.setup === 'journalFsm') {
    state.day = 26;
    const mia = state.fsm.npcs.guest_303;
    mia.state = FSM_STATES.CORRUPTED;
    mia.params.corruption = 68;
    mia.params.stability = 31;
    mia.params.trust = 84;
    mia.goalProgress = 64;
    mia.cumGoalDrop = 6;
    mia.consecutiveQuestSuccess = 2;
    mia.pendingLethalWindows = [{ actorId: 'guest_303', targetId: 'guest_302', remainingTurns: 2, resolved: false, startedDay: 25 }];
    const ray = state.fsm.npcs.guest_302;
    ray.state = FSM_STATES.TENSE;
    ray.params.stability = 34;
    ray.goalProgress = 42;
    ray.cumGoalGain = 14;
    ray.consecutiveQuestSuccess = 1;
    ray.knownTastes = ['guest_303'];
    state.fsm.history.unshift('D26 · [치명 시도] 미아이(가) 레이에게 치명적 위해를 가했다.');
    state.fsm.history.unshift('D25 · [누적 충격] 레이의 생전 회상 진행 누적 변동(20)이 임계에 도달했다.');
  }
  gameStarted = true;
  overlayEl.classList.add('hidden');
  loadMap(vs.map, false, { x: vs.x, z: vs.z, yaw: vs.yaw, floorY: vs.floorY || 0 }, { entryFloorId: vs.entryFloorId || 'lobby' });
  if (vs.setup === 'curtainCall') {
    modals.openCurtainCall(state.worldFlags.activeCurtainCall, state);
  } else if (vs.setup === 'journalFsm') {
    modals.openJournal(state, 'fsm');
    modals.journalContent.scrollTop = 430;
  }
  player.pitch = vs.pitch || 0;
  ctx.camera.rotation.x = player.pitch;
  // 라이트 풀 즉시 동기화 + 1프레임 동기 렌더 후 헤드리스 캡처용 이미지 투영 (비동기 스프라이트 로딩 완료 시 재투영)
  const renderVerifySnap = (imgEl) => {
    builder.update(0.1, 0.016);
    billboards.update(ctx.camera, 0.016, ctx.ambientLight, builder.pointLights);
    ctx.renderer.render(ctx.scene, ctx.camera);
    try {
      imgEl.src = ctx.renderer.domElement.toDataURL('image/png');
    } catch {
      // ignore
    }
  };
  const snap = document.createElement('img');
  snap.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;z-index:1;pointer-events:none;';
  document.body.appendChild(snap);
  // 객실/백룸 NPC 스프라이트 <img> 프리로드 (Firefox --screenshot이 window.load 시점까지 PNG 디코딩을 기다린 뒤 캡처!)
  for (const [eid, ent] of billboards.entities.entries()) {
    const spUrl = NPC_DEFS[eid]?.sprite;
    if (spUrl) {
      const preload = document.createElement('img');
      preload.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0.01;pointer-events:none;';
      preload.onload = () => {
        if (ent.mat && ent.mat.map) {
          ent.mat.map.image = preload;
          ent.mat.map.needsUpdate = true;
        }
        renderVerifySnap(snap);
      };
      preload.src = spUrl;
      document.body.appendChild(preload);
    }
  }
  window.addEventListener('load', () => renderVerifySnap(snap));
  renderVerifySnap(snap);
} else {
  loadMap('room_404', false);
}

const clock = new THREE.Clock();

function scanNearestInteraction() {
  if (!gameStarted || hud.dialogue.active || modals.isOpen() || isTransitioning) {
    return null;
  }
  const px = ctx.camera.position.x;
  const py = ctx.camera.position.y - EYE_HEIGHT;
  const pz = ctx.camera.position.z;
  let best = null;
  let bestScore = Infinity;

  for (let i = 0; i < builder.interactables.length; i++) {
    const inter = builder.interactables[i];
    if (!inter.active) continue;
    if (inter.y !== undefined && Math.abs(py - inter.y) > 1.55) continue;
    const d = Math.hypot(px - inter.x, pz - inter.z);
    if (d <= (inter.radius || 2.1)) {
      const score = (inter.priority || 2) * 10 + d;
      if (score < bestScore) {
        bestScore = score;
        best = inter;
      }
    }
  }
  return best;
}

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const elapsed = clock.getElapsedTime();

  player.update(dt, builder.colliders, billboards.entities, builder.getFloorHeightAt, builder.customCollide);
  builder.update(elapsed, dt);
  billboards.update(ctx.camera, dt, ctx.ambientLight, builder.pointLights);

  activeInteraction = scanNearestInteraction();
  hud.setPrompt(activeInteraction ? activeInteraction.label : null);

  ctx.renderer.render(ctx.scene, ctx.camera);
}

animate();
