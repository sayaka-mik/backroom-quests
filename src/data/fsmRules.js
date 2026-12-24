// 공통 데이터 주도 FSM · 자율 행동 규칙 테이블 (Task 07 산출물)
// 보드 원천: docs/fsm_data_20261224052528.md (미아 54노드 · 레이 66노드 100% 선언적 매핑)
// ※ 캐릭터별 하드코딩(if npcId === ...) 없이 범용 인터프리터가 해석할 수 있는 표준 데이터 계약

export const FSM_THRESHOLDS = {
  stabilityLow: 38,
  stabilityRecover: 44,
  corruptionHigh: 48,
  corruptionRecover: 42,
  affinityLow: -35,
  affinityHigh: 85,
  trustHigh: 80,
  trustMax: 100,
  vitalityLow: 35,
  lethalWindowTurns: 3
};

export const FSM_EVENTS = {
  QUEST_COMPLETED: 'QUEST_COMPLETED',
  QUEST_FAILED: 'QUEST_FAILED',
  RECEIVED_PLAYER_GIFT: 'RECEIVED_PLAYER_GIFT',
  RECEIVED_NPC_GIFT: 'RECEIVED_NPC_GIFT',
  RECEIVED_HIGH_AFFINITY_SOCIAL: 'RECEIVED_HIGH_AFFINITY_SOCIAL',
  RECEIVED_MINOR_DAMAGE: 'RECEIVED_MINOR_DAMAGE',
  RECEIVED_CRITICAL_SABOTAGE: 'RECEIVED_CRITICAL_SABOTAGE',
  DETECTED_TASTE_PROBE: 'DETECTED_TASTE_PROBE',
  WITNESSED_PEER_CRISIS: 'WITNESSED_PEER_CRISIS',
  DETECTED_PEER_HOSTILITY: 'DETECTED_PEER_HOSTILITY',
  LETHAL_WINDOW_RESOLVED: 'LETHAL_WINDOW_RESOLVED',
  PURIFIED_FROM_CORRUPTION: 'PURIFIED_FROM_CORRUPTION'
};

export const QUEST_TYPES = {
  COMFORT: 'comfort',
  TENSE: 'tense',
  CORRUPT: 'corrupt',
  MALICIOUS: 'malicious',
  PROBE_TASTE: 'probe_taste',
  PROBE_TASTE_REVENGE: 'probe_taste_revenge',
  GIFT_HIGHEST_POSITIVE: 'gift_highest_positive',
  HARM_TARGET: 'harm_target',
  LETHAL_TARGET: 'lethal_target',
  GIFT_CORRUPTED_PEER: 'gift_corrupted_peer'
};

export const ACTION_TYPES = {
  CARE_SOCIAL: 'CARE_SOCIAL',
  HIGH_AFFINITY_SOCIAL: 'HIGH_AFFINITY_SOCIAL',
  AUTONOMOUS_LETHAL: 'AUTONOMOUS_LETHAL',
  MATERIAL_REWARD_PLAYER: 'MATERIAL_REWARD_PLAYER',
  TRANSFER_B2_CARDKEY: 'TRANSFER_B2_CARDKEY',
  NEUTRAL_CHECKIN: 'NEUTRAL_CHECKIN'
};

const ALL_ACTIVE_STATES = ['CALM', 'TENSE', 'OBSESSED', 'CORRUPTED', 'MUTATED'];
const CORRUPT_STATES = ['OBSESSED', 'CORRUPTED', 'MUTATED'];

