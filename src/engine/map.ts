import type { GameModeId, SkinId } from '../types';

export const MAP_SIZE = 34;

export type TileKind =
  | 'grass'
  | 'grass_flower'
  | 'stone'
  | 'stone_ornate'
  | 'conduit'
  | 'wood_pier'
  | 'mosaic_blue'
  | 'mosaic_teal'
  | 'mosaic_purple'
  | 'mosaic_gold'
  | 'water'
  | 'carpet_red'
  | 'pedestal_stone'
  | 'rail'
  | 'rail_crossing'
  | 'cliff_stone'
  | 'jump_pad'
  | 'pad_red'
  | 'pad_orange'
  | 'pad_yellow'
  | 'pad_green'
  | 'pad_cyan'
  | 'pad_blue'
  | 'pad_purple'
  | 'pad_pink';

export type PropKind =
  | 'pillar'
  | 'gazebo'
  | 'portal_arch'
  | 'colonnade_wing'
  | 'tree_pine'
  | 'tree_oak'
  | 'tree_sakura'
  | 'torch'
  | 'bush'
  | 'tunnel_left'
  | 'tunnel_right'
  | 'rail_signal'
  | 'station_canopy'
  | 'nexus_crystal'
  | 'bench'
  | 'crystal_cluster'
  | 'lantern_post';

export interface MapProp {
  id: string;
  kind: PropKind;
  x: number;
  y: number;
  z: number;
  solidRadius: number;
}

export interface ServerModeInfo {
  id: GameModeId;
  name: string;
  subtitle: string;
  description: string;
  accent: string;
  icon: string;
  tag: string;
}

export const SERVER_MODES: Record<GameModeId, ServerModeInfo> = {
  starfall: {
    id: 'starfall',
    name: 'Starfall Arena',
    subtitle: 'Арена Звездопада',
    description: 'Динамичные дуэли 1v1 и 2v2 на парящих рунных платформах с падающими звёздными кристаллами.',
    accent: '#ef4444',
    icon: '⚔️',
    tag: 'PvP • 1v1 / 2v2',
  },
  dungeon: {
    id: 'dungeon',
    name: 'Dungeon Rush',
    subtitle: 'Забег в Подземелье',
    description: 'Кооперативный данж в стиле Soul Knight: комнаты с боссами, случайные артефакты и лут.',
    accent: '#f97316',
    icon: '🗝️',
    tag: 'Co-op • 4 игрока',
  },
  parkour: {
    id: 'parkour',
    name: 'Sky Parkour',
    subtitle: 'Небесный Паркур',
    description: 'Спидран по воздушным шестерёнкам и батутам. Побей рекорд сервера на время!',
    accent: '#eab308',
    icon: '⚡',
    tag: 'Speedrun • Solo',
  },
  derby: {
    id: 'derby',
    name: 'Clockwork Derby',
    subtitle: 'Паровой Заезд',
    description: 'Безумные гонки на паровых дрезинах по подвесным рельсам над облачной долиной.',
    accent: '#06b6d4',
    icon: '🚂',
    tag: 'Гонки • до 8 чел',
  },
  brawl: {
    id: 'brawl',
    name: 'Pixel Brawl',
    subtitle: 'Пиксельная Потасовка',
    description: 'Командный захват кристаллов нексуса 4v4 с магическими способностями и рывками.',
    accent: '#a855f7',
    icon: '🔮',
    tag: 'Команды • 4v4',
  },
  fishing: {
    id: 'fishing',
    name: 'Twilight Pond',
    subtitle: 'Тихая Заводь',
    description: 'Уютная зона отдыха: ловля светящихся рыб, обмен трофеями и чилл у фонарей.',
    accent: '#22c55e',
    icon: '🎣',
    tag: 'Чилл • Social',
  },
};

export interface LobbyNpc {
  id: string;
  modeId: GameModeId;
  name: string;
  title: string;
  skinId: SkinId;
  x: number;
  y: number;
  facing: 'left' | 'right';
  greeting: string;
  accent: string;
}

export const RAIL_Y = 26.5;

export const JUMP_PADS: Array<{ x: number; y: number }> = [
  { x: 12.5, y: 20.5 },
  { x: 21.5, y: 20.5 },
  { x: 10.5, y: 19.5 },
  { x: 22.5, y: 19.5 },
];

