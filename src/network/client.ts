import type {
  AnimState,
  ChatMessage,
  CoinItem,
  ConnectionMode,
  EmoteId,
  Facing,
  GameModeId,
  InteractionAction,
  InteractionEvent,
  PlayerState,
  ServerMessage,
  SkinId,
  StatusBadge,
  TrailId,
} from '../types';

export interface NetworkCallbacks {
  onConnectionChange: (status: 'connecting' | 'connected' | 'disconnected' | 'error', detail?: string) => void;
  onJoinSuccess: (self: PlayerState, players: PlayerState[], coins: CoinItem[], mode: ConnectionMode) => void;
  onJoinError: (message: string, code: string) => void;
  onPlayerJoined: (player: PlayerState) => void;
  onPlayerMoved: (id: string, x: number, y: number, z: number, facing: Facing, anim: AnimState) => void;
  onPlayerUpdated: (
    id: string,
    skinId: SkinId,
    trail: TrailId,
    statusBadge: StatusBadge,
    queuedMode: GameModeId | null,
    coins: number
  ) => void;
  onPlayerLeft: (id: string) => void;
  onChat: (msg: ChatMessage) => void;
  onEmote: (id: string, emote: EmoteId) => void;
  onInteraction: (ev: InteractionEvent) => void;
  onCoinCollected: (coinId: string, playerId: string, nickname: string, newCoins: number) => void;
  onCoinSpawned: (coin: CoinItem) => void;
  onOrbThrown: (
    ownerId: string,
    ownerNick: string,
    x: number,
    y: number,
    vx: number,
    vy: number,
    kind: 'snowball' | 'star'
  ) => void;
  onOrbHit: (fromNick: string, targetId: string, targetNick: string) => void;
}

const NICKNAME_RE = /^[a-zA-Z0-9а-яА-ЯёЁ_\- ]+$/;

const LOCAL_COIN_SPOTS = [
  { x: 11.5, y: 15.5, color: '#22d3ee' },
  { x: 21.5, y: 15.5, color: '#facc15' },
  { x: 16.5, y: 11.5, color: '#c084fc' },
  { x: 12.5, y: 20.5, color: '#4ade80' },
  { x: 21.5, y: 20.5, color: '#22d3ee' },
  { x: 8.5, y: 12.5, color: '#facc15' },
  { x: 24.5, y: 12.5, color: '#c084fc' },
  { x: 16.5, y: 29.0, color: '#4ade80' },
];

export function getDefaultWsUrl(): string {
  const envUrl = import.meta.env.VITE_WS_URL as string | undefined;
  if (envUrl && envUrl.trim().length > 0) {
    return envUrl.trim();
  }
  const host = window.location.hostname || 'localhost';
  if (window.location.protocol === 'http:' || host === 'localhost' || host === '127.0.0.1') {
    return `ws://${host}:3001`;
  }
  return '';
}

export function validateNicknameLocal(raw: string): { ok: boolean; nickname?: string; message?: string } {
  const trimmed = raw.trim().replace(/\s+/g, ' ');
  if (trimmed.length < 2 || trimmed.length > 16) {
    return { ok: false, message: 'Никнейм должен быть от 2 до 16 символов.' };
  }
  if (!NICKNAME_RE.test(trimmed)) {
    return { ok: false, message: 'Только буквы (EN/RU), цифры, пробел, "_" и "-".' };
  }
  return { ok: true, nickname: trimmed };
}

export class LobbyNetworkClient {
  private callbacks: NetworkCallbacks;
  private ws: WebSocket | null = null;
  private channel: BroadcastChannel | null = null;
  private mode: ConnectionMode = 'ws';
  private wsUrl: string = '';
  private serverOffsetMs = 0;
  private lastMoveSentAt = 0;
  private localSelf: PlayerState | null = null;
  private localPlayers = new Map<string, PlayerState>();
  private localCoins = new Map<string, CoinItem>();
  private pendingNickCheckResolve: ((ok: boolean) => void) | null = null;
  private retryTimer: number | null = null;
  private autoReconnectEnabled = false;

  constructor(callbacks: NetworkCallbacks) {
    this.callbacks = callbacks;
    this.wsUrl = getDefaultWsUrl();
  }

  startAutoConnect(): void {
    this.autoReconnectEnabled = true;
    void this.tryAutoConnect();
  }

