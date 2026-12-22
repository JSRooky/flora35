import { isNewYearTestEveEnabled, shouldUseNewYearPreviewClock } from "./newYearMode";
import { getNewYearRealtimeTestDate } from "./newYearTime";

export const NEW_YEAR_DAY_MS = 24 * 60 * 60 * 1000;

export const NEW_YEAR_TIME_SCALE_OPTIONS = [
  { id: "real", label: "Обычно", dayDurationMs: NEW_YEAR_DAY_MS },
  { id: "20", label: "20 мин", dayDurationMs: 20 * 60 * 1000 },
  { id: "15", label: "15 мин", dayDurationMs: 15 * 60 * 1000 },
  { id: "10", label: "10 мин", dayDurationMs: 10 * 60 * 1000 },
  { id: "5", label: "5 мин", dayDurationMs: 5 * 60 * 1000 },
  { id: "2", label: "2 мин", dayDurationMs: 2 * 60 * 1000 }
];

const listeners = new Set();

let realAnchorMs = Date.now();
let simAnchorMs = realAnchorMs;
let dayDurationMs = NEW_YEAR_DAY_MS;
let scaleId = "real";
let configured = false;

function speed() {
  return NEW_YEAR_DAY_MS / dayDurationMs;
}

function notify() {
  listeners.forEach((listener) => listener());
}

export function configureNewYearClock({
  testEve = false,
  now = Date.now()
} = {}) {
  const realDate = new Date(now);
  realAnchorMs = now;
  simAnchorMs = (testEve ? getNewYearRealtimeTestDate(realDate) : realDate).getTime();
  dayDurationMs = NEW_YEAR_DAY_MS;
  scaleId = "real";
  configured = true;
  notify();
}

export function ensureNewYearClockConfigured() {
  if (configured) {
    return;
  }
  configureNewYearClock({
    testEve: isNewYearTestEveEnabled() && !shouldUseNewYearPreviewClock()
  });
}

export function getNewYearClockDate(now = Date.now()) {
  return new Date(simAnchorMs + (now - realAnchorMs) * speed());
}

export function getNewYearClockSpeed() {
  return speed();
}

export function getNewYearTimeScaleId() {
  return scaleId;
}

export function isNewYearClockAccelerated() {
  return dayDurationMs < NEW_YEAR_DAY_MS;
}

export function setNewYearTimeScale(nextScaleId, now = Date.now()) {
  const option =
    NEW_YEAR_TIME_SCALE_OPTIONS.find((item) => item.id === nextScaleId) ||
    NEW_YEAR_TIME_SCALE_OPTIONS[0];
  const current = getNewYearClockDate(now);
  realAnchorMs = now;
  simAnchorMs = current.getTime();
  dayDurationMs = option.dayDurationMs;
  scaleId = option.id;
  notify();
  return option.id;
}

export function subscribeNewYearClock(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
