import { SERVER_MODES } from '../engine/map';
import { getRandomSkinId, SKIN_IDS, SOUL_SKINS, type SpriteBank } from '../engine/sprites';
import type {
  ChatMessage,
  ConnectionMode,
  EmoteId,
  GameModeId,
  InteractionAction,
  PlayerState,
  SkinId,
  StatusBadge,
  TimeOfDay,
  TrailId,
} from '../types';

export interface UIHandlers {
  onAttemptJoin: (nickname: string, skinId: SkinId, forceLocal: boolean) => void;
  onReconnectWs: (wsUrl: string) => void;
  onSendChat: (text: string) => void;
  onTriggerEmote: (emote: EmoteId) => void;
  onUpdateProfile: (
    skinId: SkinId,
    trail: TrailId,
    statusBadge: StatusBadge,
    queuedMode: GameModeId | null
  ) => void;
  onPlayerAction: (targetId: string, targetNick: string, action: InteractionAction | 'snowball') => void;
  onToggleTimeOfDay: () => TimeOfDay;
  onToggleMute: () => boolean;
  onTriggerDash: () => void;
  onToggleSit: () => void;
  onVirtualMove: (dx: number, dy: number, running: boolean) => void;
  onVirtualJump: () => void;
}

const TRAILS: Array<{ id: TrailId; label: string }> = [
  { id: 'none', label: 'Нет' },
  { id: 'stars', label: '✨ Звёзды' },
  { id: 'fire', label: '🔥 Пламя' },
  { id: 'frost', label: '❄️ Иней' },
  { id: 'sakura', label: '🌸 Сакура' },
  { id: 'rainbow', label: '🌈 Радуга' },
];

const BADGES: StatusBadge[] = ['', 'Ищу пати', 'Паркур', 'Чилл', 'Дуэль', 'AFK'];

const TIME_LABELS: Record<TimeOfDay, string> = {
  auto: '🌓 Авто',
  day: '☀️ День',
  sunset: '🌅 Закат',
  night: '🌙 Ночь',
};

export class LobbyUI {
  private root: HTMLElement;
  private handlers: UIHandlers;
  private sprites: SpriteBank;

  private selectedSkin: SkinId = getRandomSkinId();
  private currentTrail: TrailId = 'none';
  private currentBadge: StatusBadge = '';
  private currentQueuedMode: GameModeId | null = null;
  private skinTick = 0;

  private previewCanvas!: HTMLCanvasElement;
  private skinLabelEl!: HTMLElement;
  private loginOverlay!: HTMLElement;
  private nickInput!: HTMLInputElement;
  private joinBtn!: HTMLButtonElement;
  private localBtn!: HTMLButtonElement;
  private errorEl!: HTMLElement;
  private statusDot!: HTMLElement;
  private statusText!: HTMLElement;
  private wsUrlInput!: HTMLInputElement;

  private hudLayer!: HTMLElement;
  private onlineBtn!: HTMLButtonElement;
  private coinPill!: HTMLElement;
  private queueBanner!: HTMLElement;
  private playersDrawer!: HTMLElement;
  private modeBadge!: HTMLElement;
  private ephemeralChat!: HTMLElement;
  private chatModal!: HTMLElement;
  private chatModalList!: HTMLElement;
  private chatModalInput!: HTMLInputElement;
  private toastStack!: HTMLElement;
  private minimapCanvas!: HTMLCanvasElement;

  private timeBtn!: HTMLButtonElement;
  private muteBtn!: HTMLButtonElement;
  private helpPopover!: HTMLElement;
  private reactionsPopover!: HTMLElement;

  private joystickZone!: HTMLElement;
  private joystickKnob!: HTMLElement;
  private activeJoystickPointerId: number | null = null;

  private wardrobeModal!: HTMLElement;
  private skinChipsEl!: HTMLElement;
  private trailChipsEl!: HTMLElement;
  private badgeChipsEl!: HTMLElement;

  private modeModal!: HTMLElement;
  private modeCardContent!: HTMLElement;

  private playerPopover!: HTMLElement;
  private playerPopoverTitle!: HTMLElement;
  private selectedRemotePlayer: { id: string; nickname: string } | null = null;

  private chatHistory: ChatMessage[] = [];

