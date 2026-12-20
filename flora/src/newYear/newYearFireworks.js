import { Fireworks } from "fireworks-js";

export const CITY_FIREWORKS_MS = 6500;
export const CARD_FIREWORKS_MS = 5200;
export const CITY_FIREWORKS_WIDTH = 240;
export const CITY_FIREWORKS_HEIGHT = 220;
export const CITY_FIREWORKS_LAUNCH_ABOVE_PX = 12;

const CITY_FIREWORKS_OPTIONS = {
  autoresize: true,
  opacity: 0.28,
  acceleration: 1.02,
  friction: 0.96,
  gravity: 1.35,
  particles: 42,
  traceLength: 3,
  traceSpeed: 8,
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
  mouse: { click: false, move: false, max: 1 }
};

const CARD_FIREWORKS_OPTIONS = {
  ...CITY_FIREWORKS_OPTIONS,
  opacity: 0.22,
  particles: 28,
  intensity: 16,
  traceSpeed: 6,
  gravity: 1.15,
  delay: { min: 14, max: 28 },
  brightness: { min: 60, max: 90 }
};

export function prefersReducedFireworksMotion() {
  return Boolean(
    typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches
  );
}

export function createFireworksShow(container, options = CITY_FIREWORKS_OPTIONS) {
  if (!container || prefersReducedFireworksMotion()) {
    return null;
  }

  try {
    const fireworks = new Fireworks(container, options);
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

export function cityFireworksOptions() {
  return CITY_FIREWORKS_OPTIONS;
}

export function cardFireworksOptions() {
  return CARD_FIREWORKS_OPTIONS;
}
