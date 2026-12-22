import {
  createNewYearPlayer,
  newYearPlaylistUrl,
  newYearTrackUrl,
  trackFromNewYearFile,
  tracksFromNewYearCatalog
} from "./newYearPlayer";

const TRACKS = [
  trackFromNewYearFile("Снег Над Ленинградом.mp3"),
  trackFromNewYearFile("Кабы Не Было Зимы.mp3")
];

describe("New Year player", () => {
  test("builds the playlist from mp3 names in the catalog", () => {
    expect(
      tracksFromNewYearCatalog([
        "playlist.json",
        "Кабы Не Было Зимы.mp3",
        "notes.txt",
        "Снег Над Ленинградом.mp3",
        "folder/skip.mp3"
      ]).map((track) => track.title)
    ).toEqual(["Кабы Не Было Зимы", "Снег Над Ленинградом"]);
    expect(newYearTrackUrl("Снег Над Ленинградом.mp3", "/flora35")).toBe(
      "/flora35/audio/new-year/%D0%A1%D0%BD%D0%B5%D0%B3%20%D0%9D%D0%B0%D0%B4%20%D0%9B%D0%B5%D0%BD%D0%B8%D0%BD%D0%B3%D1%80%D0%B0%D0%B4%D0%BE%D0%BC.mp3"
    );
    expect(newYearPlaylistUrl("/flora35")).toBe("/flora35/audio/new-year/playlist.json");
  });

  test("starts collapsed and opens the controls without playing", () => {
    const player = createNewYearPlayer({ publicUrl: "/flora35", tracks: TRACKS });
    document.body.appendChild(player.element);
    const toggle = player.element.querySelector(".new-year-player__toggle");
    const panel = player.element.querySelector(".new-year-player__panel");
    const audio = player.element.querySelector("audio");

    expect(toggle.textContent).toBe("Слушать Новый год");
    expect(player.element.querySelector(".new-year-player__glow")).not.toBeNull();
    expect(panel.hidden).toBe(true);
    expect(audio.paused).toBe(true);
    expect(audio.volume).toBeCloseTo(0.1);
    expect(player.element.querySelector("[aria-label='Громкость']").value).toBe("10");
    expect(player.element.querySelector(".new-year-player__title").textContent).toBe(
      "Снег Над Ленинградом"
    );

    toggle.click();
    expect(panel.hidden).toBe(false);
    expect(audio.paused).toBe(true);
    expect(audio.getAttribute("src")).toBe(
      "/flora35/audio/new-year/%D0%A1%D0%BD%D0%B5%D0%B3%20%D0%9D%D0%B0%D0%B4%20%D0%9B%D0%B5%D0%BD%D0%B8%D0%BD%D0%B3%D1%80%D0%B0%D0%B4%D0%BE%D0%BC.mp3"
    );

    player.destroy();
    expect(player.element.isConnected).toBe(false);
  });

  test("steps through the playlist and hides without dropping the volume choice", () => {
    const player = createNewYearPlayer({ publicUrl: "", tracks: TRACKS });
    document.body.appendChild(player.element);
    const next = player.element.querySelector("[aria-label='Следующая композиция']");
    const volume = player.element.querySelector("[aria-label='Громкость']");
    const audio = player.element.querySelector("audio");

    volume.value = "40";
    volume.dispatchEvent(new Event("input", { bubbles: true }));
    next.click();

    expect(player.element.querySelector(".new-year-player__title").textContent).toBe(
      "Кабы Не Было Зимы"
    );
    expect(audio.volume).toBeCloseTo(0.4);

    player.setVisible(false);
    expect(player.element.hidden).toBe(true);
    expect(audio.paused).toBe(true);
    expect(audio.volume).toBeCloseTo(0.4);

    player.destroy();
  });

  test("does not rebuild the player when the night theme stays the same", () => {
    const player = createNewYearPlayer({ publicUrl: "", tracks: TRACKS });
    document.body.appendChild(player.element);
    player.setNight(true);
    const playlist = player.element.querySelector(".new-year-player__playlist");
    const firstTrack = playlist.querySelector(".new-year-player__track");

    player.setNight(true);
    expect(player.element.classList.contains("new-year-player--night")).toBe(true);
    expect(playlist.querySelector(".new-year-player__track")).toBe(firstTrack);

    player.setNight(false);
    expect(player.element.classList.contains("new-year-player--night")).toBe(false);
    player.destroy();
  });
});
