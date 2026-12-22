import {
  isNewYearMobileDevice,
  mercatorYFraction,
  mobileTreeFocusPoint,
  mobileTreeFocusZoom,
  mobileTreePanDelta
} from "./newYearMobile";

describe("New Year mobile layout", () => {
  test("detects phones and can be forced from the query string", () => {
    expect(
      isNewYearMobileDevice({
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)",
        search: ""
      })
    ).toBe(true);
    expect(
      isNewYearMobileDevice({
        userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)",
        maxTouchPoints: 0,
        matchMedia: () => ({ matches: false }),
        search: ""
      })
    ).toBe(false);
    expect(isNewYearMobileDevice({ search: "?newYearMobile=1", userAgent: "Desktop" })).toBe(true);
    expect(
      isNewYearMobileDevice({
        search: "?newYearMobile=0",
        userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)"
      })
    ).toBe(false);
  });

  test("places the tree below center so the card stays on screen", () => {
    const point = mobileTreeFocusPoint({
      width: 390,
      height: 844,
      cardHeight: 240,
      treeHeight: 120,
      bottomInset: 80
    });

    expect(point.x).toBe(195);
    expect(point.y).toBeGreaterThan(844 / 2);
    expect(point.y).toBeLessThan(844 - 80);
    expect(mobileTreePanDelta({ x: 40, y: 100 }, { x: 195, y: 500 })).toEqual([-155, -400]);
  });

  test("raises zoom when the world view cannot place the tree lower", () => {
    expect(mercatorYFraction(61.78491)).toBeCloseTo(0.2802, 4);
    const zoom = mobileTreeFocusZoom({
      latitude: 61.78491,
      targetY: 558,
      height: 844,
      currentZoom: 0.72
    });
    expect(zoom).toBeGreaterThan(1.9);
    expect(
      mobileTreeFocusZoom({
        latitude: 61.78491,
        targetY: 558,
        height: 844,
        currentZoom: 4
      })
    ).toBe(4);
  });
});
