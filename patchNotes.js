// 프로젝트 패치 노트 명세 (v0.01부터 카운트)
export const PATCH_NOTES = [
  {
    version: 'v0.01',
    timestamp: '2026-12-23T18:45:00+09:00',
    title: 'refs/index.html 재활용 엔진 규칙 분석 및 명세서 작성',
    changes: [
      'refs/index.html 전체 코드(2,855줄) 분석 완료',
      'Three.js 3D 맵/공간 조립, 2D 일러스트 빌보드 캐릭터, 1인칭(FPS) 이동/시점/충돌, 조명 및 렌더링 보정 4대 핵심 규칙 도출',
      'refs/reusable_engine_spec.md 분석 결과 명세서 작성 및 라인 참조 검증 완료'
    ]
  },
  {
    version: 'v0.02',
    timestamp: '2026-12-23T19:52:00+09:00',
    title: 'Backroom-Quests 탐사 의뢰 게임 프로토타입 모듈화 구현',
    changes: [
      '점수제 유한상태머신(FSM) 파라미터 스키마 및 6단계 상태 전이·NPC간 호감도 행렬·30일+ 느린 호흡 규칙 설계(docs/fsm_design.md, src/state/fsmEngine.js)',
      '4분면(쾌적/긴장 × 정상/타락) 및 앙심 의뢰 시스템, 지하 회수 물품의 자유 전달(의뢰자/타 NPC/유나) 분기 구현(src/data/*, src/state/gameState.js)',
      'Three.js r128 재활용 코어 및 지상·호텔·지하 백룸 B1~B3 3D 프로토타입 통합'
    ]
  },
  {
    version: 'v0.03',
    timestamp: '2026-12-23T20:42:00+09:00',
    title: '조작 레이턴시·포인터잠금·Z-fighting 수정 및 단일 의뢰/시간 경계 재정비',
    changes: [
      'NPC 상호작용 시 차단형 forceLookAt 대기 제거 및 마지막 대사·선택지 즉시 동시 표시로 레이턴시 해소',
      '자동 Pointer Lock 해제 → 기본 시점 조작을 HJKL + 마우스 드래그로 전환하고 포인터 잠금은 ESC/[M] 선택 옵션화',
      '4F 404호 침대 파란 이불 Z-fighting 및 로비 소파·횡단보도 미세 겹침 보정',
      '단일 의뢰 덮어쓰기 규칙 및 지하 탐사 전 시간 정지 경계 고정'
    ]
  },
  {
    version: 'v0.04',
    timestamp: '2026-12-23T21:48:00+09:00',
    title: '그래픽·리미널 스페이스 전면 업그레이드 (복도 템플릿+노크 객실+계단, B1 대규모 비대칭 개편)',
    changes: [
      '벽면 원형 하드 컷오프 조명 제거: 건축 메쉬를 부드러운 MeshStandardMaterial + decay:2 조명 + ACESFilmicToneMapping + 눅눅한 황록 FogExp2 + 비네팅/필름 그레인 후처리로 교체(src/engine/renderer.js, styles.css)',
      '백룸 노란 벽지 가로 UV 이음새 제거(repeat.y = 1 + 하단 습기 그라데이션 + 갈색 걸레받이) 및 2x2 흡음 천장 타일 CanvasTexture + 매립형 깜빡임 형광등 구현',
      '호텔 공용 일자형 복도 템플릿(3F/4F/7F) 구축: 어두운 원목 걸레받이·천장 몰딩·따뜻한 벽등(2700~3000K)·입체 문틀/손잡이/명판·층별 소품(자판기/안락의자/짐수레)·비상계단(1F↔3F↔4F↔7F, 지하 불가) 추가(src/world/mapHotelFloors.js, src/world/mapOutdoorLobby.js)',
      '노크 연출(Web Audio 노크음 + 페이드) → 투숙객 전용 객실(404/302/303/701) 워프 및 데이터 기반 객실 프리셋·벽면 메모/포스터(CanvasTexture) 구현(src/data/roomPresets.js)',
      '백룸 B1 48x48m 대규모 비대칭 리미널 공간(좁은 문 복도·불규칙 기둥 홀·반높이 가벽·5.6m 고천장 아트리움·막다른 골방) 개편, 3D 조립형 아이템 프롭 팩토리(src/world/itemProps.js), 벽 밀착 금속 배전반+전선 파이프 2줄, 슬라이딩 금속 보안문 구현',
      '초기 엘리베이터 B2 직행 차단 → B1 내부 3개 배전반 가동 + 랜덤 좌표 풀 카드키로 보안문 개방 후 전용 하강 승강기로 B2 진입, 매 탐사마다 잠금·장치·아이템 좌표 리셋 적용(src/state/gameState.js, src/world/mapBackrooms.js)'
    ]
  },
  {
    version: 'v0.05',
    timestamp: '2026-12-24T00:15:00+09:00',
    title: 'Task 01: 백룸 B1 도면 기반 3구역 대폭 확장, 남쪽 창문+외곽 건물 벽, 랜드마크 소품 배치',
    changes: [
      'docs/B1도면.png 기준으로 B1 맵을 중앙 허브(20×20m) + 북쪽 28m 고천장(6.4m) B2 직선 통로 + 동쪽 확장(2×4 기둥 홀·비대칭 가벽 미로·하단 지름길·배전함 02) + 남쪽 확장(8개 방-방 연결·연결 복도·우측 우회로·배전함 03)으로 대폭 확장(src/world/mapBackrooms.js)',
      '배전함 3곳(허브 서쪽 벽, 동쪽 미로 끝, 남쪽 깊은 방) 분산 배치 및 3개 모두 가동 시 북쪽 방화벽(가벽 게이트) 자동 슬라이드 개방 연동(src/world/mapBackrooms.js, src/main.js)',
      '도면 기준 아이템 스폰 후보 풀 6곳(B1_ITEM_CANDIDATES) 및 미아 NPC 조우 후보 좌표 3곳(B1_MIA_ENCOUNTER_SPOTS) 데이터 테이블 등록',
      '남쪽 방-방 구역 외벽에 물리 개구부 실내 창문(세로 UV 연속 슬라이싱 무이음 벽체) 7곳 설치 및 남쪽 구역 전체를 밀폐 감싸는 어두운 외곽 콘크리트/타일 건물 벽(배수관·실외기·간접 틈새광 포함, 스카이박스 노출 0%) 구현(src/engine/renderer.js, src/world/mapBuilder.js, src/world/mapBackrooms.js)',
      '불규칙 랜드마크 소품 3종(조명 진열장 CanvasTexture 자판기 3대, 반사띠 라바콘 9개, 압력통·밸브·호스 소화기 7개) 바닥 밀착 배치 및 동적 10-라이트 풀링 도입으로 대형 맵 셰이더 안정화(src/world/mapBuilder.js)',
      '0.5m 격자 BFS 도달성 검증(배전함 3곳·아이템 6곳·미아 3곳·방화벽 개방 후 B2 엘리베이터 100% 도달) 및 헤드리스 Firefox 4개 필수 구역 스크린샷 시각 검증(자판기 진열장·창문 벽 이음새·방화벽 LED 하우징 수정 후 재촬영) 완료'
    ]
  },
  {
    version: 'v0.06',
    timestamp: '2026-12-24T00:40:00+09:00',
    title: 'Task 02: 호텔 야외(현대도시 1블록) 풍경·외관·도로·스카이돔 전면 강화',
    changes: [
      '주변 빌딩 3단 입면 개편(src/world/mapOutdoorLobby.js, src/engine/renderer.js): 1F 유리 쇼윈도·발광 상가 간판 / 상층부 커튼월 격자 Color+Emissive 불규칙 점등·소등 / 옥상 파라펫·기계실·실외기·항공등 안테나·컬러 LED 간판 및 원경 마천루 실루엣 추가',
      'GRAND HOTEL 정면 외관 강화: 7층급 따뜻한 격자 객실 창문 파사드, 1F~2F 석재 포디엄·수직 기둥·라운지 창문, 입체 포르티코 캐노피(석재 기둥·차양·다운라이트 4등·백라이트 간판·유리 트랜섬 프레임) 및 최상단 옥상 간판 구현',
      '도로·보도·원경 분위기 강화: 비반복 인터로킹 보도블록(회색/테라코타/차콜 + 낙엽), 화강암 연석·배수구, 젖은 광택 아스팔트, 횡단보도·정지선·차선, 발광 Halo 가로등, 볼라드·가로수 화단, 야간/새벽 그라데이션 스카이돔 및 FogExp2 조화 적용',
      '로비↔야외 정문 보행 동선 및 캐노피 기둥 충돌 검증, 헤드리스 브라우저 3구도(빌딩/호텔/도로) 스크린샷 촬영·레퍼런스(refs/야외_*.jpg) 대조 후 2차 보정(보도블록 산포·옥상 스카이라인·골목 틈새 차단·간판 가독성) 및 .tmp_verify/ 보존 완료'
    ]
  },
  {
    version: 'v0.07',
    timestamp: '2026-12-24T01:40:00+09:00',
    title: 'Task 03: 공용 사물·가구(개체) 3D 디테일 강화 및 로비·객실·백룸 전면 적용',
    changes: [
      '프롭 전용 프로시저럴 텍스처 5종 추가(src/engine/renderer.js): 테라조 석재(terrazzoStone), 다크 월넛 나뭇결(woodGrain), 차콜 직물 위브(fabricWeave), 주름 패브릭 램프갓(lampPleats), 창밖 도시 야경(nightWindowView)',
      '바닥 기준점(y=0) 통일 공용 3D 프롭 팩토리 신규 구축(src/world/furnitureProps.js): 세라믹 화분·다층 잎사귀(addPottedPlant), 다단 책장·저채도 불규칙 책 더미(addBookshelf), 월넛 책상·모니터·노트북(addHotelDesk), 팔걸이 회전 의자(addDeskChair), 주름 갓 테이블/스탠드 램프(addDeskLamp/addFloorLamp), 반투명 유리 컵(addGlassCup), 호텔 침대·접힌 흰 이불·베드 러너·사이드테이블·펜던트 조명(addHotelBed), 베네시안 블라인드·커튼·야경 창문(addHotelWindow), 테라조 프론트 데스크·소나무 삼폭 액자·키오스크(addHotelFrontDesk), 3인 패브릭 소파·헤드레스트·스툴·커피테이블(addLoungeSofa/addCoffeeTable)',
      '자판기·객실 문 공용 빌더 업그레이드(src/world/mapBuilder.js): 자판기 내부 매립 진열장 + 3단 선반 + 21개 개별 3D 원통형 캔/음료·라벨·선택 버튼·상단 형광등·유리 커버·안내 스티커·투입구·픽업 플랩 구현, 객실 문 2단 몰딩 패널·원목 문틀·황동 레버 핸들·열쇠구멍·호실 명판 입체화',
      '호텔 1F 로비(src/world/mapOutdoorLobby.js), 3F/4F 복도(src/world/mapHotelFloors.js), 투숙객 객실 302/303/404/701호(src/data/roomPresets.js) 전체 프롭을 신규 3D 가구로 교체하고 충돌 박스·바닥 밀착 정합성 점검',
      '헤드리스 Firefox 4개 필수 구도(로비/303호/404호/백룸 자판기 클로즈업) 스크린샷 촬영 및 refs/개체ref_* 11장 대조 후 2차 미세 보정(키오스크 화면 UI·자판기 안내 스티커·소파 스툴-테이블 간격) 재촬영 및 .tmp_verify/ 보존 완료'
    ]
  },
  {
    version: 'v0.08',
    timestamp: '2026-12-24T02:20:00+09:00',
    title: 'Task 04: 달리기 토글·아몬드 워터 단축키·실제 3D 나선형 계단 + v0.07 피드백(뚫린 객실 창문·B1 바닥 수정·BGM·402/504호 신규 투숙객·701호 상자 교체)',
    changes: [
      '달리기 토글 모드 구현(src/engine/playerController.js, src/ui/hud.js, index.html, styles.css): Shift 1회 탭으로 달리기 ON/OFF 전환(홀드 불필요) 및 상단 HUD 실시간 달리기 상태 버튼/배지 표시',
      '아몬드 워터 즉시 음용 단축키 [Q] 추가(src/main.js, src/ui/hud.js, src/ui/audio.js): 상단 HUD에 단축키 및 현재 보유 수량 표시, 사용 시 회복 효과음(playDrink)·HP/SAN 반영·토스트 피드백 및 0개 안내 출력',
      '실제 3D 나선형 계단실 신규 구현(src/world/mapSpiralStairs.js, src/world/mapHotelFloors.js, src/world/mapOutdoorLobby.js, src/main.js): 기존 계단 모달 워프를 교체하여 1F↔3F↔4F↔5F↔7F를 중심 기둥·64단 방사형 발판·연속 황동 난간·층별 표지판·1F 지하 봉쇄 철문·7F 상단 안전 난간·부드러운 연속 높이 보간/원형 충돌로 물리 연결(출입구 통과 또는 [F]로 즉시 복도 진입, 엘리베이터 유지)',
      '객실 실제 개구부(뚫린) 창문 및 외부 3D 현대 도시 야경 뷰 구현(src/world/mapHotelFloors.js, src/world/furnitureProps.js, src/data/roomPresets.js): 402/404/504/701호 북쪽 외벽을 무이음 UV 슬라이싱으로 물리 개방하고, 창밖 층고별 3D 빌딩군·네온 간판·스카이돔·도로 가로등 야경 배치',
      '백룸 B1 Room S0 바닥/천장 빈 구멍(x∈[2.2,5.2], z∈[16.2,20.0]) 완전 보수(src/world/mapBackrooms.js) 및 전체 7,607개 보행 격자 바닥 커버리지 100% 검증',
      '호텔 BGM(assets/The_Unoccupied_Floor.mp3) 및 백룸 BGM(assets/The_Last_Exit_Left.mp3) 자동 크로스페이드·음소거 연동(src/ui/audio.js)',
      '신규 투숙객 2인(402호 루나 char-guest-402.png, 504호 노아 char-guest-504.png) 및 5F 객실 복도(hotel_5f)·객실 프리셋(room_402, room_504)·관계 행렬·구버전 세이브 자동 마이그레이션 추가(src/data/npcs.js, src/data/roomPresets.js, src/state/gameState.js, src/ui/modals.js)',
      '7층 701호(하나) 객실에서 침대를 제거하고 다수의 적재용 종이 박스/목재 보관 상자 더미(addStorageBoxStack) 배치(src/world/furnitureProps.js, src/data/roomPresets.js)'
    ]
  },
  {
    version: 'v0.09',
    timestamp: '2026-12-24T03:18:00+09:00',
    title: 'Task 05: FSM·2계층 행동 배선 개편 선행 정비 및 미아(303)·레이(302) 2인 루프 프로토타입',
    changes: [
      '선행 정비 완료: 세라(1F) 구 흑막설 대사 제거(src/data/npcs.js), 유물 3단 속성 태그(useTag: safe/dual/harmful)·계층(tier)·B2 전용 회복 유물(b2_elixir)·영구 B2 카드키(b2_keycard) 추가 및 B1 아몬드 워터 55% 확률 스폰·생수팩 유나 회복량(+8→+4) 호흡 조정(src/data/items.js, src/world/mapBackrooms.js), 의뢰 UI/대사의 목적·앙심 스포일러 비노출화(src/data/quests.js, src/main.js, src/ui/modals.js)',
      '공용 동적 NPC 스탠딩 위치 배치 계층 신설(src/state/npcPlacement.js, src/world/mapHotelFloors.js, src/world/mapOutdoorLobby.js, src/world/mapBackrooms.js): 시간대(DAWN/EXPLORE/EVENING)별 스탠딩 슬롯 배치(302호 2인 동시 방문, 3F 복도·1F 로비 외출, B1_MIA_ENCOUNTER_SPOTS 실제 출현), 주인 부재 시 빈 방 출입 및 찢긴 도면/메모 흔적 조사 허용',
      '2계층 자율 행동 엔진 구현(src/state/behaviorEngine.js, src/state/fsmEngine.js, src/state/gameState.js): 날짜 하드락(Day 30) 폐지 + 연속 3일 히스테리시스 판정, Deferred Event Bus(P1 사망/자살 > P2 목표 100% 개별 완결 > P3 의뢰 물품 밤 대리 실행 > P4 자율 사회 행동) + 직전 선행 조건 재검증으로 동시 충돌 모순 차단',
      '미아(303호)·레이(302호) 2인 배선 + 세라(1F) 중립 보조 구현: 미아 [배려] 화해 방문(3일 쿨타임)·[지성] 50% 치명 승격·타락 시 유저 보급·STRICT_NPC_ONLY 정화(플레이어 선물 침식도 0 감소, 타 NPC 교류/선물 의뢰만 해제)·살해 이력 보유 정화 시 히든 자살 배드엔딩·타락 100% 도달 시 타락 결말(플레이 지속), 레이 대조군(PROBE_TASTE → 취약점 방해) 구현',
      '동적 B2 카드키 & 2중 관문(AND) 적용: 새 회차마다 랜덤 NPC 1명 보유(양도 전 사망 시 영구 소멸, B1 파밍 생존 가능), B1 배전함 3개 방화벽 개방 + B2 승강기 최초 1회 카드키 인증 후 영구 개방, 구버전 v0.08 세이브 자동 마이그레이션 및 수첩 UI(목표 %·현재 위치·카드키 상태) 반영',
      '6대 시나리오 헤드리스 시뮬레이션(verify_mia_ray_sim.mjs) + 기존 전 회귀 테스트 통과, 3구도(302호 2인·빈 303호 도면 흔적·B1 미아 조우) 스크린샷 시각 검증 및 .tmp_verify/ 보존 완료'
    ]
  },
  {
    version: 'v0.10',
    timestamp: '2026-12-24T03:38:00+09:00',
    title: 'PC 전면 키보드 조작·전체화면 TAB 메뉴·미아↔레이 상황 인식 대사·나선형 계단 암부 조도·GitHub Pages 배포 준비',
    changes: [
      'PC 전체 UI 키보드 조작 완성(src/ui/modals.js, src/ui/hud.js, src/main.js, styles.css, index.html): 시작 화면, 엘리베이터 층 선택(방향키/WASD/HJKL·숫자키·F/Enter), 수첩 모달(좌우 탭 전환·W/S/J/K/PageUp/PageDown 연속 스크롤·소모품 사용), 설정 메뉴(포커스 이동·단축키), 대화 선택지(위/아래 포커스 + F/Enter 확정)까지 마우스 없이 100% 조작 가능',
      '브라우저 전체화면(O) 중 ESC로 인한 강제 전체화면 해제 충돌을 회피하기 위해 TAB 키로 메뉴 열기/모달 닫기 전면 지원(ESC 폴백 유지, 상단 HUD TAB 메뉴 배지 반영)',
      '미아(303호)↔레이(302호)·세라(1F) 상황 인식 대사 추가(src/data/npcs.js, src/main.js): 302호 화해 방문 시 미아·레이 쌍방 반응 대사(호감도 단계별 분기), 지하 B1 조우 대사, 로비/3F 복도 외출 대사, 지도 도면·관찰 메모 훼손 반응 대사 추가',
      '나선형 계단실 밝기를 7층 어두운 복도(hotel_dark_corridor) 수준으로 하향(src/world/mapSpiralStairs.js): 암부 안개·저조도 벽등·상층 미세 깜빡임 적용 및 헤드리스 2구도 스크린샷 시각 검증 완료',
      'GitHub Pages 배포용 .gitignore·.nojekyll 작성 및 로컬 git 저장소(main 브랜치) 초기화·초기 커밋 준비 완료'
    ]
  },
  {
    version: 'v0.11',
    timestamp: '2026-12-24T15:46:00+09:00',
    title: 'Task 06~08: FSM 보드 전수 분석·공통 데이터 스키마·데이터 주도 2계층 FSM/행동 엔진 전면 갱신 및 커튼콜 UI',
    changes: [
      'Task 06: docs/fsm_data_20261224052528.md·json(120노드·131엣지) 전수 그래프 정적 검증기(docs/lint_fsm_board.mjs) 및 분석 리포트(docs/fsm_board_analysis_report.md) 작성 — 레이 빈 노드 5건, 중복 엣지 1건, 오타 1건(N12 화상→회상), 부유 루트 6건, 막다른 잎 3건 정량화',
      'Task 07: 7대 축 공통 데이터 주도 스키마 명세(docs/fsm_common_schema.md) 및 선언적 규칙 모듈(src/data/fsmRules.js) 신설 — 미아 54노드·레이 66노드(120노드 100%)를 캐릭터별 하드코딩 없이 해석 가능한 표준 EffectAtom/EventHandler/Watcher/Ending 테이블로 매핑',
      'Task 08 엔진 리팩토링(src/state/fsmEngine.js, src/state/behaviorEngine.js, src/state/gameState.js, src/state/npcPlacement.js, src/data/quests.js): 시드 재현 가능 범위 난수(rollRange) + 범용 EffectAtom 인터프리터 구축, 누적 감시(미아 N75 지도 10 하락 / 레이 N11 회상 20 증가), x턴 사망 카운트 윈도우(N36→N35/N46), 연속 의뢰 3회+신뢰 상한 B2 카드키 양도(N107→N114→N118), 대호감 교류 연쇄(N43→N32→N6→N2), [배려](N93/N94)·[지성](N52)·[민감](N40→N30) 특성, N65→N51 플레이어 단독 선물 0변동/아몬드 워터 보답, QUEST_FAILED 의뢰 좌절 효과, 개별 완결(N85 유나 회복+미아 실종 / N38 불신 리셋 / N116 영구 면역 잔류+앵커 감시 / N3 레이 실종) 및 v0.10 세이브 자동 마이그레이션 구현',
      'Task 08 UI/연출(index.html, styles.css, src/ui/modals.js, src/main.js): 강제 커튼콜 엔딩(N90 미아엔딩 / N98 레이엔딩) 전용 오버레이 모달(#ending-modal, 이어보기·새 탐사 키보드/마우스 조작) 신설 및 수첩 FSM 탭에 목표 진행 바·연속 의뢰·누적 감시·x턴 치명 감시·영구 면역 배지 추가',
      '검증 완료: 7대 시나리오 결정론 시뮬레이션(verify_fsm_v2_sim.mjs), 120노드 커버리지 검증(verify_fsm_schema.mjs), 기존 전 회귀 테스트(verify_task04/outdoor/b1_bfs/v04) 통과 및 강제 커튼콜/수첩 FSM 탭 2구도 헤드리스 Firefox 스크린샷 시각 검증(.tmp_verify/task08_*.png 보존) 완료'
    ]
  },
  {
    version: 'v0.12',
    timestamp: '2026-12-25T00:02:00+09:00',
    title: 'Task 10: 로직·대본·FSM 검증용 2-File 텍스트 게임 샌드박스(test/index.html + test/game_data.json) 구축',
    changes: [
      '메인 3D 게임 실행 파일(index.html, styles.css, src/*, v0.3_archive/*)을 전혀 수정하지 않고, test/ 폴더에 정확히 2개 파일(test/index.html, test/game_data.json)로 구성된 경량 텍스트 검증판 구축',
      'v0.11 최신 로직 100% 이관: 7인 전원(유나·세라·레이·미아·루나·노아·하나), 5F 복도 포함 21개 공간(로비·야외 루프·3F~7F 복도·6개 객실·B1 4구역·B2 4구역·B3 심층 회랑), 2계층 데이터 주도 FSM/행동 엔진(누적 감시·x턴 사망 카운트·연속 의뢰·[배려]/[지성]/[민감]·N65→N51·B2 2중 관문·강제 커튼콜 엔딩), 독립 세이브 키(backroom_text_sandbox_v1) 적용',
      '전체 대사·상황 인식 대사·의뢰 15종·아이템 15종·FSM 규칙·공간 묘사·시스템 알림 템플릿을 test/game_data.json으로 완전 외부화하여 기획자가 단일 JSON으로 직접 편집 가능하도록 구성',
      'GitHub Pages(HTTP fetch) 및 로컬 file://(CORS 차단 시 로컬 game_data.json 파일 선택기 폴백 + 런타임 재불러오기) 양쪽 호환 지원, PC 4:3 중앙 프레임 및 모바일 크롬 100dvh 바깥 스크롤 잠금 + 내부 독립 스크롤 레이아웃 구현',
      '검증용 [FSM 모니터] 모달(7인 상태 표·7×7 호감도 행렬·B2 카드키 보유자·밤 정산 로그·+1일/+5일/배전함 가동 도구) 추가, 전 루프 자동 검증(verify_task10_sandbox.mjs) 및 PC/모바일 4구도 스크린샷 시각 검증(.tmp_verify/task10_*.png 보존) 완료'
    ]
  },
  {
    version: 'v0.13',
    timestamp: '2026-12-25T00:40:00+09:00',
    title: '텍스트 검증판(test/index.html) 세로형 UI 통일·최신 로그 상단 고정·고대비 디버그 컬러·모바일 가독성 개편',
    changes: [
      'PC 가로 4:3 프레임 제거 → PC·모바일 공통 세로형 1컬럼 프레임(max-width: 500px, 모바일 100dvh)으로 통일해 긴 문장 줄넘김과 빈 여백 해소',
      '최신 로그 상단 우선(Top-First 턴 그룹) 출력으로 전환: 방금 발생한 대사/장소/사건이 항상 최상단 [최신 #N] 블록에 강조 표시되고, 이전 기록은 [기록 #N]으로 톤이 낮아지며 아래로 쌓여 시선이 바닥으로 내려가는 문제 해소',
      '하단 행동 버튼을 전 구간 1열 풀폭·46px 이상 넉넉한 터치 높이(safe-area-inset-bottom 반영)로 확대해 모바일 조작성 개선',
      '디버그/테스트용 고대비 다크 컬러 코딩 적용: 장소(시안)·NPC 대사(에메랄드+순백 텍스트)·나레이션(앰버)·시스템/FSM(바이올렛)·위험(크림슨) 및 상단 상태바·버튼 역할별 색상 구분 강화',
      '[FSM 모니터] 인물 현황 탭을 가로 잘림 없는 모바일 세로 카드형으로 개편하고 PC/모바일 4구도 스크린샷 시각 검증(.tmp_verify/task10_v2_*.png 보존) 완료'
    ]
  }
];
