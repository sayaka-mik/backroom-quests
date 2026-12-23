// 2계층 NPC 자율 행동 엔진 (Macro FSM + Abstract Intent / Target Affordance + Deferred Event Bus)
// 확정 명세: docs/fsm_overhaul_rfc.md 9절 기준 (미아 303호 · 레이 302호 2인 수직 슬라이스 + 세라 중립 보조)

import { NPC_DEFS, getBehaviorProfile } from '../data/npcs.js';
import { ITEMS } from '../data/items.js';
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

// 우선순위 계층 (Interrupt Hierarchy)
export const EVENT_PRIORITY = {
  SURVIVAL_SELF: 1,       // P1. 사망·자살 판정
  GOAL_COMPLETE: 2,       // P2. 개인 목표 100% 개별 완결
  QUEST_EXECUTION: 3,     // P3. 플레이어가 전달한 물품 기반 대리 실행
  AUTONOMOUS_SOCIAL: 4    // P4. 자율 사회 행동 (화해 / 취향 캐내기 / 방해 / 극한 자율 피습)
};

function pushEventLog(state, text) {
  const entry = `D${state.day} · ${text}`;
  if (!Array.isArray(state.eventLog)) state.eventLog = [];
  state.eventLog.unshift(entry);
  if (state.eventLog.length > 50) state.eventLog.pop();
  if (state.fsm && Array.isArray(state.fsm.history)) {
    state.fsm.history.unshift(entry);
    if (state.fsm.history.length > 50) state.fsm.history.pop();
  }
}

// 보유자가 사망했을 때 B2 카드키 영구 소멸 처리 (게임오버 강제 없음 — B1 파밍 지속 허용)
export function handleHolderDeathCardkey(state, deadNpcId) {
  if (!state.worldFlags) return;
  if (state.worldFlags.b2KeycardHolder === deadNpcId && !state.worldFlags.b2KeycardGiven && !state.worldFlags.b2LiftAuthorized) {
    state.worldFlags.b2KeycardHolder = null;
    state.worldFlags.b2KeycardLost = true;
    pushEventLog(state, `${NPC_DEFS[deadNpcId]?.name || deadNpcId}의 사망과 함께 B2 승강기 카드키의 행방이 사라졌다. (B1 자원만으로 버틸 수는 있다)`);
  }
}

// 타 NPC의 긍정 교류/선물 의뢰를 통한 침식도 정화 (미아 STRICT_NPC_ONLY 해제 + 살해 이력 시 자살 분기!)
export function applyNpcMediatedPurify(state, { actorId, targetId, corruptionDrop = 16, stabilityGain = 6, reason = '교류' }) {
  const fsm = state.fsm;
  const target = fsm.npcs[targetId];
  if (!target || target.state === FSM_STATES.DEAD) return { purified: false, suicided: false };

  const profile = getBehaviorProfile(targetId);
  const wasCorrupted = isCorruptedState(target.state);

  adjustParam(target, 'corruption', -Math.abs(corruptionDrop));
  adjustParam(target, 'stability', stabilityGain);
  if (actorId && actorId !== targetId) {
    adjustAffinity(fsm, targetId, actorId, 8);
    adjustAffinity(fsm, actorId, targetId, 5);
  }

  evaluateNpcState(fsm, targetId, state.day);
  const nowNormal = !isCorruptedState(target.state) && target.state !== FSM_STATES.DEAD;

  if (wasCorrupted && nowNormal) {
    if (profile.postPurifyRule === 'SUICIDE_IF_KILL_COUNT' && (target.killCount || 0) >= 1) {
      // 확정 규칙 A3: 타락 후 타 NPC 개입으로 정화되었으나 이미 살해 이력이 있으면 죄책감으로 자살 리타이어
      target.deathCause = 'suicide';
      triggerNpcDeath(fsm, targetId, state.day, `${NPC_DEFS[targetId].name}(${NPC_DEFS[targetId].room})이(가) ${reason}을 통해 제정신을 되찾은 뒤, 지난 살해의 죄책감을 견디지 못하고 스스로 자취를 감췄다.`);
      handleHolderDeathCardkey(state, targetId);
      pushEventLog(state, `[자살 루트] ${NPC_DEFS[targetId].name}이(가) 타락에서 깨어난 직후 죄책감으로 리타이어했다.`);
      return { purified: true, suicided: true };
    }
    pushEventLog(state, `${NPC_DEFS[actorId]?.name || '타인'}의 ${reason} 덕분에 ${NPC_DEFS[targetId].name}이(가) 타락에서 벗어나 평온을 되찾았다.`);
    return { purified: true, suicided: false };
  }
  return { purified: false, suicided: false };
}