  constructor(root: HTMLElement, sprites: SpriteBank, defaultWsUrl: string, handlers: UIHandlers) {
    this.root = root;
    this.sprites = sprites;
    this.handlers = handlers;
    this.renderDOM(defaultWsUrl);
  }

  private renderDOM(defaultWsUrl: string): void {
    this.root.innerHTML = `
      <div class="login-overlay" id="login-overlay">
        <div class="login-card pixel-box">
          <div class="login-header">
            <img src="/logo.webp" alt="Logo" class="login-logo" />
            <p>2.5D Пиксельное Серверное Лобби • Soul Knight Герои</p>
          </div>

          <div class="skin-preview-row">
            <div class="skin-canvas-wrap">
              <canvas id="skin-preview" width="64" height="64"></canvas>
            </div>
            <div class="skin-info">
              <div class="skin-label" id="skin-label"></div>
              <div class="skin-sub">12 скинов • смена стиля в любое время в Гардеробе</div>
              <div>
                <button type="button" class="pixel-btn" id="reroll-skin-btn">🎲 Другой скин</button>
              </div>
            </div>
          </div>

          <form id="login-form" class="field-group">
            <label for="nick-input">Введите ваш уникальный никнейм:</label>
            <input
              id="nick-input"
              class="pixel-input"
              type="text"
              maxlength="16"
              placeholder="Например: MirtilHero"
              autocomplete="off"
              required
            />
            <div class="error-msg" id="login-error"></div>
            <div class="login-actions">
              <button type="submit" class="pixel-btn primary" id="join-btn">ВОЙТИ В ЛОББИ (WS)</button>
              <button type="button" class="pixel-btn purple" id="local-join-btn">
                ЛОКАЛЬНЫЙ ТЕСТ (МЕЖДУ ВКЛАДКАМИ)
              </button>
            </div>
          </form>

          <div class="ws-status-bar">
            <div>
              <span class="status-dot connecting" id="ws-dot"></span>
              <span id="ws-status-text">Подключение к WebSocket...</span>
            </div>
            <button type="button" class="pixel-btn" id="toggle-ws-cfg" style="padding:3px 8px;font-size:10px;">
              Сервер
            </button>
          </div>

          <div class="ws-advanced" id="ws-advanced" style="display:none;">
            <label for="ws-url-input" style="font-size:11px;color:#cbd5e1;">Адрес WebSocket сервера:</label>
            <div class="ws-advanced-row">
              <input id="ws-url-input" class="pixel-input" style="font-size:12px;padding:6px 8px;" value="${defaultWsUrl}" placeholder="wss://your-ws-server.onrender.com" />
              <button type="button" class="pixel-btn" id="ws-connect-btn" style="padding:6px 10px;font-size:11px;">OK</button>
            </div>
          </div>
        </div>
      </div>

      <div class="hud-layer" id="hud-layer">
        <div class="hud-top-left">
          <div class="pixel-box hud-badge-row">
            <img src="/logo.webp" alt="Logo" class="hud-logo-mini" />
            <button type="button" class="online-pill" id="online-btn">Онлайн: 1</button>
            <span class="coin-pill" id="coin-pill">💎 0</span>
            <span id="mode-badge" style="font-size:10px;color:#94a3b8;">WS</span>
          </div>
          <div class="pixel-box queue-banner" id="queue-banner" style="display:none;"></div>
          <div class="pixel-box players-drawer" id="players-drawer"></div>
        </div>

        <div class="hud-top-right">
          <div class="pixel-box toolbar-row">
            <button type="button" class="pixel-btn primary" id="open-chat-btn">💬 Чат</button>
            <button type="button" class="pixel-btn" id="toggle-reactions-btn" title="Реакции и действия">😊</button>
            <button type="button" class="pixel-btn cyan" id="open-wardrobe-btn">🎨 Гардероб</button>
            <button type="button" class="pixel-btn" id="time-btn">🌓 Авто</button>
            <button type="button" class="pixel-btn" id="mute-btn">🔊</button>
            <button type="button" class="pixel-btn" id="help-btn">?</button>
          </div>

          <div class="pixel-box reactions-popover" id="reactions-popover">
            <button type="button" class="emote-btn" data-emote="wave">👋<span>1</span></button>
            <button type="button" class="emote-btn" data-emote="heart">❤️<span>2</span></button>
            <button type="button" class="emote-btn" data-emote="star">⭐<span>3</span></button>
            <button type="button" class="emote-btn" data-emote="laugh">😄<span>4</span></button>
            <button type="button" class="emote-btn" data-emote="sword">⚔️<span>5</span></button>
            <button type="button" class="emote-btn" id="dash-btn" title="Рывок (Q)">💨<span>Q</span></button>
            <button type="button" class="emote-btn" id="sit-btn" title="Присесть (C)">🪑<span>C</span></button>
          </div>

          <div class="pixel-box help-popover" id="help-popover">
            <div><kbd>WASD</kbd> / Джойстик — ходить • <kbd>Shift</kbd> — бег</div>
            <div><kbd>Space</kbd> — прыжок • <kbd>Q</kbd> — рывок • <kbd>C</kbd> — сесть</div>
            <div><kbd>F</kbd> / <kbd>ПКМ</kbd> — бросить снежок/звезду</div>
            <div><kbd>E</kbd> / <kbd>Клик</kbd> — режимы NPC и игроки</div>
            <div><kbd>1</kbd>-<kbd>5</kbd> — эмоции • <kbd>Enter</kbd> — чат • Колёсико — зум</div>
          </div>
        </div>

        <div class="toast-stack" id="toast-stack"></div>

        <div class="hud-bottom-left-cluster">
          <div class="ephemeral-chat" id="ephemeral-chat"></div>
          <div class="joystick-zone" id="joystick-zone" title="Перетаскивайте как джойстик в Minecraft PE">
            <div class="joystick-cross"></div>
            <div class="joystick-knob" id="joystick-knob"></div>
          </div>
        </div>

        <div class="hud-bottom-right">
          <div class="touch-actions">
            <button type="button" class="action-circle-btn" id="touch-dash" title="Рывок">💨</button>
            <button type="button" class="action-circle-btn" id="touch-sit" title="Присесть">🪑</button>
            <button type="button" class="action-circle-btn" id="touch-jump" title="Прыжок">⤴</button>
          </div>
          <div class="pixel-box minimap-wrap">
            <canvas id="minimap-canvas" width="136" height="136"></canvas>
            <div class="minimap-caption">Карта хаба • Поезд 🔴 • 💎</div>
          </div>
        </div>

        <div class="chat-modal-backdrop" id="chat-modal">
          <div class="chat-modal-header">
            <h2 class="pixel-title">ЧАТ ЛОББИ</h2>
            <button type="button" class="pixel-btn" id="close-chat-btn">✕ Закрыть (Esc)</button>
          </div>
          <div class="chat-modal-list" id="chat-modal-list"></div>
          <form class="chat-modal-form" id="chat-modal-form">
            <input
              id="chat-modal-input"
              class="chat-modal-input"
              type="text"
              maxlength="120"
              placeholder="Напишите сообщение..."
              autocomplete="off"
            />
            <button type="submit" class="pixel-btn primary" style="padding:10px 18px;">Отправить</button>
          </form>
        </div>

        <div class="pixel-box player-action-popover" id="player-action-popover">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;">
            <span id="player-popover-title" style="font-size:12px;font-weight:700;color:#fde047;"></span>
            <button type="button" class="pixel-btn" id="close-player-popover" style="padding:2px 6px;font-size:10px;">✕</button>
          </div>
          <div style="display:flex;gap:6px;flex-wrap:wrap;">
            <button type="button" class="pixel-btn primary" data-paction="highfive">🙌 Дать пять</button>
            <button type="button" class="pixel-btn" data-paction="wave">👋 Помахать</button>
            <button type="button" class="pixel-btn purple" data-paction="dance">💃 Танец</button>
            <button type="button" class="pixel-btn cyan" data-paction="snowball">❄️ Снежок</button>
          </div>
        </div>

        <div class="modal-backdrop" id="wardrobe-modal">
          <div class="pixel-box modal-card">
            <div class="modal-header">
              <h2 class="pixel-title">ГАРДЕРОБ ГЕРОЯ</h2>
              <button type="button" class="pixel-btn" id="close-wardrobe-btn">✕</button>
            </div>
            <div>
              <div class="section-label">Скин в стиле Soul Knight (12 классов):</div>
              <div class="chip-grid" id="skin-chips"></div>
            </div>
            <div>
              <div class="section-label">Эффект следа при беге:</div>
              <div class="chip-grid" id="trail-chips"></div>
            </div>
            <div>
              <div class="section-label">Статус над ником:</div>
              <div class="chip-grid" id="badge-chips"></div>
            </div>
          </div>
        </div>

        <div class="modal-backdrop" id="mode-modal">
          <div class="pixel-box modal-card">
            <div class="modal-header">
              <h2 class="pixel-title" id="mode-modal-title">РЕЖИМ СЕРВЕРА</h2>
              <button type="button" class="pixel-btn" id="close-mode-btn">✕</button>
            </div>
            <div id="mode-card-content"></div>
          </div>
        </div>
      </div>
    `;

    this.loginOverlay = this.root.querySelector('#login-overlay')!;
    this.previewCanvas = this.root.querySelector('#skin-preview')!;
    this.skinLabelEl = this.root.querySelector('#skin-label')!;
    this.nickInput = this.root.querySelector('#nick-input')!;
    this.joinBtn = this.root.querySelector('#join-btn')!;
    this.localBtn = this.root.querySelector('#local-join-btn')!;
    this.errorEl = this.root.querySelector('#login-error')!;
    this.statusDot = this.root.querySelector('#ws-dot')!;
    this.statusText = this.root.querySelector('#ws-status-text')!;
    this.wsUrlInput = this.root.querySelector('#ws-url-input')!;

    this.hudLayer = this.root.querySelector('#hud-layer')!;
    this.onlineBtn = this.root.querySelector('#online-btn')!;
    this.coinPill = this.root.querySelector('#coin-pill')!;
    this.queueBanner = this.root.querySelector('#queue-banner')!;
    this.playersDrawer = this.root.querySelector('#players-drawer')!;
    this.modeBadge = this.root.querySelector('#mode-badge')!;
    this.ephemeralChat = this.root.querySelector('#ephemeral-chat')!;
    this.chatModal = this.root.querySelector('#chat-modal')!;
    this.chatModalList = this.root.querySelector('#chat-modal-list')!;
    this.chatModalInput = this.root.querySelector('#chat-modal-input')!;
    this.toastStack = this.root.querySelector('#toast-stack')!;
    this.minimapCanvas = this.root.querySelector('#minimap-canvas')!;

    this.timeBtn = this.root.querySelector('#time-btn')!;
    this.muteBtn = this.root.querySelector('#mute-btn')!;
    this.helpPopover = this.root.querySelector('#help-popover')!;
    this.reactionsPopover = this.root.querySelector('#reactions-popover')!;

    this.joystickZone = this.root.querySelector('#joystick-zone')!;
    this.joystickKnob = this.root.querySelector('#joystick-knob')!;

    this.wardrobeModal = this.root.querySelector('#wardrobe-modal')!;
    this.skinChipsEl = this.root.querySelector('#skin-chips')!;
    this.trailChipsEl = this.root.querySelector('#trail-chips')!;
    this.badgeChipsEl = this.root.querySelector('#badge-chips')!;

    this.modeModal = this.root.querySelector('#mode-modal')!;
    this.modeCardContent = this.root.querySelector('#mode-card-content')!;

    this.playerPopover = this.root.querySelector('#player-action-popover')!;
    this.playerPopoverTitle = this.root.querySelector('#player-popover-title')!;

    this.updateSkinLabel();
    this.buildWardrobeChips();
    this.bindEvents();
  }

