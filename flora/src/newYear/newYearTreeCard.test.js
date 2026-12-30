import { createSpeciesPanel, createTreeBalloonContent } from "./newYearTreeCard";

const MARKDOWN = `## Сосна обыкновенная

*Pinus sylvestris*

Первый абзац сосны.

Второй абзац сосны.

## Ель обыкновенная

*Picea abies*

Первый абзац ели.

Второй абзац ели.
`;

function flushPromises() {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

describe("New Year species card", () => {
  let panel;

  beforeEach(() => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        text: () => Promise.resolve(MARKDOWN)
      })
    );
    panel = createSpeciesPanel();
    document.body.appendChild(panel.element);
  });

  afterEach(() => {
    panel.destroy();
    jest.restoreAllMocks();
  });

  test("shows another unseen species and closes on an outside click", async () => {
    panel.open();
    await flushPromises();

    const firstTitle = panel.element.querySelector(".new-year-trees-panel__title").textContent;
    const more = panel.element.querySelector(".new-year-trees-panel__more");

    expect(panel.isOpen()).toBe(true);
    expect(panel.element.querySelector(".new-year-trees-panel__close-bar").textContent).toBe("Закрыть");
    expect(more.textContent).toBe("... и другие ёлки");
    expect(["Сосна обыкновенная", "Ель обыкновенная"]).toContain(firstTitle);

    more.click();
    await flushPromises();

    const secondTitle = panel.element.querySelector(".new-year-trees-panel__title").textContent;
    expect(secondTitle).not.toBe(firstTitle);
    expect(["Сосна обыкновенная", "Ель обыкновенная"]).toContain(secondTitle);

    document.body.dispatchEvent(new Event("pointerdown", { bubbles: true }));
    expect(panel.isOpen()).toBe(false);
  });
});

describe("New Year tree balloon", () => {
  test("shows the countdown before midnight and a badge after it", () => {
    const opened = [];
    const balloon = createTreeBalloonContent({
      placeName: "Абакан",
      onOpenSpecies: () => opened.push("species")
    });

    balloon.update(new Date("2026-12-31T06:10:00Z"), "Asia/Krasnoyarsk");
    expect(balloon.element.querySelector(".new-year-tree-balloon__city").textContent).toBe("Абакан");
    expect(balloon.element.querySelector(".new-year-tree-balloon__sprig")).toBeNull();
    expect(balloon.element.querySelector(".new-year-tree-balloon__time").textContent).toBe("13:10");
    expect(balloon.element.querySelector(".new-year-tree-balloon__status").textContent).toBe(
      "До Нового года\nосталось"
    );
    expect(balloon.element.querySelector(".new-year-tree-balloon__countdown").hidden).toBe(false);
    expect(balloon.element.querySelector(".new-year-tree-balloon__countdown").textContent).toBe(
      "10 часов 50 минут"
    );
    const momentKids = [...balloon.element.querySelector(".new-year-tree-balloon__moment").children];
    expect(momentKids.map((node) => node.className)).toEqual([
      "new-year-tree-balloon__status",
      "new-year-tree-balloon__time",
      "new-year-tree-balloon__countdown"
    ]);
    expect(balloon.element.classList.contains("new-year-tree-balloon--arrived")).toBe(false);
    expect(balloon.element.classList.contains("new-year-tree-balloon--day")).toBe(true);

    balloon.update(new Date("2026-12-31T06:10:00Z"), "Asia/Krasnoyarsk", true);
    expect(balloon.element.classList.contains("new-year-tree-balloon--night")).toBe(true);
    expect(balloon.element.classList.contains("new-year-tree-balloon--day")).toBe(false);
    expect(balloon.element.querySelector(".new-year-tree-balloon__branch")).toBeNull();
    expect(balloon.element.querySelector(".new-year-tree-balloon__lantern")).toBeNull();
    expect(balloon.element.querySelector(".new-year-tree-balloon__scene")).toBeNull();
    expect(balloon.element.querySelector(".new-year-tree-balloon__status").textContent).toBe(
      "До Нового года\nосталось"
    );

    balloon.update(new Date("2026-12-31T17:05:00Z"), "Asia/Krasnoyarsk");
    expect(balloon.element.querySelector(".new-year-tree-balloon__status").textContent).toBe(
      "Новый год\nнаступил!"
    );
    expect(balloon.element.querySelector(".new-year-tree-balloon__countdown").hidden).toBe(true);
    expect(balloon.element.classList.contains("new-year-tree-balloon--arrived")).toBe(true);

    balloon.element.querySelector(".new-year-tree-balloon__more").click();
    expect(opened).toEqual(["species"]);
  });
});
