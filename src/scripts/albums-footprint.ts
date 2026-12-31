import { registerPageScript } from "./page-lifecycle.ts";

interface StopInfo {
  id: string;
  title: string;
  shortLabel: string;
  stamp: string;
  region: string;
  journeyId: string;
  location: string;
  date: string;
  coordsLabel: string;
  mediaLabel: string;
  albumHref: string;
  postHref?: string;
  postLabel?: string;
}

interface FilterState {
  type: "all" | "journey" | "region";
  value: string;
}

function readFilterFromUrl(): FilterState {
  const params = new URLSearchParams(window.location.search);
  const journey = params.get("journey")?.trim();
  if (journey) return { type: "journey", value: journey };
  const region = params.get("region")?.trim();
  if (region) return { type: "region", value: region };
  return { type: "all", value: "all" };
}

function matchesFilter(
  meta: { region: string; journeyId: string },
  filter: FilterState,
): boolean {
  if (filter.type === "all") return true;
  if (filter.type === "journey") return meta.journeyId === filter.value;
  return meta.region === filter.value;
}

function syncUrlParams(filter: FilterState, selectedId: string) {
  const params = new URLSearchParams(window.location.search);
  params.delete("journey");
  params.delete("region");
  if (filter.type === "journey") {
    params.set("journey", filter.value);
  } else if (filter.type === "region") {
    params.set("region", filter.value);
  }
  if (selectedId) {
    params.set("stop", selectedId);
  } else {
    params.delete("stop");
  }
  const qs = params.toString();
  const nextUrl = `${window.location.pathname}${qs ? `?${qs}` : ""}${window.location.hash}`;
  window.history.replaceState(window.history.state, "", nextUrl);
}

