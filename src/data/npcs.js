// 호텔 NPC 및 지하 개체 정의 + 초기 FSM 파라미터 + NPC간 초기 관계 행렬

export const NPC_DEFS = {
  heroine: {
    id: 'heroine',
    name: '유나',
    room: '404호',
    role: '동행인 (쇠약 상태)',
    sprite: './assets/char-heroine.png',
    aspect: 1662 / 2432,
    height: 1.92,
    mapId: 'hotel_4f',
    pos: { x: 1.15, z: -1.65 },
    canIssueQuest: false, // 유나는 휴식 중이며 의뢰를 내기보다 보살핌/물품 전달 대상
    initialParams: {
      trust: 78,
      stability: 54,
      corruption: 18,
      vitality: 48,
      grudgeLoad: 0,
      criticalStreak: 0
    },
    dialogues: {
      CALM: [
        '미안해… 모처럼 여행 왔는데 나만 이렇게 누워 있어서.',
        '지하에 내려갈 때는 무리하지 마. 조금이라도 이상하면 바로 올라와야 해.'
      ],
      TENSE: [
        '방금 벽 너머에서 누가 복도를 걷는 소리가 들렸어… 근데 발소리가 너무 일정했어.',
        '우리 정말 이 호텔에서 나갈 수 있는 거지? 창밖 거리가 어제랑 똑같아 보여.'
      ],
      OBSESSED: [
        '지하에서 가져다준 향기… 이상하게 마음이 놓여. 어쩌면 여기가 더 안전할지도 몰라.',
        '바깥 세상은 너무 시끄러웠잖아. 여기선 아무것도 서두르지 않아도 돼.'
      ],
      CORRUPTED: [
        '머릿속에서 형광등 소리가 멈추질 않아… 다른 투숙객들, 분명 뭔가 숨기고 있어.',
        '내가 약해진 건 이 호텔 때문이 아니야. 3층이나 프론트 쪽 사람들이 이상한 걸 끌어들인 거야.'
      ],
      MUTATED: [
        '후후… 이제 하나도 안 아파. 404호 벽지 무늬가 나를 지켜보고 있거든.',
        '너도 곧 익숙해질 거야. 내려가서 더 깊은 층의 소리를 가져와 줄래?'
      ]
    },
    deadNote: '404호 침대 위에 유나의 안경만이 가지런히 놓여 있다. 이불은 아직 미지근하지만 인기척은 없다.'
  },

  staff_front: {
    id: 'staff_front',
    name: '세라',
    room: '1F 프론트',
    role: '호텔 프론트 직원',
    sprite: './assets/char-staff-front.png',
    aspect: 1662 / 2432,
    height: 1.96,
    mapId: 'lobby',
    pos: { x: 0.0, z: -4.2 },
    canIssueQuest: true,
    initialParams: {
      trust: 52,
      stability: 68,
      corruption: 22,
      vitality: 84,
      grudgeLoad: 0,
      criticalStreak: 0
    },
    dialogues: {
      CALM: [
        '어서 오세요, 404호 손님. 오늘도 객실과 로비에는 큰 이상이 없습니다.',
        '지하 엘리베이터는 오전 10시 점검 시간대에만 운행됩니다. 필요한 비품이 있으면 언제든 말씀해 주세요.'
      ],
      TENSE: [
        '최근 3층과 고층 사이에서 다툼 소리가 들렸다는 제보가 있었습니다. 다들 지쳐서 예민해지신 것 같아요.',
        '바깥 도로로 나가셔도 호텔 앞으로 되돌아오는 현상… 저도 몇 번이나 확인했지만 아직 원인을 모르겠어요.'
      ],
      OBSESSED: [
        '지하에서 올라오는 미지근한 공기 냄새에 익숙해진 건지, 요즘은 밤새 깨어 있어도 피곤하지 않네요.',
        '손님께서 가져오시는 물품들이 오래된 호텔 비품 대장과 묘하게 겹쳐 보여서… 자꾸 들여다보게 됩니다.'
      ],
      CORRUPTED: [
        '다들 저를 의심하는 눈초리로 보는 것 같아요… 저도 똑같이 이곳에 갇혀 있는 사람일 뿐인데.',
        '숙박부 이름을 지워도 다음 날이면 다시 적혀 있어요. 누군가 일부러 장난치는 게 틀림없어요.'
      ],
      MUTATED: [
        '체크인도 체크아웃도… 이제는 몇 년째 같은 날짜만 적고 있는 기분이에요.',
        '프론트 종소리가 지하 깊숙한 곳에서도 들려와요. 손님도 들리시나요?'
      ]
    },
    deadNote: '프론트 데스크에 숙박부만 펼쳐져 있다. 마지막 페이지에 잉크가 번져 읽을 수 없다.'
  },

  guest_302: {
    id: 'guest_302',
    name: '레이',
    room: '302호',
    role: '3층 투숙객',
    sprite: './assets/char-guest-302.png',
    aspect: 1664 / 2448,
    height: 1.96,
    mapId: 'hotel_3f',
    pos: { x: -3.2, z: -1.4 },
    canIssueQuest: true,
    initialParams: {
      trust: 45,
      stability: 54,
      corruption: 20,
      vitality: 82,
      grudgeLoad: 0,
      criticalStreak: 0
    },
    dialogues: {
      CALM: [
        '흥, 404호 녀석이냐. 지하에 내려갈 배짱이 있다면 내 부탁도 하나 들어주지 그래.',
        '맞은편 303호 녀석, 밤마다 종이 넘기는 소리가 묘하게 거슬린단 말이야.'
      ],
      TENSE: [
        '야, 복도 불빛이 아까보다 어두워진 것 같지 않냐? 누군가 내 방 앞을 기웃거렸어.',
        '쓸데없는 짓 말고 확실한 증거만 가져와. 이 호텔에서 믿을 건 눈앞의 사실뿐이야.'
      ],
      OBSESSED: [
        '네가 가져다준 지하 물건, 꽤 쓸만하더군. 이걸 쥐고 있으면 머리가 맑아지는 기분이야.',
        '어쩌면 갇힌 게 아니라 선택받은 걸지도 모르지. 하하, 좀 웃기나?'
      ],
      CORRUPTED: [
        '확실해. 이 층에서 제일 먼저 치워야 할 녀석이 누군지 이제 알겠어.',
        '내 부탁을 무시하고 딴 녀석 편을 든다면… 나도 가만히 있진 않을 거다.'
      ],
      MUTATED: [
        '하하하… 벽 너머 형광등이 내 이름을 부르더군. 이젠 나가지 않아도 상관없어.',
        '네 동행인도 곧 나와 같은 목소리를 듣게 될 거다.'
      ]
    },
    deadNote: '302호 문이 반쯤 열린 채 비어 있다. 바닥에 검은 넥타이 한 가닥만 떨어져 있다.'
  },

  guest_303: {
    id: 'guest_303',
    name: '미아',
    room: '303호',
    role: '3층 투숙객',
    sprite: './assets/char-guest-303.png',
    aspect: 1662 / 2432,
    height: 1.88,
    mapId: 'hotel_3f',
    pos: { x: 3.2, z: -1.4 },
    canIssueQuest: true,
    initialParams: {
      trust: 56,
      stability: 64,
      corruption: 15,
      vitality: 78,
      grudgeLoad: 0,
      criticalStreak: 0
    },
    dialogues: {
      CALM: [
        '안녕하세요, 404호 분이시죠? 유나 씨 몸은 좀 괜찮아지셨나요?',
        '저는 이 호텔 구조를 기록하고 있어요. 지하에 내려가시면 작은 단서라도 알려주세요.'
      ],
      TENSE: [
        '302호 쪽에서 요즘 저를 보는 눈빛이 차가워졌어요… 제가 뭘 잘못한 걸까요.',
        '밤에 엘리베이터가 아무도 안 탔는데 3층에 멈추곤 해요. 조심하세요.'
      ],
      OBSESSED: [
        '지하에서 가져오신 그 물건, 책장 옆에 두니까 문장들이 저절로 읽히는 기분이에요.',
        '조금 이상하긴 하지만… 이렇게 포근한 기분은 오랜만이에요.'
      ],
      CORRUPTED: [
        '저를 의심하는 사람들은 다들 지하의 소리를 못 들어서 그래요. 먼저 손을 써야 해요.',
        '기록을 완성하려면 누군가는 희생해야 해요. 이해해 주실 거죠?'
      ],
      MUTATED: [
        '책의 빈 페이지가 스스로 채워지고 있어요. 303호에도 노란 카펫이 자라나기 시작했답니다.',
        '우후후… 다음 장에는 당신 이름이 적혀 있어요.'
      ]
    },
    deadNote: '303호 문 앞에 찢어진 노트가 흩어져 있다. 마지막 줄에 "문 너머에 발소리가 멈췄다"라고 적혀 있다.'
  },

  guest_402: {
    id: 'guest_402',
    name: '루나',
    room: '402호',
    role: '4층 투숙객 (겨울 여행객)',
    sprite: './assets/char-guest-402.png',
    aspect: 1662 / 2432,
    height: 1.88,
    mapId: 'hotel_4f',
    pos: { x: 0.4, z: -1.1 },
    canIssueQuest: true,
    initialParams: {
      trust: 62,
      stability: 66,
      corruption: 14,
      vitality: 86,
      grudgeLoad: 0,
      criticalStreak: 0
    },
    dialogues: {
      CALM: [
        '안녕! 같은 4층 이웃이네! 나는 겨울 축제를 보러 왔다가 여기 묵게 된 루나야!',
        '바깥이 계속 밤처럼 어둡고 눈도 안 오지만… 그래도 따뜻한 코코아만 있으면 버틸 만해. 혹시 지하에 가면 재밌는 물건 있나 봐줄래?'
      ],
      TENSE: [
        '저기… 어제 밤에 4층 복도 끝 계단 쪽에서 누군가 뛰어 올라가는 소리가 들렸어. 기분 탓이겠지?',
        '패딩을 껴입어도 이상하게 발끝이 시려워… 창밖 건물 불빛이 어제랑 똑같은 위치에서 안 바뀌는 것 같아.'
      ],
      OBSESSED: [
        '네가 지하에서 가져다준 거, 방 안에 두니까 포근한 겨울 난로 옆에 있는 기분이야!',
        '굳이 바깥으로 나갈 필요가 있을까? 여기선 아무도 서두르라고 재촉하지 않잖아.'
      ],
      CORRUPTED: [
        '웃고 있지만 다들 뭔가 숨기고 있어… 5층이랑 7층 사람들이 복도 공기를 차갑게 만드는 게 분명해.',
        '나를 방해하는 애들은 조용히 치워야 해. 지하에서 필요한 걸 가져와 줄 거지?'
      ],
      MUTATED: [
        '후후, 이젠 코트도 필요 없어. 노란 벽지 너머가 훨씬 따뜻하거든.',
        '너도 같이 내려가자. 눈 대신 형광등 가루가 내리는 곳으로 말이야.'
      ]
    },
    deadNote: '402호 의자 위에 하늘색 털 패딩이 고이 접혀 있다. 주머니 속 여행 티켓은 날짜가 하얗게 지워져 있다.'
  },

  guest_504: {
    id: 'guest_504',
    name: '노아',
    room: '504호',
    role: '5층 투숙객 (기록 수집가)',
    sprite: './assets/char-guest-504.png',
    aspect: 1662 / 2432,
    height: 1.82,
    mapId: 'hotel_5f',
    pos: { x: -0.35, z: -1.05 },
    canIssueQuest: true,
    initialParams: {
      trust: 46,
      stability: 50,
      corruption: 21,
      vitality: 74,
      grudgeLoad: 0,
      criticalStreak: 0
    },
    dialogues: {
      CALM: [
        '앗… 5층까지 올라오셨군요. 저는 504호에 머무는 노아예요. 놀라게 했다면 죄송해요.',
        '이 호텔 틈새랑 배관 소리를 기록하고 있어요. 지하에 내려가실 일 있으면… 작은 부탁 하나만 들어주실 수 있을까요?'
      ],
      TENSE: [
        '지하에서 올라오는 웅웅거림이 5층 바닥까지 울려요… 특히 밤에는 발밑에서 뭔가 긁는 것 같아요.',
        '프론트 쪽은 지하 이야기를 꺼내면 눈빛이 바뀌어요. 조심해서 움직이는 편이 좋겠어요.'
      ],
      OBSESSED: [
        '가져다주신 물건을 허리 주머니에 넣고 있으면… 어쩐지 무서움이 싹 사라져요.',
        '어두운 구석이 예전처럼 무섭지 않아요. 오히려 저를 감싸주는 느낌이에요.'
      ],
      CORRUPTED: [
        '다른 층 투숙객들이 제 기록을 훔쳐보려 했어요… 가만히 있으면 제가 당할 거예요.',
        '더 깊은 지하의 물건이 필요해요. 먼저 손을 써야 저도 살아남을 수 있어요.'
      ],
      MUTATED: [
        '…들려요? 지하 B2 타일 너머에서 제 이름을 부르는 소리요. 이제 숨지 않아도 돼요.',
        '504호 문은 열어둘게요. 당신도 어둠에 익숙해지면 내려와요.'
      ]
    },
    deadNote: '504호 바닥에 낡은 가죽 파우치가 열려 있다. 안에는 젖은 노란 벽지 조각과 지워진 약도 몇 장만 남아 있다.'
  },

  guest_701: {
    id: 'guest_701',
    name: '하나',
    room: '701호',
    role: '7층 장기 투숙객',
    sprite: './assets/char-guest-701.png',
    aspect: 1662 / 2432,
    height: 1.90,
    mapId: 'hotel_7f',
    pos: { x: 0.0, z: -2.4 },
    canIssueQuest: true,
    initialParams: {
      trust: 50,
      stability: 48,
      corruption: 24,
      vitality: 76,
      grudgeLoad: 0,
      criticalStreak: 0
    },
    dialogues: {
      CALM: [
        '아… 저, 7층까지 올라오실 줄은 몰랐어요. 며칠째 여기 머물고 있는 하나예요.',
        '창밖을 내려다보면 도시는 그대로인데, 차가 한 대도 안 지나가요. 무섭지 않으세요?'
      ],
      TENSE: [
        '프론트 직원분… 웃고 계시지만 우리를 내보낼 생각이 없는 것 같아요.',
        '지하에 내려가면 노란 방 말고 더 어두운 타일 구역이 있대요. 거기엔 무언가 돌아다닌대요…'
      ],
      OBSESSED: [
        '가져다주신 물건을 안고 있으면 이상하게 눈물이 멈춰요. 여긴 나쁜 곳이 아닐지도 몰라요.',
        '계속 저를 도와주실 거죠? 다른 사람들보다 당신이 제일 믿음직해요.'
      ],
      CORRUPTED: [
        '다들 거짓말을 하고 있어요. 프론트도, 3층 사람들도… 나를 여기 가둔 게 분명해.',
        '부탁이에요. 저들이 먼저 움직이기 전에 지하의 것을 가져다주세요.'
      ],
      MUTATED: [
        '귀가 길어진 기분이 들 정도로 지하의 웅웅거림이 잘 들려요… 거기서 누가 저를 불러요.',
        '701호 창문은 이제 열리지 않아도 돼요. 지하로 내려가는 문이 진짜 출구니까요.'
      ]
    },
    deadNote: '701호 창문이 미세하게 열려 있고, 갈색 카디건 한 벌이 의자 위에 덩그러니 걸려 있다.'
  }
};

