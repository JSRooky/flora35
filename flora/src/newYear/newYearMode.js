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

export function isNewYearModeForced(search = currentSearch()) {
  return readSearchParam(search, "newYearMode") === "1";
}

export function isNewYearModeDisabled(search = currentSearch()) {
  return readSearchParam(search, "newYearMode") === "0";
}

/**
 * Ускоренные часы превью: обычное превью, либо новогодний режим вне праздничного окна.
 * В самом окне режим идёт по настоящему времени.
 */
export function shouldUseNewYearPreviewClock({
  search = currentSearch(),
  date = new Date(),
  envPreview = process.env.REACT_APP_NEW_YEAR_PREVIEW
} = {}) {
  if (isNewYearPreviewEnabled(search, envPreview)) {
    return true;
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
  envPreview = process.env.REACT_APP_NEW_YEAR_PREVIEW
} = {}) {
  if (isNewYearModeDisabled(search)) {
    return false;
  }
  if (isNewYearModeForced(search) || isNewYearPreviewEnabled(search, envPreview)) {
    return true;
  }
  return isNewYearLayerActive(date);
}