// =========================================================
// 공통 기본 폴백 규칙 (잔여 5인 및 신규 NPC 확장용)
// =========================================================
export const DEFAULT_FSM_RULE = {
  enabledV2: false,
  goal: null,
  vulnerability: {
    tag: 'personal_item',
    label: '개인 소지품',
    sabotageLog: '소지품이 어지럽혀진 흔적이 발견되었다.'
  },
  purifyRule: 'STANDARD',
  traits: {},
  watchers: [],
  cardkeyRule: { minTrust: 70, minConsecutiveQuests: 0, effects: [{ op: 'transferCardkey' }] },
  questPolicy: {
    CALM: [QUEST_TYPES.COMFORT],
    TENSE: [QUEST_TYPES.TENSE],
    OBSESSED: [QUEST_TYPES.CORRUPT],
    CORRUPTED: [QUEST_TYPES.CORRUPT],
    MUTATED: [QUEST_TYPES.CORRUPT]
  },
  questEffects: {
    [QUEST_TYPES.COMFORT]: {
      success: [{ stat: 'goalProgress', min: 2, max: 3 }, { stat: 'trust', min: 2, max: 4 }, { stat: 'stability', min: 1, max: 2 }],
      fail: [{ stat: 'stability', min: -3, max: -1 }, { stat: 'trust', min: -3, max: -1 }]
    },
    [QUEST_TYPES.TENSE]: {
      success: [{ stat: 'goalProgress', min: 2, max: 3 }, { stat: 'trust', min: 1, max: 3 }],
      fail: [{ stat: 'stability', min: -4, max: -2 }, { stat: 'trust', min: -3, max: -1 }]
    },
    [QUEST_TYPES.CORRUPT]: {
      success: [{ stat: 'goalProgress', min: 3, max: 4 }, { stat: 'corruption', min: 3, max: 5 }, { stat: 'trust', min: 1, max: 3 }],
      fail: [{ stat: 'stability', min: -4, max: -2 }, { stat: 'trust', min: -3, max: -1 }]
    }
  },
  eventHandlers: {
    [FSM_EVENTS.RECEIVED_NPC_GIFT]: [
      { states: ALL_ACTIVE_STATES, effects: [{ affinity: 'withActor', min: 2, max: 4 }, { stat: 'stability', min: 2, max: 4 }] }
    ],
    [FSM_EVENTS.RECEIVED_MINOR_DAMAGE]: [
      { states: ALL_ACTIVE_STATES, effects: [{ affinity: 'withActor', min: -4, max: -2 }, { stat: 'stability', min: -3, max: -1 }] }
    ],
    [FSM_EVENTS.RECEIVED_CRITICAL_SABOTAGE]: [
      { states: ALL_ACTIVE_STATES, effects: [{ stat: 'corruption', min: 15, max: 25 }, { stat: 'goalProgress', min: -35, max: -20 }] }
    ]
  },
  endings: []
};

