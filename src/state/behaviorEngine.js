// 데이터 주도 2계층 NPC 자율 행동 엔진 (Task 08: src/data/fsmRules.js 범용 인터프리터)
// - 캐릭터별 if 하드코딩 없이 선언적 규칙(상태·이벤트·범위 난수·누적 감시·x턴 사망 카운트·특성·결말)을 해석한다.

import { NPC_DEFS } from '../data/npcs.js';
import { ITEMS } from '../data/items.js';
import {
  FSM_THRESHOLDS,
  FSM_EVENTS,
  QUEST_TYPES,
  getCharacterFsmRule
} from '../data/fsmRules.js';
import {
  FSM_STATES,
  adjustParam,
  adjustAffinity,
  evaluateNpcState,
  triggerNpcDeath
} from './fsmEngine.js';
import { NPC_HOME_MAP } from './npcPlacement.js';

export function isCorruptedState(st) {
  return st === FSM_STATES.OBSESSED || st === FSM_STATES.CORRUPTED || st === FSM_STATES.MUTATED;
}

export function isActiveLiving(rec) {
  return Boolean(rec && rec.state !== FSM_STATES.DEAD && rec.state !== FSM_STATES.VANISHED);
}

// 결정론적/시드 재현 가능한 정수 범위 난수 롤
export function rollRange(min, max, rng = Math.random) {
  if (min === max) return min;
  const lo = Math.min(min, max);
  const hi = Math.max(min, max);
  return lo + Math.floor(rng() * (hi - lo + 1));
}

export const EVENT_PRIORITY = {
  SURVIVAL_AND_WINDOWS: 1, // P1. 사망·자살·x턴 사망 카운트(N36)·영구 면역 조건 점검
  GOAL_AND_ENDINGS: 2,     // P2. 개인 목표 100% / 호감 상한(N97) 결말 평가
  QUEST_EXECUTION: 3,      // P3. 의뢰 완수·좌절 효과 및 전달 물품 밤 대리 실행
  AUTONOMOUS_SOCIAL: 4     // P4. 자율 사회 행동([배려]/[지성]/[민감]/취향 캐내기/방해/안부)
};

function pushEventLog(state, text) {
  const entry = `D${state.day} · ${text}`;
  if (!Array.isArray(state.eventLog)) state.eventLog = [];
  state.eventLog.unshift(entry);
  if (state.eventLog.length > 60) state.eventLog.pop();
  if (state.fsm && Array.isArray(state.fsm.history)) {
    state.fsm.history.unshift(entry);
    if (state.fsm.history.length > 60) state.fsm.history.pop();
  }
}

// 보유자가 사망/실종했을 때 B2 카드키 영구 소멸 처리 (게임오버 강제 없음 — B1 파밍 지속 허용)
export function handleHolderDeathCardkey(state, deadNpcId) {
  if (!state.worldFlags) return;
  if (state.worldFlags.b2KeycardHolder === deadNpcId && !state.worldFlags.b2KeycardGiven && !state.worldFlags.b2LiftAuthorized) {
    state.worldFlags.b2KeycardHolder = null;
    state.worldFlags.b2KeycardLost = true;
    pushEventLog(state, `${NPC_DEFS[deadNpcId]?.name || deadNpcId}의 이탈과 함께 B2 승강기 카드키의 행방이 사라졌다. (B1 자원으로 버틸 수는 있다)`);
  }
}

// B2 카드키 양도 조건 범용 평가 (보드 N107 -> N114 -> N118: 신뢰 상한 + 연속 의뢰 완수 3회 등)
export function canTransferB2Cardkey(state, npcId) {
  const rec = state?.fsm?.npcs?.[npcId];
  if (!isActiveLiving(rec)) return false;
  if (state.worldFlags?.b2KeycardHolder !== npcId) return false;
  if (state.worldFlags.b2KeycardGiven || state.worldFlags.b2LiftAuthorized) return false;
  const ck = getCharacterFsmRule(npcId).cardkeyRule || { minTrust: 70, minConsecutiveQuests: 0 };
  const trustOk = (rec.params.trust || 0) >= (ck.minTrust ?? 70);
  const streakOk = (rec.consecutiveQuestSuccess || 0) >= (ck.minConsecutiveQuests ?? 0);
  return trustOk && streakOk;
}