// 대상의 취약점(Target Affordance)을 해석해 방해(Sabotage) 사건 실행
function executeSabotage(state, actorId, targetId, viaLabel = '') {
  const fsm = state.fsm;
  const target = fsm.npcs[targetId];
  const actorDef = NPC_DEFS[actorId];
  const targetDef = NPC_DEFS[targetId];
  if (!target || target.state === FSM_STATES.DEAD) return false;

  const targetProfile = getBehaviorProfile(targetId);
  const vuln = targetProfile.vulnerability;

  adjustParam(target, 'stability', vuln.stabilityHit || -14);
  adjustParam(target, 'corruption', vuln.corruptionHit || 12);
  if (target.goalProgress > 0 && !target.goalOutcome) {
    target.goalProgress = Math.max(0, target.goalProgress + (vuln.goalHit || -10));
  }
  target.sabotagedCount = (target.sabotagedCount || 0) + 1;
  adjustAffinity(fsm, targetId, actorId, -16);
  evaluateNpcState(fsm, targetId, state.day);

  const suffix = viaLabel ? ` (${viaLabel})` : '';
  pushEventLog(state, `${vuln.sabotageLog}${suffix}`);
  return true;
}

// 치명적 악의적 행동(Lethal Action) 실행 — 대상 생존력 치명 타격 및 사망 시 killCount + 1
function executeLethalAction(state, actorId, targetId, viaLabel = '') {
  const fsm = state.fsm;
  const actor = fsm.npcs[actorId];
  const target = fsm.npcs[targetId];
  if (!actor || !target || actor.state === FSM_STATES.DEAD || target.state === FSM_STATES.DEAD) return false;

  const actorDef = NPC_DEFS[actorId];
  const targetDef = NPC_DEFS[targetId];

  // 치명적 습격: 생존력 대폭 하락 + 앙심 피해 누적
  adjustParam(target, 'vitality', -55);
  adjustParam(target, 'grudgeLoad', 24);
  adjustParam(target, 'stability', -20);
  adjustAffinity(fsm, targetId, actorId, -35);
  actor.lastLethalDay = state.day;

  if (target.params.vitality <= 0) {
    target.deathCause = 'killed';
    actor.killCount = (actor.killCount || 0) + 1;
    triggerNpcDeath(fsm, targetId, state.day, `${targetDef.name}(${targetDef.room})이(가) 밤사이 습격을 받아 객실에서 사라졌다.`);
    handleHolderDeathCardkey(state, targetId);
    pushEventLog(state, `[치명 사건] ${actorDef.name}의 적대 행동으로 ${targetDef.name}이(가) 사망했다. ${viaLabel ? `(${viaLabel})` : ''}`.trim());
  } else {
    evaluateNpcState(fsm, targetId, state.day);
    pushEventLog(state, `[피습] ${targetDef.name}(${targetDef.room})이(가) 밤사이 큰 습격을 받아 위독한 상태다. ${viaLabel ? `(${viaLabel})` : ''}`.trim());
  }
  return true;
}

