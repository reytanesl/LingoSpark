import { GROUND_Y, PROMPT_LEAD_PX, VIEW_H, WATER_Y } from "../constants";
import { fitText, textWidth } from "../render/font";
import { MAX_LABEL, SIGN_H, signWidth } from "../render/tiles";
import type {
  BirdActor,
  Challenge,
  ChallengeKind,
  Coin,
  Decor,
  LearnMode,
  LevelDef,
  LevelId,
  LevelTheme,
  Platform,
  SignActor,
  WordPair,
} from "../types";
import { buildOptions, optionLabel, pickLevelWords } from "../vocab/challenge";

export const LEVEL_IDS: readonly LevelId[] = [1, 2, 3, 4, 5, 6];

export const THEMES: Record<LevelId, LevelTheme> = {
  1: {
    id: 1,
    name: "Thames Promenade",
    district: "Tamiza i Miasto",
    job: "Dostarcz pocztówkę do Pana Arthura",
    parcel: "Pocztówka z widokiem Londynu",
    timeOfDay: "ZŁOTA GODZINA",
    npcName: "Pan Arthur",
    npcRole: "Antykwariusz",
    npcLine: "BRILLIANT! THANK YOU!",
    shop: "BOOKS",
    setId: "thames",
    npc: "arthur",
    shopKind: "books",
    bird: "pigeon",
    spring: "awning",
    springLift: 20,
    terrain: "brick",
    rail: "iron",
    gap: "thames",
    bridge: "brick",
    ledge: 1,
    scenery: ["phone", "lamp", "planter", "lamp", "planter"],
    gapDecor: null,
  },
  2: {
    id: 2,
    name: "Hyde Park & Gardens",
    district: "Hyde Park i Ogrody",
    job: "Dostarcz paczkę nasion do Pani Rose",
    parcel: "Paczka rzadkich nasion",
    timeOfDay: "SŁONECZNY PORANEK",
    npcName: "Pani Rose",
    npcRole: "Ogrodniczka",
    npcLine: "LOVELY! THANK YOU!",
    shop: "FLOWERS",
    setId: "hyde",
    npc: "rose",
    shopKind: "flowers",
    bird: "mallard",
    spring: "lily",
    springLift: 4,
    terrain: "park",
    rail: "park",
    gap: "serpentine",
    bridge: "wood",
    ledge: 2,
    scenery: ["hedge", "bench", "pergola", "flowers", "bench"],
    gapDecor: "rowboat",
  },
  3: {
    id: 3,
    name: "The Underground",
    district: "Metro i Podróż",
    job: "Dostarcz bilet do Pana Portera",
    parcel: "Bilet okresowy na linię",
    timeOfDay: "POPOŁUDNIE W METRZE",
    npcName: "Pan Porter",
    npcRole: "Zawiadowca",
    npcLine: "CHEERS! THANK YOU!",
    shop: "TICKETS",
    setId: "tube",
    npc: "porter",
    shopKind: "tickets",
    bird: "pigeon",
    spring: "trolley",
    springLift: 8,
    terrain: "tube",
    rail: "yellow",
    gap: "track",
    bridge: "metal",
    ledge: 3,
    scenery: ["bench", "lamp", "planter", "bench", "lamp"],
    gapDecor: null,
  },
  4: {
    id: 4,
    name: "Soho Evenings",
    district: "Soho i Teatr",
    job: "Dostarcz ciasto do Pani Niny",
    parcel: "Pudełko z ciastem",
    timeOfDay: "WIECZÓR W SOHO",
    npcName: "Pani Nina",
    npcRole: "Kelnerka",
    npcLine: "DELICIOUS! THANK YOU!",
    shop: "CAFE",
    setId: "soho",
    npc: "nina",
    shopKind: "cafe",
    bird: "pigeon",
    spring: "cushion",
    springLift: 6,
    terrain: "cobble",
    rail: "bollard",
    gap: "pit",
    bridge: "plank",
    ledge: 1,
    scenery: ["lamp", "bench", "planter", "lamp", "phone"],
    gapDecor: null,
  },
  5: {
    id: 5,
    name: "Baker Street",
    district: "Baker Street",
    job: "Dostarcz list do Pani Bell",
    parcel: "Zapieczętowany list",
    timeOfDay: "POCHMURNE POPOŁUDNIE",
    npcName: "Pani Bell",
    npcRole: "Herbaciarka",
    npcLine: "SPLENDID! THANK YOU!",
    shop: "TEA",
    setId: "baker",
    npc: "bell",
    shopKind: "tea",
    bird: "pigeon",
    spring: "awning",
    springLift: 20,
    terrain: "cream",
    rail: "iron",
    gap: "mews",
    bridge: "wood",
    ledge: 3,
    scenery: ["lamp", "planter", "phone", "lamp", "bench"],
    gapDecor: null,
  },
  6: {
    id: 6,
    name: "Westminster",
    district: "Big Ben i Westminster",
    job: "Dostarcz zdjęcie do Pani Clary",
    parcel: "Zdjęcie Big Bena",
    timeOfDay: "ZACHÓD NAD WESTMINSTEREM",
    npcName: "Pani Clara",
    npcRole: "Przewodniczka",
    npcLine: "PERFECT! THANK YOU!",
    shop: "POST",
    setId: "ben",
    npc: "clara",
    shopKind: "post",
    bird: "pigeon",
    spring: "awning",
    springLift: 20,
    terrain: "stone",
    rail: "iron",
    gap: "thames",
    bridge: "brick",
    ledge: 1,
    scenery: ["lamp", "phone", "planter", "lamp", "planter"],
    gapDecor: null,
  },
};