// 누적 감시자(watchers: 미아 N75 지도 누적 10 하락 / 레이 N11 회상 누적 20 증가) 체크
function checkCumulativeWatchers(state, npcId, goalDelta, rng) {
  const rec = state.fsm.npcs[npcId];
  const rule = getCharacterFsmRule(npcId);
  if (!isActiveLiving(rec) || !Array.isArray(rule.watchers) || rule.watchers.length === 0) return;

  if (goalDelta < 0) rec.cumGoalDrop = (rec.cumGoalDrop || 0) + Math.abs(goalDelta);
  if (goalDelta > 0) rec.cumGoalGain = (rec.cumGoalGain || 0) + goalDelta;

  for (const w of rule.watchers) {
    if (w.states && !w.states.includes(rec.state)) continue;
    const field = w.metric === 'goalDrop' ? 'cumGoalDrop' : 'cumGoalGain';
    while ((rec[field] || 0) >= w.step) {
      rec[field] -= w.step;
      pushEventLog(state, `[누적 충격] ${NPC_DEFS[npcId].name}의 ${rule.goal?.label || '목표'} 누적 변동(${w.step})이 임계에 도달했다.`);
      applyEffectAtoms(state, { npcId, effects: w.effects, rng, skipWatcherCheck: true });
    }
  }
}

// 동료 위기 사건(DEAD / VANISHED / CORRUPTED)을 생존 중인 다른 NPC들에게 브로드캐스트 (레이 N78->N77 등)
function broadcastPeerCrisis(state, peerId, kind, rng) {
  for (const otherId of Object.keys(state.fsm.npcs)) {
    if (otherId === peerId || otherId === 'heroine') continue;
    const other = state.fsm.npcs[otherId];
    if (!isActiveLiving(other)) continue;
    const rule = getCharacterFsmRule(otherId);
    if (!rule.enabledV2) continue;
    dispatchFsmEvent(state, { npcId: otherId, eventId: FSM_EVENTS.WITNESSED_PEER_CRISIS, actorId: peerId, crisisKind: kind, rng });
  }
}