// 개인 목표 100% 도달 시 4분면별 개별 결말 처리 (회차 종료 없이 플레이 지속!)
function executeGoalCompletion(state, npcId) {
  const rec = state.fsm.npcs[npcId];
  const def = NPC_DEFS[npcId];
  const profile = getBehaviorProfile(npcId);
  if (!rec || rec.state === FSM_STATES.DEAD || rec.goalOutcome || !profile.goal) return;

  const st = rec.state;
  let outcome = 'STAY_CALM';
  let desc = '';

  if (st === FSM_STATES.CALM) {
    outcome = 'STAY_CALM';
    desc = `${def.name}이(가) 「${profile.goal.label}」 100%를 달성하고 기억을 되찾았다. 평온하게 호텔에 남아 유나와 투숙객들을 돕기로 한다. (전원 안정도 +6)`;
    for (const other of Object.values(state.fsm.npcs)) {
      if (other.state !== FSM_STATES.DEAD) adjustParam(other, 'stability', 6);
    }
  } else if (st === FSM_STATES.TENSE) {
    outcome = 'VANISHED';
    desc = `${def.name}이(가) 「${profile.goal.label}」 100%를 달성한 뒤, 호텔의 진실을 직시하고 조용히 자취를 감췄다. (개별 소멸 결말)`;
  } else if (st === FSM_STATES.OBSESSED) {
    outcome = 'STAY_OBSESSED';
    desc = `${def.name}이(가) 「${profile.goal.label}」 100%에 도달했으나, 이곳의 안온함에 도취되어 영원히 머물기를 택했다. (타락·도취 결말)`;
  } else {
    // 확정 규칙 A3: 타락 상태에서 살해 이력이 있더라도 지도 100% 도달 시 자살 대신 '타락 결말' 직행
    outcome = 'CORRUPT_RAMPAGE';
    desc = `${def.name}이(가) 뒤틀린 채 「${profile.goal.label}」 100%를 완성했다. 냉혹한 집착이 호텔 공기를 잠식한다. (타락 결말 · 생존자 안정도 -8)`;
    for (const other of Object.values(state.fsm.npcs)) {
      if (other.id !== npcId && other.state !== FSM_STATES.DEAD) adjustParam(other, 'stability', -8);
    }
  }

  rec.goalOutcome = outcome;
  if (!state.worldFlags.completedGoals) state.worldFlags.completedGoals = {};
  state.worldFlags.completedGoals[npcId] = { outcome, day: state.day, state: st };
  pushEventLog(state, `[목표 달성 100%] ${desc}`);
}

// 대상 후보 선택 유틸 (프로토타입 활성 인물 우선, 사망자/유나 제외)
function findMostHostileTarget(fsm, actorId, candidateIds) {
  const row = fsm.affinity[actorId] || {};
  let bestId = null;
  let worstScore = 999;
  for (const otherId of candidateIds) {
    if (otherId === actorId || otherId === 'heroine') continue;
    const other = fsm.npcs[otherId];
    if (!other || other.state === FSM_STATES.DEAD) continue;
    const sc = row[otherId] ?? 0;
    if (sc < worstScore) {
      worstScore = sc;
      bestId = otherId;
    }
  }
  return bestId ? { targetId: bestId, score: worstScore } : null;
}