registerPageScript("albums-footprint", {
  shouldRun() {
    return document.querySelector("[data-footprint-root]") !== null;
  },
  init() {
    const root = document.querySelector<HTMLElement>("[data-footprint-root]");
    if (!root) return;

    const rawStops = root.dataset.stops;
    if (!rawStops) return;

    let stops: StopInfo[] = [];
    try {
      stops = JSON.parse(rawStops) as StopInfo[];
    } catch {
      return;
    }
    if (stops.length === 0) return;

    const stopMap = new Map<string, StopInfo>(
      stops.map((stop) => [stop.id, stop]),
    );
    const filterButtons = Array.from(
      root.querySelectorAll<HTMLButtonElement>("[data-footprint-filter]"),
    );
    const mapNodes = Array.from(
      root.querySelectorAll<SVGGElement>("[data-map-node]"),
    );
    const leaderLines = Array.from(
      root.querySelectorAll<SVGLineElement>("[data-leader-for]"),
    );
    const albumCards = Array.from(
      document.querySelectorAll<HTMLElement>(".album-card[data-album-id]"),
    );
    const statusEl = root.querySelector<HTMLElement>("[data-footprint-status]");
    const emptyEl = document.querySelector<HTMLElement>("[data-albums-empty]");
    const resetBtn = document.querySelector<HTMLButtonElement>(
      "[data-albums-reset]",
    );

    const stampEl = root.querySelector<HTMLElement>("[data-stop-stamp]");
    const dateEl = root.querySelector<HTMLElement>("[data-stop-date]");
    const coordsEl = root.querySelector<HTMLElement>("[data-stop-coords]");
    const mediaEl = root.querySelector<HTMLElement>("[data-stop-media]");
    const titleEl = root.querySelector<HTMLElement>("[data-stop-title]");
    const locationEl = root.querySelector<HTMLElement>("[data-stop-location]");
    const albumLinkEl = root.querySelector<HTMLAnchorElement>(
      "[data-stop-album-link]",
    );
    const postLinkEl = root.querySelector<HTMLAnchorElement>(
      "[data-stop-post-link]",
    );
    const postLabelEl = root.querySelector<HTMLElement>(
      "[data-stop-post-label]",
    );
    const prevBtn = root.querySelector<HTMLButtonElement>("[data-stop-prev]");
    const nextBtn = root.querySelector<HTMLButtonElement>("[data-stop-next]");

    let activeFilter: FilterState = readFilterFromUrl();
    const initialStopParam = new URLSearchParams(window.location.search)
      .get("stop")
      ?.trim();
    let selectedId =
      (initialStopParam && stopMap.has(initialStopParam)
        ? initialStopParam
        : root.dataset.selectedId) || stops[0].id;

    const getVisibleStops = () =>
      stops.filter((stop) => matchesFilter(stop, activeFilter));

    const updateInspector = (stop: StopInfo) => {
      root.dataset.selectedId = stop.id;
      if (stampEl) stampEl.textContent = stop.stamp;
      if (dateEl) dateEl.textContent = stop.date;
      if (coordsEl) {
        coordsEl.textContent = stop.coordsLabel;
        coordsEl.hidden = !stop.coordsLabel;
      }
      if (mediaEl) mediaEl.textContent = stop.mediaLabel;
      if (titleEl) titleEl.textContent = stop.title;
      if (locationEl) {
        locationEl.textContent = stop.location;
        locationEl.hidden = !stop.location || stop.location === stop.title;
      }
      if (albumLinkEl) albumLinkEl.href = stop.albumHref;
      if (postLinkEl) {
        if (stop.postHref) {
          postLinkEl.href = stop.postHref;
          postLinkEl.hidden = false;
          if (postLabelEl) {
            postLabelEl.textContent = stop.postLabel || "阅读对应文章";
          }
        } else {
          postLinkEl.hidden = true;
        }
      }
    };

    const render = (syncUrl = false) => {
      const visibleStops = getVisibleStops();
      const visibleIds = new Set(visibleStops.map((s) => s.id));

      if (visibleStops.length > 0 && !visibleIds.has(selectedId)) {
        selectedId = visibleStops[0].id;
      }

      for (const btn of filterButtons) {
        const isCurrent =
          btn.dataset.filterType === activeFilter.type &&
          btn.dataset.filterValue === activeFilter.value;
        btn.setAttribute("aria-pressed", isCurrent ? "true" : "false");
      }

      let visibleCardCount = 0;
      for (const card of albumCards) {
        const cardId = card.dataset.albumId || "";
        const isMatch = matchesFilter(
          {
            region: card.dataset.region || "",
            journeyId: card.dataset.journey || "",
          },
          activeFilter,
        );
        card.hidden = !isMatch;
        card.dataset.selected = cardId === selectedId ? "true" : "false";
        if (isMatch) visibleCardCount += 1;
      }

      for (const node of mapNodes) {
        const nodeId = node.dataset.mapNode || "";
        const isMatch = matchesFilter(
          {
            region: node.dataset.region || "",
            journeyId: node.dataset.journey || "",
          },
          activeFilter,
        );
        node.dataset.filteredOut = isMatch ? "false" : "true";
        node.dataset.selected = nodeId === selectedId ? "true" : "false";
      }

      for (const line of leaderLines) {
        const targetId = line.dataset.leaderFor || "";
        line.dataset.filteredOut = visibleIds.has(targetId) ? "false" : "true";
      }

      if (statusEl) {
        statusEl.textContent =
          activeFilter.type === "all"
            ? `显示 ${visibleCardCount} / ${stops.length} 组`
            : `已筛选 ${visibleCardCount} / ${stops.length} 组`;
      }

      if (emptyEl) {
        emptyEl.hidden = visibleCardCount > 0;
      }

      const selectedStop = stopMap.get(selectedId) || visibleStops[0];
      if (selectedStop) {
        updateInspector(selectedStop);
      }

      const canStep = visibleStops.length > 1;
      if (prevBtn) prevBtn.disabled = !canStep;
      if (nextBtn) nextBtn.disabled = !canStep;

      if (syncUrl) {
        syncUrlParams(activeFilter, selectedId);
      }
    };

    const cleanups: Array<() => void> = [];

    for (const btn of filterButtons) {
      const onClick = () => {
        const type = (btn.dataset.filterType || "all") as FilterState["type"];
        const value = btn.dataset.filterValue || "all";
        activeFilter = { type, value };
        render(true);
      };
      btn.addEventListener("click", onClick);
      cleanups.push(() => btn.removeEventListener("click", onClick));
    }

    for (const node of mapNodes) {
      const onClick = () => {
        const nodeId = node.dataset.mapNode;
        if (!nodeId || !stopMap.has(nodeId)) return;
        const stop = stopMap.get(nodeId)!;
        if (!matchesFilter(stop, activeFilter)) {
          activeFilter = { type: "all", value: "all" };
        }
        selectedId = nodeId;
        render(true);
      };
      node.addEventListener("click", onClick);
      cleanups.push(() => node.removeEventListener("click", onClick));
    }

    const stepStop = (delta: number) => {
      const visibleStops = getVisibleStops();
      if (visibleStops.length === 0) return;
      const idx = visibleStops.findIndex((s) => s.id === selectedId);
      const nextIdx =
        idx === -1
          ? 0
          : (idx + delta + visibleStops.length) % visibleStops.length;
      selectedId = visibleStops[nextIdx].id;
      render(true);
    };

    if (prevBtn) {
      const onPrev = () => stepStop(-1);
      prevBtn.addEventListener("click", onPrev);
      cleanups.push(() => prevBtn.removeEventListener("click", onPrev));
    }

    if (nextBtn) {
      const onNext = () => stepStop(1);
      nextBtn.addEventListener("click", onNext);
      cleanups.push(() => nextBtn.removeEventListener("click", onNext));
    }

    if (resetBtn) {
      const onReset = () => {
        activeFilter = { type: "all", value: "all" };
        selectedId = stops[0].id;
        render(true);
      };
      resetBtn.addEventListener("click", onReset);
      cleanups.push(() => resetBtn.removeEventListener("click", onReset));
    }

    const onPopState = () => {
      activeFilter = readFilterFromUrl();
      const stopParam = new URLSearchParams(window.location.search)
        .get("stop")
        ?.trim();
      if (stopParam && stopMap.has(stopParam)) {
        selectedId = stopParam;
      }
      render(false);
    };
    window.addEventListener("popstate", onPopState);
    cleanups.push(() => window.removeEventListener("popstate", onPopState));

    render(false);

    return () => {
      cleanups.forEach((fn) => fn());
    };
  },
});
