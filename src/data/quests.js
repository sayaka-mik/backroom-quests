// 4분면(쾌적/긴장 x 정상/타락) + 앙심/선물/취향탐색/보복 의뢰 템플릿 및 데이터 주도 의뢰 생성기
import { QUEST_TYPES, getCharacterFsmRule } from './fsmRules.js';

export const QUEST_QUADRANT_LABELS = {
  comfort_normal:  '쾌적 · 정상',
  comfort_corrupt: '쾌적 · 타락',
  tense_normal:    '긴장 · 정상',
  tense_corrupt:   '긴장 · 타락'
};

// 의뢰 풀: retrieve(물건 회수) & inspect(스팟 조사)
export const QUEST_TEMPLATES = [
  // === 1. 쾌적 · 정상 (CALM) ===
  {
    id: 'q_cn_water',
    quadrant: 'comfort_normal',
    kind: 'retrieve',
    title: '깨끗한 생수팩 회수',
    targetFloor: 'backroom_b1',
    itemId: 'pure_water',
    spotId: 'b1_vending',
    desc: '지하 B1 자판기 구역에 남아 있는 미개봉 생수팩을 회수해 달라.',
    offerLine: '지하 B1 구석 자판기 옆에 깨끗한 생수가 남아 있다고 들었어요. 하나만 가져다주실 수 있나요?'
  },
  {
    id: 'q_cn_bookmark',
    quadrant: 'comfort_normal',
    kind: 'retrieve',
    title: '은빛 책갈피 회수',
    targetFloor: 'backroom_b1',
    itemId: 'silver_bookmark',
    spotId: 'b1_partition',
    desc: '지하 B1 칸막이 사무 구역에 떨어진 은빛 책갈피를 찾아 달라.',
    offerLine: '혹시 B1 칸막이 구역에서 은빛 책갈피를 보시면 주워다 주세요. 소중한 물건이거든요.'
  },
  {
    id: 'q_cn_bulb',
    quadrant: 'comfort_normal',
    kind: 'retrieve',
    title: '예비 백열전구 회수',
    targetFloor: 'backroom_b1',
    itemId: 'warm_bulb',
    spotId: 'b1_storage',
    desc: '지하 B1 비품 창고에서 따뜻한 색의 예비 전구를 챙겨 달라.',
    offerLine: '형광등 불빛이 너무 차가워서요. 지하 B1 창고에 남은 백열전구 하나만 구해다 주실래요?'
  },
  {
    id: 'q_cn_b2_elixir',
    quadrant: 'comfort_normal',
    kind: 'retrieve',
    title: '심층 정제 원액 회수',
    targetFloor: 'backroom_b2',
    itemId: 'b2_elixir',
    spotId: 'b2_alcove',
    requiresFloor: 'backroom_b2',
    goalBonusPct: 30,
    desc: '지하 B2 배관 구역 골방에서 맑은 정제 원액을 회수해 달라.',
    offerLine: '지하 B2 배관 구역에 아주 맑은 정제 원액이 보관되어 있다고 들었어요. 내려가실 수 있다면 하나 챙겨다 주실래요?'
  },
  {
    id: 'q_cn_spot_carpet',
    quadrant: 'comfort_normal',
    kind: 'inspect',
    title: 'B1 환풍구 상태 확인',
    targetFloor: 'backroom_b1',
    spotId: 'b1_vent_spot',
    desc: '지하 B1 북동쪽 환풍구에서 이상한 냄새가 올라오는지 확인하고 보고하라.',
    offerLine: '지하 B1 환풍구 쪽 공기 순환이 괜찮은지 잠깐만 확인해 주시겠어요?'
  },

  // === 2. 쾌적 · 타락 (OBSESSED) ===
  {
    id: 'q_cc_tea',
    quadrant: 'comfort_corrupt',
    kind: 'retrieve',
    title: '호박색 찻잎 깡통 회수',
    targetFloor: 'backroom_b1',
    itemId: 'amber_tea',
    spotId: 'b1_storage',
    desc: '지하 B1에서 달콤한 향을 내는 호박색 찻잎 깡통을 가져다 달라.',
    offerLine: '지하 B1 창고 깊숙한 곳에 이상하게 달콤한 찻잎이 있대요… 꼭 마셔보고 싶어요.'
  },
  {
    id: 'q_cc_lullaby',
    quadrant: 'comfort_corrupt',
    kind: 'retrieve',
    title: '태엽 오르골 회수',
    targetFloor: 'backroom_b2',
    itemId: 'lullaby_box',
    spotId: 'b2_alcove',
    requiresFloor: 'backroom_b2',
    desc: '지하 B2 타일 골방에 놓인 태엽 오르골을 회수해 달라.',
    offerLine: 'B2 구역에 들으면 모든 걱정이 사라지는 오르골이 있대요. 제 방에 두고 싶어요.'
  },
  {
    id: 'q_cc_spot_hum',
    quadrant: 'comfort_corrupt',
    kind: 'inspect',
    title: '공명 형광등 아래 청취',
    targetFloor: 'backroom_b1',
    spotId: 'b1_hum_spot',
    desc: '지하 B1 중앙의 유독 낮게 우는 형광등 아래에 서서 소리를 기록하라.',
    offerLine: 'B1 중앙에 유독 포근하게 윙윙거리는 형광등이 있죠? 거기 소리가 어떤지 자세히 듣고 와 주세요.'
  },

  // === 3. 긴장 · 정상 (TENSE) ===
  {
    id: 'q_tn_log',
    quadrant: 'tense_normal',
    kind: 'retrieve',
    title: '지하 설비 점검표 회수',
    targetFloor: 'backroom_b1',
    itemId: 'maintenance_log',
    spotId: 'b1_partition',
    desc: '지하 B1 보안 구역 인근에서 호텔 설비 점검표를 확보하라.',
    offerLine: '이 호텔 구조가 이상해요. B1 구역에 떨어져 있다는 설비 점검표를 꼭 확인해야겠어요.'
  },
  {
    id: 'q_tn_radio',
    quadrant: 'tense_normal',
    kind: 'retrieve',
    title: '무전기 수신기 회수',
    targetFloor: 'backroom_b2',
    itemId: 'emergency_radio',
    spotId: 'b2_valve_room',
    requiresFloor: 'backroom_b2',
    desc: '지하 B2 배관실에서 휴대용 무전기 수신기를 회수하라.',
    offerLine: '비상 시 연락 수단이 필요해요. B2 배관실에 무전기가 있다던데 확보해 줄 수 있나요?'
  },
  {
    id: 'q_tn_spot_shutter',
    quadrant: 'tense_normal',
    kind: 'inspect',
    title: 'B1 북쪽 보안 셔터 조사',
    targetFloor: 'backroom_b1',
    spotId: 'b1_shutter_spot',
    desc: '지하 B1 북쪽 셔터 잠금장치의 긁힌 흔적을 조사하라.',
    offerLine: '지하 B1 보안 셔터 쪽에서 긁히는 소리가 났대요. 안에서 누가 열려 한 건지 확인해 주세요.'
  },

  // === 4. 긴장 · 타락 (사용 목적 비노출 — 모호한 의뢰 어조 유지) ===
  {
    id: 'q_tc_tape',
    quadrant: 'tense_corrupt',
    kind: 'retrieve',
    title: '오래된 카세트테이프 회수',
    targetFloor: 'backroom_b1',
    itemId: 'whisper_tape',
    spotId: 'b1_vending',
    allowGrudge: true,
    desc: '지하 B1 구역에 떨어져 있다는 검은 카세트테이프를 회수해 달라.',
    offerLine: '지하 B1 구석에 검은 카세트테이프가 하나 굴러다닌다고 들었어. 확인할 게 있으니 내게 가져다줄 수 있나?'
  },
  {
    id: 'q_tc_talisman',
    quadrant: 'tense_corrupt',
    kind: 'retrieve',
    title: '붉은 벽지 조각 회수',
    targetFloor: 'backroom_b2',
    itemId: 'crimson_talisman',
    spotId: 'b2_alcove',
    requiresFloor: 'backroom_b2',
    allowGrudge: true,
    goalBonusPct: 30,
    desc: '지하 B2 배관실 벽에서 숫자가 적힌 붉은 벽지 조각을 떼어 와 달라.',
    offerLine: 'B2 배관실에 축축한 붉은 벽지 조각이 붙어 있다고 하더군… 개인적으로 확인할 게 있으니 하나만 떼어다 줘.'
  },
  {
    id: 'q_tc_mirror',
    quadrant: 'tense_corrupt',
    kind: 'retrieve',
    title: '금 간 손거울 회수',
    targetFloor: 'backroom_b3',
    itemId: 'void_mirror',
    spotId: 'b3_altar',
    requiresFloor: 'backroom_b3',
    allowGrudge: true,
    goalBonusPct: 35,
    desc: '지하 B3 심층 회랑 끝에서 금 간 손거울을 회수해 달라.',
    offerLine: 'B3 심층에 오래된 손거울이 하나 놓여 있대요. 꼭 확인해 보고 싶은 게 있어서… 가져다주실 수 있나요?'
  },
  {
    id: 'q_tc_spot_abyss',
    quadrant: 'tense_corrupt',
    kind: 'inspect',
    title: 'B2 붉은 비상등 구역 조사',
    targetFloor: 'backroom_b2',
    spotId: 'b2_red_spot',
    requiresFloor: 'backroom_b2',
    allowGrudge: true,
    goalBonusPct: 25,
    desc: '지하 B2 붉은 비상등 구역의 벽면 흔적을 확인하고 돌아오라.',
    offerLine: 'B2 붉은 비상등 아래 벽에 뭔가가 적혀 있다더군. 직접 보고 내용만 알려 줘.'
  }
];

