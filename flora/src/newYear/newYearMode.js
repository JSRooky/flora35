import { isNewYearLayerActive } from "./newYearTime";

function readSearchParam(search, name) {
  const query = typeof search === "string" ? search : "";
  const normalized = query.startsWith("?") ? query.slice(1) : query;
  return new URLSearchParams(normalized).get(name);
}

function currentSearch() {
  return typeof window !== "undefined" ? window.location.search : "";
}

/** Превью прохода по поясам: `?newYearPreview=1`, либо локальный `REACT_APP_NEW_YEAR_PREVIEW=1`. */
export function isNewYearPreviewEnabled(
  search = currentSearch(),
  envPreview = process.env.REACT_APP_NEW_YEAR_PREVIEW
) {
  const previewParameter = readSearchParam(search, "newYearPreview");
  if (previewParameter === "1") {
    return true;
  }
  if (previewParameter === "0") {
    return false;
  }
  return envPreview === "1";
}

/** Тестовое 31 декабря с обычным ходом часов: `?newYearEve=1`, либо `REACT_APP_NEW_YEAR_TEST_EVE=1`. */
export function isNewYearTestEveEnabled(
  search = currentSearch(),
  envTestEve = process.env.REACT_APP_NEW_YEAR_TEST_EVE
) {
  const testEveParameter = readSearchParam(search, "newYearEve");
  if (testEveParameter === "1") {
    return true;
  }
  if (testEveParameter === "0") {
    return false;
  }
  return envTestEve === "1";
}

export function isNewYearModeForced(search = currentSearch()) {
  return readSearchParam(search, "newYearMode") === "1";
}

export function isNewYearModeDisabled(search = currentSearch()) {
  return readSearchParam(search, "newYearMode") === "0";
}

/**
 * Ускоренные часы превью: обычное превью, либо новогодний режим вне праздничного окна.
 * Тестовое 31 декабря и само праздничное окно идут по настоящему ходу часов.
 */
export function shouldUseNewYearPreviewClock({
  search = currentSearch(),
  date = new Date(),
  envPreview = process.env.REACT_APP_NEW_YEAR_PREVIEW,
  envTestEve = process.env.REACT_APP_NEW_YEAR_TEST_EVE
} = {}) {
  if (isNewYearPreviewEnabled(search, envPreview)) {
    return true;
  }
  if (isNewYearTestEveEnabled(search, envTestEve)) {
    return false;
  }
  return isNewYearModeForced(search) && !isNewYearLayerActive(date);
}

/**
 * Новогодний режим без UI стандартной работы с картой.
 * Включается вместе со слоем: превью, праздничное окно или `?newYearMode=1`.
 * `?newYearMode=0` оставляет обычный интерфейс.
 */
export function isNewYearPresentationMode({
  search = currentSearch(),
  date = new Date(),
  envPreview = process.env.REACT_APP_NEW_YEAR_PREVIEW,
  envTestEve = process.env.REACT_APP_NEW_YEAR_TEST_EVE
} = {}) {
  if (isNewYearModeDisabled(search)) {
    return false;
  }
  if (
    isNewYearModeForced(search) ||
    isNewYearPreviewEnabled(search, envPreview) ||
    isNewYearTestEveEnabled(search, envTestEve)
  ) {
    return true;
  }
  return isNewYearLayerActive(date);
}
