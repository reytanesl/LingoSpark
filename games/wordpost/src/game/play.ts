import { sfx } from "../audio/sfx";
import { speakEnglish } from "../audio/speech";
import { BANNER_MS, FINISH_MS, FLOW_BOOST, FLOW_MS, GROUND_Y, PLAYER_H, STOMP_BOUNCE, TOAST_MS, VIEW_W } from "../constants";
import { hit, type InputState } from "../engine/input";
import { aabb, bodyRect, inWater, makeBody, updateBody, type Body } from "../engine/physics";
import * as P from "../render/palette";
import type { Challenge, CharacterId, LearnMode, LevelDef, LevelId, Particle, PlayStats, Rect, SummaryData, Toast, WordPair } from "../types";
import { mulberry32, promptOf } from "../vocab/challenge";
import { bridgeBlocks, buildLevel, retargetChallenge, syncBridges } from "./levels";

export interface PlaySession {
  level: LevelDef;
  body: Body;
  cam: number;
  character: CharacterId;
  mode: LearnMode;
  pool: WordPair[];
  rng: () => number;
  stats: PlayStats;
  particles: Particle[];
  toast: Toast | null;
  banner: number;
  prompt: string;
  promptWord: WordPair | null;
  active: Challenge | null;
  checkpointX: number;
  invuln: number;
  flow: number;
  streakT: number;
  anim: number;
  time: number;
  finishT: number;
  finished: boolean;
  reviewMode: boolean;
  speakerRect: Rect;
  exitToMap: boolean;
}

export const MAP_BUTTON: Rect = { x: VIEW_W - 52, y: 7, w: 46, h: 16 };

export function startPlay(levelId: LevelId, character: CharacterId, mode: LearnMode, pool: WordPair[], reviewWords: WordPair[] = []): PlaySession {
  const rng = mulberry32((Date.now() % 100000) + levelId * 97);
  const level = buildLevel(levelId, pool, mode, rng, reviewWords);
  return {
    level,
    body: makeBody(level.startX, GROUND_Y - PLAYER_H),
    cam: 0,
    character,
    mode,
    pool,
    rng,
    stats: { score: 0, coins: 0, hearts: 3, streak: 0, bestStreak: 0, correct: 0, attempts: 0, mastered: [], missed: [], progress: 0, total: level.challenges.length },
    particles: [],
    toast: null,
    banner: BANNER_MS / 1000,
    prompt: "",
    promptWord: null,
    active: null,
    checkpointX: level.startX,
    invuln: 0,
    flow: 0,
    streakT: 0,
    anim: 0,
    time: 0,
    finishT: 0,
    finished: false,
    reviewMode: reviewWords.length > 0,
    speakerRect: { x: 170, y: 6, w: 140, h: 18 },
    exitToMap: false,
  };
}

function burst(s: PlaySession, x: number, y: number, colors: string[], n = 10, star = false): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const sp = 40 + Math.random() * 50;
    s.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life: 0.6,
      max: 0.6,
      color: colors[i % colors.length]!,
      size: 1 + (i % 2),
      star: star && i % 3 === 0,
    });
  }
}

const sameWord = (a: WordPair, b: WordPair) => a.en === b.en && a.pl === b.pl;

function queueReview(s: PlaySession, word: WordPair, from: Challenge): void {
  const slot = s.level.challenges.find((c) => c.review && !c.solved && c.triggerX > from.endX && c.triggerX > s.body.x + 200);
  if (!slot) return;
  slot.review = false;
  if (sameWord(slot.word, word)) return;
  retargetChallenge(slot, word, s.pool, s.mode, s.rng, s.level.theme.bird);
}

function succeed(s: PlaySession, ch: Challenge, x: number, y: number): void {
  if (ch.solved) return;
  ch.solved = true;
  const st = s.stats;
  st.correct += 1;
  st.attempts += 1;
  st.streak += 1;
  st.bestStreak = Math.max(st.bestStreak, st.streak);
  st.score += 100 + st.streak * 20;
  st.progress += 1;
  st.coins += 3;
  s.flow = FLOW_MS / 1000;
  s.streakT = 1.4;
  if (!ch.failedOnce && !st.missed.some((w) => sameWord(w, ch.word)) && !st.mastered.some((w) => sameWord(w, ch.word))) st.mastered.push(ch.word);
  s.toast = { text: `✓ ${ch.word.en.toUpperCase()} — ${ch.word.pl.toUpperCase()}`, life: TOAST_MS / 1000 };
  speakEnglish(ch.word.en);
  sfx.correct();
  burst(s, x, y, [P.GOLD, P.GOLD_LT, P.GREEN_LT], 14, true);
  if (ch.kind === "bridge") {
    ch.bridgeBuilt = 0;
    sfx.bridge();
  }
  if (ch.kind === "stomp") {
    s.body.vy = STOMP_BOUNCE;
    s.body.onGround = false;
    s.body.jumping = false;
    sfx.stomp();
  }
}

