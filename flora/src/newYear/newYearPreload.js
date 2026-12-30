export const NEW_YEAR_PRELOAD_CACHE = "flora-new-year-preload-v1";
export const NEW_YEAR_PRELOAD_FLAG = "flora-new-year-preload-v1";

const listeners = new Set();
const mediaUrls = new Map();
let preloadPromise = null;

export function resolveNewYearMediaUrl(url) {
  return mediaUrls.get(url) || url;
}

export async function fetchNewYearAsset(url, fetchImpl = fetch) {
  if (typeof caches !== "undefined") {
    try {
      const cache = await caches.open(NEW_YEAR_PRELOAD_CACHE);
      const hit = await cache.match(url);
      if (hit) {
        return hit;
      }
    } catch {
      // Если кэш недоступен, файл читается обычным запросом.
    }
  }
  return fetchImpl(url);
}

async function rememberCachedMedia(cache, urls) {
  if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") {
    return;
  }
  if (typeof navigator !== "undefined" && navigator.serviceWorker?.controller) {
    return;
  }

  await Promise.all(
    urls.map(async (url) => {
      if (mediaUrls.has(url) || isDeferredNewYearAsset(url)) {
        return;
      }
      const hit = await cache.match(url);
      if (!hit) {
        return;
      }
      mediaUrls.set(url, URL.createObjectURL(await hit.blob()));
    })
  );
}

function publicBase(publicUrl = process.env.PUBLIC_URL || "") {
  return publicUrl.endsWith("/") ? publicUrl.slice(0, -1) : publicUrl;
}

export function newYearPreloadManifestUrl(publicUrl = process.env.PUBLIC_URL || "") {
  return `${publicBase(publicUrl)}/new-year-preload.json`;
}

export function newYearPreloadWorkerUrl(publicUrl = process.env.PUBLIC_URL || "") {
  return `${publicBase(publicUrl)}/new-year-preload-sw.js`;
}

