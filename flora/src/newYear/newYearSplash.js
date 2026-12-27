import {
  isNewYearModeForced,
  isNewYearPreviewEnabled,
  isNewYearTestEveEnabled
} from "./newYearMode";
import { subscribeNewYearPreload } from "./newYearPreload";
import {
  createWelcomeSnowBackdrop,
  hideWelcomeBackdrop as hideWelcomeSnowBackdrop,
  showWelcomeBackdrop as showWelcomeSnowBackdrop
} from "./newYearWelcomeBackdrop";
import "./newYearScreens.css";

export { setNewYearMapInteractionsLocked } from "./newYearMapLock";
export { newYearSnowflakeAssetUrl } from "./newYearWelcomeBackdrop";

export const NEW_YEAR_WELCOME_STORAGE_KEY = "flora-new-year-welcome-v1";
export const NEW_YEAR_COVER_DATASET = "floraNewYearCover";

function setNewYearCoverOpen(open) {
  if (typeof document === "undefined" || !document.documentElement) {
    return;
  }
  if (open) {
    document.documentElement.dataset[NEW_YEAR_COVER_DATASET] = "open";
  } else {
    delete document.documentElement.dataset[NEW_YEAR_COVER_DATASET];
  }
}

function publicBase(publicUrl = process.env.PUBLIC_URL || "") {
  return publicUrl.endsWith("/") ? publicUrl.slice(0, -1) : publicUrl;
}

export function newYearScreenAssetUrl(screen, file, publicUrl = process.env.PUBLIC_URL || "") {
  return `${publicBase(publicUrl)}/images/new_year_screens/${screen}/${file}?v=9`;
}

