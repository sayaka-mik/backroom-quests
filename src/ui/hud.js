// HUD, 대화/나레이션/선택지 컨트롤러, 토스트, 위험 비네트, 화면 페이드

import { PHASE_LABELS } from '../state/gameState.js';

export class HudController {
  constructor({ billboards, onDialogueStateChange }) {
    this.billboards = billboards;
    this.onDialogueStateChange = onDialogueStateChange || (() => {});

    this.dayPhaseEl = document.getElementById('hud-day-phase');
    this.areaEl = document.getElementById('hud-area');
    this.hpBarEl = document.getElementById('hud-hp-bar');
    this.hpNumEl = document.getElementById('hud-hp-num');
    this.sanBarEl = document.getElementById('hud-san-bar');
    this.sanNumEl = document.getElementById('hud-san-num');
    this.sprintBtnEl = document.getElementById('hud-sprint-btn');
    this.sprintLabelEl = document.getElementById('hud-sprint-label');
    this.almondBtnEl = document.getElementById('hud-almond-btn');
    this.almondCountEl = document.getElementById('hud-almond-count');
    this.promptEl = document.getElementById('interact-prompt');
    this.hintEl = document.getElementById('dialogue-hint');
    this.narrationEl = document.getElementById('narration-box');
    this.choicesEl = document.getElementById('choices-box');
    this.toastBoxEl = document.getElementById('toast-box');
    this.fadeEl = document.getElementById('screen-fade');
    this.vignetteEl = document.getElementById('danger-vignette');

    this.dialogue = {
      active: false,
      mode: 'idle', // idle | line | choice
      queue: [],
      choices: null,
      choiceFocusIdx: 0,
      onFinish: null
    };

    this.hintEl.addEventListener('click', (e) => {
      e.currentTarget.blur();
      e.stopPropagation();
      if (this.dialogue.active && this.dialogue.mode === 'line') this.advanceDialogue();
    });

    this.narrationEl.addEventListener('click', (e) => {
      e.stopPropagation();
      if (this.dialogue.active && this.dialogue.mode === 'line') this.advanceDialogue();
    });
  }

  updateStats(state, areaName) {
    this.dayPhaseEl.textContent = `DAY ${state.day} · ${PHASE_LABELS[state.phase] || state.phase}`;
    if (areaName) this.areaEl.textContent = areaName;

    const hpPct = Math.max(0, Math.min(100, (state.player.hp / state.player.maxHp) * 100));
    const sanPct = Math.max(0, Math.min(100, (state.player.san / state.player.maxSan) * 100));
    this.hpBarEl.style.width = `${hpPct}%`;
    this.hpNumEl.textContent = Math.round(state.player.hp);
    this.sanBarEl.style.width = `${sanPct}%`;
    this.sanNumEl.textContent = Math.round(state.player.san);

    if (this.almondCountEl && state.inventory) {
      const almondCnt = state.inventory.filter((it) => it.itemId === 'almond_can').length;
      this.almondCountEl.textContent = String(almondCnt);
      if (this.almondBtnEl) {
        this.almondBtnEl.classList.toggle('ready', almondCnt > 0);
        this.almondBtnEl.classList.toggle('empty', almondCnt === 0);
      }
    }
  }

  setSprintState(isOn) {
    if (this.sprintBtnEl) this.sprintBtnEl.classList.toggle('active', Boolean(isOn));
    if (this.sprintLabelEl) this.sprintLabelEl.textContent = isOn ? '달리기: ON' : '달리기: OFF';
  }

  setPrompt(label) {
    if (label && !this.dialogue.active) {
      this.promptEl.textContent = label;
      this.promptEl.classList.add('visible');
    } else {
      this.promptEl.classList.remove('visible');
    }
  }

  setDangerLevel(alpha) {
    this.vignetteEl.style.opacity = String(Math.max(0, Math.min(0.95, alpha)));
  }

  showToast(text, durationMs = 3400) {
    const item = document.createElement('div');
    item.className = 'toast-item';
    item.textContent = text;
    this.toastBoxEl.appendChild(item);
    setTimeout(() => {
      item.style.opacity = '0';
      setTimeout(() => item.remove(), 220);
    }, durationMs);
  }

  async fadeTransition(midAction) {
    this.fadeEl.classList.add('active');
    await new Promise((r) => setTimeout(r, 420));
    try {
      await midAction();
    } finally {
      await new Promise((r) => setTimeout(r, 120));
      this.fadeEl.classList.remove('active');
    }
  }

