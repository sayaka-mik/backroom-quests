// 지하 백룸 회수 물품, 키 아이템 및 전달 시 파라미터 효과 정의

export const ITEM_TYPES = {
  RELIC: 'relic',       // 의뢰 회수품 (누구에게나 전달/사용 가능)
  KEY: 'key',           // 메트로배니아 구역 해금 아이템
  SUPPLY: 'supply'      // 플레이어 HP/SAN 회복 소모품
};

export const ITEMS = {
  // === 쾌적-정상 (comfort_normal) ===
  pure_water: {
    id: 'pure_water',
    name: '미개봉 생수팩',
    type: ITEM_TYPES.RELIC,
    category: 'comfort_normal',
    useTag: 'safe',
    tier: 'b1',
    desc: '지하 자판기 구석에서 발견한 이상할 정도로 차가운 생수. 라벨 날짜가 지워져 있다.',
    effectsOnRecipient: { trust: 5, stability: 4, corruption: -2, vitality: 4 },
    effectsOnHeroine: { trust: 4, stability: 4, corruption: -2, vitality: 4 }
  },
  silver_bookmark: {
    id: 'silver_bookmark',
    name: '은빛 책갈피',
    type: ITEM_TYPES.RELIC,
    category: 'comfort_normal',
    useTag: 'safe',
    tier: 'b1',
    desc: '노란 카펫 틈에 끼어 있던 얇은 금속 책갈피. 오래된 도서관 냄새가 난다.',
    effectsOnRecipient: { trust: 5, stability: 5, corruption: -2, vitality: 1 },
    effectsOnHeroine: { trust: 3, stability: 4, corruption: -1, vitality: 2 }
  },
  warm_bulb: {
    id: 'warm_bulb',
    name: '예비 백열전구',
    type: ITEM_TYPES.RELIC,
    category: 'comfort_normal',
    useTag: 'dual', // 양용: 정상 조명으로 쓰거나 깨뜨려 해악 용도로 전용 가능
    tier: 'b1',
    desc: '백룸의 창백한 형광등과 달리 따뜻한 주황빛을 내는 새 전구. 유리가 꽤 얇다.',
    effectsOnRecipient: { trust: 5, stability: 4, corruption: -3, vitality: 2 },
    effectsOnHeroine: { trust: 3, stability: 5, corruption: -2, vitality: 3 }
  },
  b2_elixir: {
    id: 'b2_elixir',
    name: '심층 정제 아몬드 원액',
    type: ITEM_TYPES.RELIC,
    category: 'comfort_normal',
    useTag: 'safe',
    tier: 'b2',
    desc: '지하 B2 배관실에서만 회수되는 맑은 유리병 원액. 유나의 쇠약을 크게 진정시킨다.',
    effectsOnRecipient: { trust: 7, stability: 7, corruption: -4, vitality: 8 },
    effectsOnHeroine: { trust: 6, stability: 7, corruption: -5, vitality: 10 }
  },

  // === 쾌적-타락 (comfort_corrupt) ===
  amber_tea: {
    id: 'amber_tea',
    name: '호박색 찻잎 깡통',
    type: ITEM_TYPES.RELIC,
    category: 'comfort_corrupt',
    useTag: 'dual',
    tier: 'b1',
    desc: '뚜껑을 열면 달콤한 꽃향기가 나며 잠시 현실의 피로가 씻기는 듯하다.',
    effectsOnRecipient: { trust: 6, stability: 4, corruption: 6, vitality: -1 },
    effectsOnHeroine: { trust: 4, stability: 6, corruption: 7, vitality: 3 }
  },
  lullaby_box: {
    id: 'lullaby_box',
    name: '태엽 오르골',
    type: ITEM_TYPES.RELIC,
    category: 'comfort_corrupt',
    useTag: 'dual',
    tier: 'b2',
    desc: '거꾸로 재생되는 듯한 자장가가 흘러나온다. 들으면 묘하게 안심이 된다.',
    effectsOnRecipient: { trust: 6, stability: 5, corruption: 7, vitality: -1 },
    effectsOnHeroine: { trust: 5, stability: 6, corruption: 8, vitality: 2 }
  },

  // === 긴장-정상 (tense_normal) ===
  maintenance_log: {
    id: 'maintenance_log',
    name: '지하 설비 점검표',
    type: ITEM_TYPES.RELIC,
    category: 'tense_normal',
    useTag: 'safe',
    tier: 'b1',
    desc: '호텔 건축 당시 지하 증축 기록이 적힌 젖은 서류철. 객실 번호가 여럿 표시되어 있다.',
    effectsOnRecipient: { trust: 5, stability: -2, corruption: -2, vitality: 1 },
    effectsOnHeroine: { trust: 2, stability: -3, corruption: -2, vitality: 0 }
  },
  emergency_radio: {
    id: 'emergency_radio',
    name: '무전기 수신기',
    type: ITEM_TYPES.RELIC,
    category: 'tense_normal',
    useTag: 'dual',
    tier: 'b2',
    desc: '잡음 사이로 호텔 복도 소리가 들리는 휴대용 수신기. 경계심을 높인다.',
    effectsOnRecipient: { trust: 5, stability: -3, corruption: -3, vitality: 2 },
    effectsOnHeroine: { trust: 2, stability: -4, corruption: -1, vitality: 0 }
  },

  // === 긴장-타락 / 앙심 (tense_corrupt) ===
  whisper_tape: {
    id: 'whisper_tape',
    name: '속삭임 카세트테이프',
    type: ITEM_TYPES.RELIC,
    category: 'tense_corrupt',
    useTag: 'harmful',
    tier: 'b1',
    desc: '낮은 잡음과 객실 문 두드리는 소리가 뒤섞여 녹음된 오래된 검은 테이프.',
    effectsOnRecipient: { trust: 6, stability: -5, corruption: 7, vitality: -2 },
    effectsOnHeroine: { trust: -3, stability: -7, corruption: 8, vitality: -4 }
  },
  crimson_talisman: {
    id: 'crimson_talisman',
    name: '붉은 벽지 조각',
    type: ITEM_TYPES.RELIC,
    category: 'tense_corrupt',
    useTag: 'harmful',
    tier: 'b2',
    desc: 'B2 배관실에서 뜯어낸 축축한 붉은 벽지. 뒷면에 희미한 숫자가 적혀 있다.',
    effectsOnRecipient: { trust: 6, stability: -6, corruption: 8, vitality: -3 },
    effectsOnHeroine: { trust: -4, stability: -8, corruption: 9, vitality: -5 }
  },
  void_mirror: {
    id: 'void_mirror',
    name: '공허의 손거울',
    type: ITEM_TYPES.RELIC,
    category: 'tense_corrupt',
    useTag: 'harmful',
    tier: 'b3',
    desc: 'B3 심층에서 회수한 금 간 거울. 비친 얼굴이 한 박자 늦게 눈을 깜빡인다.',
    effectsOnRecipient: { trust: 7, stability: -7, corruption: 10, vitality: -3 },
    effectsOnHeroine: { trust: -2, stability: -8, corruption: 11, vitality: -4 }
  },

  // === 메트로배니아 해금 키 아이템 ===
  b2_keycard: {
    id: 'b2_keycard',
    name: 'B2 승강기 인증 카드키',
    type: ITEM_TYPES.KEY,
    persistent: true, // NPC에게 양도받은 영구 회차 열쇠 (탐사 리셋 시 소멸하지 않음)
    category: 'key',
    desc: '지하 B1 북쪽 방화벽 너머 B2 승강기를 최초 1회 인증해 영구 개방하는 마그네틱 카드키.'
  },
  keycard_b1: {
    id: 'keycard_b1',
    name: 'B1 보안 셔터 카드키',
    type: ITEM_TYPES.KEY,
    category: 'key',
    desc: 'B1 북쪽 보안 셔터를 열 수 있는 낡은 마그네틱 카드키.'
  },
  breaker_fuse_b2: {
    id: 'breaker_fuse_b2',
    name: '고압 승강기 퓨즈',
    type: ITEM_TYPES.KEY,
    category: 'key',
    desc: 'B2 심층 배전반에 꽂아 B3(심층 공허 회랑) 엘리베이터 접근을 해금한다.'
  },

  // === 탐사 소모품 ===
  almond_can: {
    id: 'almond_can',
    name: '아몬드 워터 캔',
    type: ITEM_TYPES.SUPPLY,
    category: 'supply',
    desc: '지하에서 가끔 발견되는 미지근한 음료. 마시면 체력(+20)과 정신력(+25)이 회복된다.',
    healHp: 20,
    healSan: 25
  }
};