// =========================================================
// 범용 EffectAtom 인터프리터 (보라 노드 델타 + 특수 연산 실행)
// =========================================================
export function applyEffectAtoms(state, { npcId, actorId = null, targetId = null, effects = [], rng = Math.random, skipWatcherCheck = false, depth = 0 }) {
  if (depth > 4 || !Array.isArray(effects) || effects.length === 0) return;
  const fsm = state.fsm;
  const rec = fsm.npcs[npcId];
  if (!rec) return;
  const rule = getCharacterFsmRule(npcId);
  const wasCorrupted = isCorruptedState(rec.state);

  for (const ef of effects) {
    if (ef.stat) {
      const val = rollRange(ef.min, ef.max, rng);
      if (ef.stat === 'goalProgress') {
        const before = rec.goalProgress || 0;
        const next = Math.max(0, Math.min(100, before + val));
        rec.goalProgress = Number(next.toFixed(2));
        if (!skipWatcherCheck && val !== 0) {
          checkCumulativeWatchers(state, npcId, val, rng);
        }
      } else {
        adjustParam(rec, ef.stat, val);
      }
      continue;
    }

    if (ef.affinity) {
      const val = rollRange(ef.min, ef.max, rng);
      if (ef.affinity === 'withActor' && actorId && actorId !== npcId) {
        adjustAffinity(fsm, npcId, actorId, val);
      } else if (ef.affinity === 'withTarget' && targetId && targetId !== npcId) {
        adjustAffinity(fsm, npcId, targetId, val);
      } else if (ef.affinity === 'aoeAll') {
        for (const otherId of Object.keys(fsm.npcs)) {
          if (otherId === npcId) continue;
          adjustAffinity(fsm, npcId, otherId, val);
          adjustAffinity(fsm, otherId, npcId, val);
        }
      }
      continue;
    }

    if (ef.op) {
      const peerId = targetId || actorId;
      switch (ef.op) {
        case 'unlockTasteOf': {
          if (peerId && peerId !== npcId) {
            if (!Array.isArray(rec.knownTastes)) rec.knownTastes = [];
            if (!Array.isArray(rec.knownVulnerabilities)) rec.knownVulnerabilities = [];
            if (!rec.knownTastes.includes(peerId)) rec.knownTastes.push(peerId);
            if (!rec.knownVulnerabilities.includes(peerId)) rec.knownVulnerabilities.push(peerId);
            pushEventLog(state, `${NPC_DEFS[npcId].name}이(가) ${NPC_DEFS[peerId]?.name || peerId}의 취향과 약점을 파악했다.`);
            // 대상이 [민감] 특성 보유 시 반발(N40 -> N30)
            dispatchFsmEvent(state, { npcId: peerId, eventId: FSM_EVENTS.DETECTED_TASTE_PROBE, actorId: npcId, rng, depth: depth + 1 });
          }
          break;
        }
        case 'triggerHighAffinitySocial': {
          // 보드 N32 -> N6 -> N2 (대호감 교류 연쇄: 본인 + 상대 양측 모두 핸들러 평가!)
          if (peerId && peerId !== npcId && isActiveLiving(fsm.npcs[peerId])) {
            pushEventLog(state, `[대호감 교류] ${NPC_DEFS[npcId].name}이(가) 취향을 저격해 ${NPC_DEFS[peerId].name}과(와) 깊은 유대를 나눴다.`);
            dispatchFsmEvent(state, { npcId, eventId: FSM_EVENTS.RECEIVED_HIGH_AFFINITY_SOCIAL, actorId: peerId, rng, depth: depth + 1 });
            dispatchFsmEvent(state, { npcId: peerId, eventId: FSM_EVENTS.RECEIVED_HIGH_AFFINITY_SOCIAL, actorId: npcId, rng, depth: depth + 1 });
          }
          break;
        }
        case 'grantSupplyToPlayer': {
          if (!state.worldFlags.pendingPlayerRewards) state.worldFlags.pendingPlayerRewards = [];
          state.worldFlags.pendingPlayerRewards.push({ itemId: ef.itemId || 'almond_can', fromId: npcId, day: state.day });
          break;
        }
        case 'transferCardkey': {
          if (state.worldFlags.b2KeycardHolder === npcId) {
            state.worldFlags.b2KeycardGiven = true;
          }
          break;
        }
        case 'enqueueLethalWindow': {
          // 보드 N36: 치명적 피해 시도 후 x턴 내 사망 카운트 등록!
          const victimId = targetId || findLowestAffinityPeer(fsm, npcId);
          if (victimId && isActiveLiving(fsm.npcs[victimId])) {
            if (!Array.isArray(rec.pendingLethalWindows)) rec.pendingLethalWindows = [];
            const already = rec.pendingLethalWindows.some((w) => !w.resolved && w.targetId === victimId);
            if (!already) {
              rec.pendingLethalWindows.push({
                actorId: npcId,
                targetId: victimId,
                remainingTurns: ef.turns || FSM_THRESHOLDS.lethalWindowTurns,
                resolved: false,
                startedDay: state.day
              });
              // 치명 시도 직격: 피해자 생존력 대폭 타격 (생존력이 낮으면 즉시 사망 → N35, 버티면 x턴 감시!)
              const victim = fsm.npcs[victimId];
              adjustParam(victim, 'vitality', -45);
              adjustParam(victim, 'grudgeLoad', 20);
              adjustParam(victim, 'stability', -15);
              adjustAffinity(fsm, victimId, npcId, -30);
              rec.lastLethalDay = state.day;
              pushEventLog(state, `[치명 시도] ${NPC_DEFS[npcId].name}이(가) ${NPC_DEFS[victimId].name}에게 치명적 위해를 가했다.`);
              if (victim.params.vitality <= 0) {
                victim.deathCause = 'killed';
                triggerNpcDeath(fsm, victimId, state.day, `${NPC_DEFS[victimId].name}(${NPC_DEFS[victimId].room})이(가) 밤사이 습격을 받아 객실에서 사라졌다.`);
                handleHolderDeathCardkey(state, victimId);
                broadcastPeerCrisis(state, victimId, 'DEAD', rng);
              }
            }
          }
          break;
        }
        case 'triggerRetaliationQuest': {
          // 보드 N22 -> N14: 추억/도면 파괴 가해자의 취향을 이미 알면 즉각 치명 보복 의뢰 예약!
          if (actorId && actorId !== npcId) {
            rec.pendingRetaliationQuest = { questType: ef.questType || QUEST_TYPES.LETHAL_TARGET, targetId: actorId };
            pushEventLog(state, `${NPC_DEFS[npcId].name}이(가) ${NPC_DEFS[actorId].name}에 대한 치명적 보복을 결심했다.`);
          }
          break;
        }
        case 'healHeroineLarge': {
          // 보드 N85: 유나 건강 대폭 회복
          const heroine = fsm.npcs.heroine;
          if (heroine && heroine.state !== FSM_STATES.DEAD) {
            adjustParam(heroine, 'vitality', ef.amount || 45);
            adjustParam(heroine, 'stability', 15);
            pushEventLog(state, `[기적] ${NPC_DEFS[npcId].name}의 마지막 배려로 404호 유나의 쇠약이 크게 호전되었다!`);
          }
          break;
        }
        case 'resetToInitialStats': {
          // 보드 N38: 불신 (초기 스탯으로 리셋)
          const def = NPC_DEFS[npcId];
          rec.params = { ...def.initialParams };
          rec.goalProgress = 0;
          rec.cumGoalDrop = 0;
          rec.cumGoalGain = 0;
          rec.consecutiveQuestSuccess = 0;
          rec.goalResetCount = (rec.goalResetCount || 0) + 1;
          rec.state = FSM_STATES.CALM;
          rec.goalOutcome = 'RESET_DISTRUST';
          pushEventLog(state, `[불신 리셋] ${def.name}이(가) 모든 것을 의심하며 기억과 관계를 초기 상태로 되돌려 버렸다.`);
          break;
        }
        case 'grantPermanentImmunity': {
          // 보드 N116: 타락 영구 면역 / 신뢰 고정 / 타 NPC 조건 유지 시 안정도 하락 면역 / 잔류
          const anchor = findMaxAffinityLivingPeer(fsm, npcId, 100);
          rec.state = FSM_STATES.IMMUNE_STAY;
          rec.goalOutcome = 'IMMUNE_STAY';
          rec.permanentImmunities = {
            corruption: true,
            trustLocked: true,
            conditionalStability: Boolean(anchor),
            anchorPeerId: anchor || null
          };
          pushEventLog(state, `[영구 잔류] ${NPC_DEFS[npcId].name}이(가) 완전한 신뢰 속에 타락 영구 면역을 얻고 호텔에 남기로 했다.`);
          break;
        }
        case 'vanish': {
          // 보드 N85, N3: 개별 실종
          rec.state = FSM_STATES.VANISHED;
          rec.goalOutcome = 'VANISHED';
          handleHolderDeathCardkey(state, npcId);
          pushEventLog(state, `[실종] ${NPC_DEFS[npcId].name}(${NPC_DEFS[npcId].room})이(가) 목표를 끝낸 뒤 호텔에서 자취를 감췄다.`);
          broadcastPeerCrisis(state, npcId, 'VANISHED', rng);
          break;
        }
        case 'triggerSuicide': {
          // 보드 N25 -> N16: 자살 루트
          rec.deathCause = 'suicide';
          rec.goalOutcome = 'SUICIDE';
          triggerNpcDeath(fsm, npcId, state.day, `${NPC_DEFS[npcId].name}(${NPC_DEFS[npcId].room})이(가) 타락에서 깨어난 직후 지난 살해의 죄책감을 견디지 못하고 스스로 자취를 감췄다.`);
          handleHolderDeathCardkey(state, npcId);
          pushEventLog(state, `[자살 루트] ${NPC_DEFS[npcId].name}이(가) 죄책감을 견디지 못하고 리타이어했다.`);
          broadcastPeerCrisis(state, npcId, 'DEAD', rng);
          break;
        }
        case 'returnToNormal': {
          // 보드 N34 -> N23: 정상 대기 복귀
          rec.state = FSM_STATES.CALM;
          pushEventLog(state, `${NPC_DEFS[npcId].name}이(가) 타락에서 벗어나 정상 대기 상태로 복귀했다.`);
          break;
        }
        case 'forcedCurtainCall': {
          // 보드 N90(미아엔딩), N98(레이엔딩): 강제 커튼콜!
          const endDef = (rule.endings || []).find((e) => e.id === ef.endingId);
          rec.goalOutcome = ef.endingId;
          state.worldFlags.activeCurtainCall = {
            endingId: ef.endingId,
            npcId,
            title: endDef?.title || `${NPC_DEFS[npcId].name} 엔딩`,
            summary: endDef?.summary || `${NPC_DEFS[npcId].name}의 집착이 호텔의 서사를 강제로 닫아 버렸다.`,
            day: state.day
          };
          pushEventLog(state, `[강제 커튼콜] ${state.worldFlags.activeCurtainCall.title} 발동!`);
          break;
        }
      }
    }
  }

  // 상태 재평가 + 타락 해제 시 PURIFIED_FROM_CORRUPTION(N25/N34) 자동 발신!
  const prevAfter = rec.state;
  evaluateNpcState(fsm, npcId, state.day);
  if (wasCorrupted && !isCorruptedState(rec.state) && isActiveLiving(rec) && prevAfter !== FSM_STATES.IMMUNE_STAY) {
    dispatchFsmEvent(state, { npcId, eventId: FSM_EVENTS.PURIFIED_FROM_CORRUPTION, actorId, rng, depth: depth + 1 });
  } else if (!wasCorrupted && isCorruptedState(rec.state)) {
    broadcastPeerCrisis(state, npcId, 'CORRUPTED', rng);
  }
}

