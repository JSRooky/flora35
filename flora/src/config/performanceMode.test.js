import {
  PERFORMANCE_MODES,
  PERFORMANCE_MODE_STORAGE_KEY,
  applyPerformanceMode,
  isLowPerformanceMode,
  loadPerformanceMode,
  normalizePerformanceMode,
  savePerformanceMode,
  shouldEnableLowPerformanceFromFrames
} from "./performanceMode";

describe("performanceMode", () => {
  beforeEach(() => {
    window.localStorage.clear();
    delete document.documentElement.dataset.floraPerf;
  });

  test("нормализует неизвестные значения в обычный режим", () => {
    expect(normalizePerformanceMode("low")).toBe(PERFORMANCE_MODES.LOW);
    expect(normalizePerformanceMode("auto")).toBe(PERFORMANCE_MODES.AUTO);
    expect(normalizePerformanceMode(null)).toBe(PERFORMANCE_MODES.AUTO);
    expect(normalizePerformanceMode("что-то ещё")).toBe(PERFORMANCE_MODES.AUTO);
  });

  test("без сохранённого значения возвращает обычный режим", () => {
    expect(loadPerformanceMode()).toBe(PERFORMANCE_MODES.AUTO);
  });

  test("сохраняет и читает режим", () => {
    savePerformanceMode(PERFORMANCE_MODES.LOW);

    expect(window.localStorage.getItem(PERFORMANCE_MODE_STORAGE_KEY)).toBe(PERFORMANCE_MODES.LOW);
    expect(loadPerformanceMode()).toBe(PERFORMANCE_MODES.LOW);
  });

  test("применяет и снимает атрибут на <html>", () => {
    applyPerformanceMode(PERFORMANCE_MODES.LOW);
    expect(document.documentElement.dataset.floraPerf).toBe("low");

    applyPerformanceMode(PERFORMANCE_MODES.AUTO);
    expect(document.documentElement.dataset.floraPerf).toBeUndefined();
  });

  test("isLowPerformanceMode согласован с нормализацией", () => {
    expect(isLowPerformanceMode(PERFORMANCE_MODES.LOW)).toBe(true);
    expect(isLowPerformanceMode(PERFORMANCE_MODES.AUTO)).toBe(false);
    expect(isLowPerformanceMode(undefined)).toBe(false);
  });

  test("включает облегчённый режим только после устойчивой серии медленных кадров", () => {
    const fast = Array.from({ length: 90 }, () => 16);
    const mixed = Array.from({ length: 90 }, (_, index) => (index < 40 ? 36 : 16));
    const slow = Array.from({ length: 90 }, () => 36);

    expect(shouldEnableLowPerformanceFromFrames(fast)).toBe(false);
    expect(shouldEnableLowPerformanceFromFrames(mixed)).toBe(false);
    expect(shouldEnableLowPerformanceFromFrames(slow.slice(0, 40))).toBe(false);
    expect(shouldEnableLowPerformanceFromFrames(slow)).toBe(true);
  });
});
