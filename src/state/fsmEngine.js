// 점수제 유한상태머신(Score-Based FSM) 엔진
// - 느린 호흡(Slow-Burn): 단일 행동 변동폭은 완만하게, 30일차 이상 누적 결과로 변질/사망 전이

import { NPC_DEFS, INITIAL_AFFINITY } from '../data/npcs.js';
import { ITEMS } from '../data/items.js';
import { FSM_THRESHOLDS, getCharacterFsmRule } from '../data/fsmRules.js';

export const FSM_STATES = {
  CALM: 'CALM',                 // 쾌적-정상 (N74, N60)
  TENSE: 'TENSE',               // 긴장-정상 / 안정도 하한 초과 (N47, N59)
  OBSESSED: 'OBSESSED',         // 쾌적-타락 / 타락 임계 초과 (N66, N79)
  CORRUPTED: 'CORRUPTED',       // 긴장-타락 / 안정 하한+타락 양립 (N88, N82)
  MUTATED: 'MUTATED',           // 변질
  IMMUNE_STAY: 'IMMUNE_STAY',   // 영구 면역 잔류 (N116)
  VANISHED: 'VANISHED',         // 개별 실종 (N85, N3)
  DEAD: 'DEAD'                  // 사망/자살 (N16 등)
};

export const FSM_STATE_LABELS = {
  CALM: '평온',
  TENSE: '경계·불안',
  OBSESSED: '도취·타락',
  CORRUPTED: '침식·양립',
  MUTATED: '변질',
  IMMUNE_STAY: '영구 잔류',
  VANISHED: '실종',
  DEAD: '사망·리타이어'
};

