// 1인칭(FPS) 이동, HJKL 키보드 시점 + 마우스 드래그 시점(기본) + 선택적 포인터 잠금 + 모바일 가상 조이스틱/터치

export const EYE_HEIGHT = 1.60;
export const PLAYER_RADIUS = 0.32;

export class PlayerController {
  constructor({ camera, domElement, joystickEl, knobEl, onUserInteract, onFootstep, onSprintChange }) {
    this.camera = camera;
    this.domElement = domElement;
    this.joystickEl = joystickEl;
    this.knobEl = knobEl;
    this.onUserInteract = onUserInteract || (() => {});
    this.onFootstep = onFootstep || (() => {});
    this.onSprintChange = onSprintChange || (() => {});

    this.yaw = 0;
    this.pitch = 0;
    this.keys = {};
    this.sprintToggle = false;
    this.isLocked = false;
    this.pointerLockMode = false; // 기본 OFF: 브라우저 포인터 제어 알림 및 1.2초 재잠금 레이턴시 방지
    this.isMouseDragging = false;
    this.lastMouseX = 0;
    this.lastMouseY = 0;

    this.isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
    this.joystickEnabled = this.isTouchDevice;

    this.joyTouchId = null;
    this.joyForward = 0;
    this.joyRight = 0;

    this.lookTouchId = null;
    this.lastLookX = 0;
    this.lastLookY = 0;

    this.walkPhase = 0;
    this.stepAccum = 0;
    this.baseEyeY = EYE_HEIGHT;
    this.currentFloorY = 0;

    this.cameraForce = {
      active: false,
      targetYaw: 0,
      targetPitch: 0,
      onComplete: null
    };

    // 외부 상태 확인 함수 (입력 게이팅용)
    this.canLook = () => true;
    this.canMove = () => true;

    this._bindEvents();
    this.syncJoystickUI();
  }

  clearKeys() {
    for (const k in this.keys) this.keys[k] = false;
    this.joyForward = 0;
    this.joyRight = 0;
    this.isMouseDragging = false;
  }

  setPose(x, z, yaw = 0, pitch = 0, floorY = 0) {
    this.currentFloorY = floorY;
    this.baseEyeY = EYE_HEIGHT + floorY;
    this.camera.position.set(x, this.baseEyeY, z);
    this.yaw = yaw;
    this.pitch = pitch;
    this.camera.rotation.y = yaw;
    this.camera.rotation.x = pitch;
  }

  toggleSprint(forceValue = null) {
    this.sprintToggle = forceValue !== null ? Boolean(forceValue) : !this.sprintToggle;
    this.onSprintChange(this.sprintToggle);
    return this.sprintToggle;
  }

  togglePointerLockMode() {
    this.pointerLockMode = !this.pointerLockMode;
    if (!this.pointerLockMode) {
      this.exitPointerLock();
    }
    return this.pointerLockMode;
  }

  requestPointerLock() {
    this.onUserInteract();
    if (!this.pointerLockMode) return;
    if (!this.isTouchDevice && this.domElement.requestPointerLock && document.pointerLockElement !== this.domElement) {
      try {
        const res = this.domElement.requestPointerLock();
        if (res && typeof res.catch === 'function') res.catch(() => {});
      } catch {
        // ignore browser cooldown error
      }
    }
  }

  exitPointerLock() {
    if (document.pointerLockElement) {
      try {
        document.exitPointerLock();
      } catch {
        // ignore
      }
    }
  }

  toggleJoystick() {
    this.joystickEnabled = !this.joystickEnabled;
    this.syncJoystickUI();
    return this.joystickEnabled;
  }

  syncJoystickUI() {
    if (!this.joystickEl) return;
    this.joystickEl.classList.toggle('visible', this.joystickEnabled);
    if (!this.joystickEnabled) {
      this.joyTouchId = null;
      this.joyForward = 0;
      this.joyRight = 0;
      if (this.knobEl) this.knobEl.style.transform = 'translate(0px, 0px)';
      this.joystickEl.classList.remove('active');
    }
  }

  // 비차단(Non-blocking) 시선 보정 옵션: 상호작용을 지연시키지 않고 자연스럽게 대상을 바라봄
  nudgeLookAt(tx, ty, tz) {
    const vx = tx - this.camera.position.x;
    const vy = ty - this.camera.position.y;
    const vz = tz - this.camera.position.z;
    const horiz = Math.hypot(vx, vz) || 0.001;
    const maxPitch = Math.PI / 2 - 0.08;

    this.cameraForce.targetYaw = Math.atan2(-vx, -vz);
    this.cameraForce.targetPitch = Math.max(-maxPitch, Math.min(maxPitch, Math.atan2(vy, horiz)));
    this.cameraForce.onComplete = null;
    this.cameraForce.active = true;
  }

