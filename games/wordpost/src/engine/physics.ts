import {
  COYOTE_MS,
  GRAVITY,
  JUMP_BUFFER_MS,
  JUMP_CUT,
  JUMP_VELOCITY,
  MAX_FALL,
  MOVE_SPEED,
  PLAYER_H,
  PLAYER_W,
  SPRING_VELOCITY,
} from "../constants";
import type { Platform, Rect } from "../types";

export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  onGround: boolean;
  facing: 1 | -1;
  coyote: number;
  jumpBuf: number;
  jumping: boolean;
  springLock: number;
}

export function makeBody(x: number, y: number): Body {
  return {
    x,
    y,
    vx: 0,
    vy: 0,
    w: PLAYER_W,
    h: PLAYER_H,
    onGround: false,
    facing: 1,
    coyote: 0,
    jumpBuf: 0,
    jumping: false,
    springLock: 0,
  };
}

export function aabb(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export function bodyRect(b: Body): Rect {
  return { x: b.x, y: b.y, w: b.w, h: b.h };
}

export function updateBody(
  b: Body,
  dt: number,
  left: boolean,
  right: boolean,
  jumpHeld: boolean,
  jumpPressed: boolean,
  jumpReleased: boolean,
  platforms: Platform[],
  speedMul: number,
): { landedSpring: boolean; landed: boolean } {
  if (left && !right) {
    b.vx = -MOVE_SPEED * speedMul;
    b.facing = -1;
  } else if (right && !left) {
    b.vx = MOVE_SPEED * speedMul;
    b.facing = 1;
  } else {
    b.vx *= Math.pow(0.0008, dt);
    if (Math.abs(b.vx) < 4) b.vx = 0;
  }

  if (jumpPressed) b.jumpBuf = JUMP_BUFFER_MS / 1000;
  else b.jumpBuf = Math.max(0, b.jumpBuf - dt);

  if (b.onGround) b.coyote = COYOTE_MS / 1000;
  else b.coyote = Math.max(0, b.coyote - dt);

  if (b.jumpBuf > 0 && b.coyote > 0) {
    b.vy = JUMP_VELOCITY;
    b.jumping = true;
    b.onGround = false;
    b.coyote = 0;
    b.jumpBuf = 0;
  }

  if (jumpReleased && b.jumping && b.vy < 0) {
    b.vy *= JUMP_CUT;
    b.jumping = false;
  }
  if (!jumpHeld && b.vy < 0 && b.jumping) {
    b.vy *= 1 - (1 - JUMP_CUT) * Math.min(1, dt * 18);
  }

  b.vy = Math.min(MAX_FALL, b.vy + GRAVITY * dt);
  b.springLock = Math.max(0, b.springLock - dt);

  const prevY = b.y;
  b.x += b.vx * dt;
  resolveX(b, platforms);
  b.y += b.vy * dt;
  const result = resolveY(b, platforms, prevY);
  return result;
}

function resolveX(b: Body, platforms: Platform[]): void {
  for (const p of platforms) {
    if (p.kind !== "solid") continue;
    if (!aabb(bodyRect(b), p)) continue;
    if (b.vx > 0) b.x = p.x - b.w;
    else if (b.vx < 0) b.x = p.x + p.w;
    b.vx = 0;
  }
}

function resolveY(b: Body, platforms: Platform[], prevY: number): { landedSpring: boolean; landed: boolean } {
  let landedSpring = false;
  let landed = false;
  b.onGround = false;
  for (const p of platforms) {
    if (p.kind === "water") continue;
    if (!aabb(bodyRect(b), p)) continue;
    if (p.kind !== "solid") {
      const wasAbove = prevY + b.h <= p.y + 2;
      if (!(b.vy >= 0 && wasAbove)) continue;
    }
    if (b.vy > 0) {
      b.y = p.y - b.h;
      b.vy = 0;
      b.onGround = true;
      b.jumping = false;
      landed = true;
      if (p.kind === "spring" && b.springLock <= 0) {
        b.vy = SPRING_VELOCITY;
        b.onGround = false;
        b.springLock = 0.18;
        landedSpring = true;
      }
    } else if (b.vy < 0 && p.kind === "solid") {
      b.y = p.y + p.h;
      b.vy = 0;
    }
  }
  return { landedSpring, landed };
}

export function inWater(b: Body, platforms: Platform[]): boolean {
  const feet = { x: b.x + 2, y: b.y + b.h - 2, w: b.w - 4, h: 4 };
  for (const p of platforms) {
    if (p.kind === "water" && aabb(feet, p)) return true;
  }
  return b.y > 268;
}