// =========================================================
// 범용 이벤트 디스패처 (src/data/fsmRules.js 선언적 규칙 해석)
// =========================================================
export function dispatchFsmEvent(state, { npcId, eventId, actorId = null, targetId = null, questType = null, outcome = null, crisisKind = null, rng = Math.random, depth = 0 }) {
  if (depth > 4) return false;
  const rec = state.fsm.npcs[npcId];
  if (!rec) return false;
  const rule = getCharacterFsmRule(npcId);

  // 1) 의뢰 완수/좌절은 questEffects 테이블에서 조회
  if (eventId === FSM_EVENTS.QUEST_COMPLETED || eventId === FSM_EVENTS.QUEST_FAILED) {
    const qe = rule.questEffects?.[questType] || rule.questEffects?.[QUEST_TYPES.COMFORT];
    if (!qe) return false;
    const list = eventId === FSM_EVENTS.QUEST_COMPLETED ? qe.success : qe.fail;
    applyEffectAtoms(state, { npcId, actorId, targetId, effects: list, rng, depth: depth + 1 });
    return true;
  }

  // 2) 일반 이벤트는 eventHandlers[eventId]에서 현재 상태·조건과 일치하는 핸들러 실행
  const handlers = rule.eventHandlers?.[eventId];
  if (!Array.isArray(handlers) || handlers.length === 0) return false;

  let fired = false;
  for (const h of handlers) {
    if (h.states && !h.states.includes(rec.state)) continue;
    if (h.whenOutcome && h.whenOutcome !== outcome) continue;
    if (h.crisisKinds && !h.crisisKinds.includes(crisisKind)) continue;
    if (h.whenKillCountAtLeast !== undefined && (rec.killCount || 0) < h.whenKillCountAtLeast) continue;
    if (h.whenKillCountEquals !== undefined && (rec.killCount || 0) !== h.whenKillCountEquals) continue;

    if (h.effects) {
      applyEffectAtoms(state, { npcId, actorId, targetId, effects: h.effects, rng, depth: depth + 1 });
      fired = true;
    }
    if (h.whenKnowsActorTaste && actorId && Array.isArray(rec.knownTastes) && rec.knownTastes.includes(actorId)) {
      applyEffectAtoms(state, { npcId, actorId, targetId, effects: h.whenKnowsActorTaste, rng, depth: depth + 1 });
      fired = true;
    }
  }
  return fired;
}