function fail(s: PlaySession, ch: Challenge, x: number, y: number): void {
  s.stats.attempts += 1;
  s.stats.streak = 0;
  s.flow = 0;
  if (!ch.failedOnce) queueReview(s, ch.word, ch);
  ch.failedOnce = true;
  if (!s.stats.missed.some((w) => sameWord(w, ch.word))) s.stats.missed.push(ch.word);
  s.stats.mastered = s.stats.mastered.filter((w) => !sameWord(w, ch.word));
  sfx.wrong();
  burst(s, x, y, [P.GREY, P.GREY_DK], 6);
}

function respawn(s: PlaySession): void {
  // Never soft-lock: a bridge the player fell through twice gets built anyway.
  const gap = s.level.challenges.find((c) => c.kind === "bridge" && !c.solved && s.body.x > c.gapX - 12 && s.body.x < c.gapX + c.gapW);
  if (gap) {
    if (gap.failedOnce && gap.signs.every((sg) => sg.grey || sg.correct)) {
      gap.solved = true;
      gap.bridgeBuilt = 0;
    } else if (gap.failedOnce) {
      gap.signs.forEach((sg) => {
        if (!sg.correct) sg.grey = true;
      });
    } else {
      fail(s, gap, s.body.x, GROUND_Y);
    }
  }
  burst(s, s.body.x + 5, s.body.y + 10, [P.WATER_HI, P.WATER_LT], 12);
  s.body.x = s.checkpointX;
  s.body.y = GROUND_Y - PLAYER_H;
  s.body.vx = 0;
  s.body.vy = 0;
  s.body.jumping = false;
  s.invuln = 1.2;
  s.stats.hearts -= 1;
  if (s.stats.hearts <= 0) s.stats.hearts = 3;
  s.stats.streak = 0;
  sfx.hurt();
}

