// 모듈형 3D 맵 조립 헬퍼 (부드러운 MeshStandardMaterial, 건축 마감, 벽등, 입체문, 배전반+전선관, 슬라이딩 문, 조립형 아이템 프롭)

import { buildItemPropGroup } from './itemProps.js';

const THREE = window.THREE;

export class MapBuilder {
  constructor(rendererCtx, billboards) {
    this.ctx = rendererCtx;
    this.billboards = billboards;
    this.colliders = [];
    this.interactables = [];
    this.pointLights = [];
    this.virtualLights = [];
    this.lightPool = [];
    this.beacons = [];
    this.updaters = [];
    this.getFloorHeightAt = () => 0;
    this.customCollide = null;
  }

  clear() {
    this.billboards.clear();
    const root = this.ctx.worldRoot;
    const sharedTexSet = new Set();
    for (const val of Object.values(this.ctx.textures)) {
      if (!val) continue;
      if (val.isTexture) sharedTexSet.add(val);
      else if (typeof val === 'object') {
        if (val.map) sharedTexSet.add(val.map);
        if (val.emissiveMap) sharedTexSet.add(val.emissiveMap);
      }
    }
    sharedTexSet.add(this.ctx.toonGradient);

    const disposeObject = (obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        mats.forEach((m) => {
          if (m.map && !sharedTexSet.has(m.map)) m.map.dispose();
          if (m.emissiveMap && !sharedTexSet.has(m.emissiveMap)) m.emissiveMap.dispose();
          m.dispose();
        });
      }
      if (obj.children) {
        for (let i = obj.children.length - 1; i >= 0; i--) {
          disposeObject(obj.children[i]);
        }
      }
    };

    while (root.children.length > 0) {
      const child = root.children[0];
      root.remove(child);
      disposeObject(child);
    }