// 호환 래퍼 (기존 테스트/외부 호출부 호환 유지)
export function applyNpcMediatedPurify(state, { actorId, targetId, reason = '교류', rng = Math.random }) {
  const beforeDead = state.fsm.npcs[targetId]?.state === FSM_STATES.DEAD;
  const wasCorrupt = isCorruptedState(state.fsm.npcs[targetId]?.state);
  dispatchFsmEvent(state, { npcId: targetId, eventId: FSM_EVENTS.RECEIVED_NPC_GIFT, actorId, rng });
  const after = state.fsm.npcs[targetId];
  return {
    purified: wasCorrupt && !isCorruptedState(after?.state),
    suicided: !beforeDead && after?.state === FSM_STATES.DEAD && after?.deathCause === 'suicide',
    reason
  };
}

// =========================================================
// 보조 탐색 함수 (타깃 선택 / 호감 상한·하한 체크)
// =========================================================
function findLowestAffinityPeer(fsm, actorId) {
  const row = fsm.affinity[actorId] || {};
  let bestId = null;
  let worst = 999;
  for (const otherId of Object.keys(fsm.npcs)) {
    if (otherId === actorId || otherId === 'heroine') continue;
    if (!isActiveLiving(fsm.npcs[otherId])) continue;
    const sc = row[otherId] ?? 0;
    if (sc < worst) {
      worst = sc;
      bestId = otherId;
    }
  }
  return bestId;
}

function findMaxAffinityLivingPeer(fsm, npcId, minScore = 100) {
  for (const otherId of Object.keys(fsm.npcs)) {
    if (otherId === npcId || otherId === 'heroine') continue;
    if (!isActiveLiving(fsm.npcs[otherId])) continue;
    const otherToMe = fsm.affinity[otherId]?.[npcId] ?? 0;
    if (otherToMe >= minScore) return otherId;
  }
  return null;
}

function hasPeerWithMyAffinityAtLeast(fsm, npcId, threshold) {
  const row = fsm.affinity[npcId] || {};
  for (const [otherId, sc] of Object.entries(row)) {
    if (otherId === npcId || otherId === 'heroine') continue;
    if (!isActiveLiving(fsm.npcs[otherId])) continue;
    if (sc >= threshold) return otherId;
  }
  return null;
}

