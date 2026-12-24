// 전역 게임 상태 관리 (일차, 3단계 시간대, HP/SAN, 인벤토리, 단일 의뢰, 매회 리셋되는 백룸 탐사 상태, 세이브/로드)

import { NPC_DEFS, INITIAL_AFFINITY } from '../data/npcs.js';
import { ITEMS, ITEM_TYPES } from '../data/items.js';
import { generateQuestForNpc } from '../data/quests.js';
import {
  createInitialFsmData,
  findGrudgeTarget,
  applyDailyTick,
  FSM_STATES
} from './fsmEngine.js';
import {
  createInitialNpcLocations,
  ensureNpcLocations,
  assignPhasePlacements
} from './npcPlacement.js';
import {
  resolveNightBehaviorTick,
  handleHolderDeathCardkey,
  isCorruptedState
} from './behaviorEngine.js';

export const PHASES = {
  DAWN: 'dawn',         // 새벽~아침 (06:00~09:50, 지하 탐사 전)
  EXPLORE: 'explore',   // 지하 탐사 (10:00~)
  EVENING: 'evening'    // 오후~저녁 (귀환 후~취침 전)
};

export const PHASE_LABELS = {
  dawn: '새벽 ~ 아침 (08:30)',
  explore: '지하 탐사 (10:00)',
  evening: '오후 ~ 저녁 (18:20)'
};

const SAVE_KEY = 'backroom_quests_save_v004';

export function createFreshExpedition() {
  return {
    seed: Math.floor(Math.random() * 1e9),
    b1DoorOpen: false,
    b1Switches: { sw1: false, sw2: false, sw3: false },
    b2Valves: { a: false, b: false },
    b3Unlocked: false,
    spawnCache: {}
  };
}

export function createInitialGameState(options = {}) {
  const keycardCandidates = Object.keys(NPC_DEFS).filter((id) => NPC_DEFS[id].canIssueQuest);
  const chosenHolder = options.b2KeycardHolder !== undefined
    ? options.b2KeycardHolder
    : keycardCandidates[Math.floor(Math.random() * keycardCandidates.length)];

  const state = {
    day: 1,
    phase: PHASES.DAWN,
    exploredToday: false,
    currentMap: 'room_404', // 1일차 404호(유나의 방)에서 시작
    player: {
      hp: 100,
      maxHp: 100,
      san: 100,
      maxSan: 100
    },
    inventory: [], // [{ uid, itemId, obtainedDay }]
    unlockedFloors: ['backroom_b1'], // 의뢰 생성용 발견 계층 기록 (실제 B2 진입은 배전함 3개 + B2 카드키 최초 1회 인증)
    expedition: createFreshExpedition(),
    worldFlags: {
      outdoor_loop_seen: false,
      intro_seen: false,
      b2KeycardHolder: chosenHolder, // 새 회차마다 랜덤 NPC 1명 보유 (양도 전 사망 시 영구 소멸)
      b2KeycardGiven: false,
      b2KeycardLost: false,
      b2LiftAuthorized: false,       // B2 승강기 최초 1회 인증 완료 시 영구 개방
      activeCurtainCall: null,       // 강제 커튼콜 엔딩 (N90, N98) 발동 시 표시용
      pendingPlayerRewards: [],
      completedGoals: {}
    },
    fsm: createInitialFsmData(),
    npcLocations: createInitialNpcLocations(),
    dailyOffers: {},   // { [npcId]: questObj }
    activeQuests: [],  // 항상 최대 1개 유지
    completedQuests: [],
    collectedSpotsToday: [],
    eventLog: []
  };

  assignPhasePlacements(state, PHASES.DAWN);
  refreshDailyOffers(state);
  return state;
}

// 매 탐사마다 잠금·장치·랜덤 스폰 좌표 리셋 & 일회성 열쇠 정리 (NPC 양도 영구 카드키는 유지!)
export function resetExpedition(state) {
  state.expedition = createFreshExpedition();
  state.inventory = state.inventory.filter((it) => {
    const def = ITEMS[it.itemId];
    return !(def?.type === ITEM_TYPES.KEY && !def.persistent);
  });
}

