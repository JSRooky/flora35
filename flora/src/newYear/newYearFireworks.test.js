import {
  CITY_FIREWORKS_HEIGHT,
  CITY_FIREWORKS_LAUNCH_ABOVE_PX,
  CITY_FIREWORKS_WIDTH,
  FIREWORKS_FADE_MS,
  FIREWORKS_MAIN_MS,
  FIREWORKS_SHOW_MS,
  fireworksIntensityAt,
  cardFireworksOptions,
  cityFireworksOptions,
  cityFireworksScreenRect,
  fireworkSoundUrls,
  screenRectsOverlap,
  isNewYearAudioUnlocked,
  pauseFireworksShow,
  prefersReducedFireworksMotion,
  resumeFireworksShow,
  unlockNewYearAudio
} from "./newYearFireworks";

describe("New Year fireworks", () => {
  test("keeps city and card shows mouse-driven launches off", () => {
    expect(cityFireworksOptions().mouse.click).toBe(false);
    expect(cityFireworksOptions().rocketsPoint).toEqual({ min: 50, max: 50 });
    expect(CITY_FIREWORKS_WIDTH).toBeLessThan(300);
    expect(CITY_FIREWORKS_HEIGHT).toBeLessThan(260);
    expect(CITY_FIREWORKS_LAUNCH_ABOVE_PX).toBeGreaterThan(0);
    expect(cardFireworksOptions().particles).toBeLessThan(cityFireworksOptions().particles);
    expect(cityFireworksOptions().traceSpeed).toBe(5);
    expect(cardFireworksOptions().traceSpeed).toBe(4);
    expect(cardFireworksOptions().gravity).toBeLessThan(cityFireworksOptions().gravity);
    expect(cityFireworksOptions().acceleration).toBeLessThan(1.02);
    expect(cityFireworksOptions().sound.enabled).toBe(true);
    expect(cityFireworksOptions().sound.volume.max).toBeLessThanOrEqual(6);
    expect(fireworkSoundUrls("/flora35")).toEqual([
      "/flora35/audio/fireworks/explosion0.mp3",
      "/flora35/audio/fireworks/explosion1.mp3",
      "/flora35/audio/fireworks/explosion2.mp3"
    ]);
    expect(FIREWORKS_MAIN_MS).toBe(15000);
    expect(FIREWORKS_FADE_MS).toBe(10000);
    expect(FIREWORKS_SHOW_MS).toBe(25000);
    expect(fireworksIntensityAt(4000, 20)).toBe(20);
    expect(fireworksIntensityAt(15000, 20)).toBe(20);
    expect(fireworksIntensityAt(20000, 20)).toBe(10);
    expect(fireworksIntensityAt(25000, 20)).toBe(0);
  });

  test("places the city launch box above the tree and detects overlapping trees", () => {
    const rect = cityFireworksScreenRect({ x: 100, y: 200 });

    expect(rect).toEqual({ left: -20, top: -32, right: 220, bottom: 188 });
    expect(screenRectsOverlap(rect, { left: 80, right: 120, top: 140, bottom: 200 })).toBe(true);
    expect(screenRectsOverlap(rect, { left: 230, right: 260, top: 140, bottom: 200 })).toBe(false);
  });

  test("keeps firework sound silent until the page has been clicked", () => {
    expect(isNewYearAudioUnlocked()).toBe(false);
    unlockNewYearAudio();
    expect(isNewYearAudioUnlocked()).toBe(true);
  });

  test("reads the reduced-motion preference when it is available", () => {
    expect(typeof prefersReducedFireworksMotion()).toBe("boolean");
  });

  test("pauses and resumes a running fireworks show", () => {
    const show = {
      isRunning: true,
      pause() {
        this.isRunning = !this.isRunning;
      }
    };

    pauseFireworksShow(show);
    expect(show.isRunning).toBe(false);
    pauseFireworksShow(show);
    expect(show.isRunning).toBe(false);
    resumeFireworksShow(show);
    expect(show.isRunning).toBe(true);
    resumeFireworksShow(show);
    expect(show.isRunning).toBe(true);
  });
});