// =========================================================
// 캐릭터별 선언적 FSM 규칙 테이블 (미아 303호 · 레이 302호 · 세라 1F 보조)
// =========================================================
export const CHARACTER_FSM_RULES = {
  // -------------------------------------------------------
  // 미아 (303호, N4) — 54노드 · 61엣지 완전 매핑
  // -------------------------------------------------------
  guest_303: {
    enabledV2: true,
    boardHeader: 'N4',
    goal: { id: 'hotel_map', label: '호텔 지도 완성', max: 100 },
    vulnerability: {
      tag: 'map_blueprint',
      label: '호텔 지도 도면',
      sabotageLog: '미아(303호)가 그려두던 호텔 지도 도면이 누군가에 의해 갈기갈기 찢겨 있었다.'
    },
    purifyRule: 'STRICT_NPC_ONLY', // N65(플레이어 단독 선물: 변동 없음) vs N72(타 NPC 선물: 침식 -3~4)
    traits: {
      CARE: {
        boardRefs: ['N93', 'N94', 'N110'],
        activeStates: ['CALM', 'IMMUNE_STAY'],
        triggers: ['HOSTILE_PEER', 'LOW_VITALITY_PEER'],
        action: ACTION_TYPES.CARE_SOCIAL,
        selfEffects: [{ stat: 'stability', min: 1, max: 2 }] // N110 잎사귀 보완
      },
      INTELLECT: {
        boardRefs: ['N52'],
        activeStates: CORRUPT_STATES,
        escalateChance: 0.50,
        targetRule: 'LOWEST_AFFINITY',
        action: ACTION_TYPES.AUTONOMOUS_LETHAL,
        effects: [{ op: 'enqueueLethalWindow', turns: FSM_THRESHOLDS.lethalWindowTurns }]
      }
    },
    watchers: [
      {
        id: 'mia_map_drop_10',
        boardRefs: ['N75', 'N76'],
        metric: 'goalDrop',
        step: 10,
        states: ALL_ACTIVE_STATES,
        effects: [
          { stat: 'corruption', min: 5, max: 8 },
          { stat: 'stability', min: -9, max: -6 }
        ]
      }
    ],
    cardkeyRule: {
      boardRefs: ['N107', 'N114', 'N118'],
      minTrust: FSM_THRESHOLDS.trustHigh,
      minConsecutiveQuests: 3,
      effects: [{ op: 'transferCardkey' }]
    },
    questPolicy: {
      CALM: [QUEST_TYPES.COMFORT],      // N92
      TENSE: [QUEST_TYPES.TENSE],       // N28
      OBSESSED: [QUEST_TYPES.MALICIOUS],// N53
      CORRUPTED: [QUEST_TYPES.MALICIOUS],
      MUTATED: [QUEST_TYPES.MALICIOUS]
    },
    questEffects: {
      [QUEST_TYPES.COMFORT]: {
        boardRefs: ['N92', 'N101', 'N108', 'N102', 'N109'],
        success: [{ stat: 'goalProgress', min: 1, max: 2 }, { stat: 'trust', min: 2, max: 4 }],
        fail: [{ stat: 'stability', min: -3, max: -1 }, { stat: 'trust', min: -3, max: -1 }]
      },
      [QUEST_TYPES.TENSE]: {
        boardRefs: ['N28', 'N29', 'N10', 'N27', 'N5'],
        success: [{ stat: 'goalProgress', min: 1, max: 2 }, { stat: 'stability', min: 2, max: 4 }, { stat: 'trust', min: 1, max: 2 }],
        fail: [{ stat: 'goalProgress', min: -2, max: -1 }, { stat: 'stability', min: -5, max: -2 }, { stat: 'trust', min: -4, max: -1 }]
      },
      [QUEST_TYPES.MALICIOUS]: {
        boardRefs: ['N53', 'N26', 'N17', 'N27', 'N5', 'N36'],
        success: [
          { stat: 'goalProgress', min: 3, max: 4 },
          { stat: 'trust', min: 1, max: 2 },
          { op: 'enqueueLethalWindow', turns: FSM_THRESHOLDS.lethalWindowTurns }
        ],
        fail: [{ stat: 'goalProgress', min: -2, max: -1 }, { stat: 'stability', min: -5, max: -2 }, { stat: 'trust', min: -4, max: -1 }]
      }
    },
    eventHandlers: {
      [FSM_EVENTS.RECEIVED_MINOR_DAMAGE]: [
        {
          boardRefs: ['N54', 'N37'],
          states: ALL_ACTIVE_STATES,
          effects: [
            { affinity: 'withActor', min: -2, max: -1 },
            { stat: 'stability', min: -2, max: -1 },
            { stat: 'goalProgress', min: -2, max: -1 }
          ]
        }
      ],
      [FSM_EVENTS.RECEIVED_CRITICAL_SABOTAGE]: [
        {
          boardRefs: ['N73', 'N91'],
          states: ALL_ACTIVE_STATES,
          effects: [
            { stat: 'corruption', min: 20, max: 40 },
            { stat: 'goalProgress', min: -80, max: -45 }
          ]
        }
      ],
      [FSM_EVENTS.RECEIVED_NPC_GIFT]: [
        {
          boardRefs: ['N55', 'N56'],
          states: ['CALM', 'TENSE', 'IMMUNE_STAY'],
          effects: [
            { affinity: 'withActor', min: 2, max: 3 },
            { stat: 'goalProgress', min: 1, max: 2 },
            { stat: 'stability', min: 2, max: 5 }
          ]
        },
        {
          boardRefs: ['N72', 'N71'],
          states: CORRUPT_STATES,
          effects: [
            { stat: 'corruption', min: -4, max: -3 },
            { affinity: 'withActor', min: 1, max: 2 }
          ]
        }
      ],
      [FSM_EVENTS.RECEIVED_PLAYER_GIFT]: [
        {
          boardRefs: ['N65', 'N51'],
          states: CORRUPT_STATES,
          effects: [{ op: 'grantSupplyToPlayer', itemId: 'almond_can' }] // 파라미터 변동 없음!
        }
      ],
      [FSM_EVENTS.LETHAL_WINDOW_RESOLVED]: [
        {
          boardRefs: ['N36', 'N35', 'N24'],
          whenOutcome: 'DEATH',
          effects: [
            { stat: 'goalProgress', min: 5, max: 6 },
            { stat: 'trust', min: 1, max: 3 }
          ]
        },
        {
          boardRefs: ['N36', 'N46', 'N45'],
          whenOutcome: 'SURVIVE',
          effects: [
            { stat: 'goalProgress', min: -2, max: -1 },
            { stat: 'stability', min: -4, max: -1 }
          ]
        }
      ],
      [FSM_EVENTS.PURIFIED_FROM_CORRUPTION]: [
        {
          boardRefs: ['N25', 'N16'],
          whenKillCountAtLeast: 1,
          effects: [{ op: 'triggerSuicide' }]
        },
        {
          boardRefs: ['N34', 'N23'],
          whenKillCountEquals: 0,
          effects: [{ op: 'returnToNormal' }]
        }
      ]
    },
    endings: [
      {
        id: 'MIA_TRUE_STAY',
        boardRefs: ['N115', 'N116'],
        priority: 1,
        terminalMode: 'individual',
        condition: { goalAtLeast: 100, minTrust: 100, requireMaxAffinityLivingPeer: true },
        title: '완성된 지도 · 영구 면역 잔류',
        effects: [{ op: 'grantPermanentImmunity' }]
      },
      {
        id: 'MIA_FORCED_CURTAIN_CALL',
        boardRefs: ['N82', 'N83', 'N90'],
        priority: 2,
        terminalMode: 'curtain_call',
        condition: { goalAtLeast: 100, states: CORRUPT_STATES },
        title: '강제 커튼콜 — 미아 엔딩',
        summary: '뒤틀린 집착으로 완성된 호텔 지도가 건물 전체의 통로를 덮어쓰기 시작했다. 미아는 당신과 유나를 데리고 영원히 끝나지 않는 노란 복도 속으로 막을 내린다.',
        effects: [{ op: 'forcedCurtainCall', endingId: 'MIA_FORCED_CURTAIN_CALL' }]
      },
      {
        id: 'MIA_DISTRUST_RESET',
        boardRefs: ['N48', 'N38'],
        priority: 3,
        terminalMode: 'individual',
        condition: { goalAtLeast: 100, states: ['TENSE'] },
        title: '불신 — 초기 스탯 리셋',
        effects: [{ op: 'resetToInitialStats' }]
      },
      {
        id: 'MIA_HEAL_HEROINE_VANISH',
        boardRefs: ['N84', 'N85'],
        priority: 4,
        terminalMode: 'individual',
        condition: { goalAtLeast: 100, states: ['CALM'] },
        title: '기억 회복 — 유나 대폭 회복 및 미아 실종',
        effects: [{ op: 'healHeroineLarge', amount: 45 }, { op: 'vanish' }]
      }
    ]
  },

  // -------------------------------------------------------
  // 레이 (302호, N1) — 66노드 · 70엣지 완전 매핑 (빈 노드 5종 provisional 표시)
  // -------------------------------------------------------
  guest_302: {
    enabledV2: true,
    boardHeader: 'N1',
    goal: { id: 'past_truth', label: '생전 회상 진행', max: 100 },
    vulnerability: {
      tag: 'memory_keepsake',
      label: '생전 추억·야간 관찰 메모',
      sabotageLog: '레이(302호)의 생전 추억 기록과 야간 관찰 메모가 처참하게 훼손되었다.'
    },
    purifyRule: 'STANDARD',
    traits: {
      SENSITIVE: {
        boardRefs: ['N40', 'N30'],
        activeStates: ['TENSE', 'CORRUPTED'],
        onTasteProbeEffects: [
          { stat: 'corruption', min: 1, max: 4 },
          { stat: 'goalProgress', min: -6, max: -1 }
        ]
      }
    },
    watchers: [
      {
        id: 'ray_memory_gain_20',
        boardRefs: ['N11', 'N18'],
        metric: 'goalGain',
        step: 20,
        states: ALL_ACTIVE_STATES,
        effects: [
          { stat: 'stability', min: -10, max: -10 },
          { affinity: 'aoeAll', min: -5, max: -5 }
        ]
      }
    ],
    cardkeyRule: {
      minTrust: 75,
      minConsecutiveQuests: 2,
      provisional: true,
      effects: [{ op: 'transferCardkey' }]
    },
    questPolicy: {
      CALM: [QUEST_TYPES.COMFORT, QUEST_TYPES.GIFT_HIGHEST_POSITIVE], // N41, N42
      TENSE: [QUEST_TYPES.TENSE],                                     // N58
      OBSESSED: [QUEST_TYPES.CORRUPT],                                // N106
      CORRUPTED: [QUEST_TYPES.CORRUPT, QUEST_TYPES.PROBE_TASTE_REVENGE], // N106, N88->N87->N96
      HOSTILE_TARGET: [QUEST_TYPES.PROBE_TASTE, QUEST_TYPES.HARM_TARGET] // N80->N69, N81
    },
    questEffects: {
      [QUEST_TYPES.COMFORT]: {
        boardRefs: ['N41', 'N19', 'N12', 'N20', 'N13'],
        // N12 오타 '화상 진행도' -> '회상 진행도'(goalProgress) 정규화
        success: [{ stat: 'goalProgress', min: 3, max: 4 }, { stat: 'trust', min: 1, max: 3 }, { stat: 'stability', min: 1, max: 2 }],
        fail: [{ stat: 'stability', min: -5, max: -1 }, { stat: 'corruption', min: 1, max: 2 }]
      },
      [QUEST_TYPES.GIFT_HIGHEST_POSITIVE]: {
        boardRefs: ['N42', 'N19', 'N12', 'N20', 'N13'],
        success: [{ stat: 'goalProgress', min: 3, max: 4 }, { stat: 'trust', min: 1, max: 3 }, { stat: 'stability', min: 1, max: 2 }],
        fail: [{ stat: 'stability', min: -5, max: -1 }, { stat: 'corruption', min: 1, max: 2 }]
      },
      [QUEST_TYPES.TENSE]: {
        boardRefs: ['N58', 'N67', 'N86', 'N57', 'N39'],
        provisional: true, // N86, N39 빈 노드 임시 표준값 (Task 09 확정)
        success: [{ stat: 'goalProgress', min: 2, max: 3 }, { stat: 'stability', min: 1, max: 3 }, { stat: 'trust', min: 1, max: 2 }],
        fail: [{ stat: 'stability', min: -4, max: -2 }, { stat: 'trust', min: -3, max: -1 }]
      },
      [QUEST_TYPES.CORRUPT]: {
        boardRefs: ['N106', 'N113', 'N120', 'N112', 'N119'],
        provisional: true, // N120, N119 빈 노드 임시 표준값 (Task 09 확정)
        success: [{ stat: 'goalProgress', min: 3, max: 5 }, { stat: 'corruption', min: 2, max: 4 }, { stat: 'trust', min: 1, max: 2 }],
        fail: [{ stat: 'stability', min: -4, max: -2 }, { stat: 'corruption', min: 2, max: 4 }, { stat: 'trust', min: -3, max: -1 }]
      },
      [QUEST_TYPES.PROBE_TASTE]: {
        boardRefs: ['N80', 'N69', 'N63', 'N44', 'N64', 'N33'],
        success: [
          { stat: 'trust', min: 1, max: 3 },
          { stat: 'stability', min: -4, max: -1 },
          { stat: 'goalProgress', min: 1, max: 3 },
          { op: 'unlockTasteOf' }
        ],
        fail: [{ stat: 'trust', min: -4, max: -1 }, { stat: 'goalProgress', min: -3, max: -1 }]
      },
      [QUEST_TYPES.PROBE_TASTE_REVENGE]: {
        boardRefs: ['N88', 'N87', 'N96', 'N95', 'N103', 'N104', 'N117'],
        provisional: true, // N117 빈 노드 임시 표준값 (Task 09 확정)
        success: [{ stat: 'trust', min: 1, max: 3 }, { op: 'unlockTasteOf' }],
        fail: [{ stat: 'trust', min: -3, max: -1 }, { stat: 'stability', min: -3, max: -1 }]
      },
      [QUEST_TYPES.HARM_TARGET]: {
        boardRefs: ['N80', 'N81', 'N70', 'N89', 'N99', 'N100'],
        success: [{ stat: 'corruption', min: -5, max: -3 }, { stat: 'goalProgress', min: 1, max: 2 }],
        fail: [{ stat: 'goalProgress', min: 4, max: 6 }]
      },
      [QUEST_TYPES.LETHAL_TARGET]: {
        boardRefs: ['N14', 'N8', 'N9', 'N15', 'N33'],
        success: [{ stat: 'trust', min: 3, max: 5 }, { stat: 'goalProgress', min: -4, max: -4 }],
        fail: [{ stat: 'trust', min: -4, max: -1 }, { stat: 'goalProgress', min: -3, max: -1 }]
      }
    },
    eventHandlers: {
      [FSM_EVENTS.RECEIVED_NPC_GIFT]: [
        {
          boardRefs: ['N88', 'N105', 'N111'],
          states: ['CORRUPTED', 'MUTATED'], // 안정 하한 + 타락 임계 양립 시 역설적 반응!
          effects: [
            { affinity: 'withActor', min: -8, max: -4 },
            { stat: 'stability', min: 3, max: 6 },
            { stat: 'goalProgress', min: 5, max: 6 }
          ]
        },
        {
          boardRefs: ['N61', 'N50', 'N43', 'N32'],
          states: ['CALM', 'TENSE', 'OBSESSED'],
          effects: [{ affinity: 'withActor', min: 3, max: 4 }],
          whenKnowsActorTaste: [
            { affinity: 'withActor', min: 4, max: 7 },
            { op: 'triggerHighAffinitySocial' } // 상대에게 대호감 교류(N6) 발신!
          ]
        }
      ],
      [FSM_EVENTS.RECEIVED_HIGH_AFFINITY_SOCIAL]: [
        {
          boardRefs: ['N6', 'N2'],
          states: ALL_ACTIVE_STATES,
          effects: [
            { affinity: 'withActor', min: 7, max: 9 },
            { stat: 'goalProgress', min: -8, max: -5 }
          ]
        }
      ],
      [FSM_EVENTS.WITNESSED_PEER_CRISIS]: [
        {
          boardRefs: ['N78', 'N77'],
          states: ['CALM', 'TENSE'],
          crisisKinds: ['DEAD', 'VANISHED', 'CORRUPTED'],
          effects: [
            { stat: 'goalProgress', min: 5, max: 7 },
            { stat: 'trust', min: -5, max: -3 }
          ]
        }
      ],
      [FSM_EVENTS.RECEIVED_MINOR_DAMAGE]: [
        {
          boardRefs: ['N68', 'N49', 'N62'], // N49 잎사귀도 N62급 효과로 보완 연결
          states: ALL_ACTIVE_STATES,
          effects: [
            { affinity: 'withActor', min: -5, max: -3 },
            { stat: 'goalProgress', min: -9, max: -4 }
          ]
        }
      ],
      [FSM_EVENTS.RECEIVED_CRITICAL_SABOTAGE]: [
        {
          boardRefs: ['N31', 'N21', 'N22', 'N14'],
          states: ALL_ACTIVE_STATES,
          effects: [
            { stat: 'corruption', min: 50, max: 60 },
            { stat: 'goalProgress', min: -70, max: -40 }
          ],
          whenKnowsActorTaste: [
            { op: 'triggerRetaliationQuest', questType: QUEST_TYPES.LETHAL_TARGET }
          ]
        }
      ],
      [FSM_EVENTS.DETECTED_TASTE_PROBE]: [
        {
          boardRefs: ['N40', 'N30'],
          states: ['TENSE', 'CORRUPTED'],
          effects: [
            { stat: 'corruption', min: 1, max: 4 },
            { stat: 'goalProgress', min: -6, max: -1 }
          ]
        }
      ]
    },
    endings: [
      {
        id: 'RAY_OBSESSION_ENDING',
        boardRefs: ['N97', 'N98'],
        priority: 1,
        terminalMode: 'curtain_call',
        condition: { states: ['TENSE', 'OBSESSED', 'CORRUPTED', 'MUTATED'], minPeerAffinity: FSM_THRESHOLDS.affinityHigh },
        title: '회상 포기, 집착 — 레이 엔딩',
        summary: '레이는 고통스러운 생전의 기억을 되찾기를 완전히 포기하고, 호텔 안에 남은 유일한 온기에 영원히 매달리기로 결심한다.',
        effects: [{ op: 'forcedCurtainCall', endingId: 'RAY_OBSESSION_ENDING' }]
      },
      {
        id: 'RAY_MEMORY_VANISH',
        boardRefs: ['N7', 'N3'],
        priority: 2,
        terminalMode: 'individual',
        condition: { goalAtLeast: 100 },
        title: '회상 100% — 레이 실종',
        effects: [{ op: 'vanish' }]
      }
    ]
  },

  // -------------------------------------------------------
  // 세라 (1F 프론트) — 중립 안부/선물 의뢰 보조
  // -------------------------------------------------------
  staff_front: {
    ...DEFAULT_FSM_RULE,
    enabledV2: true,
    isNeutralHelper: true,
    goal: { id: 'guest_ledger', label: '투숙객 안부 정리', max: 100 },
    vulnerability: {
      tag: 'front_ledger',
      label: '1F 프론트 숙박부',
      sabotageLog: '1F 프론트 숙박부의 최근 페이지가 뜯겨 나가 있었다.'
    },
    cardkeyRule: { minTrust: 65, minConsecutiveQuests: 2, effects: [{ op: 'transferCardkey' }] }
  }
};

export function getCharacterFsmRule(npcId) {
  return CHARACTER_FSM_RULES[npcId] || DEFAULT_FSM_RULE;
}