export function mapStateToQuadrant(fsmState) {
  switch (fsmState) {
    case 'CALM': return 'comfort_normal';
    case 'TENSE': return 'tense_normal';
    case 'OBSESSED': return 'comfort_corrupt';
    case 'CORRUPTED':
    case 'MUTATED':
      return 'tense_corrupt';
    default:
      return 'comfort_normal';
  }
}

export function generateQuestForNpc(npcId, fsmState, unlockedFloors, grudgeTargetId, day, seedOffset = 0, options = {}) {
  const desiredQuadrant = mapStateToQuadrant(fsmState);
  const rule = getCharacterFsmRule(npcId);

  const isFloorOpen = (tpl) => !tpl.requiresFloor || unlockedFloors.has(tpl.requiresFloor);
  let pool = QUEST_TEMPLATES.filter((t) => t.quadrant === desiredQuadrant && isFloorOpen(t));
  if (pool.length === 0) {
    pool = QUEST_TEMPLATES.filter((t) => isFloorOpen(t));
  }

  // 1) 보복 치명 의뢰 예약 (보드 N22 -> N14: 추억/도면 파괴 가해자 취향 파악 완료 시 즉시 발동)
  if (options.pendingRetaliationQuest && options.pendingRetaliationQuest.targetId) {
    const grudgePool = QUEST_TEMPLATES.filter((t) => t.allowGrudge && t.kind === 'retrieve' && isFloorOpen(t));
    const retPool = grudgePool.length > 0 ? grudgePool : pool;
    const tpl = retPool[(day + seedOffset) % retPool.length];
    return {
      uid: `${tpl.id}_retaliate_d${day}_${npcId}`,
      templateId: tpl.id,
      issuerId: npcId,
      questType: options.pendingRetaliationQuest.questType || QUEST_TYPES.LETHAL_TARGET,
      quadrant: 'tense_corrupt',
      kind: tpl.kind,
      title: tpl.title,
      targetFloor: tpl.targetFloor,
      itemId: tpl.itemId || null,
      spotId: tpl.spotId || null,
      grudgeTargetId: options.pendingRetaliationQuest.targetId,
      giftTargetId: null,
      goalBonusPct: tpl.goalBonusPct || 20,
      desc: tpl.desc,
      offerLine: tpl.offerLine,
      acceptedDay: day,
      inspected: false,
      status: 'available'
    };
  }

  // 2) 세라(1F) 중립 선물 의뢰 지원: 타락 상태 투숙객에게 건넬 안전 물품 회수 의뢰 제안
  if (rule.isNeutralHelper && options.giftTargetId) {
    const safePool = QUEST_TEMPLATES.filter((t) => t.kind === 'retrieve' && t.quadrant === 'comfort_normal' && isFloorOpen(t));
    if (safePool.length > 0) {
      const tpl = safePool[(day + seedOffset) % safePool.length];
      return {
        uid: `${tpl.id}_gift_d${day}_${npcId}`,
        templateId: tpl.id,
        issuerId: npcId,
        questType: QUEST_TYPES.GIFT_CORRUPTED_PEER,
        quadrant: tpl.quadrant,
        kind: tpl.kind,
        title: `${tpl.title} (투숙객 안부용)`,
        targetFloor: tpl.targetFloor,
        itemId: tpl.itemId,
        spotId: tpl.spotId,
        grudgeTargetId: null,
        giftTargetId: options.giftTargetId,
        goalBonusPct: tpl.goalBonusPct || 20,
        desc: `${tpl.desc} (세라가 지친 투숙객에게 대신 건넬 안부 물품이다.)`,
        offerLine: `요즘 ${options.giftTargetName || '303호 손님'} 얼굴이 많이 어두워 보여서요. 지하에서 ${tpl.title.replace(' 회수', '')}을(를) 구해 제게 주시면 제가 직접 전해드리고 싶습니다.`,
        acceptedDay: day,
        inspected: false,
        status: 'available'
      };
    }
  }

  // 3) 선언적 questPolicy 기반 questType 결정 (미아/레이 보드 규칙 반영, UI에는 악의 목적 비노출 유지)
  const policyList = rule.questPolicy?.[fsmState] || [QUEST_TYPES.COMFORT];
  let questType = policyList[(day + seedOffset) % policyList.length];
  let giftTargetId = null;

  // 보드 N42 (레이 정상 상태 최고 양수 호감 선물 의뢰)
  if (questType === QUEST_TYPES.GIFT_HIGHEST_POSITIVE && options.highestPositivePeerId) {
    giftTargetId = options.highestPositivePeerId;
  } else if (questType === QUEST_TYPES.GIFT_HIGHEST_POSITIVE) {
    questType = QUEST_TYPES.COMFORT;
  }

  // 앙심 대상이 있으면 보드 N80(취향 탐색 N69 / 해코지 N81) 또는 allowGrudge 의뢰 우선
  if (grudgeTargetId) {
    const hostilePolicy = rule.questPolicy?.HOSTILE_TARGET;
    const knownTastes = Array.isArray(options.knownTastes) ? options.knownTastes : [];
    if (Array.isArray(hostilePolicy) && hostilePolicy.length > 0 && (fsmState === 'TENSE' || fsmState === 'CORRUPTED' || fsmState === 'MUTATED')) {
      questType = knownTastes.includes(grudgeTargetId)
        ? (hostilePolicy.includes(QUEST_TYPES.HARM_TARGET) ? QUEST_TYPES.HARM_TARGET : hostilePolicy[0])
        : (hostilePolicy.includes(QUEST_TYPES.PROBE_TASTE) ? QUEST_TYPES.PROBE_TASTE : hostilePolicy[0]);
    }
    const grudgePool = QUEST_TEMPLATES.filter((t) => t.allowGrudge && isFloorOpen(t));
    if (grudgePool.length > 0 && (fsmState === 'CORRUPTED' || fsmState === 'MUTATED' || fsmState === 'TENSE')) {
      pool = grudgePool;
    }
  }

  const idx = (day * 7 + npcId.length * 3 + seedOffset) % pool.length;
  const tpl = pool[idx];

  return {
    uid: `${tpl.id}_d${day}_${npcId}`,
    templateId: tpl.id,
    issuerId: npcId,
    questType,
    quadrant: tpl.quadrant,
    kind: tpl.kind,
    title: tpl.title,
    targetFloor: tpl.targetFloor,
    itemId: tpl.itemId || null,
    spotId: tpl.spotId || null,
    grudgeTargetId: (tpl.allowGrudge || questType === QUEST_TYPES.PROBE_TASTE || questType === QUEST_TYPES.HARM_TARGET || questType === QUEST_TYPES.MALICIOUS) ? (grudgeTargetId || null) : null,
    giftTargetId,
    goalBonusPct: tpl.goalBonusPct || 20,
    desc: tpl.desc,
    offerLine: tpl.offerLine,
    acceptedDay: day,
    inspected: false,
    status: 'available' // available | active | completed | betrayed | expired
  };
}