// P1: x턴 내 사망 카운트 윈도우(N36) 카운트다운 및 N116 영구 면역 조건 유지 감시
function tickLethalWindowsAndImmunities(state, rng) {
  const fsm = state.fsm;
  for (const npcId of Object.keys(fsm.npcs)) {
    const rec = fsm.npcs[npcId];
    if (!rec) continue;

    // 1) x턴 내 사망 카운트 윈도우(N36 -> N35 사망 / N46 비사망)
    if (Array.isArray(rec.pendingLethalWindows) && rec.pendingLethalWindows.length > 0) {
      for (const win of rec.pendingLethalWindows) {
        if (win.resolved) continue;
        const victim = fsm.npcs[win.targetId];
        if (!victim || victim.state === FSM_STATES.DEAD) {
          win.resolved = true;
          rec.killCount = (rec.killCount || 0) + 1;
          dispatchFsmEvent(state, { npcId, eventId: FSM_EVENTS.LETHAL_WINDOW_RESOLVED, targetId: win.targetId, outcome: 'DEATH', rng });
        } else {
          win.remainingTurns -= 1;
          if (win.remainingTurns <= 0) {
            win.resolved = true;
            dispatchFsmEvent(state, { npcId, eventId: FSM_EVENTS.LETHAL_WINDOW_RESOLVED, targetId: win.targetId, outcome: 'SURVIVE', rng });
          }
        }
      }
      rec.pendingLethalWindows = rec.pendingLethalWindows.filter((w) => !w.resolved);
    }

    // 2) N116 영구 면역 잔류 조건 감시 (호감 100% 타 NPC 사망 시 안정도 면역 해제 → 실종/불신 전환 가능)
    if (rec.state === FSM_STATES.IMMUNE_STAY && rec.permanentImmunities?.anchorPeerId) {
      const anchorId = rec.permanentImmunities.anchorPeerId;
      const anchor = fsm.npcs[anchorId];
      const anchorAff = fsm.affinity[anchorId]?.[npcId] ?? 0;
      if (!isActiveLiving(anchor) || anchorAff < 100) {
        rec.permanentImmunities.conditionalStability = false;
        rec.permanentImmunities.anchorPeerId = null;
        adjustParam(rec, 'stability', -25);
        pushEventLog(state, `${NPC_DEFS[npcId].name}의 영구 잔류 조건이 흔들리며 안정도 면역이 해제되었다.`);
        if (rec.params.stability < FSM_THRESHOLDS.stabilityLow) {
          applyEffectAtoms(state, { npcId, effects: [{ op: 'vanish' }], rng });
        }
      }
    }
  }
}

// P2: 선언적 결말 조건 평가 (미아 4대 목표 결말 + 레이 집착/실종 결말)
export function checkAndResolveEndings(state, npcId, rng = Math.random) {
  const fsm = state.fsm;
  const rec = fsm.npcs[npcId];
  if (!isActiveLiving(rec)) return null;
  if (rec.state === FSM_STATES.IMMUNE_STAY) return null;
  const rule = getCharacterFsmRule(npcId);
  if (!Array.isArray(rule.endings) || rule.endings.length === 0) return null;

  const sorted = [...rule.endings].sort((a, b) => (a.priority || 99) - (b.priority || 99));
  for (const end of sorted) {
    const cond = end.condition || {};
    if (cond.goalAtLeast !== undefined && (rec.goalProgress || 0) < cond.goalAtLeast) continue;
    if (cond.minTrust !== undefined && (rec.params.trust || 0) < cond.minTrust) continue;
    if (cond.states && !cond.states.includes(rec.state)) continue;
    if (cond.requireMaxAffinityLivingPeer && !findMaxAffinityLivingPeer(fsm, npcId, 100)) continue;
    if (cond.minPeerAffinity !== undefined && !hasPeerWithMyAffinityAtLeast(fsm, npcId, cond.minPeerAffinity)) continue;

    applyEffectAtoms(state, { npcId, effects: end.effects, rng });
    if (!state.worldFlags.completedGoals) state.worldFlags.completedGoals = {};
    state.worldFlags.completedGoals[npcId] = { outcome: end.id, day: state.day, state: rec.state };
    return end.id;
  }
  return null;
}

