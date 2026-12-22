const MOBILE_UA =
  /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile/i;

function readSearchFlag(search, name) {
  const query = typeof search === "string" ? search : "";
  const normalized = query.startsWith("?") ? query.slice(1) : query;
  return new URLSearchParams(normalized).get(name);
}

/**
 * Мобильный новогодний интерфейс: телефон или планшет, либо узкий сенсорный экран.
 * `?newYearMobile=1` и `?newYearMobile=0` принудительно включают и выключают режим.
 */
export function isNewYearMobileDevice({
  userAgent = typeof navigator !== "undefined" ? navigator.userAgent : "",
  maxTouchPoints = typeof navigator !== "undefined" ? navigator.maxTouchPoints : 0,
  matchMedia = typeof window !== "undefined" ? window.matchMedia?.bind(window) : null,
  search = typeof window !== "undefined" ? window.location.search : ""
} = {}) {
  const flag = readSearchFlag(search, "newYearMobile");
  if (flag === "1") {
    return true;
  }
  if (flag === "0") {
    return false;
  }

  if (MOBILE_UA.test(userAgent)) {
    return true;
  }

  const coarse = Boolean(matchMedia?.("(pointer: coarse)")?.matches);
  const noHover = Boolean(matchMedia?.("(hover: none)")?.matches);
  if (coarse && noHover) {
    return true;
  }

  // iPadOS часто представляется как Macintosh, но остаётся сенсорным.
  return Boolean(maxTouchPoints > 1 && /Macintosh/i.test(userAgent) && coarse);
}

export function applyNewYearMobileDataset(enabled) {
  if (typeof document === "undefined" || !document.documentElement) {
    return;
  }
  if (enabled) {
    document.documentElement.dataset.floraNewYearMobile = "on";
  } else {
    delete document.documentElement.dataset.floraNewYearMobile;
  }
}

/**
 * Экранная точка основания ёлки: карточка и дерево стоят группой по центру
 * свободной области над плеером.
 */
export function mobileTreeFocusPoint({
  width,
  height,
  cardHeight = 248,
  treeHeight = 120,
  gap = 12,
  topInset = 16,
  bottomInset = 72
} = {}) {
  const safeWidth = Math.max(1, Number(width) || 1);
  const safeHeight = Math.max(1, Number(height) || 1);
  const usableTop = Math.max(0, topInset);
  const usableBottom = Math.max(usableTop + 1, safeHeight - Math.max(0, bottomInset));
  const groupHeight = cardHeight + gap + treeHeight;
  const free = usableBottom - usableTop;
  const groupTop = usableTop + Math.max(0, (free - groupHeight) / 2);
  const treeY = Math.min(usableBottom - 8, groupTop + groupHeight);
  return {
    x: safeWidth / 2,
    y: treeY
  };
}

export function mobileTreePanDelta(currentPoint, targetPoint) {
  return [
    (currentPoint?.x ?? 0) - (targetPoint?.x ?? 0),
    (currentPoint?.y ?? 0) - (targetPoint?.y ?? 0)
  ];
}

export function mercatorYFraction(latitude) {
  const lat = Math.max(-85.05112878, Math.min(85.05112878, Number(latitude) || 0));
  const sin = Math.sin((lat * Math.PI) / 180);
  return 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI);
}

/**
 * На общем виде мира вертикальный сдвиг упирается в полюса.
 * Поднимаем зум ровно настолько, чтобы основание ёлки можно было поставить в targetY.
 */
export function mobileTreeFocusZoom({
  latitude,
  targetY,
  height,
  currentZoom = 0,
  maxZoom = 22,
  tileSize = 512,
  margin = 12
} = {}) {
  const safeHeight = Math.max(1, Number(height) || 1);
  const safeTargetY = Math.max(0, Number(targetY) || 0);
  const safeTile = Math.max(1, Number(tileSize) || 512);
  const safeMargin = Math.max(0, Number(margin) || 0);
  const zoom = Number(currentZoom) || 0;
  const limit = Number.isFinite(Number(maxZoom)) ? Number(maxZoom) : 22;
  const mercY = mercatorYFraction(latitude);
  let needed = zoom;

  if (mercY > 0) {
    needed = Math.max(needed, Math.log2((safeTargetY + safeMargin) / (mercY * safeTile)));
  }
  if (mercY < 1) {
    needed = Math.max(
      needed,
      Math.log2((safeHeight - safeTargetY + safeMargin) / ((1 - mercY) * safeTile))
    );
  }
  needed = Math.max(needed, Math.log2((safeHeight + safeMargin) / safeTile));

  return Math.min(limit, Math.max(zoom, needed));
}
