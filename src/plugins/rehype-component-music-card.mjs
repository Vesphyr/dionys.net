import fs from "node:fs";
import path from "node:path";
import { h } from "hastscript";

const PLAYLIST_PATH = path.resolve("functions/api/music/playlist.json");

let cachedTracks = null;

function loadTracks() {
  if (cachedTracks) return cachedTracks;
  try {
    const raw = fs.readFileSync(PLAYLIST_PATH, "utf8");
    const parsed = JSON.parse(raw);
    cachedTracks = Array.isArray(parsed) ? parsed : [];
  } catch {
    cachedTracks = [];
  }
  return cachedTracks;
}

function formatDuration(ms) {
  if (!Number.isFinite(ms) || ms <= 0) return "";
  const totalSec = Math.round(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function MusicCardComponent(properties) {
  const id = String(properties?.id ?? "").trim();
  if (!id) {
    return h(
      "div",
      { class: "hidden" },
      'Invalid music-card directive. Expected ::music-card{id="<trackId>"}',
    );
  }
  const track = loadTracks().find((item) => String(item.id) === id);
  if (!track) {
    return h(
      "div",
      { class: "hidden" },
      `music-card directive references unknown track id: ${id}`,
    );
  }

  const kicker = String(properties?.label ?? "推荐曲目").trim() || "推荐曲目";
  const durationLabel = formatDuration(track.duration);
  const metaText = durationLabel
    ? `${track.artist} · ${durationLabel}`
    : String(track.artist ?? "");

  return h(
    "div",
    {
      class: "music-rec-card",
      "data-music-card": "",
      "data-playing": "false",
    },
    [
      h("img", {
        class: "music-rec-cover",
        src: track.pic,
        alt: `${track.name} 封面`,
        width: "72",
        height: "72",
        loading: "lazy",
        decoding: "async",
      }),
      h("div", { class: "music-rec-body" }, [
        h("p", { class: "music-rec-kicker" }, kicker),
        h("p", { class: "music-rec-title" }, track.name),
        h("p", { class: "music-rec-meta" }, metaText),
      ]),
      h(
        "button",
        {
          type: "button",
          class: "music-rec-play",
          "data-music-play-track": String(track.id),
          "data-playing": "false",
          "aria-pressed": "false",
          "aria-label": `播放 ${track.name}`,
        },
        [
          h("span", { class: "music-rec-play-icon", "aria-hidden": "true" }),
          h("span", { "data-music-play-label": "" }, "播放"),
        ],
      ),
    ],
  );
}