export const GRUDGE_THRESHOLD = FSM_THRESHOLDS.affinityLow;

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export function createInitialFsmData() {
  const npcs = {};
  for (const id of Object.keys(NPC_DEFS)) {
    const def = NPC_DEFS[id];
    npcs[id] = {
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
      permanentImmunities: {
        corruption: false,
        trustLocked: false,
        conditionalStability: false,
        anchorPeerId: null
      },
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
  }

  const affinity = {};
  for (const fromId of Object.keys(INITIAL_AFFINITY)) {
    affinity[fromId] = { ...INITIAL_AFFINITY[fromId] };
  }

  const data = { npcs, affinity, history: [] };
  for (const id of Object.keys(npcs)) {
    evaluateNpcState(data, id, 1);
  }
  return data;
}

export function adjustParam(npcRecord, key, delta) {
  if (!npcRecord || npcRecord.state === FSM_STATES.DEAD || npcRecord.state === FSM_STATES.VANISHED) return;
  const imm = npcRecord.permanentImmunities;
  if (imm) {
    if (imm.corruption && key === 'corruption' && delta > 0) return;
    if (imm.trustLocked && key === 'trust') return;
    if (imm.conditionalStability && key === 'stability' && delta < 0) return;
  }
  const cur = npcRecord.params[key] ?? 0;
  npcRecord.params[key] = Number(clamp(cur + delta, 0, 100).toFixed(2));
}

export function adjustAffinity(fsm, fromId, toId, delta) {
  if (fromId === toId || !fsm.affinity[fromId] || fsm.affinity[fromId][toId] === undefined) return;
  fsm.affinity[fromId][toId] = Number(clamp(fsm.affinity[fromId][toId] + delta, -100, 100).toFixed(2));
}

export function findGrudgeTarget(fsm, npcId) {
  const row = fsm.affinity[npcId];
  if (!row) return null;
  let worstId = null;
  let worstScore = GRUDGE_THRESHOLD;

  for (const otherId of Object.keys(row)) {
    if (otherId === npcId) continue;
    const otherNpc = fsm.npcs[otherId];
    if (!otherNpc || otherNpc.state === FSM_STATES.DEAD) continue;
    if (row[otherId] <= worstScore) {
      worstScore = row[otherId];
      worstId = otherId;
    }
  }
  return worstId;
}

export function evaluateNpcState(fsm, npcId, day) {
  const rec = fsm.npcs[npcId];
  if (!rec) return null;
  if (rec.state === FSM_STATES.DEAD) return FSM_STATES.DEAD;
  if (rec.state === FSM_STATES.VANISHED) return FSM_STATES.VANISHED;
  if (rec.state === FSM_STATES.IMMUNE_STAY) return FSM_STATES.IMMUNE_STAY;

  const p = rec.params;
  const prevState = rec.state;

  // 파국/변질 판정 (날짜 하드락 폐지, 히스테리시스: criticalStreak >= 3 유지 시 전이)
  const deathCond = (p.vitality <= 0) || (p.grudgeLoad >= 30 && p.stability <= 18);
  if (deathCond && (rec.params.criticalStreak >= 3 || p.vitality <= 0)) {
    triggerNpcDeath(fsm, npcId, day);
    return rec.state;
  }

  const mutateCond = p.corruption >= 82;
  if (mutateCond && rec.params.criticalStreak >= 3) {
    if (rec.state !== FSM_STATES.MUTATED) {
      rec.state = FSM_STATES.MUTATED;
      rec.mutatedDay = day;
      fsm.history.unshift(`D${day} · ${NPC_DEFS[npcId].name}(${NPC_DEFS[npcId].room})이(가) 백룸에 완전히 동화되어 변질되었다.`);
    }
    return rec.state;
  }

  // 이미 변질 상태인 경우 극단적 정화(corruption < 42)가 아니면 유지
  if (prevState === FSM_STATES.MUTATED && p.corruption >= FSM_THRESHOLDS.corruptionRecover) {
    return FSM_STATES.MUTATED;
  }

  // 4분면 기본 상태 전이 (FSM_THRESHOLDS 공통 상수 + 히스테리시스 적용)
  const isCorrupt = prevState === FSM_STATES.OBSESSED || prevState === FSM_STATES.CORRUPTED || prevState === FSM_STATES.MUTATED
    ? p.corruption >= FSM_THRESHOLDS.corruptionRecover
    : p.corruption >= FSM_THRESHOLDS.corruptionHigh;

  const isTense = prevState === FSM_STATES.TENSE || prevState === FSM_STATES.CORRUPTED
    ? p.stability < FSM_THRESHOLDS.stabilityRecover
    : p.stability < FSM_THRESHOLDS.stabilityLow;

  if (!isCorrupt && !isTense) rec.state = FSM_STATES.CALM;
  else if (!isCorrupt && isTense) rec.state = FSM_STATES.TENSE;
  else if (isCorrupt && !isTense) rec.state = FSM_STATES.OBSESSED;
  else rec.state = FSM_STATES.CORRUPTED;

  if (prevState !== rec.state) {
    fsm.history.unshift(
      `D${day} · ${NPC_DEFS[npcId].name}의 상태 변화: ${FSM_STATE_LABELS[prevState]} → ${FSM_STATE_LABELS[rec.state]}`
    );
    if (fsm.history.length > 40) fsm.history.pop();
  }
  return rec.state;
}

export function triggerNpcDeath(fsm, deadId, day, customMessage = null) {
  const rec = fsm.npcs[deadId];
  if (!rec || rec.state === FSM_STATES.DEAD) return;
  rec.state = FSM_STATES.DEAD;
  rec.deathDay = day;
  onNpcDeathRipple(fsm, deadId, day, customMessage);
}

function onNpcDeathRipple(fsm, deadId, day, customMessage = null) {
  const deadName = NPC_DEFS[deadId].name;
  fsm.history.unshift(customMessage ? `D${day} · ${customMessage}` : `D${day} · [비극] ${deadName}(${NPC_DEFS[deadId].room})이(가) 객실에서 사라졌다.`);
  for (const otherId of Object.keys(fsm.npcs)) {
    if (otherId === deadId) continue;
    const other = fsm.npcs[otherId];
    if (other.state === FSM_STATES.DEAD) continue;
    const aff = fsm.affinity[otherId]?.[deadId] ?? 0;
    // 친했던 사람일수록 큰 충격, 적대했던 사람은 오히려 미세하게 기묘한 안도/침식
    if (aff >= 0) {
      adjustParam(other, 'stability', -7);
      adjustParam(other, 'corruption', 2);
    } else {
      adjustParam(other, 'stability', -3);
      adjustParam(other, 'corruption', 4);
    }
  }
}

// 물품 전달 처리 (의뢰자 전달 / 제3자 전달 / 유나 사용 일원화 + V2 선언적 규칙 연동)
export function applyItemDelivery(fsm, { itemId, recipientId, activeQuest, day }) {
  const item = ITEMS[itemId];
  const recipient = fsm.npcs[recipientId];
  if (!item || !recipient || recipient.state === FSM_STATES.DEAD || recipient.state === FSM_STATES.VANISHED) {
    return { summary: '전달할 수 없는 대상입니다.' };
  }

  const effects = recipientId === 'heroine'
    ? (item.effectsOnHeroine || item.effectsOnRecipient)
    : item.effectsOnRecipient;

  const rule = getCharacterFsmRule(recipientId);
  const recipientWasCorrupted = recipient.state === FSM_STATES.OBSESSED
    || recipient.state === FSM_STATES.CORRUPTED
    || recipient.state === FSM_STATES.MUTATED;

  const isDirectPlayerGift = !activeQuest || activeQuest.itemId !== itemId || activeQuest.issuerId !== recipientId;

  // 보드 N65->N51: 타락 상태 STRICT_NPC_ONLY 인물에게 플레이어 단독 선물 시 파라미터 변동 0 + 물질 보답!
  let materialRewardItemId = null;
  if (isDirectPlayerGift && recipientWasCorrupted && rule.purifyRule === 'STRICT_NPC_ONLY') {
    materialRewardItemId = 'almond_can';
  } else if (effects) {
    for (const [k, v] of Object.entries(effects)) {
      if (k === 'corruption' && v < 0 && recipientWasCorrupted && rule.purifyRule === 'STRICT_NPC_ONLY') {
        continue;
      }
      adjustParam(recipient, k, v);
    }
  }

  const logs = [];
  const recipientName = NPC_DEFS[recipientId].name;

  if (activeQuest && activeQuest.itemId === itemId) {
    const issuerId = activeQuest.issuerId;
    const issuer = fsm.npcs[issuerId];
    const issuerName = NPC_DEFS[issuerId].name;

    if (issuerId === recipientId) {
      // 정상 완수 + 연속 의뢰 카운트 증가 (N114)
      recipient.helpedCount += 1;
      recipient.consecutiveQuestSuccess = (recipient.consecutiveQuestSuccess || 0) + 1;
      activeQuest.status = 'completed';
      logs.push(`${issuerName}의 의뢰 「${activeQuest.title}」을(를) 완수했다.`);

      // V2 데이터 주도 큐: 밤 정산에서 보드 규칙(questEffects + 대리 실행) 적용
      if (!Array.isArray(recipient.pendingDeliveries)) recipient.pendingDeliveries = [];
      recipient.pendingDeliveries.push({
        itemId,
        useTag: item.useTag || 'safe',
        questType: activeQuest.questType || 'comfort',
        questTitle: activeQuest.title,
        grudgeTargetId: activeQuest.grudgeTargetId || null,
        giftTargetId: activeQuest.giftTargetId || null,
        day
      });
    } else {
      // 의뢰 물품을 다른 사람(또는 유나)에게 넘김 → 배신 + 의뢰 좌절(연속 카운트 리셋 & QUEST_FAILED 큐)
      activeQuest.status = 'betrayed';
      if (issuer && issuer.state !== FSM_STATES.DEAD && issuer.state !== FSM_STATES.VANISHED) {
        issuer.betrayedCount += 1;
        issuer.consecutiveQuestSuccess = 0;
        if (!Array.isArray(issuer.pendingQuestFailures)) issuer.pendingQuestFailures = [];
        issuer.pendingQuestFailures.push({ questType: activeQuest.questType || 'comfort', day });
        adjustParam(issuer, 'trust', recipientId === 'heroine' ? -5 : -7);
        adjustParam(issuer, 'stability', -4);
        adjustAffinity(fsm, issuerId, recipientId, recipientId === 'heroine' ? -8 : -12);
        adjustAffinity(fsm, recipientId, issuerId, -3);
        evaluateNpcState(fsm, issuerId, day);
        logs.push(`${issuerName}에게 주기로 한 「${item.name}」을(를) ${recipientName}에게 건넸다. ${issuerName}의 시선이 차가워질 것이다.`);
      }
    }
  } else if (materialRewardItemId) {
    logs.push(`${recipientName}에게 「${item.name}」을(를) 건넸다. ${recipientName}은(는) 표정 변화 없이 답례로 보급품을 건네주었다.`);
  } else {
    logs.push(`${recipientName}에게 「${item.name}」을(를) 건넸다.`);
  }

  evaluateNpcState(fsm, recipientId, day);
  fsm.history.unshift(`D${day} · ${logs[0]}`);
  if (fsm.history.length > 40) fsm.history.pop();

  return { summary: logs.join(' '), materialRewardItemId };
}

// 스팟 조사 의뢰 보고 처리
export function applyInspectReport(fsm, { activeQuest, day }) {
  const issuer = fsm.npcs[activeQuest.issuerId];
  if (!issuer || issuer.state === FSM_STATES.DEAD) return { summary: '보고할 대상이 없다.' };

  issuer.helpedCount += 1;
  activeQuest.status = 'completed';

  adjustParam(issuer, 'trust', 5);
  if (activeQuest.quadrant === 'comfort_normal') {
    adjustParam(issuer, 'stability', 4);
    adjustParam(issuer, 'corruption', -2);
  } else if (activeQuest.quadrant === 'comfort_corrupt') {
    adjustParam(issuer, 'stability', 3);
    adjustParam(issuer, 'corruption', 6);
  } else if (activeQuest.quadrant === 'tense_normal') {
    adjustParam(issuer, 'stability', -2);
    adjustParam(issuer, 'corruption', -2);
  } else if (activeQuest.quadrant === 'tense_corrupt') {
    adjustParam(issuer, 'stability', -5);
    adjustParam(issuer, 'corruption', 7);
  }

  const logs = [`${NPC_DEFS[activeQuest.issuerId].name}에게 「${activeQuest.title}」 조사 결과를 보고했다.`];
  if (activeQuest.grudgeTargetId && fsm.npcs[activeQuest.grudgeTargetId]) {
    const targetRec = fsm.npcs[activeQuest.grudgeTargetId];
    if (targetRec.state !== FSM_STATES.DEAD) {
      adjustParam(targetRec, 'grudgeLoad', 10);
      adjustParam(targetRec, 'stability', -4);
      adjustAffinity(fsm, activeQuest.grudgeTargetId, activeQuest.issuerId, -10);
      evaluateNpcState(fsm, activeQuest.grudgeTargetId, day);
      logs.push(`${NPC_DEFS[activeQuest.grudgeTargetId].name}에 대한 의심이 깊어졌다.`);
    }
  }

  evaluateNpcState(fsm, activeQuest.issuerId, day);
  fsm.history.unshift(`D${day} · ${logs[0]}`);
  if (fsm.history.length > 40) fsm.history.pop();

  return { summary: logs.join(' ') };
}

// 하루 종료 시점의 느린 호흡 일일 정산(Daily Tick)
export function applyDailyTick(fsm, { nextDay, unlockedB2, unlockedB3, expiredQuests = [] }) {
  const depthFactor = 1 + (unlockedB2 ? 0.25 : 0) + (unlockedB3 ? 0.35 : 0);

  // 기한 초과/미이행 의뢰가 있는 경우 소폭 신뢰도 감소 (과격하지 않음)
  for (const q of expiredQuests) {
    const issuer = fsm.npcs[q.issuerId];
    if (issuer && issuer.state !== FSM_STATES.DEAD && issuer.state !== FSM_STATES.VANISHED) {
      issuer.consecutiveQuestSuccess = 0;
      if (!Array.isArray(issuer.pendingQuestFailures)) issuer.pendingQuestFailures = [];
      issuer.pendingQuestFailures.push({ questType: q.questType || 'comfort', day: nextDay });
      adjustParam(issuer, 'trust', -2);
      adjustParam(issuer, 'stability', -1.5);
    }
  }

  for (const id of Object.keys(fsm.npcs)) {
    const rec = fsm.npcs[id];
    if (rec.state === FSM_STATES.DEAD || rec.state === FSM_STATES.VANISHED) continue;
    const p = rec.params;

    // 1. 자연 백룸 침식 & 미세 불안 (느린 속도: 30일+에 걸쳐 누적)
    adjustParam(rec, 'corruption', 0.45 * depthFactor);
    adjustParam(rec, 'stability', -0.45);

    // 2. 유나의 원인 모를 쇠약증 (돌보지 않으면 서서히 감소, 돌보면 유지/회복)
    if (id === 'heroine') {
      const decay = p.corruption >= 60 ? -1.4 : -0.85;
      adjustParam(rec, 'vitality', decay);
    } else {
      // 일반 NPC는 고타락+저안정 또는 앙심 피해 누적 시 서서히 쇠약
      if (p.corruption >= 70 && p.stability <= 35) {
        adjustParam(rec, 'vitality', -1.4);
      } else if (p.grudgeLoad >= 20) {
        adjustParam(rec, 'vitality', -1.2);
      } else if (p.stability >= 60 && p.corruption < 40) {
        adjustParam(rec, 'vitality', 0.4);
      }
    }

    // 3. 대화하지 않은 날이 계속돼도 급격히 나빠지지 않게 아주 미세한 드리프트만 적용
    if (!rec.talkedToday) {
      adjustParam(rec, 'trust', -0.35);
    }
    rec.talkedToday = false;

    // 4. 위험 임계 연속 일수(히스테리시스) 카운트
    const inCritical = (p.vitality <= 5) || (p.corruption >= 82) || (p.grudgeLoad >= 30 && p.stability <= 18);
    if (inCritical) {
      rec.params.criticalStreak = (rec.params.criticalStreak || 0) + 1;
    } else {
      rec.params.criticalStreak = Math.max(0, (rec.params.criticalStreak || 0) - 1);
    }

    evaluateNpcState(fsm, id, nextDay);
  }

  // 5. NPC 간 자율 마찰 (이미 사이가 나쁘고 둘 중 하나가 긴장/침식 상태면 서서히 악화)
  const ids = Object.keys(fsm.npcs);
  for (const a of ids) {
    const recA = fsm.npcs[a];
    if (recA.state === FSM_STATES.DEAD) continue;
    for (const b of ids) {
      if (a === b) continue;
      const recB = fsm.npcs[b];
      if (recB.state === FSM_STATES.DEAD) continue;
      const aff = fsm.affinity[a]?.[b] ?? 0;
      if (aff <= -20 && (recA.state === FSM_STATES.TENSE || recA.state === FSM_STATES.CORRUPTED)) {
        adjustAffinity(fsm, a, b, -0.6);
      }
    }
  }
}
