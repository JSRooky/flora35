import { Fireworks } from "fireworks-js";
import { resolveNewYearMediaUrl } from "./newYearPreload";

export const CITY_FIREWORKS_WIDTH = 240;
export const CITY_FIREWORKS_HEIGHT = 220;
export const CITY_FIREWORKS_LAUNCH_ABOVE_PX = 12;
export const FIREWORKS_MAIN_MS = 15000;
export const FIREWORKS_FADE_MS = 10000;
export const FIREWORKS_SHOW_MS = FIREWORKS_MAIN_MS + FIREWORKS_FADE_MS;

export function fireworksIntensityAt(
  elapsedMs,
  baseIntensity,
  showMs = FIREWORKS_SHOW_MS,
  fadeMs = FIREWORKS_FADE_MS
) {
  const fadeStartMs = showMs - fadeMs;
  if (elapsedMs <= fadeStartMs) {
    return baseIntensity;
  }
  if (elapsedMs >= showMs) {
    return 0;
  }
  return baseIntensity * ((showMs - elapsedMs) / fadeMs);
}

const FIREWORK_SOUND_FILES = ["explosion0.mp3", "explosion1.mp3", "explosion2.mp3"];

let audioUnlocked = false;

export function isNewYearAudioUnlocked() {
  return audioUnlocked;
}

export function unlockNewYearAudio() {
  if (audioUnlocked || typeof window === "undefined") {
    return;
  }
  audioUnlocked = true;
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return;
  }
  try {
    const context = new AudioContextClass();
    context.resume?.().finally(() => {
      context.close?.().catch(() => {});
    });
  } catch {
    // Жест уже отмечен: следующее шоу само откроет свой контекст.
  }
}

export function fireworkSoundUrls(publicUrl = process.env.PUBLIC_URL || "") {
  return FIREWORK_SOUND_FILES.map((file) => `${publicUrl}/audio/fireworks/${file}`);
}

const CITY_FIREWORKS_OPTIONS = {
  autoresize: true,
  opacity: 0.28,
  acceleration: 1.01,
  friction: 0.97,
  gravity: 1.15,
  particles: 42,
  traceLength: 3,
  traceSpeed: 5,
  explosion: 5,
  intensity: 22,
  flickering: 40,
  lineStyle: "round",
  hue: { min: 0, max: 360 },
  delay: { min: 16, max: 32 },
  rocketsPoint: { min: 50, max: 50 },
  brightness: { min: 55, max: 85 },
  decay: { min: 0.015, max: 0.03 },
  lineWidth: {
    explosion: { min: 1, max: 3 },
    trace: { min: 1, max: 2 }
  },
  mouse: { click: false, move: false, max: 1 },
  sound: {
    enabled: true,
        files: fireworkSoundUrls(),
    volume: { min: 3, max: 6 }
  }
};

const CARD_FIREWORKS_OPTIONS = {
  ...CITY_FIREWORKS_OPTIONS,
  opacity: 0.22,
  particles: 28,
  intensity: 16,
  traceSpeed: 4,
  gravity: 1,
  delay: { min: 14, max: 28 },
  brightness: { min: 60, max: 90 }
};

export function prefersReducedFireworksMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  );
}

export function pauseFireworksShow(show) {
  if (show?.isRunning) {
    show.pause();
  }
}

export function resumeFireworksShow(show) {
  if (show && !show.isRunning) {
    show.pause();
  }
}

export function createFireworksShow(container, options = CITY_FIREWORKS_OPTIONS) {
  if (!container || prefersReducedFireworksMotion()) {
    return null;
  }

  try {
    const fireworks = new Fireworks(container, {
      ...options,
      sound: {
        ...options.sound,
        enabled: Boolean(options.sound?.enabled) && isNewYearAudioUnlocked(),
        files: (options.sound?.files || fireworkSoundUrls()).map((url) => resolveNewYearMediaUrl(url))
      }
    });
    const canvas = container.querySelector("canvas");
    if (canvas) {
      canvas.style.display = "block";
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.pointerEvents = "none";
    }
    return fireworks;
  } catch {
    return null;
  }
}

export function cityFireworksScreenRect(point) {
  const left = point.x - CITY_FIREWORKS_WIDTH / 2;
  const top = point.y - CITY_FIREWORKS_LAUNCH_ABOVE_PX - CITY_FIREWORKS_HEIGHT;
  return {
    left,
    top,
    right: left + CITY_FIREWORKS_WIDTH,
    bottom: top + CITY_FIREWORKS_HEIGHT
  };
}

export function screenRectsOverlap(a, b) {
  return Boolean(
    a &&
      b &&
      a.left < b.right &&
      a.right > b.left &&
      a.top < b.bottom &&
      a.bottom > b.top
  );
}

export function cityFireworksOptions() {
  return CITY_FIREWORKS_OPTIONS;
}

export function cardFireworksOptions() {
  return CARD_FIREWORKS_OPTIONS;
}
