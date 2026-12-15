import fs from "fs";
import path from "path";
import {
  parseNewYearTreesMarkdown,
  pickRandomTreeSection,
  resolveTreeImageUrl
} from "./newYearTreesMarkdown";

const SAMPLE = `<!-- комментарий -->
## Сосна обыкновенная

*Pinus sylvestris*

![Сосна обыкновенная](images/pinus-sylvestris.jpg)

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
      image: "images/pinus-sylvestris.jpg",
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
    expect(resolveTreeImageUrl("images/pinus-sylvestris.jpg", "/flora35")).toBe(
      "/flora35/images/pinus-sylvestris.jpg"
    );
    expect(resolveTreeImageUrl("/images/pinus-sylvestris.jpg", "/flora35")).toBe(
      "/images/pinus-sylvestris.jpg"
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
});