  private bindEvents(): void {
    this.root.querySelector('#reroll-skin-btn')!.addEventListener('click', () => {
      let next = getRandomSkinId();
      if (next === this.selectedSkin) next = getRandomSkinId();
      this.selectedSkin = next;
      this.updateSkinLabel();
    });

    this.root.querySelector('#login-form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      this.setJoinPending(true);
      this.handlers.onAttemptJoin(this.nickInput.value, this.selectedSkin, false);
    });

    this.localBtn.addEventListener('click', () => {
      this.setJoinPending(true);
      this.handlers.onAttemptJoin(this.nickInput.value, this.selectedSkin, true);
    });

    const advEl = this.root.querySelector('#ws-advanced') as HTMLElement;
    this.root.querySelector('#toggle-ws-cfg')!.addEventListener('click', () => {
      advEl.style.display = advEl.style.display === 'none' ? 'flex' : 'none';
    });

    this.root.querySelector('#ws-connect-btn')!.addEventListener('click', () => {
      this.handlers.onReconnectWs(this.wsUrlInput.value);
    });

    this.onlineBtn.addEventListener('click', () => {
      this.playersDrawer.classList.toggle('open');
    });

    this.root.querySelector('#open-chat-btn')!.addEventListener('click', () => {
      this.openChatModal();
    });

