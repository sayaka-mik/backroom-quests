// 투숙객 전용 객실(404, 302, 303, 701) 데이터 기반 프리셋 (공용 3D 프롭 팩토리 furnitureProps.js 적용)

import {
  addPottedPlant,
  addBookshelf,
  addHotelDesk,
  addDeskChair,
  addDeskLamp,
  addFloorLamp,
  addGlassCup,
  addHotelBed,
  addHotelWindow,
  addLoungeSofa,
  addCoffeeTable,
  addStorageBoxStack
} from '../world/furnitureProps.js';

export const ROOM_PRESETS = {
  room_404: {
    id: 'room_404',
    roomNumber: '404',
    title: '호텔 4F · 404호 (유나)',
    npcId: 'heroine',
    npcPos: { x: 1.35, z: -1.15 },
    corridorMapId: 'hotel_4f',
    returnPose: { x: 0.65, z: 0.0, yaw: Math.PI / 2 },
    wallColor: 0xe3d8c6,
    carpetColor: 0x6b3a47,
    trimColor: 0x332218,
    sconceColor: 0xffd296,
    sconceIntensity: 1.05,
    lampColor: 0xffc878,
    hasRestBed: true,
    windowSpec: { x: 0.75, y: 1.88, width: 2.55, height: 1.72, floorLevel: 4 },
    poster: {
      x: -2.4,
      y: 1.92,
      z: -3.66,
      rotY: 0,
      w: 1.05,
      h: 0.72,
      draw(ctx, w, h) {
        ctx.fillStyle = '#2c221d';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#1b2b44';
        ctx.fillRect(16, 16, w - 32, h - 32);
        ctx.fillStyle = '#ffd98e';
        ctx.beginPath();
        ctx.arc(w * 0.72, h * 0.34, 28, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#101826';
        for (let i = 0; i < 9; i++) {
          const bh = 60 + ((i * 37) % 90);
          ctx.fillRect(24 + i * 52, h - 16 - bh, 42, bh);
        }
        ctx.fillStyle = '#e8dec8';
        ctx.font = 'bold 26px "Malgun Gothic", sans-serif';
        ctx.fillText('GRAND HOTEL — 2박 3일 여행', 34, 58);
      }
    },
    buildProps(builder) {
      // 북쪽 실제 뚫린 창문 (외부 3D 도시 야경 뷰)
      addHotelWindow(builder, 0.75, 1.88, -3.78, 0, { width: 2.55, height: 1.72, openAperture: true });

      // 월넛 라운드 호텔 책상 + 의자 + 브러시드 황동 주름 램프 + 투명 유리컵
      const desk = addHotelDesk(builder, 2.85, -2.95, 0, { width: 1.56, depth: 0.68 });
      addDeskChair(builder, 2.95, -2.18, Math.PI, { fabricColor: 0x6b5c4f });
      addDeskLamp(builder, 3.32, desk.topY, -3.02, { lightColor: 0xffcf82, intensity: 0.75 });
      addGlassCup(builder, 2.58, desk.topY, -2.85);

      // 여행용 캐리어 2개 + 코너 세라믹 화분
      builder.makeBox(0.75, 0.52, 0.32, 0x3b495c, 3.45, 0.26, 1.45, { solid: true, roughness: 0.65 });
      builder.makeBox(0.55, 0.42, 0.28, 0x7a4f56, 3.50, 0.21, 0.92, { solid: true, roughness: 0.65 });
      addPottedPlant(builder, -3.55, 2.85, { scale: 0.92 });
    }
  },

  room_302: {
    id: 'room_302',
    roomNumber: '302',
    title: '호텔 3F · 302호 (레이)',
    npcId: 'guest_302',
    npcPos: { x: 0.6, z: -1.0 },
    corridorMapId: 'hotel_3f',
    returnPose: { x: -0.65, z: -5.5, yaw: -Math.PI / 2 },
    wallColor: 0xb5a6a2,
    carpetColor: 0x3b232a,
    trimColor: 0x211518,
    sconceColor: 0xf2b594,
    sconceIntensity: 0.82,
    lampColor: 0xffe0c4,
    hasRestBed: false,
    poster: {
      x: -2.4,
      y: 1.88,
      z: -3.66,
      rotY: 0,
      w: 1.15,
      h: 0.82,
      draw(ctx, w, h) {
        ctx.fillStyle = '#dad2be';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#5c2626';
        ctx.lineWidth = 6;
        ctx.strokeRect(10, 10, w - 20, h - 20);
        ctx.fillStyle = '#241a1a';
        ctx.font = 'bold 34px "Malgun Gothic", sans-serif';
        ctx.fillText('3층 야간 관찰 메모', 32, 68);
        ctx.font = '24px "Malgun Gothic", sans-serif';
        ctx.fillText('- 303호 문틈: 새벽 2시 종이 소리', 32, 132);
        ctx.fillText('- 복도 끝 비상계단: 지하 잠김', 32, 178);
        ctx.fillStyle = '#9e2626';
        ctx.fillText('※ 프론트 직원을 믿지 말 것', 32, 245);
        ctx.strokeStyle = '#9e2626';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(30, 260);
        ctx.lineTo(390, 260);
        ctx.stroke();
      }
    },
    buildProps(builder) {
      // 다크 싱글 호텔 침대 (차분한 차콜-버건디 러너)
      addHotelBed(builder, -2.55, -2.2, 0, {
        width: 1.48, length: 2.15, runnerColor: 0x4f353b, withNightstand: false, withPendant: false
      });

      // 월넛 책상 + 의자 + 서류 더미 + 유리컵 + 구석 플로어 램프
      const desk = addHotelDesk(builder, 2.35, -3.05, 0, { width: 1.56, depth: 0.68, woodColor: 0x453024 });
      addDeskChair(builder, 2.45, -2.25, Math.PI, { fabricColor: 0x3b383d });
      builder.makeBox(0.34, 0.08, 0.26, 0xcfc7b6, 1.95, desk.topY + 0.04, -3.02, { castShadow: false, roughness: 0.85 });
      builder.makeBox(0.32, 0.12, 0.25, 0xbab19f, 2.68, desk.topY + 0.06, -3.08, { rotY: 0.18, castShadow: false, roughness: 0.85 });
      addGlassCup(builder, 2.32, desk.topY, -2.92);
      addFloorLamp(builder, 3.65, -3.15, { lightColor: 0xffd296, intensity: 0.78 });
    }
  },

  room_303: {
    id: 'room_303',
    roomNumber: '303',
    title: '호텔 3F · 303호 (미아)',
    npcId: 'guest_303',
    npcPos: { x: -0.45, z: -0.85 },
    corridorMapId: 'hotel_3f',
    returnPose: { x: 0.65, z: -5.5, yaw: Math.PI / 2 },
    wallColor: 0xd1dacb,
    carpetColor: 0x33424a,
    trimColor: 0x2e241b,
    sconceColor: 0xffe0a8,
    sconceIntensity: 1.0,
    lampColor: 0xffd78c,
    hasRestBed: false,
    poster: {
      x: 0.2,
      y: 1.88,
      z: -3.66,
      rotY: 0,
      w: 1.35,
      h: 0.92,
      draw(ctx, w, h) {
        ctx.fillStyle = '#efe8d5';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#3d4f5c';
        ctx.lineWidth = 4;
        ctx.strokeRect(14, 14, w - 28, h - 28);
        ctx.fillStyle = '#25323d';
        ctx.font = 'bold 30px "Malgun Gothic", sans-serif';
        ctx.fillText('호텔 층별 구조 기록 (미아)', 34, 58);
        ctx.strokeStyle = '#2e5c78';
        ctx.lineWidth = 3;
        ctx.strokeRect(42, 86, 160, 120);
        ctx.strokeRect(216, 86, 250, 120);
        ctx.font = '20px "Malgun Gothic", sans-serif';
        ctx.fillText('B1: 노란 기둥 홀', 54, 130);
        ctx.fillText('배전반 3곳 → B2', 54, 165);
        ctx.fillText('외부 도로: 일정 거리 루프', 230, 130);
        ctx.fillText('404호 유나 씨 상태 주의', 230, 165);
        ctx.fillStyle = '#8a3846';
        ctx.fillText('※ 302호 소음은 내 책 넘기는 소리인가?', 42, 268);
      }
    },
    buildProps(builder) {
      // 스칸디나비아 원목 오픈 책장 + 저채도 책/소품 (refs/개체ref_책장.jpg)
      addBookshelf(builder, -2.75, -3.38, 0);

      // 바닥 저채도 책 더미 2곳 (원색 금지)
      builder.makeBox(0.36, 0.05, 0.26, 0x5c666e, -1.52, 0.025, -2.85, { rotY: 0.16, roughness: 0.85 });
      builder.makeBox(0.33, 0.05, 0.24, 0xc9c0b0, -1.50, 0.075, -2.84, { rotY: -0.08, roughness: 0.85 });
      builder.makeBox(0.30, 0.045, 0.22, 0x7d6b59, -1.51, 0.122, -2.85, { rotY: 0.25, roughness: 0.85 });

      // 월넛 책상 + 의자 + 브러시드 황동 주름 램프 + 노트 + 유리컵
      const desk = addHotelDesk(builder, 2.55, -3.08, 0, { width: 1.62, depth: 0.70 });
      addDeskChair(builder, 2.60, -2.25, Math.PI, { fabricColor: 0x56615d });
      builder.makeBox(0.32, 0.024, 0.24, 0xebe4d3, 2.28, desk.topY + 0.012, -2.98, { rotY: -0.08, castShadow: false, roughness: 0.85 });
      addDeskLamp(builder, 3.06, desk.topY, -3.14, { lightColor: 0xffd282, intensity: 0.85 });
      addGlassCup(builder, 2.66, desk.topY, -2.92);

      // 책장 옆 관엽 화분 (개체ref_책장.jpg 구도 반영!)
      addPottedPlant(builder, -1.15, -3.32, { scale: 0.94 });
    }
  },

  room_402: {
    id: 'room_402',
    roomNumber: '402',
    title: '호텔 4F · 402호 (루나)',
    npcId: 'guest_402',
    npcPos: { x: 0.65, z: -0.95 },
    corridorMapId: 'hotel_4f',
    returnPose: { x: 0.65, z: -9.0, yaw: Math.PI / 2 },
    wallColor: 0xe4dfd4,
    carpetColor: 0x3b4d63,
    trimColor: 0x332820,
    sconceColor: 0xffe2ad,
    sconceIntensity: 1.05,
    lampColor: 0xffd78c,
    hasRestBed: false,
    windowSpec: { x: 0.6, y: 1.88, width: 2.5, height: 1.72, floorLevel: 4 },
    poster: {
      x: -2.4,
      y: 1.9,
      z: -3.66,
      rotY: 0,
      w: 1.05,
      h: 0.74,
      draw(ctx, w, h) {
        ctx.fillStyle = '#253245';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#dce8f5';
        ctx.fillRect(14, 14, w - 28, h - 28);
        ctx.fillStyle = '#2c4c70';
        ctx.font = 'bold 30px "Malgun Gothic", sans-serif';
        ctx.fillText('WINTER FESTIVAL MAP', 40, 62);
        ctx.fillStyle = '#5a7ea3';
        ctx.fillRect(36, 92, w - 72, 130);
        ctx.fillStyle = '#fff5d6';
        ctx.font = '22px "Malgun Gothic", sans-serif';
        ctx.fillText('눈꽃 광장 · 대관람차 · 온천 거리', 56, 152);
        ctx.fillStyle = '#a8364a';
        ctx.font = 'bold 22px "Malgun Gothic", sans-serif';
        ctx.fillText('※ 도로가 계속 호텔 앞으로 돌아옴?', 42, 268);
      }
    },
    buildProps(builder) {
      addHotelWindow(builder, 0.6, 1.88, -3.78, 0, { width: 2.5, height: 1.72, openAperture: true });
      addHotelBed(builder, -2.45, -2.15, 0, {
        width: 1.65, length: 2.15, runnerColor: 0x5c7d99, withNightstand: true, withPendant: false
      });
      const desk = addHotelDesk(builder, 2.75, -2.95, 0, { width: 1.50, depth: 0.66 });
      addDeskChair(builder, 2.80, -2.18, Math.PI, { fabricColor: 0x5d7691 });
      addDeskLamp(builder, 3.20, desk.topY, -3.02, { lightColor: 0xffd78c, intensity: 0.8 });
      addGlassCup(builder, 2.48, desk.topY, -2.85);
      // 여행용 짐가방 + 코너 화분
      builder.makeBox(0.70, 0.54, 0.32, 0x628fb0, 3.35, 0.27, 1.35, { solid: true, roughness: 0.55 });
      addPottedPlant(builder, -3.5, 2.7, { scale: 0.94 });
    }
  },

  room_504: {
    id: 'room_504',
    roomNumber: '504',
    title: '호텔 5F · 504호 (노아)',
    npcId: 'guest_504',
    npcPos: { x: -0.55, z: -0.95 },
    corridorMapId: 'hotel_5f',
    returnPose: { x: 0.65, z: 0.0, yaw: Math.PI / 2 },
    wallColor: 0xc2c6bc,
    carpetColor: 0x2c3638,
    trimColor: 0x221f1a,
    sconceColor: 0xe6cfa4,
    sconceIntensity: 0.86,
    lampColor: 0xffcf88,
    hasRestBed: false,
    windowSpec: { x: -0.6, y: 1.88, width: 2.5, height: 1.72, floorLevel: 5 },
    poster: {
      x: 2.45,
      y: 1.88,
      z: -3.66,
      rotY: 0,
      w: 1.15,
      h: 0.85,
      draw(ctx, w, h) {
        ctx.fillStyle = '#ddd7c5';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#3b4238';
        ctx.lineWidth = 5;
        ctx.strokeRect(12, 12, w - 24, h - 24);
        ctx.fillStyle = '#262b24';
        ctx.font = 'bold 30px "Malgun Gothic", sans-serif';
        ctx.fillText('배관 · 소음 관찰 기록 (504호)', 32, 62);
        ctx.font = '22px "Malgun Gothic", sans-serif';
        ctx.fillText('- 01:40 : 5층 복도 바닥 저주파 진동', 32, 126);
        ctx.fillText('- 03:15 : 나선형 계단 아래쪽 철문 소리', 32, 174);
        ctx.fillStyle = '#8c2d38';
        ctx.fillText('※ 지하 B1 남쪽 구역 창밖 = 건물 외벽', 32, 240);
      }
    },
    buildProps(builder) {
      addHotelWindow(builder, -0.6, 1.88, -3.78, 0, { width: 2.5, height: 1.72, openAperture: true });
      addHotelBed(builder, 2.55, 0.45, -Math.PI / 2, {
        width: 1.50, length: 2.10, runnerColor: 0x4f5a4f, withNightstand: false, withPendant: false
      });
      addBookshelf(builder, -3.45, 0.2, Math.PI / 2);
      const desk = addHotelDesk(builder, 2.45, -3.02, 0, { width: 1.52, depth: 0.66, woodColor: 0x45382c });
      addDeskChair(builder, 2.50, -2.22, Math.PI, { fabricColor: 0x444b48 });
      addDeskLamp(builder, 2.95, desk.topY, -3.08, { lightColor: 0xffd288, intensity: 0.78 });
      addGlassCup(builder, 2.18, desk.topY, -2.90);
      addStorageBoxStack(builder, -3.15, -2.85, 0.12, { variant: 'small' });
    }
  },

  room_701: {
    id: 'room_701',
    roomNumber: '701',
    title: '호텔 7F · 701호 (하나)',
    npcId: 'guest_701',
    npcPos: { x: 0.35, z: -1.15 },
    corridorMapId: 'hotel_7f',
    returnPose: { x: -0.65, z: -5.5, yaw: -Math.PI / 2 },
    wallColor: 0xb6bec9,
    carpetColor: 0x2f2b3d,
    trimColor: 0x201d2b,
    sconceColor: 0xd9c2a3,
    sconceIntensity: 0.78,
    lampColor: 0xffd296,
    hasRestBed: false,
    windowSpec: { x: -0.6, y: 1.92, width: 2.8, height: 1.82, floorLevel: 7 },
    poster: {
      x: 2.5,
      y: 1.88,
      z: -3.66,
      rotY: 0,
      w: 0.92,
      h: 1.05,
      draw(ctx, w, h) {
        ctx.fillStyle = '#e8e4dc';
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#3d4c63';
        ctx.fillRect(0, 0, w, 92);
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 42px "Malgun Gothic", sans-serif';
        ctx.fillText('STAY CALENDAR', 36, 62);
        ctx.strokeStyle = '#9aa3b0';
        ctx.lineWidth = 2;
        let day = 1;
        for (let r = 0; r < 5; r++) {
          for (let c = 0; c < 6; c++) {
            const x = 24 + c * 78;
            const y = 114 + r * 86;
            ctx.strokeRect(x, y, 72, 76);
            ctx.fillStyle = '#333b45';
            ctx.font = '22px sans-serif';
            ctx.fillText(String(day), x + 8, y + 26);
            if (day <= 21) {
              ctx.strokeStyle = '#a83244';
              ctx.lineWidth = 4;
              ctx.beginPath();
              ctx.moveTo(x + 12, y + 14); ctx.lineTo(x + 60, y + 64);
              ctx.moveTo(x + 60, y + 14); ctx.lineTo(x + 12, y + 64);
              ctx.stroke();
              ctx.strokeStyle = '#9aa3b0';
              ctx.lineWidth = 2;
            }
            day++;
          }
        }
      }
    },
    buildProps(builder) {
      // 고층 실제 뚫린 창문 (7F 높이의 외부 3D 도시 야경 뷰)
      addHotelWindow(builder, -0.6, 1.92, -3.78, 0, { width: 2.8, height: 1.82, openAperture: true });

      // 모던 쇼파 + 커피 테이블 + 유리컵 + 화분
      addLoungeSofa(builder, -2.85, -0.45, Math.PI / 2, { fabricColor: 0x4b4659, withOttoman: false });
      const tbl = addCoffeeTable(builder, -1.45, -0.45, Math.PI / 2, { width: 1.05, depth: 0.56 });
      addGlassCup(builder, -1.42, tbl.topY, -0.35);

      // 7층 투숙객 방: 침대 제거 → 다수의 이삿짐·보관 상자 더미 배치 (v0.07 피드백 반영)
      addStorageBoxStack(builder, 2.95, 0.75, -Math.PI / 2, { variant: 'tall' });
      addStorageBoxStack(builder, 2.95, -1.15, -Math.PI / 2 + 0.08, { variant: 'wide' });
      addStorageBoxStack(builder, 2.75, 2.35, -0.25, { variant: 'small' });
      addStorageBoxStack(builder, -2.65, -2.95, 0.14, { variant: 'wide' });
      addFloorLamp(builder, 3.55, -2.75, { lightColor: 0xffd296, intensity: 0.72 });
      addPottedPlant(builder, -3.35, 2.55, { scale: 0.9 });
    }
  }
};