  _bindEvents() {
    window.addEventListener('blur', () => this.clearKeys());

    document.addEventListener('pointerlockchange', () => {
      this.isLocked = (document.pointerLockElement === this.domElement);
    });

    // 마우스 드래그 시점 회전 (기본: 포인터 잠금 알림 없이 즉시 반응)
    this.domElement.addEventListener('mousedown', (e) => {
      if (e.button !== 0) return;
      this.onUserInteract();
      if (!this.canLook()) return;
      if (this.pointerLockMode) {
        this.requestPointerLock();
        return;
      }
      this.cameraForce.active = false;
      this.isMouseDragging = true;
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    });

    window.addEventListener('mouseup', () => {
      this.isMouseDragging = false;
    });

    document.addEventListener('mousemove', (e) => {
      if (!this.canLook()) return;
      const maxPitch = Math.PI / 2 - 0.08;

      if (this.isLocked) {
        this.cameraForce.active = false;
        const sensitivity = 0.0022;
        this.yaw -= e.movementX * sensitivity;
        this.pitch -= e.movementY * sensitivity;
        this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
        return;
      }

      if (this.isMouseDragging) {
        const dx = e.clientX - this.lastMouseX;
        const dy = e.clientY - this.lastMouseY;
        this.lastMouseX = e.clientX;
        this.lastMouseY = e.clientY;
        const dragSens = 0.0034;
        this.yaw -= dx * dragSens;
        this.pitch -= dy * dragSens;
        this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
      }
    });

    window.addEventListener('keydown', (e) => {
      if ((e.code === 'ShiftLeft' || e.code === 'ShiftRight') && !e.repeat && this.canLook()) {
        this.toggleSprint();
      }
      this.keys[e.code] = true;
      if (e.code === 'KeyH' || e.code === 'KeyJ' || e.code === 'KeyK' || e.code === 'KeyL') {
        this.cameraForce.active = false;
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // 모바일 가상 조이스틱
    if (this.joystickEl) {
      const updateFromTouch = (touch) => {
        const rect = this.joystickEl.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const maxR = rect.width * 0.36;
        let dx = touch.clientX - cx;
        let dy = touch.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        if (this.knobEl) this.knobEl.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
        const nx = dx / maxR;
        const ny = -dy / maxR;
        const deadzone = 0.14;
        this.joyRight = Math.abs(nx) < deadzone ? 0 : nx;
        this.joyForward = Math.abs(ny) < deadzone ? 0 : ny;
      };

      this.joystickEl.addEventListener('touchstart', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.onUserInteract();
        if (this.joyTouchId !== null) return;
        const t = e.changedTouches[0];
        this.joyTouchId = t.identifier;
        this.joystickEl.classList.add('active');
        updateFromTouch(t);
      }, { passive: false });

      this.joystickEl.addEventListener('touchmove', (e) => {
        e.preventDefault();
        e.stopPropagation();
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            updateFromTouch(t);
            break;
          }
        }
      }, { passive: false });

      const resetJoy = (e) => {
        for (const t of e.changedTouches) {
          if (t.identifier === this.joyTouchId) {
            this.joyTouchId = null;
            this.joyForward = 0;
            this.joyRight = 0;
            if (this.knobEl) this.knobEl.style.transform = 'translate(0px, 0px)';
            this.joystickEl.classList.remove('active');
            break;
          }
        }
      };
      this.joystickEl.addEventListener('touchend', resetJoy);
      this.joystickEl.addEventListener('touchcancel', resetJoy);
    }

    // 모바일 빈 캔버스 터치 시점 회전
    this.domElement.addEventListener('touchstart', (e) => {
      e.preventDefault();
      this.onUserInteract();
      if (!this.canLook()) return;
      if (this.lookTouchId !== null) return;
      this.cameraForce.active = false;
      const t = e.changedTouches[0];
      this.lookTouchId = t.identifier;
      this.lastLookX = t.clientX;
      this.lastLookY = t.clientY;
    }, { passive: false });

    this.domElement.addEventListener('touchmove', (e) => {
      e.preventDefault();
      if (!this.canLook()) return;
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          const dx = t.clientX - this.lastLookX;
          const dy = t.clientY - this.lastLookY;
          this.lastLookX = t.clientX;
          this.lastLookY = t.clientY;
          const touchSens = 0.0042;
          this.yaw -= dx * touchSens;
          this.pitch -= dy * touchSens;
          const maxPitch = Math.PI / 2 - 0.08;
          this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
          break;
        }
      }
    }, { passive: false });

    const endLook = (e) => {
      for (const t of e.changedTouches) {
        if (t.identifier === this.lookTouchId) {
          this.lookTouchId = null;
          break;
        }
      }
    };
    this.domElement.addEventListener('touchend', endLook);
    this.domElement.addEventListener('touchcancel', endLook);
  }

  collidesAt(nx, nz, colliders, billboards, customCollide = null, curFloorY = 0) {
    for (let i = 0; i < colliders.length; i++) {
      const c = colliders[i];
      if (c.disabled) continue;
      if (c.minY !== undefined && curFloorY + 1.65 < c.minY) continue;
      if (c.maxY !== undefined && curFloorY > c.maxY) continue;
      if (
        nx + PLAYER_RADIUS > c.minX &&
        nx - PLAYER_RADIUS < c.maxX &&
        nz + PLAYER_RADIUS > c.minZ &&
        nz - PLAYER_RADIUS < c.maxZ
      ) {
        return true;
      }
    }
    if (customCollide && customCollide(nx, nz, curFloorY, PLAYER_RADIUS)) {
      return true;
    }
    if (billboards) {
      for (const ent of billboards.values()) {
        if (!ent.group.visible || ent.radius <= 0) continue;
        const d = Math.hypot(nx - ent.group.position.x, nz - ent.group.position.z);
        if (d < PLAYER_RADIUS + ent.radius) return true;
      }
    }
    return false;
  }

  update(dt, colliders, billboards, getFloorHeightAt, customCollide = null) {
    // 1. 비차단 시선 보정 (HJKL/마우스 입력 시 즉시 해제)
    if (this.cameraForce.active) {
      const TWO_PI = Math.PI * 2;
      const dyaw = (((this.cameraForce.targetYaw - this.yaw + Math.PI) % TWO_PI) + TWO_PI) % TWO_PI - Math.PI;
      const dpitch = this.cameraForce.targetPitch - this.pitch;
      const smooth = 1 - Math.exp(-14 * dt);

      this.yaw += dyaw * smooth;
      this.pitch += dpitch * smooth;
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;

      if (Math.abs(dyaw) < 0.015 && Math.abs(dpitch) < 0.015) {
        this.yaw = this.cameraForce.targetYaw;
        this.pitch = this.cameraForce.targetPitch;
        this.camera.rotation.y = this.yaw;
        this.camera.rotation.x = this.pitch;
        this.cameraForce.active = false;
      }
    }

    let movedDist = 0;

    if (this.canLook()) {
      // HJKL 시야각 이동 키 (H: 좌, J: 하, K: 상, L: 우)
      const lookSpeed = 2.2;
      if (this.keys['KeyH']) this.yaw += lookSpeed * dt;
      if (this.keys['KeyL']) this.yaw -= lookSpeed * dt;
      if (this.keys['KeyK']) this.pitch += lookSpeed * dt;
      if (this.keys['KeyJ']) this.pitch -= lookSpeed * dt;
      const maxPitch = Math.PI / 2 - 0.08;
      this.pitch = Math.max(-maxPitch, Math.min(maxPitch, this.pitch));
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
    }

    if (this.canMove()) {
      let kbF = 0;
      let kbR = 0;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) kbF += 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) kbF -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) kbR += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) kbR -= 1;

      let forward = kbF + this.joyForward;
      let right = kbR + this.joyRight;
      const mag = Math.hypot(forward, right);

      if (mag > 0.01) {
        if (mag > 1) {
          forward /= mag;
          right /= mag;
        }
        const sprinting = Boolean(this.sprintToggle);
        const speed = sprinting ? 4.65 : 2.75;
        const sinY = Math.sin(this.yaw);
        const cosY = Math.cos(this.yaw);
        const dx = (-sinY * forward + cosY * right) * speed * dt;
        const dz = (-cosY * forward - sinY * right) * speed * dt;

        const prevX = this.camera.position.x;
        const prevZ = this.camera.position.z;

        if (!this.collidesAt(this.camera.position.x + dx, this.camera.position.z, colliders, billboards, customCollide, this.currentFloorY)) {
          this.camera.position.x += dx;
        }
        if (!this.collidesAt(this.camera.position.x, this.camera.position.z + dz, colliders, billboards, customCollide, this.currentFloorY)) {
          this.camera.position.z += dz;
        }

        movedDist = Math.hypot(this.camera.position.x - prevX, this.camera.position.z - prevZ);
        if (movedDist > 0.001) {
          this.walkPhase += dt * (sprinting ? 11.5 : 7.5);
          this.stepAccum += movedDist;
          if (this.stepAccum >= 1.55) {
            this.stepAccum = 0;
            this.onFootstep();
          }
        }
      }
    }

    // 주사율 독립 눈높이 보간 + 미세 걸음 흔들림 (다층 나선형 계단 지원을 위해 currentFloorY 전달)
    const floorY = getFloorHeightAt ? getFloorHeightAt(this.camera.position.x, this.camera.position.z, this.currentFloorY) : 0;
    this.currentFloorY = floorY;
    const bobOffset = movedDist > 0.001 ? Math.sin(this.walkPhase) * 0.026 : 0;
    const targetY = EYE_HEIGHT + floorY + bobOffset;
    const smoothY = 1 - Math.exp(-14 * dt);
    this.camera.position.y += (targetY - this.camera.position.y) * smoothY;

    return movedDist;
  }
}
