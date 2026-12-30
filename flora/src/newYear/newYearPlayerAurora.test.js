import {
  auroraBandEnergies,
  createNewYearPlayerAurora,
  glowBrightness,
  glowColor
} from "./newYearPlayerAurora";

describe("New Year player glow", () => {
  test("reads bass, mid and treble energy from analyser bins", () => {
    const bins = new Uint8Array(16);
    bins.fill(255, 0, 3);
    bins.fill(80, 3, 8);
    bins.fill(20, 8, 16);

    const bands = auroraBandEnergies(bins);
    expect(bands.bass).toBeGreaterThan(bands.mid);
    expect(bands.mid).toBeGreaterThan(bands.treble);
    expect(bands.overall).toBeGreaterThan(0);
    expect(auroraBandEnergies([]).overall).toBe(0);
  });

  test("makes the glow brighter when the music or volume rises", () => {
    expect(glowBrightness(0.8, 0.9)).toBeGreaterThan(glowBrightness(0.3, 0.9));
    expect(glowBrightness(0.8, 0.9)).toBeGreaterThan(glowBrightness(0.8, 0.1));
    expect(glowBrightness(0.18, 0.1)).toBeGreaterThan(0.6);
    expect(glowBrightness(0.8, 0)).toBe(0);
  });

  test("shifts a multi-color glow with the spectrum and time", () => {
    const bassHeavy = glowColor({ bass: 0.9, mid: 0.1, treble: 0.1 }, false, 0);
    const trebleHeavy = glowColor({ bass: 0.1, mid: 0.2, treble: 0.9 }, false, 0);
    const later = glowColor({ bass: 0.9, mid: 0.1, treble: 0.1 }, false, 2400);

    expect(bassHeavy).toContain("linear-gradient");
    expect(bassHeavy.match(/hsl\(/g)).toHaveLength(6);
    expect(bassHeavy).not.toBe(trebleHeavy);
    expect(bassHeavy).not.toBe(later);
  });

  test("creates a decorative glow that can start and stop with playback", () => {
    const audio = document.createElement("audio");
    const aurora = createNewYearPlayerAurora({ audio });

    expect(aurora.element.className).toBe("new-year-player__glow");
    expect(aurora.element.getAttribute("aria-hidden")).toBe("true");

    aurora.setPlaying(true);
    aurora.setNight(true);
    expect(Number(aurora.element.style.opacity)).toBeGreaterThan(0);
    aurora.setPlaying(false);
    aurora.destroy();
    expect(aurora.element.isConnected).toBe(false);
  });

  test("keeps the glow visible while music plays even if motion is reduced", () => {
    const originalMatchMedia = window.matchMedia;
    window.matchMedia = (query) => ({
      matches: String(query).includes("prefers-reduced-motion"),
      media: query,
      addEventListener() {},
      removeEventListener() {}
    });

    const audio = document.createElement("audio");
    audio.volume = 0.1;
    const aurora = createNewYearPlayerAurora({ audio });
    document.body.appendChild(aurora.element);

    aurora.setPlaying(true);
    expect(Number(aurora.element.style.opacity)).toBeGreaterThan(0);

    aurora.setPlaying(false);
    aurora.destroy();
    window.matchMedia = originalMatchMedia;
  });
});