  stopAutoConnect(): void {
    this.autoReconnectEnabled = false;
    if (this.retryTimer !== null) {
      window.clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  private async tryAutoConnect(): Promise<void> {
    if (!this.autoReconnectEnabled || !this.wsUrl) return;
    if (this.ws && this.ws.readyState === WebSocket.OPEN) return;
    const ok = await this.connectWs();
    if (!ok && this.autoReconnectEnabled) {
      this.retryTimer = window.setTimeout(() => {
        void this.tryAutoConnect();
      }, 2500);
    }
  }

  getWsUrl(): string {
    return this.wsUrl;
  }

  getMode(): ConnectionMode {
    return this.mode;
  }

  getWorldTime(): number {
    return Date.now() + this.serverOffsetMs;
  }

  connectWs(urlOverride?: string): Promise<boolean> {
    if (urlOverride !== undefined) {
      this.wsUrl = urlOverride.trim();
    }
    if (!this.wsUrl) {
      this.callbacks.onConnectionChange('disconnected', 'Сервер WS не указан (доступен локальный режим вкладок)');
      return Promise.resolve(false);
    }

    this.closeWsOnly();
    this.mode = 'ws';
    this.callbacks.onConnectionChange('connecting', this.wsUrl);

    return new Promise((resolve) => {
      let settled = false;
      let socket: WebSocket;
      try {
        socket = new WebSocket(this.wsUrl);
      } catch {
        this.callbacks.onConnectionChange('error', 'Некорректный адрес WebSocket');
        resolve(false);
        return;
      }

      const timeout = window.setTimeout(() => {
        if (!settled) {
          settled = true;
          try {
            socket.close();
          } catch {
            // ignore
          }
          this.callbacks.onConnectionChange('error', 'Таймаут подключения к WebSocket-серверу');
          resolve(false);
        }
      }, 4500);

      socket.addEventListener('open', () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        this.ws = socket;
        this.stopAutoConnect();
        this.callbacks.onConnectionChange('connected', this.wsUrl);
        resolve(true);
      });

      socket.addEventListener('message', (ev) => {
        try {
          const msg = JSON.parse(String(ev.data)) as ServerMessage;
          this.handleServerMessage(msg);
        } catch {
          // ignore
        }
      });

      socket.addEventListener('close', () => {
        window.clearTimeout(timeout);
        if (!settled) {
          settled = true;
          this.callbacks.onConnectionChange('error', 'Сервер недоступен');
          resolve(false);
        } else if (this.ws === socket) {
          this.ws = null;
          this.callbacks.onConnectionChange('disconnected', 'Соединение потеряно');
        }
      });

      socket.addEventListener('error', () => {
        window.clearTimeout(timeout);
        if (!settled) {
          settled = true;
          this.callbacks.onConnectionChange('error', 'Не удалось подключиться к WS');
          resolve(false);
        }
      });
    });
  }

  private handleServerMessage(msg: ServerMessage): void {
    switch (msg.type) {
      case 'welcome': {
        this.serverOffsetMs = msg.serverTime - Date.now();
        this.localSelf = msg.self;
        this.callbacks.onJoinSuccess(msg.self, msg.players, msg.coins ?? [], 'ws');
        break;
      }
      case 'join_error': {
        this.callbacks.onJoinError(msg.message, msg.code);
        break;
      }
      case 'player_joined': {
        this.callbacks.onPlayerJoined(msg.player);
        break;
      }
      case 'player_moved': {
        this.callbacks.onPlayerMoved(msg.id, msg.x, msg.y, msg.z, msg.facing, msg.anim);
        break;
      }
      case 'player_updated': {
        this.callbacks.onPlayerUpdated(
          msg.id,
          msg.skinId,
          msg.trail,
          msg.statusBadge,
          msg.queuedMode,
          msg.coins
        );
        break;
      }
      case 'player_left': {
        this.callbacks.onPlayerLeft(msg.id);
        break;
      }
      case 'chat': {
        this.callbacks.onChat({
          id: msg.id,
          nickname: msg.nickname,
          text: msg.text,
          timestamp: msg.timestamp,
        });
        break;
      }
      case 'emote': {
        this.callbacks.onEmote(msg.id, msg.emote);
        break;
      }
      case 'interaction': {
        this.callbacks.onInteraction({
          fromId: msg.fromId,
          fromNick: msg.fromNick,
          targetId: msg.targetId,
          targetNick: msg.targetNick,
          action: msg.action,
        });
        break;
      }
      case 'coin_collected': {
        this.callbacks.onCoinCollected(msg.coinId, msg.playerId, msg.nickname, msg.newCoins);
        break;
      }
      case 'coin_spawned': {
        this.callbacks.onCoinSpawned(msg.coin);
        break;
      }
      case 'orb_thrown': {
        this.callbacks.onOrbThrown(
          msg.ownerId,
          msg.ownerNick,
          msg.x,
          msg.y,
          msg.vx,
          msg.vy,
          msg.kind
        );
        break;
      }
      case 'orb_hit': {
        this.callbacks.onOrbHit(msg.fromNick, msg.targetId, msg.targetNick);
        break;
      }
      case 'pong': {
        this.serverOffsetMs = msg.serverTime - Date.now();
        break;
      }
    }
  }

  async join(nickname: string, skinId: SkinId, forceLocalMode = false): Promise<void> {
    const check = validateNicknameLocal(nickname);
    if (!check.ok || !check.nickname) {
      this.callbacks.onJoinError(check.message ?? 'Некорректный никнейм', 'INVALID_NICKNAME');
      return;
    }

    if (!forceLocalMode) {
      if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
        const connected = await this.connectWs();
        if (!connected) {
          this.callbacks.onJoinError(
            'Нет связи с WebSocket-сервером. Проверьте адрес или выберите «Локальный тест (вкладки)».',
            'WS_UNAVAILABLE'
          );
          return;
        }
      }
      this.mode = 'ws';
      this.ws?.send(
        JSON.stringify({
          type: 'join',
          nickname: check.nickname,
          skinId,
        })
      );
      return;
    }

    await this.joinLocalChannel(check.nickname, skinId);
  }