export function updatePlay(s: PlaySession, input: InputState, dt: number): SummaryData | null {
  s.time += dt;
  s.anim += dt;
  s.banner = Math.max(0, s.banner - dt);
  s.invuln = Math.max(0, s.invuln - dt);
  s.flow = Math.max(0, s.flow - dt);
  s.streakT = Math.max(0, s.streakT - dt);
  if (s.toast) {
    s.toast.life -= dt;
    if (s.toast.life <= 0) s.toast = null;
  }
  for (const p of s.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 120 * dt;
  }
  s.particles = s.particles.filter((p) => p.life > 0);

  if (s.finished) {
    s.finishT += dt;
    s.body.vx = 0;
    updateBody(s.body, dt, false, false, false, false, false, s.level.platforms, 1);
    if (s.finishT >= FINISH_MS / 1000) {
      const acc = s.stats.attempts === 0 ? 0 : s.stats.correct / s.stats.attempts;
      const stars = acc >= 0.9 ? 3 : acc >= 0.7 ? 2 : 1;
      return { levelId: s.level.theme.id, stars, stats: s.stats, reviewMode: s.reviewMode };
    }
    return null;
  }

  if (input.back || (input.click && hit(input.clickX, input.clickY, MAP_BUTTON.x, MAP_BUTTON.y, MAP_BUTTON.w, MAP_BUTTON.h))) {
    s.exitToMap = true;
    return null;
  }

  const b = s.body;
  const wasGround = b.onGround;
  const prevTop = b.y;
  const prevBottom = b.y + b.h;
  const platforms = s.level.platforms.filter((p) => p.w > 0);
  const move = updateBody(b, dt, input.left, input.right, input.jump, input.jumpPressed, input.jumpReleased, platforms, s.flow > 0 ? FLOW_BOOST : 1);
  if (input.jumpPressed && b.vy < -250 && b.jumping) sfx.jump();
  if (move.landedSpring) {
    sfx.spring();
    const sp = platforms.find((p) => p.kind === "spring" && b.x + b.w > p.x && b.x < p.x + p.w);
    if (sp) sp.squash = 0.25;
  } else if (move.landed && !wasGround) sfx.land();
  for (const p of s.level.platforms) if (p.squash) p.squash = Math.max(0, p.squash - dt);

  if (b.x < 0) b.x = 0;
  if (b.x > s.level.width - b.w) b.x = s.level.width - b.w;

  if (inWater(b, s.level.platforms)) respawn(s);

  for (const cp of s.level.checkpoints) {
    if (b.x > cp && cp > s.checkpointX && b.onGround) {
      s.checkpointX = cp;
      sfx.checkpoint();
      burst(s, cp + 10, GROUND_Y - 30, [P.GOLD, P.WHITE], 8);
    }
  }

  for (const c of s.level.coins) {
    if (c.taken || !aabb(bodyRect(b), c)) continue;
    c.taken = true;
    s.stats.coins += 1;
    s.stats.score += 10;
    sfx.coin();
    burst(s, c.x + 3, c.y + 4, [P.GOLD_LT], 4);
  }

  if (s.flow > 0 && Math.abs(b.vx) > 10 && Math.random() < 0.5) {
    s.particles.push({ x: b.x + (b.facing > 0 ? -2 : b.w + 2), y: b.y + 6 + Math.random() * 14, vx: -b.facing * 20, vy: 0, life: 0.25, max: 0.25, color: P.GOLD_LT, size: 1 });
  }

  // Prompt
  let active: Challenge | null = null;
  for (const ch of s.level.challenges) {
    if (ch.solved) continue;
    if (b.x + b.w >= ch.promptX && b.x <= ch.endX + 10) {
      active = ch;
      break;
    }
  }
  s.active = active;
  if (active) {
    s.prompt = promptOf(active.word, s.mode);
    s.promptWord = active.word;
    if (!active.spoken) {
      active.spoken = true;
      if (s.mode !== "pl-en") speakEnglish(active.word.en);
    }
  } else {
    s.prompt = "";
    s.promptWord = null;
  }
  const sr = s.speakerRect;
  if (s.promptWord && (input.replay || (input.click && hit(input.clickX, input.clickY, sr.x, sr.y, sr.w, sr.h)))) {
    speakEnglish(s.promptWord.en);
  }

  for (const ch of s.level.challenges) {
    for (const sg of ch.signs) {
      sg.glow = Math.max(0, sg.glow - dt);
      sg.bump = Math.max(0, sg.bump - dt);
    }
    for (const bd of ch.birds) if (bd.stomped) bd.fly += dt;

    if (ch.kind === "bridge" && ch.solved) {
      const total = bridgeBlocks(ch);
      if (ch.bridgeBuilt < total) {
        const before = Math.floor(ch.bridgeBuilt);
        // keep the bridge a few blocks ahead of the player's feet
        const ahead = Math.ceil((b.x + b.w - ch.gapX) / 8) + 4;
        ch.bridgeBuilt = Math.min(total, Math.max(ch.bridgeBuilt + dt * 9, Math.min(ahead, ch.bridgeBuilt + dt * 30)));
        if (Math.floor(ch.bridgeBuilt) !== before && Math.floor(ch.bridgeBuilt) % 2 === 0) sfx.bridge();
      }
    }

    if (ch.kind === "stomp") {
      for (const bd of ch.birds) {
        if (bd.stomped) continue;
        bd.x += bd.dir * 14 * dt;
        if (bd.x <= bd.minX) {
          bd.x = bd.minX;
          bd.dir = 1;
        } else if (bd.x >= bd.maxX) {
          bd.x = bd.maxX;
          bd.dir = -1;
        }
      }
    }

    if (ch.solved) continue;

    for (const sg of ch.signs) {
      if (sg.grey) continue;
      const bottom = sg.y + sg.h;
      const overlapX = b.x + b.w > sg.x + 1 && b.x < sg.x + sg.w - 1;
      if (overlapX && b.vy < 0 && prevTop >= bottom - 2 && b.y <= bottom) {
        b.y = bottom;
        b.vy = 60;
        b.jumping = false;
        sg.bump = 0.2;
        if (sg.correct) {
          sg.glow = 1.2;
          succeed(s, ch, sg.x + sg.w / 2, sg.y + sg.h / 2);
        } else {
          sg.grey = true;
          fail(s, ch, sg.x + sg.w / 2, sg.y + sg.h / 2);
        }
        break;
      }
    }

    for (const bd of ch.birds) {
      if (bd.stomped || bd.grey) continue;
      if (!aabb(bodyRect(b), { x: bd.x - 2, y: bd.y - 2, w: bd.w + 4, h: bd.h + 2 })) continue;
      if (b.vy <= 0 || prevBottom > bd.y + 6) continue;
      if (bd.correct) {
        bd.stomped = true;
        succeed(s, ch, bd.x + bd.w / 2, bd.y);
      } else {
        bd.grey = true;
        fail(s, ch, bd.x + bd.w / 2, bd.y);
        b.vy = -200;
        b.jumping = false;
      }
      break;
    }
  }

  syncBridges(s.level);

  const targetCam = Math.max(0, Math.min(s.level.width - VIEW_W, b.x - 150));
  s.cam += (targetCam - s.cam) * Math.min(1, dt * 7);
  if (Math.abs(targetCam - s.cam) > 200) s.cam = targetCam;

  if (b.x >= s.level.finishX) {
    s.finished = true;
    s.finishT = 0;
    s.active = null;
    s.prompt = "";
    s.promptWord = null;
    sfx.finish();
    speakEnglish(s.level.theme.npcLine);
    burst(s, s.level.finishX + 20, GROUND_Y - 60, [P.GOLD, P.RED_LT, P.GREEN_LT, P.WHITE], 24, true);
  }
  return null;
}