// =========================================================
// 밤 일괄 정산 (Deferred Event Bus: P1 → P2 → P3 → P4)
// =========================================================
export function resolveNightBehaviorTick(state, { rng = Math.random } = {}) {
  const fsm = state.fsm;
  const activeActorIds = Object.keys(fsm.npcs).filter((id) => getCharacterFsmRule(id).enabledV2);
  const resolvedLog = [];

  for (const id of activeActorIds) {
    if (fsm.npcs[id]) fsm.npcs[id].nextPlacement = null;
  }

  // P1: x턴 사망 카운트 윈도우 & 영구 면역 조건 점검
  tickLethalWindowsAndImmunities(state, rng);

  // P2: 현재 이미 도달한 결말 평가
  for (const actorId of activeActorIds) {
    const endId = checkAndResolveEndings(state, actorId, rng);
    if (endId) resolvedLog.push({ priority: EVENT_PRIORITY.GOAL_AND_ENDINGS, type: 'ENDING', actorId, endId });
  }

  // P3: 의뢰 좌절(QUEST_FAILED) & 의뢰 완수(QUEST_COMPLETED + 대리 실행) 정산
  const attackedThisNight = new Set();
  for (const actorId of activeActorIds) {
    const rec = fsm.npcs[actorId];
    if (!isActiveLiving(rec)) continue;

    // 3-A) 의뢰 좌절 효과 적용
    if (Array.isArray(rec.pendingQuestFailures) && rec.pendingQuestFailures.length > 0) {
      const fails = rec.pendingQuestFailures.splice(0);
      for (const fl of fails) {
        dispatchFsmEvent(state, { npcId: actorId, eventId: FSM_EVENTS.QUEST_FAILED, questType: fl.questType, rng });
        resolvedLog.push({ priority: EVENT_PRIORITY.QUEST_EXECUTION, type: 'QUEST_FAILED', actorId, questType: fl.questType });
      }
    }

    // 3-B) 의뢰 완수 효과 + 전달 물품 대리 실행
    if (Array.isArray(rec.pendingDeliveries) && rec.pendingDeliveries.length > 0) {
      const deliveries = rec.pendingDeliveries.splice(0);
      for (const del of deliveries) {
        const item = ITEMS[del.itemId];
        const useTag = del.useTag || item?.useTag || 'safe';
        const targetId = del.giftTargetId || del.grudgeTargetId || findLowestAffinityPeer(fsm, actorId);

        // 보드 의뢰 완수 자체의 파라미터/목표 효과 실행!
        dispatchFsmEvent(state, { npcId: actorId, eventId: FSM_EVENTS.QUEST_COMPLETED, targetId, questType: del.questType || 'comfort', rng });

        // 대리 전달 대상 실행
        if (del.giftTargetId && isActiveLiving(fsm.npcs[del.giftTargetId])) {
          dispatchFsmEvent(state, { npcId: del.giftTargetId, eventId: FSM_EVENTS.RECEIVED_NPC_GIFT, actorId, rng });
          rec.nextPlacement = {
            mapId: NPC_HOME_MAP[del.giftTargetId] || 'lobby',
            slotId: 'visitor',
            activity: `${NPC_DEFS[del.giftTargetId].name}에게 선물 전달`,
            targetId: del.giftTargetId
          };
          resolvedLog.push({ priority: EVENT_PRIORITY.QUEST_EXECUTION, type: 'NPC_GIFT', actorId, targetId: del.giftTargetId });
        } else if (targetId && isActiveLiving(fsm.npcs[targetId])) {
          const qt = del.questType || '';
          const rule = getCharacterFsmRule(actorId);
          const intellectChance = rule.traits?.INTELLECT?.escalateChance || 0;
          const doCritical = qt === QUEST_TYPES.LETHAL_TARGET
            || (qt === QUEST_TYPES.HARM_TARGET && useTag === 'harmful')
            || (isCorruptedState(rec.state) && (useTag === 'harmful' || (useTag === 'dual' && intellectChance > 0 && rng() < intellectChance)));

          if (doCritical) {
            dispatchFsmEvent(state, { npcId: targetId, eventId: FSM_EVENTS.RECEIVED_CRITICAL_SABOTAGE, actorId, rng });
            fsm.npcs[targetId].sabotagedCount = (fsm.npcs[targetId].sabotagedCount || 0) + 1;
            attackedThisNight.add(targetId);
            resolvedLog.push({ priority: EVENT_PRIORITY.QUEST_EXECUTION, type: 'CRITICAL_SABOTAGE', actorId, targetId });
          } else if (qt === QUEST_TYPES.HARM_TARGET || (useTag === 'dual' && (fsm.affinity[actorId]?.[targetId] ?? 0) <= -20)) {
            dispatchFsmEvent(state, { npcId: targetId, eventId: FSM_EVENTS.RECEIVED_MINOR_DAMAGE, actorId, rng });
            fsm.npcs[targetId].sabotagedCount = (fsm.npcs[targetId].sabotagedCount || 0) + 1;
            attackedThisNight.add(targetId);
            resolvedLog.push({ priority: EVENT_PRIORITY.QUEST_EXECUTION, type: 'MINOR_DAMAGE', actorId, targetId });
          }
        }
      }
    }
  }

  // P4: 자율 사회 행동 (선언적 특성 traits 기반: [배려] / [지성] / 중립 안부 / 취향 캐내기)
  let autonomousCount = 0;
  const MAX_AUTONOMOUS_PER_NIGHT = 2;

  for (const actorId of activeActorIds) {
    if (autonomousCount >= MAX_AUTONOMOUS_PER_NIGHT) break;
    const rec = fsm.npcs[actorId];
    if (!isActiveLiving(rec)) continue;
    if (attackedThisNight.has(actorId)) continue;
    const rule = getCharacterFsmRule(actorId);

    // 4-A) [배려] 특성 (미아 N93 음수 호감 / N94 생존력 하한 대상 → N110 방문·교류, 3일 쿨타임)
    const care = rule.traits?.CARE;
    if (care && care.activeStates.includes(rec.state) && (state.day - (rec.lastAutonomousDay ?? -99)) >= 3) {
      const targetId = activeActorIds.find((otherId) => {
        if (otherId === actorId || attackedThisNight.has(otherId)) return false;
        const other = fsm.npcs[otherId];
        if (!isActiveLiving(other)) return false;
        const hostileToMe = (fsm.affinity[otherId]?.[actorId] ?? 0) < 0 || (fsm.affinity[actorId]?.[otherId] ?? 0) < 0;
        const lowVit = (other.params.vitality ?? 100) <= FSM_THRESHOLDS.vitalityLow;
        return hostileToMe || lowVit;
      });
      if (targetId) {
        applyEffectAtoms(state, { npcId: actorId, targetId, effects: care.selfEffects || [], rng });
        dispatchFsmEvent(state, { npcId: targetId, eventId: FSM_EVENTS.RECEIVED_NPC_GIFT, actorId, rng });
        adjustAffinity(fsm, actorId, targetId, 3);
        rec.lastAutonomousDay = state.day;
        rec.nextPlacement = {
          mapId: NPC_HOME_MAP[targetId] || 'room_302',
          slotId: 'visitor',
          activity: `${NPC_DEFS[targetId].name}에게 배려 방문`,
          targetId
        };
        autonomousCount += 1;
        pushEventLog(state, `[배려] ${NPC_DEFS[actorId].name}이(가) ${NPC_DEFS[targetId].name}을(를) 찾아가 조심스레 교류를 시도했다.`);
        resolvedLog.push({ priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL, type: 'CARE_SOCIAL', actorId, targetId });
        continue;
      }
    }

    // 4-B) [지성] 특성 (타락 시 최저 호감 개체 치명 시도 N52 — 하이브리드 극한 자율 조건 + 3일 쿨타임)
    const intel = rule.traits?.INTELLECT;
    if (intel && intel.activeStates.includes(rec.state) && (state.day - (rec.lastLethalDay ?? -99)) >= 3) {
      const victimId = findLowestAffinityPeer(fsm, actorId);
      const aff = victimId ? (fsm.affinity[actorId]?.[victimId] ?? 0) : 0;
      if (victimId && !attackedThisNight.has(victimId) && rec.params.corruption >= 80 && aff <= -60 && rng() < intel.escalateChance) {
        applyEffectAtoms(state, { npcId: actorId, targetId: victimId, effects: intel.effects, rng });
        attackedThisNight.add(victimId);
        rec.lastAutonomousDay = state.day;
        autonomousCount += 1;
        resolvedLog.push({ priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL, type: 'AUTONOMOUS_LETHAL', actorId, targetId: victimId });
        continue;
      }
    }

    // 4-C) 중립 보조(세라) — 타락한 투숙객에게 3일 쿨타임 안부 선물 교류
    if (rule.isNeutralHelper && !isCorruptedState(rec.state) && (state.day - (rec.lastAutonomousDay ?? -99)) >= 3) {
      const corruptGuest = activeActorIds.find((gid) => gid !== actorId && !attackedThisNight.has(gid) && isActiveLiving(fsm.npcs[gid]) && isCorruptedState(fsm.npcs[gid].state));
      if (corruptGuest) {
        dispatchFsmEvent(state, { npcId: corruptGuest, eventId: FSM_EVENTS.RECEIVED_NPC_GIFT, actorId, rng });
        rec.lastAutonomousDay = state.day;
        autonomousCount += 1;
        resolvedLog.push({ priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL, type: 'NEUTRAL_CHECKIN', actorId, targetId: corruptGuest });
        continue;
      }
    }

    // 4-D) 적대 상대 취향 캐내기 (N80 호감 하한 초과 시 2일 쿨타임)
    if (!rule.isNeutralHelper && (state.day - (rec.lastAutonomousDay ?? -99)) >= 2) {
      const hostileId = findLowestAffinityPeer(fsm, actorId);
      const aff = hostileId ? (fsm.affinity[actorId]?.[hostileId] ?? 0) : 0;
      if (hostileId && aff <= FSM_THRESHOLDS.affinityLow && !rec.knownTastes?.includes(hostileId)) {
        applyEffectAtoms(state, { npcId: actorId, targetId: hostileId, effects: [{ op: 'unlockTasteOf' }], rng });
        rec.lastAutonomousDay = state.day;
        rec.nextPlacement = {
          mapId: 'hotel_3f',
          slotId: 'corridor_a',
          activity: `${NPC_DEFS[hostileId].room} 동향 관찰`,
          targetId: hostileId
        };
        autonomousCount += 1;
        resolvedLog.push({ priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL, type: 'PROBE_TASTE', actorId, targetId: hostileId });
      }
    }
  }

  // P2 재평가: 오늘 밤의 P3/P4 결과로 새로 도달한 결말 즉시 반영
  for (const actorId of activeActorIds) {
    const endId = checkAndResolveEndings(state, actorId, rng);
    if (endId) resolvedLog.push({ priority: EVENT_PRIORITY.GOAL_AND_ENDINGS, type: 'ENDING', actorId, endId });
  }

  return resolvedLog;
}