  private createDefaultLocalCoins(): CoinItem[] {
    this.localCoins.clear();
    const list: CoinItem[] = [];
    LOCAL_COIN_SPOTS.forEach((spot, i) => {
      const item: CoinItem = { id: `lc-${i}`, x: spot.x, y: spot.y, color: spot.color };
      this.localCoins.set(item.id, item);
      list.push(item);
    });
    return list;
  }

  private async joinLocalChannel(nickname: string, skinId: SkinId): Promise<void> {
    this.closeAll();
    this.mode = 'local';
    this.serverOffsetMs = 0;

    const initialCoins = this.createDefaultLocalCoins();

    if (typeof BroadcastChannel === 'undefined') {
      const self: PlayerState = {
        id: 'local-1',
        nickname,
        skinId,
        trail: 'none',
        statusBadge: '',
        queuedMode: null,
        coins: 0,
        x: 16.5,
        y: 20.5,
        z: 0,
        facing: 'right',
        anim: 'standing',
        emote: null,
        emoteUntil: 0,
      };
      this.localSelf = self;
      this.callbacks.onConnectionChange('connected', 'Локальный режим');
      this.callbacks.onJoinSuccess(self, [self], initialCoins, 'local');
      return;
    }

    const ch = new BroadcastChannel('mirtil-hub-local');
    this.channel = ch;
    const myId = Math.random().toString(36).slice(2, 10);
    const normNick = nickname.toLowerCase();
    let collision = false;

    ch.onmessage = (ev) => {
      const data = ev.data;
      if (!data || typeof data.type !== 'string') return;

      if (data.type === 'who_is_there' && this.localSelf) {
        ch.postMessage({ type: 'here_i_am', player: this.localSelf });
        return;
      }

      if (data.type === 'nick_probe' && this.localSelf) {
        if (this.localSelf.nickname.toLowerCase() === data.normNick) {
          ch.postMessage({ type: 'nick_taken', probeId: data.probeId });
        }
        return;
      }

      if (data.type === 'nick_taken' && this.pendingNickCheckResolve) {
        collision = true;
        this.pendingNickCheckResolve(false);
        this.pendingNickCheckResolve = null;
        return;
      }

      if (data.type === 'here_i_am' && data.player && data.player.id !== myId) {
        const p = data.player as PlayerState;
        if (!this.localPlayers.has(p.id)) {
          this.localPlayers.set(p.id, p);
          this.callbacks.onPlayerJoined(p);
        }
        return;
      }

      if (data.senderId === myId) return;

      if (data.type === 'player_joined') {
        this.localPlayers.set(data.player.id, data.player);
        this.callbacks.onPlayerJoined(data.player);
      } else if (data.type === 'player_moved') {
        this.callbacks.onPlayerMoved(data.id, data.x, data.y, data.z, data.facing, data.anim);
      } else if (data.type === 'player_updated') {
        this.callbacks.onPlayerUpdated(
          data.id,
          data.skinId,
          data.trail,
          data.statusBadge,
          data.queuedMode,
          data.coins
        );
      } else if (data.type === 'player_left') {
        this.localPlayers.delete(data.id);
        this.callbacks.onPlayerLeft(data.id);
      } else if (data.type === 'chat') {
        this.callbacks.onChat(data.msg);
      } else if (data.type === 'emote') {
        this.callbacks.onEmote(data.id, data.emote);
      } else if (data.type === 'interaction') {
        this.callbacks.onInteraction(data.ev);
      } else if (data.type === 'coin_collected') {
        this.localCoins.delete(data.coinId);
        this.callbacks.onCoinCollected(data.coinId, data.playerId, data.nickname, data.newCoins);
      } else if (data.type === 'coin_spawned') {
        this.localCoins.set(data.coin.id, data.coin);
        this.callbacks.onCoinSpawned(data.coin);
      } else if (data.type === 'orb_thrown') {
        this.callbacks.onOrbThrown(
          data.ownerId,
          data.ownerNick,
          data.x,
          data.y,
          data.vx,
          data.vy,
          data.kind
        );
      } else if (data.type === 'orb_hit') {
        this.callbacks.onOrbHit(data.fromNick, data.targetId, data.targetNick);
      }
    };

    const probeId = Math.random().toString(36).slice(2, 8);
    const isFree = await new Promise<boolean>((resolve) => {
      this.pendingNickCheckResolve = resolve;
      ch.postMessage({ type: 'nick_probe', normNick, probeId });
      window.setTimeout(() => {
        if (this.pendingNickCheckResolve) {
          this.pendingNickCheckResolve = null;
          resolve(!collision);
        }
      }, 220);
    });

    if (!isFree) {
      ch.close();
      this.channel = null;
      this.callbacks.onJoinError('Этот никнейм уже занят в другой вкладке!', 'NICKNAME_TAKEN');
      return;
    }

    const angle = Math.random() * Math.PI * 2;
    const self: PlayerState = {
      id: myId,
      nickname,
      skinId,
      trail: 'none',
      statusBadge: '',
      queuedMode: null,
      coins: 0,
      x: 16.5 + Math.cos(angle) * 0.9,
      y: 20.5 + Math.sin(angle) * 0.9,
      z: 0,
      facing: 'right',
      anim: 'standing',
      emote: null,
      emoteUntil: 0,
    };
    this.localSelf = self;
    this.localPlayers.set(myId, self);

    window.addEventListener('beforeunload', () => {
      ch.postMessage({ type: 'player_left', senderId: myId, id: myId });
    });

    this.callbacks.onConnectionChange('connected', 'Локальный режим (вкладки)');
    this.callbacks.onJoinSuccess(self, [self], initialCoins, 'local');
    ch.postMessage({ type: 'player_joined', senderId: myId, player: self });
    ch.postMessage({ type: 'who_is_there', senderId: myId });
  }