    this.root.querySelector('#close-chat-btn')!.addEventListener('click', () => {
      this.closeChatModal();
    });

    this.root.querySelector('#chat-modal-form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      const val = this.chatModalInput.value.trim();
      if (val) {
        this.handlers.onSendChat(val);
        this.chatModalInput.value = '';
      }
      this.chatModalInput.focus();
    });

    this.root.querySelector('#toggle-reactions-btn')!.addEventListener('click', () => {
      this.reactionsPopover.classList.toggle('open');
    });

    this.root.querySelector('#open-wardrobe-btn')!.addEventListener('click', () => {
      this.buildWardrobeChips();
      this.wardrobeModal.classList.add('open');
    });

    this.root.querySelector('#close-wardrobe-btn')!.addEventListener('click', () => {
      this.wardrobeModal.classList.remove('open');
    });

    this.wardrobeModal.addEventListener('click', (e) => {
      if (e.target === this.wardrobeModal) this.wardrobeModal.classList.remove('open');
    });

    this.root.querySelector('#close-mode-btn')!.addEventListener('click', () => {
      this.modeModal.classList.remove('open');
    });

    this.modeModal.addEventListener('click', (e) => {
      if (e.target === this.modeModal) this.modeModal.classList.remove('open');
    });

    this.timeBtn.addEventListener('click', () => {
      const next = this.handlers.onToggleTimeOfDay();
      this.timeBtn.textContent = TIME_LABELS[next];
    });

    this.muteBtn.addEventListener('click', () => {
      const muted = this.handlers.onToggleMute();
      this.muteBtn.textContent = muted ? '🔇' : '🔊';
    });

    this.root.querySelector('#help-btn')!.addEventListener('click', () => {
      this.helpPopover.classList.toggle('open');
    });

    this.root.querySelectorAll<HTMLButtonElement>('.emote-btn[data-emote]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const emote = btn.dataset.emote as EmoteId;
        this.handlers.onTriggerEmote(emote);
        this.reactionsPopover.classList.remove('open');
      });
    });

    this.root.querySelector('#dash-btn')!.addEventListener('click', () => {
      this.handlers.onTriggerDash();
      this.reactionsPopover.classList.remove('open');
    });
    this.root.querySelector('#sit-btn')!.addEventListener('click', () => {
      this.handlers.onToggleSit();
      this.reactionsPopover.classList.remove('open');
    });

    this.root.querySelector('#close-player-popover')!.addEventListener('click', () => {
      this.closePlayerMenu();
    });

    this.playerPopover.querySelectorAll<HTMLButtonElement>('[data-paction]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!this.selectedRemotePlayer) return;
        const action = btn.dataset.paction as InteractionAction | 'snowball';
        this.handlers.onPlayerAction(this.selectedRemotePlayer.id, this.selectedRemotePlayer.nickname, action);
        this.closePlayerMenu();
      });
    });

    // Continuous Bedrock/Pocket Edition style virtual joystick
    const maxRadius = 38;
    const updateStick = (clientX: number, clientY: number) => {
      const rect = this.joystickZone.getBoundingClientRect();
      const cx = rect.left + rect.width * 0.5;
      const cy = rect.top + rect.height * 0.5;
      let dx = clientX - cx;
      let dy = clientY - cy;
      const dist = Math.hypot(dx, dy);
      if (dist > maxRadius) {
        dx = (dx / dist) * maxRadius;
        dy = (dy / dist) * maxRadius;
      }
      this.joystickKnob.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px)`;
      const normDist = Math.min(1, dist / maxRadius);
      const running = normDist >= 0.78;
      this.joystickKnob.classList.toggle('running', running);
      if (normDist < 0.14) {
        this.handlers.onVirtualMove(0, 0, false);
      } else {
        this.handlers.onVirtualMove(dx / maxRadius, dy / maxRadius, running);
      }
    };

    const resetStick = () => {
      this.activeJoystickPointerId = null;
      this.joystickKnob.style.transform = 'translate(0px, 0px)';
      this.joystickKnob.classList.remove('running');
      this.handlers.onVirtualMove(0, 0, false);
    };

    this.joystickZone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.activeJoystickPointerId = e.pointerId;
      this.joystickZone.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointermove', (e) => {
      if (this.activeJoystickPointerId !== e.pointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    this.joystickZone.addEventListener('pointerup', (e) => {
      if (this.activeJoystickPointerId !== e.pointerId) return;
      resetStick();
    });

    this.joystickZone.addEventListener('pointercancel', (e) => {
      if (this.activeJoystickPointerId !== e.pointerId) return;
      resetStick();
    });

    this.root.querySelector('#touch-jump')!.addEventListener('click', () => {
      this.handlers.onVirtualJump();
    });
    this.root.querySelector('#touch-dash')!.addEventListener('click', () => {
      this.handlers.onTriggerDash();
    });
    this.root.querySelector('#touch-sit')!.addEventListener('click', () => {
      this.handlers.onToggleSit();
    });
  }

  private buildWardrobeChips(): void {
    this.skinChipsEl.innerHTML = '';
    for (const id of SKIN_IDS) {
      const meta = SOUL_SKINS[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `choice-chip${this.selectedSkin === id ? ' active' : ''}`;
      btn.textContent = meta.label;
      btn.addEventListener('click', () => {
        this.selectedSkin = id;
        this.updateSkinLabel();
        this.handlers.onUpdateProfile(
          this.selectedSkin,
          this.currentTrail,
          this.currentBadge,
          this.currentQueuedMode
        );
        this.buildWardrobeChips();
      });
      this.skinChipsEl.appendChild(btn);
    }

    this.trailChipsEl.innerHTML = '';
    for (const tr of TRAILS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `choice-chip${this.currentTrail === tr.id ? ' active' : ''}`;
      btn.textContent = tr.label;
      btn.addEventListener('click', () => {
        this.currentTrail = tr.id;
        this.handlers.onUpdateProfile(
          this.selectedSkin,
          this.currentTrail,
          this.currentBadge,
          this.currentQueuedMode
        );
        this.buildWardrobeChips();
      });
      this.trailChipsEl.appendChild(btn);
    }

    this.badgeChipsEl.innerHTML = '';
    for (const bg of BADGES) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `choice-chip${this.currentBadge === bg ? ' active' : ''}`;
      btn.textContent = bg || 'Без статуса';
      btn.addEventListener('click', () => {
        this.currentBadge = bg;
        this.handlers.onUpdateProfile(
          this.selectedSkin,
          this.currentTrail,
          this.currentBadge,
          this.currentQueuedMode
        );
        this.buildWardrobeChips();
      });
      this.badgeChipsEl.appendChild(btn);
    }
  }

  openModeCard(modeId: GameModeId, players: Map<string, PlayerState>): void {
    const mode = SERVER_MODES[modeId];
    let queuedCount = 0;
    for (const p of players.values()) {
      if (p.queuedMode === modeId) queuedCount++;
    }
    const isQueued = this.currentQueuedMode === modeId;
    (this.modeModal.querySelector('#mode-modal-title') as HTMLElement).textContent = `${mode.icon} ${mode.name}`;

    this.modeCardContent.innerHTML = `
      <div style="display:flex;flex-direction:column;gap:10px;">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="color:${mode.accent};font-weight:700;font-size:13px;">${mode.subtitle}</span>
          <span style="font-size:11px;padding:3px 8px;background:#1e293b;border:1px solid #475569;">${mode.tag}</span>
        </div>
        <p style="font-size:12px;line-height:1.55;color:#cbd5e1;">${mode.description}</p>
        <div style="font-size:12px;color:#38bdf8;">В очереди из хаба сейчас: <b>${queuedCount}</b> игрок(ов)</div>
        <button type="button" class="pixel-btn ${isQueued ? '' : 'primary'}" id="toggle-queue-btn">
          ${isQueued ? 'Выйти из очереди' : `Встать в очередь (${mode.name})`}
        </button>
      </div>
    `;

    this.modeCardContent.querySelector('#toggle-queue-btn')!.addEventListener('click', () => {
      this.currentQueuedMode = isQueued ? null : modeId;
      this.handlers.onUpdateProfile(
        this.selectedSkin,
        this.currentTrail,
        this.currentBadge,
        this.currentQueuedMode
      );
      this.updateQueueBanner();
      this.modeModal.classList.remove('open');
      this.showToast(
        this.currentQueuedMode
          ? `Вы встали в очередь режима ${mode.icon} ${mode.name}!`
          : 'Вы вышли из очереди режима'
      );
    });

    this.modeModal.classList.add('open');
  }

  private updateQueueBanner(): void {
    if (!this.currentQueuedMode) {
      this.queueBanner.style.display = 'none';
      return;
    }
    const mode = SERVER_MODES[this.currentQueuedMode];
    this.queueBanner.style.display = 'flex';
    this.queueBanner.style.borderLeftColor = mode.accent;
    this.queueBanner.innerHTML = `
      <span>В очереди: <b>${mode.icon} ${mode.name}</b></span>
      <button type="button" class="pixel-btn" id="leave-queue-inline" style="padding:2px 6px;font-size:10px;">Выйти</button>
    `;
    this.queueBanner.querySelector('#leave-queue-inline')!.addEventListener('click', () => {
      this.currentQueuedMode = null;
      this.handlers.onUpdateProfile(
        this.selectedSkin,
        this.currentTrail,
        this.currentBadge,
        null
      );
      this.updateQueueBanner();
    });
  }

  openPlayerMenu(targetId: string, targetNick: string): void {
    this.selectedRemotePlayer = { id: targetId, nickname: targetNick };
    this.playerPopoverTitle.textContent = `Игрок: ${targetNick}`;
    this.playerPopover.classList.add('open');
  }

  closePlayerMenu(): void {
    this.selectedRemotePlayer = null;
    this.playerPopover.classList.remove('open');
  }

  openChatModal(): void {
    this.chatModal.classList.add('open');
    this.renderFullChatList();
    this.chatModalInput.focus();
  }

  closeChatModal(): void {
    this.chatModal.classList.remove('open');
    this.chatModalInput.blur();
  }

  private renderFullChatList(): void {
    // Newest messages first in DOM + flex-direction: column-reverse puts newest at bottom, older scrolling upward
    this.chatModalList.innerHTML = '';
    for (let i = this.chatHistory.length - 1; i >= 0; i--) {
      const m = this.chatHistory[i];
      const div = document.createElement('div');
      div.className = `chat-full-line${m.system ? ' system' : ''}`;
      const timeStr = new Date(m.timestamp).toLocaleTimeString('ru-RU', {
        hour: '2-digit',
        minute: '2-digit',
      });
      if (m.system) {
        div.innerHTML = `<span class="chat-full-time">${timeStr}</span>${escapeHtml(m.text)}`;
      } else {
        div.innerHTML = `<span class="chat-full-time">${timeStr}</span><span class="chat-nick">${escapeHtml(m.nickname)}:</span> ${escapeHtml(m.text)}`;
      }
      this.chatModalList.appendChild(div);
    }
  }

  getMinimapContext(): CanvasRenderingContext2D | null {
    return this.minimapCanvas?.getContext('2d') ?? null;
  }

  private updateSkinLabel(): void {
    const meta = SOUL_SKINS[this.selectedSkin];
    this.skinLabelEl.textContent = `Скин: ${meta.label}`;
    this.skinLabelEl.style.color = meta.accent;
  }

  tickLoginPreview(): void {
    if (this.loginOverlay.style.display === 'none') return;
    this.skinTick++;
    this.sprites.drawPreview(this.previewCanvas, this.selectedSkin, this.skinTick);
  }

  setConnectionStatus(status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string): void {
    this.statusDot.className = `status-dot ${status}`;
    if (status === 'connected') {
      this.statusText.textContent = `WS подключен (${detail ?? 'ok'})`;
    } else if (status === 'connecting') {
      this.statusText.textContent = `Подключение к ${detail ?? 'WS'}...`;
    } else {
      this.statusText.textContent = detail ?? 'Ожидание WS-сервера (:3001)...';
    }
  }

  setJoinPending(pending: boolean): void {
    this.joinBtn.disabled = pending;
    this.localBtn.disabled = pending;
    if (pending) {
      this.errorEl.textContent = '';
    }
  }

  showJoinError(message: string): void {
    this.setJoinPending(false);
    this.errorEl.textContent = message;
    this.nickInput.focus();
  }

  enterLobby(mode: ConnectionMode, self: PlayerState): void {
    this.setJoinPending(false);
    this.selectedSkin = self.skinId;
    this.currentTrail = self.trail;
    this.currentBadge = self.statusBadge;
    this.currentQueuedMode = self.queuedMode;
    this.loginOverlay.style.display = 'none';
    this.hudLayer.classList.add('active');
    this.modeBadge.textContent = mode === 'ws' ? 'WS LIVE' : 'LOCAL TABS';
    this.updateCoins(self.coins);
  }

  updateCoins(coins: number): void {
    this.coinPill.textContent = `💎 ${coins}`;
  }

  isChatFocused(): boolean {
    return (
      this.chatModal.classList.contains('open') ||
      document.activeElement === this.chatModalInput ||
      document.activeElement === this.nickInput
    );
  }

  hasOpenModal(): boolean {
    return (
      this.wardrobeModal.classList.contains('open') ||
      this.modeModal.classList.contains('open') ||
      this.chatModal.classList.contains('open')
    );
  }

  closeModals(): void {
    this.wardrobeModal.classList.remove('open');
    this.modeModal.classList.remove('open');
    this.closeChatModal();
    this.closePlayerMenu();
    this.helpPopover.classList.remove('open');
    this.reactionsPopover.classList.remove('open');
  }

  focusChat(): void {
    this.openChatModal();
  }

  updatePlayersList(players: Map<string, PlayerState>, selfId: string | null): void {
    this.onlineBtn.textContent = `Онлайн: ${players.size}`;
    const sorted = Array.from(players.values()).sort((a, b) => b.coins - a.coins);
    const rows: string[] = [];
    for (const p of sorted) {
      const meta = SOUL_SKINS[p.skinId] ?? SOUL_SKINS.knight;
      const selfTag = p.id === selfId ? ' <span style="color:#fde047;">(вы)</span>' : '';
      const modeTag = p.queuedMode ? ` ${SERVER_MODES[p.queuedMode].icon}` : '';
      rows.push(
        `<div class="player-row">
          <span><span style="color:${meta.accent};">■</span> ${escapeHtml(p.nickname)}${selfTag}${modeTag}</span>
          <span style="color:#22d3ee;font-size:11px;font-weight:700;">💎 ${p.coins}</span>
        </div>`
      );
    }
    this.playersDrawer.innerHTML = rows.join('');
  }

  addChatMessage(msg: ChatMessage): void {
    this.chatHistory.push(msg);
    if (this.chatHistory.length > 100) {
      this.chatHistory.shift();
    }

    if (this.chatModal.classList.contains('open')) {
      this.renderFullChatList();
    }

    // Ephemeral toast line above joystick (fades out after 6s)
    const line = document.createElement('div');
    line.className = `ephemeral-line${msg.system ? ' system' : ''}`;
    if (msg.system) {
      line.textContent = msg.text;
    } else {
      line.innerHTML = `<span class="chat-nick">${escapeHtml(msg.nickname)}:</span> ${escapeHtml(msg.text)}`;
    }
    this.ephemeralChat.appendChild(line);
    while (this.ephemeralChat.children.length > 4) {
      this.ephemeralChat.removeChild(this.ephemeralChat.firstChild!);
    }

    window.setTimeout(() => {
      line.classList.add('fading');
      window.setTimeout(() => line.remove(), 420);
    }, 5600);
  }

  showToast(text: string): void {
    const el = document.createElement('div');
    el.className = 'toast-item';
    el.textContent = text;
    this.toastStack.appendChild(el);
    window.setTimeout(() => {
      el.remove();
    }, 2800);
  }
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}
