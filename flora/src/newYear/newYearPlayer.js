import { fetchNewYearAsset, resolveNewYearMediaUrl } from "./newYearPreload";
import { createNewYearPlayerAurora } from "./newYearPlayerAurora";
import { createNewYearSnowfall } from "./newYearSnow";

export const NEW_YEAR_AUDIO_DIR = "audio/new-year";

export function newYearTrackUrl(file, publicUrl = process.env.PUBLIC_URL || "") {
  return `${publicUrl}/${NEW_YEAR_AUDIO_DIR}/${encodeURIComponent(file)}`;
}

export function newYearPlaylistUrl(publicUrl = process.env.PUBLIC_URL || "") {
  return `${publicUrl}/${NEW_YEAR_AUDIO_DIR}/playlist.json`;
}

export function trackFromNewYearFile(file) {
  const title = String(file || "").replace(/\.mp3$/i, "").trim();
  return {
    id: file,
    title: title || file,
    file
  };
}

export function tracksFromNewYearCatalog(files) {
  if (!Array.isArray(files)) {
    return [];
  }

  return files
    .filter((file) => typeof file === "string" && /\.mp3$/i.test(file) && !/[\\/]/.test(file))
    .sort((left, right) => left.localeCompare(right, "ru", { sensitivity: "base" }))
    .map(trackFromNewYearFile);
}

export async function loadNewYearTracks(publicUrl = process.env.PUBLIC_URL || "") {
  try {
    const response = await fetchNewYearAsset(newYearPlaylistUrl(publicUrl));
    if (!response.ok) {
      return [];
    }
    return tracksFromNewYearCatalog(await response.json());
  } catch {
    return [];
  }
}

function assetUrl(theme, file, publicUrl) {
  return resolveNewYearMediaUrl(`${publicUrl}/images/new_year_player/${theme}/${file}`);
}

function formatClock(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) {
    return "0:00";
  }
  const whole = Math.floor(seconds);
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

function glyph(theme, src) {
  const image = document.createElement("img");
  image.className = `new-year-player__glyph new-year-player__glyph--${theme}`;
  image.src = src;
  image.alt = "";
  image.draggable = false;
  return image;
}

function iconButton(className, label, lightSrc, darkSrc) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = className;
  button.setAttribute("aria-label", label);
  button.append(glyph("light", lightSrc), glyph("dark", darkSrc));
  return button;
}