export function newYearAssetUrl(assetPath, publicUrl = process.env.PUBLIC_URL || "") {
  const clean = String(assetPath || "").replace(/^\//, "");
  return `${publicBase(publicUrl)}/${clean}`;
}

export function preloadProgress(done, total) {
  if (!total) {
    return 1;
  }
  return Math.min(1, Math.max(0, done / total));
}

export function missingPreloadUrls(urls, cachedUrls) {
  const cached = cachedUrls instanceof Set ? cachedUrls : new Set(cachedUrls || []);
  return urls.filter((url) => !cached.has(url));
}

/** Фото видов и записи плеера не нужны для первого кадра карты. */
export function isDeferredNewYearAsset(url) {
  const value = String(url || "");
  return (
    value.includes("/images/new_year_trees/") ||
    (value.includes("/audio/new-year/") && /\.mp3(?:$|\?)/i.test(value))
  );
}

export function splitNewYearPreloadUrls(urls) {
  const critical = [];
  const deferred = [];
  (urls || []).forEach((url) => {
    (isDeferredNewYearAsset(url) ? deferred : critical).push(url);
  });
  return { critical, deferred };
}

function emit(progress) {
  listeners.forEach((listener) => listener(progress));
}

export function subscribeNewYearPreload(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function readJson(url, fetchImpl) {
  const response = await fetchImpl(url, { cache: "no-store" });
  if (!response.ok) {
    throw new Error(`Не удалось прочитать ${url}`);
  }
  return response.json();
}

async function cachedUrlSet(cache, urls) {
  const found = new Set();
  await Promise.all(
    urls.map(async (url) => {
      const hit = await cache.match(url);
      if (hit) {
        found.add(url);
      }
    })
  );
  return found;
}

export function newYearPreloadWorkerRegistration(publicUrl = process.env.PUBLIC_URL || "") {
  const base = publicBase(publicUrl);
  return {
    url: newYearPreloadWorkerUrl(publicUrl),
    scope: `${base || ""}/`
  };
}

async function registerWorker(publicUrl) {
  if (typeof navigator === "undefined" || !navigator.serviceWorker) {
    return null;
  }

  const registrationTarget = newYearPreloadWorkerRegistration(publicUrl);
  return navigator.serviceWorker.register(registrationTarget.url, {
    scope: registrationTarget.scope
  });
}

async function downloadUrl(cache, url, fetchImpl) {
  const response = await fetchImpl(url, { cache: "reload" });
  if (!response.ok) {
    throw new Error(`Не удалось загрузить ${url}`);
  }
  await cache.put(url, response.clone());
  return response;
}

export async function collectNewYearPreloadUrls({
  publicUrl = process.env.PUBLIC_URL || "",
  fetchImpl = fetch
} = {}) {
  const manifest = await readJson(newYearPreloadManifestUrl(publicUrl), fetchImpl);
  const assets = Array.isArray(manifest?.assets) ? manifest.assets : [];
  const urls = assets.map((asset) => newYearAssetUrl(asset, publicUrl));

  try {
    const playlist = await readJson(`${publicBase(publicUrl)}/audio/new-year/playlist.json`, fetchImpl);
    (Array.isArray(playlist) ? playlist : [])
      .filter((file) => typeof file === "string" && /\.mp3$/i.test(file) && !/[\\/]/.test(file))
      .forEach((file) => {
        urls.push(`${publicBase(publicUrl)}/audio/new-year/${encodeURIComponent(file)}`);
      });
  } catch {
    // Плейлист мог ещё не появиться: остальные файлы всё равно можно сохранить.
  }

  return [...new Set(urls)];
}

export async function preloadNewYearAssets({
  publicUrl = process.env.PUBLIC_URL || "",
  fetchImpl = fetch,
  cacheStorage = typeof caches !== "undefined" ? caches : null,
  onProgress
} = {}) {
  const report = (state) => {
    onProgress?.(state);
    emit(state);
  };

  report({ phase: "check", done: 0, total: 1, ratio: 0, label: "Проверяем сохранённые файлы" });

  if (!cacheStorage) {
    report({ phase: "done", done: 1, total: 1, ratio: 1, label: "Кэш недоступен" });
    return { cached: false, downloaded: 0, total: 0 };
  }

  await registerWorker(publicUrl).catch(() => null);

  const urls = await collectNewYearPreloadUrls({ publicUrl, fetchImpl });
  const { critical, deferred } = splitNewYearPreloadUrls(urls);
  const cache = await cacheStorage.open(NEW_YEAR_PRELOAD_CACHE);
  const cachedUrls = await cachedUrlSet(cache, urls);
  const missingCritical = missingPreloadUrls(critical, cachedUrls);
  const missingDeferred = missingPreloadUrls(deferred, cachedUrls);

  const downloadMissing = async (missing, { total, reportProgress }) => {
    let done = total - missing.length;
    if (reportProgress) {
      report({
        phase: "download",
        done,
        total,
        ratio: preloadProgress(done, total),
        label: "Загружаем новогодние файлы"
      });
    }

    const queue = [...missing];
    const workers = Array.from({ length: Math.min(4, queue.length) }, async () => {
      while (queue.length) {
        const url = queue.shift();
        try {
          await downloadUrl(cache, url, fetchImpl);
        } catch {
          // Один недоступный файл не должен останавливать остальную загрузку.
        }
        done += 1;
        if (reportProgress) {
          report({
            phase: "download",
            done,
            total,
            ratio: preloadProgress(done, total),
            label: "Загружаем новогодние файлы"
          });
        }
      }
    });
    await Promise.all(workers);
  };

  if (missingCritical.length) {
    await downloadMissing(missingCritical, { total: critical.length, reportProgress: true });
  }
  await rememberCachedMedia(cache, critical);

  try {
    localStorage.setItem(NEW_YEAR_PRELOAD_FLAG, String(urls.length));
  } catch {
    // Проверка кэша уже прошла, запись флага не обязательна.
  }

  report({
    phase: "done",
    done: critical.length,
    total: critical.length,
    ratio: 1,
    label: missingCritical.length ? "Готово" : "Файлы уже сохранены"
  });

  if (missingDeferred.length) {
    downloadMissing(missingDeferred, {
      total: deferred.length,
      reportProgress: false
    }).catch(() => {});
  }

  return {
    cached: missingCritical.length === 0,
    downloaded: missingCritical.length,
    total: critical.length,
    deferred: missingDeferred.length
  };
}

export function ensureNewYearPreload(options) {
  if (!preloadPromise) {
    preloadPromise = preloadNewYearAssets(options).catch((error) => {
      preloadPromise = null;
      emit({ phase: "done", done: 1, total: 1, ratio: 1, label: "Загрузка пропущена" });
      throw error;
    });
  }
  return preloadPromise;
}
