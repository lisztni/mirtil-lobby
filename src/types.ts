export type SkinId =
  | 'knight'
  | 'wizard'
  | 'rogue'
  | 'paladin'
  | 'alchemist'
  | 'robot'
  | 'elf'
  | 'assassin'
  | 'vampire'
  | 'catknight'
  | 'samurai'
  | 'engineer';

export type AnimState = 'standing' | 'walking' | 'running' | 'sitting' | 'dashing';
export type Facing = 'left' | 'right';
export type EmoteId = 'wave' | 'heart' | 'star' | 'laugh' | 'sword';
export type InteractionAction = 'highfive' | 'wave' | 'dance';
export type TrailId = 'none' | 'stars' | 'fire' | 'frost' | 'sakura' | 'rainbow';
export type StatusBadge = '' | 'Ищу пати' | 'Паркур' | 'Чилл' | 'Дуэль' | 'AFK';
export type GameModeId = 'starfall' | 'dungeon' | 'parkour' | 'derby' | 'brawl' | 'fishing';
export type TimeOfDay = 'auto' | 'day' | 'sunset' | 'night';

export interface CoinItem {
  id: string;
  x: number;
  y: number;
  color: string;
}

export interface OrbProjectile {
  id: string;
  ownerId: string;
  ownerNick: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  kind: 'snowball' | 'star';
  life: number;
  hitChecked?: boolean;
}

export interface PlayerState {
  id: string;
  nickname: string;
  skinId: SkinId;
  trail: TrailId;
  statusBadge: StatusBadge;
  queuedMode: GameModeId | null;
  coins: number;
  x: number;
  y: number;
  z: number;
  facing: Facing;
  anim: AnimState;
  emote: EmoteId | null;
  emoteUntil: number;
  // Client-side interpolation & bubble state
  targetX?: number;
  targetY?: number;
  targetZ?: number;
  chatText?: string;
  chatUntil?: number;
}

export interface ChatMessage {
  id: string;
  nickname: string;
  text: string;
  timestamp: number;
  system?: boolean;
}

export interface InteractionEvent {
  fromId: string;
  fromNick: string;
  targetId: string;
  targetNick: string;
  action: InteractionAction;
}

export type ConnectionMode = 'ws' | 'local';

export type ServerMessage =
  | {
      type: 'welcome';
      id: string;
      self: PlayerState;
      players: PlayerState[];
      coins: CoinItem[];
      serverTime: number;
    }
  | {
      type: 'join_error';
      code: 'NICKNAME_TAKEN' | 'INVALID_NICKNAME';
      message: string;
    }
  | {
      type: 'nickname_status';
      available: boolean;
      code: string;
      message: string;
    }
  | { type: 'player_joined'; player: PlayerState }
  | {
      type: 'player_moved';
      id: string;
      x: number;
      y: number;
      z: number;
      facing: Facing;
      anim: AnimState;
    }
  | {
      type: 'player_updated';
      id: string;
      skinId: SkinId;
      trail: TrailId;
      statusBadge: StatusBadge;
      queuedMode: GameModeId | null;
      coins: number;
    }
  | { type: 'player_left'; id: string }
  | { type: 'chat'; id: string; nickname: string; text: string; timestamp: number }
  | { type: 'emote'; id: string; emote: EmoteId }
  | {
      type: 'interaction';
      fromId: string;
      fromNick: string;
      targetId: string;
      targetNick: string;
      action: InteractionAction;
    }
  | {
      type: 'coin_collected';
      coinId: string;
      playerId: string;
      nickname: string;
      newCoins: number;
    }
  | { type: 'coin_spawned'; coin: CoinItem }
  | {
      type: 'orb_thrown';
      ownerId: string;
      ownerNick: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      kind: 'snowball' | 'star';
    }
  | {
      type: 'orb_hit';
      fromNick: string;
      targetId: string;
      targetNick: string;
    }
  | { type: 'pong'; serverTime: number };
