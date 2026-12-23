// 빛나는 결정(비콘) 대신 기본 3D 도형을 조립하여 현실감 있는 아이템 프롭을 생성하는 팩토리

const THREE = window.THREE;

function stdMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: opts.roughness !== undefined ? opts.roughness : 0.65,
    metalness: opts.metalness !== undefined ? opts.metalness : 0.12,
    emissive: opts.emissive || 0x000000,
    emissiveIntensity: opts.emissiveIntensity || 0,
    transparent: Boolean(opts.transparent),
    opacity: opts.opacity !== undefined ? opts.opacity : 1
  });
}

function addPart(group, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.rotation.set(rx, ry, rz);
  m.castShadow = true;
  m.receiveShadow = true;
  group.add(m);
  return m;
}

export function buildItemPropGroup(itemId, onCrate = true) {
  const root = new THREE.Group();
  let baseY = 0;

  // 바닥에 그냥 놓이거나 낮은 낡은 받침대/상자 위에 놓이도록 접지 처리
  if (onCrate) {
    addPart(root, new THREE.BoxGeometry(0.58, 0.44, 0.58), stdMat(0x5d4b36, { roughness: 0.9 }), 0, 0.22, 0);
    addPart(root, new THREE.BoxGeometry(0.62, 0.04, 0.62), stdMat(0x6e5940, { roughness: 0.85 }), 0, 0.45, 0);
    baseY = 0.47;
  }

  const prop = new THREE.Group();
  prop.position.y = baseY;
  root.add(prop);

  switch (itemId) {
    case 'keycard_b1': {
      // 화이트 마그네틱 카드키 + 검은 띠 + 노란 목걸이 끈
      addPart(prop, new THREE.BoxGeometry(0.24, 0.014, 0.15), stdMat(0xf2f4f8, { roughness: 0.35 }), 0, 0.008, 0, 0, 0.25, 0);
      addPart(prop, new THREE.BoxGeometry(0.242, 0.016, 0.03), stdMat(0x1f242c, { roughness: 0.4 }), 0, 0.009, -0.035, 0, 0.25, 0);
      addPart(prop, new THREE.BoxGeometry(0.06, 0.018, 0.04), stdMat(0x3b8beb, { emissive: 0x1a4f8f, emissiveIntensity: 0.4 }), -0.06, 0.01, 0.03, 0, 0.25, 0);
      addPart(prop, new THREE.TorusGeometry(0.08, 0.008, 6, 16), stdMat(0xd9a838, { roughness: 0.7 }), 0.14, 0.01, 0.02, Math.PI / 2, 0, 0);
      break;
    }

    case 'pure_water': {
      // 생수병 2병 묶음 (투명 페트병 + 파란 라벨 + 뚜껑)
      [-0.08, 0.08].forEach((ox, idx) => {
        const oz = idx === 0 ? -0.02 : 0.03;
        addPart(prop, new THREE.CylinderGeometry(0.055, 0.055, 0.26, 12), stdMat(0xc4ebff, { transparent: true, opacity: 0.78, roughness: 0.2 }), ox, 0.13, oz);
        addPart(prop, new THREE.CylinderGeometry(0.057, 0.057, 0.07, 12), stdMat(0x2e86de, { roughness: 0.45 }), ox, 0.14, oz);
        addPart(prop, new THREE.CylinderGeometry(0.024, 0.045, 0.05, 10), stdMat(0xd6f2ff, { transparent: true, opacity: 0.8 }), ox, 0.28, oz);
        addPart(prop, new THREE.CylinderGeometry(0.026, 0.026, 0.028, 10), stdMat(0x1b64b8, { roughness: 0.4 }), ox, 0.315, oz);
      });
      break;
    }

    case 'warm_bulb': {
      // 종이 박스 받침 + 황동 소켓 + 따뜻한 백열전구 구
      addPart(prop, new THREE.BoxGeometry(0.20, 0.08, 0.20), stdMat(0x8c704c, { roughness: 0.92 }), 0, 0.04, 0);
      addPart(prop, new THREE.CylinderGeometry(0.036, 0.032, 0.07, 10), stdMat(0xb89644, { metalness: 0.75, roughness: 0.3 }), 0, 0.11, 0);
      addPart(prop, new THREE.SphereGeometry(0.078, 14, 12), stdMat(0xfff1c9, { emissive: 0xffc66b, emissiveIntensity: 0.55, roughness: 0.2 }), 0, 0.20, 0);
      break;
    }

    case 'silver_bookmark': {
      // 펼쳐진 낡은 책 + 은빛 금속 책갈피 + 붉은 끈
      addPart(prop, new THREE.BoxGeometry(0.32, 0.035, 0.24), stdMat(0x4b3528, { roughness: 0.85 }), 0, 0.018, 0, 0, -0.18, 0);
      addPart(prop, new THREE.BoxGeometry(0.28, 0.038, 0.21), stdMat(0xe5dec9, { roughness: 0.85 }), 0, 0.022, 0, 0, -0.18, 0);
      addPart(prop, new THREE.BoxGeometry(0.045, 0.01, 0.26), stdMat(0xd6dfe8, { metalness: 0.85, roughness: 0.2 }), 0.03, 0.046, 0.03, 0, 0.22, 0);
      addPart(prop, new THREE.BoxGeometry(0.016, 0.008, 0.10), stdMat(0xb82e45, { roughness: 0.7 }), 0.05, 0.045, 0.17, 0, 0.4, 0);
      break;
    }

    case 'amber_tea': {
      // 호박색 찻잎 깡통 (원통 캔 + 금색 뚜껑)
      addPart(prop, new THREE.CylinderGeometry(0.095, 0.095, 0.22, 14), stdMat(0xb86d28, { metalness: 0.45, roughness: 0.38 }), 0, 0.11, 0);
      addPart(prop, new THREE.CylinderGeometry(0.102, 0.102, 0.035, 14), stdMat(0xd9a848, { metalness: 0.7, roughness: 0.3 }), 0, 0.225, 0);
      addPart(prop, new THREE.CylinderGeometry(0.098, 0.098, 0.09, 14), stdMat(0xede1c4, { roughness: 0.8 }), 0, 0.11, 0);
      break;
    }

    case 'lullaby_box': {
      // 나무 태엽 오르골 + 황동 태엽 키
      addPart(prop, new THREE.BoxGeometry(0.24, 0.14, 0.18), stdMat(0x633c26, { roughness: 0.65 }), 0, 0.07, 0);
      addPart(prop, new THREE.BoxGeometry(0.24, 0.02, 0.18), stdMat(0x784a30, { roughness: 0.6 }), 0, 0.19, -0.07, -0.85, 0, 0);
      addPart(prop, new THREE.CylinderGeometry(0.045, 0.045, 0.04, 12), stdMat(0xd4af37, { metalness: 0.8, roughness: 0.25 }), 0, 0.145, 0);
      break;
    }

    case 'maintenance_log': {
      // 설비 점검 서류철 & 클립보드
      addPart(prop, new THREE.BoxGeometry(0.28, 0.03, 0.36), stdMat(0x7d6546, { roughness: 0.85 }), 0, 0.015, 0, 0, 0.15, 0);
      addPart(prop, new THREE.BoxGeometry(0.24, 0.034, 0.31), stdMat(0xe8e4d5, { roughness: 0.88 }), 0, 0.02, 0.01, 0, 0.15, 0);
      addPart(prop, new THREE.BoxGeometry(0.10, 0.025, 0.035), stdMat(0x4a525c, { metalness: 0.7, roughness: 0.35 }), -0.02, 0.042, -0.14, 0, 0.15, 0);
      break;
    }

    case 'emergency_radio': {
      // 무전기 본체 + 안테나 + 미세 초록 LED
      addPart(prop, new THREE.BoxGeometry(0.11, 0.24, 0.06), stdMat(0x282e36, { roughness: 0.6 }), 0, 0.12, 0, 0, 0.3, 0);
      addPart(prop, new THREE.CylinderGeometry(0.008, 0.01, 0.22, 8), stdMat(0x1b1f24, { roughness: 0.5 }), 0.03, 0.33, 0);
      addPart(prop, new THREE.BoxGeometry(0.022, 0.022, 0.015), stdMat(0x4dff88, { emissive: 0x26cc5e, emissiveIntensity: 0.9 }), -0.025, 0.21, 0.03, 0, 0.3, 0);
      break;
    }

    case 'whisper_tape': {
      // 검은 카세트테이프 + 릴 2개
      addPart(prop, new THREE.BoxGeometry(0.24, 0.03, 0.15), stdMat(0x1a1c22, { roughness: 0.5 }), 0, 0.015, 0, 0, -0.22, 0);
      addPart(prop, new THREE.BoxGeometry(0.19, 0.033, 0.09), stdMat(0x9e323c, { roughness: 0.7 }), 0, 0.016, 0.01, 0, -0.22, 0);
      addPart(prop, new THREE.CylinderGeometry(0.022, 0.022, 0.036, 10), stdMat(0xe8ecf0, { roughness: 0.4 }), -0.045, 0.016, 0, 0, 0, 0);
      addPart(prop, new THREE.CylinderGeometry(0.022, 0.022, 0.036, 10), stdMat(0xe8ecf0, { roughness: 0.4 }), 0.045, 0.016, 0, 0, 0, 0);
      break;
    }

    case 'crimson_talisman': {
      // 말려 있는 축축한 붉은 벽지 조각
      addPart(prop, new THREE.BoxGeometry(0.22, 0.014, 0.34), stdMat(0x7a202c, { roughness: 0.85 }), 0, 0.01, 0, 0, 0.2, 0);
      addPart(prop, new THREE.CylinderGeometry(0.03, 0.03, 0.22, 10), stdMat(0x5e1620, { roughness: 0.85 }), 0, 0.035, -0.15, 0, 0.2, Math.PI / 2);
      break;
    }

    case 'void_mirror': {
      // 공허의 손거울
      addPart(prop, new THREE.CylinderGeometry(0.14, 0.14, 0.024, 16), stdMat(0x3c2752, { metalness: 0.5, roughness: 0.35 }), 0, 0.015, -0.05);
      addPart(prop, new THREE.CylinderGeometry(0.115, 0.115, 0.028, 16), stdMat(0xdbe4f5, { metalness: 0.9, roughness: 0.1, emissive: 0x3b2c59, emissiveIntensity: 0.35 }), 0, 0.016, -0.05);
      addPart(prop, new THREE.BoxGeometry(0.042, 0.022, 0.18), stdMat(0x3c2752, { metalness: 0.5, roughness: 0.35 }), 0, 0.014, 0.14);
      break;
    }

    case 'breaker_fuse_b2': {
      // 고압 유리·황동 퓨즈
      addPart(prop, new THREE.CylinderGeometry(0.052, 0.052, 0.28, 12), stdMat(0xffd28a, { transparent: true, opacity: 0.72, emissive: 0xd9731a, emissiveIntensity: 0.45 }), 0, 0.055, 0, 0, 0, Math.PI / 2);
      addPart(prop, new THREE.CylinderGeometry(0.058, 0.058, 0.06, 12), stdMat(0xc99c3c, { metalness: 0.85, roughness: 0.25 }), -0.13, 0.055, 0, 0, 0, Math.PI / 2);
      addPart(prop, new THREE.CylinderGeometry(0.058, 0.058, 0.06, 12), stdMat(0xc99c3c, { metalness: 0.85, roughness: 0.25 }), 0.13, 0.055, 0, 0, 0, Math.PI / 2);
      break;
    }

    case 'almond_can':
    default: {
      // 아몬드 워터 캔
      addPart(prop, new THREE.CylinderGeometry(0.055, 0.055, 0.16, 14), stdMat(0x7ca6bf, { metalness: 0.65, roughness: 0.3 }), 0, 0.08, 0);
      addPart(prop, new THREE.CylinderGeometry(0.052, 0.052, 0.01, 14), stdMat(0xdde4eb, { metalness: 0.8, roughness: 0.25 }), 0, 0.162, 0);
      addPart(prop, new THREE.CylinderGeometry(0.057, 0.057, 0.055, 14), stdMat(0xe8dec2, { roughness: 0.7 }), 0, 0.085, 0);
      break;
    }
  }

  return root;
}