// =========================================================
// 밤 일괄 정산 (Deferred Event Bus: 의도 수집 → 우선순위 정렬 → 재검증 실행)
// =========================================================
export function resolveNightBehaviorTick(state, { rng = Math.random } = {}) {
  const fsm = state.fsm;
  const activeActorIds = Object.keys(fsm.npcs).filter((id) => getBehaviorProfile(id).enabledInPrototype);
  const peerPool = ['guest_303', 'guest_302', 'staff_front'];
  const eventQueue = [];

  // 예약 방문 초기화
  for (const id of activeActorIds) {
    const rec = fsm.npcs[id];
    if (rec) rec.nextPlacement = null;
  }

  // -------------------------------------------------------
  // 1단계: 의도 수집 (Queue Collection)
  // -------------------------------------------------------
  for (const actorId of activeActorIds) {
    const rec = fsm.npcs[actorId];
    const profile = getBehaviorProfile(actorId);
    if (!rec || rec.state === FSM_STATES.DEAD) continue;

    // P2: 개인 목표 100% 도달 체크
    if (profile.goal && (rec.goalProgress || 0) >= 100 && !rec.goalOutcome) {
      eventQueue.push({ priority: EVENT_PRIORITY.GOAL_COMPLETE, type: 'GOAL_COMPLETE', actorId });
    }

    // P3: 플레이어가 오늘 의뢰로 전달해 둔 물품의 밤 대리 실행 (A5 확정)
    if (Array.isArray(rec.pendingDeliveries) && rec.pendingDeliveries.length > 0) {
      const deliveries = rec.pendingDeliveries.splice(0);
      for (const del of deliveries) {
        const item = ITEMS[del.itemId];
        const useTag = del.useTag || item?.useTag || 'safe';

        if (del.giftTargetId) {
          // 타 NPC의 선물 전달 의뢰 (예: 세라 → 미아 정화 선물)
          eventQueue.push({
            priority: EVENT_PRIORITY.QUEST_EXECUTION,
            type: 'NPC_GIFT_PURIFY',
            actorId,
            targetId: del.giftTargetId,
            itemName: item?.name || del.itemId
          });
          continue;
        }

        const hostile = findMostHostileTarget(fsm, actorId, peerPool);
        const targetId = del.grudgeTargetId || hostile?.targetId || null;
        const targetAff = targetId ? (fsm.affinity[actorId]?.[targetId] ?? 0) : 0;

        if (targetId && (useTag === 'harmful' || (useTag === 'dual' && (isCorruptedState(rec.state) || targetAff <= -20)))) {
          // 미아 [지성] 패시브: 타락 상태에서 악의적 행동 선택 시 50% 확률로 일반 방해를 치명 행동으로 덮어씀!
          const escalate = isCorruptedState(rec.state)
            && profile.passives.intellectEscalateChance > 0
            && rng() < profile.passives.intellectEscalateChance;

          const doLethal = escalate || (isCorruptedState(rec.state) && useTag === 'harmful');
          eventQueue.push({
            priority: EVENT_PRIORITY.QUEST_EXECUTION,
            type: doLethal ? 'LETHAL_ACTION' : 'SABOTAGE',
            actorId,
            targetId,
            viaLabel: `${NPC_DEFS[actorId].name}에게 건넨 「${item?.name || del.itemId}」 사용`
          });
        }
      }
    }

    // P4: 자율 사회 행동 (쿨타임/상한 적용)
    const cooldownOk = (state.day - (rec.lastAutonomousDay ?? -99)) >= 1;
    if (!cooldownOk) continue;

    // 4-A) 미아 [배려] — 정상 상태에서 자신을 싫어하거나 사이가 나쁜 NPC에게 화해 방문 시도 (3일 쿨타임)
    if (!isCorruptedState(rec.state) && profile.uniqueActions.includes('CARE_RECONCILE') && (state.day - (rec.lastAutonomousDay ?? -99)) >= 3) {
      const targetCand = peerPool.find((otherId) => {
        if (otherId === actorId) return false;
        const other = fsm.npcs[otherId];
        if (!other || other.state === FSM_STATES.DEAD) return false;
        const otherToMe = fsm.affinity[otherId]?.[actorId] ?? 0;
        const meToOther = fsm.affinity[actorId]?.[otherId] ?? 0;
        return otherToMe < 0 || meToOther < 0;
      });
      if (targetCand) {
        eventQueue.push({
          priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL,
          type: 'CARE_RECONCILE',
          actorId,
          targetId: targetCand
        });
        continue;
      }
    }

    // 4-B) 세라 중립 보조 — 타락한 투숙객(미아 등)이 있고 세라가 정상일 때 주기적 안부 교류 (3일 쿨타임)
    if (profile.isNeutralHelper && !isCorruptedState(rec.state) && (state.day - (rec.lastAutonomousDay ?? -99)) >= 3) {
      const corruptedGuest = ['guest_303', 'guest_302'].find((gid) => {
        const g = fsm.npcs[gid];
        return g && g.state !== FSM_STATES.DEAD && isCorruptedState(g.state);
      });
      if (corruptedGuest) {
        eventQueue.push({
          priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL,
          type: 'NEUTRAL_CHECKIN',
          actorId,
          targetId: corruptedGuest
        });
        continue;
      }
    }

    // 4-C) 적대·긴장·타락 시 자율 취향 캐내기 / 방해 / (극한 하이브리드) 자율 피습
    const hostile = findMostHostileTarget(fsm, actorId, peerPool);
    if (hostile && (hostile.score <= -22 || isCorruptedState(rec.state))) {
      const targetId = hostile.targetId;
      const knowsVuln = Array.isArray(rec.knownVulnerabilities) && rec.knownVulnerabilities.includes(targetId);

      // [지성] 50% 승격 판정 (확정 규칙 A3 + 하이브리드 A4)
      const intellectBypass = isCorruptedState(rec.state)
        && profile.passives.intellectEscalateChance > 0
        && rng() < profile.passives.intellectEscalateChance;

      const extremeAutonomousLethal = isCorruptedState(rec.state)
        && rec.params.corruption >= 80
        && hostile.score <= -60
        && (state.day - (rec.lastLethalDay ?? -99)) >= 3;

      if (intellectBypass && extremeAutonomousLethal) {
        eventQueue.push({
          priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL,
          type: 'LETHAL_ACTION',
          actorId,
          targetId,
          viaLabel: '극한 적대 자율 습격 · 지성 승격'
        });
      } else if (!knowsVuln && !intellectBypass) {
        eventQueue.push({
          priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL,
          type: 'PROBE_TASTE',
          actorId,
          targetId
        });
      } else if (extremeAutonomousLethal && rng() < 0.35) {
        eventQueue.push({
          priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL,
          type: 'LETHAL_ACTION',
          actorId,
          targetId,
          viaLabel: '극한 적대 자율 습격'
        });
      } else if ((state.day - (rec.lastAutonomousDay ?? -99)) >= 2) {
        eventQueue.push({
          priority: EVENT_PRIORITY.AUTONOMOUS_SOCIAL,
          type: 'SABOTAGE',
          actorId,
          targetId,
          viaLabel: intellectBypass ? '지성 판단 기반 기습 방해' : '자율 방해'
        });
      }
    }
  }

  // -------------------------------------------------------
  // 2단계: 우선순위 계층(P1 → P4) 정렬 후 선행 조건 재검증 + 일괄 정산
  // -------------------------------------------------------
  eventQueue.sort((a, b) => a.priority - b.priority);

  const attackedThisNight = new Set();
  const resolvedLog = [];
  let autonomousMajorCount = 0;
  const MAX_AUTONOMOUS_PER_NIGHT = 2;

  for (const ev of eventQueue) {
    const actor = fsm.npcs[ev.actorId];
    const target = ev.targetId ? fsm.npcs[ev.targetId] : null;

    // 선행 조건 재검증: 행위자 또는 대상이 이미 사망했으면 스킵
    if (!actor || actor.state === FSM_STATES.DEAD) continue;
    if (ev.targetId && (!target || target.state === FSM_STATES.DEAD)) continue;

    if (ev.type === 'GOAL_COMPLETE') {
      executeGoalCompletion(state, ev.actorId);
      resolvedLog.push(ev);
      continue;
    }

    if (ev.type === 'NPC_GIFT_PURIFY') {
      const res = applyNpcMediatedPurify(state, {
        actorId: ev.actorId,
        targetId: ev.targetId,
        corruptionDrop: 18,
        stabilityGain: 6,
        reason: `「${ev.itemName}」 선물 전달`
      });
      actor.nextPlacement = {
        mapId: NPC_HOME_MAP[ev.targetId] || 'lobby',
        slotId: 'visitor',
        activity: `${NPC_DEFS[ev.targetId].name} 안부 전달`,
        targetId: ev.targetId
      };
      resolvedLog.push({ ...ev, result: res });
      continue;
    }

    if (ev.type === 'LETHAL_ACTION') {
      if (ev.priority === EVENT_PRIORITY.AUTONOMOUS_SOCIAL && autonomousMajorCount >= MAX_AUTONOMOUS_PER_NIGHT) continue;
      if (executeLethalAction(state, ev.actorId, ev.targetId, ev.viaLabel)) {
        attackedThisNight.add(ev.targetId);
        actor.lastAutonomousDay = state.day;
        if (ev.priority === EVENT_PRIORITY.AUTONOMOUS_SOCIAL) autonomousMajorCount += 1;
        resolvedLog.push(ev);
      }
      continue;
    }

    if (ev.type === 'SABOTAGE') {
      if (ev.priority === EVENT_PRIORITY.AUTONOMOUS_SOCIAL && autonomousMajorCount >= MAX_AUTONOMOUS_PER_NIGHT) continue;
      if (executeSabotage(state, ev.actorId, ev.targetId, ev.viaLabel)) {
        attackedThisNight.add(ev.targetId);
        actor.lastAutonomousDay = state.day;
        if (ev.priority === EVENT_PRIORITY.AUTONOMOUS_SOCIAL) autonomousMajorCount += 1;
        resolvedLog.push(ev);
      }
      continue;
    }

    // 동시 충돌 방지: 같은 밤에 이미 피습당한 인물이 가해자와 화해하거나, 피습 직후 긍정 교류가 겹치는 모순 차단!
    if (attackedThisNight.has(ev.actorId) || (ev.targetId && attackedThisNight.has(ev.targetId))) {
      pushEventLog(state, `충격적인 소동 때문에 ${NPC_DEFS[ev.actorId].name}의 방문 일정이 취소되었다.`);
      continue;
    }

    if (ev.type === 'CARE_RECONCILE') {
      if (autonomousMajorCount >= MAX_AUTONOMOUS_PER_NIGHT) continue;
      // 깊은 적대(<= -30)일수록 화해 효과가 약해져, 플레이어 배신이 누적되면 원한이 우세해짐
      const curTargetAff = fsm.affinity[ev.targetId]?.[ev.actorId] ?? 0;
      const gainTarget = curTargetAff <= -30 ? 2 : 4;
      adjustAffinity(fsm, ev.targetId, ev.actorId, gainTarget);
      adjustAffinity(fsm, ev.actorId, ev.targetId, 3);
      adjustParam(actor, 'stability', 2);
      adjustParam(target, 'stability', 2);
      actor.lastAutonomousDay = state.day;
      // 다음 날 아침 실제로 상대 방에 방문해 서 있도록 예약!
      actor.nextPlacement = {
        mapId: NPC_HOME_MAP[ev.targetId] || 'room_302',
        slotId: 'visitor',
        activity: `${NPC_DEFS[ev.targetId].name}에게 화해 방문`,
        targetId: ev.targetId
      };
      autonomousMajorCount += 1;
      pushEventLog(state, `[배려] ${NPC_DEFS[ev.actorId].name}이(가) ${NPC_DEFS[ev.targetId].name}을(를) 찾아가 조심스레 대화를 시도했다.`);
      resolvedLog.push(ev);
      continue;
    }

    if (ev.type === 'NEUTRAL_CHECKIN') {
      if (autonomousMajorCount >= MAX_AUTONOMOUS_PER_NIGHT) continue;
      applyNpcMediatedPurify(state, {
        actorId: ev.actorId,
        targetId: ev.targetId,
        corruptionDrop: 10,
        stabilityGain: 4,
        reason: '안부 교류'
      });
      actor.lastAutonomousDay = state.day;
      autonomousMajorCount += 1;
      resolvedLog.push(ev);
      continue;
    }

    if (ev.type === 'PROBE_TASTE') {
      if (autonomousMajorCount >= MAX_AUTONOMOUS_PER_NIGHT) continue;
      if (!Array.isArray(actor.knownVulnerabilities)) actor.knownVulnerabilities = [];
      if (!actor.knownVulnerabilities.includes(ev.targetId)) {
        actor.knownVulnerabilities.push(ev.targetId);
      }
      actor.lastAutonomousDay = state.day;
      actor.nextPlacement = {
        mapId: 'hotel_3f',
        slotId: 'corridor_a',
        activity: `${NPC_DEFS[ev.targetId].room} 동향 관찰`,
        targetId: ev.targetId
      };
      autonomousMajorCount += 1;
      const vulnLabel = getBehaviorProfile(ev.targetId).vulnerability.label;
      pushEventLog(state, `${NPC_DEFS[ev.actorId].name}이(가) ${NPC_DEFS[ev.targetId].name}의 약점(${vulnLabel})을 눈치챈 듯하다.`);
      resolvedLog.push(ev);
    }
  }

  return resolvedLog;
}