  sendMove(x: number, y: number, z: number, facing: Facing, anim: AnimState, force = false): void {
    const now = performance.now();
    if (!force && now - this.lastMoveSentAt < 48) return;
    this.lastMoveSentAt = now;

    if (this.localSelf) {
      this.localSelf.x = x;
      this.localSelf.y = y;
      this.localSelf.z = z;
      this.localSelf.facing = facing;
      this.localSelf.anim = anim;
    }

    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'move', x, y, z, facing, anim }));
      }
    } else if (this.channel && this.localSelf) {
      this.channel.postMessage({
        type: 'player_moved',
        senderId: this.localSelf.id,
        id: this.localSelf.id,
        x,
        y,
        z,
        facing,
        anim,
      });
    }
  }

  sendProfileUpdate(
    skinId: SkinId,
    trail: TrailId,
    statusBadge: StatusBadge,
    queuedMode: GameModeId | null
  ): void {
    if (this.localSelf) {
      this.localSelf.skinId = skinId;
      this.localSelf.trail = trail;
      this.localSelf.statusBadge = statusBadge;
      this.localSelf.queuedMode = queuedMode;
    }

    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(
          JSON.stringify({ type: 'profile_update', skinId, trail, statusBadge, queuedMode })
        );
      }
    } else if (this.channel && this.localSelf) {
      this.callbacks.onPlayerUpdated(
        this.localSelf.id,
        skinId,
        trail,
        statusBadge,
        queuedMode,
        this.localSelf.coins
      );
      this.channel.postMessage({
        type: 'player_updated',
        senderId: this.localSelf.id,
        id: this.localSelf.id,
        skinId,
        trail,
        statusBadge,
        queuedMode,
        coins: this.localSelf.coins,
      });
    }
  }

  sendCollectCoin(coinId: string): void {
    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'collect_coin', coinId }));
      }
    } else if (this.localSelf && this.localCoins.has(coinId)) {
      this.localCoins.delete(coinId);
      this.localSelf.coins += 1;
      const newCoins = this.localSelf.coins;
      this.callbacks.onCoinCollected(coinId, this.localSelf.id, this.localSelf.nickname, newCoins);
      this.channel?.postMessage({
        type: 'coin_collected',
        senderId: this.localSelf.id,
        coinId,
        playerId: this.localSelf.id,
        nickname: this.localSelf.nickname,
        newCoins,
      });

      window.setTimeout(() => {
        const spot = LOCAL_COIN_SPOTS[Math.floor(Math.random() * LOCAL_COIN_SPOTS.length)];
        const newCoin: CoinItem = {
          id: `lc-${Math.random().toString(36).slice(2, 7)}`,
          x: spot.x,
          y: spot.y,
          color: spot.color,
        };
        this.localCoins.set(newCoin.id, newCoin);
        this.callbacks.onCoinSpawned(newCoin);
        this.channel?.postMessage({
          type: 'coin_spawned',
          senderId: this.localSelf?.id,
          coin: newCoin,
        });
      }, 4500);
    }
  }

  sendThrowOrb(x: number, y: number, vx: number, vy: number, kind: 'snowball' | 'star'): void {
    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'throw_orb', x, y, vx, vy, kind }));
      }
    } else if (this.localSelf) {
      this.callbacks.onOrbThrown(this.localSelf.id, this.localSelf.nickname, x, y, vx, vy, kind);
      this.channel?.postMessage({
        type: 'orb_thrown',
        senderId: this.localSelf.id,
        ownerId: this.localSelf.id,
        ownerNick: this.localSelf.nickname,
        x,
        y,
        vx,
        vy,
        kind,
      });
    }
  }

  sendOrbHit(targetId: string, targetNick: string): void {
    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'orb_hit', targetId }));
      }
    } else if (this.localSelf) {
      this.callbacks.onOrbHit(this.localSelf.nickname, targetId, targetNick);
      this.channel?.postMessage({
        type: 'orb_hit',
        senderId: this.localSelf.id,
        fromNick: this.localSelf.nickname,
        targetId,
        targetNick,
      });
    }
  }

  sendChat(text: string): void {
    const clean = text.trim().slice(0, 120);
    if (!clean) return;
    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'chat', text: clean }));
      }
    } else if (this.channel && this.localSelf) {
      const msg: ChatMessage = {
        id: this.localSelf.id,
        nickname: this.localSelf.nickname,
        text: clean,
        timestamp: Date.now(),
      };
      this.callbacks.onChat(msg);
      this.channel.postMessage({ type: 'chat', senderId: this.localSelf.id, msg });
    }
  }

  sendEmote(emote: EmoteId): void {
    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'emote', emote }));
      }
    } else if (this.channel && this.localSelf) {
      this.callbacks.onEmote(this.localSelf.id, emote);
      this.channel.postMessage({
        type: 'emote',
        senderId: this.localSelf.id,
        id: this.localSelf.id,
        emote,
      });
    }
  }

  sendInteract(targetId: string, targetNick: string, action: InteractionAction): void {
    if (this.mode === 'ws') {
      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        this.ws.send(JSON.stringify({ type: 'interact', targetId, action }));
      }
    } else if (this.channel && this.localSelf) {
      const ev: InteractionEvent = {
        fromId: this.localSelf.id,
        fromNick: this.localSelf.nickname,
        targetId,
        targetNick,
        action,
      };
      this.callbacks.onInteraction(ev);
      this.channel.postMessage({ type: 'interaction', senderId: this.localSelf.id, ev });
    }
  }

  private closeWsOnly(): void {
    if (this.ws) {
      try {
        this.ws.close();
      } catch {
        // ignore
      }
      this.ws = null;
    }
  }

  closeAll(): void {
    this.stopAutoConnect();
    this.closeWsOnly();
    if (this.channel) {
      if (this.localSelf) {
        this.channel.postMessage({
          type: 'player_left',
          senderId: this.localSelf.id,
          id: this.localSelf.id,
        });
      }
      this.channel.close();
      this.channel = null;
    }
    this.localPlayers.clear();
    this.localSelf = null;
  }
}