// 탐사 단위 랜덤 좌표 인덱스 생성 및 캐싱 (같은 탐사 내에서는 일관 유지, 새 탐사마다 랜덤 재배치)
export function getExpeditionSpawnIndex(state, key, poolLength) {
  if (!state.expedition) state.expedition = createFreshExpedition();
  if (!state.expedition.spawnCache) state.expedition.spawnCache = {};
  if (poolLength <= 1) return 0;
  if (state.expedition.spawnCache[key] === undefined) {
    state.expedition.spawnCache[key] = Math.floor(Math.random() * poolLength);
  }
  return state.expedition.spawnCache[key] % poolLength;
}

export function refreshDailyOffers(state) {
  const unlockedSet = new Set(state.unlockedFloors);
  state.dailyOffers = {};

  for (const npcId of Object.keys(NPC_DEFS)) {
    const def = NPC_DEFS[npcId];
    const rec = state.fsm.npcs[npcId];
    if (!def.canIssueQuest || !rec || rec.state === FSM_STATES.DEAD || rec.state === FSM_STATES.VANISHED) continue;

    const alreadyActive = state.activeQuests.some((q) => q.issuerId === npcId && q.status === 'active');
    if (alreadyActive) continue;

    const grudgeTarget = findGrudgeTarget(state.fsm, npcId);
    // 최고 양수 호감 생존 동료 탐색 (보드 N42: 레이 정상 상태 선물 의뢰 지원)
    let highestPositivePeerId = null;
    let highestScore = 0;
    const affRow = state.fsm.affinity[npcId] || {};
    for (const [otherId, sc] of Object.entries(affRow)) {
      if (otherId === npcId || otherId === 'heroine') continue;
      const other = state.fsm.npcs[otherId];
      if (!other || other.state === FSM_STATES.DEAD || other.state === FSM_STATES.VANISHED) continue;
      if (sc > highestScore) {
        highestScore = sc;
        highestPositivePeerId = otherId;
      }
    }

    // 세라(1F): 타락 상태인 투숙객(미아 우선)이 있으면 선물 전달 의뢰 생성 가능
    let questOpts = {
      pendingRetaliationQuest: rec.pendingRetaliationQuest || null,
      knownTastes: rec.knownTastes || [],
      highestPositivePeerId
    };
    if (npcId === 'staff_front' && !isCorruptedState(rec.state)) {
      const targetCorrupt = ['guest_303', 'guest_302'].find((gid) => {
        const g = state.fsm.npcs[gid];
        return g && g.state !== FSM_STATES.DEAD && g.state !== FSM_STATES.VANISHED && isCorruptedState(g.state);
      });
      if (targetCorrupt) {
        questOpts.giftTargetId = targetCorrupt;
        questOpts.giftTargetName = `${NPC_DEFS[targetCorrupt].name}(${NPC_DEFS[targetCorrupt].room})`;
      }
    }
    state.dailyOffers[npcId] = generateQuestForNpc(
      npcId,
      rec.state,
      unlockedSet,
      grudgeTarget,
      state.day,
      rec.helpedCount + rec.betrayedCount,
      questOpts
    );
  }
}