export const LEDGE_W = 30;
export const SPRING_W = 28;
const SIGN_GAP = 12;
const REVIEW_SLOT = 72;
const LANE = 78;

function same(a: WordPair, b: WordPair): boolean {
  return a.en === b.en && a.pl === b.pl;
}

function coin(x: number, y: number): Coin {
  return { x: Math.round(x), y: Math.round(y), w: 7, h: 9, taken: false };
}

function makeSigns(options: WordPair[], target: WordPair, mode: LearnMode, x0: number, slot: number | null): SignActor[] {
  const heights = [40, 56, 40];
  let x = x0;
  return options.map((pair, i) => {
    const raw = optionLabel(pair, mode);
    const label = fitText(raw, slot ? slot - 12 : MAX_LABEL);
    const w = signWidth(label);
    const sx = slot ? x0 + i * (slot + SIGN_GAP) + Math.floor((slot - w) / 2) : x;
    x += w + SIGN_GAP;
    return {
      pair,
      label,
      x: sx,
      y: GROUND_Y - (heights[i] ?? 40) - SIGN_H,
      w,
      h: SIGN_H,
      grey: false,
      glow: 0,
      bump: 0,
      correct: same(pair, target),
    };
  });
}

function signsEnd(signs: SignActor[], x0: number, slot: number | null): number {
  if (slot) return x0 + 3 * slot + 2 * SIGN_GAP;
  const last = signs[signs.length - 1];
  return last ? last.x + last.w : x0;
}

function makeBirds(options: WordPair[], target: WordPair, mode: LearnMode, x0: number, kind: BirdActor["kind"]): BirdActor[] {
  return options.map((pair, i) => {
    const label = fitText(optionLabel(pair, mode), LANE - 14);
    const half = Math.ceil((textWidth(label) + 8) / 2);
    const laneX = x0 + i * LANE;
    const w = kind === "mallard" ? 14 : 12;
    const minX = laneX + half - w / 2;
    const maxX = Math.max(minX + 4, laneX + LANE - half - w / 2);
    return {
      pair,
      label,
      x: minX + (maxX - minX) * (i % 2 ? 0.8 : 0.2),
      y: GROUND_Y - 11,
      w,
      h: 11,
      dir: i % 2 === 0 ? 1 : -1,
      minX,
      maxX,
      grey: false,
      stomped: false,
      kind,
      correct: same(pair, target),
      fly: 0,
    };
  });
}