export function hasSeenNewYearWelcome() {
  if (typeof window === "undefined" || !window.localStorage) {
    return false;
  }
  try {
    return window.localStorage.getItem(NEW_YEAR_WELCOME_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
}

export function markNewYearWelcomeSeen() {
  if (typeof window === "undefined" || !window.localStorage) {
    return;
  }
  try {
    window.localStorage.setItem(NEW_YEAR_WELCOME_STORAGE_KEY, "1");
  } catch {
    // Если хранилище недоступно, приветствие покажется снова при следующем открытии.
  }
}

export function isNewYearSplashTestMode({
  search,
  envPreview,
  envTestEve
} = {}) {
  return (
    isNewYearPreviewEnabled(search, envPreview) ||
    isNewYearModeForced(search) ||
    isNewYearTestEveEnabled(search, envTestEve)
  );
}

export function shouldShowNewYearWelcome({
  forceEveryVisit = isNewYearSplashTestMode()
} = {}) {
  return forceEveryVisit || !hasSeenNewYearWelcome();
}

function screenImage(screen, file, className, publicUrl, { lazy = false } = {}) {
  const image = document.createElement("img");
  image.className = className;
  const src = newYearScreenAssetUrl(screen, file, publicUrl);
  if (lazy) {
    image.dataset.src = src;
  } else {
    image.src = src;
  }
  image.alt = "";
  image.draggable = false;
  return image;
}

function revealLazyScreenImages(root) {
  root?.querySelectorAll?.("img[data-src]").forEach((image) => {
    if (!image.getAttribute("src")) {
      image.src = image.dataset.src;
    }
  });
}

function brandMark() {
  const brand = document.createElement("p");
  brand.className = "new-year-screen__brand";
  brand.innerHTML =
    '<svg class="new-year-screen__leaf" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M4 14c6-1 10-5 12-11 1 5-1 10-5 13 3 0 6-1 8-3-2 6-7 9-13 8 2-2 3-4 3-7-2 1-4 1-5 0z"/></svg><span>Flora35</span>';
  return brand;
}

function createWelcomeScreen(publicUrl, onContinue) {
  const screen = document.createElement("section");
  screen.id = "screen-welcome";
  screen.className = "new-year-screen new-year-screen--welcome";
  screen.setAttribute("aria-labelledby", "screen-welcome-title");

  const stage = document.createElement("div");
  stage.className = "new-year-screen__stage";

  const copy = document.createElement("div");
  copy.className = "new-year-screen__copy";

  const title = document.createElement("h1");
  title.id = "screen-welcome-title";
  title.className = "new-year-screen__title";
  title.innerHTML = "Новый год<br>шагает по стране";

  const subtitle = document.createElement("p");
  subtitle.className = "new-year-screen__subtitle";
  subtitle.textContent = "Посмотрите, где новый год уже наступил!";

  const button = document.createElement("button");
  button.type = "button";
  button.className = "screen-welcome__cta";
  button.textContent = "Следить за Новым годом";
  button.addEventListener("click", onContinue);

  copy.append(
    brandMark(),
    title,
    screenImage("welcome", "berry_divider.png", "new-year-screen__divider", publicUrl),
    subtitle,
    button
  );

  stage.append(
    screenImage("welcome", "background.png", "new-year-screen__background", publicUrl),
    copy
  );
  screen.appendChild(stage);
  return { screen, button };
}

function createLoadScreen(publicUrl) {
  const screen = document.createElement("section");
  screen.id = "screen-load";
  screen.className = "new-year-screen new-year-screen--load";
  screen.setAttribute("role", "status");
  screen.setAttribute("aria-live", "polite");
  screen.setAttribute("aria-labelledby", "screen-load-title");

  const stage = document.createElement("div");
  stage.className = "new-year-screen__stage";

  const copy = document.createElement("div");
  copy.className = "new-year-screen__copy";

  const title = document.createElement("h1");
  title.id = "screen-load-title";
  title.className = "new-year-screen__title";
  title.innerHTML = "Готовим<br>новогоднее путешествие";

  const label = document.createElement("p");
  label.className = "new-year-screen__subtitle screen-load__label";
  label.textContent = "Загружаем карту...";

  const progress = document.createElement("div");
  progress.className = "screen-load__progress";

  const bar = document.createElement("div");
  bar.className = "screen-load__bar new-year-splash__bar";
  bar.setAttribute("role", "progressbar");
  bar.setAttribute("aria-valuemin", "0");
  bar.setAttribute("aria-valuemax", "100");
  bar.setAttribute("aria-valuenow", "0");

  bar.appendChild(
    screenImage("load", "progress_empty.png", "screen-load__track", publicUrl, { lazy: true })
  );

  const fillClip = document.createElement("div");
  fillClip.className = "screen-load__fill-clip new-year-splash__fill";
  const fill = screenImage("load", "progress_fill.png", "screen-load__fill", publicUrl, { lazy: true });
  fillClip.appendChild(fill);
  bar.appendChild(fillClip);
  bar.appendChild(
    screenImage("load", "progress_star.png", "screen-load__star", publicUrl, { lazy: true })
  );

  const percent = document.createElement("p");
  percent.className = "screen-load__percent new-year-splash__percent";
  percent.textContent = "0%";

  progress.append(bar, percent);
  copy.append(
    brandMark(),
    screenImage("load", "snowflake_divider.png", "new-year-screen__divider", publicUrl, { lazy: true }),
    title,
    label,
    progress
  );

  stage.append(
    screenImage("load", "background.png", "new-year-screen__background", publicUrl, { lazy: true }),
    copy
  );
  screen.appendChild(stage);

  return {
    screen,
    label,
    bar,
    fillClip,
    fill,
    star: bar.querySelector(".screen-load__star"),
    percent
  };
}

export function mountNewYearScreens({
  root = document.body,
  publicUrl = process.env.PUBLIC_URL || ""
} = {}) {
  if (!root) {
    return {
      waitForWelcome: async () => {},
      showLoad() {},
      update() {},
      close() {}
    };
  }

  const existing = root.querySelector(".new-year-screens");
  if (existing) {
    existing.remove();
  }

  const host = document.createElement("div");
  host.className = "new-year-screens";

  let welcomeResolve = null;
  const welcomeReady = new Promise((resolve) => {
    welcomeResolve = resolve;
  });

  const backdrop = createWelcomeSnowBackdrop(publicUrl);

  const finishWelcome = () => {
    markNewYearWelcomeSeen();
    hideWelcomeSnowBackdrop(backdrop);
    welcome.screen.hidden = true;
    welcomeResolve?.();
    welcomeResolve = null;
  };

  const welcome = createWelcomeScreen(publicUrl, finishWelcome);
  const load = createLoadScreen(publicUrl);
  welcome.screen.hidden = true;
  load.screen.hidden = true;
  host.append(backdrop, welcome.screen, load.screen);
  root.appendChild(host);
  setNewYearCoverOpen(true);

  const update = (progress = {}) => {
    const ratio = Number.isFinite(progress.ratio) ? progress.ratio : 0;
    const value = Math.round(ratio * 100);
    const barWidth = load.bar.clientWidth || 0;
    const starHalf = (load.star.offsetWidth || 26) / 2;
    load.fillClip.style.width = `calc(${value / 100} * 96.267943%)`;
    if (barWidth) {
      load.fill.style.width = `${barWidth * 0.96267943}px`;
    }
    load.star.style.left = `clamp(${starHalf}px, ${value}%, calc(100% - ${starHalf}px))`;
    load.bar.setAttribute("aria-valuenow", String(value));
    load.percent.textContent = `${value}%`;
    load.label.textContent = "Загружаем карту...";
  };

  const unsubscribe = subscribeNewYearPreload(update);

  return {
    waitForWelcome() {
      showWelcomeSnowBackdrop(backdrop);
      welcome.screen.hidden = false;
      load.screen.hidden = true;
      welcome.button.focus();
      return welcomeReady;
    },
    showWelcomeBackdrop() {
      showWelcomeSnowBackdrop(backdrop);
    },
    hideWelcomeBackdrop() {
      hideWelcomeSnowBackdrop(backdrop);
    },
    showLoad() {
      revealLazyScreenImages(load.screen);
      welcome.screen.hidden = true;
      load.screen.hidden = false;
    },
    update,
    close() {
      unsubscribe();
      hideWelcomeSnowBackdrop(backdrop);
      welcomeResolve?.();
      welcomeResolve = null;
      host.remove();
      setNewYearCoverOpen(false);
    }
  };
}

export function mountNewYearSplash(root = document.body) {
  const screens = mountNewYearScreens({ root });
  screens.showLoad();
  return screens;
}