export function addItemToInventory(state, itemId) {
  if (!ITEMS[itemId]) return null;
  const entry = {
    uid: `${itemId}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    itemId,
    obtainedDay: state.day
  };
  state.inventory.push(entry);
  return entry;
}

export function removeInventoryUid(state, uid) {
  const idx = state.inventory.findIndex((x) => x.uid === uid);
  if (idx >= 0) {
    return state.inventory.splice(idx, 1)[0];
  }
  return null;
}

export function removeItemById(state, itemId) {
  const idx = state.inventory.findIndex((x) => x.itemId === itemId);
  if (idx >= 0) return state.inventory.splice(idx, 1)[0];
  return null;
}

export function hasItem(state, itemId) {
  return state.inventory.some((x) => x.itemId === itemId);
}

export function getActiveQuest(state) {
  return state.activeQuests.find((q) => q.status === 'active') || null;
}

export function acceptQuestFromNpc(state, npcId) {
  const offer = state.dailyOffers[npcId];
  if (!offer) return null;

  // 항상 최대 1명의 의뢰만 유지 — 기존 의뢰가 있으면 덮어쓰고 기존 의뢰자 제안 목록에 복원
  const prevQuest = getActiveQuest(state);
  if (prevQuest && prevQuest.issuerId !== npcId) {
    prevQuest.status = 'available';
    const prevRec = state.fsm.npcs[prevQuest.issuerId];
    if (prevRec && prevRec.state !== FSM_STATES.DEAD) {
      state.dailyOffers[prevQuest.issuerId] = prevQuest;
    }
  }

  offer.status = 'active';
  offer.acceptedDay = state.day;
  state.activeQuests = [offer];
  delete state.dailyOffers[npcId];
  if (state.fsm.npcs[npcId]?.pendingRetaliationQuest && offer.questType === state.fsm.npcs[npcId].pendingRetaliationQuest.questType) {
    state.fsm.npcs[npcId].pendingRetaliationQuest = null;
  }
  return { accepted: offer, replaced: prevQuest || null };
}

export function advanceToNextDay(state, options = {}) {
  const nextDay = state.day + 1;

  const expired = [];
  state.activeQuests = state.activeQuests.filter((q) => {
    if (q.status !== 'active') return false;
    if (nextDay - q.acceptedDay >= 5) {
      q.status = 'expired';
      expired.push(q);
      return false;
    }
    return true;
  });

  // 1) 밤 일괄 정산: 2계층 자율 행동 & 플레이어 전달 물품 대리 실행 (Deferred Event Bus)
  resolveNightBehaviorTick(state, { rng: options.rng || Math.random });

  // 2) 기존 점수제 일일 드리프트 및 임계 연속일수 평가
  const aliveBeforeTick = new Set(
    Object.values(state.fsm.npcs).filter((n) => n.state !== FSM_STATES.DEAD).map((n) => n.id)
  );
  applyDailyTick(state.fsm, {
    nextDay,
    unlockedB2: state.unlockedFloors.includes('backroom_b2'),
    unlockedB3: state.unlockedFloors.includes('backroom_b3'),
    expiredQuests: expired
  });
  for (const id of aliveBeforeTick) {
    if (state.fsm.npcs[id]?.state === FSM_STATES.DEAD) {
      handleHolderDeathCardkey(state, id);
    }
  }

  state.day = nextDay;
  state.phase = PHASES.DAWN;
  state.exploredToday = false;
  state.collectedSpotsToday = [];
  resetExpedition(state);

  state.player.hp = Math.min(state.player.maxHp, state.player.hp + 35);
  state.player.san = Math.min(state.player.maxSan, state.player.san + 30);

  // 3) 새 아침 페이즈 스탠딩 배치 및 일일 의뢰 갱신
  assignPhasePlacements(state, PHASES.DAWN, options.rng || Math.random);
  refreshDailyOffers(state);
}

export function saveGameState(state) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadGameState() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.fsm || !parsed.player) return null;
    if (!parsed.expedition) parsed.expedition = createFreshExpedition();
    if (!parsed.worldFlags) parsed.worldFlags = {};
    if (parsed.worldFlags.b2KeycardHolder === undefined && !parsed.worldFlags.b2KeycardLost && !parsed.worldFlags.b2KeycardGiven) {
      const cands = Object.keys(NPC_DEFS).filter((id) => NPC_DEFS[id].canIssueQuest && parsed.fsm?.npcs?.[id]?.state !== FSM_STATES.DEAD);
      parsed.worldFlags.b2KeycardHolder = cands.length > 0 ? cands[0] : null;
    }
    if (!parsed.worldFlags.completedGoals) parsed.worldFlags.completedGoals = {};
    if (parsed.worldFlags.activeCurtainCall === undefined) parsed.worldFlags.activeCurtainCall = null;
    if (!Array.isArray(parsed.worldFlags.pendingPlayerRewards)) parsed.worldFlags.pendingPlayerRewards = [];
    if (!Array.isArray(parsed.eventLog)) parsed.eventLog = [];

    // 신규 NPC & Task 05~08 행동 배선 필드 구버전 세이브 안전 마이그레이션
    if (parsed.fsm && parsed.fsm.npcs) {
      let migrated = false;
      for (const id of Object.keys(NPC_DEFS)) {
        if (!parsed.fsm.npcs[id]) {
          const def = NPC_DEFS[id];
          parsed.fsm.npcs[id] = {
            id,
            state: FSM_STATES.CALM,
            params: { ...def.initialParams },
            talkedToday: false,
            helpedCount: 0,
            betrayedCount: 0,
            consecutiveQuestSuccess: 0,
            goalProgress: 0,
            cumGoalDrop: 0,
            cumGoalGain: 0,
            goalResetCount: 0,
            goalOutcome: null,
            killCount: 0,
            knownTastes: [],
            knownVulnerabilities: [],
            pendingDeliveries: [],
            pendingLethalWindows: [],
            pendingRetaliationQuest: null,
            permanentImmunities: { corruption: false, trustLocked: false, conditionalStability: false, anchorPeerId: null },
            sabotagedCount: 0,
            lastAutonomousDay: -99,
            lastLethalDay: -99,
            suppliedPlayerDay: -99,
            vulnerabilityDisclosed: false,
            nextPlacement: null,
            deathCause: null,
            deathDay: null,
            mutatedDay: null
          };
          migrated = true;
        } else {
          const r = parsed.fsm.npcs[id];
          if (r.consecutiveQuestSuccess === undefined) r.consecutiveQuestSuccess = 0;
          if (r.goalProgress === undefined) r.goalProgress = 0;
          if (r.cumGoalDrop === undefined) r.cumGoalDrop = 0;
          if (r.cumGoalGain === undefined) r.cumGoalGain = 0;
          if (r.goalResetCount === undefined) r.goalResetCount = 0;
          if (r.goalOutcome === undefined) r.goalOutcome = null;
          if (r.killCount === undefined) r.killCount = 0;
          if (!Array.isArray(r.knownTastes)) r.knownTastes = Array.isArray(r.knownVulnerabilities) ? [...r.knownVulnerabilities] : [];
          if (!Array.isArray(r.knownVulnerabilities)) r.knownVulnerabilities = [];
          if (!Array.isArray(r.pendingDeliveries)) r.pendingDeliveries = [];
          if (!Array.isArray(r.pendingLethalWindows)) r.pendingLethalWindows = [];
          if (r.pendingRetaliationQuest === undefined) r.pendingRetaliationQuest = null;
          if (!r.permanentImmunities) r.permanentImmunities = { corruption: false, trustLocked: false, conditionalStability: false, anchorPeerId: null };
          if (r.sabotagedCount === undefined) r.sabotagedCount = 0;
          if (r.lastAutonomousDay === undefined) r.lastAutonomousDay = -99;
          if (r.lastLethalDay === undefined) r.lastLethalDay = -99;
          if (r.suppliedPlayerDay === undefined) r.suppliedPlayerDay = -99;
        }
        if (!parsed.fsm.affinity[id]) {
          parsed.fsm.affinity[id] = { ...(INITIAL_AFFINITY[id] || {}) };
        } else {
          for (const [otherId, score] of Object.entries(INITIAL_AFFINITY[id] || {})) {
            if (parsed.fsm.affinity[id][otherId] === undefined) {
              parsed.fsm.affinity[id][otherId] = score;
            }
          }
        }
      }
      if (migrated) refreshDailyOffers(parsed);
    }
    ensureNpcLocations(parsed);
    if (Array.isArray(parsed.activeQuests) && parsed.activeQuests.length > 1) {
      const activeOnly = parsed.activeQuests.filter((q) => q.status === 'active');
      parsed.activeQuests = activeOnly.length > 0 ? [activeOnly[activeOnly.length - 1]] : [];
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearSavedGame() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // ignore
  }
}