export const LOBBY_NPCS: LobbyNpc[] = [
  {
    id: 'npc-starfall',
    modeId: 'starfall',
    name: 'Starfall Arena',
    title: 'Командор Арены',
    skinId: 'samurai',
    x: 10.5,
    y: 12.5,
    facing: 'right',
    greeting: 'Скрести клинки на парящих руинах Арены Звездопада!',
    accent: '#ef4444',
  },
  {
    id: 'npc-dungeon',
    modeId: 'dungeon',
    name: 'Dungeon Rush',
    title: 'Архимаг Подземелий',
    skinId: 'wizard',
    x: 12.5,
    y: 10.5,
    facing: 'right',
    greeting: 'Собери отряд из 4 героев и спустись в Забытый Чертог!',
    accent: '#f97316',
  },
  {
    id: 'npc-parkour',
    modeId: 'parkour',
    name: 'Sky Parkour',
    title: 'Мастер Ветра',
    skinId: 'rogue',
    x: 15.5,
    y: 10.5,
    facing: 'right',
    greeting: 'Попробуй рывок [Q] и батуты — трасса ждёт рекордсменов!',
    accent: '#eab308',
  },
  {
    id: 'npc-fishing',
    modeId: 'fishing',
    name: 'Twilight Pond',
    title: 'Хранительница Заводи',
    skinId: 'elf',
    x: 18.5,
    y: 10.5,
    facing: 'left',
    greeting: 'Отдохни между боями у светящейся воды под сакурой.',
    accent: '#22c55e',
  },
  {
    id: 'npc-derby',
    modeId: 'derby',
    name: 'Clockwork Derby',
    title: 'Главный Инженер',
    skinId: 'engineer',
    x: 21.5,
    y: 10.5,
    facing: 'left',
    greeting: 'Паровой экспресс уже на подходе! Готовься к старту заезда!',
    accent: '#06b6d4',
  },
  {
    id: 'npc-brawl',
    modeId: 'brawl',
    name: 'Pixel Brawl',
    title: 'Вестник Нексуса',
    skinId: 'catknight',
    x: 23.5,
    y: 12.5,
    facing: 'left',
    greeting: 'Мяу! Захватывай кристаллы нексуса вместе с командой!',
    accent: '#a855f7',
  },
];

export interface LobbyMapData {
  tiles: TileKind[][];
  elevations: number[][];
  props: MapProp[];
}

