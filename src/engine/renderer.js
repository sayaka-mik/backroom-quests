// Three.js 씬, 카메라(YXZ), PCFSoftShadow 렌더러, 무이음 프로시저럴 텍스처, 부드러운 감쇠 조명 프리셋

const THREE = window.THREE;

export function createToonGradient() {
  const colors = new Uint8Array([
    48, 48, 48, 255,
    115, 115, 115, 255,
    188, 188, 188, 255,
    255, 255, 255, 255
  ]);
  const tex = new THREE.DataTexture(colors, 4, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return tex;
}

function makeCanvasTex(drawFn, repX = 4, repY = 1, size = 256) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  drawFn(ctx, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repX, repY);
  tex.anisotropy = 4;
  return tex;
}

export function createProceduralTextures() {
  // 호텔 복도/객실 벽지 (세로 repeat=1로 가로 이음새 제거 + 미세 클래식 스트라이프)
  const hotelWall = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#d8d0c1';
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = 'rgba(110, 96, 78, 0.09)';
    for (let x = 0; x < w; x += 24) ctx.fillRect(x, 0, 6, h);
    // 상/하단 은은한 음영 그라데이션 (세로 반복=1)
    const topGrad = ctx.createLinearGradient(0, 0, 0, h * 0.16);
    topGrad.addColorStop(0, 'rgba(30, 22, 16, 0.22)');
    topGrad.addColorStop(1, 'rgba(30, 22, 16, 0)');
    ctx.fillStyle = topGrad;
    ctx.fillRect(0, 0, w, h * 0.16);

    const botGrad = ctx.createLinearGradient(0, h * 0.82, 0, h);
    botGrad.addColorStop(0, 'rgba(35, 25, 18, 0)');
    botGrad.addColorStop(1, 'rgba(35, 25, 18, 0.24)');
    ctx.fillStyle = botGrad;
    ctx.fillRect(0, h * 0.82, w, h * 0.18);

    for (let i = 0; i < 4500; i++) {
      const v = 185 + Math.floor(Math.random() * 40);
      ctx.fillStyle = `rgba(${v},${v - 5},${v - 12},0.22)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 4, 1, 256);

  // 호텔 어두운 카펫 (버건디/딥네이비 격자 패턴)
  const hotelCarpet = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#3d1e27';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(195, 155, 95, 0.14)';
    ctx.lineWidth = 2;
    for (let y = 0; y < h; y += 64) {
      for (let x = 0; x < w; x += 64) {
        ctx.strokeRect(x + 6, y + 6, 52, 52);
        ctx.beginPath();
        ctx.moveTo(x + 32, y + 12);
        ctx.lineTo(x + 52, y + 32);
        ctx.lineTo(x + 32, y + 52);
        ctx.lineTo(x + 12, y + 32);
        ctx.closePath();
        ctx.stroke();
      }
    }
    for (let i = 0; i < 6500; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,235,210,0.04)' : 'rgba(0,0,0,0.16)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 6, 12, 256);

  // 로비 대리석 타일
  const lobbyMarble = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#c8c0b2';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(65, 58, 50, 0.24)';
    ctx.lineWidth = 2;
    for (let p = 0; p <= w; p += 64) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
    }
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(55,48,40,0.08)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 6, 6, 256);

  // 백룸 B1 노란 벽지 — repeat.y = 1(무이음 세로 단일 스팬!) + 클래식 화살촉/스트라이프 패턴 + 하단 습기 얼룩
  const backroomWall = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#cfc378';
    ctx.fillRect(0, 0, w, h);

    // 세로 스트라이프 & 백룸 특유 반복 화살표 문양 (가로 Seamless)
    for (let x = 0; x < w; x += 32) {
      ctx.fillStyle = 'rgba(138, 124, 54, 0.20)';
      ctx.fillRect(x, 0, 4, h);
      ctx.fillStyle = 'rgba(148, 134, 60, 0.22)';
      for (let y = 0; y < h; y += 32) {
        ctx.beginPath();
        ctx.moveTo(x + 18, y + 6);
        ctx.lineTo(x + 24, y + 18);
        ctx.lineTo(x + 18, y + 15);
        ctx.lineTo(x + 12, y + 18);
        ctx.closePath();
        ctx.fill();
      }
    }

    // 상단 천장 몰딩 그림자
    const topG = ctx.createLinearGradient(0, 0, 0, h * 0.1);
    topG.addColorStop(0, 'rgba(52, 46, 20, 0.28)');
    topG.addColorStop(1, 'rgba(52, 46, 20, 0)');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, w, h * 0.1);

    // 하단 습기·얼룩 그라데이션 (repeat.y = 1이므로 바닥 쪽에만 정확히 형성됨!)
    const botG = ctx.createLinearGradient(0, h * 0.72, 0, h);
    botG.addColorStop(0, 'rgba(66, 54, 20, 0)');
    botG.addColorStop(0.65, 'rgba(66, 54, 20, 0.22)');
    botG.addColorStop(1, 'rgba(48, 38, 14, 0.48)');
    ctx.fillStyle = botG;
    ctx.fillRect(0, h * 0.72, w, h * 0.28);

    // 불규칙 습기 얼룩 반점 (하단부)
    for (let i = 0; i < 18; i++) {
      const rx = Math.random() * w;
      const ry = h * (0.76 + Math.random() * 0.22);
      const rad = 10 + Math.random() * 24;
      const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      rg.addColorStop(0, 'rgba(58, 46, 18, 0.22)');
      rg.addColorStop(1, 'rgba(58, 46, 18, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
    }

    // 미세 종이 질감 노이즈
    for (let i = 0; i < 8500; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,250,205,0.08)' : 'rgba(56,48,18,0.10)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 2, 1, 512);

  // 백룸 B1 2x2 흡음 천장 타일 (드롭 실링 격자 + 다공질 스페클)
  const backroomCeiling = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#c8be82';
    ctx.fillRect(0, 0, w, h);

    // 2x2 흡음 타일 미세 구멍 노이즈
    for (let i = 0; i < 9000; i++) {
      const dark = Math.random() > 0.35;
      ctx.fillStyle = dark ? 'rgba(62, 56, 30, 0.16)' : 'rgba(255, 250, 215, 0.10)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }

    // 2x2 T-bar 금속 격자 프레임 (512px -> 256px 간격)
    const step = w / 2;
    ctx.strokeStyle = 'rgba(72, 66, 40, 0.78)';
    ctx.lineWidth = 8;
    for (let p = 0; p <= w; p += step) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(220, 212, 165, 0.45)';
    ctx.lineWidth = 2;
    for (let p = 0; p <= w; p += step) {
      ctx.beginPath(); ctx.moveTo(p + 3, 0); ctx.lineTo(p + 3, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p + 3); ctx.lineTo(w, p + 3); ctx.stroke();
    }
  }, 24, 24, 512);

  // 백룸 B1 축축한 모노옐로우 카펫 (미세 습기 패치 포함)
  const backroomCarpet = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#9e8f4e';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 20; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      const rad = 18 + Math.random() * 44;
      const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      rg.addColorStop(0, 'rgba(58, 48, 20, 0.24)');
      rg.addColorStop(1, 'rgba(58, 48, 20, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 11000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(225,212,135,0.09)' : 'rgba(48,40,16,0.14)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 16, 16, 512);

  // 백룸 B2 청록 타일 / 콘크리트
  const backroomTile = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#485d64';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(18, 28, 32, 0.5)';
    ctx.lineWidth = 2;
    for (let p = 0; p <= w; p += 32) {
      ctx.beginPath(); ctx.moveTo(p, 0); ctx.lineTo(p, h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, p); ctx.lineTo(w, p); ctx.stroke();
    }
    for (let i = 0; i < 4800; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(180,220,230,0.06)' : 'rgba(12,20,24,0.14)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 8, 8, 256);

  // 야외 아스팔트 도로 (거친 입자 + 젖은 노면 광택 얼룩)
  const asphalt = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#2c313b';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 20; i++) {
      const rx = Math.random() * w;
      const ry = Math.random() * h;
      const rad = 22 + Math.random() * 52;
      const rg = ctx.createRadialGradient(rx, ry, 2, rx, ry, rad);
      rg.addColorStop(0, 'rgba(16, 20, 28, 0.36)');
      rg.addColorStop(1, 'rgba(16, 20, 28, 0)');
      ctx.fillStyle = rg;
      ctx.fillRect(rx - rad, ry - rad, rad * 2, rad * 2);
    }
    for (let i = 0; i < 12000; i++) {
      const v = 34 + Math.floor(Math.random() * 52);
      ctx.fillStyle = `rgba(${v},${v + 2},${v + 6},0.34)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 10, 4, 512);

  // 보도블록 (refs/야외_도로.jpg 감성: 비반복 해시로 자연스럽게 흩어진 회색/붉은/어두운 인터로킹 블록 + 낙엽)
  const sidewalkBricks = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#6c7076';
    ctx.fillRect(0, 0, w, h);
    const bw = 32;
    const bh = 16;
    for (let row = 0; row < h / bh; row++) {
      const offset = (row % 2) * (bw / 2);
      for (let col = -1; col < w / bw + 1; col++) {
        const bx = col * bw + offset;
        const by = row * bh;
        const rnd = Math.abs(Math.sin((row + 1) * 127.1 + (col + 7) * 311.7) * 43758.5453) % 1;
        let fill = '#878b91';
        if (rnd > 0.91) fill = '#8c5d56';       // 자연스럽게 산포된 붉은 포인트 벽돌
        else if (rnd < 0.14) fill = '#61656b';  // 어두운 회색 벽돌
        else if (rnd < 0.48) fill = '#7b7f86';
        ctx.fillStyle = fill;
        ctx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
      }
    }
    for (let i = 0; i < 7200; i++) {
      const isLeaf = i % 16 === 0;
      ctx.fillStyle = isLeaf ? 'rgba(155, 96, 48, 0.42)' : (Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(18,20,24,0.12)');
      ctx.fillRect(Math.random() * w, Math.random() * h, isLeaf ? 3 : 2, 2);
    }
  }, 14, 3, 512);

  // 주변 고층 오피스 빌딩 커튼월 격자 입면 (Color + Emissive 쌍, refs/야외_빌딩.jpg 감성)
  const makeOfficeFacadePair = (seedOffset = 0) => {
    const colCanvas = document.createElement('canvas');
    const emiCanvas = document.createElement('canvas');
    colCanvas.width = emiCanvas.width = 512;
    colCanvas.height = emiCanvas.height = 512;
    const cctx = colCanvas.getContext('2d');
    const ectx = emiCanvas.getContext('2d');

    cctx.fillStyle = '#1b2028';
    cctx.fillRect(0, 0, 512, 512);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);

    const cols = 8;
    const rows = 10;
    const cw = 512 / cols;
    const ch = 512 / rows;

    for (let r = 0; r < rows; r++) {
      // 층간 스팬드럴(수평 띠)
      cctx.fillStyle = '#252c36';
      cctx.fillRect(0, r * ch, 512, 8);
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 5;
        const y = r * ch + 10;
        const ww = cw - 10;
        const wh = ch - 14;
        const hval = Math.abs(Math.sin((r + 1) * 12.9898 + (c + 1 + seedOffset) * 78.233) * 43758.5453) % 1;

        if (hval > 0.42) {
          // 점등된 오피스 창문 (형광 백색 / 옅은 민트 / 따뜻한 주광 혼합)
          let winCol = '#dce7d8';
          if (hval > 0.84) winCol = '#ffe3b3';
          else if (hval > 0.68) winCol = '#cfe8f5';
          else if (hval > 0.54) winCol = '#e6eed8';

          cctx.fillStyle = winCol;
          cctx.fillRect(x, y, ww, wh);
          ectx.fillStyle = winCol;
          ectx.fillRect(x, y, ww, wh);

          // 실내 블라인드/천장등 줄무늬 디테일
          cctx.fillStyle = 'rgba(30, 38, 46, 0.28)';
          ectx.fillStyle = 'rgba(0, 0, 0, 0.35)';
          if (hval < 0.62) {
            cctx.fillRect(x, y, ww, wh * 0.42);
            ectx.fillRect(x, y, ww, wh * 0.42);
          }
          // 창문 중간 세로 프레임
          cctx.fillStyle = '#1b2028';
          ectx.fillStyle = '#000000';
          cctx.fillRect(x + ww / 2 - 1, y, 2, wh);
          ectx.fillRect(x + ww / 2 - 1, y, 2, wh);
        } else {
          // 소등된 어두운 반사 유리창
          cctx.fillStyle = '#10151e';
          cctx.fillRect(x, y, ww, wh);
          cctx.fillStyle = 'rgba(100, 125, 160, 0.14)';
          cctx.fillRect(x + 2, y + 2, ww - 4, wh * 0.35);
        }
      }
    }

    const map = new THREE.CanvasTexture(colCanvas);
    const emissiveMap = new THREE.CanvasTexture(emiCanvas);
    [map, emissiveMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
    });
    return { map, emissiveMap };
  };

  const officeFacadeA = makeOfficeFacadePair(1);
  const officeFacadeB = makeOfficeFacadePair(7);

  // 호텔 정면 상층부 객실 창문 격자 (refs/야외_호텔.jpg 감성: 어두운 석재 외벽 + 따뜻한 호박색 정사각 객실 창문)
  const makeHotelFacadePair = () => {
    const colCanvas = document.createElement('canvas');
    const emiCanvas = document.createElement('canvas');
    colCanvas.width = emiCanvas.width = 512;
    colCanvas.height = emiCanvas.height = 512;
    const cctx = colCanvas.getContext('2d');
    const ectx = emiCanvas.getContext('2d');

    // 어두운 웜 브라운-그레이 타일 외벽
    cctx.fillStyle = '#3a3430';
    cctx.fillRect(0, 0, 512, 512);
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, 512, 512);

    // 세로 석재 리브 + 층간 수평 몰딩
    const cols = 6;
    const rows = 6;
    const cw = 512 / cols;
    const ch = 512 / rows;

    for (let c = 0; c <= cols; c++) {
      cctx.fillStyle = '#2b2623';
      cctx.fillRect(c * cw - 4, 0, 8, 512);
    }
    for (let r = 0; r < rows; r++) {
      cctx.fillStyle = '#4c4540';
      cctx.fillRect(0, r * ch, 512, 6);
      for (let c = 0; c < cols; c++) {
        const x = c * cw + 20;
        const y = r * ch + 18;
        const ww = cw - 40;
        const wh = ch - 34;
        const hval = Math.abs(Math.sin((r + 2) * 19.3 + (c + 3) * 41.7) * 9123.4) % 1;

        // 창틀
        cctx.fillStyle = '#1e1a18';
        cctx.fillRect(x - 3, y - 3, ww + 6, wh + 6);

        if (hval > 0.34) {
          const warmCol = hval > 0.72 ? '#ffcf7d' : '#f2b866';
          cctx.fillStyle = warmCol;
          cctx.fillRect(x, y, ww, wh);
          ectx.fillStyle = warmCol;
          ectx.fillRect(x, y, ww, wh);
          // 커튼 그림자
          cctx.fillStyle = 'rgba(70, 42, 18, 0.25)';
          ectx.fillStyle = 'rgba(0, 0, 0, 0.25)';
          cctx.fillRect(x, y, ww * 0.22, wh);
          ectx.fillRect(x, y, ww * 0.22, wh);
        } else {
          cctx.fillStyle = '#17191f';
          cctx.fillRect(x, y, ww, wh);
        }
      }
    }

    const map = new THREE.CanvasTexture(colCanvas);
    const emissiveMap = new THREE.CanvasTexture(emiCanvas);
    [map, emissiveMap].forEach((t) => {
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 4;
    });
    return { map, emissiveMap };
  };
  const hotelFacade = makeHotelFacadePair();

  // 1F 상가 쇼윈도 유리창 CanvasTexture
  const shopfront = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#1d222b';
    ctx.fillRect(0, 0, w, h);
    // 내부 따뜻한 쇼윈도 조명
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#fff2cf');
    g.addColorStop(0.55, '#c7b89c');
    g.addColorStop(1, '#4b453e');
    ctx.fillStyle = g;
    ctx.fillRect(10, 12, w - 20, h - 24);
    // 유리창 멀리언 프레임 & 선반 실루엣
    ctx.fillStyle = '#20242c';
    ctx.fillRect(w * 0.33, 0, 8, h);
    ctx.fillRect(w * 0.66, 0, 8, h);
    ctx.fillRect(0, h * 0.72, w, 10);
    // 진열 실루엣
    ctx.fillStyle = 'rgba(35, 32, 30, 0.45)';
    ctx.fillRect(24, h * 0.48, 42, h * 0.24);
    ctx.fillRect(108, h * 0.42, 48, h * 0.30);
    ctx.fillRect(190, h * 0.50, 44, h * 0.22);
  }, 1, 1, 256);

  // 야간/새벽 하늘 그라데이션 스카이돔 텍스처 (칠흑 단색 방지)
  const makeSkyTex = (topHex, midHex, horHex) => {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 512;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 512);
    g.addColorStop(0.0, topHex);
    g.addColorStop(0.38, midHex);
    g.addColorStop(0.54, horHex);
    g.addColorStop(0.70, '#0a0e16');
    g.addColorStop(1.0, '#06080d');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 512);
    const tex = new THREE.CanvasTexture(c);
    return tex;
  };
  const skyDawn = makeSkyTex('#081226', '#16294d', '#2b3d5c');
  const skyEvening = makeSkyTex('#060914', '#131d36', '#282538');

  // === Task 03: 공용 가구·프롭용 프로시저럴 텍스처 ===
  // 1) 호텔 프론트 테라조 석재 (refs/개체ref_호텔데스크.jpg)
  const terrazzoStone = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#c8bca9';
    ctx.fillRect(0, 0, w, h);
    const chipCols = ['#8f8270', '#695d50', '#dfd6c5', '#4a4138', '#a69782'];
    for (let i = 0; i < 4200; i++) {
      ctx.fillStyle = chipCols[i % chipCols.length];
      const sz = 1 + (i % 3);
      ctx.fillRect(Math.random() * w, Math.random() * h, sz, sz);
    }
    // 석재 패널 세로 이음새
    ctx.strokeStyle = 'rgba(72, 62, 50, 0.28)';
    ctx.lineWidth = 2;
    for (let x = 64; x < w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
  }, 3, 1, 256);

  // 2) 월넛 / 오크 원목 나뭇결 (책상·책장·문)
  const woodGrain = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#6b4c35';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 2) {
      const wave = Math.sin(y * 0.08) * 10;
      const shade = 82 + Math.floor(Math.sin(y * 0.19) * 14);
      ctx.fillStyle = `rgba(${shade}, ${Math.floor(shade * 0.68)}, ${Math.floor(shade * 0.45)}, 0.28)`;
      ctx.fillRect(0, y, w, 2);
      if (y % 14 === 0) {
        ctx.fillStyle = 'rgba(34, 20, 10, 0.18)';
        ctx.fillRect(wave, y, w, 1);
      }
    }
  }, 2, 2, 256);

  // 3) 패브릭 직조 (쇼파·침대 러너·쿠션)
  const fabricWeave = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#b8b4ad';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 4) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
      ctx.fillRect(0, y, w, 1);
    }
    for (let x = 0; x < w; x += 4) {
      ctx.fillStyle = 'rgba(20, 20, 24, 0.10)';
      ctx.fillRect(x, 0, 1, h);
    }
    for (let i = 0; i < 3000; i++) {
      ctx.fillStyle = Math.random() > 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 4, 4, 256);

  // 4) 주름 린넨 램프갓 (refs/개체ref_램프.jpg)
  const lampPleats = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#f5ead6';
    ctx.fillRect(0, 0, w, h);
    for (let x = 0; x < w; x += 12) {
      const g = ctx.createLinearGradient(x, 0, x + 12, 0);
      g.addColorStop(0.0, 'rgba(135, 110, 80, 0.34)');
      g.addColorStop(0.45, 'rgba(255, 248, 232, 0.25)');
      g.addColorStop(1.0, 'rgba(135, 110, 80, 0.34)');
      ctx.fillStyle = g;
      ctx.fillRect(x, 0, 12, h);
    }
  }, 2, 1, 256);

  // 5) 객실 창문 너머 도시 야경 (refs/개체ref_침대.jpg)
  const nightWindowView = makeCanvasTex((ctx, w, h) => {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070c18');
    bg.addColorStop(0.55, '#111d34');
    bg.addColorStop(1, '#1a2438');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    // 원경 빌딩 실루엣 + 미세 야경 불빛
    const towers = [
      [8, 90, 44], [56, 65, 52], [112, 110, 42], [158, 52, 56], [218, 84, 38]
    ];
    towers.forEach(([tx, ty, tw], idx) => {
      ctx.fillStyle = '#0d1320';
      ctx.fillRect(tx, ty, tw, h - ty);
      for (let wy = ty + 10; wy < h - 12; wy += 12) {
        for (let wx = tx + 6; wx < tx + tw - 8; wx += 10) {
          const rnd = Math.abs(Math.sin(wx * 13.7 + wy * 29.1 + idx) * 4375.5) % 1;
          if (rnd > 0.56) {
            ctx.fillStyle = rnd > 0.82 ? 'rgba(255, 214, 145, 0.72)' : 'rgba(175, 212, 245, 0.58)';
            ctx.fillRect(wx, wy, 5, 6);
          }
        }
      }
    });
  }, 1, 1, 256);

  // 남쪽 구역 창문 바깥 — 어둡고 습기 찬 콘크리트/타일 외곽 건물 벽
  const exteriorBuilding = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#25282c';
    ctx.fillRect(0, 0, w, h);
    // 콘크리트 패널 타일 이음새
    ctx.strokeStyle = 'rgba(10, 12, 14, 0.65)';
    ctx.lineWidth = 3;
    for (let x = 0; x <= w; x += 64) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 64) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }
    // 불 꺼진 어두운 외벽 창문 실루엣 (기괴한 맞은편 건물 느낌)
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 2; col++) {
        const wx = 40 + col * 256;
        const wy = 42 + row * 256;
        ctx.fillStyle = '#0e1115';
        ctx.fillRect(wx, wy, 176, 152);
        ctx.strokeStyle = '#3a3f46';
        ctx.lineWidth = 6;
        ctx.strokeRect(wx, wy, 176, 152);
        ctx.beginPath();
        ctx.moveTo(wx + 88, wy); ctx.lineTo(wx + 88, wy + 152);
        ctx.stroke();
        // 창문 아래 빗물 얼룩
        const rg = ctx.createLinearGradient(0, wy + 152, 0, wy + 235);
        rg.addColorStop(0, 'rgba(8, 10, 12, 0.55)');
        rg.addColorStop(1, 'rgba(8, 10, 12, 0)');
        ctx.fillStyle = rg;
        ctx.fillRect(wx + 4, wy + 152, 168, 84);
      }
    }
    // 콘크리트 거친 노이즈
    for (let i = 0; i < 9500; i++) {
      const v = 22 + Math.floor(Math.random() * 34);
      ctx.fillStyle = `rgba(${v},${v + 1},${v + 2},0.32)`;
      ctx.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  }, 6, 3, 512);

  // 자판기 전면 조명 진열장 CanvasTexture (refs/개체ref_자판기.png 감성)
  const vendingDisplay = makeCanvasTex((ctx, w, h) => {
    ctx.fillStyle = '#eef4f8';
    ctx.fillRect(0, 0, w, h);
    const shelfYs = [72, 154, 236];
    const canCols = [
      '#d94343', '#2e86de', '#45a86b', '#e6a82e', '#6f4a8e', '#38a3b8', '#d97a38', '#48596e'
    ];
    shelfYs.forEach((sy, r) => {
      // 선반 그림자
      ctx.fillStyle = '#2e343b';
      ctx.fillRect(8, sy, w - 16, 10);
      // 가격 버튼 줄
      ctx.fillStyle = '#1d2228';
      ctx.fillRect(8, sy + 10, w - 16, 12);
      for (let i = 0; i < 8; i++) {
        const cx = 18 + i * 28;
        const col = canCols[(r * 3 + i) % canCols.length];
        ctx.fillStyle = col;
        ctx.fillRect(cx, sy - 44, 18, 42);
        // 캔 라벨 하이라이트
        ctx.fillStyle = 'rgba(255,255,255,0.65)';
        ctx.fillRect(cx + 2, sy - 30, 14, 10);
        // 가격 버튼 점등
        ctx.fillStyle = (i + r) % 4 === 0 ? '#ff6b6b' : '#7ef2a6';
        ctx.fillRect(cx + 5, sy + 13, 8, 5);
      }
    });
    // 상단 은은한 형광 발광 그라데이션
    const g = ctx.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, 'rgba(255,255,245,0.75)');
    g.addColorStop(1, 'rgba(255,255,245,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, 32);
  }, 1, 1, 256);

  return {
    hotelWall,
    hotelCarpet,
    lobbyMarble,
    backroomWall,
    backroomCeiling,
    backroomCarpet,
    backroomTile,
    asphalt,
    sidewalkBricks,
    officeFacadeA,
    officeFacadeB,
    hotelFacade,
    shopfront,
    skyDawn,
    skyEvening,
    terrazzoStone,
    woodGrain,
    fabricWeave,
    lampPleats,
    nightWindowView,
    exteriorBuilding,
    vendingDisplay
  };
}

