import { isNewYearLayerActive } from "./newYearTime";

/**
 * Новогодний режим без UI стандартной работы с картой.
 * Включается вместе со слоем с 00:01 31 декабря до 08:00 1 января по Москве.
 */
export function isNewYearPresentationMode(date = new Date()) {
  return isNewYearLayerActive(date);
}