export function buildLevel(
  levelId: LevelId,
  pool: WordPair[],
  mode: LearnMode,
  rng: () => number,
  reviewWords: WordPair[] = [],
): LevelDef {
  const theme = THEMES[levelId];
  const birdKind = theme.bird;
  const plan: [ChallengeKind, boolean][] = [
    ["signs", false],
    ["bridge", false],
    ["stomp", false],
    ["signs", true],
    ["bridge", false],
    ["stomp", true],
    ["signs", false],
    ["bridge", true],
    ["stomp", false],
    ["signs", true],
  ];
  const reviewMode = reviewWords.length > 0;
  const words = pickLevelWords(reviewMode ? reviewWords : pool, plan.length, rng);
  const distractorPool = reviewMode ? [...reviewWords, ...pool] : pool;

  const platforms: Platform[] = [];
  const coins: Coin[] = [];
  const decors: Decor[] = [];
  const challenges: Challenge[] = [];
  const checkpoints: number[] = [];

  let groundStart = 0;
  let x = 230;
  const decor = (kind: string, dx: number) => decors.push({ kind, x: Math.round(dx), y: GROUND_Y });
  const scenery = theme.scenery;
  let si = 0;
  const scatter = (from: number, to: number) => {
    for (let d = from; d < to - 30; d += 64) decor(scenery[si++ % scenery.length]!, d);
  };
  scatter(70, 220);
  for (let i = 0; i < 4; i++) coins.push(coin(80 + i * 14, GROUND_Y - 30 - (i === 1 || i === 2 ? 6 : 0)));

  plan.forEach(([kind, isReview], i) => {
    const word = words[i] ?? pool[0]!;
    const review = isReview && !reviewMode;
    const options = buildOptions(word, distractorPool, mode, rng);
    const ch: Challenge = {
      id: `c${i}`,
      kind,
      word,
      options,
      triggerX: x,
      endX: x,
      promptX: x - PROMPT_LEAD_PX,
      spoken: false,
      solved: false,
      failedOnce: false,
      review,
      signs: [],
      birds: [],
      gapX: 0,
      gapW: 0,
      bridgeBuilt: 0,
      ledgeX: x,
      springX: x,
    };
    if (i > 0 && i % 2 === 0) checkpoints.push(x - 40);

    if (kind === "stomp") {
      ch.birds = makeBirds(options, word, mode, x, birdKind);
      ch.endX = x + LANE * 3;
      for (let lane = 0; lane < 3; lane++) {
        for (let k = 0; k < 3; k++) coins.push(coin(x + lane * LANE + 22 + k * 14, GROUND_Y - 92 - (k === 1 ? 8 : 0)));
      }
    } else {
      const slot = review ? REVIEW_SLOT : null;
      ch.ledgeX = x;
      platforms.push({ x, y: GROUND_Y - 26, w: LEDGE_W, h: 6, kind: "oneway" });
      const sx = x + LEDGE_W + 8;
      ch.signs = makeSigns(options, word, mode, sx, slot);
      const end = signsEnd(ch.signs, sx, slot);
      if (kind === "signs") {
        ch.springX = end + 10;
        platforms.push({ x: ch.springX, y: GROUND_Y - theme.springLift, w: SPRING_W, h: 6, kind: "spring", squash: 0 });
        for (let k = 0; k < 3; k++) coins.push(coin(ch.springX + 10, GROUND_Y - 76 - k * 14));
        ch.endX = ch.springX + SPRING_W;
      } else {
        ch.gapX = end + 28;
        ch.gapW = 112;
        platforms.push({ x: groundStart, y: GROUND_Y, w: ch.gapX - groundStart, h: VIEW_H - GROUND_Y, kind: "solid" });
        platforms.push({ x: ch.gapX, y: WATER_Y, w: ch.gapW, h: 40, kind: "water" });
        platforms.push({ x: ch.gapX, y: GROUND_Y, w: 0, h: 8, kind: "bridge", id: ch.id });
        groundStart = ch.gapX + ch.gapW;
        if (theme.gapDecor) decors.push({ kind: theme.gapDecor, x: ch.gapX + 38, y: WATER_Y - 4 });
        ch.endX = groundStart;
        for (let k = 0; k < 4; k++) coins.push(coin(ch.gapX + 20 + k * 22, GROUND_Y - 24 - (k === 1 || k === 2 ? 8 : 0)));
      }
    }
    challenges.push(ch);
    const next = ch.endX + 120;
    scatter(ch.endX + 20, next - 40);
    if (i % 3 === 2) {
      platforms.push({ x: ch.endX + 40, y: GROUND_Y - 34, w: 36, h: 6, kind: "oneway" });
      coins.push(coin(ch.endX + 54, GROUND_Y - 50));
    }
    x = next;
  });

  const finishX = x + 40;
  const width = finishX + 300;
  platforms.push({ x: groundStart, y: GROUND_Y, w: width - groundStart, h: VIEW_H - GROUND_Y, kind: "solid" });
  scatter(x - 100, finishX - 30);

  return { theme, width, startX: 30, finishX, platforms, coins, decors, checkpoints, challenges };
}

export function retargetChallenge(ch: Challenge, word: WordPair, pool: WordPair[], mode: LearnMode, rng: () => number, birdKind: BirdActor["kind"]): void {
  ch.word = word;
  ch.options = buildOptions(word, pool, mode, rng);
  ch.spoken = false;
  if (ch.kind === "stomp") ch.birds = makeBirds(ch.options, word, mode, ch.triggerX, birdKind);
  else ch.signs = makeSigns(ch.options, word, mode, ch.ledgeX + LEDGE_W + 8, REVIEW_SLOT);
}

export function bridgeBlocks(ch: Challenge): number {
  return Math.ceil(ch.gapW / 8);
}

export function syncBridges(level: LevelDef): void {
  for (const p of level.platforms) {
    if (p.kind !== "bridge") continue;
    const ch = level.challenges.find((c) => c.id === p.id);
    if (!ch) continue;
    p.w = ch.solved ? Math.min(ch.gapW, Math.floor(ch.bridgeBuilt) * 8) : 0;
  }
}
