import "./style.css";
import { setSoundEnabled, sfx, unlockAudio } from "./audio/sfx";
import { setSpeechEnabled, warmVoices } from "./audio/speech";
import { GAME_TITLE, MAX_DT, VIEW_H, VIEW_W } from "./constants";
import { bindInput, readInput } from "./engine/input";
import { THEMES } from "./game/levels";
import { startPlay, updatePlay, type PlaySession } from "./game/play";
import { ctx2d } from "./render/pix";
import { drawMap, makeMapState, type MapState } from "./screens/map";
import { Menu } from "./screens/menu";
import { drawPlay } from "./screens/playView";
import { Summary } from "./screens/summary";
import { bestStars, loadSave, makePair, writeSave } from "./storage";
import type { LevelId, SaveData, ScreenId, SummaryData, WordPair } from "./types";
import { Gui } from "./ui/gui";
import { setupTouch } from "./ui/touch";
import { parseWordList } from "./vocab/parse";
import { defaultWords, pairsFromSet } from "./vocab/sets";

document.title = GAME_TITLE;

function need<T extends Element>(sel: string): T {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Brak elementu ${sel}`);
  return el;
}

const canvas = need<HTMLCanvasElement>("#game");
const stage = need<HTMLElement>("#stage");
const fields = need<HTMLElement>("#fields");
const touch = need<HTMLElement>("#touch");
const ctx = ctx2d(canvas);

bindInput(canvas);
const showTouch = setupTouch(touch);
warmVoices();

const save: SaveData = loadSave();
const persist = () => writeSave(save);

/** LingoSpark stores the loaded glossary in sessionStorage before opening the game. */
function importLingoSparkGlossary(): void {
  let raw = "";
  try {
    raw = sessionStorage.getItem("ls_shared_glossary") ?? "";
  } catch {
    return;
  }
  const words = parseWordList(raw);
  if (words.length < 3) return;
  save.words = words;
  save.settings.activeSetId = "custom";
  save.reviewIds = [];
  persist();
}
importLingoSparkGlossary();

type SavedListItem = { term?: string; definition?: string; def?: string };

function listLang(): "pl" | "en" {
  try {
    return localStorage.getItem("ls_lang") === "en" ? "en" : "pl";
  } catch {
    return "pl";
  }
}

function wordsFromSavedList(glossary: string, items?: SavedListItem[]): WordPair[] {
  const fromItems = (items ?? []).flatMap((item) => {
    const en = String(item.term ?? "").trim();
    const pl = String(item.definition ?? item.def ?? "").trim();
    return en && pl ? [makePair(en, pl)] : [];
  });
  return fromItems.length >= 3 ? fromItems : parseWordList(glossary);
}

function showListStatus(message: string): void {
  const host = document.querySelector<HTMLElement>("#wp-lists");
  if (!host) return;
  let note = host.querySelector<HTMLElement>(".wp-list-status");
  if (!note) {
    note = document.createElement("p");
    note.className = "wp-list-status";
    host.appendChild(note);
  }
  note.textContent = message;
}

function syncListPicker(): void {
  const host = document.querySelector<HTMLElement>("#wp-lists");
  if (host) host.hidden = screen !== "menu";
}

function mountWordpostLists(): void {
  const host = document.querySelector<HTMLElement>("#wp-lists");
  const api = (window as unknown as {
    LsWordLists?: {
      mount: (
        host: HTMLElement,
        options: {
          label?: string;
          onPick: (glossary: string, set: { id?: number; name?: string }, items: SavedListItem[]) => void;
        },
      ) => Promise<void>;
    };
  }).LsWordLists;
  if (!host || !api) return;
  const en = listLang() === "en";
  void api.mount(host, {
    label: en ? "Choose a saved list" : "Wybierz zapisaną listę",
    onPick: (glossary, set, items) => {
      const words = wordsFromSavedList(glossary, items);
      if (words.length < 3) {
        showListStatus(en ? "That list needs at least 3 word pairs." : "Ta lista potrzebuje co najmniej 3 par słówek.");
        return;
      }
      const lines = words.map((word) => `${word.en} = ${word.pl}`).join("\n");
      try { sessionStorage.setItem("ls_shared_glossary", lines); } catch { /* ignore */ }
      save.words = words;
      save.settings.activeSetId = "custom";
      save.reviewIds = [];
      persist();
      const name = String(set?.name || "").trim();
      const pairWord = words.length === 1 ? "para" : words.length < 5 ? "pary" : "par";
      showListStatus(en
        ? `Loaded ${words.length} pairs${name ? ` from ${name}` : ""}.`
        : `Wczytano ${words.length} ${pairWord}${name ? ` z listy ${name}` : ""}.`);
    },
  });
}
mountWordpostLists();

function applySound(): void {
  setSoundEnabled(save.settings.sound);
  setSpeechEnabled(save.settings.sound);
}
applySound();

let screen: ScreenId = "menu";
let time = 0;
let last = 0;
let play: PlaySession | null = null;
let summary: SummaryData | null = null;
let currentLevel: LevelId = 1;
let reviewPool: WordPair[] = [];
const menu = new Menu(fields);
let map: MapState = makeMapState(0);
let summaryView = new Summary();

function go(next: ScreenId): void {
  screen = next;
  menu.setVisible(next === "menu");
  showTouch(next === "play");
  syncListPicker();
  if (next !== "play") play = null;
}

function openMap(index = currentLevel - 1): void {
  map = makeMapState(index);
  go("map");
}

function nextLevel(): LevelId {
  for (const id of [1, 2, 3, 4, 5, 6] as const) {
    if (bestStars(save.deliveries, id) === 0) return id;
  }
  return 1;
}

function beginLevel(levelId: LevelId, review: WordPair[] = []): void {
  currentLevel = levelId;
  reviewPool = review;
  const pool = save.words.length ? save.words : defaultWords();
  play = startPlay(levelId, save.settings.character, save.settings.mode, pool, review);
  go("play");
}

function finishToSummary(data: SummaryData): void {
  summary = data;
  summaryView = new Summary();
  save.deliveries.push({
    levelId: data.levelId,
    stars: data.stars,
    score: data.stats.score,
    accuracy: data.stats.attempts === 0 ? 0 : data.stats.correct / data.stats.attempts,
    bestStreak: data.stats.bestStreak,
    at: Date.now(),
  });
  save.deliveries = save.deliveries.slice(-100);
  save.reviewIds = data.stats.missed.map((w) => w.id);
  persist();
  go("summary");
}

function loadDistrictWords(levelId: LevelId): void {
  const id = THEMES[levelId].setId;
  save.words = pairsFromSet(id);
  save.settings.activeSetId = id;
  persist();
}

function applyScale(): void {
  const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  const scale = fit > 0 ? fit : 1;
  stage.style.width = `${Math.round(VIEW_W * scale)}px`;
  stage.style.height = `${Math.round(VIEW_H * scale)}px`;
}
window.addEventListener("resize", applyScale);
window.addEventListener("pointerdown", () => unlockAudio());
window.addEventListener("keydown", () => unlockAudio());
applyScale();
go("menu");

function frame(now: number): void {
  const raw = last === 0 ? 0 : (now - last) / 1000;
  last = now;
  const dt = Math.max(0, Math.min(raw, MAX_DT));
  time += dt;
  const input = readInput();
  ctx.imageSmoothingEnabled = false;
  const g = new Gui(ctx, input);

  if (screen === "menu") {
    const a = menu.draw(g, save, time, dt, nextLevel());
    if (a.type === "changed") persist();
    else if (a.type === "sound") {
      save.settings.sound = !save.settings.sound;
      applySound();
      if (save.settings.sound) sfx.ui();
      persist();
    } else if (a.type === "map") openMap(nextLevel() - 1);
    else if (a.type === "quick") beginLevel(nextLevel());
  } else if (screen === "map") {
    const a = drawMap(g, map, save, time, dt);
    if (a.type === "menu") go("menu");
    else if (a.type === "load") loadDistrictWords(a.level);
    else if (a.type === "start") beginLevel(a.level);
  } else if (screen === "play" && play) {
    const done = updatePlay(play, input, dt);
    if (play.exitToMap) openMap();
    else {
      drawPlay(ctx, play, input);
      if (done) finishToSummary(done);
    }
  } else if (screen === "summary" && summary) {
    const a = summaryView.draw(g, summary, save.settings.character, time, dt);
    if (a === "review") beginLevel(currentLevel, summary.stats.missed);
    else if (a === "next") {
      if (currentLevel < 6) beginLevel((currentLevel + 1) as LevelId);
      else openMap(5);
    } else if (a === "again") beginLevel(currentLevel, reviewPool);
    else if (a === "map") openMap();
    else if (a === "words") go("menu");
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

declare global {
  interface Window {
    __kurier?: {
      screen: () => ScreenId;
      play: () => PlaySession | null;
      save: () => SaveData;
      map: () => MapState;
      start: (level: LevelId) => void;
      reloadLists: () => void;
    };
  }
}

window.__kurier = {
  screen: () => screen,
  play: () => play,
  save: () => save,
  map: () => map,
  start: (level) => beginLevel(level),
  reloadLists: () => mountWordpostLists(),
};