// NPC 간 초기 관계 행렬 (-100 ~ +100)
export const INITIAL_AFFINITY = {
  heroine:     { staff_front: 5,   guest_302: -5,  guest_303: 18,  guest_402: 14,  guest_504: 8,   guest_701: 10 },
  staff_front: { heroine: 5,       guest_302: 4,   guest_303: 10,  guest_402: 6,   guest_504: -12, guest_701: -16 },
  guest_302:   { heroine: -4,      staff_front: 2, guest_303: -18, guest_402: -6,  guest_504: 4,   guest_701: -8 },
  guest_303:   { heroine: 18,      staff_front: 8, guest_302: -15, guest_402: 12,  guest_504: 16,  guest_701: 12 },
  guest_402:   { heroine: 14,      staff_front: 6, guest_302: -6,  guest_303: 12,  guest_504: 6,   guest_701: 4 },
  guest_504:   { heroine: 8,       staff_front: -12, guest_302: 4, guest_303: 16,  guest_402: 6,   guest_701: 10 },
  guest_701:   { heroine: 10,      staff_front: -20, guest_302: -10, guest_303: 10, guest_402: 4,  guest_504: 10 }
};

// 지하 백룸 배회/추적 개체 정의
export const ENTITY_DEVIL = {
  id: 'devil_a',
  name: '검은 토끼 (지하 개체)',
  sprite: './assets/char-devil-a.png',
  aspect: 1662 / 2432,
  height: 2.02
};

