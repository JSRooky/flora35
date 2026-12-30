import { fetchNewYearAsset, newYearAssetUrl } from "./newYearPreload";
import "./newYearCursors.css";

export const NEW_YEAR_CURSOR_DATASET = "floraNewYearCursors";

export const NEW_YEAR_CURSORS = {
  default: { file: "default.png", x: 11, y: 4, fallback: "default" },
  pointer: { file: "pointer.png", x: 16, y: 3, fallback: "pointer" },
  grab: { file: "grab.png", x: 23, y: 16, fallback: "grab" },
  grabbing: { file: "grabbing.png", x: 24, y: 21, fallback: "grabbing" }
};

const CURSOR_KINDS = Object.keys(NEW_YEAR_CURSORS);
const objectUrls = [];
let applyPromise = null;

export function newYearCursorAssetPath(kind) {
  const cursor = NEW_YEAR_CURSORS[kind];
  return cursor ? `images/new_year_cursors/${cursor.file}` : "";
}

export function newYearCursorAssetUrl(kind, publicUrl = process.env.PUBLIC_URL || "") {
  const assetPath = newYearCursorAssetPath(kind);
  return assetPath ? newYearAssetUrl(assetPath, publicUrl) : "";
}

export function newYearCursorCssValue(kind, imageUrl) {
  const cursor = NEW_YEAR_CURSORS[kind];
  if (!cursor || !imageUrl) {
    return cursor?.fallback || "";
  }
  return `url("${imageUrl}") ${cursor.x} ${cursor.y}, ${cursor.fallback}`;
}

export function resolveNewYearCursor(cursor, root = typeof document !== "undefined" ? document.documentElement : null) {
  if (!cursor || root?.dataset?.[NEW_YEAR_CURSOR_DATASET] !== "on") {
    return cursor;
  }
  if (!NEW_YEAR_CURSORS[cursor]) {
    return cursor;
  }
  const value = root.style.getPropertyValue(`--flora-ny-cursor-${cursor}`).trim();
  return value || cursor;
}

function revokeObjectUrls() {
  while (objectUrls.length) {
    const url = objectUrls.pop();
    try {
      URL.revokeObjectURL(url);
    } catch {
      // Повторный сброс не должен ломать выход из новогоднего режима.
    }
  }
}

async function decodeCursorImage(imageUrl) {
  if (typeof Image === "undefined") {
    return;
  }
  try {
    const image = new Image();
    image.src = imageUrl;
    const decoded = typeof image.decode === "function"
      ? image.decode()
      : new Promise((resolve, reject) => {
          image.onload = resolve;
          image.onerror = reject;
        });
    await Promise.race([
      decoded,
      new Promise((resolve) => {
        window.setTimeout(resolve, 1500);
      })
    ]);
  } catch {
    // Если браузер не умеет decode, курсор всё равно можно включить по URL.
  }
}

async function loadCursorObjectUrl(kind, publicUrl) {
  const response = await fetchNewYearAsset(newYearCursorAssetUrl(kind, publicUrl));
  if (!response.ok) {
    throw new Error(`Не удалось загрузить курсор ${kind}`);
  }
  const objectUrl = URL.createObjectURL(await response.blob());
  objectUrls.push(objectUrl);
  await decodeCursorImage(objectUrl);
  return objectUrl;
}

export function clearNewYearCursors(root = typeof document !== "undefined" ? document.documentElement : null) {
  applyPromise = null;
  if (root) {
    delete root.dataset[NEW_YEAR_CURSOR_DATASET];
    CURSOR_KINDS.forEach((kind) => {
      root.style.removeProperty(`--flora-ny-cursor-${kind}`);
    });
  }
  revokeObjectUrls();
}

export function applyNewYearCursors({
  publicUrl = process.env.PUBLIC_URL || "",
  root = typeof document !== "undefined" ? document.documentElement : null
} = {}) {
  if (!root) {
    return Promise.resolve(false);
  }
  if (root.dataset[NEW_YEAR_CURSOR_DATASET] === "on") {
    return Promise.resolve(true);
  }
  if (applyPromise) {
    return applyPromise;
  }

  applyPromise = (async () => {
    revokeObjectUrls();
    const loadedEntries = await Promise.all(
      CURSOR_KINDS.map(async (kind) => [kind, await loadCursorObjectUrl(kind, publicUrl)])
    );
    const loaded = Object.fromEntries(loadedEntries);
    CURSOR_KINDS.forEach((kind) => {
      root.style.setProperty(`--flora-ny-cursor-${kind}`, newYearCursorCssValue(kind, loaded[kind]));
    });
    root.dataset[NEW_YEAR_CURSOR_DATASET] = "on";
    return true;
  })().catch((error) => {
    applyPromise = null;
    clearNewYearCursors(root);
    throw error;
  });

  return applyPromise;
}
