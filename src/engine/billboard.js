// 다중 2D 일러스트 빌보드 캐릭터, 바닥 Blob Shadow, 다광원 기반 틴트 보정, 3D 말풍선(bubble-a.png)

const THREE = window.THREE;

function createBlobShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(0, 0, 0, 0.52)');
  g.addColorStop(0.6, 'rgba(0, 0, 0, 0.24)');
  g.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

function wrapTextForBubble(ctx, text, maxWidth) {
  const words = text.split(' ');
  const lines = [];
  let currentLine = '';

  for (let w = 0; w < words.length; w++) {
    const word = words[w];
    const testLine = currentLine ? `${currentLine} ${word}` : word;
    if (ctx.measureText(testLine).width <= maxWidth) {
      currentLine = testLine;
    } else {
      if (currentLine) {
        lines.push(currentLine);
        currentLine = '';
      }
      if (ctx.measureText(word).width > maxWidth) {
        let chunk = '';
        for (const ch of word) {
          if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
            lines.push(chunk);
            chunk = ch;
          } else {
            chunk += ch;
          }
        }
        currentLine = chunk;
      } else {
        currentLine = word;
      }
    }
  }
  if (currentLine) lines.push(currentLine);
  return lines;
}

export class BillboardManager {
  constructor(worldRoot) {
    this.worldRoot = worldRoot;
    this.texLoader = new THREE.TextureLoader();
    this.spriteCache = new Map();
    this.blobShadowTex = createBlobShadowTexture();
    this.entities = new Map(); // id -> { group, mesh, mat, targetColor, radius, baseTint }

    // 공용 3D 말풍선 (./assets/bubble-a.png)
    this.bubCanvas = document.createElement('canvas');
    this.bubCanvas.width = 1024;
    this.bubCanvas.height = 1024;
    this.bubCtx = this.bubCanvas.getContext('2d');
    this.bubTexture = new THREE.CanvasTexture(this.bubCanvas);

    this.bubMat = new THREE.MeshBasicMaterial({
      map: this.bubTexture,
      transparent: true,
      depthWrite: false,
      depthTest: false,
      side: THREE.DoubleSide,
      fog: false
    });
    this.bubMesh = new THREE.Mesh(new THREE.PlaneGeometry(1.32, 1.32), this.bubMat);
    this.bubMesh.position.set(0.62, 1.82, 0.08);
    this.bubMesh.renderOrder = 999;
    this.bubMesh.visible = false;

    this.bubImg = new Image();
    this.bubImg.src = './assets/bubble-a.png';
    this.lastBubbleText = '';
    this.lastBubbleSpeaker = '';
    this.attachedEntityId = null;

    this.bubImg.onload = () => {
      if (this.lastBubbleText && this.bubMesh.visible) {
        this.renderSpeechBubble(this.lastBubbleText, this.lastBubbleSpeaker);
      }
    };
  }

  getSpriteTexture(path) {
    if (!this.spriteCache.has(path)) {
      this.spriteCache.set(path, this.texLoader.load(path));
    }
    return this.spriteCache.get(path);
  }

  clear() {
    this.hideBubble();
    for (const ent of this.entities.values()) {
      this.worldRoot.remove(ent.group);
    }
    this.entities.clear();
  }