  startSequence(entries, choices = null, onFinish = null) {
    this.dialogue.active = true;
    this.dialogue.mode = 'line';
    this.dialogue.queue = entries.slice();
    this.dialogue.choices = choices;
    this.dialogue.onFinish = onFinish;
    this.setPrompt(null);
    this.onDialogueStateChange(true);
    this.advanceDialogue();
  }

  showNarration(lines, onFinish = null) {
    const entries = lines.map((text) => ({ type: 'narration', text }));
    this.startSequence(entries, null, onFinish);
  }

  advanceDialogue() {
    if (!this.dialogue.active) return;

    if (this.dialogue.queue.length > 0) {
      const entry = this.dialogue.queue.shift();
      this.choicesEl.classList.remove('visible');

      if (entry.type === 'bubble' && entry.entityId) {
        this.narrationEl.classList.remove('visible');
        this.billboards.showBubbleOn(entry.entityId, entry.text, entry.speaker || '');
      } else {
        this.billboards.hideBubble();
        this.narrationEl.textContent = entry.text;
        this.narrationEl.classList.add('visible');
      }

      // 마지막 대사 직후 선택지가 있으면 추가 키 입력 없이 즉시 선택지 함께 표시
      if (this.dialogue.queue.length === 0 && this.dialogue.choices && this.dialogue.choices.length > 0) {
        this._renderChoices(this.dialogue.choices, entry.type !== 'bubble');
        return;
      }

      this.hintEl.classList.add('visible');
      return;
    }

    if (this.dialogue.choices && this.dialogue.choices.length > 0) {
      this._renderChoices(this.dialogue.choices, false);
      return;
    }

    this.closeDialogue();
  }

  _renderChoices(choices, keepNarration = false) {
    if (document.pointerLockElement) document.exitPointerLock();
    this.dialogue.mode = 'choice';
    this.hintEl.classList.remove('visible');
    if (!keepNarration) {
      this.narrationEl.classList.remove('visible');
    }

    this.choicesEl.innerHTML = '';
    this.dialogue.choiceFocusIdx = 0;
    choices.forEach((ch, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `choice-btn${ch.warn ? ' warn' : ''}${idx === 0 ? ' kb-focus' : ''}`;
      btn.innerHTML = `<span class="choice-key">[${idx + 1}]</span>${ch.label}`;
      btn.addEventListener('mouseenter', () => {
        this.dialogue.choiceFocusIdx = idx;
        this._syncChoiceFocus();
      });
      btn.addEventListener('click', (e) => {
        e.currentTarget.blur();
        e.stopPropagation();
        this.selectChoice(idx);
      });
      this.choicesEl.appendChild(btn);
    });
    this.choicesEl.classList.add('visible');
  }

  _syncChoiceFocus() {
    const btns = this.choicesEl.querySelectorAll('.choice-btn');
    btns.forEach((b, i) => b.classList.toggle('kb-focus', i === this.dialogue.choiceFocusIdx));
  }

  moveChoiceFocus(delta) {
    if (!this.dialogue.active || this.dialogue.mode !== 'choice' || !this.dialogue.choices) return;
    const len = this.dialogue.choices.length;
    if (len === 0) return;
    this.dialogue.choiceFocusIdx = ((this.dialogue.choiceFocusIdx + delta) % len + len) % len;
    this._syncChoiceFocus();
  }

  confirmFocusedChoice() {
    if (!this.dialogue.active || this.dialogue.mode !== 'choice') return;
    this.selectChoice(this.dialogue.choiceFocusIdx || 0);
  }

  selectChoice(idx) {
    if (!this.dialogue.active || this.dialogue.mode !== 'choice') return;
    const ch = this.dialogue.choices && this.dialogue.choices[idx];
    if (!ch) return;

    const action = ch.onSelect;
    this.dialogue.choices = null;
    this.choicesEl.classList.remove('visible');

    if (action) {
      // 선택 콜백이 새 시퀀스를 열 수 있으므로 먼저 닫고 실행
      this.closeDialogue(false);
      action();
    } else {
      this.closeDialogue();
    }
  }

  closeDialogue(runOnFinish = true) {
    const cb = this.dialogue.onFinish;
    this.dialogue.active = false;
    this.dialogue.mode = 'idle';
    this.dialogue.queue = [];
    this.dialogue.choices = null;
    this.dialogue.onFinish = null;

    this.billboards.hideBubble();
    this.narrationEl.classList.remove('visible');
    this.choicesEl.classList.remove('visible');
    this.hintEl.classList.remove('visible');
    this.onDialogueStateChange(false);

    if (runOnFinish && cb) cb();
  }
}