export function buildLobbyMap(): LobbyMapData {
  const tiles: TileKind[][] = [];
  const elevations: number[][] = [];

  for (let y = 0; y < MAP_SIZE; y++) {
    const row: TileKind[] = [];
    const elevRow: number[] = [];
    for (let x = 0; x < MAP_SIZE; x++) {
      let tile: TileKind = (x * 7 + y * 13) % 8 === 0 ? 'grass_flower' : 'grass';
      let elev = 0;

      // Outer scenic mountain ridge
      if (y <= 2 || x === 0 || x === MAP_SIZE - 1 || y === MAP_SIZE - 1) {
        tile = 'cliff_stone';
        elev = 1;
      }

      // North grand terrace & colonnade base (y: 3..7, x: 4..29)
      if (y >= 3 && y <= 7 && x >= 4 && x <= 29) {
        tile = (x + y) % 2 === 0 ? 'stone_ornate' : 'stone';
      }

      // Glowing rune approach to main Nexus Gate
      if (y >= 6 && y <= 10 && (x === 16 || x === 17)) {
        tile = y === 6 || y === 7 ? 'conduit' : 'carpet_red';
      }

      // Main circular-octagonal mosaic plaza
      const dx = x - 16.5;
      const dy = y - 15.5;
      const dist = Math.hypot(dx, dy);

      if (dist <= 8.5) {
        const checker = (x + y) % 2 === 0;
        if (Math.abs(dx) < 1.1 || Math.abs(dy) < 1.1) {
          tile = 'conduit';
        } else if ((x * 3 + y * 5) % 11 === 0) {
          tile = 'mosaic_gold';
        } else if ((x + y * 2) % 7 === 0) {
          tile = 'mosaic_purple';
        } else if ((x * 2 + y) % 5 === 0) {
          tile = 'water';
        } else {
          tile = checker ? 'mosaic_blue' : 'mosaic_teal';
        }
      }

      // Outer stone ring border around the plaza
      if (dist > 8.5 && dist <= 9.8 && y >= 8) {
        tile = (x + y) % 3 === 0 ? 'stone_ornate' : 'stone';
      }

      // Central octagonal Nexus Crystal Pedestal (15..18, 14..17)
      if (
        x >= 15 &&
        x <= 18 &&
        y >= 14 &&
        y <= 17 &&
        !((x === 15 || x === 18) && (y === 14 || y === 17))
      ) {
        tile = 'pedestal_stone';
        elev = 0.35;
      }
      if ((x === 16 || x === 17) && (y === 15 || y === 16)) {
        tile = 'mosaic_gold';
        elev = 0.55;
      }

      // Grand red carpet promenade from south toward plaza
      if ((x === 15 || x === 18) && y >= 18 && y <= 31) {
        tile = 'stone_ornate';
      }
      if ((x === 16 || x === 17) && y >= 18 && y <= 31) {
        tile = 'carpet_red';
      }

      // Side social terraces (left & right)
      if ((x >= 4 && x <= 7 && y >= 15 && y <= 19) || (x >= 26 && x <= 29 && y >= 15 && y <= 19)) {
        tile = (x === 5 || x === 6 || x === 27 || x === 28) && y >= 16 && y <= 18 ? 'wood_pier' : 'stone_ornate';
      }

      // Mode NPC alcove pads
      const npcTileCoords: Array<[number, number, TileKind]> = [
        [10, 12, 'pad_red'],
        [12, 10, 'pad_orange'],
        [15, 10, 'pad_yellow'],
        [18, 10, 'pad_green'],
        [21, 10, 'pad_cyan'],
        [23, 12, 'pad_purple'],
      ];
      for (const [nx, ny, padTile] of npcTileCoords) {
        if (x === nx && y === ny) {
          tile = padTile;
        }
      }

      // Jump pads
      if (
        (x === 12 && y === 20) ||
        (x === 21 && y === 20) ||
        (x === 10 && y === 19) ||
        (x === 22 && y === 19)
      ) {
        tile = 'jump_pad';
      }

      // Mirtil Express Station wooden platform along y = 25 (x: 10..14 & 19..23)
      if (y === 25 && ((x >= 10 && x <= 14) || (x >= 19 && x <= 23))) {
        tile = 'wood_pier';
      }

      // Scenic Railway Track across y = 26 (x: 1..32)
      if (y === 26 && x >= 1 && x <= 32) {
        tile = x === 16 || x === 17 ? 'rail_crossing' : 'rail';
      }
      if (y === 27 && (x === 15 || x === 18)) {
        tile = 'stone_ornate';
      }

      row.push(tile);
      elevRow.push(elev);
    }
    tiles.push(row);
    elevations.push(elevRow);
  }

  const props: MapProp[] = [
    // Central levitating Nexus Crystal
    { id: 'nexus-center', kind: 'nexus_crystal', x: 16.5, y: 15.5, z: 0, solidRadius: 0.75 },

    // Grand MIRTIL HUB Portal in the north center
    { id: 'portal-main', kind: 'portal_arch', x: 16.5, y: 5.2, z: 0, solidRadius: 1.55 },
    { id: 'colon-left', kind: 'colonnade_wing', x: 11.5, y: 5.0, z: 0, solidRadius: 1.2 },
    { id: 'colon-right', kind: 'colonnade_wing', x: 21.5, y: 5.0, z: 0, solidRadius: 1.2 },

    // Two Ornate Steampunk-Fantasy Gazebos
    { id: 'gazebo-left', kind: 'gazebo', x: 8.5, y: 9.2, z: 0, solidRadius: 1.25 },
    { id: 'gazebo-right', kind: 'gazebo', x: 24.5, y: 9.2, z: 0, solidRadius: 1.25 },

    // Mirtil Express Train Station Canopy
    { id: 'station-canopy', kind: 'station_canopy', x: 12.2, y: 24.7, z: 0, solidRadius: 1.1 },

    // Marble Pillars with Lanterns
    { id: 'pillar-1', kind: 'pillar', x: 7.5, y: 12.5, z: 0, solidRadius: 0.45 },
    { id: 'pillar-2', kind: 'pillar', x: 25.5, y: 12.5, z: 0, solidRadius: 0.45 },
    { id: 'pillar-3', kind: 'pillar', x: 8.5, y: 19.5, z: 0, solidRadius: 0.45 },
    { id: 'pillar-4', kind: 'pillar', x: 24.5, y: 19.5, z: 0, solidRadius: 0.45 },
    { id: 'pillar-5', kind: 'pillar', x: 13.5, y: 22.8, z: 0, solidRadius: 0.45 },
    { id: 'pillar-6', kind: 'pillar', x: 19.5, y: 22.8, z: 0, solidRadius: 0.45 },

    // Hanging Street Lantern Posts
    { id: 'lantern-1', kind: 'lantern_post', x: 5.8, y: 15.2, z: 0, solidRadius: 0.25 },
    { id: 'lantern-2', kind: 'lantern_post', x: 27.2, y: 15.2, z: 0, solidRadius: 0.25 },
    { id: 'lantern-3', kind: 'lantern_post', x: 20.5, y: 24.8, z: 0, solidRadius: 0.25 },

    // Cozy Wooden Park Benches (station platform & west terrace)
    { id: 'bench-station', kind: 'bench', x: 20.5, y: 24.7, z: 0, solidRadius: 0.3 },
    { id: 'bench-terrace', kind: 'bench', x: 6.2, y: 17.5, z: 0, solidRadius: 0.3 },

    // Glowing Amethyst / Cyan Crystal Clusters
    { id: 'crystal-1', kind: 'crystal_cluster', x: 6.5, y: 14.2, z: 0, solidRadius: 0.4 },
    { id: 'crystal-2', kind: 'crystal_cluster', x: 26.8, y: 14.2, z: 0, solidRadius: 0.4 },
    { id: 'crystal-3', kind: 'crystal_cluster', x: 14.2, y: 6.2, z: 0, solidRadius: 0.4 },
    { id: 'crystal-4', kind: 'crystal_cluster', x: 18.8, y: 6.2, z: 0, solidRadius: 0.4 },

    // Torches lining the grand carpet promenade
    { id: 'torch-1', kind: 'torch', x: 14.8, y: 21.5, z: 0, solidRadius: 0.25 },
    { id: 'torch-2', kind: 'torch', x: 18.2, y: 21.5, z: 0, solidRadius: 0.25 },
    { id: 'torch-3', kind: 'torch', x: 14.8, y: 24.2, z: 0, solidRadius: 0.25 },
    { id: 'torch-4', kind: 'torch', x: 18.2, y: 24.2, z: 0, solidRadius: 0.25 },
    { id: 'torch-5', kind: 'torch', x: 14.8, y: 28.5, z: 0, solidRadius: 0.25 },
    { id: 'torch-6', kind: 'torch', x: 18.2, y: 28.5, z: 0, solidRadius: 0.25 },

    // Railway Tunnel Portals & Crossing Signals
    { id: 'tunnel-left', kind: 'tunnel_left', x: 1.5, y: 26.5, z: 0, solidRadius: 1.1 },
    { id: 'tunnel-right', kind: 'tunnel_right', x: 31.5, y: 26.5, z: 0, solidRadius: 1.1 },
    { id: 'signal-left', kind: 'rail_signal', x: 14.6, y: 25.6, z: 0, solidRadius: 0.25 },
    { id: 'signal-right', kind: 'rail_signal', x: 18.4, y: 27.4, z: 0, solidRadius: 0.25 },

    // Mix of Pine, Oak, and Cherry Blossom Sakura Trees
    { id: 'tree-1', kind: 'tree_sakura', x: 4.5, y: 11.5, z: 0, solidRadius: 0.65 },
    { id: 'tree-2', kind: 'tree_oak', x: 5.2, y: 21.5, z: 0, solidRadius: 0.65 },
    { id: 'tree-3', kind: 'tree_pine', x: 9.2, y: 23.2, z: 0, solidRadius: 0.65 },
    { id: 'tree-4', kind: 'tree_sakura', x: 28.5, y: 11.5, z: 0, solidRadius: 0.65 },
    { id: 'tree-5', kind: 'tree_oak', x: 27.8, y: 21.5, z: 0, solidRadius: 0.65 },
    { id: 'tree-6', kind: 'tree_pine', x: 23.8, y: 23.2, z: 0, solidRadius: 0.65 },
    { id: 'tree-7', kind: 'tree_sakura', x: 4.5, y: 29.5, z: 0, solidRadius: 0.65 },
    { id: 'tree-8', kind: 'tree_pine', x: 28.5, y: 29.5, z: 0, solidRadius: 0.65 },
    { id: 'tree-9', kind: 'tree_pine', x: 7.5, y: 5.2, z: 0, solidRadius: 0.65 },
    { id: 'tree-10', kind: 'tree_sakura', x: 26.5, y: 5.2, z: 0, solidRadius: 0.65 },

    // Decorative flower bushes
    { id: 'bush-1', kind: 'bush', x: 13.8, y: 28.2, z: 0, solidRadius: 0.35 },
    { id: 'bush-2', kind: 'bush', x: 19.2, y: 28.2, z: 0, solidRadius: 0.35 },
    { id: 'bush-3', kind: 'bush', x: 11.2, y: 29.5, z: 0, solidRadius: 0.35 },
    { id: 'bush-4', kind: 'bush', x: 21.8, y: 29.5, z: 0, solidRadius: 0.35 },
  ];

  return { tiles, elevations, props };
}

export function getGroundElevation(map: LobbyMapData, wx: number, wy: number): number {
  const tx = Math.floor(wx);
  const ty = Math.floor(wy);
  if (tx < 0 || ty < 0 || tx >= MAP_SIZE || ty >= MAP_SIZE) return 0;
  return map.elevations[ty][tx] ?? 0;
}

export function isWalkable(map: LobbyMapData, wx: number, wy: number): boolean {
  if (wx < 1.3 || wy < 3.4 || wx > MAP_SIZE - 1.3 || wy > MAP_SIZE - 1.3) {
    return false;
  }

  for (const prop of map.props) {
    const dist = Math.hypot(wx - prop.x, wy - prop.y);
    if (dist < prop.solidRadius) {
      return false;
    }
  }

  for (const npc of LOBBY_NPCS) {
    if (Math.hypot(wx - npc.x, wy - npc.y) < 0.55) {
      return false;
    }
  }

  return true;
}