export function createNewYearPlayer({
  tracks: initialTracks,
  publicUrl = process.env.PUBLIC_URL || "",
  onUserGesture
} = {}) {
  let tracks = Array.isArray(initialTracks) ? initialTracks : [];
  let destroyed = false;
  let index = 0;
  let expanded = false;
  let volume = 0.1;
  let visible = true;
  let night = false;
  let shuffle = false;
  let repeat = false;
  let playlistOpen = false;

  const light = (file) => assetUrl("light", file, publicUrl);
  const dark = (file) => assetUrl("dark", file, publicUrl);

  const root = document.createElement("div");
  root.className = "new-year-player";
  root.setAttribute("role", "region");
  root.setAttribute("aria-label", "Слушать Новый год");
  root.style.setProperty("--ny-player-light-bg", `url("${light("background.png")}")`);
  root.style.setProperty("--ny-player-dark-bg", `url("${dark("background.png")}")`);

  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "new-year-player__toggle";
  const toggleLabel = document.createElement("span");
  toggleLabel.className = "new-year-player__toggle-label";
  toggleLabel.textContent = "Слушать Новый год";
  toggle.append(createNewYearSnowfall({ count: 8 }), toggleLabel);

  const panel = document.createElement("div");
  panel.className = "new-year-player__panel";
  panel.hidden = true;

  const body = document.createElement("div");
  body.className = "new-year-player__body";

  const title = document.createElement("p");
  title.className = "new-year-player__title";

  const progressRow = document.createElement("div");
  progressRow.className = "new-year-player__progress-row";

  const progress = document.createElement("input");
  progress.type = "range";
  progress.className = "new-year-player__progress";
  progress.min = "0";
  progress.max = "1000";
  progress.value = "0";
  progress.setAttribute("aria-label", "Место в композиции");

  const time = document.createElement("span");
  time.className = "new-year-player__time";
  time.textContent = "0:00 / 0:00";

  const transport = document.createElement("div");
  transport.className = "new-year-player__transport";

  const shuffleButton = iconButton(
    "new-year-player__icon",
    "Перемешать",
    light("shuffle.png"),
    dark("shuffle.png")
  );
  const previous = iconButton(
    "new-year-player__icon",
    "Предыдущая композиция",
    light("previous.png"),
    dark("previous.png")
  );
  const play = document.createElement("button");
  play.type = "button";
  play.className = "new-year-player__play";
  play.setAttribute("aria-label", "Слушать");
  const playLight = glyph("light", light("play.png"));
  const playDark = glyph("dark", dark("play.png"));
  const pauseLight = glyph("light", light("pause.png"));
  const pauseDark = glyph("dark", dark("pause.png"));
  playLight.classList.add("new-year-player__glyph--play");
  playDark.classList.add("new-year-player__glyph--play");
  pauseLight.classList.add("new-year-player__glyph--pause");
  pauseDark.classList.add("new-year-player__glyph--pause");
  play.append(playLight, playDark, pauseLight, pauseDark);

  const next = iconButton(
    "new-year-player__icon",
    "Следующая композиция",
    light("next.png"),
    dark("next.png")
  );
  const repeatButton = iconButton(
    "new-year-player__icon",
    "Повтор",
    light("repeat.png"),
    dark("repeat.png")
  );

  const volumeWrap = document.createElement("label");
  volumeWrap.className = "new-year-player__volume";
  volumeWrap.append(
    glyph("light", light("volume.png")),
    glyph("dark", dark("volume.png"))
  );
  const volumeInput = document.createElement("input");
  volumeInput.type = "range";
  volumeInput.min = "0";
  volumeInput.max = "100";
  volumeInput.value = String(Math.round(volume * 100));
  volumeInput.setAttribute("aria-label", "Громкость");
  volumeWrap.appendChild(volumeInput);

  const side = document.createElement("div");
  side.className = "new-year-player__side";
  const playlistButton = iconButton(
    "new-year-player__icon",
    "Список композиций",
    light("playlist.png"),
    dark("playlist.png")
  );
  const collapse = document.createElement("button");
  collapse.type = "button";
  collapse.className = "new-year-player__icon new-year-player__more";
  collapse.setAttribute("aria-label", "Свернуть плеер");
  collapse.innerHTML = "<span></span><span></span><span></span>";
  side.append(playlistButton, collapse);

  const playlist = document.createElement("div");
  playlist.className = "new-year-player__playlist";
  playlist.hidden = true;

  const status = document.createElement("p");
  status.className = "new-year-player__status";
  status.hidden = true;

  progressRow.append(progress, time);
  transport.append(shuffleButton, previous, play, next, repeatButton, volumeWrap);
  body.append(title, progressRow, transport);
  panel.append(
    createNewYearSnowfall({ count: 12 }),
    body,
    side
  );
  const audio = document.createElement("audio");
  audio.preload = "none";
  audio.volume = volume;

  const aurora = createNewYearPlayerAurora({ audio, root });
  root.append(aurora.element, toggle, panel, playlist, status, audio);

  const currentTrack = () => tracks[index] ?? tracks[0];

  const setRangeFill = (input, ratio) => {
    input.style.setProperty("--ny-progress", `${Math.round(ratio * 1000) / 10}%`);
  };

  const paintPlaylist = () => {
    playlist.replaceChildren();
    tracks.forEach((track, trackIndex) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "new-year-player__track";
      item.textContent = track.title;
      item.classList.toggle("new-year-player__track--current", trackIndex === index);
      item.addEventListener("click", () => {
        onUserGesture?.();
        index = trackIndex;
        loadCurrent();
        playCurrent();
      });
      playlist.appendChild(item);
    });
    playlist.hidden = !playlistOpen;
  };

  const paint = () => {
    const track = currentTrack();
    const playing = !audio.paused && !audio.ended;
    title.textContent = track?.title ?? "";
    toggleLabel.textContent = playing ? "Слушать Новый год · играет" : "Слушать Новый год";
    play.setAttribute("aria-label", playing ? "Пауза" : "Слушать");
    shuffleButton.classList.toggle("new-year-player__icon--on", shuffle);
    repeatButton.classList.toggle("new-year-player__icon--on", repeat);
    panel.hidden = !expanded;
    toggle.hidden = expanded;
    root.classList.toggle("new-year-player--open", expanded);
    root.classList.toggle("new-year-player--night", night);
    root.classList.toggle("new-year-player--playing", playing);
    root.hidden = !visible;
    aurora.setNight(night);
    aurora.setPlaying(playing && visible);
    paintPlaylist();
  };

  const loadCurrent = () => {
    const track = currentTrack();
    status.hidden = true;
    status.textContent = "";
    progress.value = "0";
    setRangeFill(progress, 0);
    time.textContent = "0:00 / 0:00";
    if (!track) {
      audio.removeAttribute("src");
      return;
    }
    audio.src = resolveNewYearMediaUrl(newYearTrackUrl(track.file, publicUrl));
  };

  const showMissing = () => {
    status.hidden = false;
    status.textContent = "Не удалось открыть запись";
    paint();
  };

  const playCurrent = () => {
    if (!currentTrack()) {
      return;
    }
    onUserGesture?.();
    const pending = audio.play();
    if (pending?.catch) {
      pending.catch(() => {
        showMissing();
      });
    }
    paint();
  };

  const step = (direction) => {
    if (tracks.length < 1) {
      return;
    }
    if (shuffle && tracks.length > 1) {
      let nextIndex = index;
      while (nextIndex === index) {
        nextIndex = Math.floor(Math.random() * tracks.length);
      }
      index = nextIndex;
      return;
    }
    index = (index + direction + tracks.length) % tracks.length;
  };

  toggle.addEventListener("click", () => {
    onUserGesture?.();
    expanded = true;
    paint();
  });

  collapse.addEventListener("click", () => {
    expanded = false;
    playlistOpen = false;
    paint();
  });

  playlistButton.addEventListener("click", () => {
    playlistOpen = !playlistOpen;
    paint();
  });

  shuffleButton.addEventListener("click", () => {
    shuffle = !shuffle;
    paint();
  });

  repeatButton.addEventListener("click", () => {
    repeat = !repeat;
    paint();
  });

  play.addEventListener("click", () => {
    if (audio.paused || audio.ended) {
      playCurrent();
      return;
    }
    audio.pause();
    paint();
  });

  previous.addEventListener("click", () => {
    onUserGesture?.();
    const shouldContinue = !audio.paused;
    step(-1);
    loadCurrent();
    if (shouldContinue) {
      playCurrent();
    } else {
      paint();
    }
  });

  next.addEventListener("click", () => {
    onUserGesture?.();
    const shouldContinue = !audio.paused;
    step(1);
    loadCurrent();
    if (shouldContinue) {
      playCurrent();
    } else {
      paint();
    }
  });

  audio.addEventListener("timeupdate", () => {
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      return;
    }
    const ratio = audio.currentTime / audio.duration;
    progress.value = String(Math.round(ratio * 1000));
    setRangeFill(progress, ratio);
    time.textContent = `${formatClock(audio.currentTime)} / ${formatClock(audio.duration)}`;
  });

  audio.addEventListener("ended", () => {
    if (repeat) {
      audio.currentTime = 0;
      playCurrent();
      return;
    }
    step(1);
    loadCurrent();
    playCurrent();
  });

  audio.addEventListener("play", paint);
  audio.addEventListener("pause", paint);
  audio.addEventListener("error", showMissing);

  progress.addEventListener("input", () => {
    const ratio = Number(progress.value) / 1000;
    setRangeFill(progress, ratio);
    if (!Number.isFinite(audio.duration) || audio.duration <= 0) {
      return;
    }
    audio.currentTime = ratio * audio.duration;
  });

  volumeInput.addEventListener("input", () => {
    volume = Number(volumeInput.value) / 100;
    audio.volume = volume;
    setRangeFill(volumeInput, volume);
  });

  setRangeFill(progress, 0);
  setRangeFill(volumeInput, volume);
  loadCurrent();
  paint();

  if (!Array.isArray(initialTracks)) {
    loadNewYearTracks(publicUrl).then((loaded) => {
      if (destroyed) {
        return;
      }
      tracks = loaded;
      index = 0;
      loadCurrent();
      paint();
    });
  }

  return {
    element: root,
    setNight(nextNight) {
      const resolved = Boolean(nextNight);
      if (resolved === night) {
        return;
      }
      night = resolved;
      paint();
    },
    setVisible(nextVisible) {
      visible = Boolean(nextVisible);
      if (!visible) {
        audio.pause();
      }
      paint();
    },
    destroy() {
      destroyed = true;
      aurora.destroy();
      audio.pause();
      audio.removeAttribute("src");
      audio.load?.();
      root.remove();
    }
  };
}
