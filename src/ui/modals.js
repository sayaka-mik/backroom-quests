// 엘리베이터 층 선택 모달, 수첩/가방/FSM 관계 모달, ESC 환경설정 모달

import { NPC_DEFS, getBehaviorProfile } from '../data/npcs.js';
import { ITEMS, ITEM_TYPES } from '../data/items.js';
import { QUEST_QUADRANT_LABELS } from '../data/quests.js';
import { getCharacterFsmRule } from '../data/fsmRules.js';
import { FSM_STATE_LABELS, FSM_STATES } from '../state/fsmEngine.js';
import { PHASES, PHASE_LABELS } from '../state/gameState.js';
import { formatNpcLocationLabel } from '../state/npcPlacement.js';

const FLOOR_LIST = {
  hotel: [
    { id: 'hotel_7f', name: '7F · 고층 복도', sub: '701호 (하나) 노크 진입' },
    { id: 'hotel_5f', name: '5F · 객실 복도', sub: '504호 (노아) 노크 진입' },
    { id: 'hotel_4f', name: '4F · 객실 복도', sub: '402호(루나) · 404호(유나)' },
    { id: 'hotel_3f', name: '3F · 객실 복도', sub: '302호(레이) · 303호(미아)' },
    { id: 'lobby',    name: '1F · 로비 / 야외', sub: '프론트 (세라) · 도시 거리' }
  ]
};

export class ModalManager {
  constructor(callbacks) {
    this.callbacks = callbacks;
    this.activeModal = null; // null | 'elevator' | 'journal' | 'esc'
    this.journalTab = 'quests';
    this.focusIdx = 0;
    this.focusableButtons = [];

    this.elevModal = document.getElementById('elevator-modal');
    this.elevTitle = document.getElementById('elevator-modal-title');
    this.elevNote = document.getElementById('elevator-phase-note');
    this.elevHotelList = document.getElementById('elevator-hotel-list');
    this.elevBackroomLabel = document.getElementById('elevator-backroom-label');
    this.elevBackroomList = document.getElementById('elevator-backroom-list');

    this.journalModal = document.getElementById('journal-modal');
    this.journalContent = document.getElementById('journal-content');

    this.escModal = document.getElementById('esc-modal');
    this.escPos = document.getElementById('esc-pos');
    this.escDay = document.getElementById('esc-day');
    this.escFloors = document.getElementById('esc-floors');
    this.escHeroine = document.getElementById('esc-heroine');
    this.btnToggleAudio = document.getElementById('btn-toggle-audio');
    this.btnToggleJoy = document.getElementById('btn-toggle-joy');
    this.btnTogglePlock = document.getElementById('btn-toggle-plock');

    this.endingModal = document.getElementById('ending-modal');
    this.endingSubtitle = document.getElementById('ending-subtitle');
    this.endingTitle = document.getElementById('ending-title');
    this.endingSummary = document.getElementById('ending-summary');
    this.endingStats = document.getElementById('ending-stats');

    this._bindButtons();
  }

  isOpen() {
    return this.activeModal !== null;
  }

  closeAll() {
    this.activeModal = null;
    this.focusableButtons = [];
    this.focusIdx = 0;
    this.elevModal.classList.remove('visible');
    this.journalModal.classList.remove('visible');
    this.escModal.classList.remove('visible');
    if (this.endingModal) this.endingModal.classList.remove('visible');
  }

  _collectFocusable(rootEl, selector) {
    this.focusableButtons.forEach((b) => b.classList.remove('kb-focus'));
    this.focusableButtons = Array.from(rootEl.querySelectorAll(selector)).filter((b) => !b.disabled && b.offsetParent !== null);
    this.focusIdx = this.focusableButtons.length > 0 ? Math.min(this.focusIdx, this.focusableButtons.length - 1) : 0;
    this._applyFocusHighlight();
  }

  _applyFocusHighlight() {
    this.focusableButtons.forEach((b, i) => {
      const active = i === this.focusIdx;
      b.classList.toggle('kb-focus', active);
      if (active && typeof b.scrollIntoView === 'function') {
        b.scrollIntoView({ block: 'nearest' });
      }
    });
  }

