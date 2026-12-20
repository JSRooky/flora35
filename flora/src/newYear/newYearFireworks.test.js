import {
  CARD_FIREWORKS_MS,
  CITY_FIREWORKS_HEIGHT,
  CITY_FIREWORKS_LAUNCH_ABOVE_PX,
  CITY_FIREWORKS_MS,
  CITY_FIREWORKS_WIDTH,
  cardFireworksOptions,
  cityFireworksOptions,
  prefersReducedFireworksMotion
} from "./newYearFireworks";

describe("New Year fireworks", () => {
  test("keeps city and card shows short and mouse-driven launches off", () => {
    expect(CITY_FIREWORKS_MS).toBeGreaterThan(3000);
    expect(CARD_FIREWORKS_MS).toBeGreaterThan(3000);
    expect(cityFireworksOptions().mouse.click).toBe(false);
    expect(cityFireworksOptions().rocketsPoint).toEqual({ min: 50, max: 50 });
    expect(CITY_FIREWORKS_WIDTH).toBeLessThan(300);
    expect(CITY_FIREWORKS_HEIGHT).toBeLessThan(260);
    expect(CITY_FIREWORKS_LAUNCH_ABOVE_PX).toBeGreaterThan(0);
    expect(cardFireworksOptions().particles).toBeLessThan(cityFireworksOptions().particles);
  });

  test("reads the reduced-motion preference when it is available", () => {
    expect(typeof prefersReducedFireworksMotion()).toBe("boolean");
  });
});
