/**
 * Режим работы интерфейса: обычный и «для слабых ПК».
 *
 * В режиме `low` отключается самая дорогая графика (размытие подложки,
 * анимации, переходы, тени панелей — см. styles/panelMetrics.css) и подсказки
 * при наведении на точки. Данные и логика не меняются.
 *
 * Значение хранится в localStorage; модуль не имеет побочных эффектов при импорте,
 * поэтому его можно тестировать без браузера.
 */

export const PERFORMANCE_MODES = {
  AUTO: "auto",
  LOW: "low"
};

export const PERFORMANCE_MODE_STORAGE_KEY = "flora35-performance-mode-v2";

export const PERFORMANCE_MODE_OPTIONS = [
  {
    id: PERFORMANCE_MODES.AUTO,
    label: "Обычный",
    hint: "Размытие, анимации и подсказки при наведении включены."
  },
  {
    id: PERFORMANCE_MODES.LOW,
    label: "Для слабых ПК",
    hint: "Без размытия, анимаций и подсказок — быстрее на слабой графике."
  }
];

export function normalizePerformanceMode(mode) {
  return mode === PERFORMANCE_MODES.LOW ? PERFORMANCE_MODES.LOW : PERFORMANCE_MODES.AUTO;
}

export function loadPerformanceMode() {
  if (typeof window === "undefined" || !window.localStorage) {
    return PERFORMANCE_MODES.AUTO;
  }

  try {
    return normalizePerformanceMode(window.localStorage.getItem(PERFORMANCE_MODE_STORAGE_KEY));
  } catch {
    return PERFORMANCE_MODES.AUTO;
  }
}

export function savePerformanceMode(mode) {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }

  try {
    window.localStorage.setItem(PERFORMANCE_MODE_STORAGE_KEY, normalizePerformanceMode(mode));
  } catch {
    // localStorage может быть недоступен — режим просто не сохранится между сессиями.
  }
}

/** Проставляет `data-flora-perf="low"` на <html>, чтобы включить CSS-правила. */
export function applyPerformanceMode(mode) {
  if (typeof document === "undefined") {
    return;
  }

  const root = document.documentElement;
  if (!root) {
    return;
  }

  if (normalizePerformanceMode(mode) === PERFORMANCE_MODES.LOW) {
    root.dataset.floraPerf = "low";
  } else {
    delete root.dataset.floraPerf;
  }
}

export function isLowPerformanceMode(mode) {
  return normalizePerformanceMode(mode) === PERFORMANCE_MODES.LOW;
}

/** Кадр длиннее этого порога считаем медленным: около 31 кадра в секунду. */
export const FRAME_BUDGET_SLOW_MS = 32;
export const FRAME_BUDGET_SAMPLE_COUNT = 90;
export const FRAME_BUDGET_SLOW_RATIO = 0.7;
export const FRAME_BUDGET_WARMUP_MS = 4000;

export function shouldEnableLowPerformanceFromFrames(
  frameDurationsMs,
  {
    slowMs = FRAME_BUDGET_SLOW_MS,
    slowRatio = FRAME_BUDGET_SLOW_RATIO,
    sampleCount = FRAME_BUDGET_SAMPLE_COUNT
  } = {}
) {
  if (!Array.isArray(frameDurationsMs) || frameDurationsMs.length < sampleCount) {
    return false;
  }

  const windowFrames = frameDurationsMs.slice(-sampleCount);
  const slowFrames = windowFrames.filter((duration) => duration >= slowMs).length;
  return slowFrames / windowFrames.length >= slowRatio;
}

/**
 * Следит за длительностью кадров и один раз вызывает onSlow,
 * если отрисовка стабильно не укладывается в бюджет.
 */
export function startFrameBudgetWatch(onSlow, options = {}) {
  if (
    typeof window === "undefined" ||
    typeof window.requestAnimationFrame !== "function" ||
    typeof onSlow !== "function"
  ) {
    return () => {};
  }

  const warmupMs = options.warmupMs ?? FRAME_BUDGET_WARMUP_MS;
  const startedAt = window.performance?.now?.() ?? Date.now();
  const samples = [];
  let frameId = 0;
  let lastFrameAt = 0;
  let stopped = false;

  const tick = (now) => {
    if (stopped) {
      return;
    }

    if (typeof document !== "undefined" && document.hidden) {
      lastFrameAt = now;
      frameId = window.requestAnimationFrame(tick);
      return;
    }

    if (lastFrameAt > 0 && now - startedAt >= warmupMs) {
      samples.push(now - lastFrameAt);
      if (samples.length > FRAME_BUDGET_SAMPLE_COUNT) {
        samples.shift();
      }
      if (shouldEnableLowPerformanceFromFrames(samples, options)) {
        stopped = true;
        onSlow();
        return;
      }
    }

    lastFrameAt = now;
    frameId = window.requestAnimationFrame(tick);
  };

  frameId = window.requestAnimationFrame(tick);
  return () => {
    stopped = true;
    if (frameId) {
      window.cancelAnimationFrame(frameId);
      frameId = 0;
    }
  };
}