  _moveFocus(delta) {
    const n = this.focusableButtons.length;
    if (n === 0) return;
    this.focusIdx = ((this.focusIdx + delta) % n + n) % n;
    this._applyFocusHighlight();
  }

  handleKeyDown(e) {
    if (!this.activeModal) return false;
    const code = e.code;

    // 닫기: TAB / ESC / Backspace (전체화면 유지를 위해 TAB 권장)
    if (code === 'Tab' || code === 'Escape' || code === 'Backspace') {
      e.preventDefault();
      this.closeAll();
      return true;
    }

    if (this.activeModal === 'journal') {
      if (code === 'KeyI' && !e.repeat) {
        e.preventDefault();
        this.closeAll();
        return true;
      }
      const tabs = ['quests', 'inventory', 'fsm'];
      const curTabIdx = tabs.indexOf(this.journalTab);

      if (!e.repeat && (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyH')) {
        e.preventDefault();
        this.journalTab = tabs[(curTabIdx + tabs.length - 1) % tabs.length];
        this._syncTabs();
        this.callbacks.onRefreshJournal();
        this.journalContent.scrollTop = 0;
        return true;
      }
      if (!e.repeat && (code === 'ArrowRight' || code === 'KeyD' || code === 'KeyL')) {
        e.preventDefault();
        this.journalTab = tabs[(curTabIdx + 1) % tabs.length];
        this._syncTabs();
        this.callbacks.onRefreshJournal();
        this.journalContent.scrollTop = 0;
        return true;
      }
      if (!e.repeat && (code === 'Digit1' || code === 'Digit2' || code === 'Digit3')) {
        e.preventDefault();
        this.journalTab = tabs[Number(code.slice(-1)) - 1];
        this._syncTabs();
        this.callbacks.onRefreshJournal();
        this.journalContent.scrollTop = 0;
        return true;
      }

      // 스크롤 (W/S/J/K/방향키/PageUp/PageDown — 키 꾹 누름 e.repeat 허용!)
      if (code === 'ArrowDown' || code === 'KeyS' || code === 'KeyJ') {
        e.preventDefault();
        this.journalContent.scrollTop += 110;
        if (this.journalTab === 'inventory' && !e.repeat && this.focusableButtons.length > 1) this._moveFocus(1);
        return true;
      }
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyK') {
        e.preventDefault();
        this.journalContent.scrollTop -= 110;
        if (this.journalTab === 'inventory' && !e.repeat && this.focusableButtons.length > 1) this._moveFocus(-1);
        return true;
      }
      if (code === 'PageDown') {
        e.preventDefault();
        this.journalContent.scrollTop += 320;
        return true;
      }
      if (code === 'PageUp') {
        e.preventDefault();
        this.journalContent.scrollTop -= 320;
        return true;
      }
      if (!e.repeat && (code === 'Enter' || code === 'Space' || code === 'KeyF')) {
        if (this.focusableButtons[this.focusIdx]) {
          e.preventDefault();
          this.focusableButtons[this.focusIdx].click();
          return true;
        }
      }
      return true;
    }

    if (this.activeModal === 'elevator') {
      if (e.repeat) return true;
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'KeyL') {
        e.preventDefault();
        this._moveFocus(1);
        return true;
      }
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyH') {
        e.preventDefault();
        this._moveFocus(-1);
        return true;
      }
      if (code === 'ArrowDown' || code === 'KeyS' || code === 'KeyJ') {
        e.preventDefault();
        this._moveFocus(this.focusableButtons.length > 2 ? 2 : 1);
        return true;
      }
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyK') {
        e.preventDefault();
        this._moveFocus(this.focusableButtons.length > 2 ? -2 : -1);
        return true;
      }
      if (code.startsWith('Digit')) {
        const idx = parseInt(code.replace('Digit', ''), 10) - 1;
        if (this.focusableButtons[idx]) {
          e.preventDefault();
          this.focusableButtons[idx].click();
        }
        return true;
      }
      if (code === 'Enter' || code === 'Space' || code === 'KeyF') {
        e.preventDefault();
        if (this.focusableButtons[this.focusIdx]) this.focusableButtons[this.focusIdx].click();
        return true;
      }
      return true;
    }

    if (this.activeModal === 'esc') {
      if (e.repeat) return true;
      if (code === 'KeyP') {
        e.preventDefault();
        this.btnToggleAudio.click();
        return true;
      }
      if (code === 'KeyM' && this.btnTogglePlock) {
        e.preventDefault();
        this.btnTogglePlock.click();
        return true;
      }
      if (code === 'KeyO') {
        e.preventDefault();
        this.callbacks.onToggleFullscreen();
        return true;
      }
      if (code === 'KeyI') {
        e.preventDefault();
        this.callbacks.onOpenJournal();
        return true;
      }
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'KeyL') {
        e.preventDefault();
        this._moveFocus(1);
        return true;
      }
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyH') {
        e.preventDefault();
        this._moveFocus(-1);
        return true;
      }
      if (code === 'ArrowDown' || code === 'KeyS' || code === 'KeyJ') {
        e.preventDefault();
        this._moveFocus(2);
        return true;
      }
      if (code === 'ArrowUp' || code === 'KeyW' || code === 'KeyK') {
        e.preventDefault();
        this._moveFocus(-2);
        return true;
      }
      if (code === 'Enter' || code === 'Space' || code === 'KeyF') {
        e.preventDefault();
        if (this.focusableButtons[this.focusIdx]) this.focusableButtons[this.focusIdx].click();
        return true;
      }
      return true;
    }

    if (this.activeModal === 'ending') {
      if (e.repeat) return true;
      if (code === 'ArrowRight' || code === 'KeyD' || code === 'KeyL' || code === 'ArrowDown' || code === 'KeyS' || code === 'KeyJ') {
        e.preventDefault();
        this._moveFocus(1);
        return true;
      }
      if (code === 'ArrowLeft' || code === 'KeyA' || code === 'KeyH' || code === 'ArrowUp' || code === 'KeyW' || code === 'KeyK') {
        e.preventDefault();
        this._moveFocus(-1);
        return true;
      }
      if (code === 'Enter' || code === 'Space' || code === 'KeyF') {
        e.preventDefault();
        if (this.focusableButtons[this.focusIdx]) this.focusableButtons[this.focusIdx].click();
        return true;
      }
      return true;
    }

    return false;
  }

  openElevator(state) {
    this.closeAll();
    if (document.pointerLockElement) document.exitPointerLock();
    this.activeModal = 'elevator';

    this.elevTitle.textContent = 'HOTEL ELEVATOR — 층 선택';
    this.elevBackroomLabel.style.display = '';
    this.elevBackroomList.style.display = '';

    if (state.phase === PHASES.DAWN) {
      this.elevNote.textContent = '현재 [새벽~아침]입니다. B1으로 내려가면 오전 10시 지하 탐사가 시작됩니다. (초기 엘리베이터는 B1까지만 운행)';
    } else {
      this.elevNote.textContent = '현재 [오후~저녁]입니다. 오늘의 지하 탐사를 마쳤습니다. 404호 침대에서 휴식하면 다음 날 다시 탐사할 수 있습니다.';
    }

    this.elevHotelList.innerHTML = '';
    FLOOR_LIST.hotel.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `elev-btn${state.currentMap === f.id ? ' current' : ''}`;
      btn.disabled = state.currentMap === f.id;
      btn.innerHTML = `<strong>${f.name}</strong><span class="elev-sub">${f.sub}</span>`;
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.closeAll();
        this.callbacks.onSelectFloor(f.id);
      });
      this.elevHotelList.appendChild(btn);
    });

    // 초기 호텔 엘리베이터에서는 B1만 진입 가능 (B2/B3 직행 불가!)
    this.elevBackroomList.innerHTML = '';
    const canEnterToday = state.phase !== PHASES.EVENING;
    const b1Btn = document.createElement('button');
    b1Btn.type = 'button';
    b1Btn.className = 'elev-btn backroom';
    b1Btn.disabled = !canEnterToday;
    b1Btn.innerHTML = `
      <strong>B1 · 노란 형광등 백룸</strong>
      <span class="elev-sub">${canEnterToday ? '지하 탐사 시작 (매회 장치·아이템 재배치)' : '오늘 탐사 완료 (내일 오전 개방)'}</span>
    `;
    b1Btn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.closeAll();
      this.callbacks.onSelectFloor('backroom_b1');
    });
    this.elevBackroomList.appendChild(b1Btn);

    const b2Info = document.createElement('button');
    b2Info.type = 'button';
    b2Info.className = 'elev-btn backroom';
    b2Info.disabled = true;
    b2Info.innerHTML = '<strong>B2 이하 · 직통 불가</strong><span class="elev-sub">B1 내부 배전반 3곳 가동 + 슬라이딩 문 너머 전용 승강기 이용</span>';
    this.elevBackroomList.appendChild(b2Info);

    this.elevModal.classList.add('visible');
    this.focusIdx = 0;
    this._collectFocusable(this.elevModal, '.elev-btn');
  }

  openStairs(state) {
    this.closeAll();
    if (document.pointerLockElement) document.exitPointerLock();
    this.activeModal = 'elevator';

    this.elevTitle.textContent = 'STAIRS — 비상계단 이동';
    this.elevNote.textContent = '계단을 통해 호텔 지상·객실층을 오르내릴 수 있습니다. (지하로 내려가는 계단은 철문으로 봉쇄되어 있습니다)';
    this.elevBackroomLabel.style.display = 'none';
    this.elevBackroomList.style.display = 'none';

    this.elevHotelList.innerHTML = '';
    FLOOR_LIST.hotel.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `elev-btn${state.currentMap === f.id ? ' current' : ''}`;
      btn.disabled = state.currentMap === f.id;
      btn.innerHTML = `<strong>${f.name}</strong><span class="elev-sub">${f.sub}</span>`;
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.closeAll();
        this.callbacks.onSelectStairs(f.id);
      });
      this.elevHotelList.appendChild(btn);
    });

    this.elevModal.classList.add('visible');
    this.focusIdx = 0;
    this._collectFocusable(this.elevModal, '.elev-btn');
  }

  openBackroomReturn(state) {
    this.closeAll();
    if (document.pointerLockElement) document.exitPointerLock();
    this.activeModal = 'elevator';

    this.elevTitle.textContent = 'RETURN LIFT — 지상 호텔 귀환';
    this.elevNote.textContent = '지상 호텔로 복귀할 층을 선택하세요. 귀환하면 [오후~저녁] 시간대로 전환됩니다.';
    this.elevBackroomLabel.style.display = 'none';
    this.elevBackroomList.style.display = 'none';

    this.elevHotelList.innerHTML = '';
    FLOOR_LIST.hotel.forEach((f) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'elev-btn';
      btn.innerHTML = `<strong>${f.name} (귀환 → 저녁)</strong><span class="elev-sub">${f.sub}</span>`;
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.closeAll();
        this.callbacks.onSelectFloor(f.id);
      });
      this.elevHotelList.appendChild(btn);
    });

    this.elevModal.classList.add('visible');
    this.focusIdx = 0;
    this._collectFocusable(this.elevModal, '.elev-btn');
  }

  openJournal(state, tab = null) {
    this.closeAll();
    if (document.pointerLockElement) document.exitPointerLock();
    this.activeModal = 'journal';
    if (tab) this.journalTab = tab;
    this._syncTabs();
    this.renderJournal(state);
    this.journalModal.classList.add('visible');
  }

  openEsc(state, cameraPos, audioOn, joyOn, pointerLockOn = false) {
    this.closeAll();
    if (document.pointerLockElement) document.exitPointerLock();
    this.activeModal = 'esc';

    this.escPos.textContent = `x ${cameraPos.x.toFixed(1)}, z ${cameraPos.z.toFixed(1)}`;
    this.escDay.textContent = `DAY ${state.day} · ${PHASE_LABELS[state.phase]}`;
    this.escFloors.textContent = state.unlockedFloors
      .map((f) => f.replace('backroom_', '').toUpperCase())
      .join(', ');

    const h = state.fsm.npcs.heroine;
    this.escHeroine.textContent = h.state === FSM_STATES.DEAD
      ? '실종'
      : `${FSM_STATE_LABELS[h.state]} (생존력 ${Math.round(h.params.vitality)})`;

    this.btnToggleAudio.textContent = `사운드: ${audioOn ? 'ON' : 'OFF'} [P]`;
    this.btnToggleAudio.classList.toggle('on', audioOn);
    this.btnToggleJoy.textContent = `가상 조이스틱: ${joyOn ? 'ON' : 'OFF'}`;
    this.btnToggleJoy.classList.toggle('on', joyOn);
    if (this.btnTogglePlock) {
      this.btnTogglePlock.textContent = `포인터 잠금: ${pointerLockOn ? 'ON' : 'OFF'} [M]`;
      this.btnTogglePlock.classList.toggle('on', pointerLockOn);
    }

    this.escModal.classList.add('visible');
    this.focusIdx = 0;
    this._collectFocusable(this.escModal, '.esc-action-btn, .dev-btn, #btn-close-esc');
  }

  openCurtainCall(endingData, state) {
    if (!this.endingModal || !endingData) return;
    this.closeAll();
    if (document.pointerLockElement) document.exitPointerLock();
    this.activeModal = 'ending';

    const def = NPC_DEFS[endingData.npcId];
    const rec = state?.fsm?.npcs?.[endingData.npcId];
    const h = state?.fsm?.npcs?.heroine;

    this.endingSubtitle.textContent = `DAY ${endingData.day || state?.day || 1} · ${def ? `${def.room} ${def.name}` : endingData.npcId} · ${endingData.endingId}`;
    this.endingTitle.textContent = endingData.title || '강제 커튼콜 엔딩';
    this.endingSummary.textContent = endingData.summary || '호텔의 서사가 강제로 막을 내렸습니다.';

    const goalPct = rec ? `${Math.round(rec.goalProgress || 0)}%` : '-';
    const trustVal = rec ? Math.round(rec.params?.trust ?? 0) : '-';
    const heroineStat = h
      ? (h.state === FSM_STATES.DEAD ? '실종' : `생존력 ${Math.round(h.params.vitality)}`)
      : '-';

    this.endingStats.innerHTML = `
      <div class="ending-stat-cell">도달 일차<strong>DAY ${endingData.day || state?.day || 1}</strong></div>
      <div class="ending-stat-cell">핵심 인물 진행 / 신뢰<strong>${goalPct} / ${trustVal}</strong></div>
      <div class="ending-stat-cell">404호 유나 상태<strong>${heroineStat}</strong></div>
    `;

    this.endingModal.classList.add('visible');
    this.focusIdx = 0;
    this._collectFocusable(this.endingModal, '#btn-ending-continue, #btn-ending-reset');
  }

  renderJournal(state) {
    const el = this.journalContent;
    el.innerHTML = '';

    if (this.journalTab === 'quests') {
      const wrap = document.createElement('div');
      wrap.className = 'card-list';

      const ruleNote = document.createElement('div');
      ruleNote.className = 'guide-box';
      ruleNote.innerHTML = '<strong>의뢰 규칙</strong> — 아침/저녁에 <strong>1명의 의뢰만</strong> 보유할 수 있으며, 다른 인물의 의뢰를 받으면 기존 의뢰를 덮어씁니다. 지하에 다녀오기 전까지는 대화나 의뢰 교체를 몇 번 해도 시간이 지나지 않습니다.';
      wrap.appendChild(ruleNote);

      if (state.activeQuests.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'info-card';
        empty.innerHTML = '<div class="card-desc">진행 중인 의뢰가 없습니다. 호텔 프론트(1F)나 객실층(3F, 7F)의 인물들과 대화해 의뢰를 받아보세요.</div>';
        wrap.appendChild(empty);
      } else {
        state.activeQuests.forEach((q) => {
          const issuer = NPC_DEFS[q.issuerId];
          const isCorrupt = q.quadrant.includes('corrupt');
          const floorName = q.targetFloor.replace('backroom_', '').toUpperCase();
          let progress = '미완료';
          if (q.kind === 'inspect') {
            progress = q.inspected ? '조사 완료 → 보고 가능' : `${floorName} 스팟 조사 필요`;
          } else {
            const has = state.inventory.some((it) => it.itemId === q.itemId);
            progress = has ? '물품 보유 중 (누구에게나 전달 가능)' : `${floorName}에서 회수 필요`;
          }
          const card = document.createElement('div');
          card.className = 'info-card';
          card.innerHTML = `
            <div class="card-top">
              <div class="card-title">${q.title}</div>
              <span class="card-tag">지하 ${floorName}</span>
            </div>
            <div class="card-desc">의뢰자: ${issuer.name} (${issuer.room}) · ${progress}</div>
            <div class="card-desc" style="margin-top:4px;">${q.desc}</div>
          `;
          wrap.appendChild(card);
        });
      }
      el.appendChild(wrap);
      return;
    }

    if (this.journalTab === 'inventory') {
      const wrap = document.createElement('div');
      wrap.className = 'card-list';
      if (state.inventory.length === 0) {
        wrap.innerHTML = '<div class="info-card"><div class="card-desc">가방이 비어 있습니다. 지하 백룸을 탐사해 물품이나 키 아이템을 확보하세요.</div></div>';
      } else {
        state.inventory.forEach((entry) => {
          const item = ITEMS[entry.itemId];
          if (!item) return;
          const card = document.createElement('div');
          card.className = `info-card${item.type === ITEM_TYPES.KEY ? ' gold' : ''}`;
          card.innerHTML = `
            <div class="card-top">
              <div class="card-title">${item.name}</div>
              <span class="card-tag">${item.type === ITEM_TYPES.KEY ? '해금 키' : (item.type === ITEM_TYPES.SUPPLY ? '회복 소모품' : (QUEST_QUADRANT_LABELS[item.category] || '유물'))}</span>
            </div>
            <div class="card-desc">${item.desc}</div>
          `;
          if (item.type === ITEM_TYPES.SUPPLY) {
            const useBtn = document.createElement('button');
            useBtn.type = 'button';
            useBtn.className = 'dev-btn';
            useBtn.style.marginTop = '8px';
            useBtn.textContent = `마시기 (HP +${item.healHp}, SAN +${item.healSan})`;
            useBtn.addEventListener('click', (e) => {
              e.currentTarget.blur();
              this.callbacks.onUseSupply(entry.uid);
              this.renderJournal(state);
            });
            card.appendChild(useBtn);
          }
          wrap.appendChild(card);
        });
      }
      el.appendChild(wrap);
      this.focusIdx = 0;
      this._collectFocusable(this.journalContent, '.dev-btn');
      return;
    }

    // FSM & 관계 행렬 탭
    const wrap = document.createElement('div');
    wrap.className = 'card-list';

    const cardStatus = state.worldFlags?.b2LiftAuthorized
      ? 'B2 승강기 영구 인증 완료'
      : (state.worldFlags?.b2KeycardGiven
        ? 'B2 카드키 보유 중 (B1 북쪽 승강기에서 1회 인증 필요)'
        : (state.worldFlags?.b2KeycardLost ? 'B2 카드키 소멸 (B1 자원으로 생존 가능)' : 'B2 카드키 미확보 (누군가가 보유 중)'));

    const note = document.createElement('div');
    note.className = 'guide-box';
    note.innerHTML = `<strong>점수제 FSM · 자율 행동 현황 (DAY ${state.day})</strong> — 변질/사망은 임계 연속 3일 유지 시 자연 발현됩니다.<br><strong>B2 카드키</strong>: ${cardStatus}`;
    wrap.appendChild(note);

    for (const id of Object.keys(NPC_DEFS)) {
      const def = NPC_DEFS[id];
      const rec = state.fsm.npcs[id];
      const p = rec.params;
      const profile = getBehaviorProfile(id);
      const rule = getCharacterFsmRule(id);
      const isBad = rec.state === FSM_STATES.CORRUPTED || rec.state === FSM_STATES.MUTATED || rec.state === FSM_STATES.DEAD;

      const affRow = state.fsm.affinity[id] || {};
      const chips = Object.entries(affRow)
        .map(([otherId, score]) => {
          const cls = score <= -30 ? 'bad' : (score >= 15 ? 'good' : '');
          return `<span class="aff-chip ${cls}">${NPC_DEFS[otherId].name}: ${Math.round(score)}</span>`;
        })
        .join('');

      const locText = formatNpcLocationLabel(state, id);
      const goalInfo = rule.goal || profile.goal;
      const goalPct = Math.round(rec.goalProgress || 0);
      const goalBarHtml = goalInfo
        ? `<div class="goal-bar-wrap">
            <span>${goalInfo.label}</span>
            <div class="goal-bar-track"><div class="goal-bar-fill${isBad ? ' corrupt' : ''}" style="width:${Math.min(100, Math.max(0, goalPct))}%"></div></div>
            <strong>${goalPct}%</strong>
          </div>`
        : '';

      // V2 세부 상태 배지 (연속 의뢰, 누적 감시, x턴 사망 윈도우, 영구 면역, 취향/리셋/치명 이력)
      const badges = [];
      if (rule.enabledV2) {
        const reqStreak = rule.cardkeyRule?.minConsecutiveQuests || 0;
        const streakStr = reqStreak > 0 ? `${rec.consecutiveQuestSuccess || 0}/${reqStreak}` : `${rec.consecutiveQuestSuccess || 0}`;
        badges.push(`<span class="fsm-badge">연속 의뢰 ${streakStr}</span>`);
      }
      if (Array.isArray(rule.watchers)) {
        for (const w of rule.watchers) {
          const cur = w.metric === 'goalDrop' ? Math.round(rec.cumGoalDrop || 0) : Math.round(rec.cumGoalGain || 0);
          const lbl = w.metric === 'goalDrop' ? '하락 누적' : '증가 누적';
          badges.push(`<span class="fsm-badge warn">${lbl} ${cur}/${w.step}</span>`);
        }
      }
      if (Array.isArray(rec.pendingLethalWindows) && rec.pendingLethalWindows.length > 0) {
        for (const win of rec.pendingLethalWindows) {
          if (win.resolved) continue;
          const tName = NPC_DEFS[win.targetId]?.name || win.targetId;
          badges.push(`<span class="fsm-badge lethal">치명 감시: ${tName} (${win.remainingTurns}턴)</span>`);
        }
      }
      if (rec.state === FSM_STATES.IMMUNE_STAY || rec.permanentImmunities?.corruption) {
        const anchor = rec.permanentImmunities?.anchorPeerId ? NPC_DEFS[rec.permanentImmunities.anchorPeerId]?.name : null;
        badges.push(`<span class="fsm-badge immune">영구 면역 잔류${anchor ? ` (앵커: ${anchor})` : ''}</span>`);
      }
      if (rec.goalOutcome) {
        badges.push(`<span class="fsm-badge warn">결말: ${rec.goalOutcome}</span>`);
      }
      if ((rec.killCount || 0) > 0) {
        badges.push(`<span class="fsm-badge lethal">치명 이력 ${rec.killCount}</span>`);
      }
      if (Array.isArray(rec.knownTastes) && rec.knownTastes.length > 0) {
        badges.push(`<span class="fsm-badge">취향 파악 ${rec.knownTastes.length}명</span>`);
      }
      if ((rec.goalResetCount || 0) > 0) {
        badges.push(`<span class="fsm-badge warn">불신 리셋 ${rec.goalResetCount}회</span>`);
      }

      const metaRowHtml = badges.length > 0 ? `<div class="fsm-meta-row">${badges.join('')}</div>` : '';

      const card = document.createElement('div');
      card.className = `info-card${isBad ? ' corrupt' : (rec.state === FSM_STATES.IMMUNE_STAY ? ' gold' : '')}`;
      card.innerHTML = `
        <div class="card-top">
          <div class="card-title">${def.name} (${def.room} · ${def.role})</div>
          <span class="card-tag${isBad ? ' danger' : ''}">${FSM_STATE_LABELS[rec.state]}</span>
        </div>
        <div class="card-desc">현재 위치: ${locText}</div>
        ${goalBarHtml}
        ${metaRowHtml}
        <div class="param-grid">
          <div class="param-cell">신뢰도<strong>${Math.round(p.trust)}</strong></div>
          <div class="param-cell">안정도(쾌적↔긴장)<strong>${Math.round(p.stability)}</strong></div>
          <div class="param-cell">침식도(정상↔타락)<strong>${Math.round(p.corruption)}</strong></div>
          <div class="param-cell">생존력 / 앙심피해<strong>${Math.round(p.vitality)} / ${Math.round(p.grudgeLoad)}</strong></div>
        </div>
        <div class="affinity-row">${chips}</div>
      `;
      wrap.appendChild(card);
    }

    if (state.fsm.history.length > 0) {
      const histCard = document.createElement('div');
      histCard.className = 'info-card gold';
      histCard.innerHTML = `
        <div class="card-title" style="margin-bottom:6px;">최근 관계 · 상태 변화 기록</div>
        <div class="card-desc">${state.fsm.history.slice(0, 10).join('<br>')}</div>
      `;
      wrap.appendChild(histCard);
    }

    el.appendChild(wrap);
    this.focusableButtons = [];
    this.focusIdx = 0;
  }

  _syncTabs() {
    this.journalModal.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === this.journalTab);
    });
  }

  _bindButtons() {
    document.getElementById('btn-close-elevator').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.closeAll();
    });
    document.getElementById('btn-close-journal').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.closeAll();
    });
    document.getElementById('btn-close-esc').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.closeAll();
    });
    document.getElementById('btn-esc-journal').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.callbacks.onOpenJournal();
    });
    document.getElementById('btn-toggle-audio').addEventListener('click', (e) => {
      e.currentTarget.blur();
      const on = this.callbacks.onToggleAudio();
      this.btnToggleAudio.textContent = `사운드: ${on ? 'ON' : 'OFF'} [P]`;
      this.btnToggleAudio.classList.toggle('on', on);
    });
    document.getElementById('btn-toggle-joy').addEventListener('click', (e) => {
      e.currentTarget.blur();
      const on = this.callbacks.onToggleJoy();
      this.btnToggleJoy.textContent = `가상 조이스틱: ${on ? 'ON' : 'OFF'}`;
      this.btnToggleJoy.classList.toggle('on', on);
    });
    if (this.btnTogglePlock) {
      this.btnTogglePlock.addEventListener('click', (e) => {
        e.currentTarget.blur();
        const on = this.callbacks.onTogglePointerLock();
        this.btnTogglePlock.textContent = `포인터 잠금: ${on ? 'ON' : 'OFF'} [M]`;
        this.btnTogglePlock.classList.toggle('on', on);
      });
    }
    document.getElementById('btn-toggle-fs').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.callbacks.onToggleFullscreen();
    });
    document.getElementById('btn-save-game').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.callbacks.onSaveGame();
    });
    document.getElementById('btn-reset-game').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.callbacks.onResetGame();
    });
    document.getElementById('btn-dev-skip-5').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.callbacks.onDevSkipDays(5);
    });
    document.getElementById('btn-dev-unlock-all').addEventListener('click', (e) => {
      e.currentTarget.blur();
      this.callbacks.onDevUnlockAllFloors();
    });

    const btnEndingContinue = document.getElementById('btn-ending-continue');
    if (btnEndingContinue) {
      btnEndingContinue.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.closeAll();
        if (this.callbacks.onEndingContinue) this.callbacks.onEndingContinue();
      });
    }
    const btnEndingReset = document.getElementById('btn-ending-reset');
    if (btnEndingReset) {
      btnEndingReset.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.callbacks.onResetGame();
      });
    }

    this.journalModal.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        this.journalTab = btn.dataset.tab;
        this._syncTabs();
        this.callbacks.onRefreshJournal();
      });
    });
  }
}
