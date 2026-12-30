const LATIN_LINE = /^\*([^*]+)\*$/;
const IMAGE_LINE = /^!\[([^\]]*)\]\(([^)]+)\)$/;

/** Разделы файла «Ёлки бывают разные»: заголовок, латинское имя, фото и абзацы. */
export function parseNewYearTreesMarkdown(markdown) {
  const normalized = String(markdown || "")
    .replace(/\r\n/g, "\n")
    .replace(/<!--[\s\S]*?-->/g, "");
  const parts = normalized.split(/^##\s+/m).slice(1);

  return parts
    .map((part) => {
      const lines = part.split("\n");
      const title = (lines[0] || "").trim();
      let latin = "";
      let image = "";
      let imageAlt = title;
      const paragraphs = [];
      let buffer = [];

      const flush = () => {
        const text = buffer.join(" ").replace(/\s+/g, " ").trim();
        buffer = [];
        if (text) {
          paragraphs.push(text);
        }
      };

      lines.slice(1).forEach((rawLine) => {
        const line = rawLine.trim();
        if (!line || /^#\s+/.test(line)) {
          flush();
          return;
        }

        const latinMatch = line.match(LATIN_LINE);
        if (!latin && latinMatch && paragraphs.length === 0 && !image) {
          latin = latinMatch[1].trim();
          return;
        }

        const imageMatch = line.match(IMAGE_LINE);
        if (imageMatch && !image) {
          flush();
          imageAlt = imageMatch[1].trim() || title;
          image = imageMatch[2].trim();
          return;
        }

        buffer.push(line);
      });
      flush();

      return { title, latin, image, imageAlt, paragraphs };
    })
    .filter((section) => section.title);
}

/** Случайный раздел. `random` можно подменить в тесте. */
export function pickRandomTreeSection(sections, random = Math.random) {
  if (!sections?.length) {
    return null;
  }
  const index = Math.min(sections.length - 1, Math.floor(random() * sections.length));
  return sections[index];
}

export function treeSectionKey(section) {
  return section?.latin || section?.title || "";
}

/** Случайный ещё не показанный раздел. Если все уже были, начинается новый круг без текущего. */
export function pickUnseenTreeSection(sections, seenKeys, random = Math.random, currentKey = "") {
  if (!sections?.length) {
    return null;
  }
  const seen = seenKeys instanceof Set ? seenKeys : new Set(seenKeys || []);
  const unseen = sections.filter((section) => !seen.has(treeSectionKey(section)));
  if (unseen.length) {
    return pickRandomTreeSection(unseen, random);
  }
  const recycled = currentKey
    ? sections.filter((section) => treeSectionKey(section) !== currentKey)
    : sections;
  return pickRandomTreeSection(recycled.length ? recycled : sections, random);
}

/** Относительный путь из markdown дополняется PUBLIC_URL, абсолютный остаётся как есть. */
export function resolveTreeImageUrl(imagePath, publicUrl = "") {
  if (!imagePath) {
    return "";
  }
  if (/^([a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(imagePath)) {
    return imagePath;
  }
  const base = publicUrl.endsWith("/") ? publicUrl.slice(0, -1) : publicUrl;
  return `${base}/${imagePath.replace(/^\.\//, "")}`;
}