// =========================================================
// 2계층 행동 배선 스키마 (Task 05: 미아 303호 · 레이 302호 2인 수직 슬라이스 + 세라 중립 보조)
// =========================================================
export const DEFAULT_BEHAVIOR_PROFILE = {
  enabledInPrototype: false,
  goal: null,
  vulnerability: {
    tag: 'personal_item',
    label: '개인 소지품',
    sabotageLog: '소지품이 어지럽혀진 흔적이 발견되었다.',
    stabilityHit: -12,
    corruptionHit: 8,
    goalHit: -5
  },
  uniqueActions: [],
  passives: { intellectEscalateChance: 0 },
  corruptBias: { toPlayer: 'STANDARD', hostileWeight: 1.0 },
  purifyRule: 'STANDARD',       // 'STANDARD' | 'STRICT_NPC_ONLY'
  postPurifyRule: 'NONE',       // 'NONE' | 'SUICIDE_IF_KILL_COUNT'
  b2CardkeyCondition: { type: 'trust', threshold: 70 },
  publicSlots: ['lobby']
};

export const NPC_BEHAVIOR_PROFILES = {
  guest_303: {
    enabledInPrototype: true,
    goal: { id: 'hotel_map', label: '호텔 지도 완성', stepPct: 20 },
    vulnerability: {
      tag: 'map_blueprint',
      label: '호텔 지도 도면',
      sabotageLog: '미아(303호)가 그려두던 호텔 지도 도면이 누군가에 의해 찢겨 흩어졌다.',
      stabilityHit: -18,
      corruptionHit: 14,
      goalHit: -10
    },
    uniqueActions: ['CARE_RECONCILE'],
    passives: {
      // [지성] 타락 시 악의적 행동 선택 시 50% 확률로 취향 캐내기/일반 방해를 덮어쓰고 치명 행동으로 승격
      intellectEscalateChance: 0.50
    },
    corruptBias: { toPlayer: 'SUPPLY_HELP', hostileWeight: 1.85 },
    purifyRule: 'STRICT_NPC_ONLY',        // 타락 시 플레이어 직접 선물로 침식도 0 감소 (타 NPC 교류/선물 의뢰만 유효)
    postPurifyRule: 'SUICIDE_IF_KILL_COUNT', // 살해 이력 보유 상태로 타락 해제 시 히든 자살 배드엔딩
    b2CardkeyCondition: { type: 'trust', threshold: 70 },
    publicSlots: ['hotel_3f', 'lobby', 'backroom_b1']
  },

  guest_302: {
    enabledInPrototype: true,
    goal: { id: 'past_truth', label: '생전 기억·기록 추적', stepPct: 20 },
    vulnerability: {
      tag: 'obs_notes',
      label: '3층 야간 관찰 메모',
      sabotageLog: '레이(302호)의 야간 관찰 메모가 누군가에 의해 찢기고 잉크로 덮였다.',
      stabilityHit: -16,
      corruptionHit: 12,
      goalHit: -10
    },
    uniqueActions: [],
    passives: { intellectEscalateChance: 0 },
    corruptBias: { toPlayer: 'COERCE', hostileWeight: 1.45 },
    purifyRule: 'STANDARD',
    postPurifyRule: 'NONE',
    b2CardkeyCondition: { type: 'trust', threshold: 68 },
    publicSlots: ['hotel_3f', 'lobby']
  },

  staff_front: {
    enabledInPrototype: true,
    isNeutralHelper: true, // 2인 테스트 중 레이 사망 시에도 미아 타락 해제 경로를 열 수 있는 중립 교류 보조
    goal: { id: 'guest_ledger', label: '투숙객 안부 정리', stepPct: 20 },
    vulnerability: {
      tag: 'front_ledger',
      label: '1F 프론트 숙박부',
      sabotageLog: '1F 프론트 숙박부의 최근 페이지가 뜯겨 나가 있었다.',
      stabilityHit: -14,
      corruptionHit: 10,
      goalHit: -5
    },
    uniqueActions: ['NEUTRAL_GIFT_OFFER'],
    passives: { intellectEscalateChance: 0 },
    corruptBias: { toPlayer: 'STANDARD', hostileWeight: 0.7 },
    purifyRule: 'STANDARD',
    postPurifyRule: 'NONE',
    b2CardkeyCondition: { type: 'trust', threshold: 65 },
    publicSlots: ['lobby']
  }
};

