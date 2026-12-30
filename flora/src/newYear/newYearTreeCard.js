import { fetchNewYearAsset, resolveNewYearMediaUrl } from "./newYearPreload";
import { createNewYearSnowfall } from "./newYearSnow";
import { describePlaceNewYear } from "./newYearTime";
import {
  parseNewYearTreesMarkdown,
  pickUnseenTreeSection,
  resolveTreeImageUrl,
  treeSectionKey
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
    treeSectionsPromise = fetchNewYearAsset(resolveTreeImageUrl(TREES_MARKDOWN, publicUrl))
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

function popupAssetUrl(fileName) {
  return resolveNewYearMediaUrl(`${process.env.PUBLIC_URL || ""}/images/new_year_popup/${fileName}`);
}

function ensurePopupCssVars() {
  if (typeof document === "undefined") {
    return;
  }
  const root = document.documentElement;
  const files = {
    "--ny-popup-light-card": "light-background.png",
    "--ny-popup-night-card": "dark-background.png",
    "--ny-popup-close": "light-close.png",
    "--ny-popup-button": "light-button-alt.png"
  };
  Object.entries(files).forEach(([name, fileName]) => {
    root.style.setProperty(name, `url("${popupAssetUrl(fileName)}")`);
  });
  root.dataset.floraNewYearPopupAssets = "on";
}

if (typeof document !== "undefined") {
  ensurePopupCssVars();
}

function createDecorImage(className, fileName) {
  const image = document.createElement("img");
  image.className = className;
  image.alt = "";
  image.draggable = false;
  image.src = popupAssetUrl(fileName);
  return image;
}

export function createTreeBalloonContent({ placeName, onOpenSpecies }) {
  ensurePopupCssVars();

  const root = document.createElement("div");
  root.className = "new-year-tree-balloon new-year-tree-balloon--day";

  const head = document.createElement("div");
  head.className = "new-year-tree-balloon__head";

  const city = document.createElement("p");
  city.className = "new-year-tree-balloon__city";
  city.textContent = placeName;

  head.append(city);

  const divider = createDecorImage(
    "new-year-tree-balloon__divider",
    "light-divider.png"
  );

  const time = document.createElement("p");
  time.className = "new-year-tree-balloon__time";

  const moment = document.createElement("div");
  moment.className = "new-year-tree-balloon__moment";

  const status = document.createElement("p");
  status.className = "new-year-tree-balloon__status";

  const countdown = document.createElement("p");
  countdown.className = "new-year-tree-balloon__countdown";

  moment.append(status, time, countdown);

  const statusIcon = createDecorImage(
    "new-year-tree-balloon__status-icon",
    "light-calendar.png"
  );
  status.append(statusIcon, document.createElement("span"));

  const more = document.createElement("button");
  more.type = "button";
  more.className = "new-year-tree-balloon__more";
  const moreIcon = createDecorImage(
    "new-year-tree-balloon__more-icon",
    "light-cone.png"
  );
  const moreText = document.createElement("span");
  moreText.textContent = "Ёлки бывают разные";
  more.append(moreIcon, moreText);
  more.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    onOpenSpecies();
  });

  root.append(createNewYearSnowfall({ count: 22 }), head, divider, moment, more);

  let themeReady = false;
  const applyTheme = (night) => {
    root.classList.toggle("new-year-tree-balloon--night", night);
    root.classList.toggle("new-year-tree-balloon--day", !night);
    divider.src = popupAssetUrl("light-divider.png");
    statusIcon.src = popupAssetUrl("light-calendar.png");
    moreIcon.src = popupAssetUrl("light-cone.png");
  };

  const enableThemeTransition = () => {
    if (themeReady) {
      return;
    }
    themeReady = true;
    const arm = () => {
      root.classList.add("new-year-tree-balloon--theme-ready");
      const popup = root.closest(".new-year-tree-popup");
      if (popup) {
        popup.classList.add("new-year-tree-popup--theme-ready");
        return;
      }
      if (typeof requestAnimationFrame === "function") {
        requestAnimationFrame(arm);
      }
    };
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => requestAnimationFrame(arm));
      return;
    }
    arm();
  };

  const statusText = status.querySelector("span");

  applyTheme(false);

  return {
    element: root,
    update(date, timeZone, night = false) {
      const description = describePlaceNewYear(date, timeZone);
      applyTheme(Boolean(night));
      enableThemeTransition();
      time.textContent = description.localTime;
      root.classList.toggle("new-year-tree-balloon--arrived", description.arrived);
      statusIcon.hidden = true;
      if (description.arrived) {
        statusText.textContent = "Новый год\nнаступил!";
        countdown.hidden = true;
        countdown.textContent = "";
        return true;
      }
      statusText.textContent = "До Нового года\nосталось";
      countdown.hidden = false;
      countdown.textContent = description.remaining || "";
      return false;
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

  const moreButton = document.createElement("button");
  moreButton.type = "button";
  moreButton.className = "new-year-trees-panel__more";
  moreButton.textContent = "... и другие ёлки";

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
    const imageUrl = resolveNewYearMediaUrl(
      resolveTreeImageUrl(section?.image, process.env.PUBLIC_URL || "")
    );
    if (imageUrl) {
      image.src = imageUrl;
      return;
    }
    image.removeAttribute("src");
  };

  const closeBar = document.createElement("button");
  closeBar.type = "button";
  closeBar.className = "new-year-trees-panel__close-bar";
  closeBar.textContent = "Закрыть";

  panel.append(closeButton, body, moreButton, closeBar);

  let open = false;
  let showRequest = 0;
  const shownKeys = new Set();
  let currentKey = "";

  const setOpen = (next) => {
    open = next;
    panel.classList.toggle("new-year-trees-panel--open", open);
    panel.setAttribute("aria-hidden", open ? "false" : "true");
    panel.inert = !open;
    if (open) {
      closeButton.focus();
      return;
    }
    shownKeys.clear();
    currentKey = "";
  };

  const showNextSection = () => {
    const request = showRequest + 1;
    showRequest = request;
    moreButton.disabled = true;
    loadTreeSections()
      .then((sections) => {
        if (request !== showRequest) {
          return;
        }
        const unseenLeft = sections.some((section) => !shownKeys.has(treeSectionKey(section)));
        if (!unseenLeft) {
          shownKeys.clear();
          if (currentKey) {
            shownKeys.add(currentKey);
          }
        }
        const section = pickUnseenTreeSection(sections, shownKeys, Math.random, currentKey);
        if (section) {
          currentKey = treeSectionKey(section);
          shownKeys.add(currentKey);
        }
        showSection(section);
        body.scrollTop = 0;
        moreButton.disabled = sections.length < 2;
      })
      .catch(() => {
        if (request !== showRequest) {
          return;
        }
        showSection(null);
        moreButton.disabled = true;
      });
  };

  const onDocumentPointerDown = (event) => {
    if (!open || panel.contains(event.target)) {
      return;
    }
    setOpen(false);
  };

  closeButton.addEventListener("click", () => setOpen(false));
  closeBar.addEventListener("click", () => setOpen(false));
  moreButton.addEventListener("click", (event) => {
    event.preventDefault();
    showNextSection();
  });
  document.addEventListener("pointerdown", onDocumentPointerDown);

  return {
    element: panel,
    isOpen: () => open,
    open: () => {
      if (!open) {
        shownKeys.clear();
        currentKey = "";
        setOpen(true);
        showNextSection();
        return;
      }
      setOpen(true);
    },
    close: () => setOpen(false),
    destroy() {
      document.removeEventListener("pointerdown", onDocumentPointerDown);
      panel.remove();
    }
  };
}
