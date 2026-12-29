export type CharacterId = "ollie" | "maya";
export type LevelId = 1 | 2 | 3 | 4 | 5 | 6;
export type NpcId = "arthur" | "rose" | "porter" | "nina" | "bell" | "clara";
export type ShopKind = "books" | "flowers" | "tickets" | "cafe" | "tea" | "post";
export type BirdKind = "pigeon" | "mallard";
export type SpringKind = "awning" | "lily" | "trolley" | "cushion";
export type TerrainKind = "brick" | "park" | "tube" | "cobble" | "cream" | "stone";
export type RailKind = "iron" | "park" | "yellow" | "bollard";
export type GapKind = "thames" | "serpentine" | "track" | "pit" | "mews";
export type BridgeKind = "brick" | "wood" | "metal" | "plank";
export type LearnMode = "pl-en" | "en-pl" | "audio";
export type ScreenId = "menu" | "map" | "play" | "summary";
export type ChallengeKind = "signs" | "bridge" | "stomp";
export type PlatformKind = "solid" | "oneway" | "spring" | "water" | "bridge";

export interface WordPair {
  id: string;
  en: string;
  pl: string;
}

export interface Settings {
  character: CharacterId;
  mode: LearnMode;
  sound: boolean;
  activeSetId: string;
}

export interface DeliveryRecord {
  levelId: LevelId;
  stars: number;
  score: number;
  accuracy: number;
  bestStreak: number;
  at: number;
}

export interface SaveData {
  words: WordPair[];
  settings: Settings;
  deliveries: DeliveryRecord[];
  reviewIds: string[];
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  kind: PlatformKind;
  id?: string;
  squash?: number;
}

export interface Coin extends Rect {
  taken: boolean;
}

export interface Decor {
  kind: string;
  x: number;
  y: number;
}

export interface SignActor {
  pair: WordPair;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  grey: boolean;
  glow: number;
  correct: boolean;
  bump: number;
}

export interface BirdActor {
  pair: WordPair;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  dir: number;
  minX: number;
  maxX: number;
  grey: boolean;
  stomped: boolean;
  kind: BirdKind;
  correct: boolean;
  fly: number;
}

export interface Challenge {
  id: string;
  kind: ChallengeKind;
  word: WordPair;
  options: WordPair[];
  triggerX: number;
  endX: number;
  promptX: number;
  spoken: boolean;
  solved: boolean;
  failedOnce: boolean;
  review: boolean;
  signs: SignActor[];
  birds: BirdActor[];
  gapX: number;
  gapW: number;
  bridgeBuilt: number;
  ledgeX: number;
  springX: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
  star?: boolean;
}

export interface Toast {
  text: string;
  life: number;
}

export interface LevelTheme {
  id: LevelId;
  name: string;
  district: string;
  job: string;
  parcel: string;
  timeOfDay: string;
  npcName: string;
  npcRole: string;
  npcLine: string;
  shop: string;
  setId: string;
  npc: NpcId;
  shopKind: ShopKind;
  bird: BirdKind;
  spring: SpringKind;
  springLift: number;
  terrain: TerrainKind;
  rail: RailKind;
  gap: GapKind;
  bridge: BridgeKind;
  ledge: 1 | 2 | 3;
  scenery: readonly string[];
  gapDecor: string | null;
}

export interface LevelDef {
  theme: LevelTheme;
  width: number;
  startX: number;
  finishX: number;
  platforms: Platform[];
  coins: Coin[];
  decors: Decor[];
  checkpoints: number[];
  challenges: Challenge[];
}

export interface PlayStats {
  score: number;
  coins: number;
  hearts: number;
  streak: number;
  bestStreak: number;
  correct: number;
  attempts: number;
  mastered: WordPair[];
  missed: WordPair[];
  progress: number;
  total: number;
}

export interface SummaryData {
  levelId: LevelId;
  stars: number;
  stats: PlayStats;
  reviewMode: boolean;
}
