let soundOn = true;
let voicesReady = false;

export function setSpeechEnabled(on: boolean): void {
  soundOn = on;
  if (!on && "speechSynthesis" in window) window.speechSynthesis.cancel();
}

function pickVoice(): SpeechSynthesisVoice | null {
  if (!("speechSynthesis" in window)) return null;
  const voices = window.speechSynthesis.getVoices();
  if (voices.length > 0) voicesReady = true;
  return (
    voices.find((v) => v.lang === "en-GB") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en-gb")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en-us")) ??
    voices.find((v) => v.lang.toLowerCase().startsWith("en")) ??
    null
  );
}

export function speechAvailable(): boolean {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

export function speakEnglish(text: string): void {
  if (!soundOn || !speechAvailable()) return;
  try {
    const u = new SpeechSynthesisUtterance(text);
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.lang = voice?.lang.startsWith("en") ? voice.lang : "en-GB";
    u.rate = 0.92;
    u.pitch = 1;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(u);
  } catch {
    /* ignore missing speech */
  }
}

export function warmVoices(): void {
  if (!speechAvailable()) return;
  pickVoice();
  window.speechSynthesis.addEventListener("voiceschanged", () => {
    voicesReady = true;
    pickVoice();
  });
  void voicesReady;
}
