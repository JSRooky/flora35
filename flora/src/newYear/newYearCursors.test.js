import {
  applyNewYearCursors,
  clearNewYearCursors,
  newYearCursorAssetPath,
  newYearCursorAssetUrl,
  newYearCursorCssValue,
  resolveNewYearCursor
} from "./newYearCursors";

describe("New Year cursors", () => {
  beforeEach(() => {
    clearNewYearCursors();
    document.documentElement.removeAttribute("style");
    delete document.documentElement.dataset.floraNewYearCursors;
  });

  afterEach(() => {
    clearNewYearCursors();
  });

  test("builds public cursor urls and css values with design hotspots", () => {
    expect(newYearCursorAssetPath("default")).toBe("images/new_year_cursors/default.png");
    expect(newYearCursorAssetUrl("pointer", "/flora35")).toBe(
      "/flora35/images/new_year_cursors/pointer.png"
    );
    expect(newYearCursorCssValue("default", "/flora35/images/new_year_cursors/default.png")).toBe(
      'url("/flora35/images/new_year_cursors/default.png") 11 4, default'
    );
    expect(newYearCursorCssValue("grab", "blob:grab")).toBe('url("blob:grab") 23 16, grab');
    expect(newYearCursorCssValue("grabbing", "blob:grabbing")).toBe(
      'url("blob:grabbing") 24 21, grabbing'
    );
    expect(newYearCursorCssValue("pointer", "blob:pointer")).toBe(
      'url("blob:pointer") 16 3, pointer'
    );
  });

  test("maps standard cursor names only after custom cursors are on", () => {
    expect(resolveNewYearCursor("pointer")).toBe("pointer");
    document.documentElement.dataset.floraNewYearCursors = "on";
    document.documentElement.style.setProperty(
      "--flora-ny-cursor-pointer",
      'url("blob:pointer") 16 3, pointer'
    );
    expect(resolveNewYearCursor("pointer")).toBe('url("blob:pointer") 16 3, pointer');
    expect(resolveNewYearCursor("")).toBe("");
    expect(resolveNewYearCursor("crosshair")).toBe("crosshair");
  });

  test("applies decoded cursor images as css variables", async () => {
    const blob = new Blob(["cursor"], { type: "image/png" });
    const fetchImpl = jest.fn(async () => ({
      ok: true,
      blob: async () => blob
    }));
    const originalFetch = global.fetch;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    global.fetch = fetchImpl;
    URL.createObjectURL = jest.fn(() => "blob:new-year-cursor");
    URL.revokeObjectURL = jest.fn();
    const originalImage = global.Image;
    global.Image = class {
      set src(value) {
        this._src = value;
      }
      decode() {
        return Promise.resolve();
      }
    };

    try {
      await applyNewYearCursors({ publicUrl: "/flora35" });
      expect(document.documentElement.dataset.floraNewYearCursors).toBe("on");
      expect(document.documentElement.style.getPropertyValue("--flora-ny-cursor-default")).toBe(
        'url("blob:new-year-cursor") 11 4, default'
      );
      expect(fetchImpl).toHaveBeenCalledTimes(4);
    } finally {
      global.fetch = originalFetch;
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      global.Image = originalImage;
    }
  });
});
