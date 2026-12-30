import fs from "fs";
import path from "path";
import {
  parseNewYearTreesMarkdown,
  pickRandomTreeSection,
  pickUnseenTreeSection,
  resolveTreeImageUrl,
  treeSectionKey
} from "./newYearTreesMarkdown";

const SAMPLE = `<!-- комментарий -->
## Сосна обыкновенная

*Pinus sylvestris*

![Сосна обыкновенная](images/new_year_trees/pinus-sylvestris.jpg)

Первый абзац
продолжается.

Второй абзац.

# Часть 2. Ели

## Ель обыкновенная

*Picea abies*

Без фотографии.
`;

describe("New Year trees markdown", () => {
  test("reads a section title, latin name, image and paragraphs", () => {
    const sections = parseNewYearTreesMarkdown(SAMPLE);

    expect(sections).toHaveLength(2);
    expect(sections[0]).toMatchObject({
      title: "Сосна обыкновенная",
      latin: "Pinus sylvestris",
      image: "images/new_year_trees/pinus-sylvestris.jpg",
      imageAlt: "Сосна обыкновенная"
    });
    expect(sections[0].paragraphs).toEqual(["Первый абзац продолжается.", "Второй абзац."]);
    expect(sections[1]).toMatchObject({
      title: "Ель обыкновенная",
      latin: "Picea abies",
      image: ""
    });
    expect(sections[0].paragraphs.some((paragraph) => paragraph.includes("Часть"))).toBe(false);
    expect(sections[1].paragraphs).toEqual(["Без фотографии."]);
  });

  test("picks a section from the file and resolves a site image path", () => {
    const sections = parseNewYearTreesMarkdown(SAMPLE);

    expect(pickRandomTreeSection(sections, () => 0).title).toBe("Сосна обыкновенная");
    expect(pickRandomTreeSection(sections, () => 0.99).title).toBe("Ель обыкновенная");
    expect(treeSectionKey(sections[0])).toBe("Pinus sylvestris");
    expect(pickUnseenTreeSection(sections, new Set(["Pinus sylvestris"]), () => 0).title).toBe(
      "Ель обыкновенная"
    );
    expect(
      pickUnseenTreeSection(
        sections,
        new Set(["Pinus sylvestris", "Picea abies"]),
        () => 0,
        "Picea abies"
      ).title
    ).toBe("Сосна обыкновенная");
    expect(resolveTreeImageUrl("images/new_year_trees/pinus-sylvestris.jpg", "/flora35")).toBe(
      "/flora35/images/new_year_trees/pinus-sylvestris.jpg"
    );
    expect(resolveTreeImageUrl("/images/new_year_trees/pinus-sylvestris.jpg", "/flora35")).toBe(
      "/images/new_year_trees/pinus-sylvestris.jpg"
    );
  });

  test("reads every species card from the published markdown", () => {
    const markdown = fs.readFileSync(
      path.join(__dirname, "../../public/docs/new-year-trees.md"),
      "utf8"
    );
    const sections = parseNewYearTreesMarkdown(markdown);
    const titles = sections.map((section) => section.title);

    expect(titles).toContain("Сосна обыкновенная");
    expect(titles).toContain("Ель аянская");
    expect(titles).toContain("Пихта грациозная");
    expect(titles).toContain("Микробиота перекрёстнопарная");
    expect(sections.every((section) => section.latin && section.image && section.paragraphs.length >= 2)).toBe(
      true
    );
    expect(sections.every((section) => section.image.startsWith("images/new_year_trees/"))).toBe(true);
    expect(sections.some((section) => section.paragraphs.some((paragraph) => paragraph.startsWith("#")))).toBe(
      false
    );
    expect(
      sections.some((section) =>
        section.paragraphs.some((paragraph) => paragraph.includes("О дереве") || paragraph.includes("О растении"))
      )
    ).toBe(false);
    expect(sections.every((section) => section.paragraphs.some((paragraph) => /^\*[^*]+\*$/.test(paragraph)))).toBe(
      true
    );
  });

  test("publishes forty-six cards", () => {
    expect(publishedSections()).toHaveLength(46);
  });
});

const PUBLISHED_SECTIONS = parseNewYearTreesMarkdown(
  fs.readFileSync(path.join(__dirname, "../../public/docs/new-year-trees.md"), "utf8")
);

function publishedSections() {
  return PUBLISHED_SECTIONS;
}

describe("New Year tree card photos", () => {
  test.each(PUBLISHED_SECTIONS.map((section) => [section.title, section]))(
    "%s has a readable JPEG and card text",
    (_title, section) => {
      const imagePath = path.join(__dirname, "../../public", section.image);
      const bytes = fs.readFileSync(imagePath);

      expect(section.latin).toBeTruthy();
      expect(section.imageAlt).toBe(section.title);
      expect(section.image.startsWith("images/new_year_trees/")).toBe(true);
      expect(section.paragraphs.length).toBeGreaterThanOrEqual(2);
      expect(bytes.length).toBeGreaterThan(8000);
      expect(bytes[0]).toBe(0xff);
      expect(bytes[1]).toBe(0xd8);
      expect(bytes[2]).toBe(0xff);
      expect(resolveTreeImageUrl(section.image, "/flora35")).toBe(`/flora35/${section.image}`);
    }
  );
});