export function getBehaviorProfile(npcId) {
  return NPC_BEHAVIOR_PROFILES[npcId] || DEFAULT_BEHAVIOR_PROFILE;
}

// 동적 위치 배치(방문/외출/B1 조우) 및 최근 교류·사건(도면 훼손/화해)에 따른 상황 인식 대사 선택
export function getContextualDialogue(npcId, state) {
  const rec = state?.fsm?.npcs?.[npcId];
  const loc = state?.npcLocations?.[npcId];
  if (!rec || !loc) return null;

  const isCorrupt = rec.state === 'OBSESSED' || rec.state === 'CORRUPTED' || rec.state === 'MUTATED';
  const rayToMia = state.fsm.affinity?.guest_302?.guest_303 ?? -18;
  const miaToRay = state.fsm.affinity?.guest_303?.guest_302 ?? -15;
  const miaInRayRoom = state.npcLocations?.guest_303?.mapId === 'room_302' && state.fsm.npcs?.guest_303?.state !== 'DEAD';
  const rayInMiaRoom = state.npcLocations?.guest_302?.mapId === 'room_303' && state.fsm.npcs?.guest_302?.state !== 'DEAD';

  // 1) 미아(303호) 상황 인식 대사
  if (npcId === 'guest_303') {
    if (loc.mapId === 'room_302') {
      if (isCorrupt) {
        return {
          greeting: '레이 씨 방에 잠깐 볼일이 있어서 들렀어요. 신경 쓰지 않으셔도 돼요… 금방 정리될 일이니까요.',
          followup: '302호 구조를 가까이서 보니 제 지도 도면과 딱 맞아떨어지더군요. 이제 곧 끝이 보여요.'
        };
      }
      if (rayToMia >= -5) {
        return {
          greeting: '어머, 302호까지 오셨군요! 요즘 레이 씨와 서먹해서 먼저 찾아와 이야기를 나눴어요. 막상 대화해 보니 꽤 솔직한 분이시더라고요.',
          followup: '종이 넘기는 소리가 거슬렸던 것도 오해가 조금 풀렸어요. 서로 갇혀 있는 처지인데 잘 지내는 편이 낫잖아요.'
        };
      }
      return {
        greeting: '레이 씨가 요즘 저를 경계하시는 것 같아서… 오해를 풀어 보려고 제가 먼저 302호에 찾아왔어요.',
        followup: '아직은 조금 차가우시지만, 그래도 문전박대는 안 하시더라고요. 천천히 이야기를 나눠 보려 해요.'
      };
    }

    if (loc.mapId === 'backroom_b1') {
      if (isCorrupt) {
        return {
          greeting: '지하 B1에서 마주쳤네요… 반가워요. 이 노란 복도 구석구석을 도면에 다 채워 넣으면 이제 아무도 도망칠 필요 없을 거예요.',
          followup: '당신과 유나 씨만은 안전한 곳으로 안내해 드릴게요. 다른 사람들 일은 신경 쓰지 마세요.'
        };
      }
      return {
        greeting: '앗, 404호 분! 지하 B1에서 마주칠 줄은 몰랐어요. 저는 이 구역 통로와 방 배치를 호텔 지도에 옮겨 적고 있었답니다.',
        followup: '남쪽 방들은 창문 너머로 어두운 외벽이 바로 붙어 있어서 방향 감각을 잃기 쉬워요. 조심해서 이동하세요!'
      };
    }

    if (loc.mapId === 'lobby') {
      return {
        greeting: '방에만 있으려니 답답해서 1층 로비로 잠깐 내려왔어요. 세라 씨랑 호텔 층별 구조 이야기를 나누고 있었답니다.',
        followup: '로비 소파 쪽에서 복도 사람들을 지켜보고 있으면 의외로 눈에 띄는 게 많아요.'
      };
    }

    if ((rec.sabotagedCount || 0) > 0) {
      return {
        greeting: isCorrupt
          ? '누군가 제 방에 들어와 지도 도면을 찢어 놨더군요… 누가 그랬는지 짐작은 가요. 이젠 가만히 당하고만 있지 않겠어요.'
          : '저기… 방 바닥 보셨나요? 제가 공들여 그리던 호텔 지도 도면이 찢겨 있었어요. 대체 누가 이런 짓을…',
        followup: '지도 진행도가 조금 뒤로 밀려 버렸어요. 다시 복구하려면 지하 단서가 더 필요해요.'
      };
    }
  }

  // 2) 레이(302호) 상황 인식 대사
  if (npcId === 'guest_302') {
    if (miaInRayRoom && loc.mapId === 'room_302') {
      if (rayToMia <= -30 || isCorrupt) {
        return {
          greeting: '흥, 보시다시피 303호 녀석이 제 발로 기어들어 왔더군. 화해니 뭐니 떠들지만 뭘 캐내려는 건지 영 찜찜해.',
          followup: '내 방까지 들어와 기웃거리는 게 마음에 안 들어. 네가 보기엔 저 녀석, 정말 순수한 것 같냐?'
        };
      }
      if (rayToMia >= -5) {
        return {
          greeting: '아, 마침 303호 미아가 차라도 한잔하자며 찾아와서 얘기 좀 나누고 있었어. 생각보다 쓸데없는 소리를 하는 녀석은 아니더군.',
          followup: '밤에 들리던 종이 소리도 지도 정리하느라 그런 거였다나… 뭐, 적어도 등 뒤에서 칼 꽂을 타입은 아닌 것 같아.'
        };
      }
      return {
        greeting: '어이, 놀랐냐? 303호 녀석이 갑자기 오해를 풀자며 내 방에 찾아왔어. 귀찮긴 한데 일단 얘기는 들어주고 있는 중이야.',
        followup: '아직 완전히 믿는 건 아니야. 그래도 대놓고 적대하는 것보단 서로 정보라도 맞추는 편이 낫겠지.'
      };
    }

    if (loc.mapId === 'hotel_3f') {
      return {
        greeting: '복도 쪽 인기척이 거슬려서 직접 나와 살펴보고 있었어. 밤마다 누군가 303호와 내 방 앞을 서성이는 것 같단 말이지.',
        followup: '3층 복도 끝 나선형 계단 쪽이 유난히 어둡더군. 내려갈 일 있으면 조심해.'
      };
    }

    if (rayInMiaRoom && loc.mapId === 'room_303') {
      return {
        greeting: '303호에 잠깐 확인할 게 있어서 들렀어. 어차피 다들 같은 층에 갇혀 있으니까.',
        followup: '이 방 책장이랑 도면, 생각보다 꼼꼼하게 정리해 뒀더군.'
      };
    }

    if ((rec.sabotagedCount || 0) > 0) {
      return {
        greeting: '젠장, 내 야간 관찰 메모에 누군가 잉크를 쏟아 놨어. 이 방에 들어올 만한 녀석은 뻔하지 않나…',
        followup: '누가 내 기록을 망쳤는지 반드시 알아낼 거다.'
      };
    }
  }

  // 3) 세라(1F)가 타인 방에 안부 선물 방문 중인 경우
  if (npcId === 'staff_front' && loc.mapId !== 'lobby') {
    const hostName = loc.targetId ? (NPC_DEFS[loc.targetId]?.name || '투숙객') : '투숙객';
    return {
      greeting: `${hostName} 씨 안부가 걱정되어서 잠시 직접 올라와 인사를 나누고 있었어요. 프론트는 잠시 비워 두었지만 금방 내려갈 거예요.`,
      followup: '다들 조금씩 지쳐 가시는 것 같아, 이렇게 얼굴 보고 안부라도 전하는 게 중요하더라고요.'
    };
  }

  // 4) 최근 화해 이력 언급 (미아와 레이 사이가 실제로 풀렸을 때 자기 방에서도 체감!)
  if (npcId === 'guest_303' && rayToMia > -15 && miaToRay > -12 && state.day >= 2 && !isCorrupt) {
    return {
      greeting: '요즘은 302호 레이 씨랑도 전보다 한결 편하게 인사하고 지내요. 먼저 다가가 보길 잘한 것 같아요.',
      followup: '호텔 구조 지도도 조금씩 윤곽이 잡혀 가고 있어요. 지하 단서를 찾으면 꼭 알려 주세요.'
    };
  }

  return null;
}
