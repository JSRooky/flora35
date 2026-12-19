import { describePlaceNewYear } from "./newYearTime";
import {
  parseNewYearTreesMarkdown,
  pickRandomTreeSection,
  resolveTreeImageUrl
} from "./newYearTreesMarkdown";

const TREES_MARKDOWN = "docs/new-year-trees.md";
let treeSectionsPromise = null;

function appendFormattedText(parent, text) {
  const parts = String(text).split(/(\*\*[^*]+\*\*)/g);
  parts.forEach((part) => {
    if (!part) {
      return;
    }
    const bold = part.match(/^\*\*([^*]+)\*\*$/);
    if (bold) {
      const strong = document.createElement("strong");
      strong.textContent = bold[1];
      parent.appendChild(strong);
      return;
    }
    const italicParts = part.split(/(\*[^*]+\*)/g);
    italicParts.forEach((piece) => {
      if (!piece) {
        return;
      }
      const italic = piece.match(/^\*([^*]+)\*$/);
      if (italic) {
        const em = document.createElement("em");
        em.textContent = italic[1];
        parent.appendChild(em);
        return;
      }
      parent.appendChild(document.createTextNode(piece));
    });
  });
}

function loadTreeSections() {
  if (!treeSectionsPromise) {
    const publicUrl = process.env.PUBLIC_URL || "";
    treeSectionsPromise = fetch(resolveTreeImageUrl(TREES_MARKDOWN, publicUrl))
      .then((response) => {
        if (!response.ok) {
          throw new Error(`Не удалось прочитать ${TREES_MARKDOWN}`);
        }
        return response.text();
      })
      .then(parseNewYearTreesMarkdown)
      .catch((error) => {
        treeSectionsPromise = null;
        throw error;
      });
  }
  return treeSectionsPromise;
}

export function createTreeBalloonContent({ placeName, onOpenSpecies }) {
  const root = document.createElement("div");
  root.className = "new-year-tree-balloon";

  const city = document.createElement("p");
  city.className = "new-year-tree-balloon__city";
  city.textContent = placeName;

  const timeLabel = document.createElement("p");
  timeLabel.className = "new-year-tree-balloon__label";
  timeLabel.textContent = "Местное время";

  const time = document.createElement("p");
  time.className = "new-year-tree-balloon__time";

  const status = document.createElement("p");
  status.className = "new-year-tree-balloon__status";

  const countdown = document.createElement("p");
  countdown.className = "new-year-tree-balloon__countdown";

  const more = document.createElement("button");
  more.type = "button";
  more.className = "new-year-tree-balloon__more";
  more.textContent = "Ёлки бывают разные";
  more.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onOpenSpecies();
  });

  root.append(city, timeLabel, time, status, countdown, more);

  return {
    element: root,
    update(date, timeZone) {
      const description = describePlaceNewYear(date, timeZone);
      time.textContent = description.localTime;
      root.classList.toggle("new-year-tree-balloon--arrived", description.arrived);
      if (description.arrived) {
        status.textContent = "Новый год наступил!";
        countdown.hidden = true;
        countdown.textContent = "";
        return;
      }
      status.textContent = "До Нового года осталось";
      countdown.hidden = false;
      countdown.textContent = description.remaining;
    }
  };
}

export function createSpeciesPanel() {
  const panel = document.createElement("aside");
  panel.className = "new-year-trees-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-labelledby", "new-year-trees-panel-title");
  panel.setAttribute("aria-hidden", "true");
  panel.inert = true;

  const closeButton = document.createElement("button");
  closeButton.type = "button";
  closeButton.className = "new-year-trees-panel__close";
  closeButton.setAttribute("aria-label", "Закрыть");
  closeButton.textContent = "×";

  const body = document.createElement("div");
  body.className = "new-year-trees-panel__body";

  const kicker = document.createElement("p");
  kicker.className = "new-year-trees-panel__kicker";
  kicker.textContent = "Ёлки бывают разные";

  const title = document.createElement("h2");
  title.id = "new-year-trees-panel-title";
  title.className = "new-year-trees-panel__title";
  title.textContent = "Ёлки бывают разные";

  const latin = document.createElement("p");
  latin.className = "new-year-trees-panel__latin";
  latin.hidden = true;
  const latinName = document.createElement("em");
  latin.appendChild(latinName);

  const figure = document.createElement("figure");
  figure.className = "new-year-trees-panel__photo";
  const image = document.createElement("img");
  image.className = "new-year-trees-panel__photo-image";
  image.alt = "";
  image.hidden = true;
  const placeholder = document.createElement("span");
  placeholder.className = "new-year-trees-panel__photo-placeholder";
  placeholder.textContent = "Место для фотографии";
  image.addEventListener("load", () => {
    if (!image.getAttribute("src")) {
      return;
    }
    image.hidden = false;
    placeholder.hidden = true;
    figure.classList.add("new-year-trees-panel__photo--filled");
  });
  image.addEventListener("error", () => {
    image.hidden = true;
    image.removeAttribute("src");
    placeholder.hidden = false;
    figure.classList.remove("new-year-trees-panel__photo--filled");
  });
  figure.append(image, placeholder);

  const textHost = document.createElement("div");
  textHost.className = "new-year-trees-panel__text-host";

  body.append(kicker, title, latin, figure, textHost);

  const showSection = (section) => {
    title.textContent = section?.title || "Ёлки бывают разные";
    latinName.textContent = section?.latin || "";
    latin.hidden = !section?.latin;
    textHost.replaceChildren();
    (section?.paragraphs || ["Не удалось прочитать описания ёлок."]).forEach((text) => {
      const paragraph = document.createElement("p");
      paragraph.className = "new-year-trees-panel__text";
      appendFormattedText(paragraph, text);
      textHost.appendChild(paragraph);
    });

    figure.classList.remove("new-year-trees-panel__photo--filled");
    placeholder.hidden = false;
    image.hidden = true;
    image.alt = section?.imageAlt || section?.title || "";
    const imageUrl = resolveTreeImageUrl(section?.image, process.env.PUBLIC_URL || "");
    if (imageUrl) {
      image.src = imageUrl;
      return;
    }
    image.removeAttribute("src");
  };

  panel.append(closeButton, body);

  let open = false;
  let showRequest = 0;
  const setOpen = (next) => {
    open = next;
    panel.classList.toggle("new-year-trees-panel--open", open);
    panel.setAttribute("aria-hidden", open ? "false" : "true");
    panel.inert = !open;
    if (open) {
      closeButton.focus();
    }
  };

  // При каждом открытии панели показывается случайная ёлка.
  const showRandomSection = () => {
    const request = showRequest + 1;
    showRequest = request;
    loadTreeSections()
      .then((sections) => {
        if (request !== showRequest) {
          return;
        }
        showSection(pickRandomTreeSection(sections));
      })
      .catch(() => {
        if (request !== showRequest) {
          return;
        }
        showSection(null);
      });
  };

  closeButton.addEventListener("click", () => setOpen(false));

  return {
    element: panel,
    isOpen: () => open,
    open: () => {
      setOpen(true);
      showRandomSection();
    },
    close: () => setOpen(false),
    destroy() {
      panel.remove();
    }
  };
}