    this.colliders = [];
    this.interactables = [];
    this.pointLights = [];
    this.virtualLights = [];
    this.lightPool = [];
    this.beacons = [];
    this.updaters = [];
    this.getFloorHeightAt = () => 0;
    this.customCollide = null;
  }

  addCollider(cx, cz, w, d) {
    const col = {
      minX: cx - w / 2,
      maxX: cx + w / 2,
      minZ: cz - d / 2,
      maxZ: cz + d / 2,
      disabled: false
    };
    this.colliders.push(col);
    return col;
  }

  // 기본값을 부드러운 MeshStandardMaterial로 전환 (벽면 원형 하드 컷오프 제거!)
  makeBox(w, h, d, color, x, y, z, options = {}) {
    let mat;
    if (options.type === 'glass') {
      mat = new THREE.MeshStandardMaterial({
        color,
        transparent: true,
        opacity: options.opacity !== undefined ? options.opacity : 0.22,
        roughness: 0.14,
        metalness: 0.2,
        depthWrite: false
      });
    } else if (options.type === 'basic') {
      mat = new THREE.MeshBasicMaterial({
        color,
        map: options.map || null,
        fog: options.fog !== undefined ? options.fog : true,
        transparent: Boolean(options.transparent),
        opacity: options.opacity !== undefined ? options.opacity : 1
      });
    } else if (options.type === 'toon') {
      mat = new THREE.MeshToonMaterial({
        color,
        gradientMap: this.ctx.toonGradient,
        map: options.map || null,
        emissive: options.emissive || 0x000000,
        emissiveIntensity: options.emissiveIntensity || 0
      });
    } else {
      // 기본: 부드러운 감쇠를 지원하는 무광 PBR(MeshStandardMaterial)
      let tex = options.map || null;
      if (tex && (options.repeatX !== undefined || options.repeatY !== undefined || options.offsetY !== undefined)) {
        tex = tex.clone();
        tex.needsUpdate = true;
        tex.repeat.set(options.repeatX ?? tex.repeat.x, options.repeatY ?? tex.repeat.y);
        if (options.offsetY !== undefined) tex.offset.y = options.offsetY;
      }
      mat = new THREE.MeshStandardMaterial({
        color,
        map: tex,
        roughness: options.roughness !== undefined ? options.roughness : 0.88,
        metalness: options.metalness !== undefined ? options.metalness : 0.04,
        emissive: options.emissive || 0x000000,
        emissiveIntensity: options.emissiveIntensity || 0
      });
    }

    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    if (options.rotY) mesh.rotation.y = options.rotY;
    if (options.rotZ) mesh.rotation.z = options.rotZ;

    mesh.castShadow = options.castShadow !== undefined ? options.castShadow : true;
    mesh.receiveShadow = options.receiveShadow !== undefined ? options.receiveShadow : true;
    this.ctx.worldRoot.add(mesh);

    let collider = null;
    if (options.solid) {
      collider = this.addCollider(x, z, w, d);
    }
    return { mesh, collider };
  }

  _ensureLightPool(poolSize = 10) {
    if (this.lightPool.length >= poolSize) return;
    while (this.lightPool.length < poolSize) {
      const pl = new THREE.PointLight(0xffffff, 0, 24, 2);
      pl.visible = false;
      this.ctx.worldRoot.add(pl);
      this.lightPool.push(pl);
      this.pointLights.push(pl);
    }
  }

  // 부드러운 decay: 2 가상 광원 등록 (가장 가까운 10개만 GPU 풀에 동적 할당 → 대형 맵에서도 셰이더 한계·프레임 드랍 0%)
  addPointLight(x, y, z, color = 0xffdfa8, intensity = 1.0, distance = 18, castShadow = false, decay = 2) {
    if (castShadow) {
      const pl = new THREE.PointLight(color, intensity, distance, decay);
      pl.position.set(x, y, z);
      pl.castShadow = true;
      pl.shadow.mapSize.set(512, 512);
      pl.shadow.bias = -0.0025;
      this.ctx.worldRoot.add(pl);
      this.pointLights.push(pl);
      return pl;
    }
    this._ensureLightPool(10);
    const vlight = {
      position: { x, y, z },
      color,
      intensity,
      baseIntensity: intensity,
      distance,
      decay,
      visible: true
    };
    this.virtualLights.push(vlight);
    return vlight;
  }

  // 매립형 천장 형광등 패널 (옵션: 미세 깜빡임 flicker)
  addRecessedFluorescent(x, ceilingY, z, w = 1.65, d = 0.85, color = 0xfff7cc, intensity = 1.15, distance = 22, castShadow = false, flicker = false) {
    this.makeBox(w + 0.08, 0.04, d + 0.08, 0x6f6948, x, ceilingY - 0.015, z, { castShadow: false, roughness: 0.7 });
    const panel = this.makeBox(w, 0.025, d, 0xfffce8, x, ceilingY - 0.032, z, {
      emissive: color,
      emissiveIntensity: intensity > 0 ? 1.35 : 0.08,
      castShadow: false,
      roughness: 0.3
    });
    const light = intensity > 0
      ? this.addPointLight(x, ceilingY - 0.32, z, color, intensity, distance, castShadow, 2)
      : null;

    if (flicker && light) {
      const seed = (x * 13.7 + z * 7.3) % 10;
      this.updaters.push((elapsed) => {
        const wave = Math.sin(elapsed * 21 + seed) * Math.sin(elapsed * 7.3 + seed * 2);
        const dim = wave > 0.72 ? 0.35 : 1.0;
        light.intensity = intensity * dim;
        panel.mesh.material.emissiveIntensity = 1.35 * dim;
      });
    }
    return { panel, light };
  }

  // 호텔 복도/객실용 따뜻한 벽등 (Wall Sconce, 2700K~3000K)
  addWallSconce(x, y, z, facing = 'east', { color = 0xffc982, intensity = 0.95, distance = 13, flicker = false } = {}) {
    const dir = { east: [1, 0], west: [-1, 0], south: [0, 1], north: [0, -1] }[facing] || [1, 0];
    const [dx, dz] = dir;

    // 어두운 브론즈 브래킷 + 따뜻한 유리 갓
    this.makeBox(0.12, 0.24, 0.12, 0x3b2c20, x + dx * 0.05, y, z + dz * 0.05, { castShadow: false, metalness: 0.65, roughness: 0.35 });
    const shade = this.makeBox(0.18, 0.22, 0.18, 0xfff0d4, x + dx * 0.16, y + 0.05, z + dz * 0.16, {
      emissive: color,
      emissiveIntensity: 1.2,
      castShadow: false,
      roughness: 0.35
    });

    const pl = intensity > 0
      ? this.addPointLight(x + dx * 0.45, y + 0.08, z + dz * 0.45, color, intensity, distance, false, 2)
      : null;

    if (flicker && pl) {
      this.updaters.push((elapsed) => {
        const f = Math.sin(elapsed * 19) * Math.sin(elapsed * 5.7) > 0.76 ? 0.28 : 1.0;
        pl.intensity = intensity * f;
        shade.mesh.material.emissiveIntensity = 1.2 * f;
      });
    }
    return { shade, light: pl };
  }

  // 건축 마감: 벽-바닥 걸레받이(Baseboard) + 천장 몰딩(Crown Molding)
  addWallTrim(x, z, length, ceilingY, axis = 'x', trimColor = 0x2c1e16, moldingColor = 0x3a2a20) {
    const isX = axis === 'x';
    const bw = isX ? length : 0.07;
    const bd = isX ? 0.07 : length;
    // 걸레받이 (y = 0 ~ 0.16)
    this.makeBox(bw, 0.16, bd, trimColor, x, 0.08, z, { castShadow: false, roughness: 0.75 });
    // 천장 몰딩 (y = ceilingY - 0.12 ~ ceilingY)
    if (moldingColor !== null) {
      this.makeBox(bw, 0.12, bd, moldingColor, x, ceilingY - 0.06, z, { castShadow: false, roughness: 0.8 });
    }
  }

  // 입체 호텔 객실 문 (refs/개체ref_문.png: 이중 단차 문틀 + 나뭇결 2패널 음각 몰딩 + 에스커천/레버 손잡이 + 황동 명판)
  addRoomDoor({ x, z, facing = 'east', roomNumber, occupied = false, residentName = '', onInteract = null }) {
    const rotY = { south: 0, north: Math.PI, west: -Math.PI / 2, east: Math.PI / 2 }[facing] || 0;
    const normal = { south: [0, 1], north: [0, -1], west: [-1, 0], east: [1, 0] }[facing];
    const [nx, nz] = normal;

    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.ctx.worldRoot.add(g);

    const doorW = 1.12;
    const doorH = 2.26;
    const woodTex = this.ctx.textures.woodGrain;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, map: woodTex, roughness: 0.72 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x573c26, map: woodTex, roughness: 0.68 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x452f1d, map: woodTex, roughness: 0.76 });
    const panelMat = new THREE.MeshStandardMaterial({ color: 0x4e3521, map: woodTex, roughness: 0.74 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xc9a85c, metalness: 0.84, roughness: 0.24 });

    const part = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      m.receiveShadow = true;
      g.add(m);
      return m;
    };

    // 외곽 입체 문틀 (좌/우/상단 단차 케이싱 — 바닥 y=0 밀착)
    const sideX = doorW / 2 + 0.055;
    part(new THREE.BoxGeometry(0.11, doorH + 0.10, 0.16), frameMat, -sideX, (doorH + 0.10) / 2, 0.04);
    part(new THREE.BoxGeometry(0.11, doorH + 0.10, 0.16), frameMat, sideX, (doorH + 0.10) / 2, 0.04);
    part(new THREE.BoxGeometry(doorW + 0.24, 0.12, 0.18), frameMat, 0, doorH + 0.05, 0.04);
    // 문 본체
    part(new THREE.BoxGeometry(doorW, doorH, 0.08), leafMat, 0, doorH / 2, 0.02);

    // 2단 입체 몰딩 패널 (상단 세로 긴 패널 + 하단 정사각 패널, refs/개체ref_문.png)
    [[1.52, 0.88], [0.54, 0.68]].forEach(([py, ph]) => {
      part(new THREE.BoxGeometry(0.76, ph, 0.028), trimMat, 0, py, 0.064);
      part(new THREE.BoxGeometry(0.66, ph - 0.10, 0.026), panelMat, 0, py, 0.072);
    });

    // 금속 레버 손잡이 + 백플레이트 + 열쇠구멍
    const hx = 0.42;
    const hy = 1.04;
    part(new THREE.BoxGeometry(0.055, 0.19, 0.018), brassMat, hx, hy, 0.068);
    part(new THREE.CylinderGeometry(0.014, 0.014, 0.055, 10), brassMat, hx, hy + 0.03, 0.095).rotation.x = Math.PI / 2;
    part(new THREE.BoxGeometry(0.14, 0.024, 0.024), brassMat, hx - 0.055, hy + 0.03, 0.122);
    part(new THREE.CylinderGeometry(0.012, 0.012, 0.016, 8), new THREE.MeshStandardMaterial({ color: 0x1e1a16 }), hx, hy - 0.045, 0.076).rotation.x = Math.PI / 2;

    // 호수 명판 (CanvasTexture)
    this.addSignPlate(
      x + nx * 0.095,
      1.84,
      z + nz * 0.095,
      rotY,
      String(roomNumber),
      occupied ? '#291d14' : '#1e1916',
      occupied ? '#f0cf88' : '#8a7c6b',
      0.34,
      0.17
    );

    if (occupied && onInteract) {
      this.addInteractable({
        id: `door_${roomNumber}`,
        type: 'door',
        x: x + nx * 0.85,
        z: z + nz * 0.85,
        radius: 1.85,
        priority: 2,
        label: residentName ? `[F] ${roomNumber}호 노크하기 (${residentName})` : `[F] ${roomNumber}호 들어가기`,
        active: true,
        onInteract
      });
    }
  }

  // 벽 밀착형 금속 배전반 + 천장 전선 파이프 2줄 + 물리 LED 표시등 (파란 UI 테두리 없음!)
  addBreakerBox({ id, x, z, ceilingY, facing = 'south', active = false, label, onInteract }) {
    const normal = { south: [0, 1], north: [0, -1], west: [-1, 0], east: [1, 0] }[facing];
    const [nx, nz] = normal;
    const isEW = facing === 'east' || facing === 'west';

    const boxY = 1.48;
    const boxW = isEW ? 0.24 : 0.72;
    const boxD = isEW ? 0.72 : 0.24;

    // 금속 외함 + 문틈 프레임 + 하단 물리 레버
    this.makeBox(boxW, 0.96, boxD, 0x3b4248, x + nx * 0.12, boxY, z + nz * 0.12, {
      metalness: 0.55, roughness: 0.45, castShadow: true
    });
    this.makeBox(isEW ? 0.04 : 0.60, 0.82, isEW ? 0.60 : 0.04, 0x4b535a, x + nx * 0.24, boxY, z + nz * 0.24, {
      metalness: 0.5, roughness: 0.4, castShadow: false
    });
    const lever = this.makeBox(isEW ? 0.14 : 0.08, 0.20, isEW ? 0.08 : 0.14, 0x22262b, x + nx * 0.30, boxY - 0.14, z + nz * 0.30, {
      metalness: 0.7, roughness: 0.3, castShadow: false
    });
    // 작은 물리 LED 표시등
    const led = this.makeBox(0.06, 0.06, 0.06, active ? 0x52ff7d : 0xd93838, x + nx * 0.27, boxY + 0.26, z + nz * 0.27, {
      emissive: active ? 0x2ae058 : 0xb81d1d,
      emissiveIntensity: 1.25,
      castShadow: false
    });

    // 천장으로 올라가는 금속 전선 파이프 2줄
    const pipeH = Math.max(0.4, ceilingY - (boxY + 0.48));
    const pipeY = boxY + 0.48 + pipeH / 2;
    [-0.18, 0.18].forEach((off) => {
      const px = x + nx * 0.09 + (isEW ? 0 : off);
      const pz = z + nz * 0.09 + (isEW ? off : 0);
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.032, 0.032, pipeH, 8),
        new THREE.MeshStandardMaterial({ color: 0x565d63, metalness: 0.72, roughness: 0.38 })
      );
      cyl.position.set(px, pipeY, pz);
      this.ctx.worldRoot.add(cyl);
    });

    const inter = this.addInteractable({
      id,
      type: 'puzzle',
      x: x + nx * 0.9,
      z: z + nz * 0.9,
      radius: 2.1,
      priority: 1,
      label,
      active: !active,
      onInteract: (self) => {
        if (onInteract) onInteract(self, led.mesh, lever.mesh);
      }
    });
    return { led: led.mesh, lever: lever.mesh, interactable: inter };
  }

  // 슬라이드해서 열리는 산업용 금속 보안문 (글자/소멸 없음!)
  addSlidingDoor({ id, x, z, width = 3.8, height = 3.2, axis = 'x', isOpen = false, label, onTryOpen }) {
    const isX = axis === 'x';
    const frameCol = 0x2e343a;
    // 상단 레일 & 좌우 가이드 프레임
    this.makeBox(isX ? width + 0.2 : 0.34, 0.16, isX ? 0.34 : width + 0.2, frameCol, x, height - 0.08, z, {
      metalness: 0.6, roughness: 0.4, castShadow: false
    });

    const doorGroup = new THREE.Group();
    doorGroup.position.set(x, 0, z);
    this.ctx.worldRoot.add(doorGroup);

    const doorMat = new THREE.MeshStandardMaterial({ color: 0x4b535b, metalness: 0.58, roughness: 0.46 });
    const panel = new THREE.Mesh(new THREE.BoxGeometry(isX ? width - 0.08 : 0.22, height - 0.16, isX ? 0.22 : width - 0.08), doorMat);
    panel.position.y = (height - 0.16) / 2;
    panel.castShadow = true;
    panel.receiveShadow = true;
    doorGroup.add(panel);

    // 산업용 가로 리브(보강대) 3줄 + 노란/검정 안전 경고 줄무늬
    const ribMat = new THREE.MeshStandardMaterial({ color: 0x383f47, metalness: 0.65, roughness: 0.4 });
    [0.55, 1.55, 2.45].forEach((ry) => {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(isX ? width - 0.12 : 0.28, 0.10, isX ? 0.28 : width - 0.12), ribMat);
      rib.position.y = ry;
      doorGroup.add(rib);
    });

    // 벽 옆 물리 카드 리더기 + 작은 LED
    const readerOffset = width / 2 + 0.25;
    const rx = isX ? x + readerOffset : x + 0.28;
    const rz = isX ? z + 0.28 : z + readerOffset;
    this.makeBox(0.18, 0.28, 0.14, 0x242a30, rx, 1.32, rz, { metalness: 0.5, roughness: 0.4, castShadow: false });
    const readerLed = this.makeBox(0.05, 0.05, 0.05, isOpen ? 0x4dff7e : 0xe03846, rx, 1.40, rz + (isX ? 0.07 : 0), {
      emissive: isOpen ? 0x28cc55 : 0xb81f2c,
      emissiveIntensity: 1.2,
      castShadow: false
    });

    const col = this.addCollider(x, z, isX ? width : 0.35, isX ? 0.35 : width);
    let slideProgress = isOpen ? 1 : 0;
    let opening = false;
    if (isOpen) {
      col.disabled = true;
      if (isX) doorGroup.position.x = x - width + 0.15;
      else doorGroup.position.z = z - width + 0.15;
    }

    this.updaters.push((elapsed, dt) => {
      if (!opening || slideProgress >= 1) return;
      slideProgress = Math.min(1, slideProgress + dt * 0.95);
      const ease = 1 - Math.pow(1 - slideProgress, 3);
      const shift = (width - 0.15) * ease;
      if (isX) doorGroup.position.x = x - shift;
      else doorGroup.position.z = z - shift;
      if (slideProgress >= 0.65) col.disabled = true;
    });

    const openNow = () => {
      opening = true;
      inter.active = false;
      readerLed.mesh.material.color.setHex(0x4dff7e);
      readerLed.mesh.material.emissive.setHex(0x28cc55);
    };

    const inter = this.addInteractable({
      id,
      type: 'puzzle',
      x: isX ? x : x + 0.85,
      z: isX ? z + 0.95 : z,
      radius: 2.35,
      priority: 1,
      label,
      active: !isOpen,
      onInteract: () => {
        if (onTryOpen && onTryOpen()) {
          openNow();
        }
      }
    });

    return { doorGroup, collider: col, interactable: inter, openNow };
  }

  // 물리적 개구부가 있는 실내 창문 벽체 세그먼트 (창틀 + 중간 빗살 + 반투명 유리)
  addWindowWall({ x, z, length = 4.0, height = 3.2, thickness = 0.3, axis = 'z', winWidth = 2.1, winBottom = 1.05, winTop = 2.35, wallColor = 0xd4c87f, wallTex = null, baseColor = 0x3b2c1a }) {
    const isZ = axis === 'z';
    const sideLen = Math.max(0.2, (length - winWidth) / 2);
    const topH = Math.max(0.2, height - winTop);
    const winH = winTop - winBottom;
    const winMidY = (winBottom + winTop) / 2;

    const repFull = Math.max(1, Math.round(length / 3.8));
    const makeWallSlice = (w, sliceH, d, sx, sy, sz, repX, yStart) => {
      const matOpts = {
        map: wallTex,
        repeatX: repX,
        repeatY: sliceH / height,
        offsetY: yStart / height,
        castShadow: false,
        roughness: 0.92
      };
      this.makeBox(w, sliceH, d, wallColor, sx, sy, sz, matOpts);
    };

    // 하단 벽 + 상단 벽 (세로 UV 연속 슬라이싱 → 가로 이음새 0%)
    makeWallSlice(isZ ? thickness : length, winBottom, isZ ? length : thickness, x, winBottom / 2, z, repFull, 0);
    makeWallSlice(isZ ? thickness : length, topH, isZ ? length : thickness, x, winTop + topH / 2, z, repFull, winTop);

    // 좌·우 기둥 벽
    const sideOffset = winWidth / 2 + sideLen / 2;
    const repSide = Math.max(1, Math.round(sideLen / 3.8));
    if (isZ) {
      makeWallSlice(thickness, winH, sideLen, x, winMidY, z - sideOffset, repSide, winBottom);
      makeWallSlice(thickness, winH, sideLen, x, winMidY, z + sideOffset, repSide, winBottom);
    } else {
      makeWallSlice(sideLen, winH, thickness, x - sideOffset, winMidY, z, repSide, winBottom);
      makeWallSlice(sideLen, winH, thickness, x + sideOffset, winMidY, z, repSide, winBottom);
    }

    // 전체 구간 단일 충돌체 & 바닥 걸레받이
    this.addCollider(x, z, isZ ? thickness : length, isZ ? length : thickness);
    this.makeBox(isZ ? thickness + 0.05 : length + 0.04, 0.14, isZ ? length + 0.04 : thickness + 0.05, baseColor, x, 0.07, z, {
      castShadow: false, roughness: 0.82
    });

    // 어두운 알루미늄 창틀 (상/하/좌/우 + 중앙 수직 빗살 + 창턱)
    const frameCol = 0x2b3036;
    const fDepth = thickness + 0.06;
    if (isZ) {
      this.makeBox(fDepth, 0.07, winWidth + 0.08, frameCol, x, winBottom + 0.035, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(fDepth, 0.07, winWidth + 0.08, frameCol, x, winTop - 0.035, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(fDepth, winH, 0.07, frameCol, x, winMidY, z - winWidth / 2 + 0.035, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(fDepth, winH, 0.07, frameCol, x, winMidY, z + winWidth / 2 - 0.035, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(fDepth * 0.75, winH, 0.05, frameCol, x, winMidY, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      // 먼지 낀 유리판
      this.makeBox(0.025, winH - 0.12, winWidth - 0.12, 0x7c939e, x, winMidY, z, {
        type: 'glass', opacity: 0.22, castShadow: false, receiveShadow: false
      });
    } else {
      this.makeBox(winWidth + 0.08, 0.07, fDepth, frameCol, x, winBottom + 0.035, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(winWidth + 0.08, 0.07, fDepth, frameCol, x, winTop - 0.035, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(0.07, winH, fDepth, frameCol, x - winWidth / 2 + 0.035, winMidY, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(0.07, winH, fDepth, frameCol, x + winWidth / 2 - 0.035, winMidY, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(0.05, winH, fDepth * 0.75, frameCol, x, winMidY, z, { metalness: 0.5, roughness: 0.45, castShadow: false });
      this.makeBox(winWidth - 0.12, winH - 0.12, 0.025, 0x7c939e, x, winMidY, z, {
        type: 'glass', opacity: 0.22, castShadow: false, receiveShadow: false
      });
    }
  }

  // 랜드마크 소품 1: 자판기 (refs/개체ref_자판기.png: 리세스 유리 쇼케이스 + 내부 3단 입체 캔 21개 + 상부 조명 + 동전/배출구)
  addVendingMachine(x, z, facing = 'south', addGlowLight = true) {
    const rotY = { south: 0, north: Math.PI, east: Math.PI / 2, west: -Math.PI / 2 }[facing] || 0;
    const isEW = facing === 'east' || facing === 'west';
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.ctx.worldRoot.add(g);

    const bodyMat = new THREE.MeshStandardMaterial({ color: 0x262120, roughness: 0.52, metalness: 0.38 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x161414, roughness: 0.45, metalness: 0.55 });
    const innerMat = new THREE.MeshStandardMaterial({ color: 0xdce4eb, emissive: 0xfff3dc, emissiveIntensity: 0.48, roughness: 0.5 });
    const shelfMat = new THREE.MeshStandardMaterial({ color: 0x3b4047, metalness: 0.65, roughness: 0.35 });
    const chuteMat = new THREE.MeshStandardMaterial({ color: 0x5c6269, roughness: 0.32, metalness: 0.72 });

    const addM = (geo, mat, px, py, pz) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(px, py, pz);
      g.add(m);
      return m;
    };

    // 바닥 받침발 4개 (y = 0 ~ 0.04)
    [[-0.46, -0.30], [0.46, -0.30], [-0.46, 0.30], [0.46, 0.30]].forEach(([fx, fz]) => {
      addM(new THREE.BoxGeometry(0.10, 0.04, 0.10), trimMat, fx, 0.02, fz);
    });

    // 후면·하부·상부·좌우 캐비닛 (전면 상단 y: 1.00~1.88, x: -0.46~0.46은 진짜 오목한 유리 진열장으로 구성!)
    addM(new THREE.BoxGeometry(1.14, 0.96, 0.74), bodyMat, 0, 0.52, 0).castShadow = true; // 하부 몸체
    addM(new THREE.BoxGeometry(1.14, 0.10, 0.74), bodyMat, 0, 1.93, 0);                   // 상단 천장
    addM(new THREE.BoxGeometry(0.11, 0.90, 0.74), bodyMat, -0.515, 1.44, 0);              // 좌측 기둥
    addM(new THREE.BoxGeometry(0.11, 0.90, 0.74), bodyMat, 0.515, 1.44, 0);               // 우측 기둥
    addM(new THREE.BoxGeometry(0.94, 0.90, 0.52), bodyMat, 0, 1.44, -0.11);               // 진열장 뒷벽

    // 진열장 내부 발광 배경판 + 상단 형광 바
    addM(new THREE.PlaneGeometry(0.90, 0.86), innerMat, 0, 1.44, 0.158);
    addM(new THREE.BoxGeometry(0.86, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: 0xfff8e6 }), 0, 1.86, 0.28);

    // 내부 3단 선반 + 3D 음료 캔/페트병 21개 (저채도 현실 컬러 + 버튼 LED 줄)
    const canCols = [0x9e3b38, 0x3b688c, 0x487a58, 0xc29340, 0xd4cfc4, 0x566475, 0x8f5b3c];
    const canMats = canCols.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.32, metalness: 0.35 }));
    const labelMat = new THREE.MeshStandardMaterial({ color: 0xeae6dc, roughness: 0.6 });
    const canGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.13, 8);
    const labelGeo = new THREE.CylinderGeometry(0.029, 0.029, 0.045, 8);

    [1.64, 1.38, 1.12].forEach((sy, row) => {
      // 물리 선반 + 가격 버튼 레일
      addM(new THREE.BoxGeometry(0.90, 0.022, 0.19), shelfMat, 0, sy - 0.075, 0.25);
      addM(new THREE.BoxGeometry(0.88, 0.032, 0.03), trimMat, 0, sy - 0.095, 0.34);
      for (let i = 0; i < 7; i++) {
        const cx = -0.36 + i * 0.12;
        const isTall = (row === 1 && i < 4);
        const can = addM(canGeo, canMats[(row * 3 + i) % canMats.length], cx, sy + (isTall ? 0.01 : 0.0), 0.24);
        if (isTall) can.scale.set(0.95, 1.25, 0.95);
        addM(labelGeo, labelMat, cx, sy + 0.005, 0.24);
        // 작은 구매 버튼 점등
        const btnCol = (i + row) % 5 === 0 ? 0xd94848 : 0x6bffa8;
        addM(new THREE.BoxGeometry(0.035, 0.016, 0.015), new THREE.MeshBasicMaterial({ color: btnCol }), cx, sy - 0.095, 0.358);
      }
    });

    // 전면 투명 유리창 (광택 반사, 안쪽 3D 캔이 선명하게 투과됨!)
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xdceeff, transparent: true, opacity: 0.18, roughness: 0.08, metalness: 0.25, depthWrite: false
    });
    addM(new THREE.PlaneGeometry(0.92, 0.88), glassMat, 0, 1.44, 0.368);

    // 좌측 안내 스티커(인쇄 안내문 CanvasTexture) + 우측 동전 투입구·지폐 리더·초록 LED 표시부
    const nc = document.createElement('canvas');
    nc.width = 128;
    nc.height = 96;
    const nctx = nc.getContext('2d');
    nctx.fillStyle = '#d4cec2';
    nctx.fillRect(0, 0, 128, 96);
    nctx.fillStyle = '#33363b';
    nctx.fillRect(8, 8, 112, 16);
    nctx.fillStyle = '#52565c';
    for (let y = 34; y < 84; y += 11) {
      nctx.fillRect(10, y, 86 + ((y * 7) % 24), 5);
    }
    const noticeTex = new THREE.CanvasTexture(nc);
    addM(new THREE.PlaneGeometry(0.28, 0.22), new THREE.MeshStandardMaterial({ map: noticeTex, roughness: 0.8 }), -0.30, 0.78, 0.374);
    addM(new THREE.BoxGeometry(0.26, 0.30, 0.04), trimMat, 0.32, 0.78, 0.372);
    addM(new THREE.BoxGeometry(0.11, 0.035, 0.016), new THREE.MeshBasicMaterial({ color: 0x6bff9c }), 0.32, 0.86, 0.394);
    addM(new THREE.BoxGeometry(0.14, 0.025, 0.016), chuteMat, 0.32, 0.76, 0.394); // 지폐 투입구

    // 하단 깊은 음료 투출구 (어두운 내부 + 은색 푸시 플랩)
    addM(new THREE.BoxGeometry(0.78, 0.25, 0.06), trimMat, -0.08, 0.42, 0.365);
    addM(new THREE.BoxGeometry(0.68, 0.15, 0.03), chuteMat, -0.08, 0.44, 0.388);

    if (addGlowLight) {
      const normal = { south: [0, 1], north: [0, -1], east: [1, 0], west: [-1, 0] }[facing] || [0, 1];
      this.addPointLight(x + normal[0] * 0.85, 1.45, z + normal[1] * 0.85, 0xe8f4ff, 0.65, 8.5, false, 2);
    }

    this.addCollider(x, z, isEW ? 0.78 : 1.16, isEW ? 1.16 : 0.78);
    return g;
  }

  // 랜드마크 소품 2: 라바콘 / 안전콘 (바닥 밀착 고무 받침 + 주황 원뿔 + 반사띠 2줄)
  addTrafficCone(x, z, solid = false) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    this.ctx.worldRoot.add(g);

    const baseMat = new THREE.MeshStandardMaterial({ color: 0x1e2024, roughness: 0.85 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xcf4d19, roughness: 0.55 });
    const stripeMat = new THREE.MeshStandardMaterial({
      color: 0xeceee8, roughness: 0.35, emissive: 0x45453c, emissiveIntensity: 0.25
    });

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.045, 0.36), baseMat);
    base.position.y = 0.0225;
    base.castShadow = true;
    base.receiveShadow = true;
    g.add(base);

    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.142, 0.64, 14), coneMat);
    body.position.y = 0.045 + 0.32;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);

    const band1 = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.088, 0.10, 14), stripeMat);
    band1.position.y = 0.44;
    g.add(band1);

    const band2 = new THREE.Mesh(new THREE.CylinderGeometry(0.102, 0.118, 0.08, 14), stripeMat);
    band2.position.y = 0.26;
    g.add(band2);

    if (solid) this.addCollider(x, z, 0.36, 0.36);
    return g;
  }

  // 랜드마크 소품 3: 소화기 (바닥 밀착 금속 원통 + 밸브 + 손잡이 + 고무 호스 + 라벨)
  addFireExtinguisher(x, z, rotY = 0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    this.ctx.worldRoot.add(g);

    const redMat = new THREE.MeshStandardMaterial({ color: 0x992020, roughness: 0.38, metalness: 0.35 });
    const blackMat = new THREE.MeshStandardMaterial({ color: 0x1b1e22, roughness: 0.65, metalness: 0.4 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xb89644, roughness: 0.32, metalness: 0.8 });
    const labelMat = new THREE.MeshStandardMaterial({ color: 0xe6e0cf, roughness: 0.8 });

    // 바닥 받침 링
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.09, 0.03, 14), blackMat);
    rim.position.y = 0.015;
    g.add(rim);

    // 붉은 압력 원통 + 상단 돔
    const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.46, 14), redMat);
    tank.position.y = 0.03 + 0.23;
    tank.castShadow = true;
    tank.receiveShadow = true;
    g.add(tank);

    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.085, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), redMat);
    dome.position.y = 0.49;
    g.add(dome);

    // 전면 안내 라벨
    const label = new THREE.Mesh(new THREE.CylinderGeometry(0.087, 0.087, 0.16, 14, 1, true, -0.7, 1.4), labelMat);
    label.position.y = 0.31;
    g.add(label);

    // 황동 목 + 검은 레버 손잡이 + 노즐 호스
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.07, 10), brassMat);
    neck.position.y = 0.59;
    g.add(neck);

    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.018, 0.03), blackMat);
    handleTop.position.set(0.05, 0.635, 0);
    handleTop.rotation.z = 0.22;
    g.add(handleTop);

    const handleBot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.018, 0.03), blackMat);
    handleBot.position.set(0.045, 0.60, 0);
    g.add(handleBot);

    const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.36, 8), blackMat);
    hose.position.set(-0.095, 0.42, 0.02);
    hose.rotation.z = -0.14;
    g.add(hose);

    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.014, 0.09, 8), blackMat);
    nozzle.position.set(-0.12, 0.22, 0.02);
    g.add(nozzle);

    return g;
  }

  // 조립형 3D 아이템 프롭 배치 (빛나는 결정 대체!)
  addItemProp({ id, itemId, x, z, label, onCrate = true, priority = 1, radius = 2.0, onInteract }) {
    const group = buildItemPropGroup(itemId, onCrate);
    group.position.set(x, 0, z);
    this.ctx.worldRoot.add(group);

    // 아주 약한 국소 포커스광(바닥/상자만 살짝 비추어 존재 인지 보조, 하드 링 없음)
    const glint = new THREE.PointLight(0xfff0cc, 0.28, 3.2, 2);
    glint.position.set(x, onCrate ? 1.15 : 0.7, z);
    this.ctx.worldRoot.add(glint);

    const inter = this.addInteractable({
      id,
      type: 'item_prop',
      x,
      z,
      radius,
      priority,
      label,
      active: true,
      propGroup: group,
      propLight: glint,
      onInteract: (self) => {
        if (onInteract) onInteract(self);
      },
      hideProp: () => {
        group.visible = false;
        glint.visible = false;
      }
    });

    return { group, interactable: inter };
  }

  // CanvasTexture 벽면 포스터·메모지·호실 표지판
  addSignPlate(x, y, z, rotY, text, bgColor = '#1c2433', fgColor = '#e8f0ff', w = 1.1, h = 0.36) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.max(128, Math.round(512 * (h / w)));
    const ctx = c.getContext('2d');
    ctx.fillStyle = bgColor;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.strokeStyle = fgColor;
    ctx.lineWidth = 6;
    ctx.strokeRect(8, 8, c.width - 16, c.height - 16);
    ctx.fillStyle = fgColor;
    ctx.font = `bold ${Math.round(c.height * 0.38)}px "Malgun Gothic", "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, c.width / 2, c.height / 2 + 2);

    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.78, metalness: 0.08, side: THREE.DoubleSide })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.ctx.worldRoot.add(mesh);
    return mesh;
  }

  // 다중 줄 메모지/포스터(객실 개성 소품용 CanvasTexture)
  addWallPoster(x, y, z, rotY, w, h, drawFn) {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = Math.round(512 * (h / w));
    const ctx = c.getContext('2d');
    drawFn(ctx, c.width, c.height);
    const tex = new THREE.CanvasTexture(c);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, side: THREE.DoubleSide })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = rotY;
    this.ctx.worldRoot.add(mesh);
    return mesh;
  }

  addInteractable(spec) {
    this.interactables.push(spec);
    return spec;
  }

  // 스팟 조사·유품 확인용 은은한 마커 (선택적 사용)
  addBeacon({ id, x, y = 1.05, z, color = 0xffd98e, label, priority = 1, radius = 2.0, onInteract }) {
    const mesh = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.08, 0),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 })
    );
    mesh.position.set(x, y, z);
    this.ctx.worldRoot.add(mesh);

    const light = new THREE.PointLight(color, 0.45, 3.0, 2.0);
    light.position.set(x, y, z);
    this.ctx.worldRoot.add(light);

    const beacon = { id, mesh, light, baseY: y, active: true };
    this.beacons.push(beacon);

    const inter = this.addInteractable({
      id,
      type: 'beacon',
      x,
      z,
      radius,
      priority,
      label,
      active: true,
      beacon,
      onInteract
    });
    return { beacon, interactable: inter };
  }

  addElevator(x, z, facing = 'south', floorLabel = 'ELEVATOR', interactLabel = '[F] 엘리베이터 이용', onCustomInteract = null) {
    const rotY = { south: 0, north: Math.PI, west: -Math.PI / 2, east: Math.PI / 2 }[facing] || 0;
    const normal = { south: [0, 1], north: [0, -1], west: [-1, 0], east: [1, 0] }[facing];
    const [nx, nz] = normal;
    const isEW = facing === 'east' || facing === 'west';

    // 브러시드 메탈 프레임 + 이중 문짝
    this.makeBox(isEW ? 0.16 : 1.9, 2.6, isEW ? 1.9 : 0.16, 0x2f3640, x, 1.3, z, {
      castShadow: false, metalness: 0.65, roughness: 0.35
    });
    this.makeBox(isEW ? 0.20 : 1.56, 2.38, isEW ? 1.56 : 0.20, 0x6f7a87, x, 1.19, z, {
      castShadow: false, metalness: 0.72, roughness: 0.32
    });
    // 중앙 문틈선
    this.makeBox(isEW ? 0.22 : 0.03, 2.38, isEW ? 0.03 : 0.22, 0x1e2329, x, 1.19, z, { castShadow: false });

    this.addSignPlate(x + nx * 0.13, 2.78, z + nz * 0.13, rotY, floorLabel, '#1b1d24', '#f0cf88', 1.28, 0.30);

    // 호출 버튼 박스
    const bx = x + nx * 0.13 + (isEW ? 0 : 1.12);
    const bz = z + nz * 0.13 + (isEW ? 1.12 : 0);
    this.makeBox(0.12, 0.28, 0.12, 0x232830, bx, 1.28, bz, { metalness: 0.6, roughness: 0.35, castShadow: false });
    this.makeBox(0.05, 0.05, 0.05, 0xffd578, bx + nx * 0.06, 1.32, bz + nz * 0.06, {
      emissive: 0xffb838, emissiveIntensity: 1.0, castShadow: false
    });

    this.addInteractable({
      id: 'elevator',
      type: onCustomInteract ? 'custom' : 'elevator',
      x: x + nx * 0.9,
      z: z + nz * 0.9,
      radius: 2.3,
      priority: 2,
      label: interactLabel,
      active: true,
      onInteract: onCustomInteract
    });
  }

  // 계단실 출입문 (1F ↔ 3F ↔ 4F ↔ 7F, 지하는 불가)
  addStairsDoor(x, z, facing = 'south', floorLabel = 'STAIRS · 비상계단', onInteract) {
    const rotY = { south: 0, north: Math.PI, west: -Math.PI / 2, east: Math.PI / 2 }[facing] || 0;
    const normal = { south: [0, 1], north: [0, -1], west: [-1, 0], east: [1, 0] }[facing];
    const [nx, nz] = normal;
    const isEW = facing === 'east' || facing === 'west';

    this.makeBox(isEW ? 0.16 : 1.32, 2.38, isEW ? 1.32 : 0.16, 0x2b3036, x, 1.19, z, { castShadow: false });
    this.makeBox(isEW ? 0.18 : 1.12, 2.26, isEW ? 1.12 : 0.18, 0x4b565e, x, 1.13, z, {
      metalness: 0.45, roughness: 0.55, castShadow: false
    });
    // 비상구 초록 유도등
    this.makeBox(isEW ? 0.06 : 0.42, 0.16, isEW ? 0.42 : 0.06, 0x4dff88, x + nx * 0.12, 2.58, z + nz * 0.12, {
      emissive: 0x1fbf55, emissiveIntensity: 1.1, castShadow: false
    });
    this.addSignPlate(x + nx * 0.12, 1.82, z + nz * 0.12, rotY, floorLabel, '#192a22', '#9effbe', 0.96, 0.24);

    this.addInteractable({
      id: 'stairs',
      type: 'stairs',
      x: x + nx * 0.85,
      z: z + nz * 0.85,
      radius: 2.1,
      priority: 2,
      label: '[F] 비상계단 이용 (객실층/로비 이동)',
      active: true,
      onInteract
    });
  }

  update(elapsed, dt) {
    for (let i = 0; i < this.beacons.length; i++) {
      const b = this.beacons[i];
      b.mesh.visible = b.active;
      b.light.visible = b.active;
      if (!b.active) continue;
      b.mesh.rotation.y = elapsed * 1.6;
      b.mesh.position.y = b.baseY + Math.sin(elapsed * 2.8) * 0.04;
      b.light.intensity = 0.4 + Math.sin(elapsed * 3.5) * 0.12;
    }
    for (let i = 0; i < this.updaters.length; i++) {
      this.updaters[i](elapsed, dt);
    }

    // 동적 라이트 풀링: 카메라에서 가장 가까운 가상 광원들을 풀에 할당
    if (this.lightPool.length > 0 && this.virtualLights.length > 0 && this.ctx.camera) {
      const cx = this.ctx.camera.position.x;
      const cy = this.ctx.camera.position.y;
      const cz = this.ctx.camera.position.z;
      const sorted = this.virtualLights
        .filter((vl) => vl.visible && vl.intensity > 0)
        .map((vl) => ({
          vl,
          d2: (vl.position.x - cx) ** 2 + (vl.position.y - cy) ** 2 + (vl.position.z - cz) ** 2
        }))
        .sort((a, b) => a.d2 - b.d2);

      for (let i = 0; i < this.lightPool.length; i++) {
        const pl = this.lightPool[i];
        if (i < sorted.length) {
          const vl = sorted[i].vl;
          pl.position.set(vl.position.x, vl.position.y, vl.position.z);
          pl.color.setHex(vl.color);
          pl.intensity = vl.intensity;
          pl.distance = vl.distance;
          pl.decay = vl.decay;
          pl.visible = true;
        } else {
          pl.intensity = 0;
          pl.visible = false;
        }
      }
    }
  }
}