export function createRendererContext(mountEl) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0c111d);
  scene.fog = new THREE.FogExp2(0x0f1626, 0.026);

  const camera = new THREE.PerspectiveCamera(
    65,
    window.innerWidth / window.innerHeight,
    0.08,
    140
  );
  camera.rotation.order = 'YXZ';

  const preserveBuf = Boolean(new URLSearchParams(window.location.search).get('verifyShot'));
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: preserveBuf });
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.physicallyCorrectLights = false;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  mountEl.appendChild(renderer.domElement);

  const toonGradient = createToonGradient();
  const textures = createProceduralTextures();

  // 공통 3-Layer 기본 조명 (각 맵이 4th Layer PointLight/벽등/형광등 추가)
  const ambientLight = new THREE.AmbientLight(0x283652, 0.45);
  const hemiLight = new THREE.HemisphereLight(0x4a638f, 0x151a24, 0.32);
  const dirLight = new THREE.DirectionalLight(0x9fbce8, 0.42);
  dirLight.position.set(16, 22, 12);
  dirLight.castShadow = true;
  dirLight.shadow.mapSize.set(1024, 1024);
  dirLight.shadow.camera.near = 2;
  dirLight.shadow.camera.far = 70;
  dirLight.shadow.camera.left = -28;
  dirLight.shadow.camera.right = 28;
  dirLight.shadow.camera.top = 28;
  dirLight.shadow.camera.bottom = -28;
  dirLight.shadow.bias = -0.002;

  scene.add(ambientLight);
  scene.add(hemiLight);
  scene.add(dirLight);

  const worldRoot = new THREE.Group();
  scene.add(worldRoot);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  function applyAtmosphere(presetName) {
    const presets = {
      hotel_dawn: {
        bg: 0x161d2c, fog: 0x1a202e, fogDensity: 0.024,
        ambColor: 0x4b566e, ambInt: 0.42,
        hemiSky: 0x7d8fb3, hemiGround: 0x24191e, hemiInt: 0.28,
        dirColor: 0xa8c2e8, dirInt: 0.32,
        exposure: 1.06,
        grain: 0.04, vignette: 0.36
      },
      hotel_evening: {
        bg: 0x120d16, fog: 0x17111c, fogDensity: 0.030,
        ambColor: 0x3d3042, ambInt: 0.35,
        hemiSky: 0x7a5748, hemiGround: 0x171018, hemiInt: 0.24,
        dirColor: 0xd99364, dirInt: 0.25,
        exposure: 1.04,
        grain: 0.055, vignette: 0.46
      },
      hotel_dark_corridor: {
        bg: 0x0e0c14, fog: 0x14111c, fogDensity: 0.040,
        ambColor: 0x2a2433, ambInt: 0.28,
        hemiSky: 0x4f445c, hemiGround: 0x120d12, hemiInt: 0.20,
        dirColor: 0x8a7aa8, dirInt: 0.14,
        exposure: 1.02,
        grain: 0.065, vignette: 0.56
      },
      backroom_b1: {
        // 눅눅한 누런/연두빛 백룸 안개 + 높은 명암 대비
        bg: 0x3b381e, fog: 0x3d3a20, fogDensity: 0.054,
        ambColor: 0x5c5832, ambInt: 0.32,
        hemiSky: 0x8f8a52, hemiGround: 0x2b2712, hemiInt: 0.26,
        dirColor: 0xfff5c0, dirInt: 0.08,
        exposure: 1.12,
        grain: 0.11, vignette: 0.62
      },
      backroom_b2: {
        bg: 0x091317, fog: 0x0b171c, fogDensity: 0.066,
        ambColor: 0x1d343d, ambInt: 0.34,
        hemiSky: 0x2b4a57, hemiGround: 0x091014, hemiInt: 0.22,
        dirColor: 0x6ba7bd, dirInt: 0.10,
        exposure: 1.06,
        grain: 0.12, vignette: 0.68
      },
      backroom_b3: {
        bg: 0x07050c, fog: 0x0a0712, fogDensity: 0.075,
        ambColor: 0x2a1a3d, ambInt: 0.30,
        hemiSky: 0x462866, hemiGround: 0x08050d, hemiInt: 0.20,
        dirColor: 0xa66eff, dirInt: 0.08,
        exposure: 1.05,
        grain: 0.13, vignette: 0.72
      }
    };

    const p = presets[presetName] || presets.hotel_dawn;
    scene.background.setHex(p.bg);
    scene.fog.color.setHex(p.fog);
    scene.fog.density = p.fogDensity;

    ambientLight.color.setHex(p.ambColor);
    ambientLight.intensity = p.ambInt;
    hemiLight.color.setHex(p.hemiSky);
    hemiLight.groundColor.setHex(p.hemiGround);
    hemiLight.intensity = p.hemiInt;
    dirLight.color.setHex(p.dirColor);
    dirLight.intensity = p.dirInt;
    renderer.toneMappingExposure = p.exposure || 1.06;

    // 약한 비네팅 & 필름 그레인 후처리 CSS 변수 반영
    const vigEl = document.getElementById('liminal-vignette');
    const grainEl = document.getElementById('film-grain');
    if (vigEl) vigEl.style.opacity = String(p.vignette ?? 0.4);
    if (grainEl) grainEl.style.opacity = String(p.grain ?? 0.05);
  }

  return {
    scene,
    camera,
    renderer,
    toonGradient,
    textures,
    ambientLight,
    hemiLight,
    dirLight,
    worldRoot,
    applyAtmosphere
  };
}
