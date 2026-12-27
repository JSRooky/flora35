import {
  isDeferredNewYearAsset,
  missingPreloadUrls,
  newYearAssetUrl,
  newYearPreloadManifestUrl,
  newYearPreloadWorkerRegistration,
  preloadProgress,
  splitNewYearPreloadUrls
} from "./newYearPreload";
import {
  NEW_YEAR_WELCOME_STORAGE_KEY,
  isNewYearSplashTestMode,
  mountNewYearScreens,
  mountNewYearSplash,
  newYearScreenAssetUrl,
  newYearSnowflakeAssetUrl,
  setNewYearMapInteractionsLocked,
  shouldShowNewYearWelcome
} from "./newYearSplash";

describe("New Year preload", () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.body.replaceChildren();
  });

  test("builds public asset urls and counts only missing cache entries", () => {
    expect(newYearPreloadManifestUrl("/flora35")).toBe("/flora35/new-year-preload.json");
    expect(newYearAssetUrl("audio/fireworks/explosion0.mp3", "/flora35")).toBe(
      "/flora35/audio/fireworks/explosion0.mp3"
    );
    expect(newYearAssetUrl("images/new_year_cursors/default.png", "/flora35")).toBe(
      "/flora35/images/new_year_cursors/default.png"
    );
    expect(newYearScreenAssetUrl("welcome", "background.png", "/flora35")).toBe(
      "/flora35/images/new_year_screens/welcome/background.png?v=9"
    );
    expect(newYearSnowflakeAssetUrl("snowflake_01.png", "/flora35")).toBe(
      "/flora35/images/new_year_screens/snowflakes/snowflake_01.png?v=10"
    );
    expect(
      missingPreloadUrls(
        ["/flora35/a.mp3", "/flora35/b.png", "/flora35/c.jpg"],
        ["/flora35/a.mp3", "/flora35/c.jpg"]
      )
    ).toEqual(["/flora35/b.png"]);
    expect(preloadProgress(1, 4)).toBe(0.25);
    expect(preloadProgress(0, 0)).toBe(1);
    expect(newYearPreloadWorkerRegistration("/flora35")).toEqual({
      url: "/flora35/new-year-preload-sw.js",
      scope: "/flora35/"
    });
    expect(isDeferredNewYearAsset("/flora35/images/new_year_trees/pinus-sylvestris.jpg")).toBe(true);
    expect(isDeferredNewYearAsset("/flora35/audio/new-year/track.mp3")).toBe(true);
    expect(isDeferredNewYearAsset("/flora35/audio/new-year/playlist.json")).toBe(false);
    expect(isDeferredNewYearAsset("/flora35/images/new-year-tree-color.svg")).toBe(false);
    expect(
      splitNewYearPreloadUrls([
        "/flora35/images/new-year-tree-color.svg",
        "/flora35/images/new_year_trees/pinus-sylvestris.jpg",
        "/flora35/audio/new-year/track.mp3"
      ])
    ).toEqual({
      critical: ["/flora35/images/new-year-tree-color.svg"],
      deferred: [
        "/flora35/images/new_year_trees/pinus-sylvestris.jpg",
        "/flora35/audio/new-year/track.mp3"
      ]
    });
  });

  test("shows the welcome screen until the first visit continues", async () => {
    expect(shouldShowNewYearWelcome()).toBe(true);
    const screens = mountNewYearScreens({ publicUrl: "/flora35" });
    const welcomeDone = screens.waitForWelcome();

    expect(document.getElementById("screen-welcome").hidden).toBe(false);
    expect(document.getElementById("screen-load").hidden).toBe(true);
    expect(document.querySelector(".new-year-welcome-backdrop").hidden).toBe(false);
    expect(document.documentElement.dataset.floraNewYearWelcome).toBe("open");
    expect(document.querySelector(".screen-welcome__cta").textContent).toBe("Следить за Новым годом");
    expect(
      [...document.querySelector("#screen-welcome .new-year-screen__copy").children].map(
        (node) => node.className
      )
    ).toEqual([
      "new-year-screen__brand",
      "new-year-screen__title",
      "new-year-screen__divider",
      "new-year-screen__subtitle",
      "screen-welcome__cta"
    ]);
    expect(document.querySelectorAll(".new-year-welcome-backdrop__flake").length).toBeGreaterThan(0);

    document.querySelector(".screen-welcome__cta").click();
    await welcomeDone;

    expect(window.localStorage.getItem(NEW_YEAR_WELCOME_STORAGE_KEY)).toBe("1");
    expect(shouldShowNewYearWelcome({ forceEveryVisit: false })).toBe(false);
    expect(shouldShowNewYearWelcome({ forceEveryVisit: true })).toBe(true);
    expect(document.querySelector(".new-year-welcome-backdrop").hidden).toBe(true);
    expect(document.documentElement.dataset.floraNewYearWelcome).toBeUndefined();
    expect(document.documentElement.dataset.floraNewYearCover).toBe("open");
    screens.close();
    expect(document.documentElement.dataset.floraNewYearCover).toBeUndefined();
  });

  test("shows welcome again on every visit in splash test mode", () => {
    window.localStorage.setItem(NEW_YEAR_WELCOME_STORAGE_KEY, "1");
    expect(shouldShowNewYearWelcome({ forceEveryVisit: false })).toBe(false);
    expect(shouldShowNewYearWelcome({ forceEveryVisit: true })).toBe(true);
    expect(isNewYearSplashTestMode({ search: "?newYearEve=1", envPreview: undefined, envTestEve: undefined })).toBe(
      true
    );
    expect(isNewYearSplashTestMode({ search: "", envPreview: undefined, envTestEve: "1" })).toBe(true);
    expect(isNewYearSplashTestMode({ search: "?newYearEve=0", envPreview: undefined, envTestEve: "1" })).toBe(
      false
    );
  });

  test("locks map interactions while welcome is open", () => {
    const controls = {};
    ["dragPan", "scrollZoom", "boxZoom", "doubleClickZoom", "touchZoomRotate", "touchPitch", "keyboard"].forEach(
      (name) => {
        controls[name] = {
          disable: jest.fn(),
          enable: jest.fn()
        };
      }
    );

    setNewYearMapInteractionsLocked(controls, true);
    Object.values(controls).forEach((control) => {
      expect(control.disable).toHaveBeenCalledTimes(1);
      expect(control.enable).not.toHaveBeenCalled();
    });

    setNewYearMapInteractionsLocked(controls, false);
    Object.values(controls).forEach((control) => {
      expect(control.enable).toHaveBeenCalledTimes(1);
    });
  });

  test("shows splash progress on the load bar", () => {
    const splash = mountNewYearSplash(document.body);
    splash.update({ ratio: 0.4, phase: "download", label: "Загружаем новогодние файлы" });

    expect(document.querySelector(".new-year-screen--load .new-year-screen__background").getAttribute("src")).toContain(
      "images/new_year_screens/load/background.png"
    );
    const bar = document.querySelector(".new-year-splash__bar");
    expect(document.getElementById("screen-load").hidden).toBe(false);
    expect(document.querySelector(".screen-load__label").textContent).toBe("Загружаем карту...");
    expect(bar.getAttribute("aria-valuenow")).toBe("40");
    expect(document.querySelector(".new-year-splash__percent").textContent).toBe("40%");
    expect(
      document.querySelector(".screen-load__progress").firstElementChild.classList.contains(
        "screen-load__bar"
      )
    ).toBe(true);
    expect(
      document.querySelector(".screen-load__progress").lastElementChild.classList.contains(
        "screen-load__percent"
      )
    ).toBe(true);

    splash.close();
    expect(document.querySelector(".new-year-screens")).toBeNull();
  });
});