  spawnCharacter({ id, sprite, height = 1.94, aspect = 1662 / 2432, x = 0, y = 0, z = 0, radius = 0.32, baseTint = 0xffffff }) {
    const group = new THREE.Group();
    group.position.set(x, y, z);

    const width = height * aspect;
    const mat = new THREE.MeshBasicMaterial({
      map: this.getSpriteTexture(sprite),
      color: new THREE.Color(baseTint),
      transparent: true,
      alphaTest: 0.05,
      side: THREE.DoubleSide
    });

    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), mat);
    mesh.position.y = height / 2;
    group.add(mesh);

    // 바닥 접지용 Blob Shadow 데칼
    const shadowMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(width * 0.95, width * 0.95),
      new THREE.MeshBasicMaterial({
        map: this.blobShadowTex,
        transparent: true,
        depthWrite: false
      })
    );
    shadowMesh.rotation.x = -Math.PI / 2;
    shadowMesh.position.y = 0.008;
    group.add(shadowMesh);

    this.worldRoot.add(group);
    const entity = {
      id,
      group,
      mesh,
      mat,
      height,
      radius,
      baseTint: new THREE.Color(baseTint),
      targetColor: new THREE.Color(baseTint)
    };
    this.entities.set(id, entity);
    return entity;
  }

  renderSpeechBubble(text, speakerLabel = '') {
    this.lastBubbleText = text;
    this.lastBubbleSpeaker = speakerLabel;
    const ctx = this.bubCtx;
    ctx.clearRect(0, 0, 1024, 1024);

    if (this.bubImg.complete && this.bubImg.naturalWidth > 0) {
      ctx.drawImage(this.bubImg, 0, 0, 1024, 1024);
    }

    const SAFE_W = 500;
    const SAFE_H = 250;
    const FONT_FAMILY = '"Malgun Gothic", "Apple SD Gothic Neo", "Noto Sans KR", sans-serif';

    let fontSize = 54;
    let lines = [text];
    let lineHeight = fontSize * 1.32;

    while (fontSize >= 24) {
      ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;
      lines = wrapTextForBubble(ctx, text, SAFE_W);
      lineHeight = fontSize * 1.32;
      const totalH = lines.length * lineHeight;
      const maxLineW = Math.max(...lines.map((l) => ctx.measureText(l).width));
      if (totalH <= SAFE_H && maxLineW <= SAFE_W) break;
      fontSize -= 2;
    }

    ctx.save();
    ctx.translate(508, 488);
    ctx.rotate(-0.045);

    if (speakerLabel) {
      ctx.font = `bold 24px ${FONT_FAMILY}`;
      ctx.fillStyle = '#5a3a70';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(speakerLabel, -240, -132);
    }

    ctx.fillStyle = '#141414';
    ctx.font = `bold ${fontSize}px ${FONT_FAMILY}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const startY = -((lines.length - 1) * lineHeight) / 2 + 8;
    lines.forEach((line, idx) => {
      ctx.fillText(line, 0, startY + idx * lineHeight);
    });

    ctx.font = `bold 24px ${FONT_FAMILY}`;
    ctx.fillStyle = '#d94873';
    ctx.textAlign = 'center';
    ctx.fillText('▼', 238, 128);
    ctx.restore();

    this.bubTexture.needsUpdate = true;
  }

  showBubbleOn(entityId, text, speakerLabel = '') {
    const ent = this.entities.get(entityId);
    if (!ent) {
      this.hideBubble();
      return;
    }
    if (this.attachedEntityId !== entityId) {
      if (this.bubMesh.parent) this.bubMesh.parent.remove(this.bubMesh);
      ent.group.add(this.bubMesh);
      this.bubMesh.position.set(0.62, ent.height * 0.92, 0.08);
      this.attachedEntityId = entityId;
    }
    this.renderSpeechBubble(text, speakerLabel);
    this.bubMesh.visible = true;
  }

  hideBubble() {
    this.bubMesh.visible = false;
    if (this.bubMesh.parent) this.bubMesh.parent.remove(this.bubMesh);
    this.attachedEntityId = null;
  }

  // 매 프레임: Y축 전용 빌보딩 + 다광원 거리 감쇠 기반 환경광 틴트 보정
  update(camera, dt, ambientLight, pointLights = []) {
    const smooth = 1 - Math.exp(-7 * dt);
    const ambR = ambientLight ? ambientLight.color.r * ambientLight.intensity : 0.35;
    const ambG = ambientLight ? ambientLight.color.g * ambientLight.intensity : 0.35;
    const ambB = ambientLight ? ambientLight.color.b * ambientLight.intensity : 0.35;

    for (const ent of this.entities.values()) {
      if (!ent.group.visible) continue;

      // Y축 전용 빌보딩
      ent.group.rotation.y = Math.atan2(
        camera.position.x - ent.group.position.x,
        camera.position.z - ent.group.position.z
      );

      // 주변 활성 PointLight 영향 합산 (Fake Ambient Tint 일반화)
      let r = Math.min(1, ambR + 0.34);
      let g = Math.min(1, ambG + 0.34);
      let b = Math.min(1, ambB + 0.36);

      for (let i = 0; i < pointLights.length; i++) {
        const pl = pointLights[i];
        if (!pl.visible || pl.intensity <= 0) continue;
        const dist = Math.hypot(
          pl.position.x - ent.group.position.x,
          pl.position.y - (ent.group.position.y + ent.height * 0.6),
          pl.position.z - ent.group.position.z
        );
        const maxDist = pl.distance || 12;
        if (dist < maxDist) {
          const atten = Math.pow(1 - dist / maxDist, 1.35) * pl.intensity;
          r += pl.color.r * atten * 0.72;
          g += pl.color.g * atten * 0.72;
          b += pl.color.b * atten * 0.72;
        }
      }

      ent.targetColor.setRGB(
        Math.min(1, r) * ent.baseTint.r,
        Math.min(1, g) * ent.baseTint.g,
        Math.min(1, b) * ent.baseTint.b
      );
      ent.mat.color.lerp(ent.targetColor, smooth);
    }
  }
}
